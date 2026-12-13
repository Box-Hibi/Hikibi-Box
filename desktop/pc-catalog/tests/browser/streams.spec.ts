import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hb-profile-v1', JSON.stringify({ name: 'Oyente', photo: '' })));
});

// Live network and actual codecs, deliberately separate from deterministic UI tests.
for (const [format, url] of [
  ['Ogg', 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Example.ogg'],
  ['Opus', 'https://raw.githubusercontent.com/chromium/chromium/main/media/test/data/sfx-opus.ogg'],
  ['M4A', 'https://raw.githubusercontent.com/chromium/chromium/main/media/test/data/sfx.m4a'],
]) {
  test(`real HTTPS ${format} decodes and advances`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Añadir enlace', exact: false }).click();
    await page.getByLabel('Título', { exact: true }).fill(`Live ${format}`);
    await page.getByLabel('URL del audio').fill(url);
    await page.getByRole('button', { name: 'Añadir y reproducir' }).click();
    await expect.poll(() => page.locator('audio[data-active="true"]').evaluate((a: HTMLAudioElement) => a.error ? `Media error ${a.error.code}: ${a.error.message}` : a.currentTime > 0.05 ? 'playing' : 'loading'), { timeout: 15000 }).toBe('playing');
    await expect.poll(() => page.locator('audio[data-active="true"]').evaluate((a: HTMLAudioElement) => a.error?.message ?? null)).toBeNull();
    expect(await page.locator('audio[data-active="true"]').evaluate((a: HTMLAudioElement) => a.duration)).toBeGreaterThan(0);
  });
}

test('live Audius search resolves a full stream and plays', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Entrar ahora' }).click();
  await page.getByRole('textbox', { name: 'Buscar canciones o artistas' }).fill('lofi');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.locator('.catalog-play').first()).toBeVisible({ timeout: 25000 });
  await page.locator('.catalog-play').first().click();
  await expect.poll(() => page.locator('audio[data-active="true"]').evaluate((a: HTMLAudioElement) => a.error ? `Media error ${a.error.code}: ${a.error.message}` : a.currentTime > 0.1 ? 'playing' : 'loading'), { timeout: 45000 }).toBe('playing');
  await expect(page.locator('.now-playing .track-title h2')).not.toHaveText('Un primer sonido');
  await page.screenshot({ path: 'test-results/hikibibox-live-catalog.png', fullPage: true });
});
