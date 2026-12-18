import {useEffect,useRef,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import type {Track} from '../usePlayer';
type Clip={url:string;id:string};
const recent=new Map<string,{at:number;clip:Clip}>();
const pending=new Map<string,Promise<Clip>>();
function resolveClip(track:Track,exclude?:string){
 const id=track.catalogId?.startsWith('yt:')?track.catalogId.slice(3):'';
 const title=track.title||'',artist=track.artist||'';
 const key=JSON.stringify([id,title,artist]),request=key+':'+(exclude||'');
 const cached=recent.get(key);
 if(!exclude&&cached&&Date.now()-cached.at<300000)return Promise.resolve(cached.clip);
 recent.delete(key);
 const active=pending.get(request);if(active)return active;
 const task=invoke<Clip>('resolve_music_video',{id,title,artist,exclude:exclude??null}).then(clip=>{
  if(recent.size>=12)recent.delete(recent.keys().next().value!);
  recent.set(key,{at:Date.now(),clip});return clip;
 }).finally(()=>pending.delete(request));
 pending.set(request,task);return task;
}
export default function VideoPanel({track,playing,clock}:{track?:Track;playing:boolean;clock:()=>number}){
 const [ready,setReady]=useState(false);const [url,setUrl]=useState(''),[status,setStatus]=useState('Buscando videoclip');
 const ref=useRef<HTMLVideoElement>(null),clockRef=useRef(clock),lastSeek=useRef(-Infinity);clockRef.current=clock;
 const [exclude,retry]=useState<string>();
 const clipId=useRef('');
 useEffect(()=>{
  let live=true;
  setReady(false);setUrl('');setStatus('Buscando videoclip');
  if(!track||(!track.title&&!track.catalogId)){setStatus('Video no disponible para esta canción.');return}
  resolveClip(track,exclude).then(r=>{if(live){clipId.current=r.id;setUrl(r.url);setStatus('')}})
   .catch(()=>{if(live)setStatus('No hay un videoclip disponible para esta canción.')});
  return()=>{live=false};
 },[track?.catalogId,track?.title,track?.artist,exclude]);
 function align(force=false){const v=ref.current;if(!v||v.readyState<2||v.seeking)return;const t=clockRef.current();if(!Number.isFinite(t)||t<0||!Number.isFinite(v.duration)||t>=v.duration-.2)return;if(Math.abs(v.currentTime-t)>(force ? .15 : .7)&&performance.now()-lastSeek.current>900){lastSeek.current=performance.now();v.currentTime=t}}
 useEffect(()=>{const v=ref.current;if(!v||!url)return;if(playing&&!document.hidden)void v.play().catch(()=>{});else v.pause();const audio=document.querySelector<HTMLAudioElement>('audio[data-active=true]');
 const onSeek=()=>{lastSeek.current=-Infinity;align(true)};
 const visibility=()=>{if(document.hidden)v.pause();else if(playing){onSeek();void v.play().catch(()=>{})}};
 audio?.addEventListener('seeked',onSeek);document.addEventListener('visibilitychange',visibility);
 const timer=playing?window.setInterval(()=>{if(!document.hidden&&!v.paused&&v.readyState>=3)align()},1000):undefined;
 if(document.hidden)v.pause();
 return()=>{clearInterval(timer);audio?.removeEventListener('seeked',onSeek);document.removeEventListener('visibilitychange',visibility)}},[playing,url]);
 return <>{!ready&&track?.cover&&<img key={track.cover} className="pc13-video-cover" onError={e=>e.currentTarget.style.visibility="hidden"} src={track.cover} alt=""/>}{url&&<video style={{opacity:ready?1:0}} ref={ref} src={url} muted playsInline preload="auto" onCanPlay={()=>{setReady(true);align(true);if(playing&&!document.hidden)void ref.current?.play().catch(()=>{})}} onError={()=>{setReady(false);setUrl('');if(!exclude&&clipId.current)retry(clipId.current);else setStatus('Video no disponible. La música sigue sonando.')}}/>}{status&&<p role="status" className="video-status">{status}{status==='Buscando videoclip'&&<i className="videoDots18" aria-hidden="true"/>}</p>}</>
}
