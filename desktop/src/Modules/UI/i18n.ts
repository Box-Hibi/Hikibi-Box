import {useSyncExternalStore} from 'react';
const loaders=import.meta.glob<Record<string,string>>('./locales/*.json',{import:'default'});
const dictionaries:Record<string,Record<string,string>>={};const pending=new Set<string>();let revision=0;
export const languages:Record<string,string>={es:'Español',en:'English',pt:'Português',fr:'Français',de:'Deutsch',it:'Italiano',ja:'日本語',ko:'한국어','zh-CN':'简体中文',ru:'Русский'};
const listeners=new Set<()=>void>();
let choice='auto';try{choice=localStorage.getItem('hb-language')||'auto';}catch{}
export function language(){const code=choice==='auto'?(navigator.language||'es'):choice;return code.toLowerCase().startsWith('zh')?'zh-CN':languages[code.split('-')[0]]?code.split('-')[0]:'es';}
export function languageChoice(){return choice;}
function load(){const code=language();if(code==='es'||dictionaries[code]||pending.has(code))return;const loader=loaders['./locales/'+code+'.json'];if(!loader)return;pending.add(code);void loader().then(data=>{dictionaries[code]=data;revision++;listeners.forEach(fn=>fn());}).catch(()=>{}).finally(()=>pending.delete(code));}
export function setLanguage(value:string){choice=value==='auto'||languages[value]?value:'es';try{localStorage.setItem('hb-language',choice);}catch{}document.documentElement.lang=language();load();listeners.forEach(fn=>fn());}
export function useLanguage(){useSyncExternalStore(fn=>{listeners.add(fn);return()=>{listeners.delete(fn);};},()=>choice+'|'+language()+'|'+revision);return {choice,language:language(),setLanguage};}
export function t(key:string,values:Record<string,string|number>={}){let text=dictionaries[language()]?.[key]||key;for(const [name,value] of Object.entries(values))text=text.replaceAll('{'+name+'}',String(value));return text;}
document.documentElement.lang=language();
load();window.addEventListener('languagechange',()=>{if(choice==='auto'){document.documentElement.lang=language();load();listeners.forEach(fn=>fn());}});
