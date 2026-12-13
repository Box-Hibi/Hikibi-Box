const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
(async()=>{
const profile=path.resolve('test-results','speed-'+Date.now());
const child=spawn(process.env.TEST_EXE||'src-tauri/target/debug/hikibibox.exe',[],{windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=19358 --autoplay-policy=no-user-gesture-required --mute-audio'}});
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
{
await page.evaluate(()=>{
 const api=window.__TAURI_INTERNALS__,call=api.invoke;
 window.artworkCalls=0;
 api.invoke=(cmd,...args)=>{if(cmd==='search_artwork')window.artworkCalls++;return call.call(api,cmd,...args)}
});
await page.waitForSelector('input[type="search"],input[maxlength="300"]',{state:'attached',timeout:12000});
const input=page.locator('input[aria-label^=Buscar]').first();
await page.waitForTimeout(3500);await input.evaluate((i,query)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,query);i.dispatchEvent(new Event('input',{bubbles:true}))},process.argv[2]||'Rick Astley Never Gonna Give You Up');await page.waitForTimeout(100);
const start=Date.now();await input.evaluate(i=>i.form.requestSubmit());
const button=page.locator('button.catalog-play').first();
await button.waitFor({state:'attached',timeout:15000});console.log('searchUI',Date.now()-start,await button.getAttribute('aria-label'));
console.log(await page.evaluate(async()=>{
document.querySelectorAll('audio').forEach(a=>a.muted=true);const t=performance.now();document.querySelector('.catalog-art').closest('button').click();
let first=null;
for(let i=0;i<2400;i++){
 await new Promise(r=>setTimeout(r,10));const a=document.querySelector('audio[data-active=true]');
 if(a&&a.currentTime>0&&!a.paused){first??=performance.now()-t;if(a.currentTime>=12)return {artworkCalls:window.artworkCalls,images:[...document.querySelectorAll(".catalog-art img")].map(i=>i.naturalWidth),first,seconds:a.currentTime,elapsed:performance.now()-t,native:await window.__TAURI_INTERNALS__.invoke("deck",{index:Array.from(document.querySelectorAll("audio")).indexOf(a),op:"state"}),decoder:a.getAttributeNames().includes("src"),scheme:a.src.split('/')[2]}}
}
return {first,error:'timeout'}
}));
if(process.env.TEST_RECOVERY){
const result=await page.evaluate(async()=>{
 const all=[...document.querySelectorAll('audio')],active=()=>all.find(a=>a.dataset.active==='true');
 const before=active().currentTime;
 await window.__TAURI_INTERNALS__.invoke('deck',{index:all.indexOf(active()),op:'stop'});
 for(let i=0;i<350;i++){
  await new Promise(r=>setTimeout(r,100));
  if(active().currentTime>before+2&&!active().paused)return {before,resumed:active().currentTime}
 }
 return {before,failed:true}
});
console.log(result);if(result.failed)process.exitCode=1;return
}
await input.evaluate(i=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Wild Honey Pie Beatles');i.dispatchEvent(new Event('input',{bubbles:true}))});
await page.waitForTimeout(150);
await input.evaluate(i=>i.form.requestSubmit());
await page.waitForFunction(()=>document.querySelector('button.catalog-play')?.getAttribute('aria-label')?.includes('Wild Honey Pie'));
console.log(await page.evaluate(async()=>{
 const els=Array.from(document.querySelectorAll('audio')),old=els.find(a=>a.dataset.active==='true'),next=els.find(a=>a!==old);
 document.querySelector('.catalog-art').closest('button').click();
 let overlap=0;
 for(let i=0;i<200;i++){
 await new Promise(r=>setTimeout(r,100));
 if(!old.paused&&!next.paused&&old.volume>0&&next.volume>0)overlap++;
 if(old.paused&&next.currentTime>4)break;
 }
 return {overlap,oldPaused:old.paused,next:next.currentTime,ok:overlap>=20&&old.paused&&next.currentTime>4}
}));return;
}
}finally{await browser?.close();child.kill()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
