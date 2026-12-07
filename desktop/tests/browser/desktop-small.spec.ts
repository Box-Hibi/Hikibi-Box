import {test,expect} from '@playwright/test';import {mockMusic,enter} from './fixtures';
for(const studio of [false,true])test(`resize and restore layout across social and music screens (studio=${studio})`,async({page})=>{
 test.setTimeout(90000);
 await mockMusic(page);
 await page.addInitScript(studio=>localStorage.setItem('hb-studio-layout',String(studio)),studio);
 await enter(page);
 for(const size of [{width:960,height:640},{width:1200,height:840},{width:1920,height:1080},{width:1024,height:768},{width:960,height:640}]){
  await page.setViewportSize(size);
  await page.getByRole('button',{name:'Perfil local',exact:true}).click();
  await expect(page.locator('.social-card')).toBeVisible();
  const avatar=await page.locator('.social-avatar .hb-avatar').boundingBox();
  expect(avatar!.width).toBe(avatar!.height);
  await page.getByRole('button',{name:'Editar mi perfil'}).click();
  await page.getByRole('button',{name:'Guardar perfil',exact:true}).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button',{name:'Guardar perfil',exact:true})).toBeInViewport();
  await page.getByRole('button',{name:'Amigos',exact:true}).click();
  await expect(page.getByRole('checkbox',{name:'Mostrar ejemplos de desarrollo'})).toHaveCount(0);
  await page.getByRole('navigation',{name:'Secciones sociales'}).getByRole('button',{name:/^Mensajes/}).click();
  await expect(page.locator('.social-workspace .social-empty')).toBeVisible();
  const overflow=await page.locator('.content').evaluate(el=>el.scrollWidth>el.clientWidth+2);
  expect(overflow,`social overflow at ${size.width}x${size.height}`).toBe(false);
  await page.getByRole('button',{name:'Inicio',exact:true}).click();
  await page.getByRole('button',{name:'Tu biblioteca',exact:true}).click();
  await page.getByRole('button',{name:'Descargas',exact:true}).click();
  await page.getByRole('button',{name:'Ajustes',exact:true}).click();
  await expect(page.locator('.content.settings-active>.library')).toHaveCSS('overflow-y','auto');
  await page.getByRole('button',{name:'Inicio',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Ajustes',exact:true})).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.screenshot({path:`test-results/resize-studio-${studio}.png`});
});
test('minimum PC window keeps player fixed and dialogs readable in light mode',async({page})=>{await page.setViewportSize({width:960,height:640});await mockMusic(page);await page.addInitScript(()=>localStorage.setItem('jv-light','true'));await enter(page);const rail=await page.locator('.now-playing').boundingBox();expect(rail!.x+rail!.width).toBeLessThanOrEqual(960);expect(rail!.y+rail!.height).toBeLessThanOrEqual(640);await page.getByRole('button',{name:'Ajustes',exact:true}).click();await expect(page.getByRole('dialog',{name:'Ajustes'})).toBeVisible();await expect(page.locator('.settings-version')).toContainText('0.1.0');await page.screenshot({path:'test-results/settings-small-light.png'});await page.getByRole('button',{name:'Volver a la música'}).click();await page.getByRole('button',{name:'Descargas',exact:true}).click();await expect(page.locator('.collection-heading h1')).toHaveText('Descargas');await page.screenshot({path:'test-results/downloads-small-light.png'});});
