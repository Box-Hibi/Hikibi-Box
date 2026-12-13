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
test('first start requires a nonblank name and persists it across launches', async ({ page }) => {
  await enter(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Nombre', { exact: true }).fill('   ');
  await expect(dialog.getByRole('button', { name: 'Comenzar' })).toBeDisabled();
  await dialog.getByLabel('Nombre', { exact: true }).fill('  Anthony  ');
  await page.screenshot({ path: 'test-results/pc-welcome.png' });
  await dialog.getByRole('button', { name: 'Comenzar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.profile-caption strong')).toHaveText('Anthony');
  await enter(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.profile-caption strong')).toHaveText('Anthony');
  await expect.poll(() => page.locator('.catalog-hero .companion-art').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/pc-profile.png', fullPage: true });
});
test('photo and edits persist; reset preserves favorites and photo, then reopens welcome', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('hb-profile-v1')) localStorage.setItem('hb-profile-v1', JSON.stringify({ name: 'Anthony', photo: '' })); });
  await enter(page);
  await playSong(page);
  await page.getByRole('button', { name: 'Favorito actual', exact: true }).click();
  await page.getByRole('button', { name: 'Ajustes', exact: false }).click();
  await page.getByRole('button', { name: 'Gestionar nombre y foto' }).click();
  let dialog = page.getByRole('dialog');
  const png = await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 20; canvas.getContext('2d')!.fillRect(0, 0, 20, 20); return canvas.toDataURL().split(',')[1]; });
  await dialog.getByLabel('Foto de perfil (opcional)').setInputFiles({ name: 'perfil.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(dialog.getByAltText('Vista previa del perfil')).toBeVisible();
  await dialog.getByLabel('Nombre', { exact: true }).fill('Hikibi');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await enter(page);
  await expect(page.locator('.profile-caption strong')).toHaveText('Hikibi');
  await expect(page.locator('.profile-widget .profile-avatar')).toHaveAttribute('src', /^data:image/);
  await page.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await page.getByRole('button', { name: 'Gestionar nombre y foto' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Restablecer bienvenida', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirmar restablecimiento' }).click();
  await expect(dialog.getByRole('heading', { name: 'Bienvenido a HiKibi Box' })).toBeVisible();
  await expect(dialog.getByAltText('Vista previa del perfil')).toBeVisible();
  await page.reload();
  await page.locator('.startup').waitFor({ state: 'hidden' });
  await expect(page.getByRole('dialog')).toBeVisible();
  await dialog.getByLabel('Nombre', { exact: true }).fill('Nuevo nombre');
  await dialog.getByRole('button', { name: 'Comenzar' }).click();
  await playSong(page);
  await expect(page.getByRole('button', { name: 'Favorito actual', exact: true })).toHaveAttribute('aria-pressed', 'true');
});
test('storage failure keeps welcome open and allows retry', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) { if (key === 'hb-profile-v1' && !(window as any).allowProfileSave) throw new DOMException('Full', 'QuotaExceededError'); original.call(this, key, value); };
  });
  await enter(page);
  await page.getByLabel('Nombre', { exact: true }).fill('Anthony');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('No se pudo guardar');
  await page.evaluate(() => { (window as any).allowProfileSave = true; });
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('invalid photo is rejected and missing companion uses local fallback', async ({ page }) => {
  await page.route('**/branding/companion-*.png', route => route.fulfill({ status: 404 }));
  await enter(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Foto de perfil (opcional)').setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.locator('.companion-art')).toHaveAttribute('src', '/branding/logo-espiral-blanco-transparente.png');
  await dialog.getByLabel('Nombre', { exact: true }).fill('Oyente');
  await dialog.getByRole('button', { name: 'Comenzar' }).click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/pc-compact.png', fullPage: true });
});
