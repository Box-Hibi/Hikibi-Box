import {bestCover} from './coverQuality';
import {trackGain,initialGain} from './normalization';
import { useMemo, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import {useOfficialArtwork,PlayerArtwork} from './officialArtwork';
import {useHlsDeck} from './useHlsDeck';
import {usePlayerPreferences} from './playerPreferences';
import {clearMusicCache,searchCatalog} from './catalog';
import {useBoxThemes} from './useBoxThemes';
import {themeVariables} from './boxTheme';
import LyricsTools from './LyricsTools';
import {useLyricsPreferences} from './lyricsPreferences';
import {useLyricsTranslation, languages} from './lyricsTranslation';
import { nextIndex } from './playback';
import type { RepeatMode, LyricLine } from './playback';
import { setNativeFullscreen } from './audioProvider';
import { resolveCatalogAudio } from './catalog';
import type { CatalogTrack } from './catalog';
import { fonts, validFont } from './typography';
import type { FontChoice } from './typography';

import {readTaste,recordListen,recommendations,moveItem} from './musicTaste';import type {SongActions} from './TrackActions';
import { readSongs, readPlaylists, saveSongs } from './LibraryPanel';
import type { Playlist } from './LibraryPanel';
import { prepareLyrics, useAutomaticLyrics } from './automaticLyrics';
import { useLocalProfile } from './Profile';

export type Track = import('./catalog').MusicInfo & { artists?:string[]; id: string; title: string; artist: string; album: string; src: string; color: string; cover?: string; lyrics?: LyricLine[]; local?: boolean; catalogId?: string; duration?: number; codec?: string; bitrate?: number; streamType?: 'hls'|'direct' };
const clock = (n: number) => `${Math.floor((Number.isFinite(n) ? n : 0) / 60)}:${String(Math.floor((Number.isFinite(n) ? n : 0) % 60)).padStart(2, '0')}`;
function saved<T>(key: string, fallback: T): T { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } }

export function usePlayer() {
  const { profile, save: saveProfile } = useLocalProfile();
  const [profileOpen, setProfileOpen] = useState(false);
  const audio = useRef<HTMLAudioElement|null>(null);
  const decks=useRef<(HTMLAudioElement|null)[]>([null,null]);
  const [deckIndex,setDeckIndex]=useState(0);const deckIndexRef=useRef(0);
  const [deckSources,setDeckSources]=useState<{url:string;streamType?:'direct'|'hls';revision?:number}[]>([{url:''},{url:''}]);
  const fade=useRef<{outgoing:HTMLAudioElement;incoming:HTMLAudioElement;seconds:number;timer?:number}|null>(null);
  const [preloadRevision,setPreloadRevision]=useState(0);
  const gains=useRef([1,1]);const [gainStatus,setGainStatus]=useState('');
  const masterVolume=useRef(.8);const autoTransition=useRef('');const preloadGeneration=useRef(0);
  const mediaError=useRef<()=>void>(()=>{});
  function finishFade(){const f=fade.current;if(f){if(f.timer)cancelAnimationFrame(f.timer);f.outgoing.pause();f.outgoing.volume=0;f.incoming.volume=masterVolume.current*gains.current[decks.current.indexOf(f.incoming)];fade.current=null;setPreloadRevision(n=>n+1);}}
  function startFade(){const f=fade.current;if(!f)return;if(f.outgoing.paused||f.seconds<=0){finishFade();return;}if(f.timer)return;const start=performance.now();const tick=()=>{if(fade.current!==f)return;const progress=Math.min(1,(performance.now()-start)/(f.seconds*1000));f.outgoing.volume=masterVolume.current*gains.current[decks.current.indexOf(f.outgoing)]*Math.cos(progress*Math.PI/2);f.incoming.volume=masterVolume.current*gains.current[decks.current.indexOf(f.incoming)]*Math.sin(progress*Math.PI/2);if(progress>=1)finishFade();else f.timer=requestAnimationFrame(tick);};tick();}
  function setDeckSource(index:number,url:string,streamType?:'direct'|'hls'){const failed=decks.current[index]?.dataset.failed==='true';setDeckSources(previous=>!failed&&previous[index].url===url&&previous[index].streamType===streamType?previous:previous.map((item,i)=>i===index?{url,streamType,revision:failed?Date.now():undefined}:item));}

  const urls = useRef<string[]>([]);
  const coverInput = useRef<HTMLInputElement>(null);
  const expandedPanel = useRef<HTMLDivElement>(null);
  const menuPanel = useRef<HTMLDivElement>(null);
  const expandTrigger = useRef<HTMLButtonElement>(null);
  const history = useRef<string[]>([]);const goingBack=useRef(false);const [autoMore,setAutoMore]=useState(()=>localStorage.getItem('hb-auto-more')!=='off');
  const [fillPaused,setFillPaused]=useState<string|null>(null);
  useEffect(()=>{localStorage.setItem('hb-auto-more',autoMore?'on':'off')},[autoMore]);

  const wantsPlay = useRef(false);
  const [taste,setTaste]=useState(readTaste);
  const [upNext,setUpNext]=useState<string[]>([]);const nextRef=useRef(upNext);nextRef.current=upNext;
  const [queueOpen,setQueueOpen]=useState(false);const [importOpen,setImportOpen]=useState(false);
  const [sleepTrack,setSleepTrack]=useState('');
  const [artistProfile,setArtistProfile]=useState('');
  const prepared=useRef<{id:string;url:string;streamType?:'direct'|'hls'}|null>(null);
  const [shortcuts,setShortcuts]=useState(false);const [sleepOpen,setSleepOpen]=useState(false);const [sleepAt,setSleepAt]=useState<number|null>(null);
  const dragged=useRef(-1);const listened=useRef({id:'',seconds:0,last:0,recorded:false});
  useEffect(()=>{const changed=()=>setTaste(readTaste());window.addEventListener('hb-taste-changed',changed);return()=>window.removeEventListener('hb-taste-changed',changed);},[]);
  useEffect(()=>{try{localStorage.setItem('hb-taste-v1',JSON.stringify(taste));}catch{}},[taste]);
  useEffect(()=>{if(!sleepAt)return;const timer=window.setTimeout(()=>{wantsPlay.current=false;finishFade();decks.current.forEach(d=>d?.pause());setSleepAt(null);setMessage('Temporizador terminado. Reproducción detenida.');},Math.max(0,sleepAt-Date.now()));return()=>clearTimeout(timer);},[sleepAt]);
  const [queue, setQueue] = useState<Track[]>(readSongs);
  const [currentId, setCurrentId] = useState('');
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const lastHiddenTick=useRef(-Infinity);
  useEffect(()=>{
    const update=()=>{
      document.documentElement.dataset.background=String(document.hidden);
      lastHiddenTick.current=-Infinity;
      if(!document.hidden&&audio.current)setTime(audio.current.currentTime);
    };
    update();
    document.addEventListener('visibilitychange',update);
    return()=>{document.removeEventListener('visibilitychange',update);delete document.documentElement.dataset.background};
  },[]);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(()=>{
    const value=saved('hb-volume',0.8)
    return Number.isFinite(value)?Math.max(0,Math.min(1,value)):0.8
  });
  useEffect(()=>{
    const persist=()=>{try{localStorage.setItem('hb-volume',JSON.stringify(volume))}catch{}}
    const id=setTimeout(persist,250)
    window.addEventListener('pagehide',persist)
    return()=>{clearTimeout(id);window.removeEventListener('pagehide',persist)}
  },[volume]);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => { const value = saved<unknown>('jv-favorites', []); return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []; });
  const [view, setView] = useState('discover');
  const [font, setFont] = useState<FontChoice>(() => validFont(saved('hb-font', 'outfit')));
  const [lyricsFont, setLyricsFont] = useState<FontChoice>(() => validFont(saved('hb-lyrics-font', 'outfit')));
  const [starting, setStarting] = useState(true);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [catalogPending, setCatalogPending] = useState<string | null>(null);
  const catalogRequest = useRef(0);
  const recovered = useRef(new Map<string,number>());
  const pendingSeek = useRef(0);
  const needsResolve = useRef<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [searchRequest, setSearchRequest] = useState({ query: '', revision: 0 });
  const [playlists, setPlaylists] = useState<Playlist[]>(readPlaylists);
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState(false);
  const themes = useBoxThemes();
  const [preferences,setPreferences]=usePlayerPreferences();
  const [themesOpen,setThemesOpen] = useState(false);
  const [light, setLight] = useState(() => saved<boolean>('jv-light', false) === true);
  const themeLight = themes.theme ? themes.theme.mode === 'light' : light;
  const logo = themeLight ? '/branding/logo-espiral.png' : '/branding/logo-espiral-blanco-transparente.png';
  const [motion, setMotion] = useState(() => saved<boolean>('jv-motion', true) !== false);
  const [message, setMessage] = useState('');
  const track = queue.find(t => t.id === currentId);
  useEffect(()=>{const id=track?.id,source=track?.cover;if(!id||!source)return;let alive=true;void bestCover(source).then(url=>{if(alive&&url&&url!==source)setQueue(items=>items.map(t=>t.id===id&&t.cover===source?{...t,cover:url}:t));});return()=>{alive=false};},[currentId,track?.cover]);
  const officialArt=useOfficialArtwork(track?.cover&&!/ytimg\.com/.test(track.cover)?'':track?.title||'',track?.artist||'',track?.duration||0,true);
  useEffect(()=>{if(track&&officialArt&&track.cover!==officialArt.url)patchTrack(track.id,{cover:officialArt.url});},[currentId,officialArt]);
  const lyricPrefs = useLyricsPreferences(currentId);
  const [translateLyrics,setTranslateLyrics]=useState(false);
  const [translationFrom,setTranslationFrom]=useState('en');
  const [translationTo,setTranslationTo]=useState('es');
  const automaticLyrics = useAutomaticLyrics(track?.title || '', track?.artist || '', duration || track?.duration || 0, !!track && !track.lyrics?.length && !lyricPrefs.custom);
  const lyricLines=lyricPrefs.lines || track?.lyrics || automaticLyrics.lines;
  const translation=useLyricsTranslation(lyricLines,translateLyrics,translationFrom,translationTo);
  function updatePlaylists(next: Playlist[]) {
    try { localStorage.setItem('hb-playlists-v1', JSON.stringify(next)); setPlaylists(next); }
    catch { setMessage('No se pudieron guardar las playlists. Revisa el espacio disponible.'); }
  }
  const savedQueue=useRef<Track[]|undefined>(undefined);
  useEffect(() => { try { saveSongs(queue,savedQueue.current); savedQueue.current=queue; } catch { setMessage('No se pudo guardar la biblioteca en esta computadora.'); } }, [queue]);
  mediaError.current=()=>void handleAudioError();
  const isFavorite = !!track && favorites.includes(track.id);

  useEffect(() => { try { localStorage.setItem('jv-favorites', JSON.stringify(favorites)); localStorage.setItem('jv-light', JSON.stringify(light)); localStorage.setItem('jv-motion', JSON.stringify(motion)); } catch { /* Playback remains available if storage is disabled. */ } }, [favorites, light, motion]);
  useEffect(() => { const timer = window.setTimeout(() => setStarting(false), 2800); return () => clearTimeout(timer); }, []);
  useEffect(() => { try { localStorage.setItem('hb-font', JSON.stringify(font)); localStorage.setItem('hb-lyrics-font', JSON.stringify(lyricsFont)); } catch {} }, [font, lyricsFont]);
  useEffect(() => () => { urls.current.forEach(URL.revokeObjectURL); }, []);
  useEffect(() => { if (track?.catalogId && track.cover) applyCover(track.id, track.cover); }, [currentId, track?.cover]);
  useEffect(()=>{masterVolume.current=volume;if(!fade.current&&audio.current)audio.current.volume=volume*gains.current[deckIndexRef.current];},[volume]);
  useEffect(()=>()=>{finishFade();decks.current.forEach(deck=>deck?.pause());},[]);
  useHlsDeck(0,deckSources[0],decks,audio,mediaError);
  useHlsDeck(1,deckSources[1],decks,audio,mediaError);
  useEffect(()=>{setTime(0);setDuration(0);setPlaying(false);autoTransition.current='';const media=audio.current;if(media&&media.readyState>=1&&(!track?.src||track.streamType==='hls'||media.getAttribute('src')===track.src)){handleMetadata();}},[currentId,track?.src,deckIndex]);
  useEffect(()=>{if(!playing||!currentId)return;const state=listened.current;if(state.id!==currentId){listened.current={id:currentId,seconds:0,last:time,recorded:false};return;}const delta=time-state.last;state.last=time;if(delta>0&&delta<3){state.seconds+=delta;if(delta>0&&state.seconds>=30&&state.seconds-delta<30)recovered.current.delete(currentId);}if(state.seconds>=20&&!state.recorded){state.recorded=true;setTaste(t=>recordListen(t,currentId,state.seconds));}},[time,currentId,playing]);
  useEffect(()=>{const key=(event:KeyboardEvent)=>{if(event.target instanceof HTMLElement&&(event.target.closest('input,textarea,select,[contenteditable=true],dialog')||settings||themesOpen||profileOpen||!profile.name))return;if(event.altKey||event.metaKey)return
    if(event.code==='Space'){event.preventDefault();if(!event.repeat)toggle()}
    else if(event.ctrlKey&&(event.key==='ArrowUp'||event.key==='ArrowDown')){
      event.preventDefault()
      setVolume(v=>Math.min(1,Math.max(0,Math.round((v+(event.key==='ArrowUp'?.05:-.05))*100)/100)))
    }else if(event.shiftKey&&(event.key==='ArrowRight'||event.key==='ArrowLeft')&&audio.current){
      event.preventDefault()
      seek(Math.max(0,audio.current.currentTime+(event.key==='ArrowRight'?10:-10)))
    }else if(event.ctrlKey&&event.key==='ArrowRight'){event.preventDefault();advance(1);}else if(event.ctrlKey&&event.key==='ArrowLeft'){event.preventDefault();advance(-1);}else if(event.ctrlKey&&event.key.toLowerCase()==='k'){event.preventDefault();document.querySelector<HTMLInputElement>('.header-search input')?.focus();}else if(event.ctrlKey&&event.key.toLowerCase()==='q'){event.preventDefault();setQueueOpen(v=>!v);}else if(event.key==='?')setShortcuts(true);};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);});
  // Fix the gain for this deck before playback. Late measurements apply on the next play only.
  useEffect(()=>{const i=deckIndexRef.current;const gain=preferences.normalize?initialGain(currentId,track?.replayGainDb):1;gains.current[i]=gain;if(audio.current&&!fade.current)audio.current.volume=masterVolume.current*gain},[preferences.normalize]);
  const queueIds=useMemo(()=>queue.map(item=>item.id).join('|'),[queue]);
  useEffect(()=>{if(!preferences.preload&&!preferences.crossfade&&!fade.current)setDeckSource(1-deckIndexRef.current,'');},[preferences.preload,preferences.crossfade]);
  useEffect(()=>{const generation=++preloadGeneration.current;if((!preferences.preload&&!preferences.crossfade)||!playing||!track||shuffle||repeat==='one')return;const index=nextIndex(queue.length,queue.findIndex(item=>item.id===currentId),1,repeat,false,true);const next=queue.find(t=>t.id===upNext[0])||(index===null?undefined:queue[index]);if(!next?.catalogId||next.id===currentId||catalogPending)return;
    const other=decks.current[1-deckIndexRef.current];
    if(prepared.current?.id===next.catalogId&&other&&!other.error&&other.readyState>=3)return;
    if(preferences.normalize)void trackGain(next.catalogId);void resolveCatalogAudio(next.catalogId).then(result=>{if(generation===preloadGeneration.current&&!fade.current){prepared.current={...result,id:next.catalogId!};setDeckSource(1-deckIndexRef.current,result.url,result.streamType);}}).catch(()=>{});return()=>{preloadGeneration.current++;};},[currentId,queueIds,playing,preferences.preload,preferences.crossfade,shuffle,repeat,preloadRevision,upNext,catalogPending]);
  useEffect(()=>{if(sleepAt||sleepTrack===currentId||!playing||!duration||!preferences.crossfade||shuffle||repeat==='one'||catalogPending||autoTransition.current===currentId)return;if(duration-time>Math.min(preferences.crossfade,duration/3)||duration-time<=.35||time<1)return;const next=nextIndex(queue.length,queue.findIndex(item=>item.id===currentId),1,repeat,false,true);const spare=decks.current[1-deckIndexRef.current];if(!prepared.current||prepared.current.id!==(queue.find(t=>t.id===upNext[0])||(next===null?undefined:queue[next]))?.catalogId)return;if((!upNext.length&&(next===null||queue[next].id===currentId))||!spare||spare.readyState<3||duration-time>spare.duration/3)return;autoTransition.current=currentId;advance(1,true);},[time,duration,playing,preferences.crossfade,repeat,shuffle,catalogPending,currentId]);

  useEffect(() => {
    if (!loadingAudio) return;
    const timer = window.setTimeout(() => { audio.current?.pause(); void handleAudioError(); }, 20000);
    return () => clearTimeout(timer);
  }, [loadingAudio, currentId, track?.src]);
  useEffect(() => {
    if (!expanded) return;
    expandedPanel.current?.focus();
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') void closeExpanded();
      if (event.key === 'Tab') {
        const elements = expandedPanel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]');
        if (!elements?.length) return;
        const first = elements[0], last = elements[elements.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === expandedPanel.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [expanded]);
  useEffect(() => {
    function changed() { if (!document.fullscreenElement && !isTauri()) { setExpanded(false); expandTrigger.current?.focus(); } }
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  useEffect(() => {
    if (!menu) return;
    function dismiss(event: PointerEvent) { if (!menuPanel.current?.contains(event.target as Node)) setMenu(false); }
    function escape(event: KeyboardEvent) { if (event.key === 'Escape') setMenu(false); }
    document.addEventListener('pointerdown', dismiss); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', escape); };
  }, [menu]);

  function handleMetadata(){const media=audio.current;if(!media)return;setDuration(Number.isFinite(media.duration)?media.duration:0);if(pendingSeek.current&&Number.isFinite(media.duration)){media.currentTime=Math.min(pendingSeek.current,Math.max(0,media.duration-.1));pendingSeek.current=0;}if(wantsPlay.current)void play();}
  async function play() {
    if (!audio.current || !track) return;
    const source = audio.current.src;
    try { await audio.current.play(); setMessage(''); } catch (error) {
      if (audio.current?.src !== source || (error instanceof DOMException && error.name === 'AbortError')) return;
      wantsPlay.current = false; setLoadingAudio(false); setMessage('No se pudo reproducir. Comprueba el enlace, la conexión y el formato de audio.');
    }
  }
  async function playCatalog(item: CatalogTrack, autoplay = true, resume = 0, automatic = false) {
    const request = ++catalogRequest.current;
    setCatalogPending(item.id); setMessage('');
    const existing=queue.find(t=>t.catalogId===item.id);
    if(!automatic&&!existing?.lyrics?.length&&item.duration>0){
      try{
        if(!localStorage.getItem('hb-lyrics:'+(existing?.id||item.id)))prepareLyrics(item.title,item.artist,item.duration)
      }catch{}
    }
    if (!automatic) recovered.current.delete((/^(yt|sc):/.test(item.id) ? item.id : `audius:${item.id}`));
    try {
      if(preferences.normalize)void trackGain(item.id);
      const spare=decks.current[1-deckIndexRef.current];
      const warm=prepared.current;
      const resolved:import('./catalog').ResolvedAudio = !automatic && needsResolve.current!==item.id && warm?.id===item.id && spare && !spare.error && spare.readyState>=3 && deckSources[1-deckIndexRef.current].url===warm.url ? warm : await resolveCatalogAudio(item.id, automatic || needsResolve.current === item.id);
      const src = resolved.url;
      if (request !== catalogRequest.current) return;
      const id = (/^(yt|sc):/.test(item.id) ? item.id : `audius:${item.id}`);
      const prior=queue.find(t=>t.id===id);
      const next: Track = {music:item.music??prior?.music,credits:item.credits??prior?.credits,albumId:item.albumId??prior?.albumId,artists:item.artists?.length?item.artists:resolved.artists?.length?resolved.artists:queue.find(t=>t.id===id)?.artists, id, catalogId: item.id, title: item.music?item.title:resolved.title || item.title, artist: item.music?item.artist:resolved.artist || item.artist, codec: resolved.codec, bitrate: resolved.bitrate, streamType: resolved.streamType, album: item.genre || 'Audius', duration: resolved.duration || item.duration, src, cover: prior?.cover||item.cover||resolved.cover, color: '#b7784f' };
      if (currentId !== id && track && !goingBack.current) history.current.push(currentId);goingBack.current=false;
      prepared.current=null;preloadGeneration.current++;finishFade();
      const previous=audio.current;const switching=currentId!==id;const targetIndex=switching?1-deckIndexRef.current:deckIndexRef.current;const target=decks.current[targetIndex];if(target)target.muted=previous?.muted??false;
      gains.current[targetIndex]=preferences.normalize?initialGain(item.id,item.replayGainDb):1;
      if(previous&&target&&previous!==target&&autoplay&&!previous.paused&&preferences.crossfade>0){fade.current={outgoing:previous,incoming:target,seconds:Math.max(.1,Math.min(preferences.crossfade,previous.duration-previous.currentTime||preferences.crossfade))};target.volume=0;}else{if(previous&&previous!==target)previous.pause();if(target)target.volume=masterVolume.current*gains.current[targetIndex];}
      deckIndexRef.current=targetIndex;audio.current=target;setDeckIndex(targetIndex);setDeckSource(targetIndex,src,resolved.streamType);
      wantsPlay.current = autoplay; pendingSeek.current = resume;
      setQueue(items => items.some(t => t.id === id) ? items.map(t => t.id === id ? { ...t, ...next } : t) : [...items, next]);
      setCurrentId(id);
      if (currentId === id && track?.src === src) audio.current?.load();
    } catch (error) {
      if (request !== catalogRequest.current) return;
      if(item.music&&!automatic){
        const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split('(')[0].trim()
        const alternatives=await searchCatalog(item.artist+' '+item.title,undefined,'youtube-video',true).catch(()=>[])
        const match=alternatives.find(t=>t.id!==item.id&&norm(t.title)===norm(item.title)&&norm(t.artist).includes(norm(item.credits?.[0]?.name||item.artist))&&(!item.duration||Math.abs(t.duration-item.duration)<12))
        if(request!==catalogRequest.current)return
        if(match)return void playCatalog({...match,cover:item.cover||match.cover},autoplay,resume,true)
      }
      setLoadingAudio(false);
      setMessage(error instanceof Error ? error.message : 'No se pudo resolver la canción. Prueba de nuevo.');
    } finally { if (request === catalogRequest.current) setCatalogPending(null); }
  }
  async function handleAudioError() {
    finishFade();setPlaying(false); setLoadingAudio(false);
    if (track?.catalogId) needsResolve.current = track.id;
    if (track?.catalogId && wantsPlay.current && (recovered.current.get(track.id)??0)<2) {
      recovered.current.set(track.id,(recovered.current.get(track.id)??0)+1);
      setMessage('Actualizando el enlace de audio…');
      await playCatalog({ ...track,id: track.catalogId, title: track.title, artist: track.artist, cover: track.cover, duration, genre: track.album }, true, time, true);
      return;
    }
    wantsPlay.current = false;
    setMessage('No se pudo cargar el audio. Puede haber un enlace caducado, un bloqueo de la fuente o un fallo de red. Pulsa reproducir para reintentar.');
  }
  function toggle() {
    finishFade();
    if (catalogPending) { catalogRequest.current++; setCatalogPending(null); }
    if (track?.catalogId && (!track.src || audio.current?.error || needsResolve.current === track.id)) { void playCatalog({ id: track.catalogId, title: track.title, artist: track.artist, cover: track.cover, duration, genre: track.album }, true, time); return; }
    if (audio.current?.error) { wantsPlay.current = true; setMessage('Reintentando conexión…'); audio.current.load(); return; }
    if (audio.current?.paused) { wantsPlay.current = true; void play(); } else { wantsPlay.current = false; audio.current?.pause(); }
  }
  function select(id: string, autoplay = playing) {
    const selected = queue.find(item => item.id === id);
    if (selected?.catalogId) { void playCatalog({ ...selected,id: selected.catalogId, title: selected.title, artist: selected.artist, cover: selected.cover, duration: selected.duration || 0, genre: selected.album }, autoplay); return; }
    catalogRequest.current++; setCatalogPending(null); pendingSeek.current = 0;
    if (id === currentId) { if (autoplay) void play(); return; }
    if (track&&!goingBack.current) history.current.push(currentId);goingBack.current=false;
    wantsPlay.current = autoplay; audio.current?.pause(); setCurrentId(id); setMessage('');
  }
  useEffect(()=>{setSleepTrack(id=>id===currentId?id:'')},[currentId]);
  function advance(direction: -1 | 1, ended = false) {
    if (!queue.length) return;
    if (direction === -1 && history.current.length) {
      const previous = history.current.pop();
      if (queue.some(t => t.id === previous)) { goingBack.current=true;select(previous!, playing);return; }
    }
    if(direction===-1){seek(0);return;}
    if(direction===1&&nextRef.current.length&&!(ended&&repeat==='one')){const [id,...rest]=nextRef.current;nextRef.current=rest;setUpNext(rest);
      if(id===currentId){seek(0);void play()}else select(id,true)
      return;}
    const index = nextIndex(queue.length, queue.findIndex(t => t.id === currentId), direction, repeat, shuffle, ended);
    if (index === null) { wantsPlay.current = false; setPlaying(false); return; }
    if (queue[index].id === currentId) { if (audio.current) audio.current.currentTime = 0; if (ended || playing) void play(); }
    else select(queue[index].id, ended || playing);
  }
  useEffect(()=>{setFillPaused(null)},[currentId]);
  const needMore=upNext.length<5
  useEffect(()=>{
    if(!autoMore||fillPaused===currentId||!playing||!track||repeat==='one'||!needMore)return
    const controller=new AbortController()
    const existing=new Set(queue.map(t=>t.id))
    const {signal}=controller
    void searchCatalog(track.artist+' canciones similares',signal,preferences.provider,true).then(found=>{
      if(signal.aborted)return
      const songs=found.filter(t=>!existing.has(t.id)&&!taste.excluded.includes(t.id)).slice(0,12).map(asTrack)
      if(!songs.length)return
      setQueue(items=>{
        const seen=new Set(items.map(t=>t.id))
        return [...items,...songs.filter(t=>!seen.has(t.id)&&seen.add(t.id))]
      })
      setUpNext(ids=>{
        if(ids.length>=5)return ids
        const additions=[...new Set(songs.map(t=>t.id))].filter(id=>!ids.includes(id))
        return additions.length?[...ids,...additions]:ids
      })
    }).catch(()=>{})
    return ()=>controller.abort()
  },[currentId,playing,needMore,repeat,autoMore,fillPaused,preferences.provider,taste.excluded])
  function seek(value: number) { finishFade(); const media = audio.current; if (!media) return; if (Number.isFinite(media.duration) && media.duration > 0) { media.currentTime = Math.min(value, media.duration); setTime(media.currentTime); } else { pendingSeek.current = value; } }
  function asTrack(item:Track|CatalogTrack):Track{return {music:item.music,credits:item.credits,albumId:item.albumId,artists:item.artists,id:item.id,title:item.title,artist:item.artist,cover:item.cover,duration:item.duration,catalogId:'catalogId' in item?item.catalogId:item.id,album:'album' in item?item.album:item.genre,src:'src' in item?item.src:'',color:'#9476a8'};}
  function remember(item:Track|CatalogTrack){const song=asTrack(item);setQueue(items=>items.some(t=>t.id===song.id)?items:[...items,song]);return song;}
  const songActions:SongActions={playlists,onAdd:(item,playlistId)=>{const song=remember(item);if(!playlistId){updatePlaylists([...playlists,{id:crypto.randomUUID(),name:'Mi playlist '+(playlists.length+1),trackIds:[song.id]}]);}else updatePlaylists(playlists.map(p=>p.id===playlistId?{...p,trackIds:[...new Set([...p.trackIds,song.id])]}:p));setMessage('Canción guardada en playlist.');},onQueue:item=>{const song=remember(item);setUpNext(ids=>[...ids,song.id].slice(0,500));setMessage('Añadida a la fila.');},onLike:item=>{const song=remember(item);setFavorites(ids=>ids.includes(song.id)?ids.filter(id=>id!==song.id):[...ids,song.id]);},onExclude:item=>setTaste(t=>({...t,excluded:t.excluded.includes(item.id)?t.excluded.filter(id=>id!==item.id):[...t.excluded,item.id]})),isLiked:id=>favorites.includes(id),isExcluded:id=>taste.excluded.includes(id)};
  function startMix(ids:string[]){if(!ids.length)return;setUpNext(ids.slice(1));select(ids[0],true);}
  async function startSession(){const picks=recommendations(queue,taste).today;if(picks.length){startMix([...picks].sort(()=>Math.random()-.5).map(t=>t.id));return;}const artist=taste.artists[Math.floor(Math.random()*taste.artists.length)];if(!artist){setMessage('Elige tus artistas en Ajustes → Gestionar nombre y foto, o guarda canciones para crear tu sesión.');return;}setMessage('Preparando tu sesión…');try{const found=(await searchCatalog(artist,undefined,preferences.provider,true)).filter(t=>!taste.excluded.includes(t.id)).slice(0,12);if(!found.length){setMessage('No encontramos canciones públicas de tus artistas. Prueba otra búsqueda.');return;}const songs=found.map(asTrack);setQueue(items=>[...items,...songs.filter(s=>!items.some(t=>t.id===s.id))]);setUpNext(songs.slice(1).map(s=>s.id));await playCatalog(found[0]);}catch(error){setMessage(error instanceof Error?error.message:'No se pudo preparar la sesión.');}}
  function favorite() { if (track) setFavorites(items => items.includes(track.id) ? items.filter(id => id !== track.id) : [...items, track.id]); }
  function patchTrack(id: string, patch: Partial<Track>) { setQueue(items => items.map(t => t.id === id ? { ...t, ...patch } : t)); }
  function importCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; const id = currentId; event.target.value = '';
    if (!file) return;
    if (file.size > 10_000_000) { setMessage('La portada debe pesar menos de 10 MB.'); return; }
    const src = URL.createObjectURL(file); urls.current.push(src);
    applyCover(id, src);
  }
  function applyCover(id: string, src: string) {
    const image = new Image();
    if (src.startsWith('https:')) image.crossOrigin = 'anonymous';
    image.onload = () => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 24;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      let data: Uint8ClampedArray;
      try { ctx.drawImage(image, 0, 0, 24, 24); data = ctx.getImageData(0, 0, 24, 24).data; } catch { return; }
      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) { if (data[i + 3] < 128) continue; r += data[i]; g += data[i + 1]; b += data[i + 2]; count++; }
      patchTrack(id, { cover: src, color: count ? `rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})` : '#9476a8' }); setMenu(false);
    };
    image.onerror = () => { if (!src.startsWith('https:')) setMessage('No se pudo leer esta imagen.'); }; image.src = src;
  }
  async function openExpanded() { setExpanded(true); setMenu(false); try { await setNativeFullscreen(true); } catch { setMessage('Vista expandida activa. El sistema no permitió ocultar los bordes de la ventana.'); } }
  async function closeExpanded() { try { await setNativeFullscreen(false); } catch { /* Keep the UI exit usable. */ } setExpanded(false); requestAnimationFrame(() => expandTrigger.current?.focus()); }
  function remove() {
    catalogRequest.current++; setCatalogPending(null);finishFade();preloadGeneration.current++;
    const remaining = queue.filter(t => t.id !== currentId); audio.current?.pause(); wantsPlay.current = false;
    const released = new Set([track?.src, track?.cover].filter((url): url is string => !!url && url.startsWith('blob:')));
    released.forEach(URL.revokeObjectURL); urls.current = urls.current.filter(url => !released.has(url));
    setQueue(remaining); setCurrentId('');setDeckSources([{url:''},{url:''}]); setMenu(false);
  }
  async function downloadCurrent(){
    if(!track?.catalogId)return;
    const id=track.catalogId;
    try{
      setMessage('Descargando '+track.title);
      const source=await resolveCatalogAudio(id);
      if(source.streamType==='hls')throw Error('Este proveedor solo ofrece streaming.');
      await invoke('download_song',{id,url:source.downloadUrl||source.url});
      setMessage('Guardada sin conexi\u00f3n: '+track.title);
    }catch(e){setMessage(String(e));}
  }
  function lyricTools(){return <><LyricsTools disabled={!track} offset={lyricPrefs.offset} onOffset={lyricPrefs.setOffset} onImport={lyricPrefs.importLrc} onReset={lyricPrefs.reset} custom={lyricPrefs.custom} translate={translateLyrics} onTranslate={setTranslateLyrics} from={translationFrom} to={translationTo} onFrom={code=>setTranslationFrom(languages[code]?code:'en')} onTo={code=>setTranslationTo(languages[code]?code:'es')} onError={setMessage}/>{translation.error && <small className="translation-error" role="status">{translation.error}</small>}</>;}
  const mediaNodes=<>
    <input ref={coverInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={importCover} />
    {deckSources.map((source,index)=><audio key={index} data-active={deckIndex===index?'true':'false'} ref={node=>{decks.current[index]=node;if(index===deckIndexRef.current)audio.current=node;}} src={isTauri()||source.streamType==='hls'?undefined:source.url||undefined} preload="auto"
      onLoadStart={e=>{if(e.currentTarget===audio.current)setLoadingAudio(wantsPlay.current);}}
      onWaiting={e=>{if(e.currentTarget===audio.current&&wantsPlay.current)setLoadingAudio(true);}}
      onCanPlay={e=>{if(e.currentTarget===audio.current){setLoadingAudio(false);if(wantsPlay.current&&e.currentTarget.paused)void play();}}}
      onPlaying={e=>{if(e.currentTarget===audio.current){setLoadingAudio(false);needsResolve.current=null;startFade();}}}
      onLoadedMetadata={e=>{if(e.currentTarget===audio.current)handleMetadata();}}
      onTimeUpdate={e=>{const media=e.currentTarget;
        if(media!==audio.current)return;
        if(document.hidden && !preferences.crossfade){
          const now=performance.now();
          if(now-lastHiddenTick.current<900)return;
          lastHiddenTick.current=now;
        }
        setTime(media.currentTime);}}
      onPlay={e=>{if(e.currentTarget===audio.current)setPlaying(true);}}
      onPause={e=>{if(e.currentTarget===audio.current){finishFade();setPlaying(false);setLoadingAudio(false);}}}
      onEnded={e=>{if(e.currentTarget!==audio.current)return;if(sleepTrack===currentId){setSleepTrack('');wantsPlay.current=false;setPlaying(false);return;}advance(1,true);}}
      onError={e=>{e.currentTarget.dataset.failed='true';if(e.currentTarget===audio.current&&source.url)void handleAudioError();}}/>)}
  </>;
  return {mediaNodes,profile,saveProfile,profileOpen,setProfileOpen,audio,decks,deckIndex,setDeckIndex,deckIndexRef,deckSources,setDeckSources,fade,preloadRevision,setPreloadRevision,gains,gainStatus,setGainStatus,masterVolume,autoTransition,preloadGeneration,mediaError,finishFade,startFade,setDeckSource,urls,coverInput,expandedPanel,menuPanel,expandTrigger,history,wantsPlay,taste,setTaste,upNext,setUpNext,autoMore,setAutoMore,setFillPaused,nextRef,queueOpen,setQueueOpen,importOpen,setImportOpen,sleepTrack,setSleepTrack,artistProfile,setArtistProfile,prepared,shortcuts,setShortcuts,sleepOpen,setSleepOpen,sleepAt,setSleepAt,dragged,listened,queue,setQueue,currentId,setCurrentId,playing,setPlaying,time,setTime,duration,setDuration,volume,setVolume,repeat,setRepeat,shuffle,setShuffle,favorites,setFavorites,view,setView,font,setFont,lyricsFont,setLyricsFont,starting,setStarting,loadingAudio,setLoadingAudio,catalogPending,setCatalogPending,catalogRequest,recovered,pendingSeek,needsResolve,searchText,setSearchText,searchRequest,setSearchRequest,playlists,setPlaylists,expanded,setExpanded,menu,setMenu,settings,setSettings,themes,preferences,setPreferences,themesOpen,setThemesOpen,light,setLight,themeLight,logo,motion,setMotion,message,setMessage,track,officialArt,lyricPrefs,translateLyrics,setTranslateLyrics,translationFrom,setTranslationFrom,translationTo,setTranslationTo,automaticLyrics,lyricLines,translation,updatePlaylists,isFavorite,queueIds,handleMetadata,play,playCatalog,handleAudioError,toggle,select,advance,seek,asTrack,remember,songActions,startMix,startSession,favorite,patchTrack,importCover,applyCover,openExpanded,closeExpanded,remove,downloadCurrent,lyricTools};
}
