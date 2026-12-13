//! Windows-only OAuth persistence. Never log URLs, codes, or decrypted session data.
use std::{collections::BTreeMap, sync::Mutex};
use tauri::Manager;
static STORAGE_LOCK: Mutex<()> = Mutex::new(());
const MAX_BYTES: usize = 262144;

fn valid_key(key: &str) -> Result<(), String> {
    let slot = key.strip_prefix("hikibibox-auth-flow-").and_then(|s|s.strip_suffix("-code-verifier"))
        .map(|id|id.len()==32 && id.bytes().all(|b|b.is_ascii_hexdigit())).unwrap_or(false);
    if slot || matches!(key, "hikibibox-auth" | "hikibibox-auth-code-verifier" | "hikibibox-auth-flows-code-verifier" | "hikibibox-auth-user" | "hikibibox-oauth-pending" | "hikibibox-auth-project") { Ok(()) }
    else { Err("Clave de autenticación no autorizada".into()) }
}

#[cfg(windows)]
fn protect(bytes: &[u8], encrypt: bool) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::{Foundation::LocalFree, Security::Cryptography::*};
    let input = CRYPT_INTEGER_BLOB { cbData: bytes.len() as u32, pbData: bytes.as_ptr() as *mut u8 };
    let mut output: CRYPT_INTEGER_BLOB = unsafe { std::mem::zeroed() };
    // User-scoped DPAPI: deliberately do not set CRYPTPROTECT_LOCAL_MACHINE.
    let ok = unsafe {
        if encrypt { CryptProtectData(&input, std::ptr::null(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut output) }
        else { CryptUnprotectData(&input, std::ptr::null_mut(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut output) }
    };
    if ok == 0 { return Err("No se pudo acceder al almacenamiento protegido de Windows".into()); }
    let result = unsafe { std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec() };
    unsafe { std::ptr::write_bytes(output.pbData, 0, output.cbData as usize); LocalFree(output.pbData.cast()); }
    Ok(result)
}
#[cfg(not(windows))]
fn protect(_: &[u8], _: bool) -> Result<Vec<u8>, String> { Err("Autenticación disponible en Windows".into()) }

fn read(path: &std::path::Path) -> Result<BTreeMap<String,String>,String> {
    use std::io::Read;
    let file = match std::fs::File::open(path) {
        Ok(file) => file,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(BTreeMap::new()),
        Err(_) => return Err("No se pudo leer la sesión protegida".into()),
    };
    let mut bytes = Vec::new();
    file.take(MAX_BYTES as u64 + 1).read_to_end(&mut bytes).map_err(|_| "No se pudo leer la sesión")?;
    if bytes.len() > MAX_BYTES { return Err("Almacenamiento de sesión demasiado grande".into()); }
    let mut plaintext = protect(&bytes, false)?;
    let result = serde_json::from_slice(&plaintext).map_err(|_| "Sesión protegida dañada".into());
    plaintext.fill(0);
    result
}

fn write(path: &std::path::Path, values: &BTreeMap<String,String>) -> Result<(),String> {
    use std::io::Write;
    let mut plaintext = serde_json::to_vec(values).map_err(|_| "No se pudo guardar la sesión")?;
    if plaintext.len() > MAX_BYTES / 2 { return Err("Sesión demasiado grande".into()); }
    let encrypted = protect(&plaintext, true);
    plaintext.fill(0);
    let encrypted = encrypted?;
    let temporary = path.with_extension("tmp");
    let mut file = std::fs::File::create(&temporary).map_err(|_| "No se pudo guardar la sesión protegida")?;
    file.write_all(&encrypted).and_then(|_| file.sync_all()).map_err(|_| "No se pudo guardar la sesión protegida")?;
    drop(file);
    #[cfg(windows)] {
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::Storage::FileSystem::{MoveFileExW,MOVEFILE_REPLACE_EXISTING,MOVEFILE_WRITE_THROUGH};
        let source: Vec<u16> = temporary.as_os_str().encode_wide().chain(Some(0)).collect();
        let target: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
        if unsafe { MoveFileExW(source.as_ptr(),target.as_ptr(),MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH) } == 0 {
            return Err("No se pudo reemplazar la sesión protegida".into());
        }
    }
    #[cfg(not(windows))] { return Err("Autenticación disponible en Windows".into()); }
    Ok(())
}

