import {openServer} from './Panel18'
import {useStudio,useBridge,Skeleton} from './Studio17'
import {sendMix} from './ShareCenter'
import './studio16.css'
import {fold,parseSearch,ranked} from './search16'
import QueuePanel from './QueuePanel'
import SplashScreen from './splash/SplashScreen';
import {compact} from './compact';
import VideoPanel from './VideoPanel';
import VideoLyricOverlay from './VideoLyricOverlay';
import FloatingLyrics from './FloatingLyrics';
import SettingsDialog from '../SettingsDialog';
import {clearMusicCache} from '../catalog';
import {bestCover} from '../coverQuality';
import {useAmbientCover} from './ambientCover';
import {lazy,Suspense,useEffect,useMemo,useRef,useState,useLayoutEffect} from 'react'
import {createPortal,flushSync} from 'react-dom'
import {invoke,isTauri} from '@tauri-apps/api/core'
import {usePlayer,type Track} from '../usePlayer'
import {resolveCatalogAudio,searchCatalog} from '../catalog'
import {recommendations,moveItem} from '../musicTaste'
import SessionDialog from '../SessionDialog'
import {I,NM,T,spin,reveal} from './shell'
import {fonts} from '../typography'
import {artistIdentity,mergeArtists} from './Artists'
import type {Person} from './Artists'
import './pc09.css'
import './pc13.css'
import './layout.css'
import './chibi.css'
import './mixes.css'
const Artists=lazy(()=>import('./Artists'))
const Mixes=lazy(()=>import('./Mixes'))
const ImportJob=lazy(()=>import('./ImportJob'))
const Extras=lazy(()=>import('./Extras'))
const Lyrics=lazy(()=>import('../lyricsPanel'))
const Profile=lazy(()=>import('./Identity'))
const el=(id:string)=>document.getElementById(id)!
const each=(key:string,fn:(e:HTMLElement)=>void)=>document.querySelectorAll<HTMLElement>('[data-b="'+key+'"]').forEach(fn)
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const icon=(name:string,fill=false)=><span style={{display:'contents'}} dangerouslySetInnerHTML={{__html:I(name,fill)}}/>
const portal=(id:string,child:React.ReactNode)=>createPortal(child,el(id))
const list=(xs:Track[])=>[...new Map(xs.map(t=>[t.id,t])).values()]
function QualityImage({t}:{t:Pick<Track,'cover'> & Partial<Track>}){
 const id=(t.catalogId||t.id||'').replace(/^yt:/,'');
 const fallback=/^[\w-]{11}$/.test(id)?'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg':'';
 const source=t.cover||fallback;
 const ref=useRef<HTMLImageElement>(null);
 const [ready,setReady]=useState({source:'',url:''});
 useEffect(()=>{
  const el=ref.current;if(!el||!source)return;
  let live=true;
  const io=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting||!live)return;
   io.disconnect();
   const small=el.clientWidth*devicePixelRatio<=480&&el.clientWidth>0;
   void bestCover(source,small).then(url=>{if(live)setReady({source,url})});
  },{rootMargin:'160px'});
  io.observe(el);
  return()=>{live=false;io.disconnect()};
 },[source]);
 const url=ready.source===source?ready.url:source;
 return url?<img className="h17-cover" key={url} onLoad={e=>e.currentTarget.classList.add('loaded')} ref={ref} loading="lazy" src={url} decoding="async" draggable={false} alt="" onError={()=>setReady({source,url:url===fallback?'':fallback})} style={{width:'100%',height:'100%',objectFit:'cover'}}/>:null
}
function cover(t?:Pick<Track,'cover'> & Partial<Track>,cls='',h=285){return <div className={'cv '+cls} style={{'--h':h} as React.CSSProperties}>{t&&<QualityImage t={t}/>}</div>}
export type Player=ReturnType<typeof usePlayer>
function useSaved<T,>(key:string,value:T){
 const [v,set]=useState<T>(()=>{try{return JSON.parse(localStorage.getItem(key)??'null')??value}catch{return value}})
 useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}},[v,key])
 return [v,set] as const
}
export default function Desktop(){
 const p=usePlayer()
 useBridge(p)
 const studio=useStudio()
 const [online,network]=useState(navigator.onLine)
 useEffect(()=>{
  const change=()=>network(navigator.onLine)
  window.addEventListener('online',change);window.addEventListener('offline',change)
  return()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change)}
 },[])
 const {track,queue,currentId,profile,preferences,taste,playlists,favorites}=p

 const [page,setPage]=useState('inicio'),[tab,setTab]=useState('pl'),[detail,setDetail]=useState(''),[mode,setMode]=useState('cover')
 const [scope,setScope]=useState('all')
 const [order,setOrder]=useState('rank')
 const [homeTab,homeFilter]=useState('Para ti')
 const [loadedQuery,markLoaded]=useState('')
 const [query,setQuery]=useState(''),[results,setResults]=useState<Track[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [discover,setDiscover]=useState<Track[]>([])
 const [finding,discovering]=useState(false)
 const [downloads,setDownloads]=useState<Record<string,string>>({})
 useAmbientCover(track?.cover,p.expanded&&mode!=='video')
 const [popup,setPopup]=useState(''),[target,setTarget]=useState<Track>(),[pos,setPos]=useState([0,0])
 const [sel,setSel]=useState<Track[]>([]),[name,setName]=useState(''),[editing,setEditing]=useState('')
 const alerts=true
 const [notices,notify]=useSaved<string[]>('hb-notifications',[])
 const [readNotices,markNotices]=useSaved<string[]>('hb-pc11-notices-read',[])
 const [noticeDetail,setNoticeDetail]=useState('')
 const [welcome,setWelcome]=useState(false)
 const [inLyrics,setInLyrics]=useState(false)
 const [request,bump]=useState(0)
 const [descriptions,describe]=useSaved<Record<string,string>>('hb-desktop-descriptions',{})
 const [description,setDescription]=useState('')
 const [customFont,enableFont]=useSaved('hb-desktop-custom-font',false)
 const [customLyrics,enableLyrics]=useSaved('hb-desktop-custom-lyrics',false)
 const input=el('q') as HTMLInputElement
 const picks=useMemo(()=>recommendations(queue,taste,undefined,favorites),[queue,taste,favorites])
 const byId=useMemo(()=>new Map(queue.map(t=>[t.id,t])),[queue])
 const get=(ids:string[])=>ids.map(k=>byId.get(k)).filter((t):t is Track=>!!t)
 const [person,setPerson]=useState<Person>()
 const [followed,storeFollowed]=useSaved<Person[]>('hb-following-v2',[])
 const [importReady,setImportReady]=useState(false)
 const [playerMenu,setPlayerMenu]=useState(false),[miniLyrics,setMiniLyrics]=useState(false),[artistChoices,setArtistChoices]=useState<{name:string;id?:string}[]>([])
 const artists=useMemo(()=>[...new Set([...taste.artists,...queue.flatMap(t=>t.artists?.length?t.artists:[t.artist])])].filter(Boolean),[queue,taste])
 const playlist=playlists.find(t=>t.id===detail)
 const tracks=page==='playlist'?get(playlist?.trackIds||[]):page==='favoritos'?get(favorites):page==='album'?queue.filter(t=>t.album===detail):page==='artista'?queue.filter(t=>t.artist===detail||t.artists?.includes(detail)):queue
 const status=p.catalogPending!==null||p.loadingAudio
 const api=useRef(p);api.current=p
 function go(v:string,d=''){
  if(v!=='buscar'){input.value='';setInLyrics(false);setScope('all');setOrder('rank')}
  setPopup('');setSel([])
  flushSync(()=>{setPage(v);setDetail(d);el('main').scrollTop=0})
 }
 function search(q:string){
  input.value=q
  if(!q.trim()){go('inicio');return}
  bump(i=>i+1);setQuery(q.trim());go('buscar',q)
 }
 function artist(a:string,id='',photo?:string){setMiniLyrics(false);if(api.current.expanded)void api.current.closeExpanded();void compact(false).catch(()=>api.current.setMessage('No se pudo restaurar la ventana'));el('imm').classList.remove('open');setPerson({id,name:a,photo});go('artista',a)}
 function artistList(t:Track){const names=t.credits?.length?t.credits:t.artists?.length?t.artists.map(name=>({name,id:''})):t.artist.split(/\s*(?:,|;| feat\. | ft\. | x )\s*/i).filter(Boolean).map(name=>({name,id:''}));return [...new Map(names.map(a=>[a.name,a])).values()]}
 function chooseArtist(t:Track){if(api.current.expanded)void api.current.closeExpanded();const xs=artistList(t);if(xs.length===1)artist(xs[0].name,xs[0].id);else{setArtistChoices(xs);setPopup('artists')}}
 function follow(a:Person){
  const match=followed.some(x=>artistIdentity(x)===artistIdentity(a))||taste.artists.some(x=>artistIdentity({name:x,id:''})===artistIdentity(a))
  const next=match?followed.filter(x=>artistIdentity(x)!==artistIdentity(a)):mergeArtists([...followed,a])
  storeFollowed(next)
  p.setTaste(t=>({...t,artists:[...new Set([...t.artists.filter(x=>artistIdentity({name:x,id:''})!==artistIdentity(a)),...next.map(x=>x.name)])]}))
 }
 function play(t?:Track){
  if(!t){if(queue.length||taste.artists.length)p.startSession();else input.focus();return}
  if(t.id===currentId){if(!p.playing)p.toggle();return}
  if(byId.has(t.id))p.select(t.id,true)
  else if(t.catalogId)p.playCatalog({...t,id:t.catalogId,title:t.title,artist:t.artist,genre:t.album,cover:t.cover,duration:t.duration||0})
 }
 function mix(xs:Track[],random=false){
  const items=[...xs]
  if(random)for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[items[i],items[j]]=[items[j],items[i]]
  }
  if(!items.length){play();return}
  p.setQueue(previous=>{
    const ids=new Set(previous.map(t=>t.id))
    return previous.concat(items.filter(t=>!ids.has(t.id)&&ids.add(t.id)))
  });p.setUpNext(items.slice(1).map(t=>t.id));play(items[0])
 }
 function menu(t:Track|undefined,b:HTMLElement){
  setPlayerMenu(b.dataset.k==='p')
  if(!t){input.focus();return}
  const r=b.getBoundingClientRect()
  setPos([Math.max(6,Math.min(innerWidth-260,r.right-220)),Math.max(6,Math.min(innerHeight-465,r.bottom+4))])
  setTarget(t);setPopup('menu')
 }
 function toggleSelect(t:Track){setSel(xs=>xs.some(x=>x.id===t.id)?xs.filter(x=>x.id!==t.id):[...xs,t])}
 function makePlaylist(id=''){setDescription(descriptions[id]||"");setEditing(id);setName(playlists.find(x=>x.id===id)?.name||'');setPopup('name')}
 function addTo(id:string){
  const songs=sel.length?sel:target?[target]:[]
  songs.forEach(p.remember)
  p.updatePlaylists(playlists.map(x=>x.id===id?{...x,trackIds:[...new Set([...x.trackIds,...songs.map(t=>t.id)])]}:x))
  setSel([]);setPopup('');p.setMessage('Guardado en playlist')
 }
 async function download(t:Track){
  const id=t.catalogId
  if(downloads[t.id]==='done'){setTarget(t);setPopup('forget');return}
  if(!id||downloads[t.id])return
  const mark=(s:string)=>setDownloads(xs=>({...xs,[t.id]:s}))
  mark('busy')
  try{
   const r=await resolveCatalogAudio(id)
   if(r.streamType==='hls')throw Error('Esta fuente solo permite streaming.')
   await invoke('download_song',{id,url:r.downloadUrl||r.url})
   p.remember(t);mark('done');p.setMessage('Guardada sin conexión · '+t.title)
  }catch(e){mark('');p.setMessage(String(e))}
 }
 useEffect(()=>{
  let live=true
  if(!isTauri())return
  invoke<string[]>('saved_catalog_ids').then(ids=>{
   if(live)setDownloads(old=>({...Object.fromEntries(ids.map(id=>[id,'done'])),...old}))
  }).catch(()=>p.setMessage('No se pudieron comprobar las descargas'))
  return()=>{live=false}
 },[])
 useEffect(()=>{
  if(page!=='buscar')return
  const ctrl=new AbortController(),q=parseSearch(query).term
  setError('');setResults([])
  if(!online||inLyrics||scope!=='all'||!q){setBusy(false);return}
  setBusy(true)
  const timer=setTimeout(async()=>{try{
   const xs=await searchCatalog(q,ctrl.signal,preferences.provider,preferences.musicOnly)
   if(!ctrl.signal.aborted){markLoaded(query);setResults(xs.map(p.asTrack))}
  }catch(e){if(!ctrl.signal.aborted){setResults([]);setError(String(e))}}finally{if(!ctrl.signal.aborted)setBusy(false)}},0)
  return()=>{ctrl.abort();clearTimeout(timer)}
 },[page,detail,query,preferences.provider,preferences.musicOnly,request,inLyrics,scope,online])
 useEffect(()=>{
  if(!['inicio','artistas'].includes(page)||discover.length>=36||!online)return
  discovering(true)
  const ctrl=new AbortController()
  void (async()=>{
   let items:Track[]=[]
   for(const q of [...new Set([taste.artists[0]||'pop hits','rock','electronic music','indie pop','latin music'])]){
    if(ctrl.signal.aborted||items.length>=36)break
    const found=await searchCatalog(q,ctrl.signal,preferences.provider,true).catch(()=>[])
    if(ctrl.signal.aborted)break
    items=list([...items,...found.map(p.asTrack)])
    setDiscover(items)
   }
   if(!ctrl.signal.aborted)discovering(false)
  })()
  return()=>ctrl.abort()
 },[page,preferences.provider,online])
 useLayoutEffect(()=>{
  document.body.style.fontSize=preferences.uiSize+'px'
  document.body.style.fontFamily=customFont?fonts[p.font].family:''
  el('ly').style.fontFamily=customLyrics?fonts[p.lyricsFont].family:''
  el('ly').style.setProperty('--lyric-size',preferences.lyricsSize===22?'clamp(22px,3.2vw,32px)':preferences.lyricsSize+'px')
  el('imm').tabIndex=-1
  p.expandedPanel.current=el('imm') as HTMLDivElement
  document.documentElement.toggleAttribute('data-still',!p.motion)
  document.documentElement.style.setProperty('--ac','var(--skin-accent, #fff)')
  document.body.classList.remove('light');document.body.classList.toggle('retro-covers',preferences.retroCovers)
 },[p.motion,p.themeLight,preferences,p.font,p.lyricsFont,customFont,customLyrics])
 useEffect(()=>{
  const visibility=()=>{
   document.body.classList.toggle('asleep',document.hidden);
   if(document.hidden)return;
   const state=api.current,seconds=state.audio.current?.currentTime??state.time;
   each('cur',e=>e.textContent=clock(seconds));
   each('seek',e=>{Object.assign(e,{value:seconds});e.style.setProperty('--p',seconds/(state.duration||state.track?.duration||1)*100+'%')});
  }
  visibility()
  document.addEventListener('visibilitychange',visibility)
  if(!p.motion)setWelcome(true)
  const submit=(e:KeyboardEvent)=>{if(!e.isComposing&&e.key==='Enter'){clearTimeout(debounce);search(input.value)}}
  let debounce=0;const change=(event:Event)=>{clearTimeout(debounce);if((event as InputEvent).isComposing)return;if(!input.value.trim())go('inicio');else debounce=window.setTimeout(()=>search(input.value),220)}
  input.addEventListener('keydown',submit);input.addEventListener('input',change)
  return()=>{document.removeEventListener('visibilitychange',visibility);clearTimeout(debounce);input.removeEventListener('keydown',submit);input.removeEventListener('input',change)}
 },[])
 useLayoutEffect(()=>{
  const img=profile.photo
  el('av').textContent=img?'':profile.name.slice(0,1).toUpperCase()||'H'
  el('av').style.backgroundImage=img?'url('+JSON.stringify(img)+')':''
  el('bell').querySelector('i')!.hidden=!notices.some(n=>!readNotices.includes(n))
  el('gear').classList.toggle('on',page==='ajustes')
  document.body.classList.toggle('pc-settings-open',page==='ajustes'||p.settings)
  el('np').classList.toggle('open',popup==='bell')
  el('queue').classList.toggle('open',p.queueOpen)
  el('mn').classList.toggle('open',popup==='menu')
  el('imm').classList.toggle('open',p.expanded)
  el('imm').dataset.m=mode
  el('imm').dataset.lyricPosition=preferences.videoLyricsPosition;el('imm').dataset.videoFit=preferences.videoFit
  el('imm').querySelectorAll<HTMLElement>('[data-a=mode]').forEach(b=>b.classList.toggle('on',b.dataset.v===mode))
  document.body.classList.toggle('selm',!!sel.length)
 },[profile,notices,readNotices,page,popup,p.queueOpen,p.expanded,mode,sel,p.settings,preferences.videoLyricsPosition,preferences.videoFit])
 useLayoutEffect(()=>{
  Array.from(el('view').children).forEach((e,i)=>(e as HTMLElement).style.setProperty('--i',String(i)))
  reveal()
 },[page,detail,tab])
 useEffect(()=>{
  if(!p.message)return
  notify(v=>[p.message,...v.filter(m=>m!==p.message)].slice(0,20))
  el('toast').textContent=p.message;el('toast').classList.toggle('show',alerts)
  const t=setTimeout(()=>{el('toast').classList.remove('show');p.setMessage('')},3600)
  return()=>clearTimeout(t)
 },[p.message])
 useEffect(()=>{
  each('title',e=>{const title=track?.title||'HiKibi Box';if(e.textContent!==title)e.textContent=title})
  each('artist',e=>{const signature=track?.id+'|'+track?.artist;if(e.dataset.artistSignature===signature)return;e.dataset.artistSignature=signature;delete e.dataset.a;e.replaceChildren();if(!track){e.textContent='Elige una canción';return}artistList(track).forEach((a,i)=>{if(i)e.append(document.createTextNode(', '));const button=document.createElement('button');button.className='pc13-artist-link';button.textContent=a.name;button.onclick=event=>{event.stopPropagation();artist(a.name,a.id)};e.append(button)})})
  each('cv',e=>{const source=track?.cover||'';if(e.dataset.coverSource!==source){e.dataset.coverSource=source;e.style.background=source?'url('+JSON.stringify(source)+') center/contain no-repeat':''}})
  document.documentElement.style.setProperty('--h',String(currentId.split('').reduce((a,c)=>a+c.charCodeAt(0),0)%360))
 },[track?.title,track?.artist,track?.cover,track?.catalogId,currentId])
 useEffect(()=>{
  document.body.classList.toggle('pl-on',p.playing&&!status)
  each('pp',e=>{e.dataset.s=status?'load':p.playing?'pause':'play';e.innerHTML=status?spin():I(p.playing?'pause':'play',1);e.ariaLabel=status?'Cargando':p.playing?'Pausar':'Reproducir'})
  each('shuf',e=>e.setAttribute('aria-pressed',String(p.shuffle)))
  each('rep',e=>{e.setAttribute('aria-pressed',String(p.repeat!=='off'));e.innerHTML=I(p.repeat==='one'?'rep1':'rep')})
  const volume=document.querySelector<HTMLInputElement>('[data-a=vol]')!;volume.value=String(p.volume);volume.style.setProperty('--p',p.volume*100+'%')
 },[status,p.playing,p.shuffle,p.repeat,p.volume])
 useEffect(()=>{
  const d=p.duration||track?.duration||0
  if(document.hidden)return;
  each('cur',e=>e.textContent=clock(p.time));each('dur',e=>e.textContent=clock(d))
  each('seek',e=>{Object.assign(e,{max:d,value:p.time});e.style.setProperty('--p',p.time/(d||1)*100+'%')})
  if(mode!=='video'||!p.expanded)return

 },[p.time,p.duration,p.lyricLines,mode,p.expanded])
 useEffect(()=>{
  const change=(e:Event)=>{const b=e.target as HTMLInputElement
   if(b.dataset.a==='seek')api.current.seek(+b.value)
   if(b.dataset.a==='vol')api.current.setVolume(+b.value)
  }
  const outside=(e:PointerEvent)=>{
   const node=e.target as Element;
   if(!node.closest('#mn,#np,[data-row-menu],[data-a=mn],[data-a=bell]'))setPopup(v=>v==='menu'||v==='bell'?'':v);
   if(!node.closest('#queue,[data-a=que]'))api.current.setQueueOpen(false)
  };
  document.addEventListener('pointerdown',outside,true);
  const click=(e:MouseEvent)=>{
   const b=(e.target as Element).closest<HTMLElement>('[data-a],.soc a')
   if(!(e.target as Element).closest('#mn,#np,[data-row-menu],[data-a=mn],[data-a=bell],dialog'))setPopup(v=>v==='menu'||v==='bell'?'':v)
   if(!e.composedPath().includes(el('queue'))&&!(e.target as Element).closest('[data-a=que],#mn'))p.setQueueOpen(false)
   if(!b)return
   const a=api.current,v=b.dataset.v||''
   if(b.matches('.soc a')){if(b.getAttribute('href')?.includes('discord.gg/')){e.preventDefault();openServer()}return}
   switch(b.dataset.a){
    case 'go':go(v);break
    case 'bell':setPopup(x=>x==='bell'?'':'bell');break
    case 'prev':a.advance(-1);break
    case 'next':a.advance(1);break
    case 'tog':if(a.track||a.catalogPending)a.toggle();else if(a.queue.length)a.startSession();else input.focus();break
    case 'shuf':a.setShuffle(x=>!x);break
    case 'rep':a.setRepeat(r=>r==='off'?'all':r==='all'?'one':'off');break
    case 'mn':menu(a.track,b);break
    case 'que':a.setQueueOpen(x=>!x);break
    case 'imm':case 'unmini':setMiniLyrics(false);void compact(false).then(()=>a.expanded?a.closeExpanded():a.openExpanded()).catch(()=>a.setMessage('No se pudo ampliar la ventana'));break
    case 'mini':void (async()=>{if(a.expanded)await a.closeExpanded();setMiniLyrics(false);await compact(true)})().catch(()=>a.setMessage('Ventana flotante disponible solo dentro de la aplicación'));break
    case 'xmini':setMiniLyrics(false);void compact(false).catch(()=>a.setMessage('No se pudo restaurar la ventana'));break
    case 'mode':setMode(v);break
    case 'artc':if(a.track){e.stopPropagation();chooseArtist(a.track)}break
    case 'minilyrics':setMiniLyrics(x=>!x);break
   }
  }
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setPopup('');setSel([]);p.setQueueOpen(false)}
   if(e.ctrlKey&&e.key.toLowerCase()==='k'){e.preventDefault();input.focus();input.select()}}
  document.addEventListener('click',click);document.addEventListener('input',change);document.addEventListener('keydown',key)
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('click',click);document.removeEventListener('input',change);document.removeEventListener('keydown',key)}
 },[])
 useEffect(()=>{if(document.body.classList.contains('mini'))void compact(true,miniLyrics).catch(()=>p.setMessage('No se pudo ajustar la ventana'))},[miniLyrics])
 const press=useRef(0),held=useRef(false)
 function reorder(from:number,to:number){
  if(!playlist||to<0||to>=playlist.trackIds.length)return
  p.updatePlaylists(playlists.map(x=>x.id===detail?{...x,trackIds:moveItem(x.trackIds,from,to)}:x))
 }
 function rows(xs:Track[]){
  if(!xs.length)return <p className="sub">Todavía no hay canciones.</p>
  return xs.map((t,k)=><div key={t.id} data-id={t.id} draggable={page==='playlist'} onDragStart={()=>{p.dragged.current=k;clearTimeout(press.current)}} onDragOver={e=>{if(page==='playlist')e.preventDefault()}} onDrop={()=>{if(page==='playlist')reorder(p.dragged.current,k)}} role="button" tabIndex={0} className={'row'+(currentId===t.id?' on':'')+(sel.some(x=>x.id===t.id)?' sl':'')}
   onPointerDown={e=>{held.current=false;if(e.button===0&&!(e.target as Element).closest('button'))press.current=window.setTimeout(()=>{held.current=true;toggleSelect(t)},550)}}
   onPointerLeave={()=>clearTimeout(press.current)} onPointerUp={()=>clearTimeout(press.current)} onContextMenu={e=>{e.preventDefault();menu(t,e.currentTarget)}}
   onKeyDown={e=>{if(e.key==='Enter'&&e.target===e.currentTarget)play(t)}} onClick={e=>{if(!(e.target as Element).closest('button')&&!held.current)(sel.length?toggleSelect(t):play(t))}}>
    <span className="n" title={page==="playlist"?"Arrastra para ordenar":undefined}>{k+1}</span>{cover(t,'',k*51)}
    <div className="t"><b>{t.title}</b><small className="lnk">{artistList(t).map((a,i)=><button key={i} onClick={()=>artist(a.name,a.id)}>{i?', ':''}{a.name}</button>)}</small></div>
    <span className="al">{t.album}</span><span className="du">{clock(t.duration||0)}</span>
    <button className={'ib '+(favorites.includes(t.id)?'f':'')} aria-label="Favorito" onClick={()=>p.songActions.onLike(t)}>{icon('heart',favorites.includes(t.id))}</button>
    <button className={'ib '+(downloads[t.id]==='done'?'ok':'')} aria-label={downloads[t.id]==='done'?'Quitar descarga':'Descargar'} onClick={()=>download(t)}>{downloads[t.id]==='busy'?<span dangerouslySetInnerHTML={{__html:spin()}}/>:icon(downloads[t.id]==='done'?'dlok':'dl')}</button>
    <button className="ib" data-row-menu="" aria-label="Más opciones" onClick={e=>menu(t,e.currentTarget)}>{icon('dots')}</button>
  </div>)
 }
 function shelf(title:string,xs:Track[]){
  return !!xs.length&&<div><h2>{title}</h2><div className="shelf">{xs.slice(0,36).map((t,i)=><button key={t.id} className="card" onClick={()=>play(t)} onContextMenu={e=>{e.preventDefault();menu(t,e.currentTarget)}}>{cover(t,'',i*61)}<b>{t.title}</b><small>{t.artist}</small></button>)}</div></div>
 }
 function pill(text:string,fn:()=>void,on=false){return <button className={'pill'+(on?' active':'')} onClick={fn}>{text}</button>}
 function ib(key:string,label:string,fn:()=>void){return <button className="ib" title={label} aria-label={label} onClick={fn}>{icon(key)}</button>}
 const matches=useMemo(()=>{
   if(page!=='buscar')return []
   if(inLyrics){
     const key=fold(query)
     return queue.filter(t=>(t.id===currentId?p.lyricLines:t.lyrics||[]).some(l=>fold(l.text).includes(key)))
   }
   const pool=scope==='favorites'?get(favorites):scope==='offline'?queue.filter(t=>downloads[t.id]==='done'):queue
   const local=ranked(pool,query)
   const items=scope==='all'?ranked(loadedQuery===query?[...local,...results]:local,query,true):local
   if(order==='short')items.sort((a,b)=>(a.duration||Infinity)-(b.duration||Infinity))
   if(order==='artist')items.sort((a,b)=>a.artist.localeCompare(b.artist,'es'))
   return items
 },[page,scope,order,query,loadedQuery,queue,results,favorites,downloads,inLyrics,currentId,p.lyricLines])
 const [crop,setCrop]=useState<File>()

 function view(){
  const home=list([...picks.today,...discover]).filter(t=>!taste.excluded.includes(t.id))
  switch(page){
   case 'inicio':return <>
    <div className="home18"><div><small>HIKIBI BOX</small><h1>Tu música</h1></div><button onClick={()=>go('ajustes')}>Personalizar</button></div>
    <div className="s16-tabs">{['Para ti','Recientes','Favoritos','Descubrir'].map(k=><button key={k} aria-pressed={homeTab===k} onClick={()=>homeFilter(k)}>{k}</button>)}</div>
    {homeTab!=='Para ti'?<section><h1>{homeTab}</h1>{rows(homeTab==='Recientes'?picks.recent:homeTab==='Favoritos'?get(favorites):picks.fresh.length?picks.fresh:discover)}</section>:<>
    {studio.feature&&preferences.showDiscovery&&<section className="s16-feature">
     <div className="s16-copy">
      <strong>{picks.recent.length?'VOLVER A ESCUCHAR':'SELECCIÓN PERSONAL'}</strong>
      <h1>{(picks.recent[0]||home[0])?.title||'Descubre tu música'}</h1>
      <p>{(picks.recent[0]||home[0])?.artist||'Empieza con una canción o un artista'}</p>
      <div><button onClick={()=>play(picks.recent[0]||home[0])}>{icon('play')}{home.length||picks.recent.length?'Reproducir':'Buscar'}</button>
      {!!home.length&&<button onClick={()=>mix(home,true)}>{icon('shuf')}Mi mix</button>}</div>
     </div>
     <div className="s16-art">{(picks.recent[0]||home[0])?.cover?cover(picks.recent[0]||home[0]):<img alt="" src="/branding/hikibi-logo.svg"/>}</div>
    </section>}
    {studio.quick&&<div className="s16-quick">{list([...picks.recent,...get(favorites),...home]).slice(0,6).map(t=><button key={t.id} onClick={()=>play(t)} onContextMenu={e=>{e.preventDefault();menu(t,e.currentTarget)}}>{cover(t)}<span><b>{t.title}</b><small>{t.artist}</small></span></button>)}</div>
    }
    {preferences.showMixes&&<Suspense><Mixes songs={home} taste={taste} name={profile.name} onPlay={ids=>mix(ids.flatMap(id=>home.filter(t=>t.id===id)))}/></Suspense>}
    {shelf('Recomendados para ti',home)}{shelf('Escuchado recientemente',picks.recent)}{shelf('Populares ahora',discover)}
    {shelf('Descubre algo nuevo',picks.fresh.length?picks.fresh:discover.slice(4))}{shelf('Para concentrarte',picks.mixes[2]?.length?picks.mixes[2]:discover.slice(2))}
    {shelf('Más escuchadas',picks.most)}{shelf('Marcadores rápidos',picks.bookmarks)}
    {!online&&<p className="sub">Sin conexión · Tu música descargada sigue disponible.</p>}
    {!home.length&&finding&&online&&<Skeleton/>}{!home.length&&!finding&&online&&<p className="sub">Busca una canción o un artista para empezar.</p>}
   </>}</>
   case 'buscar':return <><h1>Resultados</h1>
    <div className="s16-tabs">{[['all','Todo'],['local','Biblioteca'],['favorites','Favoritos'],['offline','Descargas'],['lyrics','En tus letras']].map(([k,name])=>
     <button key={k} aria-pressed={scope===k} onClick={()=>{setScope(k);setInLyrics(k==='lyrics')}}>{name}</button>)}
     {!inLyrics&&<select aria-label="Ordenar resultados" value={order} onChange={e=>setOrder(e.target.value)}>
      <option value="rank">Relevancia</option><option value="artist">Artista A–Z</option><option value="short">Duración</option>
     </select>}
    </div>
    <p className="s16-hint">{inLyrics?'Busca en las letras guardadas y en la canción actual.':'Filtra con artista:, canción: o álbum:'}</p>
    <p role="status" className="s16-hint">{matches.length} resultados para «{query}» {busy?' · Consultando catálogo…':''}</p>
    {error&&scope==='all'&&<div className="s16-tabs">Catálogo sin conexión. {pill('Reintentar',()=>bump(n=>n+1))}</div>}
    {busy&&online&&<Skeleton/>}{!online&&!matches.length&&<div className='h17-offline'><Skeleton count={3}/></div>}{!online&&<p>Sin conexión · Resultados de tu biblioteca</p>}
    {!!matches.length&&rows(matches)}
    {!matches.length&&!busy&&<p className="sub">Prueba con menos palabras o cambia el filtro.</p>}</>
   case 'biblioteca':return <>
    <div className="between"><h1>Biblioteca</h1><div>{ib("share","Compartir e importar enlaces",()=>go("social"))}{ib('link','Importar música',()=>{setImportReady(true);p.setImportOpen(true)})}{ib('plus','Crear playlist',()=>makePlaylist())}</div></div>
    <div className="opts tabs">{[['pl','Playlists'],['songs','Canciones'],['albums','Álbumes'],['history','Historial']].map(([k,v])=><button key={k} className={'pill '+(tab===k?'active':'')} onClick={()=>setTab(k)}>{v}</button>)}</div>
    {tab==='pl'?<div className="lib">
     <button className="pc2" onClick={()=>go('favoritos')}><div className="cv hc">{icon('heart',true)}</div><div><b>Favoritos</b><small>Playlist · {favorites.length} canciones</small></div></button>
     {playlists.map(x=><button key={x.id} className="pc2" onClick={()=>go('playlist',x.id)}>{cover(x.cover?x:byId.get(x.trackIds[0]))}<div><b>{x.name}</b><small>Playlist · {x.trackIds.length} canciones</small></div></button>)}
    </div>:tab==='albums'?<div className="grid">{[...new Set(queue.map(t=>t.album))].map(a=>{const t=queue.find(t=>t.album===a);return <button className="card" key={a} onClick={()=>go('album',a)}>{cover(t)}<b>{a}</b><small>{t?.artist}</small></button>})}</div>:rows(tab==='songs'?queue:list(taste.history.slice().reverse().flatMap(h=>get([h.id]))))}
   </>
   case 'playlist':case 'album':case 'favoritos':return <>
    {pill('Biblioteca',()=>go('biblioteca'))}
    <div className="collection"><div style={{width:160,flex:'none'}}>{page==='favoritos'?<div className="cv hc">{icon('heart',true)}</div>:cover(playlist?.cover?playlist:tracks[0])}</div>
     <div><h1>{playlist?.name||(page==='favoritos'?'Favoritos':detail)}</h1><p className="sub">{descriptions[detail]&&descriptions[detail]+" · "}{tracks.length} canciones</p>
      <div className="pc-playlist-actions"><button className="btn" disabled={!tracks.length} onClick={()=>mix(tracks)}>{icon('play',true)}Reproducir</button>
      {ib('shuf','Aleatorio',()=>mix(tracks,true))}
      {playlist&&ib('dots','Opciones de playlist',()=>setPopup('playlist-menu'))}</div>
     </div></div>{rows(tracks)}</>
   case 'descargas':return <><h1>Descargas</h1><p className="sub tabs">{queue.filter(t=>downloads[t.id]==='done').length} canciones disponibles sin conexión</p>{queue.some(t=>downloads[t.id]==='done')&&<><h2>Descargadas</h2>{rows(queue.filter(t=>downloads[t.id]==='done'))}</>}{shelf("Descargas recomendadas",home.filter(t=>!downloads[t.id]))}{rows(queue.filter(t=>downloads[t.id]!=='done'))}</>
   case 'artistas':case 'artista':{
    const following=mergeArtists([...taste.artists.map(name=>({name,id:''})),...followed])
    const pool=[...queue,...discover,...results].flatMap(t=>t.credits||[])
    const suggestions=[...new Map(pool.filter(x=>!following.some(f=>f.id?f.id===x.id:f.name===x.name)).map(x=>[x.id,x])).values()]
    for(const name of artists)if(!pool.some(x=>x.name===name)&&!taste.artists.includes(name))suggestions.push({name,id:''})
    return <Suspense fallback={<Skeleton/>}><Artists key={page+(person?.id||detail)} person={page==='artista'?person:undefined} following={following} suggestions={suggestions} loading={finding&&online} visit={a=>artist(a.name,a.id,a.photo)} back={()=>go('artistas')} follow={follow} rows={rows} convert={p.asTrack}/></Suspense>
   }
   case 'social':case 'perfil':return <Suspense><Profile p={p} social={page==='social'}/></Suspense>
   case 'ajustes':return <SettingsDialog embedded onClose={()=>go('inicio')} onThemes={()=>p.setThemesOpen(true)} onProfile={()=>go('perfil')} light={p.themeLight} onLight={p.setLight} motion={p.motion} onMotion={p.setMotion} font={p.font} onFont={v=>{enableFont(true);p.setFont(v)}} lyricsFont={p.lyricsFont} onLyricsFont={v=>{enableLyrics(true);p.setLyricsFont(v)}} preferences={preferences} onPreferences={p.setPreferences} volume={p.volume} onVolume={p.setVolume} onClearCache={clearMusicCache} onShortcuts={()=>p.setShortcuts(true)}/>
  }
 }
 function action(key:string,label:string,fn:()=>void){return <button onClick={()=>{setPopup('');fn()}}>{icon(key)}{label}</button>}
 const share=async(t:Track)=>{
  const link=t.catalogId?.startsWith('yt:')?'https://www.youtube.com/watch?v='+t.catalogId.slice(3):t.catalogId?.startsWith('sc:')?'https://api.soundcloud.com/tracks/'+t.catalogId.slice(3):''
  try{await navigator.clipboard.writeText(t.title+' · '+t.artist+' '+link);p.setMessage('Copiado al portapapeles')}catch{p.setMessage('No se pudo copiar')}
 }
 const showTimedLines=miniLyrics||(mode==='video'&&p.expanded);
 const [activeIndex,setActiveIndex]=useState(-1);
 useEffect(()=>{
  if(!showTimedLines||!p.lyricLines.length){setActiveIndex(-1);return}
  const media=p.audio.current,lines=p.lyricLines,offset=p.lyricPrefs.offset;
  let timer=0,last=-2;
  const update=()=>{
   clearTimeout(timer);
   if(document.hidden)return;
   const time=(media?.currentTime??api.current.time)+offset;
   let low=0,high=lines.length;
   while(low<high){const mid=(low+high)>>>1;if(lines[mid].time<=time)low=mid+1;else high=mid}
   if(last!==low-1){last=low-1;setActiveIndex(last)}
   if(p.playing&&low<lines.length){
    const delay=(lines[low].time-time)*1000/(media?.playbackRate||1);
    timer=window.setTimeout(update,Math.min(500,Math.max(24,delay)))
   }
  };
  update();media?.addEventListener('seeked',update);document.addEventListener('visibilitychange',update);
  return()=>{clearTimeout(timer);media?.removeEventListener('seeked',update);document.removeEventListener('visibilitychange',update)}
 },[showTimedLines,p.lyricLines,p.lyricPrefs.offset,p.playing,currentId,p.deckIndex]);
 const lyricAt=(i:number)=>i>=0&&p.lyricLines[i]?{id:currentId+'-'+i,text:p.lyricLines[i].text}:null;
 const lyricProps={previous:lyricAt(activeIndex-1),current:lyricAt(activeIndex),next:lyricAt(activeIndex+1),unavailable:!p.lyricLines.length,resetKey:currentId};
 useEffect(()=>{if(mode!=='video'||!p.expanded)return;const root=el('imm');let timer:number;const hide=()=>{window.clearTimeout(timer);root.classList.remove('pc10-controls-visible')};const schedule=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>{if(!root.querySelector('.bar:hover,.meta:hover,.bar:focus-within,.meta:focus-within'))hide()},2500)};const show=()=>{root.classList.add('pc10-controls-visible');schedule()};root.addEventListener('pointermove',show);root.addEventListener('focusin',show);root.addEventListener('focusout',schedule);root.addEventListener('pointerleave',hide);show();return()=>{hide();root.removeEventListener('pointermove',show);root.removeEventListener('focusin',show);root.removeEventListener('focusout',schedule);root.removeEventListener('pointerleave',hide)}},[mode,p.expanded]);
 const content=useMemo(view,[finding,online,studio,homeTab,matches,scope,order,p.font,p.lyricsFont,p.volume,page,tab,detail,results,query,busy,error,discover,currentId,queue,sel,downloads,favorites,taste,playlists,profile,alerts,p.motion,p.playing,preferences,inLyrics,descriptions,person,followed])
 const [welcomeName,setWelcomeName]=useState('')
 const needsName=welcome&&(!profile.name.trim()||profile.name==='Invitado')
 useEffect(()=>{el('wel').classList.toggle('on',needsName)},[needsName])
 useEffect(()=>{
  el('mn').style.left=pos[0]+'px';el('mn').style.top=pos[1]+'px'
 },[pos])

 return <>
 {!welcome&&p.motion&&<SplashScreen targetSelector="#lg" onComplete={()=>setWelcome(true)}/>}
 {p.mediaNodes}
 {mode==='video'&&p.expanded&&portal('video-player',<VideoPanel key={currentId} track={track} playing={p.playing} clock={()=>p.audio.current?.currentTime??p.time}/>)}
 {miniLyrics&&portal('mini-lyrics',<FloatingLyrics {...lyricProps}/>)}
 
 {importReady&&<Suspense><ImportJob showProgress={page==='biblioteca'||page==='playlist'} open={p.importOpen} provider={preferences.provider} onClose={()=>p.setImportOpen(false)} onOpen={()=>p.setImportOpen(true)} onSave={(name,items)=>{
   const songs=items.map(p.asTrack)
   p.setQueue(old=>list([...old,...songs]))
   p.updatePlaylists([...playlists,{id:crypto.randomUUID(),name,trackIds:songs.map(t=>t.id)}])
   p.setMessage('Playlist importada · '+name)
 }}/></Suspense>}
 {portal('nav',Object.keys(T).map(k=><button key={k} className={'nb '+(k===page||(page==='artista'&&k==='artistas')||(['playlist','album','favoritos','importar'].includes(page)&&k==='biblioteca')?'on':'')} data-a="go" data-v={k} title={NM[k]} aria-label={NM[k]}>{icon(T[k])}<span>{NM[k]}</span></button>))}
 {portal('view',content)}
 {portal('wel',needsName&&<form className="wb" onSubmit={e=>{e.preventDefault();const n=welcomeName.trim();if(n.length>=3)p.saveProfile({name:n,photo:profile.photo||''})}}><img className="lg2" src="/branding/logo-espiral-blanco-transparente.png" alt=""/><h1>Bienvenido a HiKibi <span className="pl">Box</span></h1><p className="sub">Tu música. Tu espacio.</p><input aria-label="Nombre de usuario" value={welcomeName} onChange={e=>setWelcomeName(e.target.value)} required minLength={3} maxLength={32} placeholder="Nombre de usuario"/><button className="btn" disabled={welcomeName.trim().length<3}>Continuar</button></form>)}

 {portal('np',popup==='bell'&&<><header className="pc11-notice-head"><span>Notificaciones <em>{notices.filter(n=>!readNotices.includes(n)).length}</em></span><span>{ib('checks','Marcar todo como leído',()=>markNotices(notices))}{ib('trash','Borrar todo',()=>{notify([]);markNotices([])})}</span></header>{notices.length?notices.map(n=><div key={n} className={'nb2 '+(readNotices.includes(n)?'rd':'')}><button className="pc11-notice-main" onClick={()=>{markNotices(xs=>[...new Set([...xs,n])]);setNoticeDetail(n);setPopup('')}}><span className="ni">{icon('bell')}</span><span className="nt"><b>{n}</b></span></button><span className="na">{!readNotices.includes(n)&&ib('ok','Marcar como leída',()=>markNotices(xs=>[...xs,n]))}{ib('x','Borrar',()=>notify(xs=>xs.filter(x=>x!==n)))}</span></div>):<div className="em">Todo al día</div>}{pill('Novedades',()=>{setPopup('');window.dispatchEvent(new Event('hb-notifications'))})}</>)}
 {noticeDetail&&<SessionDialog title="Notificación" onClose={()=>setNoticeDetail('')}><div className="ntd"><div className="ntc">{icon('bell')}</div><p className="bubble">{noticeDetail}</p><div className="ntb">{pill('Borrar',()=>{notify(xs=>xs.filter(x=>x!==noticeDetail));setNoticeDetail('')})}{pill('Cerrar',()=>setNoticeDetail(''))}</div></div></SessionDialog>}
 {portal('mn',popup==='menu'&&target&&<>
  {!playerMenu&&action('next','Reproducir a continuación',()=>{p.remember(target);p.setUpNext(xs=>[target.id,...xs])})}
  {playerMenu?action('que','Fila de reproducción',()=>p.setQueueOpen(true)):action('que','Añadir a la fila',()=>p.songActions.onQueue(target))}
  {action('heart',favorites.includes(target.id)?'Quitar de favoritos':'Guardar en favoritos',()=>p.songActions.onLike(target))}
  {action('plus','Añadir a playlist',()=>setPopup('add'))}
  {action('dl',downloads[target.id]==='done'?'Quitar descarga':'Descargar',()=>download(target))}
  {action('share','Copiar enlace de HiKibi',()=>void sendMix(target.title,[target],p.setMessage))}{action('share','Copiar enlace original',()=>share(target))}
  {action('mic','Ir al artista',()=>chooseArtist(target))}
  {!playerMenu&&action('checks','Seleccionar',()=>toggleSelect(target))}
  {action('clock','Temporizador',()=>p.setSleepOpen(true))}
  {!playerMenu&&action('lyr','Letras y karaoke',()=>setPopup('lyrics'))}
  
  {page==='playlist'&&playlist&&<>{action('prev','Subir',()=>{const i=playlist.trackIds.indexOf(target.id);reorder(i,i-1)})}{action('next','Bajar',()=>{const i=playlist.trackIds.indexOf(target.id);reorder(i,i+1)})}</>}
  {playlist&&action('trash','Quitar de esta playlist',()=>p.updatePlaylists(playlists.map(x=>x===playlist?{...x,trackIds:x.trackIds.filter(k=>k!==target.id)}:x)))}
  {target.id===currentId&&<>{!playerMenu&&action('edit','Cambiar portada',()=>p.coverInput.current?.click())}{action('trash','Quitar de biblioteca',()=>setPopup('remove'))}</>}
 </>)}
 {portal('selbar',!!sel.length&&<><b>{sel.length}</b>{playlist&&ib('trash','Quitar selección de la playlist',()=>{p.updatePlaylists(playlists.map(x=>x.id===detail?{...x,trackIds:x.trackIds.filter(id=>!sel.some(t=>t.id===id))}:x));setSel([])})}{ib('que','Añadir a la fila',()=>{sel.forEach(p.songActions.onQueue);setSel([])})}{ib('plus','Añadir a playlist',()=>setPopup('add'))}{ib('dl','Descargar',async()=>{for(let i=0;i<sel.length;i+=3)await Promise.all(sel.slice(i,i+3).filter(t=>!downloads[t.id]).map(download));setSel([])})}{ib('x','Cancelar',()=>setSel([]))}</>)}
 {portal('queue',p.queueOpen&&<QueuePanel player={p} byId={byId} play={play} cover={cover}/>)}
 {popup==='add'&&<SessionDialog title="Añadir a playlist" onClose={()=>setPopup('')}>{playlists.map(x=><button className="pill" key={x.id} onClick={()=>addTo(x.id)}>{x.name}</button>)}{pill('Nueva playlist',()=>{setEditing('add');setDescription('');setName('');setPopup('name')})}</SessionDialog>}
 {popup==='playlist-menu'&&playlist&&<SessionDialog title="Opciones de playlist" onClose={()=>setPopup('')}>{pill('Compartir en Discord',()=>{setPopup('');void sendMix(playlist.name,tracks,p.setMessage)})}{pill('Editar playlist',()=>makePlaylist(detail))}{pill('Seleccionar',()=>{setSel(tracks);setPopup('')})}{pill('Eliminar playlist',()=>setPopup('delete'))}</SessionDialog>}
 {popup==='name'&&<SessionDialog title="Playlist" onClose={()=>setPopup('')}><form onSubmit={e=>{
   e.preventDefault();if(!name.trim())return
   const newId=editing&&editing!=='add'?editing:crypto.randomUUID()
   describe(v=>({...v,[newId]:description}))
   const songs=editing==='add'?(sel.length?sel:target?[target]:[]):[]
   songs.forEach(p.remember)
   p.updatePlaylists(editing&&editing!=='add'?playlists.map(x=>x.id===editing?{...x,name:name.trim()}:x):[...playlists,{id:newId,name:name.trim(),trackIds:songs.map(t=>t.id)}])
   setSel([]);setPopup('')
  }}><input className="txi" maxLength={60} autoFocus required placeholder="Nombre de playlist" value={name} onChange={e=>setName(e.target.value)}/><input className="txi" value={description} placeholder="Descripción" maxLength={240} onChange={e=>setDescription(e.target.value)}/>{editing&&editing!=='add'&&<div className="pc-playlist-actions"><label className="pill">Portada<input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{setCrop(e.target.files?.[0]);setPopup('')}}/></label>{playlist?.cover&&<button type="button" className="pill" onClick={()=>p.updatePlaylists(playlists.map(x=>x.id===editing?{...x,cover:undefined}:x))}>Restablecer portada</button>}</div>}<button className="btn">Guardar</button></form></SessionDialog>}
 {popup==='forget'&&target&&<SessionDialog title="¿Quitar descarga?" onClose={()=>setPopup('')}><p>{target.title} seguirá en tu biblioteca. Para escucharla volverás a necesitar conexión.</p>{pill('Cancelar',()=>setPopup(''))}{pill('Quitar descarga',async()=>{
    setPopup('')
    try{await invoke('forget_download',{id:target.catalogId});setDownloads(xs=>({...xs,[target.id]:''}));p.setMessage('Descarga eliminada')}
    catch{p.setMessage('No se pudo quitar la descarga. Comprueba si está en uso.')}
 })}</SessionDialog>}
 {['remove','delete'].includes(popup)&&<SessionDialog title={popup==='remove'?'¿Quitar la canción?':'¿Eliminar esta playlist?'} onClose={()=>setPopup('')}>{pill('Cancelar',()=>setPopup(''))}{pill('Confirmar',()=>{if(popup==='remove')p.remove();else{p.updatePlaylists(playlists.filter(x=>x.id!==detail));go('biblioteca')}setPopup('')})}</SessionDialog>}
 {popup==='artists'&&<SessionDialog title="Seleccionar artista" onClose={()=>setPopup('')}>{artistChoices.map(a=><button className="pill" key={a.name} onClick={()=>{setPopup('');artist(a.name,a.id)}}>{a.name}</button>)}</SessionDialog>}
 {popup==='lyrics'&&<SessionDialog title="Letras y karaoke" onClose={()=>setPopup('')}>{p.lyricTools()}</SessionDialog>}
 {mode==='video'&&p.expanded&&createPortal(<div className='h17-overlay'><VideoLyricOverlay {...lyricProps}/></div>,el('imm'))}
 {mode==='lyrics'&&p.expanded&&portal('ly',<Suspense><Lyrics key={currentId} playbackClock={()=>p.audio.current?.currentTime||0} running={p.playing} currentTime={p.time} lines={p.lyricLines} offset={p.lyricPrefs.offset} custom={p.lyricPrefs.custom} translations={p.translation.texts} plain={p.automaticLyrics.plain} status={p.automaticLyrics.status} onRetry={p.automaticLyrics.retry} onSeek={p.seek}/></Suspense>)}
 <Suspense><Extras p={p} onProfile={()=>go('perfil')} enableFont={()=>enableFont(true)} enableLyrics={()=>enableLyrics(true)} crop={crop} onCrop={url=>{if(url)p.updatePlaylists(playlists.map(x=>x.id===detail?{...x,cover:url}:x));setCrop(undefined)}}/></Suspense>
 </>
}