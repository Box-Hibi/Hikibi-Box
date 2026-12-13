import GlobalNotifications, {NoticeSource} from './GlobalNotifications';
import {globalNotices} from './globalNoticeStore';
import SocialWorkspace from './SocialWorkspace';
import WelcomeDialog,{hasCompletedWelcome} from './WelcomeDialog';
import {useSocial} from './useSocial';
import type {SocialRoute} from './socialModel';
import {isEmbeddedArtwork,isItunesArtwork,useArtworkEnabled} from './artworkPreference';
import {stopPrefetch,activateAudio} from './musicRequests';
import {usePageVisible} from './usePageVisible';
import {useAccent,setAccent,accentVariables} from './accent';
import './accent.css';
import {t} from './i18n';
import {useAppearance,backgroundStyle} from './appearance';import './personalization.css';
import MusicPersonalization from './MusicPersonalization';import {readPersonalization} from './personalizationModel';
import {useLanguage} from './i18n';import SocialIcons from './SocialIcons';
import {useTaskbar} from './useTaskbar';
import {useDownloads} from './useDownloads';import PlayerTrackMenu from './PlayerTrackMenu';import DiscoveryHome from './DiscoveryHome';
import AudioVisualizer from './AudioVisualizer';import DiscordCommunity from './DiscordCommunity';
import {discoverNew} from './discoverNew';
import {trackGain} from './normalization';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import LyricsPanel from './lyricsPanel';
import ThemeGallery from './ThemeGallery';
import SettingsDialog from './SettingsDialog';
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
import Icon from './Icon';
import BrandLoading from './BrandLoading';
import CatalogPanel from './CatalogPanel';
import { resolveCatalogAudio } from './catalog';
import type { CatalogTrack } from './catalog';
import { fonts, validFont } from './typography';
import type { FontChoice } from './typography';

import './player.css';
import './studio.css';
import './library.css';
import './desktopPolish.css';import './sessions.css';import './collections.css';
import {artistKey,uniqueArtists} from './musicTaste';
import PersonalMixes from './PersonalMixes';import ArtistPanel,{artistPicture,useArtistPhotos} from './ArtistPanel';import {shuffled,restoreOrder,durationLabel,relatedSongs,songIdentity} from './collectionModel';
import SessionDialog from './SessionDialog';import PlaylistImport from './PlaylistImport';import ReleaseNotice from './ReleaseNotice';
import {readTaste,recordListen,recommendations,moveItem} from './musicTaste';import type {SongActions} from './TrackActions';
import LibraryPanel, { readSongs, readPlaylists, saveSongs } from './LibraryPanel';
import type { Playlist } from './LibraryPanel';
import { useAutomaticLyrics } from './automaticLyrics';
import { Companion, ProfileWidget, useLocalProfile } from './Profile';
import './social.css';
import './socialRefresh.css';
import './contrast.css';
import './pc09Surfaces.css';

type Track = { id: string; title: string; artist: string; album: string; src: string; color: string; cover?: string; lyrics?: LyricLine[]; local?: boolean; catalogId?: string; duration?: number; codec?: string; bitrate?: number; streamType?: 'hls'|'direct' };
const clock = (n: number) => `${Math.floor((Number.isFinite(n) ? n : 0) / 60)}:${String(Math.floor((Number.isFinite(n) ? n : 0) % 60)).padStart(2, '0')}`;
function saved<T>(key: string, fallback: T): T { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } }

