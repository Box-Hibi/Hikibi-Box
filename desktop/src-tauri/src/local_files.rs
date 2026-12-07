use serde_json::{Value,json};
use std::{path::Path,io::Read};
pub const DISCORD_INVITE:&str="https://discord.gg/4P532p78KM";

pub fn validate_theme(bytes:&[u8])->Result<Value,String>{
 if bytes.len()>65536{return Err("El archivo supera los 64 KB".into());}
 let text=std::str::from_utf8(bytes).map_err(|_|"Este archivo no es JSON UTF-8; el formato binario no es compatible")?.trim_start_matches('\u{feff}');
 let data:Value=serde_json::from_str(text).map_err(|_|"El archivo no contiene JSON válido")?;
 if data["format"]!="HiKibiBox.theme"||data["version"]!=1{return Err("Formato de tema desconocido. Se requiere HiKibiBox.theme versión 1".into());}
 let label=|key:&str,required:bool|->Result<String,String>{let v=data[key].as_str().unwrap_or("");if v.chars().count()>60||v.chars().any(char::is_control)||(required&&v.trim().is_empty()){return Err("Nombre o autor no válido".into());}Ok(v.trim().to_string())};
 let mode=data["mode"].as_str().filter(|s|matches!(*s,"dark"|"light")).ok_or("Modo no válido")?;
 let mut colors=serde_json::Map::new();for key in ["background","panel","text","muted","accent"]{let value=data["colors"][key].as_str().ok_or("Color no válido")?;if value.len()!=7||!value.starts_with('#')||!value[1..].bytes().all(|c|c.is_ascii_hexdigit()){return Err("Los colores deben usar #RRGGBB".into());}colors.insert(key.into(),json!(value.to_lowercase()));}
 let mut glass=serde_json::Map::new();for (key,min,max) in [("opacity",20.0,100.0),("blur",0.0,40.0),("radius",0.0,32.0)]{let n=data["glass"][key].as_f64().filter(|n|n.is_finite()&&*n>=min&&*n<=max).ok_or("Ajuste visual fuera de rango")?;glass.insert(key.into(),json!(n));}glass.insert("artworkGlow".into(),json!(data["glass"]["artworkGlow"].as_bool().ok_or("Ajuste de portada no válido")?));
 Ok(json!({"format":"HiKibiBox.theme","version":1,"name":label("name",true)?,"author":label("author",false)?,"mode":mode,"colors":colors,"glass":glass}))
}
fn read_data(path:&Path)->Result<Value,String>{
 let extension=path.extension().and_then(|e|e.to_str()).unwrap_or("").to_lowercase();
 if !["dat","json","boxtheme","datbox","tim","datbox tim"].contains(&extension.as_str()){return Err("Extensión no compatible".into());}
 let file=std::fs::File::open(path).map_err(|_|"No se pudo abrir el archivo seleccionado")?;
 let meta=file.metadata().map_err(|e|e.to_string())?;if !meta.is_file()||meta.len()>65536{return Err("Selecciona un archivo de hasta 64 KB".into());}
 let mut bytes=Vec::new();file.take(65537).read_to_end(&mut bytes).map_err(|e|e.to_string())?;validate_theme(&bytes)
}
#[tauri::command]
pub async fn read_local_data_file(path:String)->Result<Value,String>{tauri::async_runtime::spawn_blocking(move||read_data(Path::new(&path))).await.map_err(|e|e.to_string())?}
#[cfg(windows)]
pub fn pick_file(filter:&str)->Result<Option<std::path::PathBuf>,String>{
 use windows_sys::Win32::UI::Controls::Dialogs::*;
 let filter:Vec<u16>=filter.encode_utf16().collect();let mut buffer=vec![0u16;32768];
 let mut picker:OPENFILENAMEW=unsafe{std::mem::zeroed()};picker.lStructSize=std::mem::size_of::<OPENFILENAMEW>() as u32;picker.lpstrFilter=filter.as_ptr();picker.lpstrFile=buffer.as_mut_ptr();picker.nMaxFile=buffer.len() as u32;picker.Flags=OFN_FILEMUSTEXIST|OFN_PATHMUSTEXIST|OFN_EXPLORER|OFN_NOCHANGEDIR;
 // All pointers refer to live, writable buffers until the native modal returns.
 if unsafe{GetOpenFileNameW(&mut picker)}==0{let code=unsafe{CommDlgExtendedError()};return if code==0{Ok(None)}else{Err(format!("No se pudo abrir el selector ({code})"))};}
 let end=buffer.iter().position(|&n|n==0).unwrap_or(buffer.len());Ok(Some(String::from_utf16(&buffer[..end]).map_err(|_|"Ruta no válida")?.into()))
}
#[tauri::command]
pub async fn choose_local_data_file()->Result<Option<Value>,String>{
 #[cfg(windows)]{tauri::async_runtime::spawn_blocking(||{pick_file("Temas HiKibi Box\0*.boxTheme;*.json;*.dat;*.datbox;*.tim\0\0")?.map(|p|read_data(&p)).transpose()}).await.map_err(|e|e.to_string())?}
 #[cfg(not(windows))]{Err("Selector disponible en Windows".into())}
}
#[tauri::command]
pub fn open_discord_invite()->Result<(),String>{
 #[cfg(windows)]{use windows_sys::Win32::UI::Shell::ShellExecuteW;let url:Vec<u16>=DISCORD_INVITE.encode_utf16().chain(Some(0)).collect();let verb:Vec<u16>="open".encode_utf16().chain(Some(0)).collect();let result=unsafe{ShellExecuteW(std::ptr::null_mut(),verb.as_ptr(),url.as_ptr(),std::ptr::null(),std::ptr::null(),1)} as isize;if result>32{Ok(())}else{Err("No se pudo abrir el navegador".into())}}
 #[cfg(not(windows))]{Err("Disponible en Windows".into())}
}
#[cfg(test)]mod tests{use super::*;#[test]fn rejects_unknown_binary_and_large_files(){assert!(validate_theme(&[0xff,0,1]).is_err());assert!(validate_theme(br#"{"format":"another"}"#).is_err());assert!(validate_theme(&vec![b' ';65537]).is_err());}#[test]fn validated_theme_drops_executable_fields(){let value=json!({"format":"HiKibiBox.theme","version":1,"name":"Mi tema","mode":"dark","colors":{"background":"#000000","panel":"#111111","text":"#ffffff","muted":"#aaaaaa","accent":"#123456"},"glass":{"opacity":80,"blur":20,"radius":12,"artworkGlow":false},"script":"bad"});let result=validate_theme(value.to_string().as_bytes()).unwrap();assert!(result.get("script").is_none());}}
#[tauri::command]
pub fn open_social_link(site:String)->Result<(),String>{
 let url=match site.as_str(){"discord"=>DISCORD_INVITE,"tiktok"=>"https://www.tiktok.com/@hikibi.box?_r=1&_t=ZS-9BqLTm57ol4","github"=>"https://github.com/Box-Hibi/Hikibi-Box#hikibi-box-para-windows-pc",_=>return Err("Enlace no autorizado".into())};
 #[cfg(windows)]{use windows_sys::Win32::UI::Shell::ShellExecuteW;let url:Vec<u16>=url.encode_utf16().chain(Some(0)).collect();let verb:Vec<u16>="open".encode_utf16().chain(Some(0)).collect();let result=unsafe{ShellExecuteW(std::ptr::null_mut(),verb.as_ptr(),url.as_ptr(),std::ptr::null(),std::ptr::null(),1)} as isize;if result>32{Ok(())}else{Err("No se pudo abrir el navegador".into())}}
 #[cfg(not(windows))]{let _=url;Err("Disponible en Windows".into())}
}
#[tauri::command]
pub fn open_profile_discord(url:String)->Result<(),String>{
 let parsed=url::Url::parse(&url).map_err(|_|"Enlace de Discord no válido")?;
 if url.len()>300||parsed.scheme()!="https"||!parsed.username().is_empty()||parsed.password().is_some()||parsed.port().is_some()||!matches!(parsed.host_str(),Some("discord.gg"|"discord.com"|"www.discord.com"))||parsed.path()=="/"{return Err("Usa un enlace HTTPS de Discord".into());}
 #[cfg(windows)]{use windows_sys::Win32::UI::Shell::ShellExecuteW;let target:Vec<u16>=parsed.as_str().encode_utf16().chain(Some(0)).collect();let verb:Vec<u16>="open".encode_utf16().chain(Some(0)).collect();let result=unsafe{ShellExecuteW(std::ptr::null_mut(),verb.as_ptr(),target.as_ptr(),std::ptr::null(),std::ptr::null(),1)} as isize;if result>32{Ok(())}else{Err("No se pudo abrir Discord".into())}}
 #[cfg(not(windows))]{Err("Disponible en Windows".into())}
}
