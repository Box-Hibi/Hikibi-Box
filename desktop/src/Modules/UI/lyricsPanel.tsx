import {t} from './i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import {karaokeWords, type LyricLine} from './playback';
import type { LyricsResult } from './automaticLyrics';
import Icon from './Icon';
import {usePageVisible} from './usePageVisible';
export default function LyricsPanel({ currentTime, lines = [], onSeek, plain = '', status = 'idle', onRetry, offset = 0, translations = {}, custom = false, playbackClock, running = false, karaoke = true, duration = 0 }: {
  playbackClock?:()=>number;running?:boolean;karaoke?:boolean;duration?:number;
  offset?: number; translations?: Record<string,string>; custom?: boolean;
  currentTime: number; lines?: LyricLine[]; onSeek?: (time: number) => void;
  plain?: string; status?: LyricsResult['status']; onRetry?: () => void;
}) {
  const [,setPrecise]=useState(currentTime);const clockRef=useRef(playbackClock);clockRef.current=playbackClock;const timed=useMemo(()=>lines.map((line,i)=>karaokeWords(line,lines[i+1]?.time,duration)),[lines,duration]);const hasWords=karaoke&&timed.some(words=>words.length);
  const visible=usePageVisible();
  const boundaries=useMemo(()=>[...new Set([...lines.map(l=>l.time),...timed.flatMap(words=>words.map(w=>w.time))])].sort((a,b)=>a-b),[lines,timed]);
  useEffect(()=>{
   if(!running||!hasWords||!visible)return;
   let timer:ReturnType<typeof setTimeout>,previous=-2;
   const tick=()=>{const time=(clockRef.current?.()??0)+offset;let low=0,high=boundaries.length;while(low<high){const mid=(low+high)>>>1;if(boundaries[mid]<=time)low=mid+1;else high=mid;}
    if(low!==previous){previous=low;setPrecise(value=>value+1);}
    timer=setTimeout(tick,Math.max(16,Math.min(250,((boundaries[low]??time+.25)-time)*1000)));
   };tick();return()=>clearTimeout(timer);
  },[running,hasWords,visible,boundaries,offset]);
  const displayTime=running&&hasWords&&visible&&playbackClock?playbackClock():currentTime;
  const container = useRef<HTMLDivElement>(null);
  const active = lines.reduce((result, line, index) => displayTime + offset >= line.time ? index : result, -1);
  useEffect(() => {
    if (!visible) return;
    const box = container.current;
    const line = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box && line) box.scrollTo({ top: line.offsetTop - box.offsetTop - box.clientHeight / 2 + line.clientHeight / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    if (box && active < 0) box.scrollTop = 0;
  }, [active, lines, visible]);
  const text = status === 'loading' ? 'Buscando la letra…' : status === 'instrumental' ? 'Esta canción es instrumental.' : status === 'error' ? 'No pudimos conectar con el proveedor de letras.' : status === 'missing' ? 'Todavía no hay letra disponible para esta canción.' : 'Elige una canción para ver su letra.';
  return <div ref={container} className={"lyrics-lines"+(karaoke?" karaoke-enabled":"")} aria-label={lines.length ? t("Letras sincronizadas") : t("Letra de la canción")} tabIndex={0}>
    {karaoke && lines.length > 0 && !hasWords && <small className="lyrics-capability">Sincronizaci?n por l?nea ? Esta fuente no incluye tiempos por palabra</small>}
    {lines.length ? lines.map((line, index) => <button key={`${line.time}-${index}`} className={`lyric-line ${active === index ? 'active' : ''}`} data-karaoke-position={active===index?"current":index===active+1?"next":"other"} aria-current={active === index ? 'true' : undefined} onClick={() => onSeek?.(Math.max(0, line.time - offset))}><span>{karaoke&&timed[index].length ? timed[index].map((word,i) => <span key={i} className={active===index&&displayTime+offset>=word.time ? (!timed[index][i+1]||displayTime+offset<timed[index][i+1].time?"lyric-word sung-word current-word":"lyric-word sung-word") : "lyric-word"}>{word.text}</span>) : line.text}</span>{translations[line.text] && <small className="lyric-translation">{translations[line.text]}</small>}</button>) : plain ? <div className="plain-lyrics"><small>{t("Letra sin sincronización")}</small>{plain.split('\n').map((line, index) => <p className="lyric-line" key={index}>{line || '\u00a0'}</p>)}</div> : <div className="lyrics-empty"><Icon name="lyrics" size={32} /><p role="status">{text}</p>{status === 'error' && <button className="chrome-button" onClick={onRetry}>{t("Reintentar letras")}</button>}</div>}

  </div>;
}
