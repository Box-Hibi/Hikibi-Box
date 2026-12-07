import {invoke,isTauri} from '@tauri-apps/api/core';
export type Priority=0|1|2;
type Task={priority:Priority;run:()=>void;reject:(reason:unknown)=>void;signal?:AbortSignal};
const queue:Task[]=[];let running=0,background=0;
export function abortError(){return new DOMException('Solicitud cancelada','AbortError');}
function pump(){
 queue.sort((a,b)=>a.priority-b.priority);
 while(running<2||queue.some(t=>t.priority===0)){const i=queue.findIndex(t=>(running<2||t.priority===0)&&(t.priority<2||background===0));if(i<0)return;const task=queue.splice(i,1)[0];if(task.signal?.aborted){task.reject(abortError());continue;}running++;if(task.priority===2)background++;task.run();}
}
export function schedule<T>(priority:Priority,signal:AbortSignal|undefined,run:()=>Promise<T>):Promise<T>{
 return new Promise((resolve,reject)=>{const task:Task={priority,signal,reject,run:()=>{signal?.removeEventListener('abort',abort);void run().then(resolve,reject).finally(()=>{running--;if(priority===2)background--;pump();});}};const abort=()=>{const i=queue.indexOf(task);if(i>=0){queue.splice(i,1);reject(abortError());}signal?.removeEventListener('abort',abort);};if(signal?.aborted){reject(abortError());return;}signal?.addEventListener('abort',abort,{once:true});queue.push(task);pump();});
}
export async function nativeMusic<T>(command:string,args:Record<string,unknown>,signal?:AbortSignal,priority:Priority=1):Promise<T>{
 if(signal?.aborted)throw abortError();
 const requestId=crypto.randomUUID();
 return new Promise<T>((resolve,reject)=>{
  const abort=()=>{void invoke('cancel_music_request',{requestId}).catch(()=>{});reject(abortError());};
  signal?.addEventListener('abort',abort,{once:true});
  void invoke<T>(command,{...args,requestId,priority}).then(value=>{if(signal?.aborted)reject(abortError());else resolve(value);},error=>reject(new Error(String(error)))).finally(()=>signal?.removeEventListener('abort',abort));
 });
}
let preload:AbortController|null=null;
export function stopPrefetch(){preload?.abort();preload=null;}
export function prefetchJob(run:(signal:AbortSignal)=>Promise<unknown>){stopPrefetch();const controller=new AbortController();preload=controller;const timer=setTimeout(()=>{void run(controller.signal).catch(()=>{});},250);controller.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});}
export function activateAudio(id:string|null){if(isTauri())void invoke('activate_cached_audio',{id}).catch(()=>{});}
