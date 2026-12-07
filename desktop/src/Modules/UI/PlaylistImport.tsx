import {NoticeSource} from './GlobalNotifications';
import {nativeMusic} from './musicRequests';
import {useRef,useState,useEffect} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import {searchCatalog,httpsUrl} from './catalog';
import type {CatalogTrack} from './catalog';
import SessionDialog from './SessionDialog';
import Icon from './Icon';
import './playlistImport.css';

type Row={title:string;artist:string;id?:string;duration?:number;cover?:string};
type Entry={row:Row;track?:CatalogTrack;include:boolean;status:'pending'|'matched'|'missing'|'error'};
type Phase='idle'|'reading'|'importing'|'complete'|'cancelled'|'error';
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
function match(row:Row,track:CatalogTrack){const title=normalized(row.title),artist=normalized(row.artist),found=normalized(track.title),by=normalized(track.artist);return title.filter(w=>found.includes(w)).length/Math.max(1,title.length)*.7+(artist.length?artist.filter(w=>by.includes(w)).length/artist.length*.3:0);}
function entry(row:Row):Entry{const track=row.id?.startsWith('yt:')?{id:row.id,title:row.title,artist:row.artist,duration:row.duration||0,cover:row.cover,genre:'YouTube'}:undefined;return {row,track,include:true,status:track?'matched':'pending'};}
function Artwork({url}:{url?:string}){const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[url]);return <span className="import-art">{httpsUrl(url)&&!failed?<img src={url} alt="" loading="lazy" onError={()=>setFailed(true)}/>:<Icon name="music"/>}</span>;}

