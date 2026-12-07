"""Offline contract and lifetime tests; no network or account required."""
import contextlib
import io
import json
import unittest
import weakref
import sys
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parent))
import extractor_worker as worker

class Payload(dict):
    pass

class WorkerMemoryTests(unittest.TestCase):
    def test_preserves_playback_and_access_checks(self):
        original = dict(id='123', title='Song', artist='Artist', duration=180,
                        url='https://media.example/audio', acodec='aac', abr=128,
                        protocol='https', is_drm=True, availability='private',
                        age_limit=18, format_id='140', thumbnail='https://image.example/a',
                        formats=[{'unused': 'x' * 100000}], description='x' * 100000)
        compact = worker.compact_info(original)
        self.assertEqual(compact, {k: v for k, v in original.items() if k in worker.FIELDS})
        self.assertLess(len(json.dumps(compact)), len(json.dumps(original)) / 100)

    def test_playlist_and_missing_entries(self):
        compact = worker.compact_info({'title': 'Playlist', 'entries': [None, {'id': 'abc', 'title': 'Song'}]})
        self.assertEqual(compact['entries'], [None, {'id': 'abc', 'title': 'Song'}])

    def test_response_is_released_before_next_request(self):
        refs = []
        def resolve(_):
            result = Payload(id='abc', url='https://media.example/audio')
            refs.append(weakref.ref(result))
            return result
        with patch.object(worker, 'resolve', resolve), contextlib.redirect_stdout(io.StringIO()) as output:
            worker.handle_line('{"target":"test"}')
            self.assertTrue(json.loads(output.getvalue())['ok'])
        self.assertIsNone(refs[0](), 'Last response retained while idle')

    def test_errors_do_not_break_next_request(self):
        with contextlib.redirect_stdout(io.StringIO()) as output:
            worker.handle_line('invalid json')
            worker.handle_line('{"op":"ping"}')
        replies = [json.loads(line) for line in output.getvalue().splitlines()]
        self.assertFalse(replies[0]['ok'])
        self.assertTrue(replies[1]['ok'])

if __name__ == '__main__':
    unittest.main()
