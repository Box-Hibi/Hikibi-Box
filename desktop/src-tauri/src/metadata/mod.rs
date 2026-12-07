//! Extrae etiquetas y portadas de los bytes seleccionados por el usuario.
use base64::{engine::general_purpose::STANDARD, Engine};
use lofty::{file::{AudioFile, TaggedFileExt}, probe::Probe, tag::Accessor};
use serde::Serialize;
use std::io::Cursor;
mod cover;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackMetadata {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub genre: Option<String>,
    pub cover_url: Option<String>,
    pub duration_seconds: f64,
}

pub fn parse_metadata(bytes: &[u8]) -> Result<TrackMetadata, String> {
    let file = Probe::new(Cursor::new(bytes)).guess_file_type().map_err(|e| e.to_string())?
        .read().map_err(|e| e.to_string())?;
    metadata_from_file(file)
}

fn metadata_from_file(file:lofty::file::TaggedFile)->Result<TrackMetadata,String>{
    let tag = file.primary_tag().or_else(|| file.first_tag());
    let cover_url = tag.and_then(|t| t.pictures().first()).and_then(|picture| {
        cover::square_png(picture.data()).ok().map(|(png,_,_)|format!("data:image/png;base64,{}",STANDARD.encode(png)))
    });
    Ok(TrackMetadata {
        title: tag.and_then(|t| t.title().map(|s| s.into_owned())),
        artist: tag.and_then(|t| t.artist().map(|s| s.into_owned())),
        album: tag.and_then(|t| t.album().map(|s| s.into_owned())),
        genre: tag.and_then(|t| t.genre().map(|s| s.into_owned())),
        cover_url,
        duration_seconds: file.properties().duration().as_secs_f64(),
    })
}

fn read_path(path:&std::path::Path)->Result<TrackMetadata,String>{
    let info=std::fs::metadata(path).map_err(|_|"No se pudo abrir el archivo de audio")?;
    if !info.is_file()||info.len()>2_000_000_000{return Err("Selecciona un archivo de audio de hasta 2 GB".into());}
    // Lofty reads from the file rather than copying the full song through IPC.
    metadata_from_file(Probe::open(path).map_err(|e|e.to_string())?.read().map_err(|e|e.to_string())?)
}
#[tauri::command]
pub async fn read_audio_file_metadata(path:String)->Result<TrackMetadata,String>{tauri::async_runtime::spawn_blocking(move||read_path(std::path::Path::new(&path))).await.map_err(|e|e.to_string())?}
#[tauri::command]
pub async fn choose_audio_metadata()->Result<Option<TrackMetadata>,String>{
    #[cfg(windows)]{tauri::async_runtime::spawn_blocking(||crate::local_files::pick_file("Audio\0*.mp3;*.flac;*.m4a;*.wav;*.ogg;*.opus;*.aac\0\0")?.map(|p|read_path(&p)).transpose()).await.map_err(|e|e.to_string())?}
    #[cfg(not(windows))]{Err("Disponible en Windows".into())}
}

#[tauri::command]
pub async fn read_audio_metadata(request: tauri::ipc::Request<'_>) -> Result<TrackMetadata, String> {
    let bytes = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) if bytes.len() <= 64 * 1024 * 1024 => bytes.clone(),
        _ => return Err("Se esperan bytes de audio (máximo 64 MiB para etiquetas).".into()),
    };
    tauri::async_runtime::spawn_blocking(move || parse_metadata(&bytes))
        .await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_audio_returns_error() { assert!(parse_metadata(b"not an audio file").is_err()); }
    #[test]
    fn reads_wav_title_and_duration() {
        let mut body = b"WAVEfmt ".to_vec();
        body.extend_from_slice(&16_u32.to_le_bytes());
        body.extend_from_slice(&1_u16.to_le_bytes()); // PCM
        body.extend_from_slice(&1_u16.to_le_bytes()); // mono
        body.extend_from_slice(&8000_u32.to_le_bytes());
        body.extend_from_slice(&16000_u32.to_le_bytes());
        body.extend_from_slice(&2_u16.to_le_bytes());
        body.extend_from_slice(&16_u16.to_le_bytes());
        let mut info = b"INFOINAM".to_vec();
        info.extend_from_slice(&8_u32.to_le_bytes());
        info.extend_from_slice(b"Prueba\0\0");
        body.extend_from_slice(b"LIST");
        body.extend_from_slice(&(info.len() as u32).to_le_bytes());
        body.extend_from_slice(&info);
        body.extend_from_slice(b"data");
        body.extend_from_slice(&16000_u32.to_le_bytes());
        body.resize(body.len() + 16000, 0);
        let mut wav = b"RIFF".to_vec();
        wav.extend_from_slice(&(body.len() as u32).to_le_bytes());
        wav.extend_from_slice(&body);
        let metadata = parse_metadata(&wav).unwrap();
        assert_eq!(metadata.title.as_deref(), Some("Prueba"));
        assert!((metadata.duration_seconds - 1.0).abs() < 0.01);
    }
}
