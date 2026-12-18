import {invoke} from '@tauri-apps/api/core';

type State={pos:number|null;duration:number|null;idle:boolean;end:boolean;waiting:boolean;pts:number|null};
const queues:Promise<unknown>[]=[];
export function nativeDeck(el:HTMLAudioElement,index:number,url:string){
 let alive=true,paused=true,ready=0,time=0,duration=NaN,playing=false,ended=false,failed=false;
 let volume=el.volume,muted=el.muted,poll=0,generation=0,last=performance.now(),retries=0;
 const emit=(name:string)=>{if(alive)el.dispatchEvent(new Event(name))};
 const fail=()=>{if(alive&&!failed){failed=true;paused=true;emit('error')}};
 function send<T=void>(op:string,value?:string){
   const task=(queues[index]||Promise.resolve()).then(()=>invoke<T>('deck',{index,op,value}));
   queues[index]=task.catch(fail);
   return task;
 }
 const attribute=Element.prototype.getAttribute.bind(el);
 const props:PropertyDescriptorMap={
  src:{get:()=>url},currentSrc:{get:()=>url},
  getAttribute:{value:(k:string)=>k==='src'?url:attribute(k)},
  duration:{get:()=>duration},readyState:{get:()=>ready},ended:{get:()=>ended},
  error:{get:()=>failed?{code:2}:null},paused:{get:()=>paused},
  currentTime:{get:()=>!paused&&playing?Math.min(Number.isFinite(duration)?duration:Infinity,time+Math.min(.15,(performance.now()-last)/1000)):time,set:(t:number)=>{time=t;ended=false;last=performance.now();void send('seek',String(t)).then(()=>emit('seeked')).catch(()=>{})}},
  volume:{get:()=>volume,set:(v:number)=>{volume=v;if(url)void send('volume',String(v*100))}},
  muted:{get:()=>muted,set:(v:boolean)=>{muted=v;if(url)void send('mute',v?'yes':'no')}},
  play:{value:async()=>{
   if(!url||!paused)return;
   paused=false;ended=false;last=performance.now();
   if(ready)await send('play');
   emit('play');schedule();
  }},
  pause:{value:()=>{if(!paused){paused=true;playing=false;void send('pause');emit('pause')}}},
  load:{value:()=>void load()}
 };
 for(const d of Object.values(props))d.configurable=true;
 Object.defineProperties(el,props);
 function schedule(){clearTimeout(poll);if(alive&&!failed)poll=window.setTimeout(tick,ready?65:40)}
 async function tick(){
  const n=generation;
  const s=await send<State>('state').catch(()=>null);
  if(!s||!alive||failed||n!==generation)return;
  const now=performance.now();
  if(s.idle&&now-last>1800){fail();return}
  if(s.pos!==null&&s.duration&&s.duration>0&&!ready){
   duration=s.duration;ready=4;last=now;
   if(resume>0){void send('seek',String(resume));resume=0}
   if(!paused)void send('play');
   emit('loadedmetadata');emit('canplay');schedule();return;
  }
  if(!paused&&ready){
   if(s.end){
    if(time+2<duration&&(s.pos??0)+2<duration){fail();return}
    ended=paused=true;playing=false;time=duration;emit('timeupdate');emit('ended');return;
   }
   if(s.waiting&&playing){playing=false;emit('waiting')}
   if(s.pos!==null&&s.pos!==time){
    time=s.pos;last=now;
    if(!playing&&!s.waiting){playing=true;emit('playing')}
    emit('timeupdate');
   }
  }
  if((!ready||!paused)&&now-last>12000){
   // Signed media links need a new resolution. Preserve the playback clock for playCatalog.
   if(url.startsWith('https:')||url.startsWith('http://127.0.0.1:')||retries++>=2){fail();return}
   last=now;playing=false;emit('waiting');
   resume=time;ready=0;
   await send('load',resolved);
  }
  if(alive&&n===generation&&(!ready||!paused))schedule();
 }
 let resolved=url,resume=0;
 async function load(){
  const n=++generation;
  clearTimeout(poll);failed=playing=ended=false;ready=time=retries=resume=0;duration=NaN;
  if(!url)return;
  emit('loadstart');
  try{
   if(url.startsWith('blob:')){
    const blob=await (await fetch(url)).blob();
    for(let offset=0;offset<blob.size;offset+=1048576){
     const chunk=await blob.slice(offset,offset+1048576).arrayBuffer();
     if(!alive||n!==generation)return;
     resolved=await invoke<string>('stage_audio',chunk,{headers:{'x-deck':String(index),'x-offset':String(offset)}});
    }
   }
   if(!alive||n!==generation)return;
   await send('load',resolved);
   if(!alive||n!==generation)return;
   void send('volume',String(volume*100));void send('mute',muted?'yes':'no');
   last=performance.now();schedule();
  }catch{fail()}
 }
 void load();
 return ()=>{alive=false;clearTimeout(poll);if(url)void send('stop')};
}
