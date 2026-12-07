import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {AUTH_CALLBACK,AUTH_STORAGE_KEY,AUTH_TIMEOUT_MS,PENDING_KEY,OAuthFlow,authConfig,callbackCode} from '../src/auth/authFlow.ts';
import type {AuthStorage,OAuthPort} from '../src/auth/authFlow.ts';

const jwt=(role:string)=>`test.${Buffer.from(JSON.stringify({role})).toString('base64url')}.test`;
function memory() {
  const data=new Map<string,string>();
  const storage:AuthStorage={getItem:async k=>data.get(k)??null,setItem:async(k,v)=>{data.set(k,v);},removeItem:async k=>{data.delete(k);}};
  return {data,storage};
}
function fixture(overrides:Partial<OAuthPort>={}) {
  const {data,storage}=memory();const calls:string[]=[];
  const flow=new OAuthFlow({authorize:async redirect=>{calls.push(redirect);return 'https://example.supabase.co/auth/v1/authorize';},open:async()=>{calls.push('browser');},exchange:async code=>{calls.push(`exchange:${code}`);},signOut:async()=>{calls.push('logout');},...overrides},storage,()=>1000000);
  return {data,storage,calls,flow};
}
test('configuration accepts public Publishable or anon credentials and a hosted HTTPS project',()=>{
  assert.equal(authConfig('',''),null);
  assert.equal(authConfig('https://example.supabase.co',jwt('anon'))?.url,'https://example.supabase.co');
  assert.equal(authConfig('https://example.supabase.co','sb_publishable_test-only')?.key,'sb_publishable_test-only');
  for (const key of ['sb_publishable_', 'sb_publishable_test with spaces', '[sb_publishable_test]']) assert.throws(()=>authConfig('https://example.supabase.co',key));
  for(const key of [jwt('service_role'),jwt('authenticated'),'sb_secret_not-real','garbage']) assert.throws(()=>authConfig('https://example.supabase.co',key));
  for(const url of ['http://example.supabase.co','https://example.supabase.co.evil.test','https://user@example.supabase.co','https://example.supabase.co/path']) assert.throws(()=>authConfig(url,jwt('anon')));
});
test('callback accepts only the exact route and one authorization code; never implicit tokens',()=>{
  assert.equal(callbackCode(`${AUTH_CALLBACK}?code=abc-123`),'abc-123');
  for(const url of ['https://auth/callback?code=x','hikibibox://evil/callback?code=x',`${AUTH_CALLBACK}/?code=x`,`${AUTH_CALLBACK}?code=a&code=b`,`${AUTH_CALLBACK}#access_token=secret`,`${AUTH_CALLBACK}?code=a#fragment`]) assert.equal(callbackCode(url),null);
  assert.throws(()=>callbackCode(`${AUTH_CALLBACK}?error=access_denied&error_description=untrusted`),/Google no/);
});
test('login opens externally, survives a controller restart, and consumes pending state',async()=>{
  const f=fixture();await f.flow.start();assert.deepEqual(f.calls,[AUTH_CALLBACK,'browser']);
  const restarted=new OAuthFlow({authorize:async()=>'',open:async()=>{},exchange:async code=>{f.calls.push(code);},signOut:async()=>{}},f.storage,()=>1000001);
  assert.equal(await restarted.accept(`${AUTH_CALLBACK}?code=restart`),true);
  assert.equal(f.data.has(PENDING_KEY),false);assert.equal(f.calls.at(-1),'restart');
});
test('unsolicited, expired and future callbacks cannot exchange a code',async()=>{
  for(const value of [null,String(1000000-AUTH_TIMEOUT_MS-1),'1000001','invalid']){
    const f=fixture();if(value)f.data.set(PENDING_KEY,value);
    await assert.rejects(f.flow.accept(`${AUTH_CALLBACK}?code=abc`));assert.equal(f.calls.length,0);
  }
});
test('duplicate and concurrent callback delivery exchanges once',async()=>{
  const f=fixture();await f.flow.start();
  await Promise.all([f.flow.accept(`${AUTH_CALLBACK}?code=once`),f.flow.accept(`${AUTH_CALLBACK}?code=once`)]);
  assert.equal(await f.flow.accept(`${AUTH_CALLBACK}?code=once`),false);
  assert.equal(f.calls.filter(c=>c==='exchange:once').length,1);
});
test('a callback arriving before browser launch finishes is retained and exchanged once',async()=>{
  let finishOpening!:()=>void;
  let browserReached!:()=>void;
  const reached=new Promise<void>(resolve=>{browserReached=resolve;});
  const opening=new Promise<void>(resolve=>{finishOpening=resolve;});
  const f=fixture({open:async()=>{browserReached();await opening;}});
  const start=f.flow.start();await reached;
  const callback=f.flow.accept(`${AUTH_CALLBACK}?code=fast-return`);
  assert.equal(f.calls.some(c=>c.startsWith('exchange:')),false);
  finishOpening();await start;
  assert.equal(await callback,true);
  assert.equal(f.calls.filter(c=>c==='exchange:fast-return').length,1);
});
test('opening failures cancel pending state and do not expose provider details',async()=>{
  const f=fixture({open:async()=>{throw Error('sensitive_url');}});
  await assert.rejects(f.flow.start(),e=>e instanceof Error&&!e.message.includes('sensitive_url'));
  assert.equal(f.data.has(PENDING_KEY),false);
});
test('cancel removes all SDK verifier slots; late callback cannot log in',async()=>{
  const f=fixture();await f.flow.start();const id='a'.repeat(32);
  f.data.set(`${AUTH_STORAGE_KEY}-flows-code-verifier`,JSON.stringify([id]));
  f.data.set(`${AUTH_STORAGE_KEY}-flow-${id}-code-verifier`,'test');
  f.data.set(`${AUTH_STORAGE_KEY}-code-verifier`,'test');
  await f.flow.cancel();assert.equal(f.data.size,0);
  await assert.rejects(f.flow.accept(`${AUTH_CALLBACK}?code=late`));
});
test('exchange failure never reports success or retries a consumed code',async()=>{
  const f=fixture({exchange:async()=>{throw Error('token_secret');}});await f.flow.start();
  await assert.rejects(f.flow.accept(`${AUTH_CALLBACK}?code=fails`),/recuperar/);
  assert.equal(await f.flow.accept(`${AUTH_CALLBACK}?code=fails`),false);
});
test('signout invalidates pending OAuth as well as invoking session logout',async()=>{
  const f=fixture();await f.flow.start();await f.flow.signOut();
  assert.equal(f.data.has(PENDING_KEY),false);assert.equal(f.calls.at(-1),'logout');
});

