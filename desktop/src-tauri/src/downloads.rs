use std::{io::{Read, Seek, SeekFrom},path::PathBuf,sync::atomic::{AtomicBool,Ordering}};
use tauri::{Manager,Emitter};
use tokio::io::AsyncWriteExt;
static ACTIVE:AtomicBool=AtomicBool::new(true);
pub fn paused()->bool{!ACTIVE.load(Ordering::SeqCst)}
pub fn set_active(app:&tauri::AppHandle,active:bool){ACTIVE.store(active,Ordering::SeqCst);let _=app.emit("download-background",!active);}
#[tauri::command]pub fn downloads_active(window:tauri::Window)->bool{let active=window.is_focused().unwrap_or(false)&&!window.is_minimized().unwrap_or(false);ACTIVE.store(active,Ordering::SeqCst);active}
async fn wait_active(){while paused()||crate::music_jobs::foreground(){tokio::time::sleep(std::time::Duration::from_millis(250)).await;}}
fn progress(app:&tauri::AppHandle,id:&str,bytes:u64,total:Option<u64>){let _=app.emit("download-progress",serde_json::json!({"id":id,"bytes":bytes,"total":total}));}
static BUSY:AtomicBool=AtomicBool::new(false);
pub fn busy()->bool{BUSY.load(Ordering::SeqCst)}
struct DownloadGuard;
impl Drop for DownloadGuard {fn drop(&mut self){BUSY.store(false,Ordering::SeqCst);}}
fn filename(id:&str)->Result<String,String>{
 if !(id.starts_with("yt:")||id.starts_with("sc:"))||id.len()>30||!id.bytes().all(|c|c.is_ascii_alphanumeric()||b":_-".contains(&c)){return Err("Canción no válida".into());}
 Ok(format!("{}.audio",id.replace(':',"_")))
}
fn folder(app:&tauri::AppHandle)->Result<PathBuf,String>{app.path().app_data_dir().map(|p|p.join("downloads")).map_err(|e|e.to_string())}
#[tauri::command]
pub fn downloaded_tracks(app:tauri::AppHandle)->Vec<String>{folder(&app).ok().and_then(|p|std::fs::read_dir(p).ok()).into_iter().flatten().flatten().filter_map(|e|{let n=e.file_name().to_string_lossy().to_string();n.strip_suffix(".audio").map(|s|s.replacen('_',":",1))}).collect()}
#[tauri::command]
pub fn remove_download(app:tauri::AppHandle,id:String)->Result<(),String>{let file=folder(&app)?.join(filename(&id)?);if file.exists(){std::fs::remove_file(file).map_err(|e|e.to_string())?;}Ok(())}
#[tauri::command]
pub async fn download_track(app:tauri::AppHandle,id:String)->Result<(),String>{
 let name=filename(&id)?;if BUSY.swap(true,Ordering::SeqCst){return Err("Ya hay una descarga en curso.".into());}let _guard=DownloadGuard;
 let folder=folder(&app)?;std::fs::create_dir_all(&folder).map_err(|e|e.to_string())?;let target=folder.join(name);if target.exists(){return Ok(());}
 let used:u64=std::fs::read_dir(&folder).map_err(|e|e.to_string())?.flatten().filter_map(|e|e.metadata().ok()).map(|m|m.len()).sum();
 if used>1_800_000_000{return Err("Descargas llenas (2 GB). Elimina alguna descarga para continuar.".into());}
 wait_active().await;
 let audio=crate::music::resolve_music(id[3..].to_string(),Some(if id.starts_with("sc:"){"soundcloud"}else{"youtube"}.into()),None,Some(3)).await?;if audio["streamType"]=="hls"{return Err("Esta fuente solo ofrece audio segmentado; no está disponible para descarga.".into());}
 let url=audio["url"].as_str().ok_or("Sin audio")?;
 let client=reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).connect_timeout(std::time::Duration::from_secs(15)).build().map_err(|e|e.to_string())?;
 wait_active().await;
 let mut response=tokio::time::timeout(std::time::Duration::from_secs(30),client.get(url).send()).await.map_err(|_|"La fuente tardó demasiado")?.map_err(|_|"No se pudo descargar el audio")?.error_for_status().map_err(|_|"Descarga no disponible")?;
 let partial=target.with_extension("partial");let result:Result<(),String>=async{
 let total=response.content_length();let mut out=tokio::io::BufWriter::with_capacity(65536,tokio::fs::File::create(&partial).await.map_err(|e|e.to_string())?);let mut size=0u64;let mut last=std::time::Instant::now();progress(&app,&id,0,total);
 loop{wait_active().await;let Some(chunk)=tokio::time::timeout(std::time::Duration::from_secs(30),response.chunk()).await.map_err(|_|"La fuente dejó de enviar audio")?.map_err(|_|"Descarga interrumpida")? else{break;};for part in chunk.chunks(65536){wait_active().await;size+=part.len() as u64;if size>200_000_000{return Err("El archivo supera el límite de 200 MB".into());}out.write_all(part).await.map_err(|e|e.to_string())?;tokio::time::sleep(std::time::Duration::from_secs_f64(part.len() as f64/1_048_576.0)).await;if last.elapsed().as_millis()>=250{progress(&app,&id,size,total);last=std::time::Instant::now();}}}
 if size==0||total.is_some_and(|expected|expected!=size){return Err("La fuente devolvió un archivo incompleto".into());}out.flush().await.map_err(|e|e.to_string())?;out.get_ref().sync_all().await.map_err(|e|e.to_string())?;drop(out);tokio::fs::rename(&partial,&target).await.map_err(|e|e.to_string())?;progress(&app,&id,size,Some(size));Ok(())}.await;
 if result.is_err(){let _=tokio::fs::remove_file(partial).await;}result
}
pub fn serve(app:&tauri::AppHandle,request:tauri::http::Request<Vec<u8>>)->tauri::http::Response<Vec<u8>>{
 let response=||->Option<tauri::http::Response<Vec<u8>>>{
 let id=request.uri().path().trim_start_matches('/').replacen('_',":",1);let path=folder(app).ok()?.join(filename(&id).ok()?);let mut file=std::fs::File::open(path).ok()?;let len=file.metadata().ok()?.len();if len==0{return None;}
 let range=request.headers().get("range").and_then(|v|v.to_str().ok()).and_then(|v|v.strip_prefix("bytes=")).and_then(|s|s.split_once('-'));
 let start=range.and_then(|(s,_)|s.parse::<u64>().ok()).unwrap_or(0);if start>=len{return tauri::http::Response::builder().status(416).header("Content-Range",format!("bytes */{len}")).body(vec![]).ok();}
 let end=range.and_then(|(_,e)|e.parse::<u64>().ok()).unwrap_or(len-1).min(len-1).min(start+2_000_000-1);if end<start{return None;}file.seek(SeekFrom::Start(start)).ok()?;let mut body=vec![0;(end-start+1) as usize];file.read_exact(&mut body).ok()?;
 tauri::http::Response::builder().status(206).header("Access-Control-Allow-Origin","*").header("Content-Type","audio/mp4").header("Accept-Ranges","bytes").header("Content-Range",format!("bytes {start}-{end}/{len}")).header("Content-Length",body.len()).body(body).ok()
 };response().unwrap_or_else(||tauri::http::Response::builder().status(404).body(vec![]).unwrap())
}
#[cfg(test)]mod tests{use super::*;#[test]fn rejects_paths(){assert!(filename("yt:../../a").is_err());assert!(filename("sc:12").is_ok());assert_eq!(filename("yt:abc_-123456").unwrap(),"yt_abc_-123456.audio");}}
#[tauri::command]
pub fn download_storage(app:tauri::AppHandle)->Result<serde_json::Value,String>{let path=folder(&app)?;let mut bytes=0u64;let mut count=0;for entry in std::fs::read_dir(&path).ok().into_iter().flatten().flatten(){if entry.path().extension().is_some_and(|e|e=="audio"){if let Ok(m)=entry.metadata(){bytes+=m.len();count+=1;}}}Ok(serde_json::json!({"bytes":bytes,"count":count,"path":path.to_string_lossy()}))}
