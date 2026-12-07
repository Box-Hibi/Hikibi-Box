import {test,expect} from '@playwright/test';
import {mockMusic,enter,playSong} from './fixtures';
test.beforeEach(async({page})=>{await mockMusic(page);await enter(page);});

test('current track and active controls follow the saved accent; queue separates current and next',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('hb-accent','#aa66ee'));
 await enter(page);await playSong(page);
 await page.getByRole('button',{name:'Favorito actual',exact:true}).click();
 await page.getByRole('button',{name:'Aleatorio',exact:true}).click();
 await page.getByRole('button',{name:'Repetir: desactivado',exact:true}).click();
 for(const name of ['Favorito actual','Aleatorio','Repetir: cola']){
  const control=page.getByRole('button',{name,exact:true});
  await expect(control).toHaveAttribute('aria-pressed','true');
  await expect(control).toHaveCSS('color','rgb(170, 102, 238)');
 }
 await page.getByRole('button',{name:'Opciones de Otra canción',exact:true}).click();
 await page.getByRole('menuitem',{name:'Añadir a continuación',exact:true}).click();
 await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
 await page.getByRole('button',{name:'Historial',exact:true}).click();
 await expect(page.locator('.is-current .row-song-title')).toHaveCSS('color','rgb(170, 102, 238)');
 await page.getByRole('button',{name:'Más opciones',exact:true}).click();
 await page.getByRole('button',{name:'A continuación',exact:true}).click();
 await expect(page.locator('.queue-now')).toContainText('Get Lucky');
 await expect(page.locator('.queue-list li')).toContainText('Otra canción');
 await page.screenshot({path:'test-results/stability-accent-queue.png'});
});
test('navigation removes import and direct-link menus; profile belongs to settings',async({page})=>{
  await expect(page.getByRole('button',{name:'Inicio',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Tu biblioteca',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/Importar música|Añadir enlace|Sumérgete/})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Editar perfil'})).toHaveCount(0);
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.getByRole('button',{name:'Gestionar nombre y foto'}).click();
  await expect(page.locator('.social-editor')).toBeVisible();
});
test('own audio element plays, pauses, repeats and toggles favorites',async({page})=>{
  await playSong(page);
  await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
  await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate((audio:HTMLAudioElement)=>audio.currentTime)).toBeGreaterThan(0);
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByRole('button',{name:'Pausar',exact:true}).click();
  await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate((a:HTMLAudioElement)=>a.paused)).toBe(true);
  await page.getByRole('button',{name:'Repetir: desactivado'}).click();
  await expect(page.getByRole('button',{name:'Repetir: cola'})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Aleatorio',exact:true}).click();
  await expect(page.getByRole('button',{name:'Aleatorio',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Favorito actual',exact:true}).click();
  await enter(page);
  await page.getByRole('button',{name:/Favoritos/}).click();
  await expect(page.getByRole('button',{name:'Reproducir Get Lucky',exact:true})).toBeVisible();
});
test('cover hover exposes expand, automatic lyrics seek and exit remains usable',async({page})=>{
  await playSong(page);
  await page.locator('.now-playing .cover').hover();
  await expect(page.getByRole('button',{name:'Ampliar reproductor'})).toHaveCSS('opacity','1');
  await page.getByRole('button',{name:'Ampliar reproductor'}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Segunda línea',exact:true}).click();
  await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeGreaterThanOrEqual(8);
  await expect(dialog.locator('.lyrics-lines')).toHaveCSS('scrollbar-width','none');
  await page.screenshot({path:'test-results/pc-lyrics-final.png'});
  await page.getByRole('button',{name:'Salir de pantalla completa'}).click();
  await expect(dialog).toHaveCount(0);
});
test('playlist creation, membership, rename and deletion survive reload',async({page})=>{
  await playSong(page);
  await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
  await page.getByRole('button',{name:'Añadir playlist',exact:true}).click();
  await page.getByLabel('Nombre de nueva playlist').fill('Mi noche');
  await page.getByRole('button',{name:'Crear playlist'}).click();
  await page.locator('.collection-back').click();
  await page.getByRole('button',{name:'Historial',exact:true}).click();
  await page.getByRole('button',{name:'Opciones de Get Lucky',exact:true}).click();
  await page.getByRole('menuitem',{name:'Agregar a playlist',exact:true}).click();
  await page.getByRole('menuitem',{name:'Mi noche',exact:true}).click();
  await enter(page);
  await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
  await page.getByRole('button',{name:/Mi noche/}).click();
  await expect(page.getByRole('button',{name:'Reproducir Get Lucky',exact:true})).toBeVisible();
  await page.locator('.playlist-title-button').click();
  await page.getByLabel('Nombre de la playlist',{exact:true}).fill('Mi mañana');
  await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
  await page.screenshot({path:'test-results/pc-library-final.png',fullPage:true});
  await page.locator('.playlist-title-button').click();
  await page.getByRole('button',{name:'Eliminar playlist',exact:true}).click();
  await page.getByRole('button',{name:'Confirmar eliminación'}).click();
  await expect(page.getByRole('button',{name:/Mi mañana/})).toHaveCount(0);
  await page.getByRole('button',{name:'Historial',exact:true}).click();
  await expect(page.getByRole('button',{name:'Reproducir Get Lucky',exact:true})).toBeVisible();
});
test('desktop layout scrolls without visible bars',async({page})=>{
  await playSong(page);
  await expect(page.locator('.sidebar')).toHaveCSS('scrollbar-width','none');
  await page.screenshot({path:'test-results/pc-home-final.png',fullPage:true});
  await page.setViewportSize({width:1024,height:768});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('mobile-style collection filters, search and grid remain in desktop shell',async({page})=>{
 await playSong(page);await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
 await expect(page.locator('.sidebar')).toBeVisible();
 await page.getByRole('button',{name:'Añadir playlist',exact:true}).click();await page.getByLabel('Nombre de nueva playlist').fill('Noche');await page.getByRole('button',{name:'Crear playlist'}).click();
 await page.locator('.collection-back').click();
 await page.getByRole('button',{name:'Playlists',exact:true}).click();await expect(page.getByRole('button',{name:/Noche/})).toBeVisible();await expect(page.getByRole('button',{name:'Reproducir Get Lucky',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Vista de lista'}).click();await expect(page.locator('.quick-collections')).toHaveClass(/as-list/);await page.getByRole('button',{name:'Vista de cuadrícula'}).click();await expect(page.locator('.quick-collections')).not.toHaveClass(/as-list/);
 await page.getByLabel('Buscar en tu biblioteca').fill('ausente');await expect(page.locator('.quick-collection')).toHaveCount(0);
 await page.getByLabel('Buscar en tu biblioteca').fill('');await page.getByRole('button',{name:'Historial',exact:true}).click();await page.getByRole('button',{name:'Vista de lista'}).click();await page.getByLabel('Ordenar biblioteca').selectOption('name');
 await page.screenshot({path:'test-results/pc-library-mobile-style.png',fullPage:true});
});
test('own LRC offset, real word highlighting and translation use the same playback clock',async({page})=>{
 await page.route('https://api.mymemory.translated.net/**',route=>route.fulfill({json:{responseStatus:200,responseData:{translatedText:'Hola mundo'}}}));
 await playSong(page);await page.getByRole('button',{name:'Pausar',exact:true}).click();
 await page.getByRole('button',{name:'Ajustar letras'}).click();
 await page.getByLabel('Archivo de letras').setInputFiles({name:'my.lrc',mimeType:'text/plain',buffer:Buffer.from('[00:02.00]<00:02.00>Hello <00:03.00>world\n[00:10.00]Next line')});
 await expect(page.getByText('Usando tu archivo LRC guardado en este PC.')).toBeVisible();
 await page.getByLabel('Desfase de letras').fill('1');await page.getByRole('button',{name:'Ajustar letras'}).click();
 await page.getByRole('button',{name:'Hello world',exact:true}).click();
 await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeCloseTo(1,0);
 await expect(page.locator('.current-word')).toHaveText('Hello ');
 await page.getByRole('button',{name:'Ajustar letras'}).click();await page.getByLabel('Traducir debajo de cada línea').check();
 await expect(page.locator('.lyric-line.active .lyric-translation')).toHaveText('Hola mundo');
 await expect(page.locator('.now-playing .track-title h2')).toHaveCSS('user-select','none');
 await expect(page.getByLabel('Buscar canciones o artistas')).toHaveCSS('user-select','text');
 await enter(page);await playSong(page);await page.getByRole('button',{name:'Ajustar letras'}).click();
 await expect(page.getByLabel('Desfase de letras')).toHaveValue('1');await expect(page.getByText('Usando tu archivo LRC guardado en este PC.')).toBeVisible();
 await page.getByRole('button',{name:'Restablecer letras'}).click();await expect(page.getByLabel('Desfase de letras')).toHaveValue('0');await expect(page.getByRole('button',{name:'Segunda línea',exact:true})).toBeVisible();
});
test('buffering brand sits inside the play button, never on the cover',async({page})=>{
 let release:()=>void=()=>{};const held=new Promise<void>(resolve=>release=resolve);
 await page.route('**/api/music/resolve?*',async route=>{await held;await route.fulfill({status:502,json:{error:'Prueba de conexión'}});});
 await playSong(page);await expect(page.locator('.transport .play .brand-loading')).toBeVisible();await expect(page.locator('.cover .brand-loading')).toHaveCount(0);release();await expect(page.locator('[data-notice-id=player-status]')).toContainText('Prueba de conexión');
});
