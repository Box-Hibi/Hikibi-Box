import type {Page} from '@playwright/test';
/** Browser test transport only. Never shipped or connected to a real project. */
export async function socialBackend(page:Page){
 const uid='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
 let pending:{id:string;sender_id:string;receiver_id:string;status:string}[]=[],friends:unknown[]=[];
 const mutations:{name:string;body:Record<string,unknown>}[]=[];
 await page.route('**/src/auth/AuthProvider.tsx*',r=>r.fulfill({contentType:'application/javascript',body:`
 import React from '/node_modules/.vite/deps/react.js';
 import {createClient} from '/node_modules/.vite/deps/@supabase_supabase-js.js';
 const session={user:{id:'${uid}'}};
 const client=createClient('https://social-fixture.supabase.co','test-public',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 client.auth.getSession=async()=>({data:{session},error:null});
 export const getAuthenticatedClient=()=>client;
 export const useAuth=()=>({session,ready:true,configured:true,busy:false,error:'',waiting:false,signIn:async()=>{},signOut:async()=>{},cancel:async()=>{}});
 export const AuthProvider=({children})=>children;
 `}));
 await page.route('https://social-fixture.supabase.co/**',async r=>{
  const path=new URL(r.request().url()).pathname,body=r.request().postDataJSON()??{};
  if(path.endsWith('/profiles'))return r.fulfill({json:{id:uid,display_name:'Cuenta de prueba',username:null,bio:null,avatar_url:null,banner_url:null,discord_url:null,updated_at:'2026-12-06T10:00:00Z'}});
  if(path.endsWith('get_my_friends'))return r.fulfill({json:friends});
  if(path.endsWith('/friend_requests'))return r.fulfill({json:pending});
  if(path.endsWith('search_user_by_username'))return r.fulfill({json:body.p_username==='test_friend'?[{user_id:other,username:'test_friend',display_name:null,avatar_url:null,bio:null,banner_url:null}]:[]});
  mutations.push({name:path.split('/').at(-1)!,body});
  if(path.endsWith('send_friend_request'))pending=[{id:'request-1',sender_id:uid,receiver_id:other,status:'pending'}];
  else if(path.endsWith('respond_friend_request')){pending=[];if(body.p_accept)friends=[{friend_id:other,username:'test_friend',display_name:'Amigo de prueba',avatar_url:null}];}
  else if(path.endsWith('cancel_friend_request'))pending=[];
  else if(path.endsWith('remove_friend'))friends=[];
  else return r.fulfill({status:500,json:{message:'Unexpected route in test'}});
  return r.fulfill({json:null});
 });
 return {mutations,incoming:()=>{pending=[{id:'request-2',sender_id:other,receiver_id:uid,status:'pending'}];}};
}
