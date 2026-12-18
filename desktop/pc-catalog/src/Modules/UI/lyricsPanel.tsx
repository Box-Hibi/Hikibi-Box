import {fold} from './desktop/search16'
import { useEffect, useRef, useState, useMemo } from 'react';
import type { LyricLine } from './playback';
import type { LyricsResult } from './automaticLyrics';
import Icon from './Icon';
export default function LyricsPanel({ currentTime, lines = [], onSeek, plain = '', status = 'idle', onRetry, offset = 0, translations = {}, custom = false, playbackClock, running = false }: {
  playbackClock?:()=>number;running?:boolean;
  offset?: number; translations?: Record<string,string>; custom?: boolean;
  currentTime: number; lines?: LyricLine[]; onSeek?: (time: number) => void;
  plain?: string; status?: LyricsResult['status']; onRetry?: () => void;
}) {
  const [phrase,setPhrase]=useState('')
  const [index,setIndex]=useState(0)
  const found=useMemo(()=>{
    const key=fold(phrase)
    return key?lines.flatMap((l,i)=>fold(l.text).includes(key)?[i]:[]):[]
  },[lines,phrase])
  function jump(delta:number){
    if(!found.length)return
    const i=(index+delta+found.length)%found.length
    setIndex(i)
    onSeek?.(Math.max(0,lines[found[i]].time-offset))
  }
  const [precise,setPrecise]=useState(currentTime);const clockRef=useRef(playbackClock);clockRef.current=playbackClock;const hasWords=useMemo(()=>lines.some(l=>l.words?.length),[lines]);
  const activeAt=useMemo(()=>{
    const ordered=lines.every((line,i)=>!i||lines[i-1].time<=line.time);
    return (seconds:number)=>{
      const t=seconds+offset;
      if(!ordered)return lines.reduce((n,l,i)=>t>=l.time?i:n,-1);
      let lo=0,hi=lines.length;
      while(lo<hi){const mid=(lo+hi)>>>1;if(lines[mid].time<=t)lo=mid+1;else hi=mid}
      return lo-1
    }
  },[lines,offset]);
  useEffect(()=>{
    if(!running||!lines.length)return;
    let timer=0,last=-2,word=-2;
    const tick=()=>{
      clearTimeout(timer);
      if(document.hidden)return;
      const t=clockRef.current?.()??0;
      const index=activeAt(t);
      const k=hasWords?lines[index]?.words?.findIndex(w=>w.time>t+offset)??-1:-1;
      if(last!==index||word!==k){setPrecise(t);last=index;word=k}
      const next=lines[index+1]?.time
      const wordTime=k>=0?lines[index]?.words?.[k]?.time:undefined
      const boundary=wordTime??next
      const delay=boundary===undefined?400:(boundary-t-offset)*1000
      timer=window.setTimeout(tick,Math.min(400,Math.max(24,delay)))
    };
    const media=document.querySelector('audio[data-active=true]')
    media?.addEventListener('seeked',tick)
    tick();document.addEventListener('visibilitychange',tick);
    return()=>{clearTimeout(timer);media?.removeEventListener("seeked",tick);document.removeEventListener('visibilitychange',tick)}
  },[running,hasWords,lines,activeAt,offset]);
  const displayTime=running?precise:currentTime;
  const container = useRef<HTMLDivElement>(null);
  const active = activeAt(displayTime);
  useEffect(() => {
    const box = container.current;
    const line = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (box && line) box.scrollTo({ top: box.scrollTop + line.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + line.clientHeight / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [active]);
  const text = status === 'loading' ? 'Buscando la letra…' : status === 'instrumental' ? 'Esta canción es instrumental.' : status === 'error' ? 'No pudimos conectar con el proveedor de letras.' : status === 'missing' ? 'Todavía no hay letra disponible para esta canción.' : 'Elige una canción para ver su letra.';
  return <>
    {!!lines.length&&<div className="s16-find">
      <input type="search" aria-label="Buscar verso" placeholder="Buscar verso" value={phrase}
        onChange={e=>{setPhrase(e.target.value);setIndex(0)}}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();jump(0)}}}/>
      {phrase&&<span>{found.length?index+1:0}/{found.length}</span>}
      <button disabled={!found.length} aria-label="Verso anterior" onClick={()=>jump(-1)}>↑</button>
      <button disabled={!found.length} aria-label="Verso siguiente" onClick={()=>jump(1)}>↓</button>
    </div>}
    <div ref={container} className="lyrics-lines" aria-label={lines.length ? 'Letras sincronizadas' : 'Letra de la canción'} tabIndex={0}>
    {lines.length ? lines.map((line, index) => <button key={`${line.time}-${index}`} className={`lyric-line ${index===found[0]||found.includes(index)?'s16-match':''} ${active === index ? 'active' : ''}`} aria-current={active === index ? 'true' : undefined} onClick={() => onSeek?.(Math.max(0, line.time - offset))}><span>{line.words?.length ? line.words.map((word,i) => <span key={i} className={active === index && displayTime + offset >= word.time && (!line.words?.[i+1] || displayTime + offset < line.words[i+1].time) ? 'lyric-word current-word' : (displayTime + offset >= word.time ? 'lyric-word sung-word' : 'lyric-word')}>{word.text}</span>) : line.text}</span>{translations[line.text] && <small className="lyric-translation">{translations[line.text]}</small>}</button>) : plain ? <div className="plain-lyrics"><small>Letra sin sincronización</small>{plain.split('\n').map((line, index) => <p className="lyric-line" key={index}>{line || '\u00a0'}</p>)}</div> : <div className="lyrics-empty"><Icon name="lyrics" size={32} /><p role="status">{text}</p>{status === 'error' && <button className="chrome-button" onClick={onRetry}>Reintentar letras</button>}</div>}
    {(lines.length > 0 || !!plain) && <small className="lyrics-source">{custom ? 'Letra propia · archivo LRC' : 'Letras: LRCLIB'}</small>}
  </div></>;
}
