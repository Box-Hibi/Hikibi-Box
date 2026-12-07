//! One Windows thumbnail and toolbar, driven by the existing frontend player.
//! No extra window, audio engine, polling loop or background process.
use serde::{Deserialize,Serialize};
use std::{cell::RefCell,sync::Mutex};
use tauri::{Emitter,WebviewWindow};
use windows::{core::{w,HSTRING},Win32::{Foundation::*,Graphics::{Dwm::*,Gdi::*},System::Com::*,UI::{Shell::*,WindowsAndMessaging::*}}};

const SUBCLASS:usize=0x48424f58;const PREVIOUS:u32=2101;const TOGGLE:u32=2102;const NEXT:u32=2103;
#[derive(Clone,Default,Deserialize)]#[serde(rename_all="camelCase")]
pub struct Playback{pub title:String,pub artist:String,pub playing:bool,pub cover_url:Option<String>,pub available:bool}
#[derive(Clone,Default,Serialize)]#[serde(rename_all="camelCase")]
pub struct Status{buttons:bool,preview_count:u64,title:String,playing:bool,error:Option<String>}
static STATUS:Mutex<Status>=Mutex::new(Status{buttons:false,preview_count:0,title:String::new(),playing:false,error:None});
struct State{window:WebviewWindow,hwnd:HWND,bar:ITaskbarList3,created_message:u32,added:bool,icons:[HICON;4],playback:Playback,cover:Option<image::RgbaImage>}
impl Drop for State{fn drop(&mut self){for icon in self.icons{unsafe{let _=DestroyIcon(icon);}}}}
thread_local!{static STATE:RefCell<Option<State>>=const{RefCell::new(None)};}

