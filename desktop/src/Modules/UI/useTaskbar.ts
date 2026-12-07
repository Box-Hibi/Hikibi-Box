import {useEffect,useRef} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import {listen} from '@tauri-apps/api/event';
export function useTaskbar(track:{title:string;artist:string;cover?:string}|undefined,playing:boolean,toggle:()=>void,advance:(direction:-1|1)=>void,visible=true){
 const controls=useRef({toggle,advance});controls.current={toggle,advance};
 useEffect(()=>{if(!isTauri())return;let disposed=false;let stop:(()=>void)|undefined;void listen<string>('hb-taskbar-action',({payload})=>{if(payload==='toggle')controls.current.toggle();else if(payload==='previous')controls.current.advance(-1);else if(payload==='next')controls.current.advance(1);}).then(unlisten=>{if(disposed)unlisten();else stop=unlisten;});return()=>{disposed=true;stop?.();};},[]);
 useEffect(()=>{if(isTauri())void invoke('update_taskbar',{playback:{title:track?.title||'',artist:track?.artist||'',coverUrl:visible?track?.cover||null:null,playing,available:!!track}}).catch(console.warn);},[track?.title,track?.artist,track?.cover,playing,!!track,visible]);
}
