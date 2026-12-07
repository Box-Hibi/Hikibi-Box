//! Optional public, keyless translation. Sends only the lyric line and language pair.
use serde_json::Value;
#[tauri::command]
pub async fn translate_line(text:String,from:String,to:String)->Result<String,String>{
 let languages=["en","es","ja","ko","pt","fr","de","it","zh"];
 if text.is_empty() || text.len()>500 || !languages.contains(&from.as_str()) || !languages.contains(&to.as_str()){return Err("Texto o idioma no válido.".into());}
 if from==to{return Ok(text);}
 let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(12)).build().map_err(|_|"No se pudo iniciar la traducción.")?;
 let response=client.get("https://api.mymemory.translated.net/get").query(&[("q",text),("langpair",format!("{from}|{to}"))]).send().await.map_err(|_|"No se pudo conectar con el traductor.")?;
 if !response.status().is_success(){return Err("Traducción no disponible.".into());}
 let data:Value=response.json().await.map_err(|_|"Respuesta de traducción no válida.")?;
 if data["responseStatus"].as_u64()!=Some(200){return Err("Traducción no disponible o límite diario alcanzado.".into());}
 data["responseData"]["translatedText"].as_str().filter(|s|!s.is_empty()).map(str::to_owned).ok_or_else(||"No se encontró traducción.".into())
}