test('real Supabase SDK: PKCE, persisted restore, refresh and local logout against a test transport',async()=>{
  const {data,storage}=memory();const requests:string[]=[];
  const fakeUser={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
  const clients:ReturnType<typeof createClient>[]=[];
  const make=()=>{
    const c=createClient('https://example.supabase.co',jwt('anon'),{auth:{storage,storageKey:AUTH_STORAGE_KEY,flowType:'pkce',detectSessionInUrl:false,autoRefreshToken:false},global:{fetch:async(input,init)=>{
      const url=String(input);requests.push(url);
      if(url.includes('/token?grant_type=pkce')) {const body=JSON.parse(String(init?.body));assert.equal(body.auth_code,'test-code');assert.ok(body.code_verifier.length>=43);}
      if(url.includes('/logout'))return new Response(null,{status:204});
      return new Response(JSON.stringify({access_token:jwt('authenticated'),refresh_token:'test-only-refresh',token_type:'bearer',expires_in:3600,user:fakeUser}),{status:200,headers:{'Content-Type':'application/json'}});
    }}});clients.push(c);return c;
  };
  try {
    const first=make();await first.auth.getSession();
    const start=await first.auth.signInWithOAuth({provider:'google',options:{redirectTo:AUTH_CALLBACK,skipBrowserRedirect:true}});
    assert.equal(start.error,null);const url=new URL(start.data.url!);
    assert.equal(url.searchParams.get('code_challenge_method'),'s256');assert.equal(url.searchParams.get('redirect_to'),AUTH_CALLBACK);
    assert.ok([...data.keys()].some(k=>/^hikibibox-auth-flow-[a-f0-9]{32}-code-verifier$/.test(k)));
    assert.equal((await first.auth.exchangeCodeForSession('test-code')).error,null);
    assert.ok(data.has(AUTH_STORAGE_KEY));
    const second=make();assert.equal((await second.auth.getSession()).data.session?.user.id,fakeUser.id);
    assert.equal((await second.auth.refreshSession()).error,null);
    assert.ok(requests.some(u=>u.includes('grant_type=refresh_token')));
    assert.equal((await second.auth.signOut({scope:'local'})).error,null);
    assert.equal(data.has(AUTH_STORAGE_KEY),false);
    assert.equal((await second.auth.getSession()).data.session,null);
  } finally {for(const c of clients)await c.auth.stopAutoRefresh();}
});
