const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
(async()=>{
const profile=path.resolve('test-results','speed-'+Date.now());
const child=spawn(process.env.TEST_EXE||'release/integral-07/hikibibox.exe',[],{windowsHide:true,env:{...process.env,WEBVIEW2_USER_DATA_FOLDER:profile,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=19688 --autoplay-policy=no-user-gesture-required --mute-audio'}});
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
await snap('welcome')
await click('#wel .btn.o')
await sleep(1200)
await snap('home')
console.log(await page.evaluate(()=>[document.fonts.check('14px "Sora Variable"'),document.querySelectorAll('#view .card').length,document.body.scrollWidth,innerWidth]))
for(const key of ['biblioteca','descargas','artistas','social','perfil','ajustes']){
 await click('[data-v='+key+']')
 console.log(key,await page.locator('#view h1').first().textContent())
}
if(await page.locator('#view .set:nth-last-child(1) .pill').count())await click('#view .set:nth-last-child(1) .pill')
await snap('settings')
await click('[aria-label="Cerrar ajustes"]')
await page.locator('#q').evaluate(e=>{e.value='Mark Ronson Uptown Funk';e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})
await page.waitForSelector('#view .row',{state:'attached',timeout:18000})
await sleep(1400);await snap('search')
const dev=await ctx.newCDPSession(page)
for(const [width,height,deviceScaleFactor] of [[390,780,1],[720,840,1.5],[1366,768,1],[2560,1440,1],[3440,1440,1],[3840,2160,1]]){
 await dev.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
 await sleep(300)
 console.log('layout',width,await page.evaluate(()=>['#main','#dock'].map(sel=>{const el=document.querySelector(sel);return el&&el.scrollWidth-el.clientWidth})))
}
await dev.send('Emulation.clearDeviceMetricsOverride')
await click('#view .row .lnk button')
await sleep(5200)
console.log('artist',await page.locator('#view .pf').count(),await page.locator('#view .albumArt').count(),await page.locator('#view h1').allTextContents())
await page.locator('#q').evaluate(e=>{e.value='Mark Ronson Uptown Funk';e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})
await page.waitForSelector('#view .row',{timeout:18000})
await page.evaluate(()=>document.querySelectorAll('audio').forEach(a=>a.muted=true))
await click('#view .row [data-row-menu]')
console.log('menu',await page.locator('#mn').isVisible())
await click('#mn button:nth-child(4)')
await click('dialog .pill')
await page.locator('dialog input').first().fill('Mis favoritas')
await click('dialog .btn')
await click('#view .row .ib')
await click('#view .row')
await page.waitForFunction(()=>document.querySelector('audio[data-active=true]')?.currentTime>3,null,{timeout:25000})
console.log('clock',await page.locator('[data-b=cur]').first().textContent())
await click('#dock .now')
await click('[data-v=lyrics]')
await sleep(1300);await snap('lyrics')
await click('#imm [data-a=mini]')
console.log('mini',await page.locator('#mini').isVisible())
await click('[data-a=xmini]')
await click('[data-v=biblioteca]')
await click('.pc2')
console.log('favorites',await page.locator('#view .row').count())
await click('[data-v=biblioteca]')
console.log('playlist',await page.locator('.pc2').allTextContents())
await click('[aria-label="Importar música"]')
console.log('import',await page.locator('.prov div').count())
await snap('import')
await click('dialog header button')
await click('[data-v=inicio]')
await click('#dock [data-a=que]')
console.log('offline index',await page.evaluate(async()=>Array.isArray(await window.__TAURI_INTERNALS__.invoke('saved_catalog_ids'))))
console.log('queue',await page.locator('#queue').getAttribute('class'))
await click('#dock [data-a=mn]')
console.log('menu2',await page.locator('#mn').isVisible())
await click('#dock [data-a=tog]')

}finally{await browser?.close();child.kill()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