unsafe fn bitmap(width:i32,height:i32)->windows::core::Result<(HBITMAP,*mut u8)>{
 let info=BITMAPINFO{bmiHeader:BITMAPINFOHEADER{biSize:std::mem::size_of::<BITMAPINFOHEADER>() as u32,biWidth:width,biHeight:-height,biPlanes:1,biBitCount:32,biCompression:BI_RGB.0,..Default::default()},..Default::default()};let mut bits=std::ptr::null_mut();let bmp=CreateDIBSection(None,&info,DIB_RGB_COLORS,&mut bits,None,0)?;Ok((bmp,bits.cast()))
}
unsafe fn icon(kind:usize)->windows::core::Result<HICON>{
 let (color,bits)=bitmap(24,24)?;let pixels=std::slice::from_raw_parts_mut(bits,24*24*4);pixels.fill(0);
 for y in 4..20usize{for x in 4..20usize{let on=match kind{0=>(x<7)||(x>=7&&x<=18&&y.abs_diff(12)<=(x-7)/2),1=>x>=7&&x<=18&&y.abs_diff(12)<=(18-x)/2,2=>(7..11).contains(&x)||(14..18).contains(&x),_=>x>=17||(x>=5&&x<=16&&y.abs_diff(12)<=(16-x)/2)};if on{let p=(y*24+x)*4;pixels[p..p+4].copy_from_slice(&[220,220,220,255]);}}}
 let mask=CreateBitmap(24,24,1,1,None);let result=CreateIconIndirect(&ICONINFO{fIcon:true.into(),hbmColor:color,hbmMask:mask,..Default::default()});let _=DeleteObject(HGDIOBJ(color.0));let _=DeleteObject(HGDIOBJ(mask.0));result
}
fn button(id:u32,icon:HICON,text:&str,enabled:bool)->THUMBBUTTON{let mut b=THUMBBUTTON{dwMask:THB_ICON|THB_TOOLTIP|THB_FLAGS,iId:id,hIcon:icon,dwFlags:if enabled{THBF_ENABLED}else{THBF_DISABLED},..Default::default()};for (slot,ch) in b.szTip.iter_mut().take(259).zip(text.encode_utf16()){*slot=ch;}b}
fn update(state:&mut State){unsafe{
 let p=&state.playback;let buttons=[button(PREVIOUS,state.icons[0],"Anterior",p.available),button(TOGGLE,state.icons[if p.playing{2}else{1}],if p.playing{"Pausar"}else{"Reproducir"},p.available),button(NEXT,state.icons[3],"Siguiente",p.available)];
 let result=if state.added{state.bar.ThumbBarUpdateButtons(state.hwnd,&buttons)}else{state.bar.ThumbBarAddButtons(state.hwnd,&buttons)};
 if result.is_ok(){state.added=true;}let title=if p.title.is_empty(){"HiKibi Box".to_string()}else{format!("{} — {} · HiKibi Box",p.title,p.artist)};let _=state.bar.SetThumbnailTooltip(state.hwnd,&HSTRING::from(&title));let _=SetWindowTextW(state.hwnd,&HSTRING::from(&title));let _=DwmInvalidateIconicBitmaps(state.hwnd);
 if let Ok(mut status)=STATUS.lock(){status.buttons=state.added;status.title=p.title.clone();status.playing=p.playing;status.error=result.err().map(|e|e.to_string());}
}}
unsafe fn text(dc:HDC,value:&str,x:i32,y:i32,width:i32,height:i32,size:i32,color:u32){
 let font=CreateFontW(-size,0,0,0,500,0,0,0,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,0,w!("Segoe UI"));let old=SelectObject(dc,HGDIOBJ(font.0));SetTextColor(dc,COLORREF(color));SetBkMode(dc,TRANSPARENT);let mut content:Vec<u16>=value.encode_utf16().collect();let mut rect=RECT{left:x,top:y,right:x+width,bottom:y+height};DrawTextW(dc,&mut content,&mut rect,DT_LEFT|DT_WORDBREAK|DT_END_ELLIPSIS|DT_NOPREFIX);SelectObject(dc,old);let _=DeleteObject(HGDIOBJ(font.0));
}
unsafe fn preview(state:&State,width:i32,height:i32)->windows::core::Result<HBITMAP>{
 let (bmp,bits)=bitmap(width,height)?;let pixels=std::slice::from_raw_parts_mut(bits,width as usize*height as usize*4);for pixel in pixels.chunks_exact_mut(4){pixel.copy_from_slice(&[35,32,31,255]);}
 let side=(height-34).min(width/2-12).max(24);if let Some(cover)=&state.cover{let art=image::imageops::resize(cover,side as u32,side as u32,image::imageops::FilterType::Triangle);for (x,y,p) in art.enumerate_pixels(){let i=(((y+12)*width as u32+x+12)*4)as usize;if i+4<=pixels.len(){pixels[i..i+4].copy_from_slice(&[p[2],p[1],p[0],255]);}}}
 let dc=CreateCompatibleDC(None);let old=SelectObject(dc,HGDIOBJ(bmp.0));let x=side+24;let available_width=width-x-10;
 text(dc,if state.playback.title.is_empty(){"HiKibi Box"}else{&state.playback.title},x,16,available_width,55,14,0x00f5f5f5);
 text(dc,&state.playback.artist,x,75,available_width,40,12,0x00c4c4c4);text(dc,"HIKIBI BOX",12,height-19,width-24,16,10,0x00b6a0ef);
 SelectObject(dc,old);let _=DeleteDC(dc);for p in pixels.chunks_exact_mut(4){p[3]=255;}Ok(bmp)
}
unsafe extern "system" fn subclass(hwnd:*mut core::ffi::c_void,msg:u32,wp:usize,lp:isize,_id:usize,_data:usize)->isize{
 use windows_sys::Win32::UI::Shell::{DefSubclassProc,RemoveWindowSubclass};
 if msg==WM_NCDESTROY{RemoveWindowSubclass(hwnd,Some(subclass),SUBCLASS);STATE.with(|s|{if let Ok(mut slot)=s.try_borrow_mut(){slot.take();}});return DefSubclassProc(hwnd,msg,wp,lp);}
 let handled=STATE.with(|slot|{let Ok(mut slot)=slot.try_borrow_mut() else{return false;};let Some(state)=slot.as_mut() else{return false;};
 if msg==state.created_message{state.added=false;update(state);return false;}
 if msg==WM_COMMAND&&(wp>>16)&0xffff==0x1800{let action=match wp as u32&0xffff{PREVIOUS=>"previous",TOGGLE=>"toggle",NEXT=>"next",_=>return false};let _=state.window.emit("hb-taskbar-action",action);return true;}
 if msg==WM_DWMSENDICONICTHUMBNAIL||msg==WM_DWMSENDICONICLIVEPREVIEWBITMAP{let (width,height)=if msg==WM_DWMSENDICONICTHUMBNAIL{(((lp>>16)&0xffff)as i32,(lp&0xffff)as i32)}else{(360,180)};if let Ok(bmp)=preview(state,width.clamp(100,512),height.clamp(100,300)){if msg==WM_DWMSENDICONICTHUMBNAIL{let _=DwmSetIconicThumbnail(state.hwnd,bmp,0);}else{let _=DwmSetIconicLivePreviewBitmap(state.hwnd,bmp,None,0);}let _=DeleteObject(HGDIOBJ(bmp.0));if let Ok(mut status)=STATUS.lock(){status.preview_count+=1;}}return true;}false});
 if handled{0}else{DefSubclassProc(hwnd,msg,wp,lp)}
}
pub fn attach(window:&WebviewWindow){let win=window.clone();let _=window.run_on_main_thread(move||{let result=(||->windows::core::Result<()>{unsafe{let hwnd=HWND(win.hwnd().map_err(|_|windows::core::Error::from_thread())?.0);let bar:ITaskbarList3=CoCreateInstance(&TaskbarList,None,CLSCTX_INPROC_SERVER)?;bar.HrInit()?;let icons=[icon(0)?,icon(1)?,icon(2)?,icon(3)?];let created_message=RegisterWindowMessageW(w!("TaskbarButtonCreated"));let yes=1i32;DwmSetWindowAttribute(hwnd,DWMWA_FORCE_ICONIC_REPRESENTATION,(&yes as *const i32).cast(),4)?;DwmSetWindowAttribute(hwnd,DWMWA_HAS_ICONIC_BITMAP,(&yes as *const i32).cast(),4)?;let mut state=State{window:win,hwnd,bar,created_message,added:false,icons,playback:Playback::default(),cover:None};update(&mut state);STATE.with(|s|*s.borrow_mut()=Some(state));windows_sys::Win32::UI::Shell::SetWindowSubclass(hwnd.0,Some(subclass),SUBCLASS,0);Ok(())}})();if let Err(e)=result{if let Ok(mut status)=STATUS.lock(){status.error=Some(e.to_string());}}});}