async fn access(app: tauri::AppHandle, key: String, mutation: Option<Option<String>>) -> Result<Option<String>,String> {
    valid_key(&key)?;
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = STORAGE_LOCK.lock().map_err(|_| "Almacenamiento ocupado")?;
        let directory = app.path().app_data_dir().map_err(|_| "Directorio no disponible")?;
        std::fs::create_dir_all(&directory).map_err(|_| "Directorio no disponible")?;
        let path = directory.join("auth-session.dpapi");
        let mut values = read(&path)?;
        if let Some(value) = mutation {
            match value { Some(value) => { values.insert(key.clone(),value); }, None => {values.remove(&key);} }
            write(&path,&values)?;
        }
        Ok(values.get(&key).cloned())
    }).await.map_err(|_| "No se pudo acceder a la sesión")?
}
#[tauri::command]
pub async fn auth_storage_get(app: tauri::AppHandle,key:String)->Result<Option<String>,String>{access(app,key,None).await}
#[tauri::command]
pub async fn auth_storage_set(app: tauri::AppHandle,key:String,value:String)->Result<(),String>{
    if value.len()>MAX_BYTES/2{return Err("Sesión demasiado grande".into());}
    access(app,key,Some(Some(value))).await.map(|_|())
}
#[tauri::command]
pub async fn auth_storage_remove(app: tauri::AppHandle,key:String)->Result<(),String>{access(app,key,Some(None)).await.map(|_|())}

fn validate_authorize(raw: &str, project: &str) -> Result<url::Url,String> {
    let invalid = || "Destino OAuth no autorizado".to_string();
    let base = url::Url::parse(project).map_err(|_|invalid())?;
    let url = url::Url::parse(raw).map_err(|_|invalid())?;
    if base.scheme()!="https" || !base.host_str().unwrap_or("").ends_with(".supabase.co") || base.port().is_some() ||
       !base.username().is_empty() || base.password().is_some() || base.path()!="/" || base.query().is_some() || base.fragment().is_some() ||
       raw.len()>8192 || url.origin()!=base.origin() || url.path()!="/auth/v1/authorize" ||
       !url.username().is_empty() || url.password().is_some() || url.fragment().is_some() {return Err(invalid());}
    let params: Vec<_> = url.query_pairs().collect();
    let exactly = |key:&str,value:&str| params.iter().filter(|(k,_)| k==key).count()==1 && params.iter().any(|(k,v)|k==key && v==value);
    if !exactly("provider","google") || !exactly("redirect_to","hikibibox://auth/callback") || !exactly("code_challenge_method","s256") ||
       params.iter().filter(|(k,v)| k=="code_challenge" && !v.is_empty()).count()!=1 {return Err(invalid());}
    Ok(url)
}
#[tauri::command]
pub async fn auth_open_browser(url:String,project_url:String)->Result<(),String>{
    let url=validate_authorize(&url,&project_url)?;
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(windows)] {
            use windows_sys::Win32::UI::Shell::ShellExecuteW;
            let target:Vec<u16>=url.as_str().encode_utf16().chain(Some(0)).collect();
            let verb:Vec<u16>="open".encode_utf16().chain(Some(0)).collect();
            let result=unsafe{ShellExecuteW(std::ptr::null_mut(),verb.as_ptr(),target.as_ptr(),std::ptr::null(),std::ptr::null(),1)} as isize;
            if result>32{Ok(())}else{Err("No se pudo abrir el navegador externo".into())}
        }
        #[cfg(not(windows))] {let _=url;Err("Disponible en Windows".into())}
    }).await.map_err(|_|"No se pudo abrir el navegador")?
}

#[cfg(test)] mod tests {
    use super::*;
    #[test] fn rejects_untrusted_browser_destinations() {
        let base="https://example.supabase.co";
        let valid=format!("{base}/auth/v1/authorize?provider=google&redirect_to=hikibibox%3A%2F%2Fauth%2Fcallback&code_challenge=abc&code_challenge_method=s256");
        assert!(validate_authorize(&valid,base).is_ok());
        for candidate in [valid.replace("https:","http:"),valid.replace("example.supabase.co","evil.test"),valid.replace("provider=google","provider=github"),valid.replace("/authorize","/logout"),format!("{valid}&provider=google")] {
            assert!(validate_authorize(&candidate,base).is_err());
        }
        assert!(valid_key("../../outside").is_err());
    }
    #[cfg(windows)]
    #[test] fn windows_encrypts_and_restores_without_plaintext() {
        let input=b"test-only-session-not-a-real-token";
        let encrypted=protect(input,true).unwrap();
        assert!(!encrypted.windows(input.len()).any(|w|w==input));
        assert_eq!(protect(&encrypted,false).unwrap(),input);
        assert!(protect(b"corrupt",false).is_err());
    }
}
