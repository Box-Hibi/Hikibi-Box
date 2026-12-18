use std::{ffi::{CStr,CString,c_char,c_void},sync::Mutex};
use libloading::Library;
use tauri::Manager;
use serde_json::{Value,json};
type Handle=*mut c_void;
type Str=*const c_char;
struct Player{lib:Library,h:Handle}
// libmpv client API is thread safe. Serialize each deck's command sequence.
unsafe impl Send for Player{}
static DECKS:[Mutex<Option<Player>>;2]=[const{Mutex::new(None)};2];
macro_rules! api {
 ($lib:expr,$name:ident,$ty:ty)=>{unsafe{*$lib.get::<$ty>(stringify!($name).as_bytes()).map_err(|e|e.to_string())?}}
}
fn check(n:i32)->Result<(),String>{if n<0{Err(format!("mpv {n}"))}else{Ok(())}}

pub fn trace(line:&str){
 use std::io::Write;
 let Some(base)=std::env::var_os("LOCALAPPDATA") else{return};
 let dir=std::path::PathBuf::from(base).join("com.hikibibox.desktop/logs");
 let _=std::fs::create_dir_all(&dir);
 let file=dir.join("playback.log");
 if file.metadata().is_ok_and(|m|m.len()>512*1024){let _=std::fs::rename(&file,dir.join("playback.previous.log"));}
 if let Ok(mut out)=std::fs::OpenOptions::new().append(true).create(true).open(file){
  let ts=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis();
  let _=writeln!(out,"{ts} pid={} {line}",std::process::id());
 }
}
#[repr(C)]
struct Event{id:i32,error:i32,userdata:u64,data:Handle}
#[repr(C)]
struct Message{prefix:Str,level:Str,text:Str}
impl Player{
 fn drain(&self,index:usize)->Result<(),String>{
  let next=api!(self.lib,mpv_wait_event,extern "C" fn(Handle,f64)->*const Event);
  for _ in 0..128{
   // libmpv retains ownership until the next wait on this handle.
   let e=unsafe{&*next(self.h,0.)};
   if e.id==21 && self.get("pause")?=="no"{self.set("cache-pause-wait","1.5")?;}
   match e.id{
    0=>break,
    2 if !e.data.is_null()=>{
      let m=unsafe{&*e.data.cast::<Message>()};
      let text=unsafe{CStr::from_ptr(m.text)}.to_string_lossy();
      let kind=["403","404","410","429","timed out","Connection reset","Invalid data","Failed to open","TLS","HTTP error","Audio device"].into_iter().find(|k|text.contains(k)).unwrap_or("decoder/network warning");
      trace(&format!("deck={index} mpv={kind}"));
    },
    7 if !e.data.is_null()=>{
      let end=e.data.cast::<i32>();
      let (reason,error)=unsafe{(*end,*end.add(1))};
      trace(&format!("deck={index} end reason={reason} code={error}"));
    },
    8|21=>trace(&format!("deck={index} event={} codec={} buffer={} pos={}",e.id,self.get("audio-codec-name")?,self.get("demuxer-cache-duration")?,self.get("time-pos")?)),
    _=>{}
   }
  }
  Ok(())
 }

