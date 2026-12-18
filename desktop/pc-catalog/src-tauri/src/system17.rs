use tauri::{Emitter, Manager};
use tauri_plugin_thumbar::{Button, ThumbarExt};
use std::{sync::{Mutex,mpsc}, time::{Duration,SystemTime,UNIX_EPOCH}};
use souvlaki::{MediaControls,MediaControlEvent,MediaMetadata,MediaPlayback,MediaPosition,PlatformConfig};
use discord_rich_presence::{activity,DiscordIpc,DiscordIpcClient};

#[derive(serde::Deserialize)]
pub struct Snapshot {
    title:String, artist:String, cover:String, duration:f64, position:f64,
    playing:bool, discord:String, windows:bool,
}
static STATE:Mutex<Option<mpsc::Sender<Snapshot>>>=Mutex::new(None);
#[tauri::command]
pub fn sync_desktop(snapshot:Snapshot){
    if let Ok(state)=STATE.lock(){if let Some(tx)=state.as_ref(){let _=tx.send(snapshot);}}
}

#[tauri::command]
pub async fn setup_toolbar(window:tauri::WebviewWindow)->Result<(),String>{
    let buttons=[("back","Anterior"),("toggle","Reproducir / Pausar"),("next","Siguiente")]
        .iter().enumerate().map(|(i,(name,tip))|
            Button::new(i as u32+1, format!("media/{}.ico",name)).tooltip(*tip).event("hb-toolbar")
        ).collect();
    window.thumbar().initialize(&window,buttons,None).map_err(|e|e.to_string())
}

pub fn start(app:&tauri::AppHandle){
    let Some(window)=app.get_webview_window("main") else{return};
    let Ok(handle)=window.hwnd() else{return};
    let hwnd=handle.0 as usize;
    let app=app.clone();
    let (tx,rx)=mpsc::channel::<Snapshot>();
    if let Ok(mut slot)=STATE.lock(){*slot=Some(tx)}
    std::thread::spawn(move||{
        let mut controls:Option<MediaControls>=None;
        let mut last=String::new();
        let mut client:Option<DiscordIpcClient>=None;
        let mut connected=String::new();
        while let Ok(mut s)=rx.recv(){
            while let Ok(newer)=rx.try_recv(){s=newer}
            let pos=s.position.clamp(0.,864000.);
            let duration=s.duration.clamp(0.,864000.);
            if s.windows && !s.title.is_empty(){
                if controls.is_none(){
                    let cfg=PlatformConfig{dbus_name:"hikibibox",display_name:"HiKibi Box",hwnd:Some(hwnd as *mut _)};
                    if let Ok(mut c)=MediaControls::new(cfg){
                        let a=app.clone();
                        if c.attach(move|event|{
                            let action=match event{
                                MediaControlEvent::Play=>"play",MediaControlEvent::Pause|MediaControlEvent::Stop=>"pause",
                                MediaControlEvent::Toggle=>"toggle",MediaControlEvent::Next=>"next",MediaControlEvent::Previous=>"back",
                                MediaControlEvent::SetPosition(p)=>{let _=a.emit("hb-seek",p.0.as_secs_f64());return},
                                _=>return
                            };
                            let _=a.emit("hb-control",action);
                        }).is_ok(){controls=Some(c);}
                    }
                }
                if let Some(c)=controls.as_mut(){
                    let id=format!("{}|{}|{}|{}",s.title,s.artist,s.cover,duration as u64);
                    if id!=last{
                        let art=if s.cover.starts_with("https://"){Some(s.cover.as_str())}else{None};
                        let mut info=MediaMetadata{title:Some(&s.title),artist:Some(&s.artist),album:None,cover_url:art,duration:Some(Duration::from_secs_f64(duration))};
                        if c.set_metadata(info.clone()).is_err(){info.cover_url=None;let _=c.set_metadata(info);}
                        last=id;
                    }
                    let progress=Some(MediaPosition(Duration::from_secs_f64(pos)));
                    let _=c.set_playback(if s.playing{MediaPlayback::Playing{progress}}else{MediaPlayback::Paused{progress}});
                }
            }else if let Some(mut c)=controls.take(){let _=c.set_playback(MediaPlayback::Stopped);last.clear();}
            let enabled=s.playing && !s.title.is_empty() && (17..=20).contains(&s.discord.len()) && s.discord.bytes().all(|x|x.is_ascii_digit());
            if !enabled || connected!=s.discord {
                if let Some(mut ipc)=client.take(){let _=ipc.clear_activity();let _=ipc.close();}
                connected.clear();
            }
            if !enabled{continue}
            if client.is_none(){
                let mut ipc=DiscordIpcClient::new(&s.discord);
                if ipc.connect().is_err(){let _=app.emit("hb-discord","Abre Discord en este equipo y revisa el ID.");continue}
                connected=s.discord.clone();client=Some(ipc);
            }
            let now=SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs() as i64;
            let start=now-pos as i64;
            let mut stamp=activity::Timestamps::new().start(start);
            if duration>pos{stamp=stamp.end(start+duration as i64)}
            let payload=activity::Activity::new().activity_type(activity::ActivityType::Listening)
                .details(s.title.chars().take(100).collect::<String>()).state(s.artist.chars().take(100).collect::<String>()).timestamps(stamp);
            if let Some(ipc)=client.as_mut(){
                if ipc.set_activity(payload).is_err(){client=None;let _=app.emit("hb-discord","No se pudo enviar la actividad.");}
                else{let _=app.emit("hb-discord","Actividad enviada a Discord");}
            }
        }
    });
}
