import {socialBackend} from './social-live-fixture';
import {test,expect} from '@playwright/test';
import {mockMusic,enter} from './fixtures';

async function menu(page:import('@playwright/test').Page,name:string){
 await page.getByRole('button',{name:'Perfil local',exact:true}).click();
 if(name==='Ver perfil')return;await page.getByRole('button',{name:name==='Editar perfil'?'Editar mi perfil':name,exact:true}).click();
}
test.beforeEach(async({page})=>{await mockMusic(page);});

test('removed remote friend profile never falls back to local identity',async({page})=>{
 const backend=await socialBackend(page);backend.incoming();await enter(page);await menu(page,'Solicitudes');
 await page.getByRole('button',{name:'Aceptar solicitud'}).click();await page.getByRole('button',{name:'Amigos',exact:true}).click();
 await page.locator('.social-person-identity').click();await expect(page.locator('.social-name')).toContainText('Amigo de prueba');
 await page.getByRole('button',{name:'Eliminar amigo'}).click();await expect(page.getByText('Este perfil no está disponible.')).toBeVisible();await expect(page.locator('.social-name')).toHaveCount(0);
});

test('saved large banners and existing preferences survive editing through Settings',async({page})=>{
 test.setTimeout(45000);
 await enter(page);
 const original=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const context=canvas.getContext('2d')!,pixels=context.createImageData(512,512);
  let seed=123456;
  for(let i=0;i<pixels.data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels.data[i]=i%4===3?255:seed>>>24;}
  context.putImageData(pixels,0,0);
  const banner=canvas.toDataURL('image/png');
  localStorage.setItem('hb-profile-v1',JSON.stringify({name:'Anterior',photo:'',banner,username:'anterior',description:'Conservar',background:'ambar',decoration:'halo',status:'dnd',shareMusic:true,discord:'https://discord.gg/example'}));
  return banner;
 });
 expect(original.length).toBeGreaterThan(700000);
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();
 await page.getByRole('button',{name:'Gestionar nombre y foto'}).click();
 await expect(page.locator('.social-editor')).toBeVisible();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect(page.locator('.hb-banner-image')).toHaveAttribute('src',original);
 await page.getByRole('button',{name:'Editar nombre y descripción'}).click();
 await page.getByRole('region',{name:'Editor de perfil'}).getByLabel('Nombre visible',{exact:true}).fill('Actualizado');
 await page.getByRole('button',{name:'Guardar perfil',exact:true}).click();
 await expect(page.locator('.social-editor-footer')).toContainText('Perfil guardado');
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('hb-profile-v1')!));
 expect(saved).toMatchObject({name:'Actualizado',banner:original,username:'anterior',description:'Conservar',background:'ambar',decoration:'halo',status:'dnd',shareMusic:true,discord:'https://discord.gg/example'});
 await menu(page,'Ver perfil');await expect(page.locator('.hb-banner-image')).toHaveAttribute('src',original);
 await menu(page,'Editar perfil');await page.getByRole('button',{name:'Cambiar banner'}).click();
 await page.getByLabel('Imagen de banner').setInputFiles({name:'large.png',mimeType:'image/png',buffer:Buffer.from(original.split(',')[1],'base64')});
 await page.getByRole('button',{name:'Guardar perfil',exact:true}).click();
 await expect(page.locator('.social-editor-footer')).toContainText('Perfil guardado');
 const uploaded=await page.evaluate(()=>JSON.parse(localStorage.getItem('hb-profile-v1')!).banner as string);
 expect(uploaded).toMatch(/^data:image\/webp/);expect(uploaded.length).toBeLessThanOrEqual(700000);
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});await menu(page,'Ver perfil');
 await expect(page.locator('.hb-banner-image')).toHaveAttribute('src',uploaded);
});

test('failed profile writes keep the saved identity and unrelated preferences intact',async({page})=>{
 await enter(page);
 const before=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])));
 await menu(page,'Editar perfil');await page.getByRole('button',{name:'Editar nombre y descripción'}).click();
 await page.getByRole('region',{name:'Editor de perfil'}).getByLabel('Nombre visible',{exact:true}).fill('No guardar');
 await page.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='hb-profile-v1')throw new DOMException('Full','QuotaExceededError');set.call(this,key,value);};});
 await page.getByRole('button',{name:'Guardar perfil',exact:true}).click();
 await expect(page.locator('.social-editor-footer')).toContainText('No se pudo guardar');
 await expect(page.locator('.profile-caption strong')).toHaveText('Anthony');
 const after=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])));
 for(const key of ['hb-profile-v1','hb-player-preferences','hb-language','jv-favorites','hb-playlists-v1'])expect(after[key]).toBe(before[key]);
});

test('social examples never appear and community notice state persists',async({page})=>{
 await enter(page);await menu(page,'Amigos');await expect(page.getByRole('checkbox',{name:'Mostrar ejemplos de desarrollo'})).toHaveCount(0);
 await page.getByRole('button',{name:'Notificaciones',exact:true}).click();const panel=page.getByRole('region',{name:'Notificaciones',exact:true});
 await expect(panel).not.toContainText('Solicitud de ejemplo');await expect(panel).not.toContainText('Mensaje de ejemplo');
 await panel.getByRole('button',{name:'Marcar como leída Comunidad de Discord'}).click();
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});await page.getByRole('button',{name:'Notificaciones',exact:true}).click();
 await expect(panel.locator('.notice-card').filter({hasText:'Comunidad de Discord'})).toHaveAttribute('data-unread','false');
});