// Mounted beside the player: closing the dialog does not unmount the job.
export default function PlaylistImport({open,provider,onSave,onClose,onOpen}:{open:boolean;provider:string;onSave:(name:string,tracks:CatalogTrack[])=>void;onClose:()=>void;onOpen:()=>void}){
 const [url,setUrl]=useState(''),[raw,setRaw]=useState(''),[name,setName]=useState('Mi playlist importada');
 const [entries,setEntries]=useState<Entry[]>([]),[phase,setPhase]=useState<Phase>('idle'),[notice,setNotice]=useState('');
 const [done,setDone]=useState(0),[total,setTotal]=useState(0),[toast,setToast]=useState(false),[minimized,setMinimized]=useState(false);
 const generation=useRef(0),controller=useRef<AbortController|null>(null),active=useRef(false),save=useRef(onSave);
 useEffect(()=>{save.current=onSave;},[onSave]);
 useEffect(()=>()=>{generation.current++;controller.current?.abort();},[]);
 const busy=phase==='reading'||phase==='importing',locked=busy||phase==='complete';
 useEffect(()=>setMinimized(false),[phase]);
 const selected=entries.filter(e=>e.include&&e.status!=='missing').length;
 function cancel(){generation.current++;controller.current?.abort();active.current=false;setPhase('cancelled');setNotice('Importación cancelada. No se guardó ninguna canción.');setToast(true);}
 async function read(){
  if(active.current)return;active.current=true;const token=++generation.current;
  const abort=new AbortController();controller.current=abort;setPhase('reading');setNotice('Leyendo la lista pública…');setToast(true);setEntries([]);
  try{if(!isTauri())throw Error('Importa enlaces desde la aplicación de PC o pega los metadatos.');const data=await nativeMusic<{name:string;tracks:Row[];notice:string}>('import_public_playlist',{url},abort.signal,2);if(token!==generation.current)return;setName(data.name.slice(0,60));setEntries(data.tracks.map(entry));setNotice(data.notice||`${data.tracks.length} canciones listas para revisar.`);setPhase('idle');}
  catch(e){if(token===generation.current){setNotice(String(e));setPhase('error');}}
  finally{if(token===generation.current)active.current=false;}
 }
 function metadata(){const parsed=raw.split('\n').filter(s=>s.trim()).slice(0,100).map(line=>{const parts=line.split(/\s+[—–-]\s+|\t/);return parts.length>1?{artist:parts.shift()!.trim(),title:parts.join(' - ').trim()}:{artist:'',title:line.trim()};});setEntries(parsed.map(entry));setPhase('idle');setNotice(`${parsed.length} canciones listas para revisar.`);setToast(false);}
 async function start(){
  if(active.current||!selected||!name.trim())return;active.current=true;const token=++generation.current,abort=new AbortController();controller.current=abort;
  const snapshot=entries.map(e=>({...e})),chosen=snapshot.filter(e=>e.include&&e.status!=='missing'),playlistName=name.trim();
  setPhase('importing');setDone(0);setTotal(chosen.length);setToast(true);setNotice('Buscando coincidencias en segundo plano…');onClose();
  const tracks:CatalogTrack[]=[];let processed=0;
  try{
   for(const item of chosen){
    if(token!==generation.current)return;
    try{let track=item.track;if(!track){const found=await searchCatalog(item.row.artist+' '+item.row.title,abort.signal,provider,true,2);track=found.sort((a,b)=>match(item.row,b)-match(item.row,a))[0];if(track&&match(item.row,track)<.65)track=undefined;}
     if(token!==generation.current)return;item.track=track;item.status=track?'matched':'missing';if(track)tracks.push(track);else item.include=false;
    }catch{if(token!==generation.current)return;item.status='error';}
    processed++;setDone(processed);setEntries(snapshot.map(e=>({...e})));
    await new Promise<void>(resolve=>setTimeout(resolve,0));
   }
   if(token!==generation.current)return;
   const unique=[...new Map(tracks.map(t=>[t.id,t])).values()];if(unique.length)save.current(playlistName,unique);
   const missing=chosen.filter(e=>e.status==='missing').length,errors=chosen.filter(e=>e.status==='error').length;
   setNotice(`${unique.length} canciones importadas${missing?` · ${missing} sin coincidencia`:''}${errors?` · ${errors} con error de búsqueda`:''}.`);setPhase('complete');
  }catch(e){setNotice(`No se pudo guardar la playlist: ${String(e)}`);setPhase('error');}
  finally{if(token===generation.current)active.current=false;}
 }
 const statusText=phase==='reading'?'Leyendo playlist…':phase==='importing'?`Importando playlist · ${done}/${total} procesadas`:phase==='complete'?'Importación terminada':phase==='cancelled'?'Importación cancelada':phase==='idle'?'Lista preparada para revisión':'No se pudo completar la importación';
 return <>
 {open&&<SessionDialog title="Revisar importación" onClose={onClose}><div className="playlist-import">
 {!entries.length&&<><p>Spotify · YouTube Music · Apple Music · Deezer</p><label>Enlace completo<input value={url} disabled={busy} maxLength={2048} onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label><button disabled={busy||!url.trim()} onClick={()=>void read()}>Leer lista pública</button><details><summary>Importar nombres de canciones</summary><label>Artista — Canción, una por línea<textarea value={raw} disabled={busy} maxLength={30000} onChange={e=>setRaw(e.target.value)}/></label><button disabled={busy||!raw.trim()} onClick={metadata}>Usar metadatos</button></details></>}
 <label>Nombre de playlist<input maxLength={60} value={name} disabled={locked} onChange={e=>setName(e.target.value)}/></label>
 {!!entries.length&&<><p>Selecciona las canciones que quieres importar. Las pendientes se buscarán en {provider==='youtube'?'YouTube':'SoundCloud'}.</p><div className="import-selection"><span>{selected} de {entries.length} seleccionadas</span><button disabled={locked} onClick={()=>setEntries(all=>all.map(e=>({...e,include:e.status!=='missing'})))}>Seleccionar todo</button><button disabled={locked} onClick={()=>setEntries(all=>all.map(e=>({...e,include:false})))}>Deseleccionar todo</button></div></>}
 <div className="import-review-list">{entries.map((e,i)=>{const duration=e.track?.duration||e.row.duration||0;return <div className="import-review-row" key={i}><Artwork url={e.track?.cover||e.row.cover}/><div className="import-track-info"><strong>{e.row.title}</strong><span>{e.row.artist||'Artista desconocido'}</span><small>{e.status==='matched'?`Coincidencia: ${e.track!.artist} — ${e.track!.title}`:e.status==='missing'?'Sin coincidencia; no se importará':e.status==='error'?'No se pudo buscar':'Pendiente de buscar coincidencia'}</small></div><span className="import-duration">{duration?`${Math.floor(duration/60)}:${String(Math.floor(duration%60)).padStart(2,'0')}`:'—'}</span><button type="button" className="import-switch" role="switch" aria-checked={e.include} aria-label={`Importar ${e.row.title} de ${e.row.artist||'artista desconocido'}`} disabled={locked||e.status==='missing'} onClick={()=>setEntries(all=>all.map((x,j)=>i===j?{...x,include:!x.include}:x))}><span/></button></div>;})}</div>
 <p role="status">{busy?statusText:notice}</p>
 <footer className="import-footer">{busy?<button onClick={cancel}>Cancelar importación</button>:!!entries.length&&<button onClick={()=>{setEntries([]);setPhase('idle');setNotice('');setToast(false);}}>Importar otra lista</button>}<button onClick={onClose}>{busy?'Continuar en segundo plano':'Cerrar'}</button>{phase!=='complete'&&<button className="import-primary" disabled={busy||!name.trim()||!selected} onClick={()=>void start()}>Importar seleccionadas ({selected})</button>}</footer>
 </div></SessionDialog>}
 {toast&&!open&&<NoticeSource notice={{id:'playlist-import',kind:phase==='error'?'error':'playlist',title:statusText,body:minimized?undefined:notice,tone:phase==='error'?'error':phase==='complete'?'success':'info',duration:busy?null:8000,progress:!minimized&&phase==='importing'?{value:done,total,label:'Canciones procesadas'}:undefined,actions:[{label:'Ver detalles',run:onOpen},...(busy?[{label:'Cancelar',run:cancel},{label:minimized?'Expandir progreso':'Minimizar progreso',run:()=>setMinimized(!minimized)}]:[])],onDismiss:()=>setToast(false)}}/>}
 </>;
}
