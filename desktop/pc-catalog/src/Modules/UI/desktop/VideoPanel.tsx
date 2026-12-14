import {useEffect,useRef,useState} from 'react';
import {invoke} from '@tauri-apps/api/core';
import type {Track} from '../usePlayer';
export default function VideoPanel({track,playing,clock}:{track?:Track;playing:boolean;clock:()=>number}){
 const [ready,setReady]=useState(false);const [url,setUrl]=useState(''),[status,setStatus]=useState('Buscando videoclip…');
 const ref=useRef<HTMLVideoElement>(null),clockRef=useRef(clock),lastSeek=useRef(0);clockRef.current=clock;
 useEffect(()=>{let live=true;setReady(false);setUrl('');setStatus('Buscando videoclip…');const id=track?.catalogId;if(!id?.startsWith('yt:')){setStatus('Video no disponible para esta canción.');return}
 invoke<{url:string}>('resolve_music_video',{id:id.slice(3),title:track?.title||'',artist:track?.artist||''}).then(r=>{if(live){setUrl(r.url);setStatus('')}}).catch(()=>{if(live)setStatus('No se encontró un videoclip compatible.')});return()=>{live=false}},[track?.catalogId]);
 function align(force=false){const v=ref.current;if(!v||v.readyState<2||v.seeking)return;const t=clockRef.current();if(!Number.isFinite(t)||t<0||!Number.isFinite(v.duration)||t>=v.duration-.2)return;if((force||Math.abs(v.currentTime-t)>3)&&performance.now()-lastSeek.current>3500){lastSeek.current=performance.now();v.currentTime=t}}
 useEffect(()=>{const v=ref.current;if(!v||!url)return;if(playing)void v.play().catch(()=>{});else v.pause();const timer=window.setInterval(()=>{if(playing&&!v.paused&&v.readyState>=3)align()},4000);return()=>clearInterval(timer)},[playing,url]);
 return <>{!ready&&track?.cover&&<img className="pc13-video-cover" src={track.cover} alt=""/>}{url&&<video style={{opacity:ready?1:0}} ref={ref} src={url} muted playsInline preload="auto" onCanPlay={()=>{setReady(true);align(true);if(playing)void ref.current?.play().catch(()=>{})}} onError={()=>{setReady(false);setUrl('');setStatus('El video no se pudo reproducir. La música continúa.')}}/>}{status&&<p className="video-status">{status}</p>}</>
}
