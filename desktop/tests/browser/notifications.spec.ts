import {test,expect} from '@playwright/test';
import {mockMusic,enter,playSong} from './fixtures';
test.beforeEach(async({page})=>{await mockMusic(page);await enter(page);});
test('confirmed playback produces one notice; resume does not duplicate it',async({page})=>{
 await playSong(page);
 const card=page.locator('[data-notice-id=track-loaded]');
 await expect(card).toContainText('Get Lucky');await expect(card).toHaveCount(1);
 await page.getByRole('button',{name:'Pausar',exact:true}).click();
 await page.getByRole('button',{name:'Reproducir',exact:true}).click();
 await expect(card).toHaveCount(1);
 await card.getByRole('button',{name:'Cerrar aviso'}).click();await expect(card).toHaveCount(0);
 await expect(page.locator('audio[data-active=true]')).toHaveJSProperty('paused',false);
});
test('capsules stack, retain brand glyphs, update progress and respect reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(async()=>{
   // Test harness only: inject typed UI events, not simulated production integrations.
   const {globalNotices}=await import('/src/Modules/UI/globalNoticeStore.ts' as string);
   globalNotices.show({id:'test-discord',kind:'discord',title:'Discord',duration:null});
   globalNotices.show({id:'test-job',kind:'playlist',title:'Importando',duration:null,progress:{value:2,total:4,label:'Procesadas'}});
   globalNotices.show({id:'test-error',kind:'error',tone:'error',title:'Error de prueba',duration:null});
 });
 const job=page.locator('[data-notice-id=test-job]');
 await expect(job.getByRole('progressbar')).toHaveAttribute('value','50');
 await expect(page.locator('[data-notice-id=test-discord] svg')).toHaveCount(2);
 await expect(job).toHaveCSS('animation-name','none');
 const cards=await page.locator('.hb-global-notice').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {top:r.top,bottom:r.bottom};}));
 for(let i=1;i<cards.length;i++)expect(cards[i].top).toBeGreaterThan(cards[i-1].bottom);
 await page.evaluate(async()=>{const {globalNotices}=await import('/src/Modules/UI/globalNoticeStore.ts' as string);globalNotices.show({id:'test-job',kind:'playlist',title:'Importando',duration:null,progress:{value:4,total:4,label:'Procesadas'}});});
 await expect(job).toHaveCount(1);await expect(job.getByRole('progressbar')).toHaveAttribute('value','100');
 await page.screenshot({path:'test-results/global-notifications.png'});
});
test('hover pauses expiration and dismiss stays keyboard accessible',async({page})=>{
 await page.evaluate(async()=>{const {globalNotices}=await import('/src/Modules/UI/globalNoticeStore.ts' as string);globalNotices.show({id:'test-timer',kind:'notice',title:'Aviso temporal',duration:1600});});
 const card=page.locator('[data-notice-id=test-timer]');await card.hover();
 await page.waitForTimeout(1800);await expect(card).toBeVisible();
 await card.getByRole('button',{name:'Cerrar aviso'}).focus();await page.keyboard.press('Enter');
 await expect(card).toHaveCount(0);
});
