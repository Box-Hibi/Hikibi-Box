import test from 'node:test';
import assert from 'node:assert/strict';
import {recommendations} from '../src/Modules/UI/musicTaste.ts';
test('history, exclusions, favorites and daily mixes',()=>{
 const songs=['a','b','c','d'].map(id=>({id,artist:id}));
 const taste={artists:[],excluded:['d'],history:['b','b','d','a'].map(id=>({id,at:1,seconds:30}))};
 const r=recommendations(songs,taste,'2026-12-12',['c','d']);
 assert.deepEqual(r.recent.map(s=>s.id),['a','b']);
 assert.equal(r.most[0].id,'b');
 assert.deepEqual(r.bookmarks,[songs[2]]);
 assert.equal(r.mixes[0][0].id,'b');
 assert.ok(r.mixes.every(m=>m.every(s=>s.id!=='d')));
});
