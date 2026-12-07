import type { Page } from '@playwright/test';
export const song = { id: 'yt:5NV6Rdv1a3I', title: 'Get Lucky', artist: 'Daft Punk', duration: 20, genre: 'YouTube', cover: undefined };
export function wav(seconds = 20) {
  const rate=8000, samples=rate*seconds, buffer=Buffer.alloc(44+samples*2);
  buffer.write('RIFF'); buffer.writeUInt32LE(buffer.length-8,4); buffer.write('WAVEfmt ',8); buffer.writeUInt32LE(16,16); buffer.writeUInt16LE(1,20); buffer.writeUInt16LE(1,22); buffer.writeUInt32LE(rate,24); buffer.writeUInt32LE(rate*2,28); buffer.writeUInt16LE(2,32); buffer.writeUInt16LE(16,34); buffer.write('data',36); buffer.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++)buffer.writeInt16LE(Math.round(Math.sin(i*440*2*Math.PI/rate)*300),44+i*2);
  return buffer;
}
export async function mockMusic(page: Page, profile = true) {
  await page.addInitScript(()=>{if(localStorage.getItem('hb-studio-layout')===null)localStorage.setItem('hb-studio-layout','false');if(!localStorage.getItem('hb-language'))localStorage.setItem('hb-language','es');});
  await page.route('https://itunes.apple.com/**',r=>r.fulfill({json:{results:[]}}));
  if(profile) await page.addInitScript(() => { if(!localStorage.getItem('hb-profile-v1')) localStorage.setItem('hb-profile-v1',JSON.stringify({name:'Anthony',photo:''})); });
  await page.route('**/api/music/search?*',r=>r.fulfill({json:[song,{...song,id:'yt:CCHdMIEGaaM',title:'Otra canción'}]}));
  await page.route('**/api/music/resolve?*',r=>r.fulfill({json:{...song,url:'https://audio.example.com/song.m4a',codec:'mp4a.40.2',bitrate:128}}));
  await page.route('https://audio.example.com/**', r => {
    const body = wav(); const range = r.request().headers()['range']?.match(/bytes=(\d+)-(\d*)/);
    if (!range) return r.fulfill({ contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes' }, body });
    const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : body.length - 1, body.length - 1);
    if (start > end) return r.fulfill({ status: 416 });
    return r.fulfill({ status: 206, contentType: 'audio/wav', headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${body.length}` }, body: body.subarray(start, end + 1) });
  });
  await page.route('https://lrclib.net/**',r=>r.fulfill({json:{syncedLyrics:'[00:00.00]Primera línea\n[00:08.00]Segunda línea\n[00:15.00]Última línea',plainLyrics:'Primera línea\nSegunda línea\nÚltima línea'}}));
}
export async function enter(page: Page) { await page.goto('/'); await page.locator('.startup').waitFor({state:'hidden'}); }
export async function search(page: Page, query='Daft Punk') {
  await page.getByRole('textbox',{name:'Buscar canciones o artistas'}).fill(query);
  await page.locator('.header-search').getByRole('button',{name:'Buscar',exact:true}).click();
}
export async function playSong(page: Page) {
  await search(page);
  await page.getByRole('button',{name:'Reproducir Get Lucky de Daft Punk'}).click();
}
