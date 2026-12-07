//! One lazy, persistent extractor supervised by Rust; IPC stays off the UI thread.
use std::{io::{BufRead, BufReader, Read, Write}, path::Path, process::{Child, ChildStdin, Command, Stdio}, sync::{mpsc, Mutex, OnceLock}, time::{Duration, Instant}};
use serde_json::{json, Value};
static SERVICE: OnceLock<Mutex<Option<Worker>>> = OnceLock::new();
struct Worker {
 child: Child,
 input: ChildStdin,
 output: mpsc::Receiver<Result<Value,String>>,
 #[cfg(windows)] budget: crate::extractor_budget::Budget,
}
impl Drop for Worker { fn drop(&mut self) { let _=self.child.kill(); let _=self.child.wait(); } }
impl Worker {
 fn start(dir:&Path)->Result<Self,String>{
  if !dir.join("python/python.exe").is_file(){return Err("Falta el motor residente. Ejecuta scripts/prepare-extractor.ps1 y empaqueta tools/audio completo.".into());}
  let mut command=Command::new(dir.join("python/python.exe"));
  command.arg("-u").arg(dir.join("extractor_worker.py")).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
  #[cfg(windows)] { use std::os::windows::process::CommandExt; command.creation_flags(0x08000000|0x00004000); }
  let mut child=command.spawn().map_err(|_|"No se pudo iniciar el extractor residente.")?;
  #[cfg(windows)] let budget=match crate::extractor_budget::Budget::attach(&child,0){Some(b)=>b,None=>{let _=child.kill();let _=child.wait();return Err("No se pudo limitar el extractor residente.".into());}};
  let input=child.stdin.take().ok_or("Falta entrada del extractor")?;
  let stdout=child.stdout.take().ok_or("Falta salida del extractor")?;
  let (tx,output)=mpsc::sync_channel(1);
  std::thread::spawn(move||{
   let mut reader=BufReader::new(stdout);
   loop {
    let mut bytes=Vec::new();
    let read=reader.by_ref().take(8_000_002).read_until(b'\n',&mut bytes);
    let result=match read {Ok(0)=>break,Ok(_) if bytes.len()<=8_000_001&&bytes.last()==Some(&b'\n')=>serde_json::from_slice(&bytes).map_err(|_|"Respuesta invalida".to_string()),_=>Err("Respuesta del extractor demasiado grande o incompleta".into())};
    let failed=result.is_err();if tx.send(result).is_err()||failed{break;}
   }
  });
  Ok(Self{child,input,output,#[cfg(windows)] budget})
 }
}
pub fn request(dir:&Path,target:&str,flat:bool,job:&crate::music_jobs::Job)->Result<Value,String>{
 let state=SERVICE.get_or_init(||Mutex::new(None));
 let mut guard=loop{job.wait()?;match state.try_lock(){Ok(g)=>break g,Err(std::sync::TryLockError::WouldBlock)=>std::thread::sleep(Duration::from_millis(40)),Err(_)=>return Err("Servicio de audio no disponible".into())}};
 if guard.is_none(){*guard=Some(Worker::start(dir)?);}
 let worker=guard.as_mut().unwrap();
 #[cfg(windows)] worker.budget.set_priority(job.priority);
 let payload=json!({"target":target,"flat":flat}).to_string()+"\n";
 if worker.input.write_all(payload.as_bytes()).and_then(|_|worker.input.flush()).is_err(){*guard=None;return Err("El extractor se cerro. Vuelve a intentar.".into());}
 let start=Instant::now();
 loop {
  if job.cancelled()||job.preempted(){let preempted=job.preempted();*guard=None;return Err(if preempted{"preempted"}else{"Solicitud cancelada"}.into());}
  match guard.as_ref().unwrap().output.recv_timeout(Duration::from_millis(100)){
   Ok(Ok(mut value))=>return if value["ok"]==true{Ok(value["data"].take())}else{Err("No se pudo resolver el audio publico. Prueba otra cancion.".into())},
   Ok(Err(error))=>{*guard=None;return Err(error);},
   Err(mpsc::RecvTimeoutError::Disconnected)=>{*guard=None;return Err("El extractor se cerro. Vuelve a intentar.".into());},
   Err(mpsc::RecvTimeoutError::Timeout) if start.elapsed()<Duration::from_secs(45)=>{},
   _=>{*guard=None;return Err("La fuente tardo demasiado. Vuelve a intentar.".into());}
  }
 }
}
pub fn shutdown(){if let Some(service)=SERVICE.get(){if let Ok(mut worker)=service.try_lock(){*worker=None;}}}

#[cfg(all(test,windows))]
mod tests {
 use super::*;
 #[test]
 fn resident_process_is_reused_and_stopped(){
  let dir=std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../tools/audio");
  let mut worker=Worker::start(&dir).expect("Run scripts/prepare-extractor.ps1 first");
  let pid=worker.child.id();
  for _ in 0..2 {
   worker.input.write_all(b"{\"op\":\"ping\"}\n").unwrap();worker.input.flush().unwrap();
   let reply=worker.output.recv_timeout(Duration::from_secs(30)).unwrap().unwrap();
   assert_eq!(reply["data"]["pid"].as_u64(),Some(pid as u64));
  }
  worker.child.kill().unwrap();worker.child.wait().unwrap();
  assert!(worker.output.recv_timeout(Duration::from_secs(3)).is_err());
  drop(worker);
  let mut restarted=Worker::start(&dir).unwrap();
  restarted.input.write_all(b"{\"op\":\"ping\"}\n").unwrap();restarted.input.flush().unwrap();
  assert_eq!(restarted.output.recv_timeout(Duration::from_secs(30)).unwrap().unwrap()["ok"],true);
 }
}
