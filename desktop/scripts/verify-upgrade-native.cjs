const {chromium}=require('playwright');
const fs=require('fs');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9335');
 try{
  const page=browser.contexts()[0].pages()[0];
  await page.waitForLoadState();
  await page.evaluate(()=>{localStorage.setItem('hb-language','es');localStorage.setItem('hb-profile-v1',JSON.stringify({name:'Prueba',photo:''}));});
  await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
  const result=await page.evaluate(async()=>{
   const invoke=window.__TAURI_INTERNALS__.invoke;
   const requestId=crypto.randomUUID();const start=performance.now();
   const cancelled=invoke('search_music',{query:'ambient instrumental music',provider:'youtube',musicOnly:true,requestId,priority:2}).then(()=>false,()=>true);
   await new Promise(r=>setTimeout(r,250));await invoke('cancel_music_request',{requestId});
   const stopped=await cancelled;
   const resolved=await invoke('resolve_music',{id:'5NV6Rdv1a3I',provider:'youtube',requestId:crypto.randomUUID(),priority:0});
   const resolvedAt=performance.now();
   const url=await invoke('prepare_cached_audio',{id:'yt:5NV6Rdv1a3I',url:resolved.url,priority:0,requestId:crypto.randomUUID()});
   const preparedAt=performance.now();
   const audio=new Audio();audio.crossOrigin='anonymous';audio.muted=true;audio.src=url;audio.preload='auto';
   await audio.play();await invoke('activate_cached_audio',{id:'yt:5NV6Rdv1a3I'});
   await new Promise((resolve,reject)=>{const deadline=setTimeout(()=>reject(Error('No playback progress')),15000);audio.addEventListener('timeupdate',()=>{if(audio.currentTime>1){clearTimeout(deadline);resolve();}});});
   const firstSoundAt=performance.now();
   let cached=null;for(let i=0;i<90;i++){cached=await invoke('cached_audio',{id:'yt:5NV6Rdv1a3I'});if(cached)break;await new Promise(r=>setTimeout(r,500));}
   audio.pause();audio.removeAttribute('src');audio.load();await invoke('activate_cached_audio',{id:null});
   if(!cached)throw Error('Cache did not complete');
   const replay=new Audio(cached);replay.muted=true;replay.crossOrigin='anonymous';const cachedAt=performance.now();await replay.play();await new Promise(r=>setTimeout(r,1100));const replayed=replay.currentTime>0;replay.pause();replay.removeAttribute('src');replay.load();
   return {cancelled:stopped,cancellationAndResolveMs:Math.round(resolvedAt-start),prepareMs:Math.round(preparedAt-resolvedAt),playbackMs:Math.round(firstSoundAt-preparedAt),cache:true,replayed,cacheStartMs:Math.round(performance.now()-cachedAt),protocol:new URL(url).hostname};
  });
  fs.mkdirSync('test-results',{recursive:true});fs.writeFileSync('test-results/native-upgrade.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
