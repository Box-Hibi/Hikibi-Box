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
await p.route('**/api/music/search?*',r=>{if(r.request().url().includes('testsong'))requests.search++;return r.fulfill({json:[song]})})
await p.route('**/api/music/resolve?*',r=>{requests.audio++;return r.fulfill({json:{...song,url:'https://audio.example.com/test.wav'}})})
await p.route('https://lrclib.net/**',r=>{requests.lyrics++;return r.fulfill({json:{syncedLyrics:'[00:00.00]Primera línea\n[00:06.00]Segunda línea\n[00:15.00]Última línea'}})})
await p.route('https://audio.example.com/**',r=>{
 const body=Buffer.alloc(320044);body.write('RIFF');body.writeUInt32LE(320036,4);body.write('WAVEfmt ',8);body.writeUInt32LE(16,16);body.writeUInt16LE(1,20);body.writeUInt16LE(1,22);body.writeUInt32LE(8000,24);body.writeUInt32LE(16000,28);body.writeUInt16LE(2,32);body.writeUInt16LE(16,34);body.write('data',36);body.writeUInt32LE(320000,40);
 const start=Number(r.request().headers()['range']?.match(/bytes=(\d+)/)?.[1]||0);
 return r.fulfill({status:206,contentType:'audio/wav',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-320043/320044'},body:body.subarray(start)})
});
await p.addInitScript(()=>localStorage.setItem('jv-motion','false'))
await p.goto('http://localhost/')
await p.waitForSelector('.s16-quick button')
await p.waitForTimeout(500)
await p.screenshot({path:'home16.jpg'})
await p.setViewportSize({width:1024,height:640})
await p.screenshot({path:'small16.jpg'})
await p.fill('#q','artista:hikibi');await p.press('#q','Enter')
await p.waitForSelector('.row')
await p.locator('.s16-tabs button').nth(1).click()
assert.equal(await p.locator('.row').count(),0)
await p.click('[data-a=go][data-v=inicio]')
await p.setViewportSize({width:1280,height:780})
await p.click('#gear');await p.locator('.hb-index button').filter({hasText:'Temas'}).click();await p.getByText('Crear diseño').click()
await p.fill('[placeholder="Mi interfaz"]','Luna de prueba');await p.locator('.hb-editor select').first().selectOption('studio')
await p.getByText('Guardar diseño').click()
assert.equal(await p.locator('html').getAttribute('data-layout'),'studio')
await p.click('[data-a=go][data-v=inicio]');await p.waitForTimeout(400)
await p.fill('#q','testsong');await p.press('#q','Enter')
await p.waitForSelector('.row');await p.locator('.row').first().click({position:{x:25,y:20}})
await p.waitForFunction(()=>document.querySelector('audio[data-active=true]')?.currentTime>0)
await p.click('#dock [data-a=imm]');await p.click('[data-v=lyrics]')
await p.waitForSelector('.lyric-line.active')
assert.match(await p.locator('.lyric-line.active').innerText(),/Primera/)
assert.equal(await p.locator('[aria-label="Buscar verso"]').count(),0)
await p.locator('.lyric-line').nth(1).click()
await p.waitForFunction(()=>document.querySelector('audio[data-active=true]').currentTime>=6)
await p.screenshot({path:'lyrics16.jpg'})
await p.waitForFunction(()=>document.querySelector('.lyric-line.active')?.textContent.includes('Segunda'))
await p.evaluate(()=>document.querySelector('[data-v=video]').click())
await p.waitForFunction(()=>document.querySelector('.hbl-line[data-role=current]')?.textContent.includes('Segunda'))
await p.evaluate(()=>document.querySelector('audio[data-active=true]').currentTime=16)
await p.waitForFunction(()=>document.querySelector('.hbl-line[data-role=current]')?.textContent.includes('Última'))
console.log('PASS editor, playback, synced lyrics and seek',requests)
assert.deepEqual(requests,{search:1,audio:1,lyrics:1});assert.deepEqual(errors,[])
}finally{await b.close()}
})()