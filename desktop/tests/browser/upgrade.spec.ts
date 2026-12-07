import {test,expect} from '@playwright/test';
import {mockMusic,enter,playSong,search,song} from './fixtures';
test.beforeEach(async({page})=>{await mockMusic(page);await enter(page);});

test('track changes clear old timed lyrics while a delayed new source loads',async({page})=>{
 await page.route('**/api/music/resolve?*',route=>{
  const id=new URL(route.request().url()).searchParams.get('id');
  return route.fulfill({json:{...song,title:id===song.id.slice(3)?song.title:'Otra canción',url:'https://audio.example.com/'+id+'.m4a'}});
 });
 await playSong(page);
 await expect(page.locator('.lyrics-card .lyric-line').first()).toContainText('Primera');
 await page.route('https://lrclib.net/**',async route=>{
  await new Promise(resolve=>setTimeout(resolve,1500));
  await route.fulfill({status:404});
 });
 await page.getByRole('button',{name:'Reproducir Otra canción de Daft Punk',exact:true}).click();
 await expect(page.locator('.lyrics-card .lyric-line')).toHaveCount(0);
 await expect(page.locator('.lyrics-card')).toContainText('Buscando');
 await expect(page.locator('.lyrics-card')).toContainText('Todavía no hay letra');
 await expect(page.locator('.lyrics-card .lyric-word')).toHaveCount(0);
});

test('hiding during a crossfade releases the outgoing decoder and background transitions use one deck',async({page})=>{
 await playSong(page);
 await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Reproducir Otra canción de Daft Punk',exact:true}).click();
 await expect.poll(()=>page.locator('audio').evaluateAll(nodes=>nodes.filter(n=>!(n as HTMLAudioElement).paused).length)).toBe(2);
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
 await expect.poll(()=>page.locator('audio').evaluateAll(nodes=>nodes.filter(n=>!(n as HTMLAudioElement).paused).length)).toBe(1);
 await page.getByRole('button',{name:'Reproducir Get Lucky de Daft Punk',exact:true}).click();
 await expect(page.locator('.now-playing h2')).toHaveText('Get Lucky');
 await expect.poll(()=>page.locator('audio').evaluateAll(nodes=>nodes.filter(n=>!(n as HTMLAudioElement).paused).length)).toBe(1);
 await expect.poll(()=>page.locator('audio[data-active=false]').getAttribute('src')).toBeNull();
});

