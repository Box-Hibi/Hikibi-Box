import PlaylistCoverEditor from './PlaylistCoverEditor';
import { useRef, useState } from 'react';
import Icon from './Icon';
import TrackActions from './TrackActions';import type {SongActions} from './TrackActions';
export type LibrarySong = import('./catalog').MusicInfo & { artists?:string[]; id: string; title: string; artist: string; album: string; src: string; color: string; cover?: string; catalogId?: string; duration?: number };
export type Playlist = { id: string; name: string; trackIds: string[]; cover?: string };
export function readSongs(): LibrarySong[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem('hb-library-v1') || '[]');
    if (!Array.isArray(data)) return [];
    return data.filter(t => t && typeof t.catalogId === 'string' && /^(?:yt:[A-Za-z0-9_-]{11}|sc:\d{1,20}|[a-zA-Z0-9]+)$/.test(t.catalogId) && typeof t.title === 'string' && typeof t.artist === 'string').slice(0, 2000).map(t => ({
      id: /^(yt|sc):/.test(t.catalogId) ? t.catalogId : 'audius:' + t.catalogId, catalogId: t.catalogId, title: t.title, artist: t.artist, artists:Array.isArray(t.artists)?t.artists.filter((a:unknown)=>typeof a==='string'):undefined, album: typeof t.album === 'string' ? t.album : 'Audius',
      credits:Array.isArray(t.credits)?t.credits.filter((c:any)=>typeof c?.name==='string'&&/^UC[\w-]+$/.test(c.id)):undefined,music:t.music===true,albumId:typeof t.albumId==='string'?t.albumId:undefined,color: '#9476a8', src: '', cover: typeof t.cover === 'string' && t.cover.startsWith('https://') ? t.cover : undefined,
      duration: typeof t.duration === 'number' && t.duration > 0 ? t.duration : 0,
    }));
  } catch { return []; }
}
export function readPlaylists(): Playlist[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem('hb-playlists-v1') || '[]');
    if (!Array.isArray(data)) return [];
    return data.filter(p => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim() && Array.isArray(p.trackIds))
      .slice(0, 200).map(p => ({ id: p.id, name: p.name.slice(0, 60), cover: typeof p.cover === 'string' && /^data:image\/(?:jpeg|png|webp);base64,/.test(p.cover) && p.cover.length < 400000 ? p.cover : undefined, trackIds: [...new Set<string>(p.trackIds.filter((id: unknown) => typeof id === 'string'))] }));
  } catch { return []; }
}
export function saveSongs(songs: LibrarySong[], previous?: LibrarySong[]) {
  // Keep PC13 artist identities and credits. Transient audio URLs are not stored.
  if (previous && previous.length === songs.length && songs.every((song,index)=>{
    const old=previous[index];
    return old===song || (old.id===song.id && old.catalogId===song.catalogId &&
      old.title===song.title && old.artist===song.artist && old.album===song.album &&
      old.cover===song.cover && old.duration===song.duration && old.music===song.music &&
      old.albumId===song.albumId && old.artists===song.artists && old.credits===song.credits);
  })) return;
  const records = songs.filter(s => s.catalogId).map(({ id, catalogId, title, artist, artists, album, cover, duration, credits, music, albumId }) => ({ id, catalogId, title, artist, artists, album, cover, duration, credits, music, albumId }));
  localStorage.setItem('hb-library-v1', JSON.stringify(records));
}
export default function LibraryPanel({ songs, playlists, onPlaylists, onPlay, favorites, onFavorite, favoritesOnly = false, actions, currentId, onImport }: {
  actions?:SongActions;currentId?:string;onImport?:()=>void;
  songs: LibrarySong[]; playlists: Playlist[]; onPlaylists: (value: Playlist[]) => void;
  onPlay: (id: string) => void; favorites: string[]; onFavorite: (id: string) => void; favoritesOnly?: boolean;
}) {
  const [selected, setSelected] = useState('');
  const artInput=useRef<HTMLInputElement>(null);
  const latestPlaylists=useRef(playlists);latestPlaylists.current=playlists;
  const [coverError,setCoverError]=useState('');
  const [crop,setCrop]=useState<{file:File;id:string}|null>(null);
  function changePlaylistCover(file?:File){if(!file||!selected)return;setCoverError('');if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8000000){setCoverError('Elige una imagen PNG, JPG o WebP de menos de 8 MB.');return;}setCrop({file,id:selected});}
  const [name, setName] = useState('');
  const [rename, setRename] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [sort, setSort] = useState('recent');
  const [grid, setGrid] = useState(false);
  const match = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().includes(query.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase());
  const active = playlists.find(p => p.id === selected);
  const visible = songs.filter(s => (!(favoritesOnly || filter === 'favorites') || favorites.includes(s.id)) && (!active || active.trackIds.includes(s.id)) && match(s.title + ' ' + s.artist));
  if (sort === 'name') visible.sort((a,b) => a.title.localeCompare(b.title)); else visible.reverse();
  const collections = playlists.filter(p => match(p.name));
  if (sort === 'name') collections.sort((a,b) => a.name.localeCompare(b.name)); else collections.reverse();
  function create(event: React.FormEvent) {
    event.preventDefault(); if (!name.trim()) return;
    const playlist = { id: crypto.randomUUID(), name: name.trim().slice(0, 60), trackIds: [] };
    onPlaylists([...playlists, playlist]); setName(''); setSelected(playlist.id); setRename(playlist.name); setCreating(false); setQuery('');
  }
  return <section className="personal-library" aria-label={favoritesOnly ? 'Favoritos' : 'Tu biblioteca'}>
    {onImport&&<button className="chrome-button" onClick={onImport}>Importar playlist pública</button>}{crop&&<PlaylistCoverEditor file={crop.file} onClose={()=>setCrop(null)} onSave={cover=>{onPlaylists(latestPlaylists.current.map(p=>p.id===crop.id?{...p,cover}:p));setCrop(null);}}/>}<header className="collection-heading"><div><p className="eyebrow">HECHA POR TI</p><h1>{favoritesOnly ? 'Tus favoritos' : 'Tu biblioteca'}</h1></div>{!favoritesOnly && <button className="collection-add" aria-label="Añadir playlist" aria-expanded={creating} onClick={() => setCreating(!creating)}><Icon name={creating ? 'close' : 'plus'} size={20}/><span>Añadir playlist</span></button>}</header>
    {!favoritesOnly && <div className="library-filters" aria-label="Filtrar biblioteca">{[['all','Todo'],['playlists','Playlists'],['songs','Canciones'],['favorites','Favoritos']].map(([id,label]) => <button key={id} aria-pressed={filter === id} onClick={() => {setFilter(id);setSelected('');setDeleting(false);}}>{label}</button>)}</div>}
    <div className="collection-tools"><label className="collection-search"><Icon name="search" size={17}/><input aria-label="Buscar en tu biblioteca" placeholder="Buscar en tu biblioteca" value={query} onChange={e => setQuery(e.target.value)}/></label><select aria-label="Ordenar biblioteca" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Añadidos recientemente</option><option value="name">Nombre · A–Z</option></select><button aria-label={grid ? 'Vista de lista' : 'Vista de cuadrícula'} aria-pressed={grid} onClick={() => setGrid(!grid)}><Icon name={grid ? 'list' : 'grid'} size={20}/></button></div>
    {!favoritesOnly && <>{creating && <form className="playlist-create" onSubmit={create}><input autoFocus aria-label="Nombre de nueva playlist" placeholder="Nombre de tu playlist" maxLength={60} value={name} onChange={e => setName(e.target.value)} /><button className="chrome-button" disabled={!name.trim()}><Icon name="plus" size={16} /> Crear playlist</button></form>}
      {active && <button className="collection-back" onClick={() => {setSelected('');setDeleting(false);}}><Icon name="previous" size={16}/> Todas las canciones</button>}
      {!active && (filter === 'all' || filter === 'playlists') && <div className={grid ? 'collection-list collection-grid' : 'collection-list'}>{!query && <button className="collection-item" onClick={() => {setFilter('favorites');setSelected('');}}><span className="collection-art liked-art"><Icon name="heart" filled size={28}/></span><span><strong>Tus me gusta</strong><small>Colección · {songs.filter(s => favorites.includes(s.id)).length} canciones</small></span></button>}{collections.map(p => {const art=p.cover || songs.find(s => p.trackIds.includes(s.id) && s.cover)?.cover;return <button className="collection-item" key={p.id} onClick={() => {setSelected(p.id);setRename(p.name);setDeleting(false);setQuery('');}}><span className="collection-art">{art ? <img src={art} alt=""/> : <Icon name="playlist" size={28}/>}</span><span><strong>{p.name}</strong><small>Playlist · {p.trackIds.filter(id => songs.some(s => s.id === id)).length} canciones</small></span></button>;})}{filter === 'playlists' && !collections.length && <p className="empty">{query ? 'No hay playlists con ese nombre.' : 'Crea tu primera playlist con el botón +.'}</p>}</div>}
      {active && <div className="playlist-detail"><div className="playlist-detail-art">{active.cover ? <img src={active.cover} alt={'Portada de '+active.name}/> : <Icon name="playlist" size={48}/>}<button onClick={()=>artInput.current?.click()}>Cambiar portada</button></div><div className="playlist-edit"><form onSubmit={e => { e.preventDefault(); if (rename.trim()) onPlaylists(playlists.map(p => p.id === selected ? { ...p, name: rename.trim().slice(0, 60) } : p)); }}><input aria-label="Nombre de la playlist" value={rename} maxLength={60} onChange={e => setRename(e.target.value)} /><button disabled={!rename.trim()}>Renombrar</button></form>{deleting ? <div><span>¿Eliminar esta playlist? Las canciones se conservarán.</span><button onClick={() => { onPlaylists(playlists.filter(p => p.id !== selected)); setSelected(''); setDeleting(false); }}>Confirmar eliminación</button><button onClick={() => setDeleting(false)}>Cancelar</button></div> : <button onClick={() => setDeleting(true)}>Eliminar playlist</button>}</div><input ref={artInput} hidden aria-label="Portada de playlist" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void changePlaylistCover(file);}}/>{coverError&&<p role="alert">{coverError}</p>}</div>}
    </>}
    {(active || favoritesOnly || filter !== 'playlists') && <><div className="list-heading"><h2>{active?.name || 'Canciones'}</h2><span>{visible.length} pistas</span></div>
    <div className={grid ? "track-list song-grid" : "track-list"}>{visible.map(song => <div className={"track-row "+(song.id===currentId?"selected playing-track":"")} key={song.id}><button className="track-select" onClick={() => onPlay(song.id)} aria-label={`Reproducir ${song.title}`}><span className="mini-cover">{song.cover ? <img src={song.cover} alt="" /> : <Icon name="music" />}</span><span><strong>{song.title}</strong><small>{song.artist}</small></span></button>
      {actions&&<TrackActions song={song} actions={actions} onRemove={active?()=>onPlaylists(playlists.map(p=>p.id===selected?{...p,trackIds:p.trackIds.filter(id=>id!==song.id)}:p)):undefined}/>}<button aria-label={`Favorito: ${song.title}`} aria-pressed={favorites.includes(song.id)} onClick={() => onFavorite(song.id)}><Icon name="heart" filled={favorites.includes(song.id)} /></button>
      {active ? <button aria-label={`Quitar ${song.title} de playlist`} onClick={() => onPlaylists(playlists.map(p => p.id === selected ? { ...p, trackIds: p.trackIds.filter(id => id !== song.id) } : p))}><Icon name="close" size={16} /></button> : playlists.length > 0 && <select aria-label={`Añadir ${song.title} a playlist`} value="" onChange={e => onPlaylists(playlists.map(p => p.id === e.target.value ? { ...p, trackIds: [...new Set([...p.trackIds, song.id])] } : p))}><option value="" disabled>Añadir a playlist</option>{playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
    </div>)}{!visible.length && <p className="empty">{active ? 'Añade canciones desde Todas las canciones usando el selector de playlist.' : 'Busca una canción en Inicio y reprodúcela para guardarla aquí.'}</p>}</div></>}
  </section>;
}
