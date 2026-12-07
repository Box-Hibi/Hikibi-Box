import {schedule,nativeMusic,abortError,prefetchJob} from './musicRequests';
import type {Priority} from './musicRequests';
import { convertFileSrc, invoke, isTauri } from '@tauri-apps/api/core';
export type CatalogTrack = { id: string; title: string; artist: string; cover?: string; duration: number; genre: string; viewCount?:number; permalink?: string };
type RawTrack = { id?: string; title?: string; user?: { name?: string }; artwork?: { '480x480'?: string }; duration?: number; genre?: string; permalink?: string; is_streamable?: boolean; is_stream_gated?: boolean; is_available?: boolean; stream?: { url?: string } };
const BASE = 'https://api.audius.co/v1';
export function httpsUrl(value: unknown): string | undefined { try { const u = new URL(String(value)); return u.protocol === 'https:' && !u.username && !u.password ? u.href : undefined; } catch { return undefined; } }
async function api(path: string, command: string, args: Record<string, string>, signal?: AbortSignal): Promise<{ data: RawTrack | RawTrack[] }> {
  if (isTauri()) return invoke<{ data: RawTrack | RawTrack[] }>(command, args).catch(error => { throw new Error(typeof error === 'string' ? error : 'No se pudo conectar con el proveedor.'); });
  const response = await fetch(`${BASE}${path}`, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000), credentials: 'omit' });
  if (!response.ok) throw new Error(response.status === 429 ? 'El catálogo está recibiendo muchas consultas. Inténtalo en un momento.' : [401, 403].includes(response.status) ? 'La fuente bloqueó el acceso o requiere permisos. Prueba otra canción disponible.' : 'No pudimos conectar con Audius. Inténtalo de nuevo.');
  return response.json();
}
export async function searchAudius(query: string, signal?: AbortSignal): Promise<CatalogTrack[]> {
  const clean = query.trim().slice(0, 150);
  const params = new URLSearchParams({ app_name: 'HIKIBIBOX', limit: '40' });
  if (clean) params.set('query', clean);
  const response = await api(`/tracks/${clean ? 'search' : 'trending'}?${params}`, 'search_catalog', { query: clean }, signal);
  if (!Array.isArray(response.data)) throw new Error('El catálogo devolvió una respuesta inesperada.');
  return response.data.filter(t => t.id && t.title && t.is_streamable === true && !t.is_stream_gated && t.is_available !== false).slice(0, 24).map(t => ({ id: t.id!, title: t.title!, artist: t.user?.name || 'Artista', duration: t.duration || 0, genre: t.genre || 'Audius', cover: httpsUrl(t.artwork?.['480x480']), permalink: t.permalink?.startsWith('/') ? `https://audius.co${t.permalink}` : undefined }));
}
async function audiusStream(id: string): Promise<string> {
  if (!/^[a-zA-Z0-9]+$/.test(id)) throw new Error('Identificador de canción no válido.');
  const response = await api(`/tracks/${id}?app_name=HIKIBIBOX`, 'get_catalog_track', { id });
  const data = Array.isArray(response.data) ? response.data[0] : response.data;
  const url = httpsUrl(data?.stream?.url);
  if (!data?.is_streamable || data.is_stream_gated || !url) throw new Error('Esta canción ya no está disponible para reproducción pública.');
  return url;
}

export type ResolvedAudio = { url: string; streamType?: 'direct'|'hls'; codec?: string; bitrate?: number; title?: string; artist?: string; duration?: number };
async function musicRequest<T>(path: string, command: string, args: Record<string,unknown>, signal?: AbortSignal, priority:Priority=1): Promise<T> {
  if (isTauri()) return nativeMusic<T>(command,args,signal,priority);
  const response = await fetch('/api/music/' + path, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(50000)]) : AbortSignal.timeout(50000), credentials: 'omit' });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'No se pudo conectar con el motor de música.');
  return data;
}
const searchCache=new Map<string,{at:number;data:CatalogTrack[]}>();
const audioCache=new Map<string,{at:number;data:ResolvedAudio}>();

export function clearMusicCache(){searchCache.clear();audioCache.clear();}
export async function searchCatalog(query:string,signal?:AbortSignal,provider='youtube',musicOnly=true,priority:Priority=1):Promise<CatalogTrack[]>{const clean=query.trim().slice(0,280);if(!clean)return [];const key=JSON.stringify([provider,musicOnly,clean]);const cached=searchCache.get(key);if(cached&&Date.now()-cached.at<300000)return cached.data;const data=await schedule(priority,signal,()=>musicRequest<CatalogTrack[]>('search?'+new URLSearchParams({q:clean,provider,musicOnly:String(musicOnly)}),'search_music',{query:clean,provider,musicOnly},signal,priority));if(signal?.aborted)throw abortError();if(!Array.isArray(data))throw Error('El motor devolvió una respuesta inesperada.');const results=data.filter(item=>/^(?:yt:[A-Za-z0-9_-]{11}|sc:\d{1,20})$/.test(item.id)&&typeof item.title==='string'&&typeof item.artist==='string');if(searchCache.size>=50)searchCache.delete(searchCache.keys().next().value!);searchCache.set(key,{at:Date.now(),data:results});return results;}
export async function resolveCatalogAudio(id:string,force=false,signal?:AbortSignal,priority:Priority=0):Promise<ResolvedAudio>{
 if(signal?.aborted)throw abortError();
 if(isTauri()&&/^(yt|sc):/.test(id)){const url=await invoke<string|null>('cached_audio',{id});if(signal?.aborted)throw abortError();if(url)return {url,streamType:'direct'};}
 if(!navigator.onLine)throw new Error('Esta canción no está descargada.');
 if(!/^(yt|sc):/.test(id))return {url:await audiusStream(id)};
 const provider=id.startsWith('sc:')?'soundcloud':'youtube',rawId=id.slice(3);
 if(!(provider==='soundcloud'?/^\d{1,20}$/:/^[A-Za-z0-9_-]{11}$/).test(rawId))throw Error('Identificador de canción no válido.');
 const cached=!force?audioCache.get(id):undefined;
 let result:ResolvedAudio;
 if(cached&&Date.now()-cached.at<480000)result=cached.data;
 else result=await schedule(priority,signal,()=>musicRequest<ResolvedAudio>('resolve?'+new URLSearchParams({id:rawId,provider}),'resolve_music',{id:rawId,provider},signal,priority));
 if(signal?.aborted)throw abortError();
 if(!httpsUrl(result.url))throw Error('El motor no devolvió audio seguro.');
 if(audioCache.size>=40)audioCache.delete(audioCache.keys().next().value!);audioCache.set(id,{at:Date.now(),data:result});
 if(isTauri()&&result.streamType!=='hls'){
  try{const url=await nativeMusic<string>('prepare_cached_audio',{id,url:result.url},signal,priority);return {...result,url};}
  catch(error){if(signal?.aborted)throw abortError();/* Range-less sources still play progressively through WebView2. */}
 }
 return result;
}
export function prefetchCatalogAudio(id:string){prefetchJob(async signal=>{const audio=await resolveCatalogAudio(id,false,signal,2);if(!isTauri()&&audio.streamType!=='hls'){const response=await fetch(audio.url,{headers:{Range:'bytes=0-65535'},signal,credentials:'omit'});const reader=response.body?.getReader();if(reader){try{let received=0;while(received<65536){const part=await reader.read();if(part.done)break;received+=part.value.length;}}finally{await reader.cancel();}}}});}
export async function catalogStream(id:string):Promise<string>{return (await resolveCatalogAudio(id)).url;}
