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
await p.waitForSelector('.h17-layouts')
await p.screenshot({path:'settings17.jpg'})
await p.getByRole('button',{name:'Ecualizador',exact:true}).click()
await p.getByText('Graves',{exact:true}).click()
assert.equal(await p.locator('.h17-bands input').count(),10)
await p.screenshot({path:'eq17.jpg'})
await p.getByRole('button',{name:'Reproducción',exact:true}).click()
await p.locator('.h17-box:visible input[role=switch]').first().uncheck()
await p.getByRole('button',{name:'Apariencia',exact:true}).click()
for (const room of ['radio','wall','list']){
 await p.locator('.h17-demo.'+room).click()
 await p.click('[data-a=go][data-v=inicio]')
 await p.waitForTimeout(550)
 await p.screenshot({path:room+'17.jpg'})
 console.log(room,await p.locator('#dock').boundingBox())
 await p.click('#gear')
}
await p.locator('.h17-demo.base').click()
await p.click('[data-a=go][data-v=social]')
await p.waitForSelector('.h17-input')
await p.fill('.h17-input','https://github.com/Box-Hibi/Hikibi-Box#hb17='+Buffer.from(JSON.stringify(['Prueba',[[song.id,song.title,song.artist,20]]])).toString('base64url'))
await p.getByText('Vista previa',{exact:true}).click()
await p.getByText('Guardar en biblioteca').click()
await p.click('[data-a=go][data-v=biblioteca]')
await p.waitForSelector('.lib .pc2:nth-child(2)')
assert.deepEqual(errors,[])
console.log('PASS EQ, interfaces, share')
}finally{await b.close()}
})()