test('background playback does not launch next-track extraction',async({page})=>{
 let resolutions=0;
 page.on('request',request=>{if(request.url().includes('/api/music/resolve?'))resolutions++;});
 await playSong(page);
 await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
 const before=resolutions;
 await page.waitForTimeout(9500);
 expect(resolutions).toBe(before);
 expect(await page.locator('audio[data-active=true]').evaluate((audio:HTMLAudioElement)=>!audio.paused&&audio.currentTime>5)).toBe(true);
});
test('karaoke progressively lights words, resets on line change and persists its toggle',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('hb-lyrics:yt:5NV6Rdv1a3I',JSON.stringify({offset:0,lrc:'[00:00]<00:00>Yo <00:02>canto <00:07>aquí\n[00:11]<00:11>Otra <00:14>línea'})));
 await playSong(page);
 const first=page.locator('.lyrics-card .lyric-line').first();
 await expect(first.locator('.sung-word')).toHaveCount(1);
 await expect(first.locator('.sung-word')).toHaveCount(2,{timeout:5000});
 await page.getByRole('button',{name:'Pausar',exact:true}).click();
 const seek=async(time:number)=>page.locator('audio[data-active=true]').evaluate((element,time)=>{const audio=element as HTMLAudioElement;audio.currentTime=time;audio.dispatchEvent(new Event('timeupdate'));},time);
 await seek(7.1);await expect(first.locator('.sung-word')).toHaveCount(3);
 await page.screenshot({path:'test-results/karaoke-active.png'});
 await expect(first).toHaveCSS('filter','none');
 await expect(page.locator('.lyrics-card .lyric-line').nth(1)).toHaveCSS('filter','blur(0.6px)');
 await seek(11.1);await expect(first.locator('.sung-word')).toHaveCount(0);
 await expect(first).toHaveCSS('filter','blur(2px)');
 await seek(.1);await expect(first.locator('.sung-word')).toHaveCount(1);
 await page.getByRole('button',{name:'Ajustar letras'}).click();
 await page.route('https://api.mymemory.translated.net/**',r=>r.fulfill({json:{responseStatus:200,responseData:{translatedText:'Traducción intacta'}}}));
 await page.getByRole('checkbox',{name:'Traducir debajo de cada línea'}).check();
 await expect(first.locator('.lyric-translation')).toHaveText('Traducción intacta');
 const toggle=page.getByRole('switch',{name:'Modo Karaoke'});await expect(toggle).toBeChecked();await toggle.click();
 await expect(first.locator('.lyric-word')).toHaveCount(0);
 await expect(first).toHaveCSS('filter','none');
 expect(await page.evaluate(()=>localStorage.getItem('hb-karaoke'))).toBe('false');
 await page.getByRole('button',{name:'Reproducir Otra canción de Daft Punk'}).click();
 await expect(toggle).not.toBeChecked();
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Ajustar letras'}).click();await expect(toggle).not.toBeChecked();
 await toggle.click();await expect(toggle).toBeChecked();
});
test('startup follows saved dark and light appearance before showing the player',async({page})=>{
 for(const mode of ['dark','light']){
  await page.evaluate(mode=>localStorage.setItem('hb-appearance',JSON.stringify({mode})),mode);
  await page.reload();await expect(page.locator('.startup')).toBeVisible();
  const color=await page.locator('.startup').evaluate(el=>getComputedStyle(el).backgroundColor);
  const channels=color.match(/\d+/g)!.map(Number);expect(channels[0]>180).toBe(mode==='light');
  const boot=await page.locator('html').evaluate(el=>getComputedStyle(el).backgroundColor);expect(Number(boot.match(/\d+/)![0])>180).toBe(mode==='light');
 }
});
test('accent changes controls immediately, survives reload and no DOM tooltip remains',async({page})=>{
 await expect(page.locator('.vax')).toHaveCSS('--accent','#ff9b50');
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.getByRole('button',{name:'Acento Menta',exact:true}).click();
 await expect(page.locator('.vax')).toHaveCSS('--accent','#75e6ac');
 await expect(page.locator('.glass-switch:checked').first()).toHaveCSS('background-color','rgb(117, 230, 172)');
 await page.getByLabel('Color de acento personalizado').fill('#dd88bb');
 await expect(page.locator('.vax')).toHaveCSS('--accent','#dd88bb');
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
 await expect(page.locator('.vax')).toHaveCSS('--accent','#dd88bb');
 await expect(page.locator('[title]')).toHaveCount(0);
});
test('notification menu is anchored, counts fixed notices and persists read and dismissed state',async({page})=>{
 const bell=page.getByRole('button',{name:'Notificaciones',exact:true});
 await expect(page.locator('.notification-count')).toHaveText('3');await bell.click();
 const menu=page.getByRole('region',{name:'Notificaciones',exact:true});await expect(menu).toBeVisible();
 const a=await bell.boundingBox(),b=await menu.boundingBox();expect(b!.y).toBeGreaterThan(a!.y+a!.height);expect(b!.y-a!.y-a!.height).toBeLessThan(30);
 await menu.getByRole('button',{name:'Eliminar Comunidad de Discord'}).click();await expect(page.locator('.notification-count')).toHaveText('2');
 await menu.getByRole('button',{name:'Marcar todas como leídas'}).click();await expect(page.locator('.notification-count')).toHaveCount(0);
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});await bell.click();
 await expect(menu.getByRole('button',{name:'Unirse a Discord'})).toHaveCount(1);await expect(page.locator('.notification-count')).toHaveCount(0);
 await menu.getByRole('button',{name:'Historial de mejoras',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Historial de mejoras'})).toContainText('Primera versión de escritorio');
 await page.screenshot({path:'test-results/upgrade-history.png'});
});
test('latest playback selection wins while first resolution is blocked',async({page})=>{
 let release!:()=>void;const waiting=new Promise<void>(r=>{release=r;});
 await page.route('**/api/music/resolve?*',async route=>{if(new URL(route.request().url()).searchParams.get('id')==='5NV6Rdv1a3I')await waiting;await route.fulfill({json:{url:'https://audio.example.com/song.m4a',streamType:'direct',codec:'mp4a.40.2'}}).catch(()=>{});});
 await search(page);await page.getByRole('button',{name:'Reproducir Get Lucky de Daft Punk'}).click();
 await expect(page.getByText('Cargando audio…',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Reproducir Otra canción de Daft Punk'}).click();
 await expect(page.locator('.now-playing .track-title')).toContainText('Otra canción');release();
 await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
 await expect(page.locator('.now-playing .track-title')).toContainText('Otra canción');
});
test('import keeps player usable and saves only the chosen songs',async({page})=>{
 await playSong(page);
 let release!:()=>void;const waiting=new Promise<void>(r=>{release=r;});
 await page.route('**/api/music/search?*',async route=>{await waiting;await route.fulfill({json:[{...song,id:'yt:abcdefghijk',title:'Chosen',artist:'Artist'}]}).catch(()=>{});});
 await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();await page.getByRole('button',{name:'Importar playlist pública'}).click();
 await page.getByText('Importar nombres de canciones',{exact:true}).click();await page.getByRole('textbox',{name:'Artista — Canción, una por línea'}).fill('Artist — Chosen\nArtist — Excluded');
 await page.getByRole('button',{name:'Usar metadatos'}).click();await page.getByRole('button',{name:'Deseleccionar todo',exact:true}).click();await expect(page.getByRole('button',{name:'Importar seleccionadas (0)'})).toBeDisabled();
 await page.getByRole('switch',{name:'Importar Chosen de Artist'}).click();await page.screenshot({path:'test-results/upgrade-import-review.png'});
 await page.getByRole('button',{name:'Importar seleccionadas (1)'}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('button',{name:'Pausar',exact:true}).click();await expect(page.getByRole('button',{name:'Reproducir',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Minimizar progreso'}).click();await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await expect(page.locator('[data-notice-id=playlist-import]')).toBeVisible();release();await expect(page.locator('[data-notice-id=playlist-import]')).toContainText('1 canciones importadas');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hb-playlists-v1')!)[0].trackIds)).toEqual(['yt:abcdefghijk']);
 await page.screenshot({path:'test-results/upgrade-import-complete.png'});
});
