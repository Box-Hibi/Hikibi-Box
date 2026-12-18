import {useMemo,useRef,useState,type ReactNode} from 'react'
import type {Track,usePlayer} from '../usePlayer'
import {moveItem} from '../musicTaste'
import './queue.css'

type Props={
 player:ReturnType<typeof usePlayer>
 byId:Map<string,Track>
 play:(song:Track)=>void
 cover:(song:Track)=>ReactNode
}
const fold=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()

export default function QueuePanel({player:p,byId,play,cover}:Props){
 const {track,upNext:ids,currentId,setUpNext,setFillPaused}=p
 const [query,filter]=useState('')
 const [undo,save]=useState<{before:string[],after:string[],song:typeof currentId}>()
 const drag=useRef<{index:number,list:string[]}|null>(null)
 const rows=useMemo(()=>ids.flatMap((id,index)=>{
   const t=byId.get(id)
   return t?[{t,index}]:[]
 }),[ids,byId])
 const matches=useMemo(()=>{
   const q=fold(query)
   return q?rows.filter(({t})=>fold(t.title+' '+t.artist).includes(q)):rows
 },[query,rows])
 const minutes=Math.round(rows.reduce((sum,{t})=>sum+(Number(t.duration)||0),0)/60)
 function edit(after:string[]){
   save({before:ids,after,song:currentId})
   setFillPaused(currentId)
   setUpNext(after)
   if(!after.length)filter('')
 }
 function move(from:number,to:number){
   if(from!==to&&to>=0&&to<ids.length)edit(moveItem(ids,from,to))
 }
 function info(t:Track){
   return <span className="hq-info"><b>{t.title}</b><small>{t.artist}</small></span>
 }
 return <section className="hq" aria-label="Fila de reproducción">
   <header><strong>Fila de reproducción</strong>
    <button aria-label="Cerrar fila" onClick={()=>p.setQueueOpen(false)}>×</button>
   </header>
   {track&&<div className="hq-now">{cover(track)}<div><small>SONANDO AHORA</small>{info(track)}</div></div>}
   <div className="hq-tools">
    <strong aria-live="polite">{rows.length} en fila{minutes>0?' · '+minutes+' min':''}</strong>
    {undo&&undo.after===ids&&undo.song===currentId&&<button onClick={()=>{setUpNext(undo.before);save(undefined)}}>Deshacer</button>}
    {!!ids.length&&<button onClick={()=>edit([])}>Vaciar</button>}
   </div>
   {!!rows.length&&<input type="search" placeholder="Buscar canción o artista" aria-label="Buscar en la fila" value={query} onChange={e=>filter(e.target.value)}/>}
   <div className="hq-list">
    {matches.map(({t,index:i})=><div key={i} className="hq-song" draggable
     onDragStart={e=>{drag.current={index:i,list:ids};e.dataTransfer.setData('text/plain',String(i))}}
     onDragEnd={()=>drag.current=null}
     onDragOver={e=>e.preventDefault()} onDrop={e=>{
       e.preventDefault()
       if(drag.current?.list===ids)move(drag.current.index,i)
       drag.current=null
     }}>
     {cover(t)}
     <button className="hq-title" title={t.title} onClick={()=>{
       setUpNext(ids.slice(i+1))
       if(t.id===currentId)p.seek(0)
       play(t);filter('')
     }}>{info(t)}</button>
     <button aria-label={'Subir '+t.title} disabled={!i} onClick={()=>move(i,i-1)}>↑</button>
     <button aria-label={'Bajar '+t.title} disabled={i===ids.length-1} onClick={()=>move(i,i+1)}>↓</button>
     <button aria-label={'Quitar '+t.title} onClick={()=>edit(ids.filter((_,n)=>n!==i))}>×</button>
    </div>)}
    {!matches.length&&<p>{rows.length?'Sin coincidencias':'Usa el menú de una canción para añadirla a la fila.'}</p>}
   </div>
   <label><input type="checkbox" checked={p.autoMore} onChange={e=>{setFillPaused(null);p.setAutoMore(e.target.checked)}}/> Añadir recomendaciones automáticamente</label>
 </section>
}
