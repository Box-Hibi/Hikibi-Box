use crate::native::trace;
use crate::music::{media_url, song, valid_id};
use axum::{body::{Body,Bytes},extract::Path,http::{HeaderMap,StatusCode},response::Response,routing::get,Router};
use serde_json::{json,Value};
use std::{collections::HashMap,path::PathBuf,sync::{Arc,OnceLock},time::{Duration,Instant}};
use tokio::sync::{Mutex,OnceCell};
use uuid::Uuid;

struct Track {
    id:String, itag:u64, size:u64, mime:String, bitrate:u64,
    url:Mutex<String>, created:Instant, metadata:Value,
}
struct Server {
    base:String, root:PathBuf, tracks:Mutex<HashMap<String,Arc<Track>>>,
}
static SERVER:OnceCell<Server>=OnceCell::const_new();
pub(crate) fn client()->&'static reqwest::Client {
    static CLIENT:OnceLock<reqwest::Client>=OnceLock::new();
    CLIENT.get_or_init(||reqwest::Client::builder().connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(20)).redirect(reqwest::redirect::Policy::none()).build().unwrap())
}

// CDN relocations must stay on HTTPS Google Video. Never redirect API requests.
fn media_client()->&'static reqwest::Client{
 static CDN:OnceLock<reqwest::Client>=OnceLock::new();
 CDN.get_or_init(||reqwest::Client::builder()
    .connect_timeout(Duration::from_secs(6)).timeout(Duration::from_secs(12))
    .redirect(reqwest::redirect::Policy::custom(|step|{
        if step.previous().len()<4 && media_url(step.url().as_str()) && step.url().port_or_known_default()==Some(443){
            trace("cdn redirect accepted");
            step.follow()
        }else{step.stop()}
    })).build().unwrap())
}
async fn extract(id:&str,required:Option<u64>)->Option<Track>{
    let data:Value=client().post("https://www.youtube.com/youtubei/v1/player")
        .json(&json!({"context":{"client":{"clientName":"ANDROID","clientVersion":"20.10.38"}},"videoId":id}))
        .timeout(Duration::from_secs(6)).send().await.ok()?.error_for_status().ok()?.json().await.ok()?;
    let details=&data["videoDetails"];
    if data["playabilityStatus"]["status"]!="OK"||details["videoId"]!=id||details["isLive"]==true{return None}
    let formats=data.pointer("/streamingData/adaptiveFormats")?.as_array()?;
    let f=formats.iter().filter(|f|{
        f["url"].as_str().is_some_and(media_url)&&f.get("drmFamilies").is_none()
        &&f["contentLength"].is_string()&&f["itag"].is_u64()&&f["bitrate"].is_u64()
        &&required.is_none_or(|i|f["itag"]==i)
        &&f["mimeType"].as_str().is_some_and(|m|m.starts_with("audio/webm")||m.starts_with("audio/mp4"))
    }).min_by_key(|f|f["bitrate"].as_u64().unwrap().abs_diff(160000)+if f["mimeType"].as_str().unwrap().starts_with("audio/webm"){0}else{15000})?;
    let mime=f["mimeType"].as_str()?;
    let bitrate=f["bitrate"].as_u64()?;
    let url=f["url"].as_str()?.to_owned();
    let size=f["contentLength"].as_str()?.parse().ok()?;
    if size==0||bitrate==0{return None}
    let mut metadata=song(&json!({"id":id,"title":details["title"],"channel":details["author"],"duration":details["lengthSeconds"].as_str()?.parse::<u32>().ok()?,"artists":details["artists"]}))?;
    metadata["url"]=json!(url);
    metadata["streamType"]=json!("direct");
    metadata["codec"]=json!(mime.split('"').nth(1));
    metadata["bitrate"]=json!(bitrate/1000);
    Some(Track{id:id.into(),itag:f["itag"].as_u64()?,size,mime:mime.split(';').next()?.into(),bitrate,url:Mutex::new(url),created:Instant::now(),metadata})
}

