import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { parseLrc } from './playback';
import type { LyricLine } from './playback';

type RawLyrics = { syncedLyrics?: string | null; plainLyrics?: string | null; instrumental?: boolean };
export type LyricsResult = { status: 'idle' | 'loading' | 'ready' | 'missing' | 'instrumental' | 'error'; lines: LyricLine[]; plain: string };
const empty: LyricsResult = { status: 'idle', lines: [], plain: '' };
const cache = new Map<string, LyricsResult>();

export function useAutomaticLyrics(title: string, artist: string, duration: number, enabled = true) {
  const seconds = Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 0;
  const requestKey = JSON.stringify([title, artist, seconds, enabled]);
  const [state, setState] = useState<{key:string;result:LyricsResult}>({key:requestKey,result:empty});
  const result = state.key===requestKey ? state.result : {...empty,status:enabled&&title&&artist?'loading' as const:'idle' as const};
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const setResult=(result:LyricsResult)=>setState({key:requestKey,result});
    if (!enabled || !title || !artist) { setResult(empty); return; }
    const seconds = Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 0;
    const key = JSON.stringify([title, artist, seconds]);
    if (!retry && cache.has(key)) { setResult(cache.get(key)!); return; }
    let current = true;
    const controller = new AbortController();
    setResult({ ...empty, status: 'loading' });
    async function load() {
      let raw: RawLyrics | null;
      if (isTauri()) raw = await invoke<RawLyrics | null>('get_track_lyrics', { title, artist, duration: seconds });
      else {
        const params = new URLSearchParams({ track_name: title, artist_name: artist });
        if (seconds) params.set('duration', String(seconds));
        const response = await fetch('https://lrclib.net/api/get?' + params, { credentials: 'omit', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) });
        if (response.status === 404) raw = null;
        else { if (!response.ok) throw new Error('LRCLIB unavailable'); raw = await response.json(); }
      }
      const lines = typeof raw?.syncedLyrics === 'string' ? parseLrc(raw.syncedLyrics) : [];
      const plain = typeof raw?.plainLyrics === 'string' ? raw.plainLyrics : '';
      const next: LyricsResult = { lines, plain, status: raw?.instrumental ? 'instrumental' : lines.length || plain ? 'ready' : 'missing' };
      if (current) { if (cache.size >= 100) cache.delete(cache.keys().next().value!); cache.set(key, next); setResult(next); }
    }
    void load().catch(() => { if (current) setResult({ ...empty, status: 'error' }); });
    return () => { current = false; controller.abort(); };
  }, [title, artist, seconds, enabled, retry, requestKey]);
  return { ...result, retry: () => setRetry(value => value + 1) };
}
