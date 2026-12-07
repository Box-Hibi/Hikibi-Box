//! Range-based disk cache: small independent blocks, bounded memory, no signed URLs on disk.
use std::{collections::HashMap,path::{Path,PathBuf},sync::{Arc,Mutex,OnceLock,atomic::{AtomicBool,Ordering}},time::Duration};
use serde::{Deserialize,Serialize};
use tauri::{Manager,http::{Request,Response}};
use crate::music_jobs::{cancellable};
const BLOCK:u64=256*1024;
const LIMIT:u64=200_000_000;
#[derive(Clone,Serialize,Deserialize)]
struct Index{length:u64,mime:String,complete:bool}
struct Source{url:String,cancel:Arc<AtomicBool>,gate:tokio::sync::Mutex<()>}
static SOURCES:OnceLock<Mutex<HashMap<String,Arc<Source>>>>=OnceLock::new();
fn sources()->&'static Mutex<HashMap<String,Arc<Source>>>{SOURCES.get_or_init(Default::default)}
fn key(id:&str)->Result<String,String>{
 let valid=if let Some(v)=id.strip_prefix("yt:"){v.len()==11&&v.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')}else if let Some(v)=id.strip_prefix("sc:"){!v.is_empty()&&v.len()<=20&&v.bytes().all(|b|b.is_ascii_digit())}else{false};
 if valid{Ok(id.replace(':',"_"))}else{Err("Identificador inválido".into())}
}
fn root(app:&tauri::AppHandle)->Result<PathBuf,String>{Ok(app.path().app_cache_dir().map_err(|e|e.to_string())?.join("audio-blocks-v1"))}
fn directory(app:&tauri::AppHandle,id:&str)->Result<PathBuf,String>{Ok(root(app)?.join(key(id)?))}
fn read_index(dir:&Path)->Option<Index>{let value:Index=serde_json::from_slice(&std::fs::read(dir.join("index.json")).ok()?).ok()?;if value.length==0||value.length>LIMIT||!value.mime.starts_with("audio/"){None}else{Some(value)}}
fn write_index(dir:&Path,index:&Index)->Result<(),String>{std::fs::write(dir.join("index.json"),serde_json::to_vec(index).map_err(|e|e.to_string())?).map_err(|e|e.to_string())}
fn local_url(id:&str)->Result<String,String>{Ok(format!("http://music-cache.localhost/{}",key(id)?))}
fn valid_url(raw:&str)->bool{reqwest::Url::parse(raw).is_ok_and(|u|u.scheme()=="https"&&u.username().is_empty()&&u.password().is_none()&&u.port().is_none_or(|p|p==443)&&u.host_str().is_some_and(|h|[".googlevideo.com",".sndcdn.com",".soundcloud.com",".soundcloud.cloud"].iter().any(|s|h.ends_with(s))))}
fn client()->Result<reqwest::Client,String>{reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(25)).build().map_err(|e|e.to_string())}
fn budget(app:&tauri::AppHandle)->u64{app.path().app_config_dir().ok().and_then(|p|std::fs::read_to_string(p.join("cache-budget.txt")).ok()).and_then(|s|s.parse::<u64>().ok()).filter(|n|[32,64,128,256].contains(n)).unwrap_or(64)*1024*1024}
fn complete(dir:&Path,index:&Index)->bool{(0..index.length.div_ceil(BLOCK)).all(|n|std::fs::metadata(dir.join(format!("{n}.block"))).is_ok_and(|m|m.len()==BLOCK.min(index.length-n*BLOCK)))}
fn prune(app:&tauri::AppHandle,keep:&str){
 let Ok(root)=root(app)else{return;};
 let budget=budget(app);
 let mut dirs:Vec<_>=std::fs::read_dir(&root).ok().into_iter().flatten().flatten().filter(|e|e.file_type().is_ok_and(|t|t.is_dir()&&!t.is_symlink())).filter_map(|e|{let id=e.file_name().to_str()?.replacen('_',":",1);if key(&id).is_err(){return None;}let size:u64=std::fs::read_dir(e.path()).ok()?.flatten().filter_map(|f|f.metadata().ok()).map(|m|m.len()).sum();let age=e.metadata().ok()?.modified().ok()?;Some((id,e.path(),size,age))}).collect();
 let mut used:u64=dirs.iter().map(|d|d.2).sum();dirs.sort_by_key(|d|d.3);
 for(id,path,size,_)in dirs{if used<=budget{break;}if id==keep||sources().lock().unwrap().get(&id).is_some_and(|s|!s.cancel.load(Ordering::SeqCst)){continue;}if std::fs::remove_dir_all(path).is_ok(){used=used.saturating_sub(size);}}
}
async fn block(app:&tauri::AppHandle,id:&str,n:u64,source:Option<&Source>)->Result<(Index,Vec<u8>),String>{
 let dir=directory(app,id)?;let path=dir.join(format!("{n}.block"));
 if let Some(index)=read_index(&dir){if n*BLOCK<index.length{if let Ok(bytes)=tokio::fs::read(&path).await{if bytes.len() as u64==BLOCK.min(index.length-n*BLOCK){return Ok((index,bytes));}}}}
 let source=source.ok_or("Audio no disponible sin conexión")?;
 let _lock=cancellable(&source.cancel,source.gate.lock()).await?;
 if source.cancel.load(Ordering::SeqCst){return Err("Solicitud cancelada".into());}
 let start=n*BLOCK;let end=start+BLOCK-1;
 let mut response=cancellable(&source.cancel,client()?.get(&source.url).header("Range",format!("bytes={start}-{end}")).send()).await?.map_err(|e|e.to_string())?;
 if response.status()!=206{return Err("La fuente no admite reproducción por fragmentos".into());}
 let range=response.headers().get("content-range").and_then(|v|v.to_str().ok()).ok_or("Sin tamaño de audio")?;
 let (span,total)=range.strip_prefix("bytes ").and_then(|v|v.split_once('/')).ok_or("Rango inválido")?;
 let (first,last)=span.split_once('-').ok_or("Rango inválido")?;
 let length=total.parse::<u64>().map_err(|_|"Tamaño inválido")?;
 if length>budget(app){return Err("El audio supera el presupuesto de caché; se reproducirá desde la fuente".into());}
 let last=last.parse::<u64>().map_err(|_|"Rango inválido")?;
 if length==0||length>LIMIT||first.parse::<u64>().ok()!=Some(start)||last!=end.min(length-1){return Err("Respuesta de audio incompatible".into());}
 let mime=response.headers().get("content-type").and_then(|v|v.to_str().ok()).unwrap_or("audio/mp4").split(';').next().unwrap_or("audio/mp4").to_string();
 if !mime.starts_with("audio/"){return Err("La fuente no devolvió audio".into());}
 if let Some(old)=read_index(&dir){if old.length!=length||old.mime!=mime{return Err("El formato del audio cambió. Vacía la caché de audio e inténtalo otra vez.".into());}}
 let mut bytes=Vec::new();
 while let Some(chunk)=cancellable(&source.cancel,response.chunk()).await?.map_err(|e|e.to_string())?{if bytes.len()+chunk.len()>BLOCK as usize{return Err("Fragmento demasiado grande".into());}bytes.extend_from_slice(&chunk);}
 if bytes.len() as u64!=last-start+1{return Err("Fragmento incompleto".into());}
 tokio::fs::create_dir_all(&dir).await.map_err(|e|e.to_string())?;
 let partial=path.with_extension("partial");tokio::fs::write(&partial,&bytes).await.map_err(|e|e.to_string())?;
 if source.cancel.load(Ordering::SeqCst){let _=tokio::fs::remove_file(partial).await;return Err("Solicitud cancelada".into());}
 if path.exists(){let _=tokio::fs::remove_file(&path).await;}tokio::fs::rename(partial,path).await.map_err(|e|e.to_string())?;
 let index=Index{length,mime,complete:false};write_index(&dir,&index)?;if n==0{prune(app,id);}
 Ok((index,bytes))
}
#[tauri::command]pub async fn cached_audio(app:tauri::AppHandle,id:String)->Result<Option<String>,String>{
 tauri::async_runtime::spawn_blocking(move||cached_audio_on_worker(app,id)).await.map_err(|e|e.to_string())?
}
fn cached_audio_on_worker(app:tauri::AppHandle,id:String)->Result<Option<String>,String>{
 let dir=directory(&app,&id)?;
 // Downloads are indexed by their validated ID: no directory scan on every Play.
 let download=app.path().app_data_dir().map_err(|e|e.to_string())?.join("downloads").join(format!("{}.audio",key(&id)?));
 if download.is_file(){return Ok(Some(format!("http://offline.localhost/{}",key(&id)?)));}
 Ok(read_index(&dir).filter(|i|i.complete&&complete(&dir,i)).and_then(|_|local_url(&id).ok()))
}
#[tauri::command]pub async fn prepare_cached_audio(app:tauri::AppHandle,id:String,url:String,request_id:Option<String>,priority:Option<u8>)->Result<String,String>{
 key(&id)?;if !valid_url(&url){return Err("Fuente de audio inválida".into());}
 let job=crate::music_jobs::Job::new(request_id,priority.unwrap_or(0))?;
 let source=Arc::new(Source{url,cancel:job.cancel.clone(),gate:tokio::sync::Mutex::new(())});
 {let mut map=sources().lock().unwrap();if map.len()>40{map.retain(|_,s|!s.cancel.load(Ordering::SeqCst));}if let Some(old)=map.insert(id.clone(),source.clone()){old.cancel.store(true,Ordering::SeqCst);}}
 let result=block(&app,&id,0,Some(&source)).await;
 if result.is_err(){source.cancel.store(true,Ordering::SeqCst);return result.map(|_|String::new());}
 local_url(&id)
}
#[tauri::command]pub fn activate_cached_audio(app:tauri::AppHandle,id:Option<String>){
 let source={let map=sources().lock().unwrap();for(key,s)in map.iter(){if Some(key)!=id.as_ref(){s.cancel.store(true,Ordering::SeqCst);}}id.as_ref().and_then(|id|map.get(id).cloned())};
 if let(Some(id),Some(source))=(id,source){
  tauri::async_runtime::spawn(async move{let dir=match directory(&app,&id){Ok(d)=>d,Err(_)=>return};let Some(index)=read_index(&dir)else{return;};
   for n in 0..index.length.div_ceil(BLOCK){if source.cancel.load(Ordering::SeqCst){break;}while crate::music_jobs::foreground()||crate::downloads::paused(){if source.cancel.load(Ordering::SeqCst){return;}tokio::time::sleep(Duration::from_millis(250)).await;}if block(&app,&id,n,Some(&source)).await.is_err(){break;}tokio::time::sleep(Duration::from_millis(80)).await;}
   if !source.cancel.load(Ordering::SeqCst){let _=tauri::async_runtime::spawn_blocking(move||{if let Some(mut index)=read_index(&dir){index.complete=complete(&dir,&index);let _=write_index(&dir,&index);prune(&app,&id);}}).await;}
  });
 }
}
#[tauri::command]pub fn clear_audio_cache(app:tauri::AppHandle)->Result<(),String>{
 let root=root(&app)?;if !root.exists(){return Ok(());}
 for entry in std::fs::read_dir(root).map_err(|e|e.to_string())?.flatten(){let name=entry.file_name().to_string_lossy().to_string();let id=name.replacen('_',":",1);if key(&id).is_err()||!entry.file_type().is_ok_and(|t|t.is_dir()&&!t.is_symlink()){continue;}if sources().lock().unwrap().get(&id).is_some_and(|s|!s.cancel.load(Ordering::SeqCst)){continue;}std::fs::remove_dir_all(entry.path()).map_err(|e|e.to_string())?;}Ok(())
}
pub async fn serve(app:tauri::AppHandle,request:Request<Vec<u8>>)->Response<Vec<u8>>{
 let result=async{
  if request.method()!="GET"&&request.method()!="HEAD"{return Err("Método inválido".to_string());}
  let id=request.uri().path().trim_start_matches('/').replacen('_',":",1);key(&id)?;
  let source=sources().lock().unwrap().get(&id).cloned();
  let dir=directory(&app,&id)?;let index=read_index(&dir).ok_or("Audio no preparado")?;
  let range=request.headers().get("range").and_then(|v|v.to_str().ok());
  let(start,end)=parse_range(range,index.length)?;
  if start>=index.length{return Response::builder().status(416).header("Content-Range",format!("bytes */{}",index.length)).body(vec![]).map_err(|e|e.to_string());}
  let n=start/BLOCK;let(_,bytes)=block(&app,&id,n,source.as_deref()).await?;
  let end=end.min((n+1)*BLOCK-1);let body=if request.method()=="HEAD"{vec![]}else{bytes[(start-n*BLOCK)as usize..=(end-n*BLOCK)as usize].to_vec()};
  Response::builder().status(206).header("Access-Control-Allow-Origin","*").header("Content-Type",&index.mime).header("Accept-Ranges","bytes").header("Content-Range",format!("bytes {start}-{end}/{}",index.length)).header("Content-Length",end-start+1).body(body).map_err(|e|e.to_string())
 }.await;
 result.unwrap_or_else(|_|Response::builder().status(503).body(vec![]).unwrap())
}
fn parse_range(range:Option<&str>,length:u64)->Result<(u64,u64),String>{
 let Some(value)=range else{return Ok((0,length-1));};let(a,b)=value.strip_prefix("bytes=").and_then(|s|s.split_once('-')).ok_or("Rango inválido")?;
 if a.is_empty(){let suffix=b.parse::<u64>().map_err(|_|"Rango inválido")?;if suffix==0{return Err("Rango vacío".into());}return Ok((length.saturating_sub(suffix),length-1));}
 let start=a.parse::<u64>().map_err(|_|"Rango inválido")?;let end=if b.is_empty(){length-1}else{b.parse::<u64>().map_err(|_|"Rango inválido")?.min(length-1)};
 if end<start&&start<length{return Err("Rango invertido".into());}Ok((start,end))
}
#[cfg(test)]mod tests{use super::*;#[test]fn ranges_and_keys(){assert_eq!(parse_range(Some("bytes=-20"),100).unwrap(),(80,99));assert_eq!(parse_range(Some("bytes=25-"),100).unwrap(),(25,99));assert!(parse_range(Some("bytes=20-10"),100).is_err());assert!(key("yt:../../etc").is_err());assert!(!valid_url("https://googlevideo.com.evil.test/a"));assert!(valid_url("https://r1.googlevideo.com/a"));}}
