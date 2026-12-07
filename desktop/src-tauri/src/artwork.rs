use tauri::Manager;
use serde_json::Value;
#[tauri::command]
pub async fn search_artwork(app:tauri::AppHandle,title:String,artist:String)->Result<Value,String>{if !enabled(&app){return Ok(serde_json::json!({"results":[]}));}if title.len()>600||artist.len()>600||title.trim().is_empty(){return Err("Datos de canción no válidos.".into());}let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(8)).build().map_err(|_|"No se pudo iniciar la búsqueda de portada.")?;let response=client.get("https://itunes.apple.com/search").query(&[("term",format!("{title} {artist}")),("media","music".into()),("entity","song".into()),("limit","8".into())]).send().await.map_err(|_|"No se pudo buscar la portada.")?;if !response.status().is_success(){return Err("Carátulas no disponibles.".into());}response.json().await.map_err(|_|"Datos de carátula no válidos.".into())}

fn enabled(app:&tauri::AppHandle)->bool{app.path().app_config_dir().ok().and_then(|dir|std::fs::read_to_string(dir.join("itunes-artwork.txt")).ok()).is_some_and(|value|value=="true")}
#[tauri::command]
pub async fn set_artwork_enabled(app:tauri::AppHandle,enabled:bool)->Result<(),String>{let dir=app.path().app_config_dir().map_err(|e|e.to_string())?;tokio::fs::create_dir_all(&dir).await.map_err(|e|e.to_string())?;tokio::fs::write(dir.join("itunes-artwork.txt"),if enabled{"true"}else{"false"}).await.map_err(|e|e.to_string())}