// A successful short sample does not imply that the entire stream is available.
async fn check(id:&str,url:&str)->Option<u64>{
    let response=media_client().get(url).header("Range","bytes=0-")
        .timeout(Duration::from_secs(6)).send().await.ok()?;
    trace(&format!("id={id} direct http={} length={:?}",response.status(),response.content_length()));
    if response.status()!=206||!response.headers().get("content-type")?.to_str().ok()?.starts_with("audio/"){return None}
    response.content_length()
}

enum Source { Direct(Track), Playlist(Value) }

async fn newpipe(id:&str,required:Option<u64>)->Option<Track>{
    let start=Instant::now();
    let line=crate::pipe::resolve(id).await?;
    let extraction=start.elapsed().as_millis();
    let mut parts=line.splitn(5,'\t');
    let url=parts.next().filter(|s|media_url(s))?;
    let duration=parts.next()?.parse::<u64>().ok()?;
    let abr=parts.next()?.parse::<u64>().ok()?;
    let parsed=reqwest::Url::parse(url).ok()?;
    let field=|name:&str|parsed.query_pairs().find(|(k,_)|k==name).map(|(_,v)|v.into_owned());
    let itag=field("itag")?.parse::<u64>().ok()?;
    if required.is_some_and(|i|i!=itag){return None}
    let mime=field("mime")?;
    let (ext,codec)=match mime.as_str(){"audio/webm"=>("webm","opus"),"audio/mp4"=>("m4a","mp4a"),_=>return None};
    let raw=json!({"id":id,"url":url,"title":parts.next()?,"channel":parts.next()?,"duration":duration,"abr":abr,"acodec":codec,"format_id":itag.to_string(),"ext":ext});
    let mut t=direct(&raw,id,required).await?;
    if let Some(size)=field("clen"){if size.parse::<u64>().ok()?!=t.size{return None}}
    let connect=start.elapsed().as_millis()-extraction;
    trace(&format!("id={id} newpipe_ms={extraction} connect_ms={connect}"));
    t.metadata["extractor"]=json!("newpipe");
    t.metadata["extractMs"]=json!(extraction);
    t.metadata["connectMs"]=json!(connect);
    Some(t)
}

async fn source(id:&str,required:Option<u64>)->Result<Source,String>{
    if let Some(t)=newpipe(id,required).await{return Ok(Source::Direct(t))}
    trace(&format!("id={id} rust fallback"));
    if let Some(t)=extract(id,required).await{
        if check(id,t.metadata["url"].as_str().unwrap_or_default()).await==Some(t.size){return Ok(Source::Direct(t))}
    }
    trace(&format!("id={id} yt-dlp fallback"));
    let target=format!("https://www.youtube.com/watch?v={id}");
    // Queue competing play/preload requests without occupying a worker or spawning more helpers.
    static QUEUE:tokio::sync::Semaphore=tokio::sync::Semaphore::const_new(2);
    let queued=Instant::now();
    let permit=QUEUE.acquire().await.map_err(|_|"Cola cerrada")?;
    trace(&format!("id={id} queued_ms={}",queued.elapsed().as_millis()));
    let raw=tokio::task::spawn_blocking(move||{let _permit=permit;crate::music::extract(&target,false,false)}).await.map_err(|_|"Extractor interrumpido")??;
    if raw["id"]!=id||raw["is_drm"]==true||raw["is_live"]==true||raw["acodec"]=="none" {return Err("Audio no disponible".into())}
    if let Some(track)=direct(&raw,id,required).await{return Ok(Source::Direct(track))}
    if required.is_none(){
        // Reuse the same extractor response. Only accept audio from this video.
        for f in raw["formats"].as_array().into_iter().flatten().rev(){
            if f["vcodec"]!="none"||f["has_drm"]==true||f["acodec"]=="none"{continue}
            let Some(url)=f["url"].as_str().filter(|u|media_url(u)) else{continue};
            if f["protocol"].as_str().is_some_and(|p|p.starts_with("m3u8")){
                let Ok(Ok(manifest))=tokio::time::timeout(Duration::from_secs(4),async{
                    let r=media_client().get(url).send().await?;
                    trace(&format!("id={id} hls format={} http={}",f["format_id"],r.status()));
                    r.error_for_status()?.text().await
                }).await else{continue};
                if !manifest.starts_with("#EXTM3U")||!manifest.contains("#EXTINF:"){continue}
                let mut meta=song(&raw).ok_or("Metadatos no disponibles")?;
                meta["streamType"]=json!("hls");
                meta["url"]=json!(url);
                meta["playbackUrl"]=json!(url);
                meta["engine"]=json!("libmpv");
                meta["extractor"]=json!("yt-dlp-hls");
                return Ok(Source::Playlist(meta))
            }
        }
    }
    Err("YouTube no permite el flujo completo y no hay audio HLS disponible.".into())
}
async fn direct(raw:&Value,id:&str,required:Option<u64>)->Option<Track>{
    let url=raw["url"].as_str().filter(|s|media_url(s))?;
    let size=check(id,url).await?;
    let itag=raw["format_id"].as_str()?.parse().ok()?;
    if size==0||required.is_some_and(|n|n!=itag){return None}
    let mime=match raw["ext"].as_str()?{"webm"=>"audio/webm","m4a"=>"audio/mp4",_=>return None};
    let mut metadata=song(&raw)?;
    metadata["url"]=json!(url);
    metadata["streamType"]=json!("direct");
    metadata["codec"]=raw["acodec"].clone();
    metadata["bitrate"]=raw["abr"].clone();
    metadata["extractor"]=json!("yt-dlp");
    let bitrate=(raw["abr"].as_f64().unwrap_or(128.0)*1000.0).max(16000.0) as u64;
    Some(Track{id:id.into(),itag,size,mime:mime.into(),bitrate,url:Mutex::new(url.to_owned()),created:Instant::now(),metadata})
}

