const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
(async()=>{
const port=Number(process.env.TEST_PORT||19359);const profile=path.resolve('test-results','mpv-'+port+'-'+Date.now());
const child=spawn(process.env.TEST_EXE||'src-tauri/target/debug/hikibibox.exe',[],{windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port='+port+' --autoplay-policy=no-user-gesture-required --mute-audio'}});
let browser;
try{
for(let i=0;i<50&&!browser;i++){await new Promise(r=>setTimeout(r,250));browser=await chromium.connectOverCDP('http://127.0.0.1:'+port,{timeout:1500}).catch(()=>null)}
const ctx=browser.contexts()[0],page=ctx.pages()[0]||await ctx.waitForEvent('page');
await page.waitForFunction(()=>window.__TAURI_INTERNALS__?.invoke);
const cdp=await ctx.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});

await page.exposeFunction('report',r=>console.log(JSON.stringify(r)));
const ids=process.argv.slice(2);
const results=await page.evaluate(async ids=>Promise.all(ids.map(async id=>{
const start=performance.now();
try{
const t=await window.__TAURI_INTERNALS__.invoke('resolve_music',{id,provider:'youtube',verify:true});
return [id,t.streamType,Math.round(performance.now()-start)]
}catch(e){return [id,String(e),Math.round(performance.now()-start)]}
})),ids);
console.log(results)
}finally{await browser?.close();child.kill()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
