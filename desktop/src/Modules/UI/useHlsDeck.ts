import {useEffect,useRef} from 'react';
import type Hls from 'hls.js';
/** Keep one engine per persistent audio deck; demuxing runs in its worker. */
export function useHlsDeck(index:number,source:{url:string;streamType?:'direct'|'hls';revision?:number},decks:{current:(HTMLAudioElement|null)[]},active:{current:HTMLAudioElement|null},onError:{current:()=>void}){
 const engine=useRef<Hls|null>(null);
 useEffect(()=>()=>{engine.current?.destroy();engine.current=null;},[]);
 useEffect(()=>{
  const deck=decks.current[index];if(!deck)return;
  deck.dataset.failed='';
  if(source.streamType!=='hls'||!source.url){if(source.url&&source.revision)deck.load();return;}
  let live=true,cleanup:(()=>void)|undefined;
  void import('hls.js').then(({default:Hls})=>{
   if(!live)return;
   if(!Hls.isSupported()){if(deck===active.current)onError.current();return;}
   const instance=engine.current??new Hls({enableWorker:true,maxBufferLength:12,maxMaxBufferLength:20,backBufferLength:8,maxBufferSize:2000000});
   engine.current=instance;
   const error=(_event:unknown,data:import('hls.js').ErrorData)=>{if(data.fatal&&live){deck.dataset.failed='true';if(deck===active.current)onError.current();}};
   instance.on(Hls.Events.ERROR,error);
   cleanup=()=>{instance.off(Hls.Events.ERROR,error);instance.stopLoad();instance.detachMedia();};
   instance.loadSource(source.url);instance.attachMedia(deck);
  }).catch(()=>{if(live&&deck===active.current)onError.current();});
  return()=>{live=false;cleanup?.();};
 },[source.url,source.streamType,source.revision,index]);
}