pub async fn resolve(id:&str,refresh:bool,root:PathBuf)->Result<Value,String>{
    if !valid_id(id){return Err("ID invalido".into())}
    let server=SERVER.get_or_try_init(||async{
        let listener=tokio::net::TcpListener::bind("127.0.0.1:0").await?;
        let base=format!("http://{}",listener.local_addr()?);
        tokio::spawn(async move{
            let app=Router::new().route("/audio/{token}",get(stream));
            let _=axum::serve(listener,app).await;
        });
        Ok::<_,std::io::Error>(Server{base,root,tracks:Mutex::new(HashMap::new())})
    }).await.map_err(|e|e.to_string())?;
    {
        let mut tracks=server.tracks.lock().await;
        tracks.retain(|_,t|t.created.elapsed().as_secs()<21600||Arc::strong_count(t)>1);
        if !refresh{
            if let Some(t)=tracks.values().filter(|t|t.id==id&&t.created.elapsed().as_secs()<90).max_by_key(|t|t.created){
                return Ok(t.metadata.clone())
            }
        }
    }
    if refresh{trace(&format!("id={id} refresh"))}
    let mut t=match source(id,None).await.inspect_err(|e|trace(&format!("id={id} failure={}",if e.contains("ocupado"){"busy"}else{"extraction"})))?{Source::Direct(t)=>t, Source::Playlist(meta)=>return Ok(meta)};
    let token=Uuid::new_v4().to_string();
    t.metadata["playbackUrl"]=json!(format!("{}/audio/{}",server.base,token));
    t.metadata["engine"]=json!("continuous");
    let result=t.metadata.clone();
    server.tracks.lock().await.insert(token,Arc::new(t));
    Ok(result)
}

const BLOCK:u64=128*1024;
async fn fetch(t:&Track,start:u64,end:u64)->Option<Bytes>{
    let url=t.url.lock().await.clone();
    let mut response=media_client().get(url).header("Range",format!("bytes={start}-{end}")).send().await.ok()?;
    if response.status()!=206{trace(&format!("id={} range={start} http={}",t.id,response.status()));return None}
    if response.headers().get("content-range")?.to_str().ok()?!=format!("bytes {start}-{end}/{}",t.size){return None}
    let mut data=Vec::with_capacity((end-start+1) as usize);
    while let Some(part)=response.chunk().await.ok()?{
        if data.len()+part.len()>BLOCK as usize{return None}
        data.extend_from_slice(&part);
    }
    (data.len() as u64==end-start+1).then(||Bytes::from(data))
}

