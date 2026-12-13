const {chromium,expect}=require('@playwright/test');
const fs=require('fs');
(async()=>{
 let browser;
 for(let i=0;i<60;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:9333');break;}catch{await new Promise(r=>setTimeout(r,500));}}
 if(!browser)throw Error('No se pudo conectar con la app de prueba.');
 try{
 const context=browser.contexts()[0];let page=context.pages()[0];if(!page)page=await context.waitForEvent('page',{timeout:15000});
 await page.locator('.vax').waitFor({timeout:30000});await page.locator('.startup').waitFor({state:'hidden'});
 if(await page.getByRole('button',{name:'Comenzar',exact:true}).count()){await page.getByLabel('Nombre',{exact:true}).fill('Prueba PC');await page.getByRole('button',{name:'Comenzar',exact:true}).click();}
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await page.getByRole('button',{name:'Bibliotecas',exact:true}).click();await page.getByLabel('Fuente de búsqueda').selectOption('youtube');await page.getByRole('button',{name:'Cerrar ajustes'}).click();await page.locator('audio[data-active="true"]').evaluate(a=>a.muted=true);
 await page.getByLabel('Buscar canciones o artistas').fill('Daft Punk Get Lucky');await page.getByRole('button',{name:'Buscar',exact:true}).click();
 await expect(page.locator('.catalog-play').first()).toBeVisible({timeout:55000});await page.locator('.catalog-play').first().click();
 await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate(a=>a.currentTime),{timeout:65000,intervals:[500,1000,2000]}).toBeGreaterThan(.2);
 await expect(page.locator('iframe')).toHaveCount(0);await expect(page.locator('.lyrics-card .lyric-line').first()).toBeVisible({timeout:15000});
 console.log(JSON.stringify(await page.locator('audio[data-active="true"]').evaluate(a=>({nativePlayback:true,duration:a.duration,currentTime:a.currentTime,playing:!a.paused}))));
 await page.getByRole('button',{name:'Pausar',exact:true}).click();await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
 fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/pc-native-library.png',fullPage:true});
 console.log('Native EXE: public search, direct playback, lyrics and library passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
