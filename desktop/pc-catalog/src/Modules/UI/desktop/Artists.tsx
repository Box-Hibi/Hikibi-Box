import {Skeleton} from './Studio17'
import {useEffect,useState} from 'react'
import {invoke} from '@tauri-apps/api/core'
import type {Track} from '../usePlayer'
import type {CatalogTrack} from '../catalog'
export type Person={id:string;name:string;photo?:string}
type RecordCard=Person&{kind:string;year:string}
type Data=Person&{choices?:Person[];banner?:string;bio:string;albums:RecordCard[];related:Person[];tracks:CatalogTrack[]}
type Props={loading:boolean;person?:Person;following:Person[];suggestions:Person[];visit:(p:Person)=>void;back:()=>void;follow:(p:Person)=>void;rows:(t:Track[])=>React.ReactNode;convert:(t:CatalogTrack)=>Track}
export const artistIdentity=(a:Person)=>a.name.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase()
export function mergeArtists(xs:Person[]){const m=new Map<string,Person>();for(const a of xs){const k=artistIdentity(a),old=m.get(k);if(k)m.set(k,{...a,id:a.id||old?.id||'',photo:a.photo||old?.photo})}return [...m.values()]}
const cache=new Map<string,Data>()
const pictures=new Map<string,Person>()
try{for(const a of JSON.parse(localStorage.getItem('hb-pc9-artist-photos')||'[]') as Person[]){if(a.photo?.startsWith('https://'))pictures.set(artistIdentity(a),a)}}catch{}
const tried=new Map<string,number>()
const pending=new Map<string,Promise<void>>()
function hydrate(a:Person){const k=artistIdentity(a);if(a.photo?.startsWith('https://')||pictures.has(k))return Promise.resolve();const old=pending.get(k);if(old)return old;const task=invoke<Data>('music_artist',{id:a.id,name:a.name}).then(d=>{if(!d.choices&&d.photo?.startsWith('https://')){pictures.set(k,{id:d.id||a.id,name:d.name||a.name,photo:d.photo});while(pictures.size>100)pictures.delete(pictures.keys().next().value!);try{localStorage.setItem('hb-pc9-artist-photos',JSON.stringify([...pictures.values()]))}catch{}}}).catch(()=>{}).finally(()=>{pending.delete(k);tried.set(k,Date.now())});pending.set(k,task);return task}

