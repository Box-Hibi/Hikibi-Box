use std::{io::{Read,Write},net::TcpListener,time::{Duration,Instant}};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD,Engine};
use sha2::{Digest,Sha256};
use serde_json::{Value,json};
use url::Url;
const INVITE:&str="https://discord.gg/4eFGkYukW4";
const REDIRECT:&str="http://127.0.0.1:43827/discord";
#[tauri::command]
pub fn discord_app()->String{
    option_env!("HIKIBI_DISCORD_CLIENT_ID").filter(|s|(17..=20).contains(&s.len())&&s.bytes().all(|b|b.is_ascii_digit())).unwrap_or_default().to_owned()
}
fn launch(url:&str)->Result<(),String>{
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    let target:Vec<u16>=url.encode_utf16().chain(Some(0)).collect();
    let verb:Vec<u16>="open".encode_utf16().chain(Some(0)).collect();
    let result=unsafe{ShellExecuteW(std::ptr::null_mut(),verb.as_ptr(),target.as_ptr(),std::ptr::null(),std::ptr::null(),1)} as isize;
    if result>32{Ok(())}else{Err("Abre la invitación en tu navegador.".into())}
}
#[tauri::command]
pub fn discord_server()->Result<(),String>{launch(INVITE)}
fn callback(listener:TcpListener,state:String)->Result<String,String>{
    listener.set_nonblocking(true).map_err(|_|"No se pudo iniciar la conexión.")?;
    let start=Instant::now();
    while start.elapsed()<Duration::from_secs(120){
        if let Ok((mut stream,_))=listener.accept(){
            let _=stream.set_nonblocking(false);
            let _=stream.set_read_timeout(Some(Duration::from_secs(2)));
            let mut data=[0u8;8192];
            let Ok(n)=stream.read(&mut data) else{continue};
            let req=String::from_utf8_lossy(&data[..n]);
            let Some(path)=req.split_whitespace().nth(1) else{continue};
            if !path.starts_with("/discord?"){continue}
            let Ok(url)=Url::parse(&format!("http://127.0.0.1:43827{path}"))else{continue};
            if !url.query_pairs().any(|(k,v)|k=="state"&&v==state.as_str()){continue}
            let _=stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\n\r\nVuelve a HiKibi Box para consultar el resultado.");
            let code=url.query_pairs().find(|(k,_)|k=="code").map(|(_,v)|v.into_owned());
            return code.ok_or_else(||"Se canceló la vinculación.".to_string())
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    Err("Tiempo agotado. Inténtalo de nuevo.".into())
}
#[tauri::command]
pub async fn discord_connect()->Result<Value,String>{
    let id=discord_app();
    if id.is_empty(){return Err("El acceso con Discord no está configurado.".into())}
    let listener=TcpListener::bind("127.0.0.1:43827").map_err(|_|"Ya hay una conexión abierta.")?;
    let state=uuid::Uuid::new_v4().to_string();
    let verifier=format!("{}{}",uuid::Uuid::new_v4().simple(),uuid::Uuid::new_v4().simple());
    let challenge=URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let mut url=Url::parse("https://discord.com/oauth2/authorize").unwrap();
    url.query_pairs_mut().extend_pairs([("client_id",id.as_str()),("response_type","code"),("redirect_uri",REDIRECT),("scope","identify"),("state",state.as_str()),("code_challenge",challenge.as_str()),("code_challenge_method","S256")]);
    launch(url.as_str())?;
    let code=tauri::async_runtime::spawn_blocking(move||callback(listener,state)).await.map_err(|_|"No se recibió respuesta.")??;
    let http=reqwest::Client::builder().timeout(Duration::from_secs(12)).build().map_err(|_|"Sin conexión")?;
    let token:Value=http.post("https://discord.com/api/v10/oauth2/token")
        .form(&[("client_id",id.as_str()),("code",code.as_str()),("grant_type","authorization_code"),("redirect_uri",REDIRECT),("code_verifier",verifier.as_str())])
        .send().await.map_err(|_|"No hay conexión con Discord.")?.error_for_status().map_err(|_|"Discord rechazó el acceso.")?
        .json().await.map_err(|_|"Respuesta inválida.")?;
    let user:Value=http.get("https://discord.com/api/v10/users/@me").bearer_auth(token["access_token"].as_str().ok_or("Acceso inválido.")?)
        .send().await.map_err(|_|"No hay conexión con Discord.")?.error_for_status().map_err(|_|"Acceso denegado.")?
        .json().await.map_err(|_|"Respuesta inválida.")?;
    Ok(json!({"name":user["global_name"].as_str().or_else(||user["username"].as_str()).ok_or("Perfil inválido.")?,"id":user["id"]}))
}