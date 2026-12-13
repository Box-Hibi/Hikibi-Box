use std::{
    io::{BufRead,BufReader,Write},
    process::{Child,Command,Stdio},
    sync::{Mutex,mpsc::{self,Receiver}},
    time::{Duration,Instant},
};
use crate::native::trace;

struct Worker { child:Child, lines:Receiver<String> }
static JVM:Mutex<Option<Worker>>=Mutex::new(None);

impl Drop for Worker {
 fn drop(&mut self){let _=self.child.kill();let _=self.child.wait();}
}

impl Worker {
 fn launch()->Option<Self>{
    let started=Instant::now();
    let dir=std::env::current_exe().ok()?.with_file_name("newpipe");
    if !dir.join("PipeProbe.class").is_file(){return None}
    let java=std::env::var_os("JAVA_HOME").map(std::path::PathBuf::from)
        .map(|p|p.join("bin/java.exe")).filter(|p|p.is_file())
        .unwrap_or_else(||std::path::PathBuf::from("java.exe"));
    let mut cmd=Command::new(java);
    #[cfg(windows)] {use std::os::windows::process::CommandExt;cmd.creation_flags(0x08000000);}
    let mut child=cmd.current_dir(dir).args(["-Xms12m","-Xmx128m","-XX:+UseSerialGC","-Dfile.encoding=UTF-8","-cp",".;*","PipeProbe"])
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().ok()?;
    let out=child.stdout.take()?;
    let (tx,lines)=mpsc::channel();
    std::thread::spawn(move||{
        for line in BufReader::new(out).lines().map_while(Result::ok){
            if tx.send(line).is_err(){break}
        }
    });
    let worker=Self{child,lines};
    if worker.lines.recv_timeout(Duration::from_secs(6)).ok()? !="READY"{return None}
    trace(&format!("newpipe pid={} ready_ms={}",worker.child.id(),started.elapsed().as_millis()));
    Some(worker)
 }
 fn request(&mut self,id:&str)->Option<String>{
    writeln!(self.child.stdin.as_mut()?,"{id}").ok()?;
    self.lines.recv_timeout(Duration::from_secs(8)).ok()
 }
}

pub fn start(){
 std::thread::spawn(||{if let Ok(mut slot)=JVM.lock(){if slot.is_none(){*slot=Worker::launch();}}});
}
pub fn shutdown(){if let Ok(mut slot)=JVM.lock(){slot.take();}}
pub async fn resolve(id:&str)->Option<String>{
 if !crate::music::valid_id(id){return None}
 let key=id.to_owned();
 tokio::task::spawn_blocking(move||{
    let mut slot=JVM.lock().ok()?;
    if slot.is_none(){*slot=Worker::launch()}
    let reply=slot.as_mut()?.request(&key);
    if reply.is_none(){trace("newpipe transport closed or timed out");slot.take();}
    if let Some(err)=reply.as_ref().filter(|r|r.starts_with("ERR ")){trace(&format!("newpipe {err}"));}
    reply.filter(|line|!line.starts_with("ERR "))
 }).await.ok()?
}
