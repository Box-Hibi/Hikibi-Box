use serde_json::{json,Value};
async fn get(client:&reqwest::Client,url:&str)->Result<Value,String>{let mut response=client.get(url).send().await.map_err(|_|"No se pudo consultar el artista")?;if !response.status().is_success(){return Err("Artista no disponible".into());}let mut bytes=vec![];while let Some(chunk)=response.chunk().await.map_err(|_|"Respuesta incompleta")?{if bytes.len()+chunk.len()>1_000_000{return Err("Respuesta demasiado grande".into());}bytes.extend_from_slice(&chunk);}serde_json::from_slice(&bytes).map_err(|_|"Datos del artista no válidos".into())}
#[tauri::command]
pub async fn artist_profile(name:String)->Result<Value,String>{
 if name.trim().is_empty()||name.len()>300{return Err("Nombre de artista no válido".into());}
 let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(8)).redirect(reqwest::redirect::Policy::none()).build().map_err(|e|e.to_string())?;
 let mut url=reqwest::Url::parse("https://api.deezer.com/search/artist").unwrap();url.query_pairs_mut().append_pair("q",&name).append_pair("limit","8");let found=get(&client,url.as_str()).await?;
 let artist=found["data"].as_array().and_then(|a|a.iter().find(|v|v["name"].as_str().is_some_and(|n|n.to_lowercase()==name.trim().to_lowercase()))).ok_or("No se encontró una ficha exacta del artista")?;
 let id=artist["id"].as_u64().ok_or("Artista no válido")?;let detail=get(&client,&format!("https://api.deezer.com/artist/{id}")).await?;
 let mut genre=Value::Null;if let Ok(top)=get(&client,&format!("https://api.deezer.com/artist/{id}/top?limit=1")).await{if let Some(album)=top["data"][0]["album"]["id"].as_u64(){if let Ok(data)=get(&client,&format!("https://api.deezer.com/album/{album}")).await{genre=data["genres"]["data"][0]["name"].clone();}}}
 let picture=detail["picture_xl"].as_str().filter(|s|reqwest::Url::parse(s).is_ok_and(|u|u.scheme()=="https"&&u.host_str().is_some_and(|h|h.ends_with(".dzcdn.net"))));
 Ok(json!({"name":detail["name"],"picture":picture,"fans":detail["nb_fan"].as_u64(),"link":format!("https://www.deezer.com/artist/{id}"),"genre":genre}))
}
#[tauri::command]
pub async fn search_artists(query:String)->Result<Value,String>{
 if query.trim().is_empty()||query.len()>160{return Err("Búsqueda no válida".into());}
 let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(8)).redirect(reqwest::redirect::Policy::none()).build().map_err(|e|e.to_string())?;
 let mut url=reqwest::Url::parse("https://api.deezer.com/search/artist").unwrap();url.query_pairs_mut().append_pair("q",query.trim()).append_pair("limit","12");let data=get(&client,url.as_str()).await?;
 Ok(Value::Array(data["data"].as_array().unwrap_or(&vec![]).iter().filter_map(|a|{let id=a["id"].as_u64()?;let name=a["name"].as_str()?;let picture=a["picture_medium"].as_str().filter(|s|reqwest::Url::parse(s).is_ok_and(|u|u.scheme()=="https"&&u.host_str().is_some_and(|h|h.ends_with(".dzcdn.net"))));Some(json!({"id":format!("deezer:{id}"),"name":name,"picture":picture}))}).collect()))
}
