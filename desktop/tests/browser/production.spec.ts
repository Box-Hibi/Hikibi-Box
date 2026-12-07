import {test,expect} from '@playwright/test';
import {readFileSync,readdirSync} from 'node:fs';
import {mockMusic,enter} from './fixtures';
test('production has no demo entry point or bundled fictitious social data',async({page})=>{
 await mockMusic(page);await enter(page);
 await page.getByRole('button',{name:'Perfil local',exact:true}).click();
 await page.getByRole('navigation',{name:'Secciones sociales'}).getByRole('button',{name:'Amigos',exact:true}).click();
 await expect(page.getByRole('checkbox',{name:'Mostrar ejemplos de desarrollo'})).toHaveCount(0);
 await expect(page.locator('.social-person')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Buscar usuario',exact:true})).toBeDisabled();
 await expect(page.locator('.social-environment')).toContainText('sin autenticación');
 const scripts=readdirSync('dist/assets').filter(p=>p.endsWith('.js')).map(p=>readFileSync('dist/assets/'+p,'utf8')).join('\n');
 for(const fixture of ['demo-luna','demo-sol','demo-message','Mensaje de ejemplo local.'])expect(scripts).not.toContain(fixture);
});
