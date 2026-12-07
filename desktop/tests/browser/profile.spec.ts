import { test, expect } from '@playwright/test';
import { mockMusic, playSong } from './fixtures';
test.beforeEach(async ({ page }) => {
  await mockMusic(page, false);
  await page.route('https://api.audius.co/**', route => route.fulfill({ json: { data: [] } }));
  await page.route('https://upload.wikimedia.org/**', route => route.abort());
});
async function enter(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.locator('.startup').waitFor({ state: 'hidden' });
}
test('first start offers Google and optional guest access, remembered across launches', async ({page})=>{
 await enter(page);const dialog=page.getByRole('dialog');
 await expect(dialog.getByRole('button',{name:'Continuar con Google'})).toBeDisabled();
 await dialog.getByRole('button',{name:'Continuar sin cuenta'}).click();
 await expect(dialog).toHaveCount(0);await playSong(page);
 await enter(page);await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('photo and edits persist; reset preserves favorites and photo, then reopens welcome', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('hb-profile-v1')) localStorage.setItem('hb-profile-v1', JSON.stringify({ name: 'Anthony', photo: '' })); });
  await enter(page);
  await playSong(page);
  await page.getByRole('button', { name: 'Favorito actual', exact: true }).click();
  await page.getByRole('button', { name: 'Ajustes', exact: false }).click();
  await page.getByRole('button', { name: 'Gestionar nombre y foto' }).click();
  await page.getByRole('button', { name: 'Cambiar foto de perfil' }).click();
  const editor = page.getByRole('region', { name: 'Editor de perfil' });
  const png = await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 20; canvas.getContext('2d')!.fillRect(0, 0, 20, 20); return canvas.toDataURL().split(',')[1]; });
  await editor.getByLabel('Foto de perfil').setInputFiles({ name: 'perfil.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('.social-avatar img')).toBeVisible();
  await page.getByRole('button', { name: 'Editar nombre y descripción' }).click();
  await editor.getByLabel('Nombre visible', { exact: true }).fill('Hikibi');
  await page.getByRole('button', { name: 'Guardar perfil', exact: true }).click();
  await expect(page.locator('.social-editor-footer')).toContainText('Perfil guardado');
  await enter(page);
  await expect(page.locator('.profile-caption strong')).toHaveText('Hikibi');
  await expect(page.locator('.profile-widget .profile-avatar')).toHaveAttribute('src', /^data:image/);
  await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await page.getByRole('button', { name: 'Gestionar nombre y foto' }).click();
  await page.getByRole('button', { name: 'Restablecer bienvenida', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar restablecimiento' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Bienvenido a HikibiBox' })).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hb-profile-v1')!).photo)).toMatch(/^data:image/);
  await page.reload();
  await page.locator('.startup').waitFor({ state: 'hidden' });
  await expect(page.getByRole('dialog')).toBeVisible();
  await dialog.locator('summary').click();
  await dialog.getByLabel('Nombre visible', { exact: true }).fill('Nuevo nombre');
  await dialog.getByRole('button', { name: 'Guardar perfil y entrar' }).click();
  await playSong(page);
  await expect(page.getByRole('button', { name: 'Favorito actual', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
test('storage failure keeps welcome open and allows retry', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) { if (key === 'hb-profile-v1' && !(window as any).allowProfileSave) throw new DOMException('Full', 'QuotaExceededError'); original.call(this, key, value); };
  });
  await enter(page);
  await page.getByRole('dialog').locator('summary').click();
  await page.getByLabel('Nombre visible', { exact: true }).fill('Anthony');
  await page.getByRole('button', { name: 'Guardar perfil y entrar' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('No se pudo guardar');
  await page.evaluate(() => { (window as any).allowProfileSave = true; });
  await page.getByRole('button', { name: 'Guardar perfil y entrar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('invalid profile photo is rejected and guest layout fits a small window',async({page})=>{
 await enter(page);await page.getByRole('button',{name:'Continuar sin cuenta'}).click();
 await page.getByRole('button',{name:'Perfil local',exact:true}).click();
 await page.getByRole('button',{name:'Editar mi perfil'}).click();
 await page.getByRole('button',{name:'Cambiar foto de perfil'}).click();
 const editor=page.getByRole('region',{name:'Editor de perfil'});
 await editor.getByLabel('Foto de perfil').setInputFiles({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
 await expect(page.locator('.social-editor-footer [role="status"]')).not.toBeEmpty();
 await page.setViewportSize({width:1024,height:768});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/pc-compact.png',fullPage:true});
});
