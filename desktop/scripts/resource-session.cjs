const {chromium}=require('playwright');
(async()=>{const browser=await chromium.connectOverCDP('http://127.0.0.1:9335');try{const page=browser.contexts()[0].pages()[0];
 if(process.argv[2]==='play'){
 await page.evaluate(()=>{localStorage.setItem('hb-language','es');localStorage.setItem('hb-profile-v1',JSON.stringify({name:'Medición',photo:''}));});
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
 await page.getByRole('textbox',{name:'Buscar canciones o artistas'}).fill('Daft Punk Get Lucky');await page.getByRole('button',{name:'Buscar',exact:true}).click();
 const play=page.locator('.catalog-card button').filter({hasText:/^$/});
 await page.waitForSelector('.catalog-card',{timeout:60000});
 const buttons=await page.locator('.catalog-card button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
 const label=buttons.find(n=>n?.startsWith('Reproducir '));if(!label)throw Error('No playback action');
 await page.getByRole('button',{name:label,exact:true}).first().click();await page.waitForFunction(()=>[...document.querySelectorAll('audio')].some(a=>!a.paused&&a.currentTime>1),{},{timeout:60000});
 }else if(process.argv[2]==='pause'){await page.getByRole('button',{name:'Pausar',exact:true}).click();}
 console.log(await page.evaluate(()=>({hidden:document.hidden,background:document.documentElement.dataset.background,audio:[...document.querySelectorAll('audio')].map(a=>({paused:a.paused,time:a.currentTime}))})));
 }finally{await browser.close();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
