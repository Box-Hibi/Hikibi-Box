const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
(async()=>{
const profile=path.resolve('test-results','speed-'+Date.now());
const child=spawn(process.env.TEST_EXE||'release/interfaz-06/hikibibox.exe',[],{windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=19688 --autoplay-policy=no-user-gesture-required --mute-audio'}});
let browser;
try{
for(let i=0;i<50&&!browser;i++){await new Promise(r=>setTimeout(r,250));browser=await chromium.connectOverCDP('http://127.0.0.1:19688',{timeout:1500}).catch(()=>null)}
const ctx=browser.contexts()[0],page=ctx.pages()[0]||await ctx.waitForEvent('page');
await page.waitForFunction(()=>window.__TAURI_INTERNALS__?.invoke);

page.setDefaultTimeout(11000)
const sleep=ms=>page.waitForTimeout(ms)
page.on('pageerror',e=>console.log('error',e.message.slice(0,120)))
const click=async s=>{await page.locator(s).first().evaluate(e=>e.click());await sleep(500)}
const snap=async name=>page.screenshot({path:'test-results/'+name+'.jpg',type:'jpeg',quality:74,timeout:4500})
await sleep(850)
console.log(await page.evaluate(()=>({animations:document.getAnimations().length,logo:!!document.querySelector('#intro path'),nav:document.querySelectorAll('.nb').length})))
await sleep(4800)

const snapshot=label=>{
const ps=`$all=Get-CimInstance Win32_Process
$ids=@(${child.pid})
for($i=0;$i -lt 6;$i++){$ids+=@($all|Where-Object {$ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId}|ForEach-Object {$_.ProcessId})}
Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object {$ids -contains $_.IDProcess} | Select-Object Name,WorkingSet,WorkingSetPrivate,PrivateBytes | ConvertTo-Json -Compress`;
const rows=JSON.parse(require('child_process').execFileSync('powershell.exe',['-NoProfile','-Command',ps],{windowsHide:true,encoding:'utf8'}))
fs.writeFileSync('test-results/'+process.argv[2]+'-'+label+'.json',JSON.stringify(rows))
console.log(label,rows.map(r=>r.Name+':'+Math.round(r.WorkingSetPrivate/1048576)),['WorkingSet','WorkingSetPrivate','PrivateBytes'].map(k=>Math.round(rows.reduce((n,r)=>n+r[k],0)/1048576)))
};
await click('#wel .btn.o');await sleep(14000);snapshot('idle')
await page.locator('#q').evaluate(e=>{e.value='Mark Ronson Uptown Funk';e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})
await page.waitForSelector('#view .row',{timeout:20000})
await page.evaluate(()=>document.querySelectorAll('audio').forEach(a=>a.muted=true))
await click('#view .row')
await page.waitForFunction(()=>document.querySelector('audio[data-active=true]')?.currentTime>15,null,{timeout:45000})
snapshot('playing')
}finally{await browser?.close();child.kill()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
