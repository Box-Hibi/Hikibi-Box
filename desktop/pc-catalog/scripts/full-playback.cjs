const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
(async()=>{
const profile=path.resolve('test-results','speed-'+Date.now());
const child=spawn('src-tauri/target/debug/hikibibox.exe',[],{windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=19359 --autoplay-policy=no-user-gesture-required --mute-audio'}});
let browser;
try{
for(let i=0;i<50&&!browser;i++){await new Promise(r=>setTimeout(r,250));browser=await chromium.connectOverCDP('http://127.0.0.1:19359',{timeout:1500}).catch(()=>null)}
const ctx=browser.contexts()[0],page=ctx.pages()[0]||await ctx.waitForEvent('page');
await page.waitForFunction(()=>window.__TAURI_INTERNALS__?.invoke);
const cdp=await ctx.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});

await page.exposeFunction('report',r=>console.log(JSON.stringify(r)));
const ids=process.argv.slice(2);
const results=await page.evaluate(async ids=>Promise.all(ids.map(async (id,index)=>{
 await new Promise(done=>setTimeout(done,index*6500));
 const start=performance.now(),elapsed=()=>Math.round(performance.now()-start);
 const stats={id,waiting:[],pauses:[],stalls:[],maxGap:0};
 try{
 const track=await window.__TAURI_INTERNALS__.invoke('resolve_music',{id,provider:'youtube'});
 if(track.engine!=='continuous')throw Error('wrong engine');
 stats.extractor=track.extractor||'native';stats.title=track.title;stats.extract=elapsed();stats.expected=track.duration;
 const audio=new Audio();audio.preload='none';audio.src=track.playbackUrl;
 return await new Promise(resolve=>{
 let pos=0,last=0,next=30;
 const finish=reason=>{
 clearInterval(timer);clearTimeout(timeout);
 stats.end=reason;stats.real=elapsed();stats.position=audio.currentTime;stats.duration=audio.duration;
 stats.ok=reason==='ended'&&audio.playbackRate===1&&Math.abs(stats.position-stats.duration)<.3&&Math.abs(stats.duration-stats.expected)<3&&!stats.pauses.length&&!stats.waiting.length&&!stats.stalls.length&&stats.maxGap<750&&Math.abs(stats.real-stats.first-stats.duration*1000)<1500;
 window.report(stats);resolve(stats);
 };
 const timeout=setTimeout(()=>finish('timeout'),(track.duration+35)*1000);
 const timer=setInterval(()=>{
 if(audio.currentTime>pos){
 const time=elapsed();
 if(!last){stats.first=time;window.report({id,title:stats.title,first:time,duration:audio.duration})}
 else stats.maxGap=Math.max(stats.maxGap,time-last);
 last=time;pos=audio.currentTime;
 if(pos>=next){window.report({id,seconds:Math.floor(pos),gap:stats.maxGap,wait:stats.waiting.length});next+=30}
 }
 },50);
 audio.onwaiting=()=>{if(last)stats.waiting.push(elapsed())};
 audio.onpause=()=>{if(!audio.ended)stats.pauses.push(elapsed())};
 audio.onstalled=()=>{if(last&&audio.readyState<3)stats.stalls.push(elapsed())};
 audio.onended=()=>finish('ended');audio.onerror=()=>finish('error '+audio.error.code);
 audio.play().catch(()=>finish('rejected'));
 });
 }catch(e){window.report({id,error:String(e)});return {...stats,error:String(e)}}
})),ids);
fs.mkdirSync('test-results',{recursive:true});
fs.writeFileSync('test-results/full-'+Date.now()+'.json',JSON.stringify(results,null,2));
console.log('Passed',results.filter(r=>r.ok).length,'/',ids.length);
if(results.some(r=>!r.ok))process.exitCode=1;
}finally{await browser?.close();child.kill()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
