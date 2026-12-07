import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createProfileAdapter} from '../src/profile/supabaseProfile.ts';
const id='11111111-1111-4111-8111-111111111111';
const row={id,display_name:'Name',username:null,bio:null,avatar_url:null,banner_url:null,discord_url:null,updated_at:'2026-12-06T10:00:00Z'};
function setup(reply:(url:URL,method:string)=>Response=()=>Response.json(row),owner=id){
 const calls:{url:URL;method:string;body:unknown}[]=[];
 const client=createClient('https://profile-tests.supabase.co','test-public-key',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async(input,init)=>{
   const url=new URL(String(input)),method=init?.method??'GET';calls.push({url,method,body:init?.body});return reply(url,method);
 }}});
 // Test-only session boundary. No real credentials or remote requests.
 Object.defineProperty(client.auth,'getSession',{value:async()=>({data:{session:{user:{id:owner}}},error:null})});
 return {calls,adapter:createProfileAdapter(client,id)};
}
test('reads only the authenticated profile id with the documented columns',async()=>{
 const {calls,adapter}=setup();await adapter.read();assert.equal(calls.length,1);assert.equal(calls[0].url.searchParams.get('id'),`eq.${id}`);assert.equal(calls[0].method,'GET');
});
test('no client INSERT or upsert when the server profile row is missing',async()=>{
 const {calls,adapter}=setup(()=>Response.json(null));await assert.rejects(adapter.read(),/servidor/);assert.deepEqual(calls.map(c=>c.method),['GET']);
});
test('writes allowlisted fields and uses an optimistic version check',async()=>{
 const {calls,adapter}=setup();await adapter.write({name:'Local',photo:'',background:'ambar',decoration:'halo',shareMusic:false},row);
 const request=calls[0];assert.equal(request.method,'PATCH');assert.equal(request.url.searchParams.get('id'),`eq.${id}`);assert.equal(request.url.searchParams.get('updated_at'),`eq.${row.updated_at}`);
 assert.deepEqual(Object.keys(JSON.parse(String(request.body))).sort(),['avatar_url','banner_url','bio','discord_url','display_name','username']);
});
test('uploads under user-id folders before updating URL fields',async()=>{
 const {calls,adapter}=setup(url=>url.pathname.startsWith('/storage/')?Response.json({Key:'ok'}):Response.json(row));
 await adapter.write({name:'Local',photo:'data:image/webp;base64,YQ==',banner:'data:image/png;base64,Yg=='},row);
 assert.equal(calls.length,3);assert.ok(calls[0].url.pathname.startsWith(`/storage/v1/object/profile-avatars/${id}/`));assert.ok(calls[1].url.pathname.startsWith(`/storage/v1/object/profile-banners/${id}/`));
 const payload=JSON.parse(String(calls[2].body));assert.match(payload.avatar_url,/\/storage\/v1\/object\/public\/profile-avatars\//);assert.match(payload.banner_url,/\/profile-banners\//);
});
test('upload failure does not update the profile row',async()=>{
 const {calls,adapter}=setup(()=>Response.json({message:'denied',statusCode:'403',error:'Forbidden'},{status:403}));
 await assert.rejects(adapter.write({name:'Local',photo:'data:image/webp;base64,YQ=='},row));assert.equal(calls.length,1);assert.ok(calls.every(c=>c.method!=='PATCH'));
});
test('session change prevents stale-account reads and writes',async()=>{
 const {calls,adapter}=setup(undefined,'another-account');await assert.rejects(adapter.read(),/cuenta/);await assert.rejects(adapter.write({name:'Local',photo:''},row),/cuenta/);assert.equal(calls.length,0);
});
test('zero updated rows reports conflict, never a successful save',async()=>{
 const {adapter}=setup(()=>Response.json(null));await assert.rejects(adapter.write({name:'Local',photo:''},row),/cambió/);
});
