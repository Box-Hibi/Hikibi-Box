import {useEffect,useState} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import {parseLrc} from './playback';
import type {LyricLine} from './playback';

type RawLyrics={syncedLyrics?:string|null;plainLyrics?:string|null;instrumental?:boolean};
export type LyricsResult={status:'idle'|'loading'|'ready'|'missing'|'instrumental'|'error';lines:LyricLine[];plain:string};
const empty:LyricsResult={status:'idle',lines:[],plain:''};
const loading:LyricsResult={...empty,status:'loading'};
const cache=new Map<string,{until:number;data:LyricsResult}>();
const pending=new Map<string,Promise<LyricsResult>>();
function seconds(n:number){return Number.isFinite(n)&&n>0?Math.round(n):0}
function request(title:string,artist:string,duration:number,force=false){
 const key=JSON.stringify([title,artist,seconds(duration)]);
 const cached=cache.get(key);
 if(!force&&cached&&cached.until>Date.now())return Promise.resolve(cached.data);
 const active=pending.get(key);if(active)return active;
 async function load(){
  let raw:RawLyrics|null;
  if(isTauri())raw=await invoke<RawLyrics|null>('get_track_lyrics',{title,artist,duration:seconds(duration)});
  else{
   const params=new URLSearchParams({track_name:title,artist_name:artist});
   if(seconds(duration))params.set('duration',String(seconds(duration)));
   const r=await fetch('https://lrclib.net/api/get?'+params,{credentials:'omit',signal:AbortSignal.timeout(12000)});
   if(!r.ok&&r.status!==404)throw Error('LRCLIB unavailable');
   raw=r.status===404?null:await r.json();
  }
  const lines=typeof raw?.syncedLyrics==='string'?parseLrc(raw.syncedLyrics):[];
  const plain=typeof raw?.plainLyrics==='string'?raw.plainLyrics:'';
  const data:LyricsResult={lines,plain,status:raw?.instrumental?'instrumental':lines.length||plain?'ready':'missing'};
  if(cache.size>=48)cache.delete(cache.keys().next().value!);
  cache.set(key,{until:Date.now()+(data.status==='missing'?90000:3600000),data});
  return data
 }
 const task=load().finally(()=>pending.delete(key));pending.set(key,task);return task
}
export function prepareLyrics(title:string,artist:string,duration:number){
 if(!title||!artist||duration<=0||pending.size>=2||document.hidden)return;
 void request(title,artist,duration).catch(()=>{});
}
export function useAutomaticLyrics(title:string,artist:string,duration:number,enabled=true){
 const n=seconds(duration);
 const key=enabled&&title&&artist?JSON.stringify([title,artist,n]):'';
 const [result,setResult]=useState({key:'',data:empty});
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  if(!key)return;
  let live=true;
  const start=()=>{void request(title,artist,n).then(data=>{if(live)setResult({key,data})},()=>{if(live)setResult({key,data:{...empty,status:'error'}})})};
  const timer=n?undefined:window.setTimeout(start,220);
  if(n)start();
  return()=>{live=false;clearTimeout(timer)}
 },[key,retry]);
 const data=!key?empty:result.key===key?result.data:loading;
 return {...data,retry:()=>{cache.delete(key);setResult({key,data:loading});setRetry(v=>v+1)}}
}
