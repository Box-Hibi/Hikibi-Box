import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextIndex, parseLrc, validateStream, karaokeWords } from '../src/Modules/UI/playback.ts';

test('karaoke preserves exact anchors without estimating missing timings',()=>{
 const line={time:1,text:'a bb c',words:[{time:1,text:'a bb '},{time:4,text:'c'}]};
 assert.deepEqual(karaokeWords(line,6),line.words);
 assert.deepEqual(karaokeWords({time:1,text:'a bb c'},6),[]);
 assert.deepEqual(karaokeWords({...line,words:[{time:4,text:'a bb '},{time:2,text:'c'}]}),[]);
});

test('end of queue stops without repeat, wraps with repeat all', () => {
  assert.equal(nextIndex(3, 2, 1, 'off', false, true), null);
  assert.equal(nextIndex(3, 2, 1, 'all', false, true), 0);
  assert.equal(nextIndex(3, 1, 1, 'off', false, true), 2);
  assert.equal(nextIndex(0, 0, 1, 'all', false), null);
});
test('repeat one applies to ended, manual next still advances', () => {
  assert.equal(nextIndex(3, 1, 1, 'one', true, true), 1);
  assert.equal(nextIndex(3, 1, 1, 'one', false), 2);
});
test('shuffle never selects current with multiple tracks', () => {
  for (let current = 0; current < 5; current++) for (const roll of [0, .25, .5, .999]) {
    const next = nextIndex(5, current, 1, 'off', true, false, () => roll);
    assert.notEqual(next, current); assert.ok(next !== null && next >= 0 && next < 5);
  }
});
test('LRC sorts, handles repeated timestamps and fractional seconds', () => {
  assert.deepEqual(parseLrc('[ar:Artist]\n[00:12.50]B\n[00:01][00:05.123]A\n[00:99]invalid'), [{ time: 1, text: 'A' }, { time: 5.123, text: 'A' }, { time: 12.5, text: 'B' }]);
});
test('provider accepts signed Ogg Opus M4A URLs, rejects pages and non-HTTPS', () => {
  for (const ext of ['ogg', 'opus', 'M4A']) assert.equal(validateStream(`https://example.com/a.${ext}?token=secret`).format, ext.toLowerCase());
  for (const url of ['file:///a.ogg', 'http://example.com/a.ogg', 'https://user:pass@example.com/a.ogg', 'https://example.com/watch?v=123']) assert.throws(() => validateStream(url));
});

test('enhanced LRC preserves word timestamps and applies file offset',()=>{const lines=parseLrc('[offset:500]\n[00:10.00]<00:10.00>Hello <00:11.25>world');assert.deepEqual(lines,[{time:9.5,text:'Hello world',words:[{time:9.5,text:'Hello '},{time:10.75,text:'world'}]}]);assert.equal(parseLrc('[offset:2000]\n[00:01]Start')[0].time,0);});