 fn new()->Result<Self,String>{
 let path=std::env::current_exe().map_err(|e|e.to_string())?.with_file_name("libmpv-2.dll");
 let lib=unsafe{Library::new(path)}.map_err(|e|e.to_string())?;
 let h=api!(lib,mpv_create,extern "C" fn()->Handle)();
 if h.is_null(){return Err("mpv_create".into())}
 let p=Self{lib,h};
 let option=api!(p.lib,mpv_set_option_string,extern "C" fn(Handle,Str,Str)->i32);
 for(k,v)in [("config","no"),("ytdl","no"),("vid","no"),("audio-display","no"),("idle","yes"),("keep-open","yes"),("cache","yes"),("cache-secs","45"),("cache-pause-initial","yes"),("cache-pause-wait","0.5"),("demuxer-hysteresis-secs","15"),("network-timeout","40"),("demuxer-max-bytes","8388608"),("demuxer-max-back-bytes","1048576"),("sub-auto","no"),("audio-file-auto","no"),("pause","yes")]{
 check(option(h,CString::new(k).unwrap().as_ptr(),CString::new(v).unwrap().as_ptr())).map_err(|e|format!("{k} {e}"))?;
 }
 check(api!(p.lib,mpv_initialize,extern "C" fn(Handle)->i32)(h))?;
 check(api!(p.lib,mpv_request_log_messages,extern "C" fn(Handle,Str)->i32)(h,c"warn".as_ptr()))?;
 Ok(p)
 }
 fn set(&self,k:&str,v:&str)->Result<(),String>{
 check(api!(self.lib,mpv_set_property_string,extern "C" fn(Handle,Str,Str)->i32)(self.h,CString::new(k).unwrap().as_ptr(),CString::new(v).map_err(|_|"invalid")?.as_ptr()))
 }
 fn cmd(&self,args:&[&str])->Result<(),String>{
 let args=args.iter().map(|a|CString::new(*a)).collect::<Result<Vec<_>,_>>().map_err(|_|"invalid")?;
 let mut ptrs:Vec<_>=args.iter().map(|a|a.as_ptr()).collect();
 ptrs.push(std::ptr::null());
 check(api!(self.lib,mpv_command,extern "C" fn(Handle,*const Str)->i32)(self.h,ptrs.as_ptr()))
 }
 fn get(&self,key:&str)->Result<String,String>{
 let free=api!(self.lib,mpv_free,extern "C" fn(Handle));
 let ptr=api!(self.lib,mpv_get_property_string,extern "C" fn(Handle,Str)->Handle)(self.h,CString::new(key).unwrap().as_ptr());
 if ptr.is_null(){return Ok(String::new())}
 let s=unsafe{CStr::from_ptr(ptr.cast())}.to_string_lossy().into_owned();
 free(ptr);
 Ok(s)
 }
}
impl Drop for Player{fn drop(&mut self){unsafe{if let Ok(f)=self.lib.get::<extern "C" fn(Handle)>(b"mpv_terminate_destroy"){f(self.h)}}}}
fn source(app:&tauri::AppHandle,url:&str)->Result<String,String>{
 if url.starts_with("staged:"){
 for slot in &FILES{
 let file=slot.lock().map_err(|_|"stage")?;
 if let Some(file)=file.as_ref(){
 let path=file.path().to_string_lossy();
 if url==format!("staged:{path}"){return Ok(path.into_owned())}
 }
 }
 return Err("expired".into())
 }
 if crate::playback::owns(url){return Ok(url.into())}
 let u=tauri::Url::parse(url).map_err(|_|"invalid url")?;
 if u.host_str()==Some("asset.localhost"){
 let path=percent_encoding::percent_decode_str(&u.path()[1..]).decode_utf8().map_err(|_|"path")?;
 let path=std::fs::canonicalize(path.as_ref()).map_err(|_|"offline")?;
 let root=app.path().app_local_data_dir().map_err(|_|"dir")?.join("offline-pc").canonicalize().map_err(|_|"dir")?;
 if path.starts_with(root){return Ok(path.to_string_lossy().into_owned())}
 }else if u.scheme()=="https"{return Ok(u.to_string())}
 Err("unsupported source".into())
}
#[tauri::command]
pub async fn deck(app:tauri::AppHandle,index:usize,op:String,value:Option<String>)->Result<Value,String>{
 let mut guard=DECKS.get(index).ok_or("index")?.lock().map_err(|_|"lock")?;
 if guard.is_none(){*guard=Some(Player::new()?)}
 let p=guard.as_ref().unwrap();
 let v=value.as_deref().unwrap_or("");
 p.drain(index)?;
 match op.as_str(){
 "load"=>{let url=source(&app,v)?;p.set("pause","yes")?;p.set("cache-pause-wait","0.5")?;p.cmd(&["loadfile",&url,"replace"])?},
 "stop"=>p.cmd(&["stop"])?,
 "play"=>{if p.get("eof-reached")?=="yes"{p.cmd(&["seek","0","absolute"])?}p.set("pause","no")?},
 "pause"=>p.set("pause","yes")?,
 "seek"=>p.cmd(&["seek",v,"absolute+exact"])?,
 "eq17"=>{
    let gains:Vec<i8>=serde_json::from_str(v).map_err(|_|"eq")?;
    if gains.len()!=10 || gains.iter().any(|n| !(-12..=12).contains(n)){return Err("eq".into())}
    let mut filters=Vec::new();
    let peak=*gains.iter().max().unwrap_or(&0);
    if peak>0{filters.push(format!("volume=volume=-{}dB",peak))}
    for (freq,gain) in [31,62,125,250,500,1000,2000,4000,8000,16000].iter().zip(gains){
        if gain!=0{filters.push(format!("equalizer=f={}:t=o:w=1:g={}",freq,gain))}
    }
    let af=if filters.is_empty(){String::new()}else{format!("lavfi=[{}]",filters.join(","))};
    p.set("af",&af)?;
 },
 "volume"|"mute"=>p.set(&op,v)?,
 "state"=>{
 let num=|k|p.get(k).ok().and_then(|v|v.parse::<f64>().ok());
 return Ok(json!({"pos":num("time-pos"),"duration":num("duration"),"buffer":num("demuxer-cache-duration"),"waiting":p.get("paused-for-cache")?=="yes","idle":p.get("idle-active")?=="yes","paused":p.get("pause")?=="yes","end":p.get("eof-reached")?=="yes","pts":num("audio-pts")}))
 },
 _=>return Err("op".into())
 }
 Ok(Value::Null)
}

static FILES:[Mutex<Option<tempfile::NamedTempFile>>;2]=[const{Mutex::new(None)};2];
#[tauri::command]
pub fn stage_audio(request:tauri::ipc::Request<'_>)->Result<String,String>{
 use std::io::Write;
 let header=|k:&str|request.headers().get(k).and_then(|s|s.to_str().ok()).and_then(|s|s.parse::<usize>().ok()).ok_or("header");
 let mut slot=FILES.get(header("x-deck")?).ok_or("deck")?.lock().map_err(|_|"stage")?;
 let offset=header("x-offset")?;
 if offset==0{*slot=Some(tempfile::NamedTempFile::new().map_err(|e|e.to_string())?)}
 let file=slot.as_mut().ok_or("stage")?;
 let tauri::ipc::InvokeBody::Raw(bytes)=request.body() else{return Err("body".into())};
 if file.as_file().metadata().map_err(|_|"size")?.len()!=offset as u64{return Err("offset".into())}
 file.write_all(bytes).map_err(|e|e.to_string())?;
 Ok(format!("staged:{}",file.path().display()))
}

pub fn shutdown(){
 for deck in &DECKS{if let Ok(mut p)=deck.lock(){p.take();}}
 for file in &FILES{if let Ok(mut f)=file.lock(){f.take();}}
}
