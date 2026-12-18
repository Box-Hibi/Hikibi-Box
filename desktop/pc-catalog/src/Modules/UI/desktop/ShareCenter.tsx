import {Community} from './Panel18'
import {useState} from 'react'
import type {Player} from './Desktop'
import type {Track} from '../usePlayer'
const prefix='https://github.com/Box-Hibi/Hikibi-Box#hb17='
const valid=/^(yt:[a-zA-Z0-9_-]{11}|sc:\d{1,20}|audius:[a-zA-Z0-9_-]{1,50})$/
type Collection={name:string;tracks:Track[]}
function pack(name:string,tracks:Track[]){
 const entries=tracks.map(t=>[t.catalogId||t.id,t.title.slice(0,200),t.artist.slice(0,160),Math.round(t.duration||0)])
 if(!entries.length||entries.length>1000||entries.some(([id])=>!valid.test(String(id))))throw Error('Comparte entre 1 y 1000 canciones del catálogo. Los archivos locales no se incluyen.')
 const bytes=new TextEncoder().encode(JSON.stringify([name.slice(0,80),entries]))
 let raw=''
 for(const b of bytes)raw+=String.fromCharCode(b)
 return prefix+btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
function unpack(input:string):Collection{
 const url=input.trim()
 if(!url.startsWith(prefix)||url.length>2000000)throw Error()
 const raw=atob(url.slice(prefix.length).replaceAll('-','+').replaceAll('_','/'))
 const [name,entries]=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))))
 if(typeof name!=='string'||name.length>80||!Array.isArray(entries)||!entries.length||entries.length>1000)throw Error()
 return {name,tracks:entries.map(entry=>{
  if(!Array.isArray(entry)||entry.length!==4)throw Error()
  const [id,title,artist,duration]=entry
  if(typeof id!=='string'||!valid.test(id)||typeof title!=='string'||title.length>200||typeof artist!=='string'||artist.length>160||!Number.isInteger(duration)||duration<0||duration>864000)throw Error()
  return {id,catalogId:id,title,artist,duration,album:'',color:'#7264af',src:'',cover:id.startsWith('yt:')?'https://i.ytimg.com/vi/'+id.slice(3)+'/hqdefault.jpg':undefined}
 })}
}
export async function sendMix(name:string,tracks:Track[],notify:(s:string)=>void){
 try{
  const url=pack(name,tracks)
  if(url.length<=1900){
   try{await navigator.clipboard.writeText(url);notify('Enlace copiado. Pégalo en Discord para compartirlo.');return}catch{}
  }
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([url],{type:'text/plain'}))
  link.download='HiKibi-lista.txt';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
  notify('Se preparó un archivo para compartir la lista.')
 }catch(e){notify(String(e))}
}
export default function ShareCenter({p}:{p:Player}){
 const [link,set]=useState(''),[preview,show]=useState<Collection>(),[info,say]=useState('')
 function inspect(s:string){show(undefined);say('');try{show(unpack(s))}catch{say('El enlace no es válido o la lista está incompleta.')}}
 function add(c:Collection){
  const ids=[...new Set(c.tracks.map(t=>t.id))]
  p.setQueue(old=>[...new Map([...c.tracks,...old].map(t=>[t.id,t])).values()])
  p.updatePlaylists([...p.playlists,{id:crypto.randomUUID(),name:c.name||'Lista compartida',trackIds:ids}])
  set('');show(undefined);say('Lista añadida a tu biblioteca.')
 }
 return <><h1>Comunidad</h1><Community compact/><section className="h17-box">
  <h2>Recibir de un amigo</h2>
  <p>Pega el enlace completo de HiKibi que recibiste en Discord. También puedes abrir una lista .txt. Los enlaces contienen los títulos y artistas, sin cuentas ni servidores de listas.</p>
  <input className="h17-input" aria-label="Enlace compartido" placeholder="Pega aquí el enlace de HiKibi" value={link} onChange={e=>{set(e.target.value);show(undefined)}}/>
  <button onClick={()=>inspect(link)}>Vista previa</button>
  <label className="h17-file">Abrir archivo<input hidden type="file" accept=".txt" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(f)inspect(f.size<=2000000?await f.text():'')}}/></label>
  {preview&&<><h2>{preview.name} · {preview.tracks.length}</h2>{preview.tracks.slice(0,6).map((t,i)=><p key={i}>{t.title} · {t.artist}</p>)}<button onClick={()=>add(preview)}>Guardar en biblioteca</button></>}
  <p role="status">{info}</p></section>
  <section className="h17-box"><h2>Enviar a Discord</h2>
   <p>Las listas largas se guardan en un archivo para adjuntarlo al chat.</p>
   {p.track&&<button onClick={()=>void sendMix(p.track!.title,[p.track!],say)}>Copiar canción actual</button>}
   {p.playlists.map(l=><button key={l.id} onClick={()=>{const index=new Map(p.queue.map(t=>[t.id,t]));const tracks=l.trackIds.map(id=>index.get(id));if(tracks.includes(undefined))say('Faltan canciones en tu biblioteca.');else void sendMix(l.name,tracks as Track[],say)}}>Compartir · {l.name}</button>)}
  </section></>
}
