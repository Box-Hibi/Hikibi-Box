import { useEffect, useRef, useState } from 'react';
import type { LyricLine } from './playback';
import type { LyricsResult } from './automaticLyrics';
import Icon from './Icon';
export default function LyricsPanel({ currentTime, lines = [], onSeek, plain = '', status = 'idle', onRetry, offset = 0, translations = {}, custom = false, playbackClock, running = false }: {
  playbackClock?:()=>number;running?:boolean;
  offset?: number; translations?: Record<string,string>; custom?: boolean;
  currentTime: number; lines?: LyricLine[]; onSeek?: (time: number) => void;
  plain?: string; status?: LyricsResult['status']; onRetry?: () => void;
}) {
  const [precise,setPrecise]=useState(currentTime);const clockRef=useRef(playbackClock);clockRef.current=playbackClock;const hasWords=lines.some(l=>l.words?.length);
  useEffect(()=>{if(!running)return;let frame=0,last=0;const tick=(now:number)=>{if(now-last>=50){last=now;setPrecise(clockRef.current?.()??0);}frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[running,hasWords,lines]);
  const displayTime=running?precise:currentTime;
  const container = useRef<HTMLDivElement>(null);
  const active = lines.reduce((result, line, index) => displayTime + offset >= line.time ? index : result, -1);
  useEffect(() => {
    const box = container.current;
    const line = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box && line) box.scrollTo({ top: box.scrollTop + line.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + line.clientHeight / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [active]);
  const text = status === 'loading' ? 'Buscando la letra…' : status === 'instrumental' ? 'Esta canción es instrumental.' : status === 'error' ? 'No pudimos conectar con el proveedor de letras.' : status === 'missing' ? 'Todavía no hay letra disponible para esta canción.' : 'Elige una canción para ver su letra.';
  return <div ref={container} className="lyrics-lines" aria-label={lines.length ? 'Letras sincronizadas' : 'Letra de la canción'} tabIndex={0}>
    {lines.length ? lines.map((line, index) => <button key={`${line.time}-${index}`} className={`lyric-line ${active === index ? 'active' : ''}`} aria-current={active === index ? 'true' : undefined} onClick={() => onSeek?.(Math.max(0, line.time - offset))}><span>{line.words?.length ? line.words.map((word,i) => <span key={i} className={active === index && displayTime + offset >= word.time && (!line.words?.[i+1] || displayTime + offset < line.words[i+1].time) ? 'lyric-word current-word' : (displayTime + offset >= word.time ? 'lyric-word sung-word' : 'lyric-word')}>{word.text}</span>) : line.text}</span>{translations[line.text] && <small className="lyric-translation">{translations[line.text]}</small>}</button>) : plain ? <div className="plain-lyrics"><small>Letra sin sincronización</small>{plain.split('\n').map((line, index) => <p className="lyric-line" key={index}>{line || '\u00a0'}</p>)}</div> : <div className="lyrics-empty"><Icon name="lyrics" size={32} /><p role="status">{text}</p>{status === 'error' && <button className="chrome-button" onClick={onRetry}>Reintentar letras</button>}</div>}
    {(lines.length > 0 || !!plain) && <small className="lyrics-source">{custom ? 'Letra propia · archivo LRC' : 'Letras: LRCLIB'}</small>}
  </div>;
}
