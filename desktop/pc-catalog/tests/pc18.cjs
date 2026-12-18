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
await p.click('#gear')

await p.waitForSelector('.preview18')
const snap=async name=>{await p.waitForTimeout(300);await p.screenshot({path:name+'18.jpg'})}
await snap('config')
assert.equal(await p.locator('.preview18').count(),2)
await p.locator('.cab18').click()
await snap('cab')
await p.locator('.classic18').click()
for(const name of ['Ecualizador','Conexiones','Temas','Letras y video','Reproducción','Biblioteca']){
 await p.locator('.hb-index button').filter({hasText:name}).click()
 await snap('panel'+name.slice(0,2))
}
await p.setViewportSize({width:1024,height:640})
await p.locator('.hb-index button').first().click()
await snap('small')
await p.click('[data-a=go][data-v=inicio]')
await snap('home')
await p.click('[data-a=go][data-v=social]')
await p.waitForSelector('.club18')
assert.deepEqual(errors,[])
console.log('PASS settings and community')
}finally{await b.close()}
})()