export default function PlayerControls() {
  const [studio,setStudio]=useState(()=>saved('hb-studio-layout',true));
  useEffect(()=>{localStorage.setItem('hb-studio-layout',JSON.stringify(studio));},[studio]);
  const pageVisible=usePageVisible();
  const visibleNow=useRef(pageVisible);visibleNow.current=pageVisible;
  useEffect(()=>{document.documentElement.dataset.background=String(!pageVisible);if(!pageVisible)stopPrefetch();return()=>{delete document.documentElement.dataset.background;};},[pageVisible]);
  useLanguage();
  const [appearance]=useAppearance();
  const { profile, save: saveProfile, profileLink } = useLocalProfile();
  const [personalizing,setPersonalizing]=useState(false);
  const [welcome,setWelcome]=useState(()=>!hasCompletedWelcome(profile.name));
  const social=useSocial();const [socialView,setSocialView]=useState<{route:SocialRoute;userId?:string}|null>(null);
  function navigateSocial(route:SocialRoute,userId?:string){setSettings(false);setPersonalizing(false);setArtistOpen('');setSocialView({route,userId});}

  const audio = useRef<HTMLAudioElement|null>(null);
  const decks=useRef<(HTMLAudioElement|null)[]>([null,null]);
  const [deckIndex,setDeckIndex]=useState(0);const deckIndexRef=useRef(0);
  const [deckSources,setDeckSources]=useState<{url:string;streamType?:'direct'|'hls';revision?:number}[]>([{url:''},{url:''}]);
  const fade=useRef<{outgoing:HTMLAudioElement;incoming:HTMLAudioElement;seconds:number;timer?:number}|null>(null);
  const [preloadRevision,setPreloadRevision]=useState(0);
  const gains=useRef([1,1]);const [gainStatus,setGainStatus]=useState('');
  const masterVolume=useRef(.8);const autoTransition=useRef('');const preloadGeneration=useRef(0);
  const mediaError=useRef<()=>void>(()=>{});
  function finishFade(){const f=fade.current;if(f){if(f.timer)cancelAnimationFrame(f.timer);f.outgoing.pause();f.outgoing.volume=0;setDeckSource(decks.current.indexOf(f.outgoing),'');f.incoming.volume=masterVolume.current*gains.current[decks.current.indexOf(f.incoming)];fade.current=null;setPreloadRevision(n=>n+1);}}
  function startFade(){const f=fade.current;if(!f)return;if(!visibleNow.current||f.outgoing.paused||f.seconds<=0){finishFade();return;}if(f.timer)return;const start=performance.now();const tick=()=>{if(fade.current!==f)return;const progress=Math.min(1,(performance.now()-start)/(f.seconds*1000));f.outgoing.volume=masterVolume.current*gains.current[decks.current.indexOf(f.outgoing)]*(1-progress);f.incoming.volume=masterVolume.current*gains.current[decks.current.indexOf(f.incoming)]*progress;if(progress>=1)finishFade();else f.timer=requestAnimationFrame(tick);};tick();}
  function setDeckSource(index:number,url:string,streamType?:'direct'|'hls'){const failed=decks.current[index]?.dataset.failed==='true';setDeckSources(previous=>!failed&&previous[index].url===url&&previous[index].streamType===streamType?previous:previous.map((item,i)=>i===index?{url,streamType,revision:failed?Date.now():undefined}:item));}

  // requestAnimationFrame can stop in a hidden WebView: finish the fade now,
  // otherwise both decoders may remain playing until the window is restored.
  useEffect(()=>{if(!pageVisible){finishFade();const spare=1-deckIndexRef.current;decks.current[spare]?.pause();setDeckSource(spare,'');}},[pageVisible]);

  const urls = useRef<string[]>([]);
  const coverInput = useRef<HTMLInputElement>(null);
  const expandedPanel = useRef<HTMLDivElement>(null);

  const expandTrigger = useRef<HTMLDivElement>(null);
  const history = useRef<string[]>([]);
  const wantsPlay = useRef(false);
  const [taste,setTaste]=useState(readTaste);
  const [upNext,setUpNext]=useState<string[]>([]);const nextRef=useRef(upNext);nextRef.current=upNext;
  const sessionOrder=useRef<string[]>([]);const explicitSession=useRef(false);const preparedId=useRef('');
  const radioSeed=useRef<CatalogTrack|null>(null);const radioGeneration=useRef(0);const radioTask=useRef<Promise<void>|null>(null);const radioNext=useRef(false);
  const [artistOpen,setArtistOpen]=useState('');const [appMenu,setAppMenu]=useState(false);
  const [queueOpen,setQueueOpen]=useState(false);const [importOpen,setImportOpen]=useState(false);
  const [shortcuts,setShortcuts]=useState(false);const [customMinutes,setCustomMinutes]=useState('150');const [sleepOpen,setSleepOpen]=useState(false);const [sleepAt,setSleepAt]=useState<number|null>(null);
  const dragged=useRef(-1);const listened=useRef({id:'',seconds:0,last:0,recorded:false});
  useEffect(()=>{const changed=()=>setTaste(readTaste());window.addEventListener('hb-taste-changed',changed);return()=>window.removeEventListener('hb-taste-changed',changed);},[]);
  useEffect(()=>{try{localStorage.setItem('hb-taste-v1',JSON.stringify(taste));}catch{}},[taste]);
  useEffect(()=>{if(!sleepAt)return;const timer=window.setTimeout(()=>{wantsPlay.current=false;finishFade();decks.current.forEach(d=>d?.pause());setSleepAt(null);setMessage('Temporizador terminado. Reproducción detenida.');},Math.max(0,sleepAt-Date.now()));return()=>clearTimeout(timer);},[sleepAt]);
  const [queue, setQueue] = useState<Track[]>(readSongs);
  const [currentId, setCurrentId] = useState('');
  const [playing, setPlaying] = useState(false);
  const [recentIds,setRecentIds]=useState<string[]>(()=>{const ids=saved<unknown>('hb-recent-v1',null);return Array.isArray(ids)?ids.filter((id):id is string=>typeof id==='string').slice(0,500):[...new Set([...readTaste().history].sort((a,b)=>b.at-a.at).map(h=>h.id))];});
  useEffect(()=>{if(!playing||!currentId)return;setRecentIds(ids=>ids[0]===currentId?ids:[currentId,...ids.filter(id=>id!==currentId)].slice(0,500));},[playing,currentId]);
  useEffect(()=>{try{localStorage.setItem('hb-recent-v1',JSON.stringify(recentIds));}catch{}},[recentIds]);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => { const value = saved<unknown>('jv-favorites', []); return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []; });
  const [view, setView] = useState('discover');const [online,setOnline]=useState(navigator.onLine);useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
  useArtistPhotos(taste.artists,online);
  const [font, setFont] = useState<FontChoice>(() => validFont(saved('hb-font', 'outfit')));
  const [lyricsFont, setLyricsFont] = useState<FontChoice>(() => validFont(saved('hb-lyrics-font', 'outfit')));
  const [starting, setStarting] = useState(true);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [catalogPending, setCatalogPending] = useState<string | null>(null);
  const catalogRequest = useRef(0);
  const playbackAbort=useRef<AbortController|null>(null);
  useEffect(()=>()=>{playbackAbort.current?.abort();stopPrefetch();activateAudio(null);},[]);
  const recovered = useRef(new Set<string>());
  const pendingSeek = useRef(0);
  const needsResolve = useRef<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [searchRequest, setSearchRequest] = useState({ query: '', revision: 0 });
  const [playlists, setPlaylists] = useState<Playlist[]>(readPlaylists);
  const [expanded, setExpanded] = useState(false);

  const [settings, setSettings] = useState(false);
  const themes = useBoxThemes();
  const accent=useAccent();
  function changeAccent(value:string){if(themes.theme)themes.apply({...themes.theme,colors:{...themes.theme.colors,accent:value}});else setAccent(value);}
  const [preferences,setPreferences]=usePlayerPreferences();
  const [themesOpen,setThemesOpen] = useState(false);
  const [light, setLight] = useState(() => appearance.mode==='light'||appearance.mode!=='dark'&&saved<boolean>('jv-light',false)===true);
  const [systemLight,setSystemLight]=useState(()=>matchMedia('(prefers-color-scheme: light)').matches);useEffect(()=>{const media=matchMedia('(prefers-color-scheme: light)');const change=()=>setSystemLight(media.matches);media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);
  const themeLight = themes.theme ? themes.theme.mode === 'light' : appearance.mode==='auto'?systemLight:light;
  const logo = themeLight ? '/branding/logo-espiral.png' : '/branding/logo-espiral-blanco-transparente.png';
  const [motion, setMotion] = useState(() => saved<boolean>('jv-motion', true) !== false);
  const [message, setMessage] = useState('');const notifiedTrack=useRef('');const downloads=useDownloads(item=>remember(item),setMessage);const downloaded=downloads.downloaded;const [showExpandedLyrics,setShowExpandedLyrics]=useState(()=>saved('hb-expanded-lyrics',true));useEffect(()=>{try{localStorage.setItem('hb-expanded-lyrics',JSON.stringify(showExpandedLyrics));}catch{}},[showExpandedLyrics]);
  const track = queue.find(t => t.id === currentId);
  useTaskbar(track,playing,toggle,advance,pageVisible);
  const itunesArtwork=useArtworkEnabled();
  useEffect(()=>{if(!itunesArtwork)setQueue(items=>items.some(item=>isItunesArtwork(item.cover))?items.map(item=>isItunesArtwork(item.cover)?{...item,cover:undefined}:item):items);},[itunesArtwork]);
  const officialArt=useOfficialArtwork(track?.title||'',track?.artist||'',track?.duration||0,true,pageVisible&&!isEmbeddedArtwork(track?.cover));
  useEffect(()=>{if(track&&officialArt&&!isEmbeddedArtwork(track.cover)&&track.cover!==officialArt.url)patchTrack(track.id,{cover:officialArt.url});},[currentId,officialArt]);
  const lyricPrefs = useLyricsPreferences(currentId);
  const [translateLyrics,setTranslateLyrics]=useState(false);
  const [karaoke,setKaraoke]=useState(()=>{try{return localStorage.getItem("hb-karaoke")!=="false";}catch{return true;}});
  function changeKaraoke(value:boolean){localStorage.setItem("hb-karaoke",String(value));setKaraoke(value);}
  const [translationFrom,setTranslationFrom]=useState('en');
  const [translationTo,setTranslationTo]=useState('es');
  const automaticLyrics = useAutomaticLyrics(track?.title || '', track?.artist || '', duration || track?.duration || 0, pageVisible && (!studio||expanded) && !!track && !track.lyrics?.length && !lyricPrefs.custom);
  const lyricLines=lyricPrefs.lines || track?.lyrics || automaticLyrics.lines;
  const translation=useLyricsTranslation(lyricLines,translateLyrics&&pageVisible,translationFrom,translationTo);
  function updatePlaylists(next: Playlist[]) {
    try { localStorage.setItem('hb-playlists-v1', JSON.stringify(next)); setPlaylists(next); }
    catch { setMessage('No se pudieron guardar las playlists. Revisa el espacio disponible.'); }
  }
  useEffect(() => { try { saveSongs(queue); } catch { setMessage('No se pudo guardar la biblioteca en esta computadora.'); } }, [queue]);
  mediaError.current=()=>void handleAudioError();
  const isFavorite = !!track && favorites.includes(track.id);

  useEffect(() => { try { localStorage.setItem('jv-favorites', JSON.stringify(favorites)); localStorage.setItem('jv-light', JSON.stringify(light)); localStorage.setItem('jv-motion', JSON.stringify(motion)); } catch { /* Playback remains available if storage is disabled. */ } }, [favorites, light, motion]);
  useEffect(() => { const timer = window.setTimeout(() => setStarting(false), 2800); return () => clearTimeout(timer); }, []);
  useEffect(() => { try { localStorage.setItem('hb-font', JSON.stringify(font)); localStorage.setItem('hb-lyrics-font', JSON.stringify(lyricsFont)); } catch {} }, [font, lyricsFont]);
  useEffect(() => () => { urls.current.forEach(URL.revokeObjectURL); }, []);
  useEffect(() => { if (pageVisible && track?.catalogId && track.cover) applyCover(track.id, track.cover); }, [currentId, track?.cover,pageVisible]);
  useEffect(()=>{masterVolume.current=volume;if(!fade.current&&audio.current)audio.current.volume=volume*gains.current[deckIndexRef.current];},[volume]);
  useEffect(()=>()=>{finishFade();decks.current.forEach(deck=>deck?.pause());},[]);
  useHlsDeck(0,deckSources[0],decks,audio,mediaError);
  useHlsDeck(1,deckSources[1],decks,audio,mediaError);
  useEffect(()=>{setTime(0);setDuration(0);setPlaying(false);autoTransition.current='';const media=audio.current;if(media&&media.readyState>=1&&(!track?.src||track.streamType==='hls'||media.getAttribute('src')===track.src)){handleMetadata();}},[currentId,track?.src,deckIndex]);
  useEffect(()=>{if(!playing||!currentId)return;const state=listened.current;if(state.id!==currentId){listened.current={id:currentId,seconds:0,last:time,recorded:false};return;}const delta=time-state.last;state.last=time;if(delta>0&&delta<3)state.seconds+=delta;if(state.seconds>=20&&!state.recorded){state.recorded=true;setTaste(t=>recordListen(t,currentId,state.seconds));}},[time,currentId,playing]);
  useEffect(()=>{const key=(event:KeyboardEvent)=>{if(event.target instanceof HTMLElement&&(event.target.closest('input,textarea,select,[contenteditable=true],dialog')||settings||themesOpen||welcome))return;if(event.code==='Space'){event.preventDefault();toggle();}else if(event.ctrlKey&&event.key==='ArrowRight'){event.preventDefault();advance(1);}else if(event.ctrlKey&&event.key==='ArrowLeft'){event.preventDefault();advance(-1);}else if(event.ctrlKey&&event.key.toLowerCase()==='k'){event.preventDefault();document.querySelector<HTMLInputElement>('.header-search input')?.focus();}else if(event.ctrlKey&&event.key.toLowerCase()==='q'){event.preventDefault();setQueueOpen(v=>!v);}else if(event.ctrlKey&&event.key==='ArrowUp'){event.preventDefault();setVolume(v=>Math.min(1,v+.05));}else if(event.ctrlKey&&event.key==='ArrowDown'){event.preventDefault();setVolume(v=>Math.max(0,v-.05));}else if(event.ctrlKey&&event.key.toLowerCase()==='s'){event.preventDefault();toggleShuffle();}else if(event.ctrlKey&&event.key.toLowerCase()==='r'){event.preventDefault();setRepeat(v=>v==='off'?'all':v==='all'?'one':'off');}else if(event.key==='?')setShortcuts(true);};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);});
  useEffect(()=>{let live=true;const index=deckIndexRef.current;gains.current[index]=1;setGainStatus('');if(audio.current&&!fade.current)audio.current.volume=masterVolume.current;if(preferences.normalize&&currentId){setGainStatus('Consultando volumen…');void trackGain(currentId).then(gain=>{if(!live)return;gains.current[index]=gain??1;setGainStatus(gain===null?'Sin medida de volumen':gain<1?'Volumen normalizado':'Volumen original');if(!fade.current&&audio.current)audio.current.volume=masterVolume.current*gains.current[index];});}return()=>{live=false;};},[currentId,preferences.normalize]);
  const queueIds=queue.map(item=>item.id).join('|');
  useEffect(()=>{if(!preferences.preload&&!fade.current)setDeckSource(1-deckIndexRef.current,'');},[preferences.preload]);
  function nextCandidate(){const queued=queue.find(t=>t.id===upNext[0]);if(queued)return queued;if(explicitSession.current)return repeat==='all'?queue.find(t=>t.id===sessionOrder.current[0]):undefined;const index=nextIndex(queue.length,queue.findIndex(t=>t.id===currentId),1,repeat,false,true);return index===null?undefined:queue[index];}
  const upcomingId=nextCandidate()?.catalogId;
  useEffect(()=>{
    const generation=++preloadGeneration.current;preparedId.current='';
    if(!pageVisible||catalogPending||!preferences.preload||!playing||!track||repeat==='one'||!upcomingId||upcomingId===track.catalogId)return;
    const abort=new AbortController();
    // Do not launch an extractor alongside a track transition or while gaming.
    const timer=setTimeout(()=>{void resolveCatalogAudio(upcomingId,false,abort.signal,2).then(result=>{
      if(!abort.signal.aborted&&generation===preloadGeneration.current&&!fade.current){setDeckSource(1-deckIndexRef.current,result.url,result.streamType);preparedId.current=nextCandidate()?.id||'';}
    }).catch(()=>{});},8000);
    return()=>{clearTimeout(timer);abort.abort();preloadGeneration.current++;};
  },[currentId,upcomingId,playing,pageVisible,catalogPending,preferences.preload,repeat,preloadRevision]);

  useEffect(()=>{if(!pageVisible||!playing||!duration||!preferences.crossfade||repeat==='one'||catalogPending||autoTransition.current===currentId)return;if(duration-time>preferences.crossfade||time<1)return;const next=nextCandidate(),spare=decks.current[1-deckIndexRef.current];if(!next||next.id===currentId||preparedId.current!==next.id||!spare||spare.readyState<3)return;autoTransition.current=currentId;advance(1,true);},[time,duration,playing,preferences.crossfade,repeat,catalogPending,currentId,upNext,pageVisible]);


  useEffect(() => {
    if (!loadingAudio) return;
    const timer = window.setTimeout(() => { audio.current?.pause(); void handleAudioError(); }, 20000);
    return () => clearTimeout(timer);
  }, [loadingAudio, currentId, track?.src]);
  useEffect(() => {
    if (!expanded) return;
    expandedPanel.current?.focus();
    function key(event: KeyboardEvent) {
      if(document.querySelector('dialog[open]'))return;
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
    playbackAbort.current?.abort();stopPrefetch();activateAudio(null);
    const abort=new AbortController();playbackAbort.current=abort;
    setCatalogPending(item.id); setMessage('');
    if (!automatic) recovered.current.delete((/^(yt|sc):/.test(item.id) ? item.id : `audius:${item.id}`));
    try {
      const resolved = await resolveCatalogAudio(item.id, automatic || needsResolve.current === item.id,abort.signal,0);
      if(abort.signal.aborted)return;
      const src = resolved.url;
      activateAudio(item.id);
      if (request !== catalogRequest.current) return;
      const id = (/^(yt|sc):/.test(item.id) ? item.id : `audius:${item.id}`);
      const next: Track = { id, catalogId: item.id, title: resolved.title || item.title, artist: resolved.artist || item.artist, codec: resolved.codec, bitrate: resolved.bitrate, streamType: resolved.streamType, album: item.genre || 'Audius', duration: resolved.duration || item.duration, src, cover: item.cover, color: '#b7784f' };
      if (currentId !== id && track) history.current.push(currentId);
      preloadGeneration.current++;finishFade();
      const previous=audio.current;const switching=currentId!==id;const targetIndex=switching?1-deckIndexRef.current:deckIndexRef.current;const target=decks.current[targetIndex];if(target)target.muted=previous?.muted??false;
      if(visibleNow.current&&previous&&target&&previous!==target&&autoplay&&!previous.paused&&preferences.crossfade>0){fade.current={outgoing:previous,incoming:target,seconds:preferences.crossfade};target.volume=0;}else{if(previous&&previous!==target){previous.pause();setDeckSource(decks.current.indexOf(previous),'');}if(target)target.volume=masterVolume.current*gains.current[targetIndex];}
      deckIndexRef.current=targetIndex;audio.current=target;setDeckIndex(targetIndex);setDeckSource(targetIndex,src,resolved.streamType);
      wantsPlay.current = autoplay; pendingSeek.current = resume;
      setQueue(items => items.some(t => t.id === id) ? items.map(t => t.id === id ? { ...t, ...next } : t) : [...items, next]);
      setCurrentId(id);
      if (currentId === id && track?.src === src) audio.current?.load();
    } catch (error) {
      if (request !== catalogRequest.current) return;
      setLoadingAudio(false);
      setMessage(error instanceof Error ? error.message : 'No se pudo resolver la canción. Prueba de nuevo.');
    } finally { if (request === catalogRequest.current) setCatalogPending(null); }
  }
  async function handleAudioError() {
    finishFade();setPlaying(false); setLoadingAudio(false);
    if (track?.catalogId) needsResolve.current = track.id;
    if (track?.catalogId && wantsPlay.current && !recovered.current.has(track.id)) {
      recovered.current.add(track.id);
      setMessage('Actualizando el enlace de audio…');
      await playCatalog({ id: track.catalogId, title: track.title, artist: track.artist, cover: track.cover, duration, genre: track.album }, true, time, true);
      return;
    }
    wantsPlay.current = false;
    setMessage('No se pudo cargar el audio. Puede haber un enlace caducado, un bloqueo de la fuente o un fallo de red. Pulsa reproducir para reintentar.');
  }
  function toggle() {
    finishFade();
    if (catalogPending) { playbackAbort.current?.abort();catalogRequest.current++; setCatalogPending(null); }
    if (track?.catalogId && (!track.src || audio.current?.error || needsResolve.current === track.id)) { void playCatalog({ id: track.catalogId, title: track.title, artist: track.artist, cover: track.cover, duration, genre: track.album }, true, time); return; }
    if (audio.current?.error) { wantsPlay.current = true; setMessage('Reintentando conexión…'); audio.current.load(); return; }
    if (audio.current?.paused) { wantsPlay.current = true; void play(); } else { wantsPlay.current = false; audio.current?.pause(); }
  }
  function select(id: string, autoplay = playing) {
    const selected = queue.find(item => item.id === id);
    if (selected?.catalogId) { void playCatalog({ id: selected.catalogId, title: selected.title, artist: selected.artist, cover: selected.cover, duration: selected.duration||0, genre: selected.album }, autoplay); return; }
    playbackAbort.current?.abort();activateAudio(null);catalogRequest.current++; setCatalogPending(null); pendingSeek.current = 0;
    if (id === currentId) { if (autoplay) void play(); return; }
    if (track) history.current.push(currentId);
    wantsPlay.current = autoplay; audio.current?.pause(); setCurrentId(id); setMessage('');
  }
  function advance(direction: -1 | 1, ended = false) {
    if (!queue.length) {globalNotices.show({id:'queue-empty',kind:'queue',title:'Tu cola de reproducci\u00f3n est\u00e1 vac\u00eda'});return;}
    if (direction === -1 && (shuffle||explicitSession.current) && history.current.length) {
      const previous = history.current.pop();
      if (queue.some(t => t.id === previous)) {setUpNext(ids=>[currentId,...ids]); select(previous!, playing); history.current.pop(); return; }
    }
    if(direction===1&&nextRef.current.length&&!(ended&&repeat==='one')){const [id,...rest]=nextRef.current;nextRef.current=rest;setUpNext(rest);select(id,true);return;}
    if(direction===1&&explicitSession.current&&!(ended&&repeat==='one')){if(radioSeed.current){radioNext.current=true;void extendRadio();return;}if(repeat==='all'&&sessionOrder.current.length){startMix(sessionOrder.current,undefined,shuffle);}else if(track){radioSeed.current={id:track.id,title:track.title,artist:track.artist,genre:track.album,duration:track.duration||0,cover:track.cover};radioNext.current=true;void extendRadio();}else{wantsPlay.current=false;audio.current?.pause();setPlaying(false);}return;}
    const index = nextIndex(queue.length, queue.findIndex(t => t.id === currentId), direction, repeat, shuffle, ended);
    if (index === null) { globalNotices.show({id:'queue-empty',kind:'queue',title:'Cola terminada',body:'Añade canciones para seguir escuchando.'}); wantsPlay.current = false; setPlaying(false); return; }
    if (queue[index].id === currentId) { if (audio.current) audio.current.currentTime = 0; if (ended || playing) void play(); }
    else select(queue[index].id, ended || playing);
  }
  function seek(value: number) { finishFade(); const media = audio.current; if (!media) return; if (Number.isFinite(media.duration) && media.duration > 0) { media.currentTime = Math.min(value, media.duration); setTime(media.currentTime); } else { pendingSeek.current = value; } }
  function asTrack(item:Track|CatalogTrack):Track{return {id:item.id,title:item.title,artist:item.artist,cover:item.cover,duration:item.duration,catalogId:'catalogId' in item?item.catalogId:item.id,album:'album' in item?item.album:item.genre,src:'src' in item?item.src:'',color:'#9476a8'};}
  function remember(item:Track|CatalogTrack){const song=asTrack(item);setQueue(items=>items.some(t=>t.id===song.id)?items:[...items,song]);return song;}
  const songActions:SongActions={downloadsPaused:downloads.background,downloadProgress:id=>downloads.progress[id],onRadio:item=>playResult({id:item.id,title:item.title,artist:item.artist,genre:item.album||item.genre||"",duration:item.duration||0,cover:item.cover}),onNext:item=>{const song=remember(item);setUpNext(ids=>[song.id,...ids]);globalNotices.show({id:'queue-change',kind:'queue',title:'Añadida a continuación',body:song.title});},playlists,isDownloaded:id=>downloaded.includes(id),downloadStatus:id=>downloads.statuses[id],onDownload:item=>void downloads.toggle(item),onShowQueue:()=>setQueueOpen(true),onTimer:()=>setSleepOpen(true),onArtist:setArtistOpen,onAdd:(item,playlistId)=>{const song=remember(item);if(!playlistId){updatePlaylists([...playlists,{id:crypto.randomUUID(),name:'Mi playlist '+(playlists.length+1),trackIds:[song.id]}]);}else updatePlaylists(playlists.map(p=>p.id===playlistId?{...p,trackIds:[...new Set([...p.trackIds,song.id])]}:p));setMessage('Canción guardada en playlist.');},onQueue:item=>{const song=remember(item);setUpNext(ids=>[...ids,song.id].slice(0,500));setMessage('Añadida a la fila.');},onLike:item=>{const song=remember(item);setFavorites(ids=>ids.includes(song.id)?ids.filter(id=>id!==song.id):[...ids,song.id]);},onExclude:item=>setTaste(t=>({...t,excluded:t.excluded.includes(item.id)?t.excluded.filter(id=>id!==item.id):[...t.excluded,item.id]})),isLiked:id=>favorites.includes(id),isExcluded:id=>taste.excluded.includes(id)};
  function startMix(ids:string[],start?:string,random=false){radioGeneration.current++;radioSeed.current=null;radioNext.current=false;radioTask.current=null;const clean=ids.filter(id=>queue.some(t=>t.id===id)&&(online||downloaded.includes(id)));if(!clean.length)return;sessionOrder.current=[...clean];explicitSession.current=true;history.current=[];setShuffle(random);const index=start?Math.max(0,clean.indexOf(start)):0;const order=random?shuffled(clean):clean.slice(index);nextRef.current=order.slice(1);setUpNext(order.slice(1));globalNotices.show({id:'playlist-loaded',kind:'playlist',title:'Playlist lista',body:clean.length+' canciones disponibles',tone:'success'});select(order[0],true);}
  function toggleShuffle(){const enabled=!shuffle;setShuffle(enabled);setUpNext(ids=>{if(enabled){sessionOrder.current=sessionOrder.current.length?sessionOrder.current:[currentId,...ids];explicitSession.current=true;return shuffled(ids);}return restoreOrder(ids,sessionOrder.current);});}
  function discover(query:string){setArtistOpen('');setView('discover');setSearchText(query);setSearchRequest(p=>({query,revision:p.revision+1}));}
  function playResult(item:CatalogTrack){radioGeneration.current++;radioSeed.current=item;radioTask.current=null;radioNext.current=false;explicitSession.current=true;sessionOrder.current=[item.id];nextRef.current=[];setUpNext([]);void playCatalog(item);}
  async function extendRadio(seed=radioSeed.current){if(!seed)return;if(!navigator.onLine){radioNext.current=false;setPlaying(false);wantsPlay.current=false;audio.current?.pause();setMessage('Sin conexión. Puedes reproducir tus descargas.');return;}if(radioTask.current)return radioTask.current;const generation=radioGeneration.current;const run=async()=>{try{const found=await discoverNew(seed.artist,preferences.provider,queue,[...taste.excluded,...taste.history.map(h=>h.id),...favorites,...sessionOrder.current,seed.id]);if(generation!==radioGeneration.current)return;if(!found.length){if(radioNext.current){radioNext.current=false;setMessage('No encontramos más canciones nuevas relacionadas. Prueba otro artista.');}return;}const ordered=shuffle?shuffled(found):found;const songs=ordered.map(asTrack);setQueue(items=>[...items,...songs.filter(s=>!items.some(t=>t.id===s.id))]);sessionOrder.current.push(...songs.map(s=>s.id));if(radioNext.current){radioNext.current=false;nextRef.current=songs.slice(1).map(s=>s.id);setUpNext(nextRef.current);await playCatalog(ordered[0]);}else{setUpNext(ids=>[...ids,...songs.map(s=>s.id)]);}}catch{if(generation===radioGeneration.current&&radioNext.current){radioNext.current=false;setMessage('No se pudieron cargar recomendaciones relacionadas. Inténtalo otra vez.');}}finally{if(generation===radioGeneration.current)radioTask.current=null;}};const task=run();radioTask.current=task;return task;}

  useEffect(()=>{if(!pageVisible||!playing||catalogPending||!radioSeed.current||nextRef.current.length)return;
    const timer=setTimeout(()=>void extendRadio(),queueOpen?0:6000);return()=>clearTimeout(timer);
  },[currentId,playing,pageVisible,catalogPending,queueOpen]);

  function followArtist(name:string){setTaste(t=>({...t,artists:t.artists.some(a=>artistKey(a)===artistKey(name))?t.artists.filter(a=>artistKey(a)!==artistKey(name)):uniqueArtists([...t.artists,name]).slice(-30)}));}
  function library(home=false){return <LibraryPanel key={home?'home':view} home={home} recentIds={recentIds} downloaded={downloaded} online={online} downloadsOnly={view==='downloads'} actions={songActions} taste={taste} playing={playing} currentId={currentId} onImport={()=>setImportOpen(true)} songs={queue} playlists={playlists} onPlaylists={updatePlaylists} onPlay={id=>startMix([id])} onPlayCollection={startMix} onShuffleCollection={ids=>startMix(ids,undefined,true)} onDownloadCollection={ids=>downloads.enqueue(queue.filter(s=>ids.includes(s.id)))} favorites={favorites} favoritesOnly={view==='favorites'} onArtist={setArtistOpen} onDiscover={discover}/>;}

  async function startSession(){const candidates=recommendations(queue,taste).today.map(s=>s.artist);const artists=[...new Set([...candidates,...taste.artists])];if(!artists.length){const genres=readPersonalization().genres;if(genres.length){try{const found=await searchCatalog(genres[Math.floor(Math.random()*genres.length)]+' music canciones',undefined,preferences.provider,true);const fresh=found.filter(t=>!queue.some(q=>q.id===t.id)&&!taste.excluded.includes(t.id));if(fresh.length){playResult(fresh[Math.floor(Math.random()*fresh.length)]);return;}}catch{}}setPersonalizing(true);return;}const generation=++radioGeneration.current;setMessage('Preparando tu sesión…');try{const results=await discoverNew(artists[Math.floor(Math.random()*artists.length)],preferences.provider,queue,[...taste.excluded,...taste.history.map(h=>h.id),...favorites]);if(generation!==radioGeneration.current)return;if(!results.length){setMessage('No encontramos recomendaciones nuevas. Prueba otro artista.');return;}setMessage('');playResult(results[0]);}catch{setMessage('No se pudo preparar la sesión. Inténtalo otra vez.');}}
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
      patchTrack(id, { cover: src, color: count ? `rgb(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)})` : '#9476a8' }); 
    };
    image.onerror = () => { if (!src.startsWith('https:')) setMessage('No se pudo leer esta imagen.'); }; image.src = src;
  }
  async function openExpanded() { setExpanded(true);  try { await setNativeFullscreen(true); } catch { setMessage('Vista expandida activa. El sistema no permitió ocultar los bordes de la ventana.'); } }
  async function closeExpanded() { try { await setNativeFullscreen(false); } catch { /* Keep the UI exit usable. */ } setExpanded(false); requestAnimationFrame(() => expandTrigger.current?.focus()); }
  function remove() {
    playbackAbort.current?.abort();activateAudio(null);catalogRequest.current++; setCatalogPending(null);finishFade();preloadGeneration.current++;
    const remaining = queue.filter(t => t.id !== currentId); audio.current?.pause(); wantsPlay.current = false;
    const released = new Set([track?.src, track?.cover].filter((url): url is string => !!url && url.startsWith('blob:')));
    released.forEach(URL.revokeObjectURL); urls.current = urls.current.filter(url => !released.has(url));
    setQueue(remaining); setCurrentId('');setDeckSources([{url:''},{url:''}]); 
  }
  function cover(large = false) { const artwork=track?.cover&&(!isItunesArtwork(track.cover)||itunesArtwork)?track.cover:undefined;return <div ref={!large?expandTrigger:undefined} role={!large?"button":undefined} tabIndex={!large&&track?0:undefined} aria-label={!large?t("Ampliar reproductor"):undefined} onClick={!large&&track?()=>void openExpanded():undefined} onKeyDown={event=>{if(!large&&track&&(event.key==="Enter"||event.key===" ")){event.preventDefault();void openExpanded();}}} className={`cover ${large ? 'cover-large' : ''}`} style={{backgroundImage:backgroundStyle(appearance), '--ui-scale':appearance.scale/100, '--art': track?.color ?? '#9476a8' } as CSSProperties}>{artwork ? <PlayerArtwork source={artwork} original={officialArt?.original} title={track?.title||''}/> : <><div className="cover-orbit" /><span className="cover-label">{t("HIKIBIBOX")}<br /><em>{t("sessions.")}</em></span><img className="cover-brand" src="/branding/logo-espiral-blanco-transparente.png" alt="" /><small>{t("YOUR SOUND, YOUR SPACE")}</small></>}</div>; }
  function lyricTools(){return <><LyricsTools karaoke={karaoke} onKaraoke={changeKaraoke} disabled={!track} offset={lyricPrefs.offset} onOffset={lyricPrefs.setOffset} onImport={lyricPrefs.importLrc} onReset={lyricPrefs.reset} custom={lyricPrefs.custom} translate={translateLyrics} onTranslate={setTranslateLyrics} from={translationFrom} to={translationTo} onFrom={code=>setTranslationFrom(languages[code]?code:'en')} onTo={code=>setTranslationTo(languages[code]?code:'es')} onError={setMessage}/>{translation.error && <small className="translation-error" role="status">{translation.error}</small>}</>;}
  function playerMenu(){const busy=!!track&&['queued','downloading'].includes(downloads.statuses[track.id]);return <PlayerTrackMenu disabled={!track} actions={[{id:'like',label:isFavorite?'Quitar de favoritos':'Añadir a favoritos',run:favorite},{id:'queue',label:'A continuación',run:()=>setQueueOpen(true)},{id:'timer',label:'Temporizador',run:()=>setSleepOpen(true)},{id:'cover',label:'Cambiar portada…',run:()=>coverInput.current?.click()},{id:'expand',label:expanded?'Cerrar vista expandida':'Abrir vista expandida',run:()=>{void(expanded?closeExpanded():openExpanded());}},{id:'download',label:busy?'Descarga en curso…':track&&downloaded.includes(track.id)?'Eliminar descarga':'Descargar música',disabled:busy,run:()=>{if(track)void downloads.toggle(track);}},{id:'remove',label:'Quitar de la cola',run:remove}]}/>;}
  function playDiscoveryMix(items:CatalogTrack[]){if(!online)items=items.filter(t=>downloaded.includes(t.id));if(!items.length)return;radioGeneration.current++;radioSeed.current=items[0];radioTask.current=null;radioNext.current=false;explicitSession.current=true;history.current=[];setShuffle(false);const songs=items.map(asTrack);sessionOrder.current=songs.map(s=>s.id);setQueue(list=>[...list,...songs.filter(s=>!list.some(t=>t.id===s.id))]);nextRef.current=songs.slice(1).map(s=>s.id);setUpNext(nextRef.current);globalNotices.show({id:'playlist-loaded',kind:'playlist',title:'Mix listo',body:songs.length+' canciones disponibles',tone:'success'});void playCatalog(items[0]);}
  function controls() { return <div className="controls">
    {(loadingAudio||catalogPending)&&<small className="buffering-status" role="status">Cargando audio…</small>}
    <div className="timeline"><input aria-label={t("Progreso de reproducción")} type="range" min={0} max={duration || 1} step="0.1" value={Math.min(time, duration || 1)} disabled={!duration} onChange={e => seek(Number(e.target.value))} /><div><span>{clock(time)}</span><span>{clock(duration)}</span></div></div>
    <div className="transport"><button aria-label={t("Aleatorio")} aria-pressed={shuffle} onClick={toggleShuffle}><Icon name="shuffle" size={20} /></button><button aria-label={t("Anterior")} disabled={!track} onClick={() => advance(-1)}><Icon name="previous" /></button><button className="play" aria-label={playing ? t("Pausar") : t("Reproducir")} disabled={!track} onClick={toggle}>{loadingAudio || catalogPending ? <BrandLoading label="Cargando audio" motion={motion} /> : <Icon name={playing ? 'pause' : 'play'} size={24} />}</button><button aria-label={t("Siguiente")} disabled={!track} onClick={() => advance(1)}><Icon name="next" /></button><button aria-label={`Repetir: ${repeat === 'off' ? 'desactivado' : repeat === 'all' ? 'cola' : 'una'}`} aria-pressed={repeat !== 'off'} onClick={() => setRepeat(repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off')}><Icon name="repeat" size={20} />{repeat === 'one' && <sup className="repeat-one">1</sup>}</button></div>
    <label className="volume"><Icon name="volume" size={17} /><input aria-label={t("Volumen")} type="range" min="0" max="1" step="0.01" value={volume} onChange={e => setVolume(Number(e.target.value))} /><span>{Math.round(volume * 100)}%</span></label>
  </div>; }

  function playbackPanel(){return (<aside className={"now-playing"+(studio?" studio-dock":"")}><div className="rail-header"><p className="eyebrow">{t("AHORA SUENA")}</p></div>
          {cover()}{officialArt&&<a className="artwork-credit" href={officialArt.sourceUrl} target="_blank" rel="noreferrer">{t("Carátula · Ver en iTunes ↗")}</a>}<div className="track-title"><div><h2>{track?.title ?? 'Sin reproducción'}</h2>{track&&<button className="row-artist" onClick={()=>setArtistOpen(track.artist)}>{track.artist}</button>}{track?.codec && <span className="codec-badge">{track.codec.startsWith('mp4a') ? t("AAC") : track.codec.toUpperCase()}{track.bitrate ? ` · ${Math.round(track.bitrate)} kbps` : t("")}</span>}</div><button aria-label={t("Favorito actual")} aria-pressed={isFavorite} disabled={!track} onClick={favorite}><Icon name="heart" filled={isFavorite} /></button>{playerMenu()}</div>{controls()}{studio&&<button className="dock-lyrics" aria-label="Abrir letras" title="Abrir letras" disabled={!track} onClick={()=>void openExpanded()}><Icon name="lyrics"/></button>}<AudioVisualizer audio={audio.current} enabled={preferences.visualizer&&!studio} playing={playing} trackId={currentId}/>
          {preferences.normalize&&gainStatus&&<small className="catalog-note gain-status">{gainStatus}</small>}{!studio&&<div className="lyrics-card"><p className="eyebrow">{t("LETRAS")}</p>{lyricTools()}<LyricsPanel key={currentId} karaoke={karaoke} duration={duration||track?.duration||0} playbackClock={()=>audio.current?.currentTime||0} running={playing&&!expanded} currentTime={time} lines={lyricLines} offset={lyricPrefs.offset} custom={lyricPrefs.custom} translations={translation.texts} plain={automaticLyrics.plain} status={automaticLyrics.status} onRetry={automaticLyrics.retry} onSeek={seek} /></div>}

        </aside>);}
  return <main className={`vax ${studio?'studio':''} layout-${appearance.layout} ${themeLight ? 'light' : ''} ${motion ? '' : 'still'} ${themes.theme ? 'box-themed' : ''}`} style={{ '--art': track?.color ?? '#9476a8', '--ui-font': fonts[font].family, '--lyrics-font': fonts[lyricsFont].family, '--lyrics-size': preferences.lyricsSize+'px', '--ui-size': preferences.uiSize+'px', ...(themes.theme ? themeVariables(themes.theme) : {}), ...accentVariables(themes.theme?.colors.accent||accent) } as CSSProperties}>
    {starting && <div className="startup"><BrandLoading label="HIKIBIBOX" entrance motion={motion} /><p>{t("Tu música empieza aquí.")}</p><button onClick={() => setStarting(false)}>{t("Entrar ahora")}<Icon name="arrow" size={16} /></button></div>}
    <div className="app-layout" inert={expanded || starting || welcome || themesOpen}>
      <aside className="sidebar"><a className="brand" href="#"><img src={logo} alt="" /><span>{t("HIKIBI")}<strong>{t("BOX")}</strong></span></a><ProfileWidget profile={profile} onClick={()=>navigateSocial('profile')}/><p className="eyebrow">{t("TU BIBLIOTECA")}</p>
        <nav aria-label={t("Biblioteca")}><button aria-label={t("Inicio")} title={studio?t("Inicio"):undefined} className={view === 'discover' ? 'selected' : ''} onClick={() => {setSocialView(null);setSettings(false);setPersonalizing(false);setView('discover');setArtistOpen('');setSearchText('');setSearchRequest(p=>({query:'',revision:p.revision+1}));}}><Icon name="home" /> {t("Inicio")}</button><button aria-label={t("Tu biblioteca")} title={studio?t("Tu biblioteca"):undefined} className={view === 'all' ? 'selected' : ''} onClick={() => {setSocialView(null);setSettings(false);setPersonalizing(false);setView('all');setArtistOpen('');}}><Icon name="library" /> {t("Tu biblioteca")}</button><button aria-label={t("Descargas")} title={studio?t("Descargas"):undefined} className={view === 'downloads' ? 'selected' : ''} onClick={() => {setSocialView(null);setSettings(false);setPersonalizing(false);setView('downloads');setArtistOpen('');}}><Icon name="download" /> {t("Descargas")}</button><button aria-label={t("Artistas")} title={studio?t("Artistas"):undefined} className={view==='artists'?'selected':''} onClick={()=>{setSocialView(null);setSettings(false);setPersonalizing(false);setView('artists');setArtistOpen('');}}><Icon name="music"/> {t("Artistas")}</button><button aria-label={t("Favoritos")} title={studio?t("Favoritos"):undefined} className={view==="favorites"?"selected":""} onClick={()=>{setSocialView(null);setSettings(false);setArtistOpen("");setView("favorites");}}><Icon name="heart"/>{t("Favoritos")}</button></nav>
        <div className="sidebar-note"><Icon name="music" /><h3>{t("Solo tú y tu música.")}</h3><p>{t("Tus canciones, tus playlists y tus letras en un solo lugar.")}</p></div><SocialIcons/><button aria-label={t("Ajustes")} title={studio?t("Ajustes"):undefined} className="settings-link" onClick={() => {setSocialView(null);setSettings(!settings);}}><Icon name="settings" size={18} /> {t("Ajustes")}</button>
      </aside>
      <section className="workspace"><header className="topbar"><form className="header-search" role="search" onSubmit={event => { event.preventDefault(); setSocialView(null);setSettings(false);setPersonalizing(false); setArtistOpen('');setView('discover'); setSearchRequest(previous => ({ query: searchText.trim(), revision: previous.revision + 1 })); }}><Icon name="search" size={19} /><input aria-label={t("Buscar canciones o artistas")} placeholder={t("¿Qué quieres reproducir?")} maxLength={300} value={searchText} onChange={event => setSearchText(event.target.value)} /><button type="submit" aria-label={t("Buscar")}><Icon name="arrow" size={18} /></button></form><button aria-label="Cambiar diseño" aria-pressed={studio} onClick={()=>setStudio(value=>!value)}><Icon name="grid"/></button><ReleaseNotice socialNotices={social.snapshot.notices} onSocial={navigateSocial} demoSession={social.demoSession}/><button aria-label={t("Más opciones")} onClick={()=>setAppMenu(true)}><Icon name="more" size={22}/></button><span className="status-dot">{playing ? t("REPRODUCIENDO") : t("A TU RITMO")}</span></header>
        <div className={"content "+(settings?"settings-active":"")}><section className="library">{socialView?<SocialWorkspace profileLink={profileLink} route={socialView.route} userId={socialView.userId} profile={profile} save={saveProfile} onResetWelcome={()=>setWelcome(true)} music={track?{title:track.title,artist:track.artist,cover:track.cover,playing}:null} social={social} onNavigate={navigateSocial} onClose={()=>setSocialView(null)} onPreferences={()=>{setSocialView(null);setPersonalizing(true);}}/>:settings?<SettingsDialog accent={themes.theme?.colors.accent||accent} onAccent={changeAccent} onPersonalize={()=>{setSettings(false);setPersonalizing(true);}} onClose={()=>setSettings(false)} onThemes={()=>{setSettings(false);setThemesOpen(true);}} onProfile={()=>navigateSocial('edit')} onAccount={()=>navigateSocial('account')} light={themeLight} onLight={value=>{try{themes.apply(null);setLight(value);}catch(error){setMessage(error instanceof Error?error.message:'No se pudo guardar.');}}} motion={motion} onMotion={setMotion} font={font} onFont={setFont} lyricsFont={lyricsFont} onLyricsFont={setLyricsFont} preferences={preferences} onPreferences={setPreferences} volume={volume} onVolume={setVolume} onClearCache={clearMusicCache}/>:personalizing?<MusicPersonalization onClose={()=>setPersonalizing(false)}/>:artistOpen?<ArtistPanel name={artistOpen} provider={preferences.provider} following={taste.artists.some(a=>artistKey(a)===artistKey(artistOpen))} onFollow={()=>followArtist(artistOpen)} onBack={()=>setArtistOpen('')} onPlay={playResult} actions={songActions} onDiscover={discover} currentId={currentId}/>:view==='artists'?<section className="followed-artists"><h1>{t("Artistas que sigues")}</h1><div>{uniqueArtists(taste.artists).map(name=><button key={name} onClick={()=>setArtistOpen(name)}>{artistPicture(name)?<img src={artistPicture(name)} alt=""/>:<span>{name.slice(0,1)}</span>}<strong>{name}</strong></button>)}</div>{!taste.artists.length&&<p>{t("Busca un artista y pulsa Seguir.")}</p>}</section>:view==='discover'&&searchRequest.query.trim()?<CatalogPanel actions={songActions} taste={taste} onSession={startSession} onMix={startMix} provider={preferences.provider} musicOnly={preferences.musicOnly} searchRequest={searchRequest} playing={playing} onPlay={playResult} pendingId={catalogPending} motion={motion} localTracks={queue.map(item=>({...item,lyrics:item.id===currentId?lyricLines:item.lyrics}))} onLocalPlay={id=>{const item=queue.find(s=>s.id===id);if(item)playResult({id:item.id,title:item.title,artist:item.artist,genre:item.album,duration:item.duration||0,cover:item.cover});}}/>:<>{view==='discover'&&<section className="session-hero"><div><h1>{t("Descubre tu próxima canción")}</h1><button className="hero-play" onClick={()=>void startSession()}><Icon name="play"/> {t("Mi sesión")}</button></div><Companion expression={playing?'listening':'idle'}/></section>}{view==='discover'?<DiscoveryHome showMixes={preferences.showMixes} showDiscovery={preferences.showDiscovery} songs={queue} taste={taste} name={profile.name} provider={preferences.provider} online={online} actions={songActions} onPlay={playResult} onMix={playDiscoveryMix}/>:library()}</>} </section>
{playbackPanel()}</div>
      </section>
    </div>
    {settings&&track&&!studio&&<footer className="settings-mini-player"><div><strong>{track.title}</strong><small>{track.artist}</small></div>{controls()}</footer>}
    {appMenu&&<SessionDialog title={t("Opciones")} onClose={()=>setAppMenu(false)}><div className="session-options"><button onClick={()=>{setAppMenu(false);setQueueOpen(true);}}>{t("A continuación")}</button><button onClick={()=>{setAppMenu(false);setSleepOpen(true);}}>{t("Temporizador")}</button><button onClick={()=>{setAppMenu(false);setShortcuts(true);}}>{t("Atajos de teclado")}</button><button onClick={()=>{setAppMenu(false);setSocialView(null);setSettings(true);}}>{t("Ajustes")}</button></div></SessionDialog>}
    {<PlaylistImport open={importOpen} onOpen={()=>setImportOpen(true)} provider={preferences.provider} onClose={()=>setImportOpen(false)} onSave={(name,tracks)=>{const songs=tracks.map(asTrack);const nextSongs=[...queue,...songs.filter(s=>!queue.some(t=>t.id===s.id))];const nextPlaylists=[...playlists,{id:crypto.randomUUID(),name,trackIds:songs.map(s=>s.id)}];saveSongs(nextSongs);localStorage.setItem('hb-playlists-v1',JSON.stringify(nextPlaylists));setQueue(nextSongs);setPlaylists(nextPlaylists);}}/>}
    {queueOpen&&<SessionDialog title={t("Cola de reproducción")} onClose={()=>setQueueOpen(false)}><div className="queue-now" aria-label="Canción actual"><span className="queue-cover">{track?.cover?<img src={track.cover} alt=""/>:<Icon name="music"/>}</span><div><small>{t("Ahora:")}</small><strong>{track?.title||'Sin reproducción'}</strong><span>{track?.artist}</span></div></div><h3>A continuación</h3><p className="catalog-note">{t("Arrastra las canciones o usa las flechas. La reproducción seguirá este orden.")}</p>{upNext.length===0&&<p>{t("Añade canciones desde el botón de tres puntos.")}</p>}<ol className="queue-list">{upNext.map((id,i)=>{const song=queue.find(t=>t.id===id);return <li draggable key={id+'-'+i} onDragStart={()=>{dragged.current=i;}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();setUpNext(ids=>moveItem(ids,dragged.current,i));dragged.current=-1;}}><span className="queue-cover">{song?.cover?<img src={song.cover} alt=""/>:<Icon name="music" size={20}/>}</span><span>{song?.title||id}<small>{song?.artist}</small></span><small>{durationLabel(song?.duration)}</small><button aria-label={t("Subir ")+song?.title} disabled={i===0} onClick={()=>setUpNext(ids=>moveItem(ids,i,i-1))}>↑</button><button aria-label={t("Bajar ")+song?.title} disabled={i===upNext.length-1} onClick={()=>setUpNext(ids=>moveItem(ids,i,i+1))}>↓</button><button aria-label={t("Quitar de la fila ")+song?.title} onClick={()=>{setUpNext(ids=>ids.filter((_,j)=>j!==i));globalNotices.show({id:'queue-change',kind:'queue',title:'Canción eliminada de la cola',body:song?.title});}}><Icon name="close" size={16}/></button></li>;})}</ol>{upNext.length>0&&<button onClick={()=>{setUpNext([]);globalNotices.show({id:'queue-change',kind:'queue',title:'Cola vacía'});}}>{t("Vaciar fila")}</button>}</SessionDialog>}
    {sleepOpen&&<SessionDialog title={t("Temporizador")} onClose={()=>setSleepOpen(false)}><p>{t("Detiene la música al terminar. No apaga Windows.")}</p><div className="session-options">{[15,30,45,60,90].map(n=><button key={n} onClick={()=>{setSleepAt(Date.now()+n*60000);setSleepOpen(false);}}>{t("Dentro de")} {n} {t("minutos")}</button>)}<form className="custom-timer" onSubmit={e=>{e.preventDefault();const n=Number(customMinutes);if(Number.isFinite(n)&&n>=1&&n<=35791){setSleepAt(Date.now()+n*60000);setSleepOpen(false);}}}><label htmlFor="custom-minutes">{t("Personalizado · minutos")}</label><div><input id="custom-minutes" type="number" required min="1" max="35791" step="1" value={customMinutes} onChange={e=>setCustomMinutes(e.target.value)}/><button type="submit">{t("Iniciar")}</button></div></form>{sleepAt&&<><p>{t("Se detendrá a las")}{new Date(sleepAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}.</p><button onClick={()=>setSleepAt(null)}>{t("Cancelar temporizador")}</button></>}</div></SessionDialog>}
    {shortcuts&&<SessionDialog title={t("Atajos de teclado")} onClose={()=>setShortcuts(false)}><dl className="shortcut-list"><dt>{t("Espacio")}</dt><dd>{t("Reproducir / pausar")}</dd><dt>{t("Ctrl + → / ←")}</dt><dd>{t("Siguiente / anterior")}</dd><dt>{t("Ctrl + K")}</dt><dd>{t("Buscar música")}</dd><dt>{t("Ctrl + Q")}</dt><dd>{t("Abrir la cola")}</dd><dt>{t("Esc")}</dt><dd>{t("Cerrar ventana")}</dd><dt>?</dt><dd>{t("Ver estos atajos")}</dd></dl></SessionDialog>}
    <input ref={coverInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={importCover} />
    {deckSources.map((source,index)=><audio key={index} data-active={deckIndex===index?'true':'false'} ref={node=>{decks.current[index]=node;if(index===deckIndexRef.current)audio.current=node;}} src={source.streamType==='hls'?undefined:source.url||undefined} preload={index===deckIndex?"auto":"metadata"} crossOrigin={['http://offline.localhost/','http://music-cache.localhost/'].some(prefix=>source.url.startsWith(prefix))?'anonymous':undefined}
      onLoadStart={e=>{if(e.currentTarget===audio.current)setLoadingAudio(wantsPlay.current);}}
      onWaiting={e=>{if(e.currentTarget===audio.current&&wantsPlay.current)setLoadingAudio(true);}}
      onCanPlay={e=>{if(e.currentTarget===audio.current){setLoadingAudio(false);if(wantsPlay.current&&e.currentTarget.paused)void play();}}}
      onPlaying={e=>{if(e.currentTarget===audio.current){setLoadingAudio(false);needsResolve.current=null;startFade();if(track&&notifiedTrack.current!==currentId){notifiedTrack.current=currentId;globalNotices.show({id:'track-loaded',kind:'music',title:track.title,body:track.artist,image:track.cover,tone:'success'});}}}}
      onLoadedMetadata={e=>{if(e.currentTarget===audio.current)handleMetadata();}}
      onTimeUpdate={e=>{if(e.currentTarget===audio.current){const next=e.currentTarget.currentTime;setTime(previous=>pageVisible||Math.floor(previous)!==Math.floor(next)?next:previous);}}}
      onPlay={e=>{if(e.currentTarget===audio.current)setPlaying(true);}}
      onPause={e=>{if(e.currentTarget===audio.current){finishFade();setPlaying(false);setLoadingAudio(false);}}}
      onEnded={e=>{if(e.currentTarget===audio.current)advance(1,true);}}
      onError={e=>{e.currentTarget.dataset.failed='true';if(e.currentTarget===audio.current&&source.url)void handleAudioError();}}/>)}
    <GlobalNotifications/>{message&&<NoticeSource notice={{id:'player-status',kind:/no se pud|error|fallo/i.test(message)?'error':/descarg/i.test(message)?'download':/playlist/i.test(message)?'playlist':/fila|cola/i.test(message)?'queue':'notice',title:t(message),tone:/no se pud|error|fallo/i.test(message)?'error':'info',onDismiss:()=>setMessage('')}}/>}

    {expanded && <div ref={expandedPanel} tabIndex={-1} className={"immersive "+(!(showExpandedLyrics&&(lyricLines.length||automaticLyrics.plain))?"lyrics-hidden":"")} role="dialog" aria-modal="true" aria-label={t("Reproductor a pantalla completa")}><div className="ambient"><i /><i /><i /></div><header><span className="eyebrow">{t("HIKIBIBOX / AHORA SUENA")}</span><button aria-label={t("Mostrar letras")} aria-pressed={showExpandedLyrics} onClick={()=>setShowExpandedLyrics(v=>!v)}><Icon name="lyrics" size={22}/></button><button aria-label={t("Salir de pantalla completa")} onClick={() => void closeExpanded()}><Icon name="minimize" size={22} /></button></header>{showExpandedLyrics&&!lyricLines.length&&!automaticLyrics.plain&&<p className="lyrics-availability" role="status">{automaticLyrics.status==='loading'?'Buscando letras…':automaticLyrics.status==='error'?'No se pudieron cargar las letras.':'Esta canci\u00f3n no tiene letras disponibles.'}</p>}<div className="immersive-grid"><section>{cover(true)}<div className="track-title"><div><h2>{track?.title ?? 'Elige una canción'}</h2><p>{track?.artist}</p></div><button aria-label={t("Favorito actual")} aria-pressed={isFavorite} disabled={!track} onClick={favorite}><Icon name="heart" filled={isFavorite} /></button>{playerMenu()}</div>{controls()}</section>{showExpandedLyrics&&!!(lyricLines.length||automaticLyrics.plain)&&<section className="immersive-lyrics"><p className="eyebrow">{t("CADA PALABRA, A SU TIEMPO")}</p>{lyricTools()}<LyricsPanel key={currentId} karaoke={karaoke} duration={duration||track?.duration||0} playbackClock={()=>audio.current?.currentTime||0} running={playing&&expanded} currentTime={time} lines={lyricLines} offset={lyricPrefs.offset} custom={lyricPrefs.custom} translations={translation.texts} plain={automaticLyrics.plain} status={automaticLyrics.status} onRetry={automaticLyrics.retry} onSeek={seek} /></section>}</div><footer><span>{track?.album}</span><span>{t("SONIDO SIN DISTRACCIONES")}</span></footer></div>}
    {themesOpen && <ThemeGallery themes={themes} onClose={() => {setThemesOpen(false);setSettings(true);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.theme-launch')?.focus());}}/>}
    {!starting && welcome && <WelcomeDialog profile={profile} save={saveProfile} onContinue={()=>{setWelcome(false);setPersonalizing(false);}} />}
  </main>;
}
