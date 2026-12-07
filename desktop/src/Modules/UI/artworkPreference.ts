import {useSyncExternalStore} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
const event='hb-artwork-preference';
export function artworkEnabled(){try{return localStorage.getItem('hb-itunes-artwork')==='true';}catch{return false;}}
function subscribe(notify:()=>void){window.addEventListener(event,notify);window.addEventListener('storage',notify);return()=>{window.removeEventListener(event,notify);window.removeEventListener('storage',notify);};}
export function useArtworkEnabled(){return useSyncExternalStore(subscribe,artworkEnabled,()=>false);}
export async function setArtworkEnabled(enabled:boolean){
 if(isTauri())await invoke('set_artwork_enabled',{enabled});
 localStorage.setItem('hb-itunes-artwork',String(enabled));window.dispatchEvent(new Event(event));
}
export function isEmbeddedArtwork(url?:string){return !!url&&/^(data:image\/|blob:|asset:|https?:\/\/asset\.localhost\/)/.test(url);}
export function isItunesArtwork(url?:string){try{return !!url&&new URL(url).hostname.endsWith('.mzstatic.com');}catch{return false;}}
