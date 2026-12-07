//! Keyless import of small public theme documents. No executable code or asset fetching.
use std::time::Duration;
fn valid_url(url:&reqwest::Url)->bool{
 if url.scheme()!="https" || !url.username().is_empty() || url.password().is_some() || url.port().is_some_and(|p|p!=443){return false;}
 let host=url.host_str().unwrap_or("").trim_end_matches('.').to_lowercase();
 if !host.contains('.')||host.ends_with(".local")||host.ends_with(".localhost")||host.starts_with('['){return false;}
 if let Ok(ip)=host.parse::<std::net::Ipv4Addr>() {let octets=ip.octets();return !ip.is_private()&&!ip.is_loopback()&&!ip.is_link_local()&&!ip.is_multicast()&&!ip.is_unspecified()&&octets[0]!=0&&octets[0]<240&&!(octets[0]==100&&(64..=127).contains(&octets[1]));}
 true
}
#[tauri::command]
pub async fn fetch_theme(url:String)->Result<String,String>{
 if url.len()>4096{return Err("El enlace es demasiado largo.".into());}
 let url=reqwest::Url::parse(&url).map_err(|_|"Enlace no válido.")?;if !valid_url(&url){return Err("Usa un enlace HTTPS público al archivo de tema.".into());}
 let client=reqwest::Client::builder().timeout(Duration::from_secs(15)).redirect(reqwest::redirect::Policy::custom(|attempt|{if attempt.previous().len()>=3||!valid_url(attempt.url()){attempt.error("Redirección no permitida")}else{attempt.follow()}})).build().map_err(|_|"No se pudo iniciar la descarga.")?;
 let mut response=client.get(url).send().await.map_err(|_|"No se pudo descargar el tema. Comprueba el enlace y la conexión.")?;
 if !response.status().is_success(){return Err("El enlace no está disponible o ha caducado.".into());}
 if response.content_length().is_some_and(|n|n>65536){return Err("El tema supera el límite de 64 KB.".into());}
 let mut bytes=Vec::new();while let Some(chunk)=response.chunk().await.map_err(|_|"La descarga se interrumpió.")?{if bytes.len()+chunk.len()>65536{return Err("El tema supera el límite de 64 KB.".into());}bytes.extend_from_slice(&chunk);}
 String::from_utf8(bytes).map_err(|_|"El tema debe ser un archivo JSON en UTF-8.".into())
}
#[cfg(test)]mod tests{use super::*;#[test]fn public_theme_urls(){for url in ["http://example.com/theme.json","https://127.0.0.1/a","https://192.168.1.1/a","https://user:password@example.com/a","https://example.com:8080/a","https://[::1]/a"]{assert!(!valid_url(&reqwest::Url::parse(url).unwrap()));}assert!(valid_url(&reqwest::Url::parse("https://cdn.discordapp.com/attachments/example/theme.boxTheme?ex=123").unwrap()));}}
