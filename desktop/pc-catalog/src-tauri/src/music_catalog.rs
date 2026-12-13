use serde_json::{json,Value};
use std::{sync::OnceLock,time::Duration};
fn client()->&'static reqwest::Client{
 static HTTP:OnceLock<reqwest::Client>=OnceLock::new();
 HTTP.get_or_init(||reqwest::Client::builder().timeout(Duration::from_secs(7)).connect_timeout(Duration::from_secs(4))
 .user_agent("HiKibiBox/0.1 (https://github.com/Box-Hibi/Hikibi-Box)").build().unwrap())
}
async fn post(method:&str,mut body:Value)->Option<Value>{
 body["context"]=json!({"client":{"clientName":"WEB_REMIX","clientVersion":"1.20251201.01.00","hl":"es","gl":"EC"}});
 client().post(format!("https://music.youtube.com/youtubei/v1/{method}?prettyPrint=false"))
 .json(&body).send().await.ok()?.error_for_status().ok()?.json().await.ok()
}
fn text(o:&Value)->String{
 o["runs"].as_array().into_iter().flatten().filter_map(|r|r["text"].as_str()).collect()
}
fn image(v:&Value,wide:bool)->Option<&str>{
 let photos=v.pointer("/musicThumbnailRenderer/thumbnail/thumbnails")?.as_array()?;
 photos.iter().filter(|i|{
 let w=i["width"].as_u64().unwrap_or(0);let h=i["height"].as_u64().unwrap_or(0);
 h>0&&if wide{w*10>=h*16}else{w==h}
 }).filter(|i|i["url"].as_str().is_some_and(|u|u.starts_with("https://"))).max_by_key(|i|i["width"].as_u64().unwrap_or(0).saturating_mul(i["height"].as_u64().unwrap_or(0))).and_then(|i|i["url"].as_str())
}
fn browse(v:&Value)->&str{v.pointer("/navigationEndpoint/browseEndpoint/browseId").and_then(Value::as_str).unwrap_or("")}
fn collect<'a>(obj:&'a Value,key:&str,out:&mut Vec<&'a Value>){
 if let Some(v)=obj.get(key){out.push(v);return}
 match obj{Value::Object(m)=>for v in m.values(){collect(v,key,out)},Value::Array(a)=>for v in a{collect(v,key,out)},_=>{}}
}
fn find<'a>(v:&'a Value,key:&str)->Vec<&'a Value>{let mut out=vec![];collect(v,key,&mut out);out}
fn col(v:&Value,n:usize)->&Value{&v["flexColumns"][n]["musicResponsiveListItemFlexColumnRenderer"]["text"]}
fn song(v:&Value)->Option<Value>{
 let id=v.pointer("/playlistItemData/videoId").or_else(||v.pointer("/overlay/musicItemThumbnailOverlayRenderer/content/musicPlayButtonRenderer/playNavigationEndpoint/watchEndpoint/videoId"))?.as_str()?;
 if !crate::music::valid_id(id){return None}
 let mut title=text(col(v,0));for suffix in [" (official", " [official", " (video oficial", " [video oficial", " (visualizer", " [visualizer", " (visualizador", " [visualizador", " - video oficial", " - official video", " - visualizer", " - visualizador"] {if let Some(i)=title.to_lowercase().find(suffix){if title.is_char_boundary(i){title.truncate(i);}}}let title=title.trim().to_owned();if title.is_empty(){return None}
 let mut people=vec![];let mut album=String::new();let mut album_id="";let mut seconds=0;
 for section in ["flexColumns","fixedColumns"]{
 for run in find(&v[section],"runs").iter().skip(if section=="flexColumns"{1}else{0}).filter_map(|a|a.as_array()).flatten(){
 let name=run["text"].as_str().unwrap_or_default();let key=browse(run);
 if key.starts_with("UC")&&!people.iter().any(|v:&Value|v["id"]==key){people.push(json!({"id":key,"name":name}))}
 if key.starts_with("MPRE"){album=name.to_string();album_id=key}
 if name.contains(':'){if let Some(d)=name.split(':').try_fold(0u32,|a,b|a.checked_mul(60)?.checked_add(b.parse().ok()?)){seconds=d}}
 }}
 let names:Vec<_>=people.iter().filter_map(|p|p["name"].as_str()).collect();
 let artist=if names.is_empty(){text(col(v,1)).split('•').next()?.trim().to_string()}else{names.join(", ")};
 Some(json!({"id":format!("yt:{id}"),"title":title,"artist":artist,"artists":names,"credits":people,"genre":if album.is_empty(){"YouTube Music"}else{&album},"albumId":album_id,"duration":seconds,"cover":image(&v["thumbnail"],false),"music":true}))
}
fn songs(o:&Value)->Vec<Value>{
 let mut seen=std::collections::HashSet::new();
 find(&o["contents"],"musicResponsiveListItemRenderer").into_iter().filter_map(song).filter(|v|seen.insert(v["id"].clone())).take(60).collect()
}
pub async fn search(q:&str)->Option<Value>{
 let data=post("search",json!({"query":q,"params":"EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D"})).await?;
 let tracks:Vec<_>=songs(&data).into_iter().filter(|t|t["duration"].as_u64().is_some_and(|n|(20..=1200).contains(&n))).take(20).collect();
 (!tracks.is_empty()).then(||json!(tracks))
}
fn valid(id:&str)->bool{id.len()<100&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'||b==b'_')}
#[tauri::command]
pub async fn music_release(id:String)->Result<Value,String>{
 if !id.starts_with("MPRE")||!valid(&id){return Err("ID de álbum inválido".into())}
 let data=post("browse",json!({"browseId":id})).await.ok_or("Álbum no disponible")?;
 Ok(json!(songs(&data)))
}
async fn artist_cards(name:&str)->Vec<Value>{
 let Some(data)=post("search",json!({"query":name,"params":"EgWKAQIgAWoKEAkQChAFEAMQBA%3D%3D"})).await else{return vec![]};
 find(&data["contents"],"musicResponsiveListItemRenderer").into_iter().filter(|v|browse(v).starts_with("UC")).map(|v|json!({"id":browse(v),"name":text(col(v,0)),"photo":image(&v["thumbnail"],false)})).collect()
}
#[tauri::command]
pub async fn music_artist(name:String,id:String)->Result<Value,String>{
 if name.len()>360||name.is_empty()||!valid(&id)||(!id.is_empty()&&!id.starts_with("UC")){return Err("Artista inválido".into())}
 let cards=artist_cards(&name).await;
 let same:Vec<_>=cards.iter().filter(|v|v["name"].as_str().is_some_and(|n|n.to_lowercase()==name.to_lowercase())).collect();
 let key=if id.is_empty(){if same.len()!=1{return Ok(json!({"choices":cards}))}same[0]["id"].as_str().unwrap_or_default()}else{&id};
 if !valid(key)||!key.starts_with("UC"){return Err("Canal no disponible".into())}
 let data=post("browse",json!({"browseId":key})).await.ok_or("Artista no disponible")?;
 let header=&data["header"]["musicImmersiveHeaderRenderer"];
 let photo=cards.iter().find(|v|v["id"]==key).and_then(|v|v["photo"].as_str()).or_else(||image(&header["thumbnail"],false));
 let mut albums=vec![];let mut related=vec![];
 for shelf in find(&data["contents"],"musicCarouselShelfRenderer"){
 let title=text(&shelf["header"]["musicCarouselShelfBasicHeaderRenderer"]["title"]);
 for item in find(&shelf["contents"],"musicTwoRowItemRenderer"){
 let k=browse(item);let card=json!({"id":k,"name":text(&item["title"]),"photo":image(&item["thumbnailRenderer"],false),"year":text(&item["subtitle"]),"kind":title});
 if k.starts_with("UC"){related.push(card)}else if k.starts_with("MPRE"){albums.push(card)}
 }}
 let mut bio=text(&header["description"]);
 if bio.is_empty(){bio=verified_bio(key).await.unwrap_or_default()}
 Ok(json!({"id":key,"name":text(&header["title"]),"bio":bio,"photo":photo,"banner":image(&header["thumbnail"],true).or_else(||image(&header["foregroundThumbnail"],true)),"tracks":songs(&data),"albums":albums,"related":related}))
}
// Only use external biographies linked to this exact channel by MusicBrainz.
async fn verified_bio(id:&str)->Option<String>{
 static GATE:tokio::sync::Mutex<()>=tokio::sync::Mutex::const_new(());
 let _guard=GATE.lock().await;
 let result=client().get("https://musicbrainz.org/ws/2/url").query(&[("resource",format!("https://www.youtube.com/channel/{id}")),("inc","artist-rels".into()),("fmt","json".into())]).send().await.ok()?;
 tokio::time::sleep(Duration::from_secs(1)).await;
 let mb:Value=result.error_for_status().ok()?.json().await.ok()?;
 let rel=mb["relations"].as_array()?;if rel.len()!=1{return None}
 let artist=rel[0]["artist"]["id"].as_str()?;if !valid(artist){return None}
 let a:Value=client().get(format!("https://musicbrainz.org/ws/2/artist/{artist}?inc=url-rels&fmt=json")).send().await.ok()?.json().await.ok()?;
 tokio::time::sleep(Duration::from_secs(1)).await;
 let wiki=a["relations"].as_array()?.iter().filter_map(|r|r["url"]["resource"].as_str()).find_map(|s|s.strip_prefix("https://es.wikipedia.org/wiki/"))?;
 let mut url=reqwest::Url::parse("https://es.wikipedia.org/api/rest_v1/page/summary/").ok()?;
 url.path_segments_mut().ok()?.push(wiki);
 let summary:Value=client().get(url).send().await.ok()?.json().await.ok()?;
 summary["extract"].as_str().map(str::to_owned)
}