import {test,expect} from '@playwright/test';
import {mockMusic,enter,playSong} from './fixtures';
test('sidebar exits settings and iTunes artwork stays opt-in and persistent',async({page})=>{
 await mockMusic(page);let requests=0;
 await page.route('https://itunes.apple.com/**',route=>{requests++;return route.fulfill({json:{results:[]}});});
 await enter(page);await playSong(page);expect(requests).toBe(0);
 for(const destination of ['Inicio','Tu biblioteca','Descargas','Artistas','Favoritos']){
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await expect(page.getByRole('checkbox',{name:'Carátulas de iTunes'})).not.toBeChecked();
  await page.getByRole('button',{name:destination,exact:true}).click();
  await expect(page.locator('.settings-window')).toHaveCount(0);
 }
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.getByRole('checkbox',{name:'Carátulas de iTunes'}).check();
 await expect.poll(()=>requests).toBeGreaterThan(0);
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await expect(page.getByRole('checkbox',{name:'Carátulas de iTunes'})).toBeChecked();
 await page.getByRole('checkbox',{name:'Carátulas de iTunes'}).uncheck();
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
 const previous=requests;await playSong(page);await page.waitForTimeout(3500);expect(requests).toBe(previous);
 await page.getByRole('button',{name:'Notificaciones',exact:true}).click();
 const menu=page.getByRole('region',{name:'Notificaciones',exact:true});
 await expect(menu).toContainText('HiKibi Box está en beta');
 await expect(menu).toContainText('Mejoras de la app');
 await expect(menu.locator('.notice-icon svg[fill="currentColor"]').first()).toBeVisible();
 await page.screenshot({path:'test-results/beta-notifications.png',animations:'disabled'});
});
test('studio navigation, playlist, playback and lyrics remain usable',async({page})=>{
 await mockMusic(page);
 await page.addInitScript(()=>{
  localStorage.setItem('hb-studio-layout','true');
  localStorage.setItem('hb-library-v1',JSON.stringify([{id:'yt:5NV6Rdv1a3I',catalogId:'yt:5NV6Rdv1a3I',title:'Get Lucky',artist:'Daft Punk',duration:218}]));
  localStorage.setItem('hb-playlists-v1',JSON.stringify([{id:'one',name:'Mi lista',trackIds:['yt:5NV6Rdv1a3I']}]));
 });
 await enter(page);
 await expect(page.locator('.vax')).toHaveClass(/studio/);
 await expect(page.locator('.topbar .studio-dock')).toHaveCount(0);
 const playerBox=await page.locator('.studio-dock').boundingBox();
 expect(playerBox!.y).toBeGreaterThan(800);
 await expect(page.locator('.sidebar').getByRole('button',{name:'Abrir búsqueda'})).toHaveCount(0);
 await expect(page.locator('.cover-expand')).toHaveCount(0);
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await expect(page.locator('.mix-logo')).toHaveCount(4);
 for(let i=0;i<4;i++)await expect(page.locator('.mix-art>img:not(.mix-logo)').nth(i)).toHaveAttribute('src',`/branding/mixes/mix-${i+1}.png`);
 await expect(page.getByRole('button',{name:'Favoritos',exact:true})).toBeVisible();
 await page.screenshot({path:'test-results/studio-home.png'});
 await page.locator('.personal-mixes').screenshot({path:'test-results/studio-mixes.png'});
 await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
 await page.locator('.quick-collection').filter({hasText:'Mi lista'}).click();
 await expect(page.locator('.numbered-row')).toHaveCount(1);
 await expect(page.locator('.playlist-hero')).toContainText('1 canción');
 await expect(page.locator('.playlist-hero')).toContainText('3 min 38 s');
 await expect(page.locator('.direct-download').first()).toHaveText('');
 await page.screenshot({path:'test-results/studio-playlist.png'});
 await playSong(page);
 await expect(page.locator('.studio-dock').getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Abrir letras',exact:true}).click();
 await expect(page.locator('.immersive .lyric-line').first()).toBeVisible();
 await expect(page.locator('.immersive .lyrics-source')).toHaveCount(0);
 await page.screenshot({path:'test-results/studio-lyrics.png'});
 await page.getByRole('button',{name:'Salir de pantalla completa'}).click();
 await page.setViewportSize({width:960,height:640});
 const dock=await page.locator('.studio-dock').boundingBox();
 expect(dock!.x+dock!.width).toBeLessThanOrEqual(960);
 await expect(page.getByRole('button',{name:'Abrir letras',exact:true})).toBeInViewport();
 await expect(page.getByRole('button',{name:'Ajustes',exact:true})).toBeInViewport();
 await page.screenshot({path:'test-results/studio-small.png'});
});

test('clicking artwork opens a centered player when lyrics are missing',async({page})=>{
 await mockMusic(page);
 await page.route('https://lrclib.net/**',route=>route.fulfill({status:404}));
 await enter(page);await page.getByRole('button',{name:'Cambiar diseño'}).click();
 await playSong(page);
 await page.getByRole('button',{name:'Ampliar reproductor',exact:true}).click();
 await expect(page.locator('.immersive')).toHaveClass(/lyrics-hidden/);
 await expect(page.locator('.immersive .lyrics-empty')).toHaveCount(0);
 await expect(page.locator('.immersive-lyrics')).toHaveCount(0);
 await expect(page.locator('.lyrics-availability')).toContainText('no tiene letras disponibles');
 const artwork=await page.locator('.immersive .cover-large').boundingBox();
 expect(Math.abs(artwork!.x+artwork!.width/2-640)).toBeLessThan(5);
 await page.screenshot({path:'test-results/studio-no-lyrics.png'});
});

test('studio appearance and layout choice persist',async({page})=>{
 await mockMusic(page);await enter(page);
 await page.getByRole('button',{name:'Cambiar diseño'}).click();
 await expect(page.locator('.vax')).toHaveClass(/studio/);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.getByRole('button',{name:'Temas y personalización'}).click();
 const dialog=page.getByRole('dialog',{name:'Temas de HiKibi Box'});
 await dialog.getByRole('button',{name:'Aplicar Menta',exact:true}).click();
 await expect(page.locator('.vax')).toHaveCSS('--accent','#75e6ac');
 await enter(page);
 await expect(page.locator('.vax')).toHaveClass(/studio/);
 await expect(page.locator('.vax')).toHaveCSS('--accent','#75e6ac');
 await page.getByRole('button',{name:'Cambiar diseño'}).click();
 await enter(page);await expect(page.locator('.vax')).not.toHaveClass(/studio/);
});

test('studio scrolls home, long playlists, artists and settings with the player fixed below',async({page})=>{
 await mockMusic(page);
 await page.addInitScript(()=>{
  localStorage.setItem('hb-studio-layout','true');
  const songs=Array.from({length:40},(_,i)=>({id:`yt:${String(i).padStart(11,'0')}`,catalogId:`yt:${String(i).padStart(11,'0')}`,title:'Tema '+i,artist:'Artista '+i,duration:180}));
  localStorage.setItem('hb-library-v1',JSON.stringify(songs));
  localStorage.setItem('hb-playlists-v1',JSON.stringify([{id:'long',name:'Lista larga',trackIds:songs.map(s=>s.id)}]));
  localStorage.setItem('hb-taste-v1',JSON.stringify({artists:Array.from({length:30},(_,i)=>'Artista '+i),excluded:[],history:[]}));
 });
 await page.setViewportSize({width:960,height:640});await enter(page);
 const library=page.locator('.content>.library');
 async function scroll(){await library.evaluate(el=>el.scrollTop=0);const box=await library.boundingBox();await page.mouse.move(box!.x+box!.width/2,box!.y+100);await page.mouse.wheel(0,900);await expect.poll(()=>library.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);}
 await scroll();
 await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
 await page.locator('.quick-collection').filter({hasText:'Lista larga'}).click();await scroll();
 const dock=await page.locator('.studio-dock').boundingBox();expect(dock!.y).toBeGreaterThan(500);
 await page.getByRole('button',{name:'Artistas',exact:true}).click();await scroll();
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await expect(page.locator('.settings-window>header')).toHaveCount(0);
 await scroll();await page.screenshot({path:'test-results/settings-scroll.png'});
 await page.getByRole('button',{name:'Volver a la música'}).click();
 await expect(page.locator('.settings-window')).toHaveCount(0);
});

test('notification mockup filters, swipes, undoes and persists real notices',async({page})=>{
 await mockMusic(page);await enter(page);await page.getByRole('button',{name:'Cambiar diseño'}).click();
 await page.getByRole('button',{name:'Notificaciones',exact:true}).click();
 const menu=page.getByRole('region',{name:'Notificaciones',exact:true});
 await expect(menu.getByRole('button',{name:'Todas 3'})).toBeVisible();
 await expect(menu).toHaveCSS('opacity','1');
 await page.screenshot({path:'test-results/notifications-redesign.png',animations:'disabled'});
 await menu.getByRole('button',{name:'Eliminar Comunidad de Discord'}).click();
 await expect(menu.locator('.notice-card')).toHaveCount(2);
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();
 if(!await menu.isVisible())await page.getByRole('button',{name:'Notificaciones',exact:true}).click();
 await expect(menu.locator('.notice-card')).toHaveCount(3);
 const card=menu.locator('.notice-card').first();const box=await card.boundingBox();
 await page.mouse.move(box!.x+50,box!.y+20);await page.mouse.down();await page.mouse.move(box!.x+190,box!.y+20,{steps:12});await page.mouse.up();
 await expect(page.locator('.notification-count')).toHaveText('2');
 await menu.getByRole('button',{name:'Sin leer 2'}).click();await expect(menu.locator('.notice-card')).toHaveCount(2);
 await menu.getByRole('button',{name:'Marcar todas como leídas'}).click();await expect(menu).toContainText('Estás al día');
 await page.keyboard.press('Escape');await expect(menu).toHaveCount(0);
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});await expect(page.locator('.notification-count')).toHaveCount(0);
});
