import { invoke, isTauri } from '@tauri-apps/api/core';
import { validateStream } from './playback';
export type AudioMetadata = { title?: string; artist?: string; album?: string; genre?:string; coverUrl?: string; durationSeconds: number };
export async function readMetadata(file: File): Promise<AudioMetadata | null> {
  if (!isTauri()) return null;
  if (file.size > 64 * 1024 * 1024) throw new Error('Archivo superior a 64 MiB: se reproduce sin leer etiquetas.');
  return invoke('read_audio_metadata', await file.arrayBuffer());
}
export async function resolveStream(raw: string): Promise<{ url: string; format: string }> {
  const stream = validateStream(raw);
  return isTauri() ? invoke('resolve_direct_stream', { url: stream.url }) : stream;
}
export async function setNativeFullscreen(fullscreen: boolean) {
  if (isTauri()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().setFullscreen(fullscreen);
  } else if (fullscreen) await document.documentElement.requestFullscreen();
  else if (document.fullscreenElement) await document.exitFullscreen();
}
