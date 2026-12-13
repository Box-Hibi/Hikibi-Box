//! Proveedor HTTPS directo: no introduce anuncios ni requiere extraer páginas.
use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum StreamFormat { Ogg, Opus, M4a }

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectStream {
    pub url: String,
    pub format: StreamFormat,
    pub mime_type: String,
}

#[tauri::command]
pub fn resolve_direct_stream(url: String) -> Result<DirectStream, String> {
    let parsed = Url::parse(url.trim()).map_err(|_| "El enlace no es válido.")?;
    if parsed.scheme() != "https" || parsed.host_str().is_none() || !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Usa un enlace HTTPS directo, sin credenciales.".into());
    }
    let extension = parsed.path().rsplit('.').next().unwrap_or("").to_lowercase();
    let (format, mime) = match extension.as_str() {
        "ogg" => (StreamFormat::Ogg, "audio/ogg"),
        "opus" => (StreamFormat::Opus, "audio/ogg; codecs=opus"),
        "m4a" => (StreamFormat::M4a, "audio/mp4"),
        _ => return Err("El enlace debe apuntar a un archivo .ogg, .opus o .m4a.".into()),
    };
    Ok(DirectStream { url: parsed.to_string(), format, mime_type: mime.into() })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn supports_formats_and_signed_query() {
        for (extension, expected) in [("ogg", StreamFormat::Ogg), ("opus", StreamFormat::Opus), ("M4A", StreamFormat::M4a)] {
            let stream = resolve_direct_stream(format!("https://example.com/audio.{extension}?token=123")).unwrap();
            assert_eq!(stream.format, expected);
            assert!(stream.url.ends_with("?token=123"));
        }
    }
    #[test]
    fn rejects_pages_and_unsafe_schemes() {
        for url in ["file:///music.ogg", "http://example.com/a.ogg", "https://user:pass@example.com/a.ogg", "https://example.com/watch?v=123"] {
            assert!(resolve_direct_stream(url.into()).is_err());
        }
    }
}
