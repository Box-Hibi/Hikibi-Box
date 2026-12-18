mod discord18;
mod system17;
pub mod auth;
use tauri::Manager;
use tauri_plugin_deep_link::DeepLinkExt;
mod music_catalog;
mod library_view;
mod pipe;
mod native;
mod playback;
mod fast_music;
pub mod audio;
pub mod metadata;
pub mod catalog;
pub mod music;
pub mod translation;
pub mod themes;
pub mod artwork;
pub mod playlists;
pub mod releases;
pub mod efficiency;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| { if let Some(window)=app.get_webview_window("main") { let _=window.unminimize(); let _=window.show(); let _=window.set_focus(); } }))
        .plugin(tauri_plugin_deep_link::init())
        .setup(|app| { #[cfg(all(windows, debug_assertions))] app.deep_link().register_all()?; efficiency::configure(app.handle());pipe::start(); tauri::WebviewWindowBuilder::from_config(app.handle(), &app.config().app.windows[0])?.build()?; system17::start(app.handle()); Ok(()) })
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![discord18::discord_app,discord18::discord_server,discord18::discord_connect,system17::setup_toolbar,system17::sync_desktop,current_game,music::resolve_music_video,auth::auth_storage_get,auth::auth_storage_set,auth::auth_storage_remove,auth::auth_open_browser,music_catalog::music_artist,music_catalog::music_release,library_view::saved_catalog_ids,library_view::forget_download,native::deck,native::stage_audio, audio::resolve_direct_stream, metadata::read_audio_metadata, catalog::search_catalog, catalog::get_catalog_track, catalog::get_track_lyrics, music::search_music, music::resolve_music, music::offline_path, music::download_song, translation::translate_line, themes::fetch_theme, artwork::search_artwork, playlists::import_public_playlist, releases::release_news, efficiency::track_gain, efficiency::set_cache_budget])
        .build(tauri::generate_context!())
        .expect("No se pudo iniciar HIKIBIBOX").run(|_,event|if matches!(event,tauri::RunEvent::Exit){pipe::shutdown();native::shutdown()});
}

#[tauri::command]
async fn current_game()->String{tauri::async_runtime::spawn_blocking(||{#[cfg(windows)] {use std::os::windows::process::CommandExt;let Ok(out)=std::process::Command::new("tasklist").args(["/FO","CSV","/NH"]).creation_flags(0x08000000).output() else{return String::new()};let list=String::from_utf8_lossy(&out.stdout).to_lowercase();for (exe,name) in [("valorant-win64-shipping.exe","VALORANT"),("fortniteclient-win64-shipping.exe","Fortnite"),("gta5.exe","GTA V"),("gta5_enhanced.exe","GTA V Enhanced"),("cs2.exe","Counter-Strike 2"),("league of legends.exe","League of Legends"),("robloxplayerbeta.exe","Roblox"),("minecraft.windows.exe","Minecraft"),("rdr2.exe","Red Dead Redemption 2"),("rocketleague.exe","Rocket League"),("overwatch.exe","Overwatch"),("eldenring.exe","Elden Ring"),("genshinimpact.exe","Genshin Impact")]{if list.lines().any(|l|l.starts_with(&format!("\"{}\"",exe))){return name.to_owned()}}}String::new()}).await.unwrap_or_default()}
