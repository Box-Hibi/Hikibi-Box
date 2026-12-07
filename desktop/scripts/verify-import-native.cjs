const {chromium}=require('playwright');
(async()=>{const browser=await chromium.connectOverCDP('http://127.0.0.1:9335');try{const page=browser.contexts()[0].pages()[0];
 for(const [provider,url] of [['YouTube','https://www.youtube.com/playlist?list=PLMC9KNkIncKtPzgY-5rmhvj7fax8fdxoj'],['Deezer','https://www.deezer.com/playlist/908622995'],['Spotify','https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M']]){
  const result=await page.evaluate(async({provider,url})=>{const started=performance.now();try{const data=await window.__TAURI_INTERNALS__.invoke('import_public_playlist',{url,requestId:crypto.randomUUID()});return {provider,count:data.tracks.length,artwork:data.tracks.filter(t=>t.cover).length,ms:Math.round(performance.now()-started)};}catch(error){return {provider,error:String(error)}}},{provider,url});console.log(JSON.stringify(result));
 }
}finally{await browser.close();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
