const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
(async()=>{
const port=Number(process.env.TEST_PORT||19359);const profile=path.resolve('test-results','mpv-'+port+'-'+Date.now());
const child=spawn(process.env.TEST_EXE||'src-tauri/target/debug/hikibibox.exe',[],{windowsHide:true,env:{...process.env,HIKIBI_TEST_RUN:String(Date.now())+port,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port='+port+' --autoplay-policy=no-user-gesture-required --mute-audio'}});
let browser;
try{
for(let i=0;i<50&&!browser;i++){await new Promise(r=>setTimeout(r,250));browser=await chromium.connectOverCDP('http://127.0.0.1:'+port,{timeout:1500}).catch(()=>null)}
const ctx=browser.contexts()[0],page=ctx.pages()[0]||await ctx.waitForEvent('page');
await page.waitForFunction(()=>window.__TAURI_INTERNALS__?.invoke);
const cdp=await ctx.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});

await page.exposeFunction('report',r=>console.log(JSON.stringify(r)));
const ids=process.argv.slice(2);
await page.waitForTimeout(2500);
const results=await page.evaluate(async ids=>Promise.all(ids.map(async (id,index)=>{
 await new Promise(done=>setTimeout(done,index*9500));
 const start=performance.now(),elapsed=()=>Math.round(performance.now()-start);
 const stats={id,waiting:[],pauses:[],stalls:[],maxGap:0};
 try{

 const call=(op,value)=>window.__TAURI_INTERNALS__.invoke('deck',{index,op,value});
 let url;
 if(id.length===11){
 const t=await window.__TAURI_INTERNALS__.invoke('resolve_music',{id,provider:'youtube'});
 stats.extractMs=t.extractMs;stats.connectMs=t.connectMs;url=t.playbackUrl;stats.extractor=t.extractor||'native';stats.expected=t.duration;stats.title=t.title;
 }else{
 const {data}=await window.__TAURI_INTERNALS__.invoke('get_catalog_track',{id});
 const t=Array.isArray(data)?data[0]:data;
 if(!t.is_streamable||t.is_stream_gated)throw Error('unavailable');
 url=t.stream.url;stats.title=t.title;stats.expected=t.duration;
 }
 stats.extract=elapsed();
 await call('mute','yes');await call('load',url);stats.load=elapsed();await call('play');
 let last=0,pos=0,next=30;
 while(elapsed()<((stats.expected||360)+35)*1000){
 await new Promise(r=>setTimeout(r,last?75:20));
 const a=await call('state'),now=elapsed();
 if(a.idle&&now>stats.extract+3500)throw Error('idle');
 if(a.duration){stats.duration=a.duration;stats.metadata??=now}if(a.buffer>=.5)stats.buffered??=now;
 if(a.waiting&&last&&!a.end)stats.waiting.push(now);
 if(a.paused&&!a.end&&last)stats.pauses.push(now);
 if(a.pts>pos){
 if(!last){stats.first=now;stats.startBuffer=a.buffer;window.report({id,first:now,extract:stats.extract,title:stats.title})}
 else stats.maxGap=Math.max(stats.maxGap,now-last);
 pos=a.pts;last=now;
 if(pos>=next){window.report({id,pos,gap:stats.maxGap});next+=60}
 }
 if(a.end){
 stats.position=pos;stats.real=now;
 stats.ok=Math.abs(pos-stats.duration)<.5&&Math.abs(stats.duration-stats.expected)<3&&!stats.waiting.length&&!stats.pauses.length&&stats.maxGap<750&&Math.abs(now-stats.first-stats.duration*1000)<1500;
 window.report(stats);return stats
 }
 }
 throw Error('timeout '+pos)
 }catch(e){window.report({id,error:String(e)});return {...stats,error:String(e)}}
})),ids);
fs.mkdirSync('test-results',{recursive:true});
fs.writeFileSync('test-results/mpv-'+Date.now()+'.json',JSON.stringify(results,null,2));
console.log('Passed',results.filter(r=>r.ok).length,'/',ids.length);
if(results.some(r=>!r.ok))process.exitCode=1;
}finally{await browser?.close();child.kill()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
