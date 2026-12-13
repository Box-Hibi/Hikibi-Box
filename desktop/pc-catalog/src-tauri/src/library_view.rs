use tauri::Manager;

// One directory scan instead of one IPC round trip per track.
#[tauri::command]
pub async fn saved_catalog_ids(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let root = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("offline-pc");
    let mut files = match tokio::fs::read_dir(root).await {
        Ok(files) => files,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(e.to_string()),
    };
    let mut ids = Vec::new();
    while let Some(entry) = files.next_entry().await.map_err(|e| e.to_string())? {
        let path = entry.path();
        if !matches!(path.extension().and_then(|s|s.to_str()),Some("m4a"|"webm"|"mp3")) {continue}
        if let Some((provider, id)) = path.file_stem().and_then(|s|s.to_str()).and_then(|s|s.split_once('-')) {
            if matches!(provider, "yt"|"sc") && entry.file_type().await.is_ok_and(|t|t.is_file()) {
                ids.push(format!("{provider}:{id}"));
            }
        }
    }
    Ok(ids)
}

#[tauri::command]
pub async fn forget_download(app: tauri::AppHandle, id: String) -> Result<(), String> {
    // The renderer can only name a validated catalog ID. It never supplies a file path.
    if let Some(file) = crate::music::offline_path(app, id).await? {
        tokio::fs::remove_file(file).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}
