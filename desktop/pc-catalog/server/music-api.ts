import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
const execute = promisify(execFile);
const validId = (id: string) => /^[A-Za-z0-9_-]{11}$/.test(id);
function target(query: string, sc=false, musicOnly=true) {
  if(sc){if(!query||query.length>300)throw Error('Búsqueda no válida.');if(/^https?:/.test(query)){const u=new URL(query);if(u.protocol!=='https:'||u.username||u.password||!['soundcloud.com','www.soundcloud.com'].includes(u.hostname)||u.pathname.split('/').filter(Boolean).length!==2)throw Error('Usa un enlace público de SoundCloud.');return 'https://soundcloud.com'+u.pathname;}return 'scsearch16:'+query;}
  if (!query || query.length > 300) throw new Error('Escribe una canción o un enlace de YouTube.');
  if (/^https?:/.test(query)) {
    const url = new URL(query);
    if (url.protocol !== 'https:' || url.username || url.password || !['youtube.com','www.youtube.com','music.youtube.com','m.youtube.com','youtu.be'].includes(url.hostname)) throw new Error('Usa un enlace HTTPS de YouTube.');
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)\/?$/)?.[1] || '';
    if (!validId(id)) throw new Error('El enlace no identifica un video.');
    return 'https://www.youtube.com/watch?v=' + id;
  }
  return musicOnly ? 'ytsearch20:' + query + ' official audio' : 'ytsearch12:' + query;
}
function candidate(data:any){const title=String(data.title||'').toLowerCase(),channel=String(data.channel||data.uploader||'').toLowerCase();return !data.is_live&&data.duration>=35&&data.duration<=900&&!/gameplay|walkthrough|vlog|podcast|reaction|reacción|tutorial|unboxing|interview|entrevista|review|let.s play|speedrun|noticias|news update|top 10/.test(title)&&!!(data.track||data.artist||channel.endsWith(' - topic')||channel.endsWith('vevo')||title.includes(' - ')||/official|audio|lyric|music|song|canción|remix|visualizer/.test(title));}
function scSong(data:any){if(!data||!/^\d{1,20}$/.test(data.id||'')||!data.duration)return null;return {id:'sc:'+data.id,title:data.track||data.title||'Canción',artist:data.artist||data.uploader||'Artista',duration:data.duration,genre:'SoundCloud',cover:data.thumbnail,permalink:data.webpage_url};}
function song(data: any) {
  if (!data || !validId(data.id || '') || data.is_live) return null;
  const full = String(data.title || 'Canción'), index = full.indexOf(' - ');
  const artist = data.artist || (index > 0 ? full.slice(0, index) : (data.channel || data.uploader || 'Artista').replace(/ - Topic$/, ''));
  const title = String(data.track || (index > 0 ? full.slice(index + 3) : full)).split(/\s(?:\(official|\[official|\(lyrics\)|\[lyrics\]|\(audio\)|\(video\)|ft\.|feat\.)/i)[0].trim();
  return { id: 'yt:' + data.id, title, artist, duration: data.duration || 0, genre: 'YouTube', cover: 'https://i.ytimg.com/vi/' + data.id + '/hqdefault.jpg', permalink: 'https://www.youtube.com/watch?v=' + data.id };
}
let active = 0;
async function run(input: string, flat: boolean) {
  if (active >= 2) throw new Error('Hay una búsqueda en curso. Inténtalo en un momento.');
  active++;
  try {
    const args = ['--ignore-config','--no-playlist','--no-warnings','--no-progress','--no-cache-dir','--socket-timeout','10','--retries','1','--extractor-retries','1','--age-limit','17','--dump-single-json','--js-runtimes','node:' + resolve('tools/audio/node.exe')];
    if (flat) args.push('--flat-playlist'); else if(input.includes('soundcloud.com/'))args.push('--format','bestaudio'); else args.push('--check-formats','--format','bestaudio[ext=m4a][protocol=https]/bestaudio[protocol=https]');
    args.push('--', input);
    const { stdout } = await execute(resolve('tools/audio/yt-dlp.exe'), args, { windowsHide: true, timeout: 45000, maxBuffer: 8_000_000, encoding: 'utf8' });
    return JSON.parse(stdout);
  } catch { throw new Error('No se pudo resolver el audio público. Prueba otra canción o reintenta la conexión.'); }
  finally { active--; }
}
export function musicApi(request: IncomingMessage, response: ServerResponse, next: () => void) {
  const url = new URL(request.url || '/', 'http://localhost');
  if (!['/api/music/search','/api/music/resolve'].includes(url.pathname)) return next();
  const reply = (status: number, data: unknown) => { response.writeHead(status, { 'Content-Type':'application/json', 'Cache-Control':'no-store' }); response.end(JSON.stringify(data)); };
  if (request.method !== 'GET') return reply(405, { error: 'Método no permitido.' });
  void (async () => {
    try {
      const sc=url.searchParams.get('provider')==='soundcloud'||/^https:\/\/(?:www\.)?soundcloud\.com\//.test(url.searchParams.get('q')||'');const musicOnly=url.searchParams.get('musicOnly')!=='false';
      if (url.pathname.endsWith('/search')) {
        const query = (url.searchParams.get('q') || '').trim();
        if (!query) return reply(200, []);
        const data = await run(target(query,sc,musicOnly), true);
        return reply(200, (Array.isArray(data.entries) ? data.entries : [data]).filter((d:any)=>!musicOnly||query.startsWith('https:')||(sc?d.duration>=35&&d.duration<=900&&!String(d.title).toLowerCase().includes('podcast'):candidate(d))).map(sc?scSong:song).filter(Boolean).slice(0,12));
      }
      const id = url.searchParams.get('id') || '';
      if (sc?!/^\d{1,20}$/.test(id):!validId(id)) return reply(400, { error: 'Identificador no válido.' });
      const data = await run(sc?'https://api.soundcloud.com/tracks/'+id:'https://www.youtube.com/watch?v=' + id, false);
      const media = new URL(data.url);
      if (media.protocol !== 'https:' || media.username || media.password || !(sc?['.sndcdn.com','.soundcloud.com','.soundcloud.cloud'].some(h=>media.hostname.endsWith(h)):media.hostname.endsWith('.googlevideo.com'))) throw new Error('La fuente no devolvió un audio compatible.');
      if(data.is_drm||['premium_only','subscriber_only','needs_auth','private'].includes(data.availability))throw Error('Esta canción no está disponible públicamente.');
      reply(200, { ...(sc?scSong(data):song(data)), url: media.href, codec: data.acodec || '', bitrate: data.abr,streamType:String(data.protocol).includes('m3u8')?'hls':'direct' });
    } catch (error) { reply(502, { error: error instanceof Error ? error.message : 'El motor de música no está disponible.' }); }
  })();
}
