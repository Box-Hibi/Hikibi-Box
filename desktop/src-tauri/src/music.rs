//! Public YouTube search and audio resolution through a locally bundled yt-dlp.
//! No browser cookies, account credentials, embedded player, or DRM handling.
use serde_json::{json, Value};
use std::path::PathBuf;
fn tool_dir() -> Result<PathBuf, String> {
    let packaged = std::env::current_exe().map_err(|_| "No se pudo localizar la app.")?.parent().ok_or("Ruta no válida.")?.join("tools/audio");
    if packaged.join("yt-dlp.exe").is_file() && packaged.join("node.exe").is_file() { return Ok(packaged); }
    let development = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tools/audio");
    if cfg!(debug_assertions) && development.join("yt-dlp.exe").is_file() { return Ok(development); }
    Err(format!("Motor incompleto en {}. Deben existir yt-dlp.exe y node.exe dentro de tools/audio junto al ejecutable. Extrae el paquete completo o instala HiKibi Box.", packaged.display()))
}
fn valid_id(id: &str) -> bool { id.len() == 11 && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_') }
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
pub(crate) fn run_job(target:&str,flat:bool,job:&crate::music_jobs::Job)->Result<Value,String>{
 loop {job.wait()?;let result=crate::extractor_service::request(&tool_dir()?,target,flat,job);if result.as_ref().err().is_some_and(|e|e=="preempted"){continue;}return result;}
}
pub(crate) fn song(raw: &Value) -> Option<Value> {
    let id = raw["id"].as_str()?;
    if !valid_id(id) || raw["is_live"].as_bool() == Some(true) { return None; }
    let full = raw["title"].as_str().unwrap_or("Canción");
    let channel = raw["channel"].as_str().or(raw["uploader"].as_str()).unwrap_or("Artista").trim_end_matches(" - Topic");
    let (inferred_artist, inferred_title) = full.split_once(" - ").unwrap_or((channel, full));
    let mut title = raw["track"].as_str().unwrap_or(inferred_title).trim().to_owned();
    for suffix in [" (official", " [official", " (lyrics)", " [lyrics]", " (audio)", " (video)", " ft.", " feat."] {
        if let Some(index) = title.to_lowercase().find(suffix) { title.truncate(index); }
    }
    let artist = raw["artist"].as_str().unwrap_or(inferred_artist);
    Some(json!({ "id": format!("yt:{id}"), "title": title.trim(), "artist": artist.trim(), "duration": raw["duration"].as_f64().unwrap_or(0.0),
      "genre": "YouTube", "viewCount":raw["view_count"].as_u64(), "cover": format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"), "permalink": format!("https://www.youtube.com/watch?v={id}") }))
}
fn media_url(value: &str) -> bool {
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
pub async fn search_music(query:String,provider:Option<String>,music_only:Option<bool>,request_id:Option<String>,priority:Option<u8>)->Result<Value,String>{
 let job=crate::music_jobs::Job::new(request_id,priority.unwrap_or(1).min(2))?;
 if query.trim().is_empty(){return Ok(json!([]));}
 let sc=provider.as_deref()==Some("soundcloud")||query.starts_with("https://soundcloud.com/")||query.starts_with("https://www.soundcloud.com/");let filter=music_only.unwrap_or(true);let direct=query.starts_with("https:");
 let target=if sc{sc_target(query.trim())?}else if filter&&!direct{let clean=query.trim();if clean.chars().count()>280{return Err("La búsqueda es demasiado larga.".into());}query_target(&format!("{clean} official audio"))?.replace("ytsearch12:","ytsearch20:")}else{query_target(&query)?};
 tauri::async_runtime::spawn_blocking(move||{let data=run_job(&target,true,&job)?;let entries=data["entries"].as_array().cloned().unwrap_or_else(||vec![data]);let songs:Vec<Value>=entries.iter().filter(|raw|!filter||direct||if sc{let d=raw["duration"].as_f64().unwrap_or(0.0);(35.0..=900.0).contains(&d)&&!raw["title"].as_str().unwrap_or("").to_lowercase().contains("podcast")}else{music_candidate(raw)}).filter_map(|raw|if sc{sc_song(raw)}else{song(raw)}).take(12).collect();Ok(json!(songs))}).await.map_err(|_|"No se pudo completar la búsqueda.")?
}
#[tauri::command]
pub async fn resolve_music(id:String,provider:Option<String>,request_id:Option<String>,priority:Option<u8>)->Result<Value,String>{
 let job=crate::music_jobs::Job::new(request_id,priority.unwrap_or(0).min(3))?;
 let sc=provider.as_deref()==Some("soundcloud");if if sc{!valid_sc_id(&id)}else{!valid_id(&id)}{return Err("Identificador de canción no válido.".into());}
 tauri::async_runtime::spawn_blocking(move||{let target=if sc{format!("https://api.soundcloud.com/tracks/{id}")}else{format!("https://www.youtube.com/watch?v={id}")};let data=run_job(&target,false,&job)?;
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
    #[test]fn soundcloud_hosts_are_validated(){assert!(sc_target("https://soundcloud.com/artist/track").is_ok());assert!(sc_target("https://soundcloud.com.evil.test/a/b").is_err());assert!(sc_media_url("https://playback.media-streaming.soundcloud.cloud/track.m3u8"));assert!(!sc_media_url("https://soundcloud.cloud.evil.test/a"));assert!(!valid_sc_id("../1"));}

}
