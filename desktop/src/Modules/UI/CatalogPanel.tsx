import {t} from './i18n';
﻿import { useEffect, useRef, useState } from 'react';
import { searchCatalog, prefetchCatalogAudio } from './catalog';
import type { CatalogTrack } from './catalog';
import BrandLoading from './BrandLoading';
import Icon from './Icon';
import TrackActions from './TrackActions';import type {SongActions} from './TrackActions';import Discovery from './Discovery';import type {Taste} from './musicTaste';
import { Companion } from './Profile';
import {OfficialArtwork,ArtworkCredit} from './officialArtwork';

import type { LyricsMatch } from './lyricsSearch';
import type { LyricLine } from './playback';

type Props = { actions?:SongActions;taste:Taste;onSession:()=>void;onMix:(ids:string[])=>void; provider?: 'youtube'|'soundcloud'; musicOnly?: boolean; searchRequest: { query: string; revision: number }; playing?: boolean; onPlay: (track: CatalogTrack) => void; pendingId: string | null; motion: boolean; localTracks: { id: string; title: string; artist: string; cover?: string; lyrics?: LyricLine[] }[]; onLocalPlay: (id: string) => void };
export default function CatalogPanel({ searchRequest, provider = 'youtube', musicOnly = true, playing = false, onPlay, pendingId, motion, localTracks, onLocalPlay, actions, taste, onSession, onMix }: Props) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [tracks, setTracks] = useState<CatalogTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'music' | 'lyrics'>('music');
  const [identified, setIdentified] = useState<LyricsMatch[]>([]);
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const localMatches = mode === 'lyrics' && search.length >= 3 ? localTracks.filter(t => normalize(t.lyrics?.map(l => l.text).join(' ') || '').includes(normalize(search))) : [];
  const generation = useRef(0);
  useEffect(() => { setQuery(searchRequest.query); setSearch(searchRequest.query); setRevision(searchRequest.revision); }, [searchRequest]);
  useEffect(() => {
    const abort = new AbortController(); const request = ++generation.current;
    setLoading(true); setError(''); setTracks([]); setIdentified([]);
    const run = async () => {
      if (mode === 'lyrics') { return; }
      else { const items = await searchCatalog(search, abort.signal, provider, musicOnly); if (generation.current === request){setTracks(items);if(items[0])prefetchCatalogAudio(items[0].id);} }
    };
    run().catch(error => { if (!abort.signal.aborted && generation.current === request) setError(error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'El catálogo tardó demasiado. Prueba otra vez.'); }).finally(() => { if (generation.current === request) setLoading(false); });
    return () => { abort.abort(); generation.current++; };
  }, [search, revision, mode, provider, musicOnly]);
  return <section className="catalog" aria-label={t("Buscar en el catálogo")}>
    <div className="search-modes"><button aria-pressed={mode === 'music'} onClick={() => setMode('music')}>{t("Canción o artista")}</button><button aria-pressed={mode === 'lyrics'} onClick={() => setMode('lyrics')}>{t("En tus letras")}</button></div>
    <div className="catalog-caption"><h2>{search ? `Resultados para “${search}”` : mode === 'lyrics' ? t("Encuentra esa canción") : t("Resultados")}</h2><span>{mode === 'music' ? provider.toUpperCase() : t("LETRAS")}</span></div>
    {mode === 'lyrics' && localMatches.map(item => <button className="lyric-match" key={item.id} onClick={() => onLocalPlay(item.id)}><Icon name="play" /><span><strong>{item.title}</strong><small>{item.artist} {t("· Coincidencia en tu biblioteca")}</small></span></button>)}
    {loading ? <BrandLoading label="Buscando música…" motion={motion} /> : error ? <div className="catalog-empty" role="alert"><p>{t(error)}</p><button className="chrome-button" onClick={() => setRevision(n => n + 1)}>{t("Reintentar búsqueda")}</button></div> : mode === 'lyrics' ? <div>{identified.map((item, i) => <button className="lyric-match" key={i} onClick={() => { const term = `${item.title} ${item.artist}`; setQuery(term); setSearch(term); setMode('music'); }}><Icon name="search" /><span><strong>{item.title}</strong><small>{item.artist} {t("· Buscar esta canción")}</small></span></button>)}{!identified.length && !localMatches.length && <p className="empty">{search.length < 3 ? t("Escribe al menos tres caracteres de la letra.") : t("No encontramos coincidencias con ese fragmento.")}</p>}{identified.length > 0 && <p className="catalog-note">{t("Identificación por Musixmatch. La disponibilidad de audio se comprueba por separado.")}</p>}</div> : tracks.length ? <div className="catalog-grid">{tracks.map(track => <article className="catalog-card" key={track.id}><button className="catalog-play" onPointerEnter={()=>prefetchCatalogAudio(track.id)} onFocus={()=>prefetchCatalogAudio(track.id)} aria-label={`Reproducir ${track.title} de ${track.artist}`} disabled={pendingId === track.id} onClick={() => onPlay(track)}><div className="catalog-art"><OfficialArtwork title={track.title} artist={track.artist} duration={track.duration} fallback={track.cover}/><span className="catalog-play-icon"><Icon name="play" /></span></div><strong>{track.title}</strong><span>{track.artist}</span></button>{actions&&<TrackActions song={track} actions={actions}/>}<div className="catalog-meta"><small>{track.genre}</small><small>{Math.floor(track.duration / 60)}:{String(Math.floor(track.duration % 60)).padStart(2, '0')}</small></div><ArtworkCredit title={track.title} artist={track.artist} duration={track.duration}/></article>)}</div> : <div className="catalog-empty"><Icon name="search" size={40} /><h3>{t("Sin resultados")}</h3></div>}
    {!search&&<Discovery songs={localTracks} taste={taste} onPlay={onLocalPlay} onMix={onMix} onArtist={artist=>{setSearch(artist);setQuery(artist);setMode('music');}}/>}
    <a className="catalog-attribution" href="https://audius.co" target="_blank" rel="noreferrer">{t("Proveedor anterior de música y portadas: Audius ↗")}</a>
  </section>;
}
