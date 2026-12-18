import {Curve,DiscordLink,Preview} from './Panel18'
import './design18.css'
import {useEffect,useRef,useSyncExternalStore,useState} from 'react'
import {invoke,isTauri} from '@tauri-apps/api/core'
import {listen} from '@tauri-apps/api/event'
import type {Player} from './Desktop'
import './studio17.css'

const flat=Array<number>(10).fill(0)
const presets:Record<string,number[]>={Plano:flat,Graves:[6,5,4,2,0,-1,0,1,2,2],Voces:[-3,-2,-1,0,2,4,4,2,0,-1],Rock:[4,3,2,0,-2,0,2,3,4,3],Noche:[-4,-3,-2,0,2,2,1,0,-2,-3],Acústico:[2,1,2,2,0,1,2,2,3,2]}
const defaults={layout:'base',size:162,round:15,gap:16,quick:true,mixes:true,feature:true,shimmer:true,windows:true,discord:'',broadcast:false,eq:false,bands:flat,auto:true,lyric:100,shadow:60,disc:false,showArtists:true,bar:80,speed:17}
type Prefs=typeof defaults
const key='hb-studio17'
function read():Prefs{
 try{return {...defaults,auto:localStorage.getItem('hb-auto-more')!=='off',...JSON.parse(localStorage.getItem(key)||'{}')}}catch{return defaults}
}
let value=read()
if(value.layout!=='radio')value.layout='base'
if(!localStorage.getItem('hb18-profile')){value.discord='';value.broadcast=false;try{localStorage.setItem(key,JSON.stringify(value));localStorage.setItem('hb18-profile','1')}catch{}}
const watchers=new Set<()=>void>()
function subscribe(cb:()=>void){watchers.add(cb);return ()=>{watchers.delete(cb)}}
export function useStudio(){return useSyncExternalStore(subscribe,()=>value)}
function paint(){
 const root=document.documentElement
 root.dataset.room=value.layout
 root.dataset.disc=String(value.disc)
 root.dataset.artists=String(value.showArtists)
 root.style.setProperty('--hb-bar',value.bar+'px')
 root.style.setProperty('--hb-speed',(value.speed/10)+'s')
 root.dataset.shimmer=value.shimmer?'yes':'no'
 for(const k of ['size','round','gap'] as const)root.style.setProperty('--hb-'+k,value[k]+'px')
 root.style.setProperty('--hb-lyric',String(value.lyric/100))
 root.style.setProperty('--hb-shadow',String(value.shadow/100))
}
paint()
function update(patch:Partial<Prefs>){
 value={...value,...patch};paint()
 try{localStorage.setItem(key,JSON.stringify(value))}catch{}
 watchers.forEach(fn=>fn())
}
export function setRoom(layout:string,round=value.round,size=value.size,gap=value.gap){update({layout,round,size,gap})}
let status='Abre Discord y reproduce una canción.'
function report(s:string){status=s;window.dispatchEvent(new Event('hb17-status'))}
export function useBridge(p:Player){
 const pref=useStudio(),ref=useRef(p);ref.current=p
 useEffect(()=>{p.setAutoMore(pref.auto);p.setFillPaused(null)},[pref.auto])
 useEffect(()=>{
  if(!isTauri())return
  const control=(k:string)=>{
   const a=ref.current
   if(k==='save'){
    if(a.track){a.songActions.onLike(a.track);a.setMessage(a.favorites.includes(a.track.id)?'Quitada de favoritos':'Guardada en favoritos')}
    return
   }
   if(k==='next'||k==='back')a.advance(k==='next'?1:-1)
   else if(k==='toggle'||k==='play'&&!a.playing||k==='pause'&&a.playing)a.toggle()
  }
  const handlers=[
   listen<string>('hb-control',e=>control(e.payload)),
   listen<number>('hb-seek',e=>ref.current.seek(e.payload)),
   listen<number>('hb-toolbar',e=>control(['','save','back','toggle','next'][e.payload])),
   listen<string>('hb-discord',e=>report(e.payload))
  ]
  return()=>{handlers.forEach(f=>void f.then(stop=>stop()))}
 },[])
 const liked=p.favorites.includes(p.currentId)
 useEffect(()=>{
  if(!isTauri())return
  let live=true,timer=0,retries=0
  const sync=async()=>{
    const ok=await invoke<boolean>('setup_toolbar',{playing:p.playing,liked}).catch(()=>false)
    if(live&&!ok&&retries++<5)timer=window.setTimeout(sync,1200)
  }
  void sync()
  return()=>{live=false;clearTimeout(timer)}
 },[liked,p.playing,p.currentId])
 useEffect(()=>{
   if(!isTauri())return
   const send=()=>{
    const a=ref.current,t=a.track
    void invoke('sync_desktop',{snapshot:{title:t?.title||'',artist:t?.artist||'',cover:t?.cover||'',position:a.audio.current?.currentTime||0,duration:a.duration||t?.duration||0,playing:a.playing,windows:pref.windows,discord:pref.broadcast?pref.discord:''}}).catch(()=>report('Error de conexión con Windows'))
   }
   send()
   const media=p.audio.current
   let timeout=0
   const seek=()=>{clearTimeout(timeout);timeout=window.setTimeout(send,350)}
   media?.addEventListener('seeked',seek)
   const id=p.playing?window.setInterval(send,15000):0
   return()=>{clearInterval(id);clearTimeout(timeout);media?.removeEventListener('seeked',seek)}
 },[p.currentId,p.track?.title,p.track?.cover,p.playing,p.duration,p.deckIndex,pref.windows,pref.broadcast,pref.discord])
 const previous=useRef(false)
 useEffect(()=>{
   if(!isTauri()||(!pref.eq&&!previous.current))return
   const id=setTimeout(()=>{
    previous.current=true
    p.deckSources.forEach((source,index)=>{
     if(source.url)void invoke('deck',{index,op:'eq17',value:JSON.stringify(pref.eq?pref.bands:flat)}).catch(()=>p.setMessage('No se pudo aplicar el ecualizador.'))
    })
   },145)
   return()=>clearTimeout(id)
 },[pref.eq,pref.bands,p.deckSources,p.playing])
}

