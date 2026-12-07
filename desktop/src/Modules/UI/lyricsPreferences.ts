import {useEffect,useMemo,useState} from 'react';
import {parseLrc} from './playback';
type Preference = {offset:number; lrc?:string};
function read(id:string):Preference {try {const data=JSON.parse(localStorage.getItem('hb-lyrics:'+id)||'{}');return {offset: typeof data.offset === 'number' && Number.isFinite(data.offset) ? Math.max(-30,Math.min(30,data.offset)):0, lrc:typeof data.lrc === 'string' && data.lrc.length<=200000 ? data.lrc:undefined};}catch{return {offset:0};}}
export function useLyricsPreferences(id:string) {
 const [state,setState]=useState<{id:string;value:Preference}>(()=>({id,value:read(id)}));
 const value=state.id===id?state.value:read(id);
 useEffect(()=>setState({id,value:read(id)}),[id]);
 const lines=useMemo(()=>value.lrc?parseLrc(value.lrc):undefined,[value.lrc]);
 function save(next:Preference){localStorage.setItem('hb-lyrics:'+id,JSON.stringify(next));setState({id,value:next});}
 return {offset:value.offset,lines,custom:!!value.lrc, setOffset:(offset:number)=>save({...value,offset:Math.max(-30,Math.min(30,offset))}), importLrc:(lrc:string)=>{if(!parseLrc(lrc).length)throw Error('El archivo no contiene marcas de tiempo LRC válidas.');save({...value,lrc});},reset:()=>save({offset:0})};
}
