//! Bounded cancellable jobs. Playback preempts background extractors and transfers.
use std::{collections::HashMap,sync::{Arc,Mutex,OnceLock,atomic::{AtomicBool,AtomicUsize,Ordering}},future::Future,time::Duration};
static JOBS:OnceLock<Mutex<HashMap<String,Arc<AtomicBool>>>>=OnceLock::new();
static FOREGROUND:AtomicUsize=AtomicUsize::new(0);
pub struct Foreground;
impl Foreground{pub fn new()->Self{FOREGROUND.fetch_add(1,Ordering::SeqCst);Self}}
impl Drop for Foreground{fn drop(&mut self){FOREGROUND.fetch_sub(1,Ordering::SeqCst);}}
pub fn foreground()->bool{FOREGROUND.load(Ordering::SeqCst)>0}
pub struct Job{pub cancel:Arc<AtomicBool>,pub priority:u8,id:Option<String>,_foreground:Option<Foreground>}
impl Job{
 pub fn new(id:Option<String>,priority:u8)->Result<Self,String>{
  let cancel=Arc::new(AtomicBool::new(false));
  if let Some(id)=&id{if id.len()>100||!id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'){return Err("Solicitud inválida".into());}let mut jobs=JOBS.get_or_init(Default::default).lock().unwrap();if jobs.len()>=64{return Err("Demasiadas solicitudes".into());}if let Some(old)=jobs.insert(id.clone(),cancel.clone()){old.store(true,Ordering::SeqCst);}}
  Ok(Self{cancel,priority,id,_foreground:if priority==0{Some(Foreground::new())}else{None}})
 }
 pub fn cancelled(&self)->bool{self.cancel.load(Ordering::SeqCst)}
 pub fn preempted(&self)->bool{self.priority>0&&foreground()||self.priority==3&&crate::downloads::paused()||self.priority==2&&crate::downloads::busy()}
 pub fn wait(&self)->Result<(),String>{while self.preempted(){if self.cancelled(){return Err("Solicitud cancelada".into());}std::thread::sleep(Duration::from_millis(50));}if self.cancelled(){Err("Solicitud cancelada".into())}else{Ok(())}}
}
impl Drop for Job{fn drop(&mut self){if let Some(id)=&self.id{if let Some(jobs)=JOBS.get(){let mut jobs=jobs.lock().unwrap();if jobs.get(id).is_some_and(|v|Arc::ptr_eq(v,&self.cancel)){jobs.remove(id);}}}}}
#[tauri::command]pub fn cancel_music_request(request_id:String){if let Some(jobs)=JOBS.get(){if let Some(flag)=jobs.lock().unwrap().get(&request_id){flag.store(true,Ordering::SeqCst);}}}
pub async fn cancellable<T>(flag:&AtomicBool,future:impl Future<Output=T>)->Result<T,String>{
 tokio::pin!(future);
 loop{tokio::select!{value=&mut future=>return Ok(value),_=tokio::time::sleep(Duration::from_millis(40))=>{if flag.load(Ordering::SeqCst){return Err("Solicitud cancelada".into());}}}}
}
#[cfg(test)]mod tests{use super::*;#[test]fn cancelling_one_job_leaves_another_running(){let a=Job::new(Some("a".into()),2).unwrap();let b=Job::new(Some("b".into()),2).unwrap();cancel_music_request("a".into());assert!(a.cancelled());assert!(!b.cancelled());}}
