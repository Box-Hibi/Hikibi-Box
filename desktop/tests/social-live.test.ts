import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createSupabaseSocialService} from '../src/Modules/UI/supabaseSocial.ts';
const uid='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const pending={id:'33333333-3333-4333-8333-333333333333',sender_id:other,receiver_id:uid,status:'pending'};
function setup(){
 const calls:{path:string;params:URLSearchParams;method:string;body:Record<string,unknown>}[]=[];
 let owner=uid,requests:typeof pending[]=[],friends:Record<string,unknown>[]=[],fail='',search:Record<string,unknown>[]=[];
 const client=createClient('https://test-social.supabase.co','test-public',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async(input,init)=>{
  const url=new URL(String(input)),path=url.pathname,body=typeof init?.body==='string'?JSON.parse(init.body):{};
  calls.push({path,params:url.searchParams,method:init?.method??'GET',body});
  if(fail&&path.endsWith(fail))return Response.json({code:'42501',message:'denied'},{status:403});
  if(path.endsWith('get_my_friends'))return Response.json(friends);
  if(path.endsWith('/friend_requests'))return Response.json(requests);
  if(path.endsWith('search_user_by_username'))return Response.json(search);
  if(path.endsWith('send_friend_request')){requests=[{...pending,sender_id:uid,receiver_id:other}];return Response.json(pending.id);}
  if(path.endsWith('respond_friend_request')){requests=[];if(body.p_accept)friends=[{friend_id:other,username:'friend',display_name:'Friend',avatar_url:null}];return new Response(null,{status:204});}
  if(path.endsWith('cancel_friend_request')){requests=[];return new Response(null,{status:204});}
  if(path.endsWith('remove_friend')){friends=[];return new Response(null,{status:204});}
  throw Error('Unexpected request '+path);
 }}});
 Object.defineProperty(client.auth,'getSession',{value:async()=>({data:{session:{user:{id:owner}}},error:null})});
 return {calls,service:createSupabaseSocialService(client,uid),setOwner:(v:string)=>{owner=v;},setRequests:(v:typeof pending[])=>{requests=v;},setFriends:(v:Record<string,unknown>[])=>{friends=v;},setSearch:(v:Record<string,unknown>[])=>{search=v;},fail:(v:string)=>{fail=v;}};
}
test('live lists use real RPC rows and pending requests, scoped to current account',async()=>{
 const t=setup();t.setRequests([pending]);t.setFriends([{friend_id:'friend-id',username:'real_name',display_name:'Real',avatar_url:null}]);await t.service.refresh();
 assert.equal(t.service.snapshot().relationships[other],'incoming');assert.equal(t.service.snapshot().relationships['friend-id'],'friends');
 assert.equal(t.service.snapshot().profiles.find(p=>p.id===other)?.name,'Identidad no disponible');assert.deepEqual(t.service.snapshot().messages,[]);
 const read=t.calls.find(c=>c.path.endsWith('/friend_requests'))!;assert.equal(read.method,'GET');assert.equal(read.params.get('status'),'eq.pending');assert.ok(read.params.get('or')?.includes(uid));
});
test('search preserves privacy-null fields and uses exact RPC parameters',async()=>{
 const t=setup();t.setSearch([{user_id:other,username:'real_name',display_name:null,avatar_url:null,bio:null}]);const p=await t.service.findExact(' REAL_NAME ');
 assert.equal(p?.name,'real_name');assert.equal(p?.photo,'');assert.deepEqual(t.calls[0].body,{p_username:'real_name'});assert.equal(t.calls[0].path,'/rest/v1/rpc/search_user_by_username');
});
test('sending uses RPC then refreshes outgoing state',async()=>{
 const t=setup();await t.service.friendship(other,'request');assert.equal(t.service.snapshot().relationships[other],'outgoing');assert.deepEqual(t.calls[0].body,{p_receiver_id:other});
 assert.ok(t.calls.every(c=>c.path.includes('/rpc/')||c.method==='GET'));
});
test('accept passes request id, not user id, and refreshes friend list',async()=>{
 const t=setup();t.setRequests([pending]);await t.service.refresh();await t.service.friendship(other,'accept');
 assert.deepEqual(t.calls.find(c=>c.path.endsWith('respond_friend_request'))?.body,{p_request_id:pending.id,p_accept:true});assert.equal(t.service.snapshot().relationships[other],'friends');
});
test('reject passes false and removes pending state',async()=>{
 const t=setup();t.setRequests([pending]);await t.service.refresh();await t.service.friendship(other,'reject');assert.equal(t.service.snapshot().relationships[other],undefined);
 assert.deepEqual(t.calls.find(c=>c.path.endsWith('respond_friend_request'))?.body,{p_request_id:pending.id,p_accept:false});
});
test('removal invokes authorized RPC without direct DELETE',async()=>{
 const t=setup();t.setFriends([{friend_id:other,username:'friend',display_name:'Friend',avatar_url:null}]);await t.service.refresh();await t.service.friendship(other,'remove');assert.deepEqual(t.calls.find(c=>c.path.endsWith('remove_friend'))?.body,{p_friend_id:other});assert.equal(t.service.snapshot().profiles.length,0);
});
test('cancellation without a pending outgoing request makes no network call',async()=>{
 const t=setup();await assert.rejects(t.service.friendship(other,'cancel'),/pendiente/);assert.equal(t.calls.length,0);
});
test('failed mutations never produce a false success state',async()=>{
 const t=setup();t.fail('send_friend_request');await assert.rejects(t.service.friendship(other,'request'),/servidor/);assert.equal(t.service.snapshot().relationships[other],undefined);
});
test('account change and disposal reject further operations and clear old data',async()=>{
 const t=setup();t.setRequests([pending]);await t.service.refresh();t.setOwner('different');const count=t.calls.length;await assert.rejects(t.service.refresh());assert.equal(t.calls.length,count);t.service.dispose();assert.equal(t.service.snapshot().profiles.length,0);await assert.rejects(t.service.findExact('user'));
});
test('cannot answer outgoing requests or send to oneself',async()=>{
 const t=setup();t.setRequests([{...pending,sender_id:uid,receiver_id:other}]);await t.service.refresh();const count=t.calls.length;await assert.rejects(t.service.friendship(other,'accept'));await assert.rejects(t.service.friendship(uid,'request'));assert.equal(t.calls.length,count);
});
test('unsupported messaging and blocks never fabricate data',async()=>{
 const t=setup();await assert.rejects(t.service.send(other,'hello'));await assert.rejects(t.service.friendship(other,'block'));assert.equal(t.calls.length,0);assert.deepEqual(t.service.snapshot().notices,[]);
});
test('cancel uses the outgoing request ID and refreshes after confirmation',async()=>{
 const t=setup();t.setRequests([{...pending,sender_id:uid,receiver_id:other}]);await t.service.refresh();await t.service.friendship(other,'cancel');
 assert.deepEqual(t.calls.find(c=>c.path.endsWith('cancel_friend_request'))?.body,{p_request_id:pending.id});
 assert.equal(t.service.snapshot().relationships[other],undefined);assert.ok(t.calls.every(c=>c.method!=='DELETE'));
});
test('cannot cancel an incoming request',async()=>{
 const t=setup();t.setRequests([pending]);await t.service.refresh();const before=t.calls.length;
 await assert.rejects(t.service.friendship(other,'cancel'),/enviada/);assert.equal(t.calls.length,before);assert.equal(t.service.snapshot().relationships[other],'incoming');
});
test('server rejection leaves outgoing request visible',async()=>{
 const t=setup();t.setRequests([{...pending,sender_id:uid,receiver_id:other}]);await t.service.refresh();t.fail('cancel_friend_request');
 await assert.rejects(t.service.friendship(other,'cancel'));assert.equal(t.service.snapshot().relationships[other],'outgoing');
});
test('missing RPC reports installation pending and never reports cancellation',async()=>{
 const client=createClient('https://test-social.supabase.co','test-public',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async(input)=>{
  const path=new URL(String(input)).pathname;
  if(path.endsWith('get_my_friends'))return Response.json([]);
  if(path.endsWith('/friend_requests'))return Response.json([{...pending,sender_id:uid,receiver_id:other}]);
  return Response.json({code:'PGRST202',message:'function missing'},{status:404});
 }}});
 Object.defineProperty(client.auth,'getSession',{value:async()=>({data:{session:{user:{id:uid}}},error:null})});
 const service=createSupabaseSocialService(client,uid);await service.refresh();await assert.rejects(service.friendship(other,'cancel'),/falta instalar/);
 assert.equal(service.snapshot().relationships[other],'outgoing');
});