// Share only simultaneous reads of the exact same cache block. Weak entries
// retain neither audio bytes nor signed URLs once the requests finish.
async fn block(t:&Track,start:u64)->Option<Bytes>{
    type Shared = OnceCell<Option<Bytes>>;
    type Key = (String,u64,u64,u64);
    static READS:OnceLock<std::sync::Mutex<HashMap<Key,std::sync::Weak<Shared>>>>=OnceLock::new();
    let key=(t.id.clone(),t.itag,t.size,start);
    let cell={
        let mut reads=READS.get_or_init(Default::default).lock().unwrap_or_else(|e|e.into_inner());
        reads.retain(|_,v|v.strong_count()>0);
        if let Some(existing)=reads.get(&key).and_then(std::sync::Weak::upgrade){
            existing
        }else{
            let fresh=Arc::new(Shared::new());
            reads.insert(key,Arc::downgrade(&fresh));
            fresh
        }
    };
    cell.get_or_init(||read_block(t,start)).await.clone()
}
async fn read_block(t:&Track,start:u64)->Option<Bytes>{
    let end=(start+BLOCK-1).min(t.size-1);
    let root=&SERVER.get()?.root;
    let path=root.join(format!("{}-{}-{}-{start}.bin",t.id,t.itag,t.size));
    if let Ok(data)=tokio::fs::read(&path).await{
        if data.len() as u64==end-start+1{
            let touch=path.clone();
            tokio::task::spawn_blocking(move||{if let Ok(f)=std::fs::OpenOptions::new().write(true).open(touch){let _=f.set_modified(std::time::SystemTime::now());}});
            return Some(Bytes::from(data))
        }
    }
    for attempt in 0..3{
        if attempt>0{
            tokio::time::sleep(Duration::from_secs(attempt)).await;
            if let Ok(Source::Direct(new))=source(&t.id,Some(t.itag)).await{
                if new.size!=t.size{continue}
                *t.url.lock().await=new.url.into_inner();
            }
        }
        if let Ok(Some(data))=tokio::time::timeout(Duration::from_secs(12),fetch(t,start,end)).await{
            let bytes=data.clone();
            let root=root.clone();
            tokio::task::spawn_blocking(move||save(root,path,bytes));
            return Some(data)
        }
    }
    None
}

fn save(root:PathBuf,path:PathBuf,data:Bytes){
    static LOCK:std::sync::Mutex<()>=std::sync::Mutex::new(());
    let Ok(_guard)=LOCK.lock() else{return};
    if std::fs::create_dir_all(&root).is_err(){return}
    let tmp=path.with_extension("part");
    if std::fs::write(&tmp,data).is_err()||std::fs::rename(&tmp,path).is_err(){let _=std::fs::remove_file(tmp);return}
    let Ok(dir)=std::fs::read_dir(root) else{return};
    let mut files:Vec<_>=dir.flatten().filter(|e|e.path().extension().is_some_and(|x|x=="bin")).collect();
    static LIMIT:OnceLock<usize>=OnceLock::new();
    let max=*LIMIT.get_or_init(||std::env::var("HIKIBI_AUDIO_CACHE_MB").ok()
        .and_then(|s|s.parse::<usize>().ok()).unwrap_or(512).clamp(16,4096)*1024*1024/BLOCK as usize);
    if files.len()>max{
        files.sort_by_cached_key(|e|e.metadata().and_then(|m|m.modified()).ok());
        for f in files.iter().take(files.len()-max+max.min(64)/2){let _=std::fs::remove_file(f.path());}
    }
}

