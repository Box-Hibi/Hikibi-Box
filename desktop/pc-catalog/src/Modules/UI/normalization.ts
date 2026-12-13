import {invoke,isTauri} from '@tauri-apps/api/core';
const levels=new Map<string,number>();
const cache=new Map<string,Promise<number|null>>();
export function trackGain(id:string):Promise<number|null>{if(!isTauri()||!id.startsWith('yt:'))return Promise.resolve(null);const old=cache.get(id);if(old)return old;if(cache.size>=100){const first=cache.keys().next().value!;levels.delete(first);cache.delete(first)}const task=invoke<number>('track_gain',{id}).then(g=>Number.isFinite(g)&&g>0&&g<=1?g:null).catch(()=>null).then(g=>{if(g!==null)levels.set(id,g);return g});cache.set(id,task);return task;}

export function initialGain(id:string,replayGainDb?:number){
 if(Number.isFinite(replayGainDb))return Math.pow(10,Math.max(-24,Math.min(0,replayGainDb!))/20)
 return levels.get(id)??0.5
}
