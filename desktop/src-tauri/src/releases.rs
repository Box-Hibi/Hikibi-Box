use serde_json::{Value,json};
#[tauri::command]
pub async fn release_news()->Result<Value,String>{
 let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(15)).user_agent("HiKibiBox").build().map_err(|e|e.to_string())?;
 let mut news=Vec::new();
 // Pagination retains all published notes instead of truncating to the last five.
 for page in 1..=20{
  let mut response=client.get(format!("https://api.github.com/repos/Box-Hibi/Hikibi-Box/releases?per_page=100&page={page}")).send().await.map_err(|_|"No se pudieron consultar novedades")?;
  if !response.status().is_success(){return Err("No se pudieron consultar las versiones publicadas".into());}
  let mut bytes=vec![];while let Some(chunk)=response.chunk().await.map_err(|_|"Lectura interrumpida")?{if bytes.len()+chunk.len()>4_000_000{return Err("Novedades demasiado extensas".into());}bytes.extend_from_slice(&chunk);}
  let values:Vec<Value>=serde_json::from_slice(&bytes).map_err(|_|"Datos de novedades no válidos")?;let count=values.len();
  news.extend(values.into_iter().filter(|v|v["draft"]!=true).map(|v|json!({"id":v["id"],"name":v["name"],"body":v["body"],"date":v["published_at"]})));
  if count<100{break;}
 }
 Ok(Value::Array(news))
}