static COVER_CACHE:Mutex<Vec<(String,image::RgbaImage)>>=Mutex::new(Vec::new());
async fn cover(url:&str)->Option<image::RgbaImage>{
 if let Ok(cache)=COVER_CACHE.lock(){if let Some((_,image))=cache.iter().find(|(key,_)|key==url){return Some(image.clone());}}
 use base64::Engine;let data=if url.starts_with("data:image/png;base64,")||url.starts_with("data:image/jpeg;base64,"){if url.len()>2_000_000{return None;}base64::engine::general_purpose::STANDARD.decode(url.split_once(',')?.1).ok()?}else{
 let mut parsed=reqwest::Url::parse(url).ok()?;let host=parsed.host_str()?.to_owned();if parsed.scheme()!="https"||!parsed.username().is_empty()||parsed.password().is_some()||![".mzstatic.com",".ytimg.com",".sndcdn.com",".dzcdn.net"].iter().any(|suffix|host.ends_with(suffix)){return None;}
 if host.ends_with(".mzstatic.com"){let path=parsed.path().to_owned();if let Some((prefix,tail))=path.rsplit_once('/'){if tail.contains("x")&&tail.contains("bb"){parsed.set_path(&format!("{prefix}/160x160bb.jpg"));}}}
 let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(6)).redirect(reqwest::redirect::Policy::none()).build().ok()?;let mut response=client.get(parsed).send().await.ok()?.error_for_status().ok()?;let mut bytes=vec![];while let Some(chunk)=response.chunk().await.ok()?{if bytes.len()+chunk.len()>4_000_000{return None;}bytes.extend_from_slice(&chunk);}bytes};
 let image=tauri::async_runtime::spawn_blocking(move||{let mut reader=image::ImageReader::new(std::io::Cursor::new(data)).with_guessed_format().ok()?;let mut limits=image::Limits::default();limits.max_image_width=Some(4096);limits.max_image_height=Some(4096);limits.max_alloc=Some(80*1024*1024);reader.limits(limits);Some(reader.decode().ok()?.thumbnail(160,160).to_rgba8())}).await.ok()??;
 if let Ok(mut cache)=COVER_CACHE.lock(){if cache.len()>=8{cache.remove(0);}cache.push((url.to_owned(),image.clone()));}
 Some(image)
}
#[tauri::command]
pub fn update_taskbar(window:WebviewWindow,mut playback:Playback)->Result<(),String>{
 playback.title=playback.title.chars().take(160).collect();playback.artist=playback.artist.chars().take(160).collect();let win=window.clone();window.run_on_main_thread(move||STATE.with(|slot|{let mut slot=slot.borrow_mut();let Some(state)=slot.as_mut() else{return;};let changed=state.playback.cover_url!=playback.cover_url;if changed{state.cover=None;}state.playback=playback;update(state);if changed{if let Some(url)=state.playback.cover_url.clone(){tauri::async_runtime::spawn(async move{let image=cover(&url).await;let _=win.run_on_main_thread(move||STATE.with(|s|{if let Some(state)=s.borrow_mut().as_mut(){if state.playback.cover_url.as_deref()==Some(url.as_str()){state.cover=image;unsafe{let _=DwmInvalidateIconicBitmaps(state.hwnd);}}}}));});}}})).map_err(|e|e.to_string())
}
#[tauri::command]pub fn taskbar_status()->Status{STATUS.lock().map(|s|s.clone()).unwrap_or_default()}