async fn stream(Path(token):Path<String>,headers:HeaderMap)->Result<Response,StatusCode>{
    let t=SERVER.get().ok_or(StatusCode::NOT_FOUND)?.tracks.lock().await.get(&token).cloned().ok_or(StatusCode::NOT_FOUND)?;
    let mut builder=Response::builder().header("Content-Type",&t.mime).header("Accept-Ranges","bytes").header("Cache-Control","no-store");
    let (mut pos,end)=if let Some(range)=headers.get("range"){
        let bad=StatusCode::RANGE_NOT_SATISFIABLE;
        let (a,b)=range.to_str().ok().and_then(|s|s.strip_prefix("bytes=")) .and_then(|s|s.split_once('-')).ok_or(bad)?;
        let start=a.parse::<u64>().map_err(|_|bad)?;
        let end=if b.is_empty(){t.size-1}else{b.parse::<u64>().map_err(|_|bad)?.min(t.size-1)};
        if start>end{return Err(bad)}
        builder=builder.status(206).header("Content-Range",format!("bytes {start}-{end}/{}",t.size));
        (start,end)
    }else{(0,t.size-1)};
    let len=end-pos+1;
    let body=async_stream::stream!{
        let clock=tokio::time::Instant::now();
        let mut sent=0u64;
        while pos<=end{
            let offset=pos%BLOCK;
            let Some(bytes)=block(&t,pos-offset).await else{
                yield Err(std::io::Error::other("Audio interrumpido"));break;
            };
            if sent==0 && pos==0{trace(&format!("id={} first_block_ms={}",t.id,clock.elapsed().as_millis()));}
            let n=(end+1-pos).min(bytes.len() as u64-offset);
            yield Ok(bytes.slice(offset as usize..(offset+n) as usize));
            pos+=n;
            sent+=n;
            let ahead=sent*8/t.bitrate;
            if ahead>clock.elapsed().as_secs()+45{
                tokio::time::sleep_until(clock+Duration::from_secs(ahead-15)).await;
            }
        }
    };
    builder.header("Content-Length",len).body(Body::from_stream(body)).map_err(|_|StatusCode::INTERNAL_SERVER_ERROR)
}
pub fn owns(url:&str)->bool{SERVER.get().is_some_and(|s|url.starts_with(&format!("{}/audio/",s.base)))}

#[cfg(test)]
#[tokio::test]
#[ignore = "live extractor comparison, requires scripts/newpipe-build.cjs"]
async fn compare_pipe(){
 use std::io::{BufRead,BufReader,Write};
 use std::process::{Command,Stdio};
 let t=Instant::now();
 let mut child=Command::new("java").args(["-Xmx128m","-cp","target/newpipe;target/newpipe/*","PipeProbe"]).stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap();
 let mut input=child.stdin.take().unwrap();
 let mut output=BufReader::new(child.stdout.take().unwrap()).lines();
 assert_eq!(output.next().unwrap().unwrap(),"READY");
 println!("JVM={}ms",t.elapsed().as_millis());
 for id in ["9bZkp7q19f0","OPf0YbXqDm0","JGwWNGJdvx8","60ItHLz5WEA","K4DyBUG242c","dQw4w9WgXcQ"]{
  for pipe in [false,true]{
   let t=Instant::now();
   let url=if pipe{writeln!(input,"{id}").unwrap();output.next().unwrap().unwrap().split('\t').next().unwrap().to_owned()}else{extract(id,None).await.map(|s|s.url.into_inner()).unwrap_or_default()};
   let ms=t.elapsed().as_millis();
   let label=if pipe{"NewPipe"}else{"Rust"};
   if !media_url(&url){println!("{id} {label} {ms}ms invalid {}",if url.starts_with("ERR "){&url}else{"empty"});continue}
   let size=check(id,&url).await;
   let connection=t.elapsed().as_millis()-ms;
   let mut ok=true;
   if let Some(n)=size{
    for start in [0,n.saturating_sub(BLOCK)]{
     let end=(start+BLOCK).min(n)-1;
     let r=media_client().get(&url).header("range",format!("bytes={start}-{end}")).send().await.unwrap();
     ok &= r.status()==206&&r.bytes().await.unwrap().len() as u64==end-start+1;
    }
   }else{ok=false}
   println!("{id} {label} extract={ms} connect={connection} checked={} ok={ok}",t.elapsed().as_millis());
  }
 }
 drop(input);let _=child.kill();let _=child.wait();
}
