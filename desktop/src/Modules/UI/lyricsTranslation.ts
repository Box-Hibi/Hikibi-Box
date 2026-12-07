import {useEffect,useState} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import type {LyricLine} from './playback';
export const languages:Record<string,string>={en:'Inglés',es:'Español',ja:'Japonés',ko:'Coreano',pt:'Portugués',fr:'Francés',de:'Alemán',it:'Italiano',zh:'Chino'};
const cache=new Map<string,string>();
const pending=new Map<string,Promise<string>>();
async function translate(text:string,from:string,to:string):Promise<string>{
 const key=JSON.stringify([from,to,text]);if(cache.has(key))return cache.get(key)!;if(pending.has(key))return pending.get(key)!;
 const task=(async()=>{let result:string;
 if(isTauri())result=await invoke<string>('translate_line',{text,from,to});
 else {const params=new URLSearchParams({q:text,langpair:from+'|'+to});const response=await fetch('https://api.mymemory.translated.net/get?'+params,{credentials:'omit',signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Traducción no disponible');const data=await response.json();if(Number(data.responseStatus)!==200 || !data.responseData?.translatedText)throw Error('Traducción no disponible o límite diario alcanzado');result=data.responseData.translatedText;}
 if(cache.size>=500)cache.delete(cache.keys().next().value!);cache.set(key,result);return result;
 })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
}
export function useLyricsTranslation(lines:LyricLine[],enabled:boolean,from:string,to:string){
 const [state,setState]=useState<{key:string;texts:Record<string,string>;error:string}>({key:'',texts:{},error:''});
 const key=JSON.stringify([from,to,lines.map(l=>l.text)]);
 useEffect(()=>{let current=true;setState({key,texts:{},error:''});if(!enabled || from===to)return;
 void(async()=>{for(const text of [...new Set(lines.map(l=>l.text))]){if(!current)return;if(text==='♪')continue;if(new TextEncoder().encode(text).length>500)continue;try{const translated=await translate(text,from,to);if(current)setState(s=>({...s,texts:{...s.texts,[text]:translated}}));}catch{if(current)setState(s=>({...s,error:'Traducción no disponible o límite diario alcanzado.'}));break;}}})();return()=>{current=false;};
 },[key,enabled,from,to]);
 return state.key===key && enabled?state:{texts:{},error:''};
}
