//! Native search and audio resolution with bundled yt-dlp fallback.
//! No browser cookies, account credentials, embedded player, or DRM handling.
use serde_json::{json, Value};
use std::{io::Read, path::PathBuf, process::{Command, Stdio}, sync::atomic::{AtomicUsize, Ordering}, time::{Duration, Instant}};
static RUNNING: AtomicUsize = AtomicUsize::new(0);
struct Slot;
impl Drop for Slot { fn drop(&mut self) { RUNNING.fetch_sub(1, Ordering::SeqCst); } }
fn tool_dir() -> Result<PathBuf, String> {
    let packaged = std::env::current_exe().map_err(|_| "No se pudo localizar la app.")?.parent().ok_or("Ruta no válida.")?.join("tools/audio");
    if packaged.join("yt-dlp.exe").is_file() && packaged.join("node.exe").is_file() { return Ok(packaged); }
    let development = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tools/audio");
    if cfg!(debug_assertions) && development.join("yt-dlp.exe").is_file() { return Ok(development); }
    Err(format!("Motor incompleto en {}. Deben existir yt-dlp.exe y node.exe dentro de tools/audio junto al ejecutable. Extrae el paquete completo o instala HiKibi Box.", packaged.display()))
}
pub(crate) fn valid_id(id: &str) -> bool { id.len() == 11 && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_') }
fn query_target(query: &str) -> Result<String, String> {
    let query = query.trim();
    if query.is_empty() || query.chars().count() > 300 { return Err("Escribe un nombre o un enlace de YouTube de hasta 300 caracteres.".into()); }
    if query.starts_with("http:") || query.starts_with("https:") {
        let url = reqwest::Url::parse(query).map_err(|_| "Enlace no válido.")?;
        if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() { return Err("Usa un enlace HTTPS de YouTube.".into()); }
        let host = url.host_str().unwrap_or("");
        let id = if host == "youtu.be" { url.path().trim_matches('/').to_owned() }
            else if matches!(host, "youtube.com" | "www.youtube.com" | "music.youtube.com" | "m.youtube.com") {
                if url.path() == "/watch" { url.query_pairs().find(|(key, _)| key == "v").map(|(_, value)| value.into_owned()).unwrap_or_default() }
                else { url.path().strip_prefix("/shorts/").or_else(|| url.path().strip_prefix("/embed/")).unwrap_or("").trim_matches('/').to_owned() }
            } else { return Err("Por ahora se admiten enlaces de YouTube y YouTube Music.".into()); };
        if !valid_id(&id) { return Err("El enlace no identifica una canción o video.".into()); }
        Ok(format!("https://www.youtube.com/watch?v={id}"))
    } else { Ok(format!("ytsearch12:{query}")) }
}
pub(crate) fn run(target: &str, flat: bool) -> Result<Value, String> {
    extract(target, flat, false)
}
pub(crate) fn extract(target: &str, flat: bool, verify: bool) -> Result<Value, String> { extract_with_format(target,flat,verify,None) }
fn extract_with_format(target: &str, flat: bool, verify: bool, video: Option<&str>) -> Result<Value, String> {
    // Keep one slot available for playback when a catalog query is running.
    let deadline = Instant::now() + Duration::from_secs(if flat{3}else{45});
    let limit = if flat { 1 } else { 2 };
    while RUNNING.try_update(Ordering::AcqRel, Ordering::Acquire,
        |n| (n < limit).then_some(n + 1)).is_err() {
        if Instant::now() >= deadline { return Err("Motor ocupado. Reintenta en un momento.".into()); }
        std::thread::sleep(Duration::from_millis(50));
    }
    let _slot = Slot;
    let dir = tool_dir()?;
    let mut command = Command::new(dir.join("yt-dlp.exe"));
    command.args(["--ignore-config", "--no-playlist", "--no-warnings", "--no-progress", "--no-cache-dir", "--socket-timeout", "10", "--retries", "1", "--extractor-retries", "1", "--age-limit", "17", "--dump-single-json", "--js-runtimes"]);
    command.arg(format!("node:{}", dir.join("node.exe").display()));
    if flat { command.args(["--flat-playlist", "--playlist-end", "100"]); if target.contains("/playlist?") { command.arg("--yes-playlist"); } }
    else if let Some(format)=video { command.args(["--format",format]); }
    else if target.contains("soundcloud.com/") { command.args(["--format", "bestaudio"]); }
    else { command.args(["--format", "bestaudio[acodec=opus][protocol=https]/bestaudio[protocol=https]/bestaudio[protocol^=m3u8]"]); }
    if verify { command.arg("--check-formats"); }
    command.arg("--").arg(target).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
    #[cfg(windows)] { use std::os::windows::process::CommandExt; command.creation_flags(0x08000000); }
    let mut child = command.spawn().map_err(|_| "No se pudo iniciar el motor de audio.")?;
    let stdout = child.stdout.take().ok_or("No se pudo leer el motor.")?;
    let stderr = child.stderr.take().ok_or("No se pudo leer el motor.")?;
    let out = std::thread::spawn(move || { let mut data = Vec::new(); let _ = stdout.take(8_000_000).read_to_end(&mut data); data });
    let err = std::thread::spawn(move || { let mut data = Vec::new(); let _ = stderr.take(1_000_000).read_to_end(&mut data); data });
    let start = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break Some(status),
            Ok(None) if start.elapsed() < Duration::from_secs(45) => std::thread::sleep(Duration::from_millis(100)),
            _ => { let _ = child.kill(); let _ = child.wait(); break None; }
        }
    };
    let output = out.join().unwrap_or_default();
    let errors = String::from_utf8_lossy(&err.join().unwrap_or_default()).to_lowercase();
    let status = status.ok_or("La fuente tardó demasiado. Vuelve a intentar.")?;
    if !status.success() {
        return Err(if errors.contains("sign in") || errors.contains("age") || errors.contains("private") || errors.contains("members") {
            "Esta canción requiere acceso o no está disponible públicamente."
        } else { "No se pudo resolver el audio. La fuente puede haber cambiado o bloqueado la conexión. Prueba otra canción." }.into());
    }
    serde_json::from_slice(&output).map_err(|_| "El motor devolvió una respuesta no válida.".into())
}
pub(crate) fn song(raw: &Value) -> Option<Value> {
    let id = raw["id"].as_str()?;
    if !valid_id(id) || raw["is_live"].as_bool() == Some(true) { return None; }
    let full = raw["title"].as_str().unwrap_or("Canción");
    let channel = raw["channel"].as_str().or(raw["uploader"].as_str()).unwrap_or("Artista").trim_end_matches(" - Topic");
    let (inferred_artist, inferred_title) = full.split_once(" - ").unwrap_or((channel, full));
    let mut title = raw["track"].as_str().unwrap_or(inferred_title).trim().to_owned();
    for suffix in [" (official", " [official", " (lyrics)", " [lyrics]", " (audio)", " (video)", " (video oficial", " [video oficial", " (visualizer", " [visualizer", " (visualizador", " [visualizador", " - video oficial", " - official video", " - visualizer", " - visualizador"] {
        if let Some(index) = title.to_lowercase().find(suffix) { title.truncate(index); }
    }
    let artists: Vec<_> = raw["artists"].as_array().into_iter().flatten().filter_map(Value::as_str).map(str::trim).filter(|s| !s.is_empty()).collect();
    let artist = raw["artist"].as_str().unwrap_or(inferred_artist);
    Some(json!({ "id": format!("yt:{id}"), "title": title.trim(), "artist": artist.trim(), "artists": artists, "duration": raw["duration"].as_f64().unwrap_or(0.0),
      "genre": "YouTube", "cover": raw["thumbnail"].as_str().or_else(||raw.pointer("/thumbnails/0/url")?.as_str()).filter(|u|u.starts_with("https://")).map(str::to_owned).unwrap_or_else(||format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg")), "permalink": format!("https://www.youtube.com/watch?v={id}") }))
}
pub(crate) fn media_url(value: &str) -> bool {
    reqwest::Url::parse(value).is_ok_and(|url| url.scheme() == "https" && url.username().is_empty() && url.password().is_none() && url.host_str().is_some_and(|host| host.ends_with(".googlevideo.com")))
}
fn music_candidate(raw:&Value)->bool{
 if raw["is_live"].as_bool()==Some(true){return false;}
 let duration=raw["duration"].as_f64().unwrap_or(0.0);if !(35.0..=900.0).contains(&duration){return false;}
 let title=raw["title"].as_str().unwrap_or("").to_lowercase();
 let rejected=["gameplay","walkthrough","vlog","podcast","reaction","reacción","tutorial","unboxing","interview","entrevista","review","let's play","let’s play","speedrun","noticias","news update","top 10"];
 if rejected.iter().any(|s|title.contains(s)){return false;}
 let channel=raw["channel"].as_str().or(raw["uploader"].as_str()).unwrap_or("").to_lowercase();
 raw["track"].is_string() || raw["artist"].is_string() || channel.ends_with(" - topic") || channel.ends_with("vevo") || title.contains(" - ") || ["official","audio","lyric","music","song","canción","remix","visualizer"].iter().any(|s|title.contains(s))
}
fn valid_sc_id(id:&str)->bool{!id.is_empty()&&id.len()<=20&&id.bytes().all(|c|c.is_ascii_digit())}
fn sc_target(query:&str)->Result<String,String>{
 if query.is_empty()||query.chars().count()>300{return Err("Escribe un nombre o enlace de SoundCloud.".into());}
 if query.starts_with("https:")||query.starts_with("http:"){let url=reqwest::Url::parse(query).map_err(|_|"Enlace no válido.")?;if url.scheme()!="https"||!url.username().is_empty()||url.password().is_some()||!matches!(url.host_str(),Some("soundcloud.com"|"www.soundcloud.com"))||url.path().trim_matches('/').split('/').count()!=2{return Err("Usa un enlace público de una canción de SoundCloud.".into());}return Ok(format!("https://soundcloud.com{}",url.path()));}
 Ok(format!("scsearch16:{query}"))
}
fn sc_song(raw:&Value)->Option<Value>{let id=raw["id"].as_str()?;if !valid_sc_id(id){return None;}let duration=raw["duration"].as_f64().unwrap_or(0.0);if duration<=0.0{return None;}Some(json!({"id":format!("sc:{id}"),"title":raw["track"].as_str().or(raw["title"].as_str()).unwrap_or("Canción"),"artist":raw["artist"].as_str().or(raw["uploader"].as_str()).unwrap_or("Artista"),"duration":duration,"genre":"SoundCloud","cover":raw["thumbnail"],"permalink":raw["webpage_url"]}))}
fn sc_media_url(value:&str)->bool{reqwest::Url::parse(value).is_ok_and(|u|u.scheme()=="https"&&u.username().is_empty()&&u.password().is_none()&&u.host_str().is_some_and(|h|h.ends_with(".sndcdn.com")||h.ends_with(".soundcloud.com")||h.ends_with(".soundcloud.cloud")))}
#[tauri::command]
pub async fn search_music(query:String,provider:Option<String>,music_only:Option<bool>)->Result<Value,String>{
 if query.trim().is_empty(){return Ok(json!([]));}
 let sc=provider.as_deref()==Some("soundcloud")||query.starts_with("https://soundcloud.com/")||query.starts_with("https://www.soundcloud.com/");let filter=music_only.unwrap_or(true);let direct=query.starts_with("https:");
 let target=if sc{sc_target(query.trim())?}else if filter&&!direct{let clean=query.trim();if clean.chars().count()>280{return Err("La búsqueda es demasiado larga.".into());}query_target(&format!("{clean} official audio"))?.replace("ytsearch12:","ytsearch20:")}else{query_target(&query)?};
 if !sc&&!direct&&provider.as_deref()!=Some("youtube-video"){if let Some(data)=crate::music_catalog::search(query.trim()).await{return Ok(data)}}
 if sc {
    if let Some(rows)=sc_search(query.trim(),direct,filter).await{return Ok(rows)}
 }
 if !sc&&!direct{
    let q=if filter{format!("{} official audio",query.trim())}else{query.trim().to_owned()};
    if let Some(data)=crate::fast_music::search(&q).await{
        let songs:Vec<_>=data["entries"].as_array().into_iter().flatten()
            .filter(|v|!filter||music_candidate(v)).filter_map(song).take(12).collect();
        if !songs.is_empty(){return Ok(json!(songs))}
    }
 }
 tauri::async_runtime::spawn_blocking(move||{let data=run(&target,true)?;let entries=data["entries"].as_array().cloned().unwrap_or_else(||vec![data]);let songs:Vec<Value>=entries.iter().filter(|raw|!filter||direct||if sc{let d=raw["duration"].as_f64().unwrap_or(0.0);(35.0..=900.0).contains(&d)&&!raw["title"].as_str().unwrap_or("").to_lowercase().contains("podcast")}else{music_candidate(raw)}).filter_map(|raw|if sc{sc_song(raw)}else{song(raw)}).take(12).collect();Ok(json!(songs))}).await.map_err(|_|"No se pudo completar la búsqueda.")?
}
#[tauri::command]
pub async fn resolve_music(app:tauri::AppHandle,id:String,provider:Option<String>,verify:Option<bool>)->Result<Value,String>{
 let sc=provider.as_deref()==Some("soundcloud");if if sc{!valid_sc_id(&id)}else{!valid_id(&id)}{return Err("Identificador de canción no válido.".into());}
 if sc{if let Some(track)=sc_resolve(&id).await{return track}}
 if !sc{
    use tauri::Manager;
    let root=app.path().app_cache_dir().map_err(|e|e.to_string())?.join("native-stream-v1");
    #[cfg(debug_assertions)]
    let root=match std::env::var("HIKIBI_TEST_RUN").ok().and_then(|v|v.parse::<u64>().ok()){
        Some(n)=>std::env::temp_dir().join(format!("hikibi-playback-{n}")),None=>root
    };
    return crate::playback::resolve(&id,verify.unwrap_or(false),root).await
 }
 tauri::async_runtime::spawn_blocking(move||{let target=if sc{format!("https://api.soundcloud.com/tracks/{id}")}else{format!("https://www.youtube.com/watch?v={id}")};let data=extract(&target,false,verify.unwrap_or(false))?;
 if data["is_drm"].as_bool()==Some(true)||data["availability"].as_str().is_some_and(|v|matches!(v,"premium_only"|"subscriber_only"|"needs_auth"|"private")){return Err("Esta canción no está disponible públicamente.".into());}
 let url=data["url"].as_str().filter(|u|if sc{sc_media_url(u)}else{media_url(u)}).ok_or("La fuente no devolvió audio compatible.")?;let codec=data["acodec"].as_str().unwrap_or("");if codec=="none"{return Err("No se encontró audio.".into());}
 let mut result=if sc{sc_song(&data)}else{song(&data)}.ok_or("No se encontraron datos de la canción.")?;result["url"]=json!(url);result["codec"]=json!(codec);result["bitrate"]=data["abr"].clone();result["streamType"]=json!(if data["protocol"].as_str().unwrap_or("").contains("m3u8"){"hls"}else{"direct"});Ok(result)
 }).await.map_err(|_|"No se pudo resolver la canción.")?
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn rejects_non_youtube_urls_and_invalid_ids() {
        assert!(query_target("https://127.0.0.1/private").is_err());
        assert!(query_target("https://youtube.com.evil.test/watch?v=5NV6Rdv1a3I").is_err());
        assert!(!valid_id("../bad"));
        assert_eq!(query_target("https://music.youtube.com/watch?v=5NV6Rdv1a3I").unwrap(), "https://www.youtube.com/watch?v=5NV6Rdv1a3I");
    }
    #[test] fn accepts_only_https_media_hosts() {
        assert!(media_url("https://r1.googlevideo.com/videoplayback?test=1"));
        assert!(!media_url("http://r1.googlevideo.com/audio"));
        assert!(!media_url("https://googlevideo.com.evil.test/audio"));
    }
    #[test] fn normalizes_title_for_lyrics() {
        let data = song(&json!({"id":"5NV6Rdv1a3I","title":"Daft Punk - Get Lucky (Official Audio) ft. Pharrell Williams","channel":"Daft Punk"})).unwrap();
        assert_eq!(data["title"], "Get Lucky"); assert_eq!(data["artist"], "Daft Punk");
    }
    #[test]fn music_filter_rejects_spoken_videos(){assert!(!music_candidate(&json!({"title":"Daft Punk gameplay walkthrough","duration":200,"channel":"Gaming"})));assert!(!music_candidate(&json!({"title":"Official Audio 10 hour loop","duration":36000})));assert!(music_candidate(&json!({"title":"Get Lucky","duration":248,"channel":"Daft Punk - Topic"})));assert!(music_candidate(&json!({"title":"Daft Punk - Get Lucky (Official Audio)","duration":248})));}
    #[test]
    fn preserves_artist_credits() {
        let data=song(&json!({"id":"12345678901","title":"Example","channel":"Band","artists":["A & B","C, D"]})).unwrap();
        assert_eq!(data["artists"],json!(["A & B","C, D"]));
    }
    #[test]fn soundcloud_hosts_are_validated(){assert!(sc_target("https://soundcloud.com/artist/track").is_ok());assert!(sc_target("https://soundcloud.com.evil.test/a/b").is_err());assert!(sc_media_url("https://playback.media-streaming.soundcloud.cloud/track.m3u8"));assert!(!sc_media_url("https://soundcloud.cloud.evil.test/a"));assert!(!valid_sc_id("../1"));}

}

fn offline_base(app:&tauri::AppHandle,id:&str)->Result<PathBuf,String>{
    use tauri::Manager;
    let (provider,key)=id.split_once(':').ok_or("ID invalido")?;
    if !match provider {"yt"=>valid_id(key),"sc"=>valid_sc_id(key),_=>false}{return Err("ID invalido".into())}
    let dir=app.path().app_local_data_dir().map_err(|e|e.to_string())?.join("offline-pc");
    std::fs::create_dir_all(&dir).map_err(|e|e.to_string())?;
    Ok(dir.join(format!("{provider}-{key}")))
}
#[tauri::command]
pub async fn offline_path(app:tauri::AppHandle,id:String)->Result<Option<String>,String>{
    let base=offline_base(&app,&id)?;
    Ok(["m4a","webm","mp3"].iter().map(|ext|base.with_extension(ext)).find(|p|p.is_file()).map(|p|p.to_string_lossy().into_owned()))
}
static DOWNLOADS:AtomicUsize=AtomicUsize::new(0);
struct Download;
impl Drop for Download{fn drop(&mut self){DOWNLOADS.fetch_sub(1,Ordering::Release);}}
#[tauri::command]
pub async fn download_song(app:tauri::AppHandle,id:String,url:String)->Result<(),String>{
    if offline_path(app.clone(),id.clone()).await?.is_some(){return Ok(())}
    let base=offline_base(&app,&id)?;
    let valid=if id.starts_with("yt:"){media_url(&url)}else{sc_media_url(&url)};
    if !valid{return Err("Proveedor no admitido".into())}
    DOWNLOADS.try_update(Ordering::AcqRel,Ordering::Acquire,|n|(n<3).then_some(n+1)).map_err(|_|"Ya hay tres descargas activas")?;
    let _slot=Download;
    let mut response=reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(300)).build()
        .map_err(|_|"Cliente no disponible")?.get(url).send().await.map_err(|_|"Fallo de red")?;
    if response.status()!=reqwest::StatusCode::OK{return Err("Descarga no disponible".into())}
    let ext=match response.headers().get("content-type").and_then(|v|v.to_str().ok()).unwrap_or("").split(';').next(){
        Some("audio/mp4")=>"m4a",Some("audio/webm")=>"webm",Some("audio/mpeg")=>"mp3",_=>return Err("Formato no compatible".into())
    };
    let dest=base.with_extension(ext);
    let part=base.with_extension(format!("{}.part",std::process::id()));
    let mut file=std::fs::File::create_new(&part).map_err(|_|"Descarga ya iniciada o sin espacio")?;
    let result=async {
        use std::io::Write;
        let mut size=0u64;
        while let Some(chunk)=response.chunk().await.map_err(|_|"Descarga interrumpida")?{
            size+=chunk.len() as u64;
            if size>150*1024*1024{return Err("Archivo demasiado grande")}
            file.write_all(&chunk).map_err(|_|"No se pudo guardar")?;
        }
        if size==0{return Err("Audio vacio")}
        file.sync_all().map_err(|_|"Error de escritura")?;
        drop(file);
        std::fs::rename(&part,dest).map_err(|_|"No se pudo finalizar")
    }.await;
    if result.is_err(){let _=std::fs::remove_file(part);}
    result.map_err(String::from)
}

// Keep OAuth on the API origin. Never forward it to the streaming CDN.
fn sc_api(path:&str)->Option<reqwest::RequestBuilder>{
    let token=std::env::var("SOUNDCLOUD_ACCESS_TOKEN").ok().filter(|s|!s.is_empty())?;
    Some(crate::playback::client().get(format!("https://api.soundcloud.com/{path}"))
        .timeout(std::time::Duration::from_secs(5))
        .header("Authorization",format!("OAuth {token}")))
}
fn sc_metadata(row:&Value)->Option<Value>{
    if row["access"]!="playable" {return None}
    let id=row["id"].as_u64().map(|n|n.to_string()).or_else(||Some(row["urn"].as_str()?.strip_prefix("soundcloud:tracks:")?.to_owned()))?;
    sc_song(&json!({"id":id,"duration":row["duration"].as_f64()?/1000.,"title":row["title"],
        "artist":row["user"]["username"],"thumbnail":row["artwork_url"],"webpage_url":row["permalink_url"]}))
}
async fn sc_search(q:&str,direct:bool,filter:bool)->Option<Value>{
    let req=if direct{sc_api("resolve")?.query(&[("url",q)])}
        else{sc_api("tracks")?.query(&[("q",q),("access","playable"),("limit","20"),("linked_partitioning","true")])};
    let data:Value=req.send().await.ok()?.error_for_status().ok()?.json().await.ok()?;
    if direct{return Some(json!([sc_metadata(&data)?]))}
    let rows:Vec<_>=data["collection"].as_array()?.iter().filter_map(sc_metadata)
        .filter(|s|!filter||((35.0..=900.0).contains(&s["duration"].as_f64().unwrap_or_default())&&!s["title"].as_str().unwrap_or("").to_lowercase().contains("podcast"))).take(12).collect();
    (!rows.is_empty()).then(||json!(rows))
}
async fn sc_resolve(id:&str)->Option<Result<Value,String>>{
    let meta:Value=sc_api(&format!("tracks/{id}"))?.send().await.ok()?.error_for_status().ok()?.json().await.ok()?;
    if matches!(meta["access"].as_str(),Some("blocked"|"preview")){return Some(Err("SoundCloud: pista completa no disponible".into()))}
    let mut result=sc_metadata(&meta)?;
    let streams:Value=sc_api(&format!("tracks/{id}/streams"))?.send().await.ok()?.error_for_status().ok()?.json().await.ok()?;
    for key in ["hls_aac_160_url","hls_aac_96_url","hls_mp3_128_url","http_mp3_128_url"]{
        if let Some(url)=streams[key].as_str().filter(|s|sc_media_url(s)){
            result["url"]=json!(url);
            result["streamType"]=json!(if key.starts_with("hls"){"hls"}else{"direct"});
            result["codec"]=json!(if key.contains("aac"){"aac"}else{"mp3"});
            return Some(Ok(result))
        }
    }
    None
}


fn clip_key(text:&str)->String {
    text.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect()
}
fn clip_score(title:&str, channel:&str, song:&str, artist:&str)->Option<u8>{
    let lower=title.to_lowercase();
    if ["lyrics","lyric video","official audio","visualizer","karaoke","letra oficial","audio oficial","sped up","slowed"]
        .iter().any(|s|lower.contains(*s)&&!song.to_lowercase().contains(*s)){return None}
    let key=clip_key(title);
    let needle=clip_key(song);
    if needle.is_empty()||!key.contains(&needle){return None}
    let name=clip_key(artist);
    let by=clip_key(channel);
    let matches=!name.is_empty()&&(key.contains(&name)||by.contains(&name));
    let official=["official video","music video","video oficial","vídeo oficial","videoclip","official mv","official m/v"," mv"," m/v"].iter().any(|s|lower.contains(*s));
    if !matches && !name.is_empty() && !official{return None}
    Some(4*u8::from(matches)+3*u8::from(official)+u8::from(by.ends_with("vevo")))
}
#[tauri::command]
pub async fn resolve_music_video(id:String,title:String,artist:String,exclude:Option<String>)->Result<Value,String>{
    if (!id.is_empty()&&!valid_id(&id))||title.chars().count()>280||artist.chars().count()>280{return Err("Video no válido".into())}
    tauri::async_runtime::spawn_blocking(move||{
        let mut seen=std::collections::HashSet::<String>::new();
        if let Some(old)=exclude{seen.insert(old);}
        let artist=artist.trim().trim_end_matches(" - Topic").split([',','&']).next().unwrap_or("").trim();
        let track=title.split_once(" - ").filter(|(a,_)|!artist.is_empty()&&clip_key(a).contains(&clip_key(artist))).map_or(title.as_str(),|(_,b)|b);
        let clean=track.split(" (").next().unwrap_or(track).split(" [").next().unwrap_or(track).trim();
        let mut fallback=Vec::new();
        let mut attempts=0;
        for suffix in ["official music video","video oficial",""]{
            if clean.is_empty(){break}
            let query=format!("ytsearch12:{artist} {clean} {suffix}");
            let Ok(found)=run(&query,true) else {continue};
            let mut ranked=Vec::new();
            for entry in found["entries"].as_array().into_iter().flatten(){
                let Some(v)=entry["id"].as_str().filter(|s|valid_id(s)) else{continue};
                let name=entry["title"].as_str().unwrap_or("");
                let channel=entry["channel"].as_str().or_else(||entry["uploader"].as_str()).unwrap_or("");
                if let Some(score)=clip_score(name,channel,clean,artist){
                    ranked.push((score,v.to_owned()));
                }
            }
            ranked.sort_by_key(|(score,_)|std::cmp::Reverse(*score));
            for (score,v) in ranked{
                if score<4{if artist.is_empty(){fallback.push(v)}continue}
                if !seen.insert(v.clone()){continue}
                if let Some(result)=public_clip(&v){return Ok(result)}
                attempts+=1;
                if attempts>=3{break}
            }
            if attempts>=3{break}
        }
        if valid_id(&id){fallback.push(id)}
        for v in fallback.into_iter().filter(|v|seen.insert(v.clone())).take(2){
            if let Some(result)=public_clip(&v){return Ok(result)}
        }
        Err("No se encontró un video público compatible.".into())
    }).await.map_err(|_|"No se pudo buscar el video")?
}
fn public_clip(v:&str)->Option<Value>{
    let data=extract_with_format(&format!("https://www.youtube.com/watch?v={v}"),false,false,Some("bestvideo[ext=mp4][vcodec^=avc1][protocol=https]/best[ext=mp4][protocol=https]/best[protocol=https]")).ok()?;
    if data["is_drm"].as_bool()==Some(true)||data["availability"].as_str().is_some_and(|v|matches!(v,"premium_only"|"subscriber_only"|"needs_auth"|"private")){return None}
    let url=data["url"].as_str().filter(|u|media_url(u))?;
    Some(json!({"url":url,"id":v,"duration":data["duration"]}))
}
#[cfg(test)]
mod clip_tests{
    use super::clip_score;
    #[test]fn ranks_video(){
        assert!(clip_score("ABC - Sun (Official Video)","ABC","Sun","ABC")>clip_score("Sun","ABC","Sun","ABC"));
        assert!(clip_score("Sun (Official Audio)","ABC","Sun","ABC").is_none());
        assert!(clip_score("Moon","ABC","Sun","ABC").is_none());
    }
}
