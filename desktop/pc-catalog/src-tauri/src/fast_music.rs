use crate::music::valid_id;
use serde_json::{json, Value};
use std::{sync::OnceLock,time::Duration};

fn client()-> &'static reqwest::Client {
    static CLIENT:OnceLock<reqwest::Client>=OnceLock::new();
    CLIENT.get_or_init(||reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).build().unwrap())
}
async fn request(endpoint:&str,body:Value)->Option<Value>{
    let client=client();
    let response=client.post(format!("https://www.youtube.com/youtubei/v1/{endpoint}"))
        .timeout(Duration::from_secs(4)).json(&body).send().await.ok()?.error_for_status().ok()?;
    response.json().await.ok()
}
fn videos(v:&Value,items:&mut Vec<Value>){
    if items.len()>=30{return}
    if let Some(video)=v.get("videoRenderer"){
        let Some(id)=video["videoId"].as_str().filter(|id|valid_id(id)) else{return};
        let Some(title)=video.pointer("/title/runs/0/text").and_then(Value::as_str) else{return};
        let Some(duration)=video.pointer("/lengthText/simpleText").and_then(Value::as_str)
           .and_then(|s|s.split(':').try_fold(0u32,|a,b|a.checked_mul(60)?.checked_add(b.parse().ok()?))) else{return};
        if !items.iter().any(|x|x["id"]==id){
            items.push(json!({"id":id,"title":title,"thumbnail":video.pointer("/thumbnail/thumbnails").and_then(Value::as_array).and_then(|a|a.iter().filter(|i|i["url"].as_str().is_some_and(|u|u.starts_with("https://"))).max_by_key(|i|i["width"].as_u64().unwrap_or(0).saturating_mul(i["height"].as_u64().unwrap_or(0)))).and_then(|i|i["url"].as_str()),"duration":duration,"channel":video.pointer("/ownerText/runs/0/text")}));
        }
        return
    }
    match v{
        Value::Object(map)=>for child in map.values(){videos(child,items)},
        Value::Array(list)=>for child in list{videos(child,items)},
        _=>{}
    }
}
pub async fn search(query:&str)->Option<Value>{
    let data=request("search",json!({"context":{"client":{"clientName":"WEB","clientVersion":"2.20251201.00.00"}},"query":query})).await?;
    let mut items=Vec::new();
    videos(&data["contents"],&mut items);
    (!items.is_empty()).then(||json!({"entries":items}))
}
