import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.addInitScript(()=>{localStorage.setItem('hb-language','es');localStorage.setItem('hb-studio-layout','false');});});
test('real backend search resolves public audio and the app plays it without an iframe',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('hb-profile-v1',JSON.stringify({name:'Prueba',photo:''})));
  await page.goto('/');
  await page.locator('.startup').waitFor({state:'hidden'});
  await page.locator('audio[data-active="true"]').evaluate((audio:HTMLAudioElement)=>{audio.muted=true;});
  await page.getByRole('textbox',{name:'Buscar canciones o artistas'}).fill('Daft Punk Get Lucky');
  await page.getByRole('button',{name:'Buscar',exact:true}).click();
  await expect(page.locator('.catalog-play').first()).toBeVisible({timeout:55000});
  await page.locator('.catalog-play').first().click();
  await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate((audio:HTMLAudioElement)=>({time:audio.currentTime,error:audio.error?.code||0})),{timeout:65000,intervals:[500,1000,2000]}).toMatchObject({error:0});
  await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate((audio:HTMLAudioElement)=>audio.currentTime),{timeout:65000,intervals:[500,1000,2000]}).toBeGreaterThan(0.2);
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('.codec-badge')).toBeVisible();
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await page.locator('audio[data-active="true"]').evaluate((audio:HTMLAudioElement)=>({duration:audio.duration,playing:!audio.paused,currentTime:audio.currentTime}))));
  console.log('lyrics lines:',await page.locator('.lyrics-card .lyric-line').count());
  await page.screenshot({path:'test-results/direct-audio-live.png',fullPage:true});
  await page.getByRole('button',{name:'Pausar',exact:true}).click();
});

test('SoundCloud public track plays its HLS stream in the app',async({page})=>{await page.addInitScript(()=>{localStorage.setItem('hb-profile-v1',JSON.stringify({name:'Prueba',photo:''}));localStorage.setItem('hb-player-preferences',JSON.stringify({provider:'soundcloud'}));});await page.goto('/');await page.locator('.startup').waitFor({state:'hidden'});await page.locator('audio').evaluateAll(nodes=>nodes.forEach(node=>(node as HTMLAudioElement).muted=true));await page.getByLabel('Buscar canciones o artistas').fill('https://soundcloud.com/eldjkb/get-lucky-original-version');await page.getByRole('button',{name:'Buscar',exact:true}).click();await expect(page.locator('.catalog-play').first()).toBeVisible({timeout:55000});await page.locator('.catalog-play').first().click();await expect.poll(()=>page.locator('audio[data-active="true"]').evaluate((a:HTMLAudioElement)=>a.currentTime),{timeout:65000}).toBeGreaterThan(.5);await expect(page.locator('iframe')).toHaveCount(0);console.log(JSON.stringify(await page.locator('audio[data-active="true"]').evaluate((a:HTMLAudioElement)=>({source:'SoundCloud',duration:a.duration,currentTime:a.currentTime}))));await page.screenshot({path:'test-results/soundcloud-live.png'});await page.getByRole('button',{name:'Pausar',exact:true}).click();});
