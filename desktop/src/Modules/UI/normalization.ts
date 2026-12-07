import {invoke,isTauri} from '@tauri-apps/api/core';
const cache=new Map<string,Promise<number|null>>();
export function trackGain(id:string):Promise<number|null>{if(!isTauri()||!id.startsWith('yt:'))return Promise.resolve(null);const old=cache.get(id);if(old)return old;if(cache.size>=100)cache.delete(cache.keys().next().value!);const task=invoke<number>('track_gain',{id}).then(g=>Number.isFinite(g)&&g>0&&g<=1?g:null).catch(()=>null);cache.set(id,task);return task;}
