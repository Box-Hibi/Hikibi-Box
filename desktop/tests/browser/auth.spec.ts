import {test,expect} from '@playwright/test';
import {mockMusic,enter,playSong,wav} from './fixtures';

test('unconfigured web preview preserves local audio and never pretends an authenticated session',async({page})=>{
  await mockMusic(page);
  await page.route('https://audio.example.com/**',r=>r.fulfill({contentType:'audio/wav',body:wav(180)}));
  const authRequests:string[]=[];
  page.on('request',request=>{if(request.url().includes('.supabase.co'))authRequests.push(request.url());});
  await enter(page);await playSong(page);
  await expect.poll(()=>page.evaluate(()=>[...document.querySelectorAll('audio')].some(a=>!a.paused&&a.currentTime>1)),{timeout:15000}).toBe(true);
  const before=await page.evaluate(()=>{
    const audio=[...document.querySelectorAll('audio')].find(a=>!a.paused);
    return {src:audio?.src,time:audio?.currentTime??0};
  });
  await page.getByRole('button',{name:'Perfil local',exact:true}).click();
  await page.getByRole('button',{name:'Configuración de cuenta',exact:true}).click();
  const account=page.getByRole('region',{name:'Inicio de sesión'});
  await expect(account.getByRole('button',{name:'Continuar con Google'})).toBeDisabled();
  await expect(account.getByRole('button',{name:'Cerrar sesión'})).toHaveCount(0);
  await expect(account).toContainText('sin iniciar sesión');
  await expect.poll(()=>page.evaluate(src=>[...document.querySelectorAll('audio')].find(a=>a.src===src&&!a.paused)?.currentTime??0,before.src)).toBeGreaterThan(before.time);
  expect(authRequests).toEqual([]);
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('auth')||k.includes('code-verifier')))).toEqual([]);
});
