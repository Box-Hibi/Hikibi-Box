"""HiKibi JSON-lines worker. The Rust supervisor owns lifetime and cancellation.
Uses yt-dlp's public embedding API; no credentials, cookies or downloads.
"""
import json
import os
import sys
from pathlib import Path
import yt_dlp

class Quiet:
    def debug(self, *_): pass
    def warning(self, *_): pass
    def error(self, *_): pass

root = Path(__file__).resolve().parent
common = dict(quiet=True, no_warnings=True, logger=Quiet(), noplaylist=True,
              cachedir=False, socket_timeout=10, retries=1, extractor_retries=1,
              age_limit=17, skip_download=True,
              js_runtimes={'node': {'path': str(root / 'node.exe')}})
# Retain extractor objects, downloaded player scripts and HTTP sessions across tracks.
players = {}

# Only transfer fields consumed by music.rs and playlist imports. Formats,
# subtitles, descriptions and thumbnail variants are not playback state.
FIELDS = ('id', 'title', 'channel', 'uploader', 'track', 'artist', 'duration',
          'view_count', 'is_live', 'thumbnail', 'webpage_url', 'url', 'acodec',
          'abr', 'protocol', 'is_drm', 'availability', 'age_limit', 'format_id')

def compact_info(info):
    if not isinstance(info, dict):
        return None
    result = {key: info[key] for key in FIELDS
              if key in info and isinstance(info[key], (str, int, float, bool, type(None)))}
    if info.get('entries') is not None:
        result['entries'] = [compact_info(entry) for entry in info['entries']]
    return result
def resolve(request):
    target = request.get('target', '')
    flat = request.get('flat') is True
    if not isinstance(target, str) or not target or len(target) > 2000:
        raise ValueError('invalid request')
    key = 'flat' if flat else 'soundcloud' if 'soundcloud.com/' in target else 'audio'
    if key not in players:
        opts = dict(common)
        if flat:
            opts.update(extract_flat='in_playlist', playlistend=100, noplaylist=False)
        else:
            opts.update(check_formats='selected', format='bestaudio' if key == 'soundcloud' else
                        'bestaudio[ext=m4a][protocol=https]/bestaudio[protocol=https]')
        players[key] = yt_dlp.YoutubeDL(opts)
    player = players[key]
    return compact_info(player.extract_info(target, download=False))

def handle_line(line):
    # Request/response and serialized text must die before waiting on stdin.
    # Module-level loop variables otherwise retain the last response indefinitely.
    try:
        request = json.loads(line)
        if request.get('op') == 'ping':
            response = {'ok': True, 'data': {'pid': os.getpid(), 'version': yt_dlp.version.__version__}}
        else:
            response = {'ok': True, 'data': resolve(request)}
        encoded = json.dumps(response, ensure_ascii=True, separators=(',', ':'))
        if len(encoded) > 8_000_000:
            raise ValueError('response too large')
    except Exception:
        # Never expose signed media URLs, response bodies or local paths in logs.
        encoded = '{"ok":false,"error":"No se pudo resolver la fuente publica."}'
    sys.stdout.write(encoded + '\n')
    sys.stdout.flush()

if __name__ == '__main__':
    for line in sys.stdin:
        handle_line(line)