export function Options({area}:{area:string}){
 const v=useStudio()
 const [message,setMessage]=useState(status)
 useEffect(()=>{const fn=()=>setMessage(status);window.addEventListener('hb17-status',fn);return()=>window.removeEventListener('hb17-status',fn)},[])
 function toggle(k:keyof Prefs,title:string){
   return <label className="setting-row"><span>{title}</span><input type="checkbox" role="switch" className="glass-switch" checked={!!v[k]} onChange={e=>update({[k]:e.target.checked})}/></label>
 }
 function slider(k:'gap'|'size'|'round'|'lyric'|'shadow'|'bar'|'speed',title:string,min:number,max:number){
  return <label className="h17-range"><span>{title}</span><input type="range" min={min} max={max} value={v[k]} onChange={e=>update({[k]:+e.target.value})}/><b>{k==='speed'?v[k]/10:v[k]}{k==='speed'?' s':k==='lyric'||k==='shadow'?'%':' px'}</b></label>
 }
 if(area==='audio')return <div className="h17-box">
  <h2>Ecualizador</h2>{toggle('eq','Activar las diez bandas')}
  <Curve bands={v.bands} enabled={v.eq}/><div className="h17-presets">{Object.entries(presets).map(([name,bands])=><button key={name} aria-pressed={v.eq&&String(v.bands)===String(bands)} onClick={()=>update({eq:true,bands})}>{name}</button>)}</div>
  <div className="h17-bands">{['31','62','125','250','500','1k','2k','4k','8k','16k'].map((hz,i)=><label key={hz}><b>{v.bands[i]>0?'+':''}{v.bands[i]}</b><input type="range" aria-label={hz+' Hz'} min="-12" max="12" value={v.bands[i]} onChange={e=>update({eq:true,bands:v.bands.map((b,j)=>i===j?+e.target.value:b)})}/>{hz}</label>)}</div>
  <p>Ganancia en dB · Frecuencia en Hz. Al subir una banda, se reduce el nivel de entrada para evitar distorsión.</p></div>
 if(area==='video')return <div className="h17-box"><div className="verse18" style={{fontSize:(v.lyric*.18)+'px',textShadow:'0 2px 12px rgb(0 0 0 / '+v.shadow/100+')'}}><span>La ciudad se duerme</span><b>Y la música sigue</b><span>Hasta el amanecer</span></div>{slider('lyric','Tamaño en video',65,160)}{slider('shadow','Sombra del texto',0,100)}
 <button onClick={()=>{localStorage.removeItem('hb-pc13-lyric-rect');window.dispatchEvent(new Event('reset-lyrics'))}}>Centrar letras de video</button></div>
 if(area==='play')return <div className="h17-box">{toggle('auto','Añadir recomendaciones automáticamente a la fila')}</div>
 if(area==='connect')return <>
 <DiscordLink change={discord=>update({discord,broadcast:false})}/>
 {v.discord&&<div className="h17-box">{toggle('broadcast','Mostrar canción y progreso en Discord')}{v.broadcast&&<p role="status">{message}</p>}</div>}
 <div className="h17-box"><h2>Windows</h2><div className="task18" aria-label="Vista previa de la barra de tareas"><span>⊕</span><span>◀</span><span>▶</span><span>▶|</span></div>
 {toggle('windows','Sesión multimedia de Windows')}</div></>
 return <div className="h17-box view18">
 <div className="h17-layouts">{[['base','Clásica','Reproductor inferior'],['radio','Cabina','Reproductor lateral']].map(([k,name,sub])=><button key={k} aria-pressed={v.layout===k} onClick={()=>setRoom(k)}>
 <Preview radio={k==='radio'} active={v.layout===k} round={v.round} size={v.size} gap={v.gap} disc={v.disc} bar={v.bar} quick={v.quick} artists={v.showArtists}/>
 <b>{name}<em>{v.layout===k?'✓':''}</em></b><small>{sub}</small></button>)}</div>
 <div className="sub18">Portadas y espacio</div>
 {slider('size','Portadas',110,245)}{slider('round','Esquinas',0,40)}{slider('gap','Separación',6,32)}
 {v.layout==='base'&&slider('bar','Altura de barra',76,110)}
 {toggle('disc','Portadas circulares en la biblioteca')}{toggle('showArtists','Mostrar artistas en tarjetas')}
 {toggle('quick','Accesos rápidos')}{toggle('shimmer','Brillo durante la carga')}{v.shimmer&&slider('speed','Duración del brillo',8,35)}
 <button onClick={()=>update({layout:'base',size:162,round:15,gap:16,quick:true,mixes:true,feature:true,shimmer:true,bar:80,disc:false,showArtists:true,speed:17})}>Restablecer distribución</button>
 </div>
}
export function Skeleton({count=4}:{count?:number}){
 return <div role="status" aria-label={navigator.onLine?"Cargando":"Sin conexión"} className="h17-skeleton">{Array.from({length:count},(_,i)=><div key={i}><i/><span/><span/></div>)}</div>
}
