pub mod extractor_budget;
pub mod extractor_service;
use tauri::Manager;
use tauri_plugin_deep_link::DeepLinkExt;
pub mod auth;
pub mod music_jobs;
pub mod stream_cache;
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
pub mod artists;
pub mod downloads;
pub mod local_files;
pub mod taskbar;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| { if let Some(window)=app.get_webview_window("main") { let _=window.unminimize(); let _=window.show(); let _=window.set_focus(); } }))
        .plugin(tauri_plugin_deep_link::init())
        .register_asynchronous_uri_scheme_protocol("music-cache", |context, request, responder| { let app=context.app_handle().clone(); tauri::async_runtime::spawn(async move {responder.respond(stream_cache::serve(app,request).await);}); })
        .register_asynchronous_uri_scheme_protocol("offline", |context, request, responder| {let app=context.app_handle().clone();tauri::async_runtime::spawn_blocking(move||responder.respond(downloads::serve(&app,request)));})
        .setup(|app| {
            #[cfg(all(windows, debug_assertions))]
            app.deep_link().register_all()?;
 efficiency::configure(app.handle()); let window=tauri::WebviewWindowBuilder::from_config(app.handle(), &app.config().app.windows[0])?.visible(false).on_page_load(|window,payload|{if matches!(payload.event(),tauri::webview::PageLoadEvent::Finished){let _=window.show();}}).build()?; taskbar::attach(&window); Ok(()) })
        .on_window_event(|window,event|{match event{tauri::WindowEvent::Focused(active)=>downloads::set_active(window.app_handle(),*active&&!window.is_minimized().unwrap_or(false)),tauri::WindowEvent::Resized(_)=>downloads::set_active(window.app_handle(),window.is_focused().unwrap_or(false)&&!window.is_minimized().unwrap_or(false)),_=>{}}})
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![auth::auth_storage_get, auth::auth_storage_set, auth::auth_storage_remove, auth::auth_open_browser, downloads::downloads_active, stream_cache::cached_audio, stream_cache::prepare_cached_audio, stream_cache::activate_cached_audio, stream_cache::clear_audio_cache, music_jobs::cancel_music_request, downloads::download_storage, artists::search_artists, local_files::open_social_link, taskbar::update_taskbar, taskbar::taskbar_status, audio::resolve_direct_stream, metadata::read_audio_metadata, catalog::search_catalog, catalog::get_catalog_track, catalog::get_track_lyrics, music::search_music, music::resolve_music, translation::translate_line, themes::fetch_theme, artwork::search_artwork, artwork::set_artwork_enabled, playlists::import_public_playlist, releases::release_news, efficiency::track_gain, efficiency::set_cache_budget, artists::artist_profile, downloads::downloaded_tracks, downloads::download_track, downloads::remove_download, local_files::read_local_data_file, local_files::choose_local_data_file, local_files::open_discord_invite, local_files::open_profile_discord, metadata::read_audio_file_metadata, metadata::choose_audio_metadata])
        .build(tauri::generate_context!())
        .expect("No se pudo iniciar HIKIBIBOX")
        .run(|_,event|{if matches!(event,tauri::RunEvent::Exit){extractor_service::shutdown();}});
}
