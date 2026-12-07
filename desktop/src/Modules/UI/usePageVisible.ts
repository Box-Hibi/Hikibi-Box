import {useEffect,useState} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import {listen} from '@tauri-apps/api/event';
export function usePageVisible(){
 const [visible,setVisible]=useState(()=>!document.hidden);
 useEffect(()=>{let nativeActive=true,disposed=false,stop:(()=>void)|undefined;const update=()=>setVisible(!document.hidden&&nativeActive);document.addEventListener('visibilitychange',update);if(isTauri()){void invoke<boolean>('downloads_active').then(active=>{if(!disposed){nativeActive=active;update();}}).catch(()=>{});void listen<boolean>('download-background',e=>{nativeActive=!e.payload;update();}).then(unlisten=>{if(disposed)unlisten();else stop=unlisten;}).catch(()=>{});}return()=>{disposed=true;stop?.();document.removeEventListener('visibilitychange',update);};},[]);
 return visible;
}
