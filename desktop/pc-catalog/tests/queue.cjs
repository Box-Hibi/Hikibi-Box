// Run from desktop/pc-catalog with npm run build, then node tests/queue.cjs
const {chromium}=require("@playwright/test"),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({headless:true,timeout:12000});
try{
 const p=await b.newPage({viewport:{width:1280,height:780}}),errors=[];
 p.setDefaultTimeout(4500);
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 await p.route('**/*',r=>{const u=new URL(r.request().url()),f='dist'+(u.pathname==='/'?'/index.html':u.pathname);return u.host==='localhost'&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.abort()});
 await p.addInitScript(()=>localStorage.setItem('hb-profile-v1',JSON.stringify({name:'Prueba',photo:''})));
const song={id:'yt:5NV6Rdv1a3I',title:'Prueba de sincronía',artist:'HiKibi',duration:20,genre:'Demo'};
const requests={lyrics:0,audio:0,search:0};
await p.route('**/api/music/search?*',r=>{if(r.request().url().includes('testsong'))requests.search++;return r.fulfill({json:[song,{...song,id:'yt:abcdefghijk',title:'Ámbar',artist:'Luna'}]})})
await p.route('**/api/music/resolve?*',r=>{requests.audio++;return r.fulfill({json:{...song,url:'https://audio.example.com/test.wav'}})})
await p.route('https://lrclib.net/**',r=>{requests.lyrics++;return r.fulfill({json:{syncedLyrics:'[00:00.00]Primera línea\n[00:06.00]Segunda línea\n[00:15.00]Última línea'}})})
await p.route('https://audio.example.com/**',r=>{
 const body=Buffer.alloc(320044);body.write('RIFF');body.writeUInt32LE(320036,4);body.write('WAVEfmt ',8);body.writeUInt32LE(16,16);body.writeUInt16LE(1,20);body.writeUInt16LE(1,22);body.writeUInt32LE(8000,24);body.writeUInt32LE(16000,28);body.writeUInt16LE(2,32);body.writeUInt16LE(16,34);body.write('data',36);body.writeUInt32LE(320000,40);
 const start=Number(r.request().headers()['range']?.match(/bytes=(\d+)/)?.[1]||0);
 return r.fulfill({status:206,contentType:'audio/wav',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-320043/320044'},body:body.subarray(start)})
});
await p.addInitScript(()=>localStorage.setItem('jv-motion','false'))
await p.goto('http://localhost/')

await p.fill('#q','testsong');await p.press('#q','Enter')
await p.waitForSelector('.row')
for(const i of [0,1,0]){
 await p.locator('.row').nth(i).click({button:'right'})
 await p.locator('#mn').getByText('Añadir a la fila').click()
}
await p.click('#dock [data-a=que]')
const titles=()=>p.locator('.hq-title b').allTextContents()
assert.deepEqual(await titles(),[song.title,'Ámbar',song.title])
await p.fill('.hq input[type=search]','ambar')
assert.deepEqual(await titles(),['Ámbar'])
await p.click('[aria-label="Subir Ámbar"]')
await p.fill('.hq input[type=search]','')
assert.deepEqual(await titles(),['Ámbar',song.title,song.title])
await p.click('[aria-label="Quitar Ámbar"]')
assert.equal((await titles()).length,2)
await p.getByText('Deshacer',{exact:true}).click()
assert.equal((await titles()).length,3)
await p.setViewportSize({width:1024,height:600})
assert(await p.locator('.hq').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
await p.getByText('Vaciar',{exact:true}).click()
assert.deepEqual(await titles(),[])
await p.getByText('Deshacer',{exact:true}).click()
assert.equal(await p.locator('.hq input[type=checkbox]').count(),0)
await p.keyboard.press('Escape')
await p.click('#gear')
await p.locator('.hb-index button').filter({hasText:'Reproducción'}).click()
await p.locator('.h17-box:visible input[role=switch]').first().uncheck()
await p.reload()
await p.click('#gear')
await p.locator('.hb-index button').filter({hasText:'Reproducción'}).click()
const recommendations=p.locator('.h17-box:visible input[role=switch]').first()
assert.equal(await recommendations.isChecked(),false)
await recommendations.check()
await p.click('[data-a=go][data-v=inicio]')
let pending=false
await p.route('**/api/music/search?*',async r=>{
 if(r.request().url().includes('testsong'))return r.fallback()
 pending=true
 await new Promise(resolve=>setTimeout(resolve,900))
 await r.fulfill({json:[{...song,id:'yt:12345678901',title:'Sugerida'}]}).catch(()=>{})
})
await p.fill('#q','testsong');await p.press('#q','Enter')
await p.waitForSelector('.row')
await p.locator('.row').nth(1).click({button:'right'})
await p.locator('#mn').getByText('Añadir a la fila').click()
await p.locator('.row').first().click({position:{x:25,y:20}})
await p.waitForFunction(()=>document.querySelector('audio[data-active=true]')?.currentTime>0)
await p.click('#dock [data-a=que]')
await p.getByText('Vaciar',{exact:true}).click()
await p.waitForTimeout(1200)
assert(pending)
assert.deepEqual(await titles(),[])
assert.deepEqual(errors,[])
console.log('PASS queue')
}finally{await b.close()}
})()
