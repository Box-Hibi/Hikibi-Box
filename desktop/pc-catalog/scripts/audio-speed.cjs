const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
(async()=>{
const profile=path.resolve('test-results','speed-'+Date.now());
const child=spawn('src-tauri/target/debug/hikibibox.exe',[],{windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=19358 --autoplay-policy=no-user-gesture-required --mute-audio'}});
let browser;
try{
for(let i=0;i<50&&!browser;i++){await new Promise(r=>setTimeout(r,250));browser=await chromium.connectOverCDP('http://127.0.0.1:19358',{timeout:1500}).catch(()=>null)}
const ctx=browser.contexts()[0],page=ctx.pages()[0]||await ctx.waitForEvent('page');
await page.waitForFunction(()=>window.__TAURI_INTERNALS__?.invoke);
const cdp=await ctx.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
let timing;cdp.on('Network.responseReceivedExtraInfo',e=>{if(e.statusCode>=400)console.log('status',e.statusCode)});
cdp.on('Network.loadingFailed',e=>{if(e.type==='Media'&&e.errorText!=='net::ERR_ABORTED')console.log(e.errorText)});
cdp.on('Network.responseReceived',e=>{if(e.type==='Media'&&e.response.status>=400)console.log(e.response.status)});

cdp.on('Network.responseReceived',e=>{if(!timing&&e.type==='Media'&&e.response.timing){let t=e.response.timing;const h=Object.fromEntries(Object.entries(e.response.headers).map(([k,v])=>[k.toLowerCase(),v]));timing={serverHeaders:h['x-hibi-headers-ms'],block:h['x-hibi-block-ms'],connect:t.connectEnd<0?null:t.connectEnd-t.connectStart,headers:t.receiveHeadersEnd,status:e.response.status}}});
if(process.argv.includes('--click')){
await page.waitForSelector('input[type="search"],input[maxlength="300"]',{state:'attached',timeout:12000});
const input=page.locator('input[aria-label^=Buscar]').first();
await page.waitForTimeout(3500);await input.evaluate(i=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Rick Astley Never Gonna Give You Up');i.dispatchEvent(new Event('input',{bubbles:true}))});await page.waitForTimeout(100);
const start=Date.now();await input.evaluate(i=>i.form.requestSubmit());
const button=page.locator('button.catalog-play').first();
await button.waitFor({state:'attached',timeout:15000});console.log('searchUI',Date.now()-start,await button.getAttribute('aria-label'));
console.log(await page.evaluate(async()=>{
const t=performance.now();document.querySelector('.catalog-art').closest('button').click();
let first=null;
for(let i=0;i<1800;i++){
 await new Promise(r=>setTimeout(r,10));const a=document.querySelector('audio[data-active=true]');
 if(a&&a.currentTime>0&&!a.paused){first??=performance.now()-t;if(a.currentTime>=10)return {first,seconds:a.currentTime,elapsed:performance.now()-t,scheme:a.src.split('/')[2]}}
}
return {first,error:'timeout'}
}));return;
}
for(const id of process.argv.slice(2)){
timing=null;
const result=await page.evaluate(async id=>{
const call=window.__TAURI_INTERNALS__.invoke,now=()=>Math.round(performance.now()),r={id};let t=now();
try{
const songs=await call('search_music',{query:'Rick Astley Never Gonna Give You Up',provider:'youtube',musicOnly:true});r.results=songs.length;
}catch{r.searchFailed=true}
r.search=now()-t;t=now();
try{
await call('offline_path',{id:'yt:'+id});
const data=await call('resolve_music',{id,provider:'youtube'});r.extract=now()-t;r.codec=data.codec;r.engine=data.engine||'yt-dlp';
const audio=new Audio();audio.preload='auto';
const s=now();
await new Promise(done=>{
const timer=setTimeout(done,20000);
for(const ev of ['loadedmetadata','canplay','playing','error'])audio['on'+ev]=()=>{r[ev]=now()-s;if(ev==='error'){r.failure=audio.error?.message?.slice(0,80);done()}};
audio.src=data.playbackUrl||data.url;audio.play().catch(()=>done());
const poll=setInterval(()=>{if(audio.currentTime>0&&!audio.paused){r.clock=now()-s;r.total=now()-t;clearTimeout(timer);clearInterval(poll);done()}else if(now()-s>20000)clearInterval(poll)},10);
});audio.pause();audio.removeAttribute('src');audio.load();
}catch(e){r.extractFailed=now()-t;r.reason=String(e).slice(0,90)}
return r},id);
console.log(JSON.stringify({...result,...timing,buffer:timing&&result.canplay?Math.round(result.canplay-timing.headers):null}));
}
}finally{await browser?.close();child.kill()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
