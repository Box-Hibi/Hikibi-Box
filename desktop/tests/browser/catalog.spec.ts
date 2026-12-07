import {test,expect} from '@playwright/test';
import {mockMusic,enter,search,playSong,song} from './fixtures';
test.beforeEach(async({page})=>{await mockMusic(page);await enter(page);});
test('top search accepts titles and links and uses backend resolver',async({page})=>{
  await search(page,'https://music.youtube.com/watch?v=5NV6Rdv1a3I');
  await page.getByRole('button',{name:'Reproducir Get Lucky de Daft Punk'}).click();
  await expect(page.locator('.now-playing .track-title h2')).toHaveText('Get Lucky');
  await expect(page.locator('audio[data-active="true"]')).toHaveAttribute('src','https://audio.example.com/song.m4a');
  await expect(page.locator('.codec-badge')).toContainText('AAC');
});
test('unavailable audio displays error and leaves search usable',async({page})=>{
  await page.route('**/api/music/resolve?*',r=>r.fulfill({status:502,json:{error:'Esta canción no está disponible públicamente.'}}));
  await playSong(page);
  await expect(page.locator('[data-notice-id=player-status]')).toContainText('no está disponible');
  await expect(page.getByRole('textbox',{name:'Buscar canciones o artistas'})).toBeEnabled();
});
test('expired audio is resolved once more without an infinite retry loop',async({page})=>{
  let calls=0;
  await page.route('**/api/music/resolve?*',r=>r.fulfill({json:{...song,url:`https://audio.example.com/${++calls===1?'expired':'fresh'}.m4a`}}));
  await page.route('https://audio.example.com/expired.m4a',r=>r.fulfill({status:403}));
  await playSong(page);
  await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
  expect(calls).toBe(2);
});
test('lyrics not found, plain lyrics and provider errors are distinct',async({page})=>{
  await page.route('https://lrclib.net/**',r=>r.fulfill({status:404,json:{}}));
  await playSong(page);
  await expect(page.getByText('Todavía no hay letra disponible para esta canción.')).toBeVisible();
  await enter(page);
  await page.route('https://lrclib.net/**',r=>r.fulfill({json:{plainLyrics:'Texto sin sincronizar',syncedLyrics:null}}));
  await playSong(page);
  await expect(page.getByText('Texto sin sincronizar')).toBeVisible();
  await enter(page);
  await page.route('https://lrclib.net/**',r=>r.fulfill({status:503}));
  await playSong(page);
  await expect(page.getByRole('button',{name:'Reintentar letras'})).toBeVisible();
});
test('settings keep typography, theme and profile options',async({page})=>{
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await page.getByLabel('Tipografía de la interfaz').selectOption('space');
  await page.getByLabel('Tipografía de las letras').selectOption('gothic');
  await page.getByRole('button',{name:'Claro',exact:true}).click();
  await enter(page);
  await expect(page.locator('.vax')).toHaveClass(/light/);
  await expect(page.locator('.vax')).toHaveAttribute('style',/Space Grotesk/);
  await expect(page.locator('.vax')).toHaveAttribute('style',/UnifrakturCook/);
});
