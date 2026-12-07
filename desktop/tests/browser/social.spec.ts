import {test,expect} from '@playwright/test';
import {mockMusic,enter,playSong,wav} from './fixtures';
import {socialBackend} from './social-live-fixture';
async function menu(page:import('@playwright/test').Page,name:string){await page.getByRole('button',{name:'Perfil local',exact:true}).click();if(name==='Ver perfil')return;await page.getByRole('button',{name,exact:true}).click();}
test.beforeEach(async({page})=>{await mockMusic(page);await page.addInitScript(()=>localStorage.setItem('hb-studio-layout','true'));});

test('avatars remain square and unauthenticated friendship screens contain no demo data',async({page})=>{
 await enter(page);await menu(page,'Ver perfil');const avatar=await page.locator('.social-avatar .hb-avatar').boundingBox();expect(avatar!.width).toBe(avatar!.height);
 await page.getByRole('button',{name:'Amigos',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Mostrar ejemplos de desarrollo'})).toHaveCount(0);await expect(page.locator('.social-person')).toHaveCount(0);await expect(page.getByRole('button',{name:'Buscar usuario'})).toBeDisabled();
 await page.getByRole('button',{name:'Solicitudes',exact:true}).click();await expect(page.locator('.social-person')).toHaveCount(0);
});

test('legacy local profile and edits persist without authentication',async({page})=>{
 await enter(page);await menu(page,'Configuración de cuenta');await expect(page.getByRole('button',{name:'Continuar con Google'})).toBeDisabled();
 await menu(page,'Editar mi perfil');const editor=page.getByRole('region',{name:'Editor de perfil'});await editor.getByLabel('Nombre visible',{exact:true}).fill('Perfil conservado');await editor.getByLabel('Descripción',{exact:true}).fill('Mi descripción');await page.getByRole('button',{name:'Guardar perfil',exact:true}).click();await expect(page.locator('.social-editor-footer')).toContainText('solo en esta computadora');
 await page.reload();await page.locator('.startup').waitFor({state:'hidden'});await menu(page,'Ver perfil');await expect(page.locator('.social-name')).toContainText('Perfil conservado');await expect(page.locator('.social-description')).toContainText('Mi descripción');
});

test('social navigation and unavailable messaging preserve guest audio',async({page})=>{
 await page.route('https://audio.example.com/**',r=>r.fulfill({contentType:'audio/wav',body:wav(180)}));await enter(page);await playSong(page);
 await expect.poll(()=>page.evaluate(()=>[...document.querySelectorAll('audio')].some(a=>!a.paused&&a.currentTime>1)),{timeout:15000}).toBe(true);
 await menu(page,'Mensajes');await expect(page.locator('.social-workspace')).toContainText('todavía no está conectada');await expect(page.getByRole('log')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>[...document.querySelectorAll('audio')].some(a=>!a.paused&&a.currentTime>1))).toBe(true);
});

test('real adapter UI sends, receives, rejects, accepts and removes using mocked RPC transport',async({page})=>{
 const backend=await socialBackend(page);await enter(page);await menu(page,'Amigos');await page.getByRole('button',{name:'Actualizar amistades'}).click();
 await page.getByLabel('Nombre de usuario exacto').fill('test_friend');await page.getByRole('button',{name:'Buscar usuario',exact:true}).click();
 const result=page.getByRole('region',{name:'Resultado de búsqueda de usuario'});await result.getByRole('button',{name:'Enviar solicitud'}).click();await expect(page.locator('p.social-status')).toContainText('confirmado por Supabase');
 await page.getByRole('button',{name:'Solicitudes',exact:true}).click();await page.getByRole('button',{name:'Cancelar solicitud',exact:true}).click();await expect(page.getByRole('button',{name:'Cancelar solicitud',exact:true})).toHaveCount(0);
 backend.incoming();await page.getByRole('button',{name:'Actualizar amistades'}).click();await page.getByRole('button',{name:'Rechazar solicitud'}).click();await expect(page.getByRole('button',{name:'Rechazar solicitud'})).toHaveCount(0);
 backend.incoming();await page.getByRole('button',{name:'Actualizar amistades'}).click();await page.getByRole('button',{name:'Aceptar solicitud'}).click();
 await page.getByRole('button',{name:'Amigos',exact:true}).click();await expect(page.locator('.social-person')).toContainText('Amigo de prueba');await page.getByRole('button',{name:'Eliminar amigo'}).click();await expect(page.locator('.social-person').filter({has:page.getByRole('button',{name:'Eliminar amigo'})})).toHaveCount(0);
 expect(backend.mutations.map(m=>m.name)).toEqual(['send_friend_request','cancel_friend_request','respond_friend_request','respond_friend_request','remove_friend']);expect(backend.mutations[2].body).toEqual({p_request_id:'request-2',p_accept:false});expect(backend.mutations[3].body).toEqual({p_request_id:'request-2',p_accept:true});
});