export default function Artists({loading,person,following,suggestions,visit,back,follow,rows,convert}:Props){
 const [data,set]=useState<Data>(),[error,fail]=useState(''),[release,open]=useState<RecordCard>(),[songs,update]=useState<Track[]>()
 const [,refresh]=useState(0)
 const [retry,again]=useState(0)
 const [online,connect]=useState(navigator.onLine)
 useEffect(()=>{const update=()=>{connect(navigator.onLine);again(x=>x+1)}
 window.addEventListener('online',update);window.addEventListener('offline',update)
 return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}},[])
 const signature=JSON.stringify(mergeArtists([...following,...suggestions,...(data?.related||[]),...(data?.choices||[])]))
 useEffect(()=>{if(!online)return;let live=true;void(async()=>{const items=JSON.parse(signature) as Person[];for(let i=0;i<items.length;i+=6){if(!live)return;await Promise.all(items.slice(i,i+6).map(a=>hydrate(a).then(()=>{if(live)refresh(n=>n+1)})))}})();return()=>{live=false}},[signature,online,retry])
 const key=person?.id||person?.name
 useEffect(()=>{
  set(undefined);fail('');open(undefined);update(undefined);
  if(!key||!person)return
  let live=true
  const saved=cache.get(key)
  if(saved){set(saved);return}
  if(!online){fail('Sin conexión. Vuelve a intentarlo cuando tengas internet.');return}
  invoke<Data>('music_artist',{id:person.id,name:person.name}).then(d=>{
   if(cache.size>=20)cache.delete(cache.keys().next().value!)
   cache.set(key,d);if(live)set(d)
  }).catch(()=>{if(live)fail('No se pudo verificar este perfil.')})
  return()=>{live=false}
 },[key,retry,online])
 useEffect(()=>{
  if(!release)return
  let live=true;update(undefined)
  invoke<CatalogTrack[]>('music_release',{id:release.id}).then(items=>{if(live)update(items.map(t=>convert({...t,cover:t.cover||release.photo,genre:release.name,artist:t.artist||data?.name||''})))})
   .catch(()=>{if(live)update([])})
  return()=>{live=false}
 },[release])
 function photo(a:Person){
  const k=artistIdentity(a),src=a.photo||pictures.get(k)?.photo
  return <ArtistArt key={k+(src||'')} src={src} name={a.name} waiting={online&&!src&&!tried.has(k)}/>
 }
 function cards(xs:Person[],marked=false){return <div className="grid people">{xs.map(a=><button className="card" key={a.id||a.name} onClick={()=>visit({...a,...(pictures.get(artistIdentity(a))||{})})}>{photo(a)}<b>{marked?'✓ ':''}{a.name}</b></button>)}</div>}
 if(!person)return <><h1>Artistas</h1>{!online&&<p className="sub">Sin conexión · Se muestran los perfiles guardados.</p>}<h2>Artistas que sigues</h2>{following.length?cards(following,true):<p className="sub">Abre un perfil para seguirlo.</p>}<h2>Artistas recomendados</h2>{cards(suggestions)}{loading&&suggestions.length<6&&<GhostArtists/>}{!loading&&!suggestions.length&&<p className='sub'>Escucha canciones para descubrir artistas.</p>}</>
 if(!data)return <><button className="pill" onClick={back}>Artistas</button><h1>{person.name}</h1>{error?<div><p>{error}</p><button className='pill' onClick={()=>again(x=>x+1)}>Reintentar</button></div>:<div className='profile18' role='status' aria-label='Cargando perfil'><div className='bannerGhost18 shimmer18'/><div className='ghostHead18'><i className='shimmer18'/><b className='shimmer18'/></div><Skeleton count={4}/></div>}</>
 if(data.choices)return <><button className="pill" onClick={back}>Artistas</button><h2>{data.choices.length?'Selecciona el perfil':'No se encontró un perfil verificado'}</h2>{cards(data.choices)}</>
 if(release)return <><button className="pill" onClick={()=>open(undefined)}>‹ {data.name}</button><div className="collection"><img src={release.photo} width="140" alt=""/><h1>{release.name}</h1></div>{songs?rows(songs):<Skeleton/>}</>
 const a={id:data.id,name:data.name||person.name,photo:data.photo||person.photo}
 const marked=following.some(f=>artistIdentity(f)===artistIdentity(a))
 return <><button className="pill" onClick={back}>Artistas</button>
 <div className="ban" key={a.id}>{data.banner&&<ArtistArt src={data.banner} name={a.name} wide/>}</div>
 <div className="pf pc13-artist-row">{photo(a)}<h1>{a.name}</h1><button className={'pill '+(marked?'active':'')} onClick={()=>follow(a)}>{marked?'✓ Siguiendo':'Seguir'}</button></div>
 {data.bio&&<details className="bio"><summary>Biografía</summary>{data.bio}</details>}
 <h2>Canciones populares</h2>{rows(data.tracks.map(convert))}
 {data.albums.length>0&&<h2>Discografía</h2>}
 {[...new Set(data.albums.map(x=>x.kind))].map(k=><div key={k}><h2>{k}</h2><div className="shelf">{data.albums.filter(x=>x.kind===k).map(x=><button className="card" key={x.id} onClick={()=>open(x)}><ArtistArt src={x.photo} name={x.name} album/><b>{x.name}</b><small>{x.year}</small></button>)}</div></div>)}
 {data.related.length>0&&<><h2>Artistas relacionados</h2>{cards(data.related)}</>}
 </>
}

function GhostArtists(){
 return <div className="grid people ghosts18" role="status" aria-label="Buscando artistas">{[1,2,3,4,5,6].map(i=><div className="card" key={i}><i className="shimmer18"/><b className="shimmer18"/></div>)}</div>
}
function ArtistArt({src,name,waiting=false,wide=false,album=false}:{src?:string;name:string;waiting?:boolean;wide?:boolean;album?:boolean}){
 const [loaded,finish]=useState(''),[broken,fail]=useState('')
 const pending=waiting||!!src&&loaded!==src&&broken!==src
 const cls=wide?'wide18':album?'albumArt':'portrait'
 return <span className={cls+' art18'+(pending?' shimmer18':'')} aria-busy={pending}>
  {src&&broken!==src?<img key={src} alt="" decoding="async" loading={wide?'eager':'lazy'} src={src} onLoad={()=>finish(src)} onError={()=>fail(src)} style={{opacity:loaded===src?1:0}}/>:!pending&&<span>{name.trim().slice(0,1).toUpperCase()}</span>}
 </span>
}
