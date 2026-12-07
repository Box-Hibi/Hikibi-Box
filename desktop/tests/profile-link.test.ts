import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ProfileLink,remoteToLocal,profileError} from '../src/profile/profileLink.ts';
import type {RemoteProfile,ProfileAdapter} from '../src/profile/profileLink.ts';
const guest={name:'Local',photo:'data:image/webp;base64,YQ==',banner:'data:image/webp;base64,Yg==',description:'Mi descripción',background:'ambar',decoration:'halo',shareMusic:false};
const remote:RemoteProfile={id:'account-a',display_name:'Servidor',username:'server_name',bio:'Bio',avatar_url:'https://example.test/a.webp',banner_url:'https://example.test/b.webp',discord_url:null,updated_at:'2026-12-06T10:00:00Z'};
function memory(){const map=new Map<string,string>();return {map,getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value);}};}
function adapter():ProfileAdapter{return {read:async()=>remote,write:async p=>({...remote,display_name:p.name,bio:p.description??null})};}
test('first load never overwrites local profile or uploads automatically',async()=>{
 const storage=memory();let writes=0;const link=new ProfileLink(storage,'account-a',guest,{...adapter(),write:async()=>{writes++;return remote;}},()=>{});
 await link.load();assert.deepEqual(link.state.profile,guest);assert.equal(link.state.linked,false);assert.equal(writes,0);assert.equal(storage.map.size,0);
});
test('link preserves original backup and preferences, and stores remote URLs',async()=>{
 const storage=memory(),link=new ProfileLink(storage,'account-a',guest,adapter(),()=>{});
 await link.load();await link.upload();assert.equal(link.state.linked,true);assert.equal(link.state.dirty,false);
 assert.deepEqual(JSON.parse(storage.getItem('hb-linked-profile-v1:account-a:backup')!),guest);
 assert.equal(link.state.profile.background,'ambar');assert.equal(link.state.profile.photo,remote.avatar_url);
 assert.equal(storage.getItem('hb-profile-v1'),null);
});
test('network failure preserves draft across restart and does not pull over it',async()=>{
 const storage=memory();const api={...adapter(),write:async()=>{throw Error('offline');}};
 const link=new ProfileLink(storage,'account-a',guest,api,()=>{});await link.load();link.save({...guest,name:'Edited'});await link.upload();
 assert.equal(link.state.dirty,true);assert.equal(link.state.error,'offline');
 const reopened=new ProfileLink(storage,'account-a',guest,api,()=>{});await reopened.load();assert.equal(reopened.state.profile.name,'Edited');assert.equal(reopened.state.dirty,true);
});
test('returning linked user recovers server changes without losing local preferences',async()=>{
 const storage=memory(),link=new ProfileLink(storage,'account-a',guest,adapter(),()=>{});await link.upload();
 const reopened=new ProfileLink(storage,'account-a',guest,{...adapter(),read:async()=>({...remote,display_name:'New remote'})},()=>{});await reopened.load();
 assert.equal(reopened.state.profile.name,'New remote');assert.equal(reopened.state.profile.decoration,'halo');
});
test('recover keeps latest unsent draft as well as initial backup',async()=>{
 const storage=memory(),link=new ProfileLink(storage,'account-a',guest,adapter(),()=>{});link.save({...guest,name:'Draft'});await link.recover();
 assert.equal(link.state.profile.name,'Servidor');assert.equal(JSON.parse(storage.getItem('hb-linked-profile-v1:account-a:before-recovery')!).name,'Draft');
 assert.equal(JSON.parse(storage.getItem('hb-linked-profile-v1:account-a:backup')!).name,'Local');
});
test('account caches are isolated and no session tokens are persisted',async()=>{
 const storage=memory(),a=new ProfileLink(storage,'account-a',guest,adapter(),()=>{});await a.upload();
 const b=new ProfileLink(storage,'account-b',guest,adapter(),()=>{});assert.equal(b.state.linked,false);assert.equal(b.state.profile.name,'Local');
 assert.ok([...storage.map.values()].every(v=>!v.includes('access_token')));
});
test('late read after account switch cannot update UI or write storage',async()=>{
 let resolve!:(value:RemoteProfile)=>void;let updates=0;const storage=memory();
 const link=new ProfileLink(storage,'account-a',guest,{...adapter(),read:()=>new Promise(r=>{resolve=r;})},()=>{updates++;});
 const pending=link.load();link.stop();const before=updates;resolve(remote);await pending;assert.equal(updates,before);assert.equal(storage.map.size,0);
});
test('storage failure aborts migration before a network write',async()=>{
 let writes=0;const link=new ProfileLink({getItem:()=>null,setItem:()=>{throw Error('Quota');}},'account-a',guest,{...adapter(),write:async()=>{writes++;return remote;}},()=>{});
 await link.upload();assert.equal(writes,0);assert.equal(link.state.linked,false);assert.equal(link.state.error,'Quota');assert.deepEqual(link.state.profile,guest);
});
test('concurrent saves are rejected while preserving current draft',async()=>{
 let resolve!:(value:RemoteProfile)=>void;const link=new ProfileLink(memory(),'account-a',guest,{...adapter(),write:()=>new Promise(r=>{resolve=r;})},()=>{});
 await link.load();const pending=link.upload();assert.throws(()=>link.save({...guest,name:'Race'}));resolve(remote);await pending;
});
test('null remote fields clear synced fields, and errors distinguish uniqueness and RLS',()=>{
 const profile=remoteToLocal({...remote,avatar_url:null,banner_url:null,bio:null,username:null},guest);
 assert.equal(profile.photo,'');assert.equal(profile.banner,'');assert.equal(profile.background,'ambar');
 assert.match(profileError({code:'23505'}),/ocupado/);assert.match(profileError({code:'42501'}),/permisos/);
});
