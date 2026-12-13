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
const chosen=new Map<string,string>(),pending=new Map<string,Promise<string>>();let active=0;const jobs:(()=>void)[]=[];
export function bestCover(source?:string):Promise<string>{
 if(!source)return Promise.resolve('');if(chosen.has(source))return Promise.resolve(chosen.get(source)!);if(pending.has(source))return pending.get(source)!;
 const options=coverCandidates(source);if(options.length===1)return Promise.resolve(source);
 const task=new Promise<string>(resolve=>{const run=async()=>{let result=source,best=0;for(const url of options){const area=await new Promise<number>(done=>{const img=new Image();const timer=setTimeout(()=>{img.onload=img.onerror=null;done(0)},4500);img.onload=()=>{clearTimeout(timer);done(img.naturalWidth>=200&&img.naturalHeight>=150?img.naturalWidth*img.naturalHeight:0)};img.onerror=()=>{clearTimeout(timer);done(0)};img.src=url;});if(area>best){best=area;result=url}if(area>=640000)break;}if(chosen.size>=256)chosen.delete(chosen.keys().next().value!);if(best)chosen.set(source,result);pending.delete(source);resolve(result);active--;jobs.shift()?.();};const start=()=>{active++;void run()};if(active<3)start();else jobs.push(start);});pending.set(source,task);return task;
}
