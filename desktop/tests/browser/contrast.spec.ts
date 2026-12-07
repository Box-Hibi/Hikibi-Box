import {test,expect,type Locator} from '@playwright/test';
import {mockMusic,enter} from './fixtures';
async function readable(locator:Locator){
 const values=await locator.evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().width>0).map(n=>{
  const css=getComputedStyle(n),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
  const rgb=(c:string)=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data];};
  const lum=(c:number[])=>c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
  let bg=[255,255,255,255];const ancestors:Element[]=[];for(let p:Element|null=n;p;p=p.parentElement)ancestors.unshift(p);
  for(const p of ancestors){const layer=rgb(getComputedStyle(p).backgroundColor),alpha=layer[3]/255;bg=bg.map((v,i)=>i<3?layer[i]*alpha+v*(1-alpha):255);}
  const a=lum(rgb(css.color)),b=lum(bg);return {text:n.textContent?.trim().slice(0,50)||n.getAttribute('aria-label'),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
 }));
 expect(values.length).toBeGreaterThan(0);for(const v of values)expect(v.ratio,`${v.text}: ${v.ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
}
for(const light of [false,true])test(`forms, theme tabs and profile text contrast (light=${light})`,async({page})=>{
 await mockMusic(page);await page.addInitScript(value=>localStorage.setItem('jv-light',String(value)),light);await enter(page);
 await page.getByRole('button',{name:'Ajustes',exact:true}).click();await readable(page.locator('.settings-body h2,.settings-description'));
 await page.getByRole('button',{name:'Temas y personalización'}).click();const dialog=page.getByRole('dialog',{name:'Temas de HiKibi Box'});
 await readable(dialog.locator('.theme-tabs button[aria-pressed=true]'));
 await dialog.getByRole('button',{name:'Crear tema',exact:true}).click();await readable(dialog.getByLabel('Nombre del tema',{exact:true}));await readable(dialog.getByLabel('Modo del tema'));
 await page.screenshot({path:`test-results/contrast-theme-${light}.png`});await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Perfil local',exact:true}).click();await page.getByRole('button',{name:'Editar mi perfil',exact:true}).click();
 await readable(page.locator('.social-edit-pop input,.social-edit-pop textarea,.social-edit-hint,.social-name strong'));
 if(light)await readable(page.locator('.social-environment strong,.profile-editor-tabs button[aria-pressed=true]'));
 await page.screenshot({path:`test-results/contrast-profile-${light}.png`});
});
