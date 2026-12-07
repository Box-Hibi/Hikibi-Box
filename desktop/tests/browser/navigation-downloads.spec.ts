import {test,expect} from '@playwright/test';
import {mockMusic,enter,playSong} from './fixtures';
test('discovery home, separate library categories and immediate recent history',async({page})=>{
 await mockMusic(page);await page.route('**/api/music/artist?*',r=>r.fulfill({json:{name:'Daft Punk',genre:'Dance'}}));
 await page.addInitScript(()=>localStorage.setItem('hb-playlists-v1',JSON.stringify([{id:'p',name:'Personal privada',trackIds:[]}])));
 await enter(page);await expect(page.locator('.discovery-home')).toBeVisible();await expect(page.locator('.quick-collections')).toHaveCount(0);
 await playSong(page);await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
 await expect(page.locator('.library-filters button')).toHaveText(['Playlists','Canciones que me gustan','Historial']);await expect(page.locator('.numbered-row')).toHaveCount(0);
 await page.getByRole('button',{name:'Historial',exact:true}).click();await expect(page.locator('.numbered-row')).toContainText('Get Lucky');
 await page.getByRole('button',{name:'Canciones que me gustan',exact:true}).click();await expect(page.locator('.numbered-row')).toHaveCount(0);
});
test('expanded lyrics toggle centers player and shares actions and dialogs',async({page})=>{
 await mockMusic(page);await enter(page);await playSong(page);await page.getByRole('button',{name:'Ampliar reproductor',exact:true}).click();
 const expanded=page.getByRole('dialog',{name:'Reproductor a pantalla completa'});await expect(expanded.locator('.immersive-lyrics')).toBeVisible();
 await expanded.getByRole('button',{name:'Mostrar letras'}).click();await expect(expanded.locator('.immersive-lyrics')).toHaveCount(0);
 const box=await expanded.locator('.immersive-grid>section').boundingBox();const screen=page.viewportSize()!;expect(Math.abs(box!.x+box!.width/2-screen.width/2)).toBeLessThan(3);
 await expanded.getByRole('button',{name:'Opciones de la canción'}).click();await expect(expanded.locator('.track-menu')).toContainText('Descargar música');
 await expanded.getByRole('menuitem',{name:'Temporizador',exact:true}).click();const timer=page.getByRole('dialog',{name:'Temporizador'});await expect(timer).toBeVisible();await page.keyboard.press('Escape');await expect(timer).toHaveCount(0);await expect(expanded).toBeVisible();
 await expanded.getByRole('button',{name:'Mostrar letras'}).click();await expect(expanded.locator('.immersive-lyrics')).toBeVisible();await page.screenshot({path:'test-results/expanded-lyrics-menu.png'});
});
test('playlist downloads are serial, persistent and partially playable offline',async({page})=>{
 await mockMusic(page);await page.addInitScript(()=>{
  const w=window as any;w.isTauri=true;w.calls=[];let active=0;w.maxActive=0;
  const tracks=[{id:'yt:aaaaaaaaaaa',catalogId:'yt:aaaaaaaaaaa',title:'Local',artist:'Prueba',duration:20,album:'Prueba'},{id:'yt:bbbbbbbbbbb',catalogId:'yt:bbbbbbbbbbb',title:'Pendiente',artist:'Prueba',duration:20,album:'Prueba'},{id:'yt:ccccccccccc',catalogId:'yt:ccccccccccc',title:'Otra descarga',artist:'Prueba',duration:20,album:'Prueba'}];
  localStorage.setItem('hb-library-v1',JSON.stringify(tracks));localStorage.setItem('hb-playlists-v1',JSON.stringify([{id:'p',name:'Parcial',trackIds:tracks.map(t=>t.id)},{id:'q',name:'Sin descargar',trackIds:['yt:ddddddddddd']}]));
  if(!localStorage.getItem('test-downloads'))localStorage.setItem('test-downloads',JSON.stringify([tracks[0].id]));
  localStorage.setItem('hb-player-preferences',JSON.stringify({preload:false,normalize:false}));
  w.__TAURI_INTERNALS__={metadata:{currentWindow:{label:'main'},currentWebview:{label:'main'}},transformCallback:()=>1,unregisterCallback:()=>{},convertFileSrc:()=> 'https://audio.example.com/local.wav',invoke:async(cmd:string,args:any={})=>{
   if(cmd==='downloaded_tracks')return JSON.parse(localStorage.getItem('test-downloads')!);
   if(cmd==='cached_audio')return JSON.parse(localStorage.getItem('test-downloads')!).includes(args.id)?'https://audio.example.com/local.wav':null;
   if(cmd==='activate_cached_audio'||cmd==='cancel_music_request')return;
   if(cmd==='download_track'){w.calls.push(args.id);active++;w.maxActive=Math.max(w.maxActive,active);await new Promise(r=>setTimeout(r,100));const ids=JSON.parse(localStorage.getItem('test-downloads')!);localStorage.setItem('test-downloads',JSON.stringify([...ids,args.id]));active--;return;}
   if(cmd==='search_music')return [];
   if(cmd==='artist_profile')return {name:'Prueba'};
   if(cmd==='plugin:event|listen')return 1;
   if(cmd.startsWith('plugin:')||cmd==='update_taskbar')return;
   throw Error('Mock: '+cmd);
  }};
 });
 await enter(page);await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});window.dispatchEvent(new Event('offline'));});await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
 await expect(page.locator('.quick-collection').filter({hasText:'Sin descargar'})).toHaveClass(/unavailable/);
 await page.locator('.quick-collection').filter({hasText:'Parcial'}).click();await expect(page.locator('.numbered-row')).toHaveCount(3);await expect(page.locator('.numbered-row.unavailable')).toHaveCount(2);await expect(page.getByRole('button',{name:'Reproducir Pendiente',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Reproducir playlist Parcial'}).click();await expect(page.locator('audio[data-active=true]')).toHaveJSProperty('paused',false);
 await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});window.dispatchEvent(new Event('online'));});await page.getByRole('button',{name:'Descargar playlist Parcial'}).click();await expect(page.getByRole('button',{name:'Descargar playlist Parcial'})).toHaveText('3/3');
 expect(await page.evaluate(()=>(window as any).calls)).toEqual(['yt:bbbbbbbbbbb','yt:ccccccccccc']);expect(await page.evaluate(()=>(window as any).maxActive)).toBe(1);
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});await page.getByRole('button',{name:'Descargas',exact:true}).click();await expect(page.locator('.numbered-row')).toHaveCount(3);await expect(page.getByRole('button',{name:'Descargada Local',exact:true})).toBeVisible();await page.getByRole('button',{name:'Playlists',exact:true}).click();await expect(page.locator('.quick-collection')).toHaveCount(1);await page.locator('.quick-collection').click();await expect(page.getByRole('button',{name:'Descargar playlist Parcial'})).toHaveText('3/3');
});
