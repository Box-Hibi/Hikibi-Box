// Upgrade only recognized YouTube image hosts; retain original on failure.
export function coverCandidates(source?:string):string[]{
 if(!source)return [];
 try{
 const u=new URL(source);if(u.protocol!=='https:')return [source];
 if(/^(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|ggpht\.com)$/.test(u.hostname)&&/=(?:w\d+-h\d+|s\d+)(?:-|$)/.test(u.pathname)){
 return [...new Set([1200,800,480].map(n=>{const v=new URL(u);v.pathname=v.pathname.replace(/=(?:w\d+-h\d+|s\d+)(?:-[^/]*)?$/, '=w'+n+'-h'+n+'-l90-rj');return v.href}).concat(source))];
 }
 if(/^(?:i\d?\.)?ytimg\.com$/.test(u.hostname)&&/^\/vi(?:_webp)?\/[\w-]{11}\//.test(u.pathname)){
 const id=u.pathname.split('/')[2];return ['maxresdefault','sddefault','hqdefault'].map(n=>'https://i.ytimg.com/vi/'+id+'/'+n+'.jpg').concat(source);
 }
 }catch{}
 return [source];
}
// Share probes between tiles and the full player. Expire failures after a short cooldown.
const sizes=new Map<string,{until:number,area:number}>()
const probing=new Map<string,Promise<number>>()
function cachedProbe(url:string,priority:boolean){
 const hit=sizes.get(url)
 if(hit&&hit.until>Date.now())return Promise.resolve(hit.area)
 const active=probing.get(url)
 if(active)return active
 const task=probe(url,priority).then(area=>{
   if(sizes.size>=320)sizes.delete(sizes.keys().next().value!)
   sizes.set(url,{area,until:Date.now()+(area?900000:30000)})
   return area
 }).finally(()=>probing.delete(url))
 probing.set(url,task)
 return task
}
const chosen=new Map<string,string>();
const pending=new Map<string,Promise<string>>();
let active=0;
const jobs:Array<()=>void>=[];
function probe(url:string,priority:boolean){
 return new Promise<number>(resolve=>{
  const image=new Image();
  image.fetchPriority=priority?'high':'low';
  image.decoding='async';
  const finish=(area:number)=>{
   clearTimeout(timer);image.onload=image.onerror=null;
   if(!area)image.removeAttribute('src');
   resolve(area);
  };
  const timer=setTimeout(()=>finish(0),priority?3000:1800);
  image.onload=()=>finish(image.naturalWidth>=200&&image.naturalHeight>=150?image.naturalWidth*image.naturalHeight:0);
  image.onerror=()=>finish(0);
  image.src=url;
 });
}
export function bestCover(source?:string,thumbnail=false):Promise<string>{
 if(!source)return Promise.resolve('');
 const key=(thumbnail?'tile:':'full:')+source;
 const hit=chosen.get(key);if(hit)return Promise.resolve(hit);
 const existing=pending.get(key);if(existing)return existing;
 const options=coverCandidates(source);
 if(options.length===1)return Promise.resolve(source);
 const candidates=thumbnail?[options[2]||source,source]:options;
 const task=new Promise<string>(resolve=>{
  const start=async()=>{
   active++;
   let best=0,result=source;
   try{
    for(const url of new Set(candidates)){
     const area=await cachedProbe(url,!thumbnail);
     if(area>best){best=area;result=url}
     if(area>=(thumbnail?120000:640000))break;
    }
    if(best&&(thumbnail||best>=640000)){
     if(chosen.size>=192)chosen.delete(chosen.keys().next().value!);
     chosen.set(key,result);
    }
   }finally{
    pending.delete(key);resolve(result);active--;jobs.shift()?.();
   }
  };
  if(active<(thumbnail?3:5))void start();
  else if(thumbnail)jobs.push(start);
  else jobs.unshift(start);
 });
 pending.set(key,task);
 return task;
}
