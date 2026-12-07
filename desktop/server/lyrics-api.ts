import type { IncomingMessage, ServerResponse } from 'node:http';
export function lyricsApi(apiKey: string) {
  return async (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const url = new URL(request.url || '/', 'http://localhost');
    if (url.pathname !== '/api/lyrics-search') return next();
    const reply = (status: number, data: unknown) => { response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); response.end(JSON.stringify(data)); };
    if (request.method !== 'GET') return reply(405, { error: 'Método no permitido.' });
    if (!apiKey) return reply(503, { error: 'La búsqueda global por letra necesita una clave de Musixmatch. Mientras tanto, puedes buscar en las letras LRC de tu biblioteca.' });
    const query = (url.searchParams.get('q') || '').trim();
    if (query.length < 3 || query.length > 150) return reply(400, { error: 'Escribe un fragmento de entre 3 y 150 caracteres.' });
    try {
      const params = new URLSearchParams({ apikey: apiKey, q_lyrics: query, page_size: '8', s_track_rating: 'desc' });
      const result = await fetch(`https://api.musixmatch.com/ws/1.1/track.search?${params}`, { signal: AbortSignal.timeout(15000) });
      if (!result.ok) return reply(502, { error: 'El proveedor de letras no está disponible.' });
      const json = await result.json();
      if (json.message?.header?.status_code !== 200) return reply(502, { error: 'El proveedor de letras rechazó la consulta. Revisa la clave y los permisos de la cuenta.' });
      const matches = (json.message?.body?.track_list || []).map((item: { track: { track_name: string; artist_name: string } }) => ({ title: item.track.track_name, artist: item.track.artist_name }));
      reply(200, { matches });
    } catch { reply(502, { error: 'No se pudo conectar con el proveedor de letras.' }); }
  };
}
