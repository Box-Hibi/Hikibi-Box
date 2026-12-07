const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const pid=Number(process.argv[2]);if(!Number.isInteger(pid)||pid<=0)throw Error('Expected test app PID');
function children(){const code=`Get-CimInstance Win32_Process -Filter "ParentProcessId=${pid} AND Name='python.exe'" | Select-Object -ExpandProperty ProcessId`;return execFileSync('powershell.exe',['-NoProfile','-Command',code],{encoding:'utf8',windowsHide:true}).trim();}
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9338');
 try{
  const page=browser.contexts()[0].pages()[0];await page.waitForLoadState();
  const rows=[];
  for(const id of ['5NV6Rdv1a3I','FGBhQbmPwH8']){
   const row=await page.evaluate(async id=>{
    const start=performance.now();
    const result=await window.__TAURI_INTERNALS__.invoke('resolve_music',{id,provider:'youtube',requestId:crypto.randomUUID(),priority:0});
    return {id,valid:result.codec!=='none'&&new URL(result.url).hostname.endsWith('.googlevideo.com'),elapsed_ms:Math.round(performance.now()-start)};
   },id);
   row.worker=children();if(!row.worker||!row.valid)throw Error('Native resolution failed');rows.push(row);
  }
  if(rows[0].worker!==rows[1].worker)throw Error('Worker changed across completed requests');
  fs.mkdirSync('test-native-resident',{recursive:true});fs.writeFileSync('test-native-resident/result.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows));
 }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
