import { invoke, isTauri } from '@tauri-apps/api/core';
export type LyricsMatch = { title: string; artist: string };
export async function identifyLyrics(query: string, signal?: AbortSignal): Promise<LyricsMatch[]> {
  if (isTauri()) return invoke('search_lyrics', { query });
  const result = await fetch(`/api/lyrics-search?q=${encodeURIComponent(query)}`, { signal, credentials: 'omit' });
  const json = await result.json().catch(() => ({ error: 'La búsqueda global por letra requiere el servidor de HIKIBIBOX.' }));
  if (!result.ok || !Array.isArray(json.matches)) throw new Error(json.error || 'No se pudo consultar el proveedor de letras.');
  return json.matches;
}
