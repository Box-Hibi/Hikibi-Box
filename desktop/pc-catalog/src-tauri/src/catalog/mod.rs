//! Public Audius catalog. Only fixed provider endpoints are requested.
use serde_json::{json, Value};
use std::time::Duration;

async fn read_json(url: reqwest::Url) -> Result<Value, String> {
    let client = reqwest::Client::builder().timeout(Duration::from_secs(15)).user_agent("HIKIBIBOX/0.1").build().map_err(|_| "No se pudo iniciar la conexión.")?;
    let response = client.get(url).send().await.map_err(|_| "No se pudo conectar con el proveedor. Revisa tu conexión.")?;
    if !response.status().is_success() { return Err(match response.status().as_u16() {
        401 | 403 => "La fuente requiere permisos o bloqueó la solicitud.",
        429 => "Demasiadas consultas. Espera un momento y vuelve a intentar.",
        _ => "El proveedor de música no está disponible.",
    }.into()); }
    response.json().await.map_err(|_| "Respuesta del proveedor no válida.".into())
}

#[tauri::command]
pub async fn search_catalog(query: String) -> Result<Value, String> {
    if query.chars().count() > 150 { return Err("La búsqueda es demasiado larga.".into()); }
    let endpoint = if query.trim().is_empty() { "trending" } else { "search" };
    let mut url = reqwest::Url::parse(&format!("https://api.audius.co/v1/tracks/{endpoint}")).map_err(|_| "Proveedor no válido.")?;
    url.query_pairs_mut().append_pair("app_name", "HIKIBIBOX").append_pair("limit", "40");
    if !query.trim().is_empty() { url.query_pairs_mut().append_pair("query", query.trim()); }
    read_json(url).await
}

#[tauri::command]
pub async fn get_catalog_track(id: String) -> Result<Value, String> {
    if id.is_empty() || id.len() > 64 || !id.bytes().all(|c| c.is_ascii_alphanumeric()) { return Err("Identificador de canción no válido.".into()); }
    let url = reqwest::Url::parse(&format!("https://api.audius.co/v1/tracks/{id}?app_name=HIKIBIBOX")).map_err(|_| "Proveedor no válido.")?;
    read_json(url).await
}

#[tauri::command]
pub async fn search_lyrics(query: String) -> Result<Value, String> {
    let key = std::env::var("MUSIXMATCH_API_KEY").ok().filter(|key| !key.is_empty()).ok_or("La búsqueda global por letra necesita una clave de Musixmatch. Puedes buscar en las letras LRC de tu biblioteca.")?;
    if !(3..=150).contains(&query.trim().chars().count()) { return Err("Escribe un fragmento de entre 3 y 150 caracteres.".into()); }
    let mut url = reqwest::Url::parse("https://api.musixmatch.com/ws/1.1/track.search").map_err(|_| "Proveedor no válido.")?;
    url.query_pairs_mut().append_pair("apikey", &key).append_pair("q_lyrics", query.trim()).append_pair("page_size", "8").append_pair("s_track_rating", "desc");
    let data = read_json(url).await?;
    if data["message"]["header"]["status_code"].as_u64() != Some(200) { return Err("El proveedor de letras rechazó la consulta. Revisa la clave y los permisos de la cuenta.".into()); }
    let matches: Vec<Value> = data["message"]["body"]["track_list"].as_array().into_iter().flatten().map(|item| json!({ "title": item["track"]["track_name"], "artist": item["track"]["artist_name"] })).collect();
    Ok(json!(matches))
}

/// Automatic track lyrics from LRCLIB; no credentials or arbitrary URLs accepted.
#[tauri::command]
pub async fn get_track_lyrics(title: String, artist: String, duration: f64) -> Result<Option<Value>, String> {
    if title.trim().is_empty() || artist.trim().is_empty() || title.chars().count() > 300 || artist.chars().count() > 300 {
        return Err("Los datos de la canción no son válidos.".into());
    }
    let mut url = reqwest::Url::parse("https://lrclib.net/api/get").map_err(|_| "Proveedor no válido.")?;
    url.query_pairs_mut().append_pair("track_name", title.trim()).append_pair("artist_name", artist.trim());
    if duration.is_finite() && duration > 0.0 && duration < 86400.0 { url.query_pairs_mut().append_pair("duration", &duration.round().to_string()); }
    let client = reqwest::Client::builder().timeout(Duration::from_secs(12)).user_agent("HIKIBIBOX/0.1").build().map_err(|_| "No se pudo iniciar la conexión.")?;
    let response = client.get(url).send().await.map_err(|_| "No se pudo conectar con LRCLIB.")?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        let mut search=reqwest::Url::parse("https://lrclib.net/api/search").map_err(|_|"Proveedor no válido")?;
        search.query_pairs_mut().append_pair("track_name",title.trim()).append_pair("artist_name",artist.trim());
        let data=client.get(search).send().await.map_err(|_|"No se pudo buscar letras")?.json::<Value>().await.map_err(|_|"Respuesta no válida")?;
        let norm=|s:&str|s.trim().to_lowercase();
        let matches=data.as_array().into_iter().flatten().filter(|v|norm(v["trackName"].as_str().unwrap_or(""))==norm(&title)&&norm(v["artistName"].as_str().unwrap_or(""))==norm(&artist)&&v["syncedLyrics"].is_string()&&(duration<=0.|| (v["duration"].as_f64().unwrap_or(-100.)-duration).abs()<=3.));
        return Ok(matches.min_by(|a,b|(a["duration"].as_f64().unwrap_or(0.)-duration).abs().total_cmp(&(b["duration"].as_f64().unwrap_or(0.)-duration).abs())).cloned());
    }
    if !response.status().is_success() { return Err("LRCLIB no está disponible. Inténtalo de nuevo.".into()); }
    response.json::<Value>().await.map(Some).map_err(|_| "Respuesta de letras no válida.".into())
}
