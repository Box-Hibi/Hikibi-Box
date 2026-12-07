import type {SupabaseClient} from '@supabase/supabase-js';
import type {SocialProfile,SocialSnapshot} from './socialModel';
import type {FriendAction,SocialService} from './socialService';
type RequestRow={id:string;sender_id:string;receiver_id:string;status:string};
type UserRow={user_id?:string;friend_id?:string;username:string|null;display_name:string|null;avatar_url:string|null;bio?:string|null;banner_url?:string|null};
const blank=():SocialSnapshot=>({profiles:[],relationships:{},messages:[],notices:[]});
const safeImage=(value:string|null|undefined)=>{try{const u=new URL(value??'');return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
function profile(id:string,row?:UserRow):SocialProfile{return {id,name:row?.display_name||row?.username||'Identidad no disponible',username:row?.username??'',photo:safeImage(row?.avatar_url),description:row?.bio??'',banner:safeImage(row?.banner_url),discord:'',background:'sakura',decoration:'none',badges:[],likes:null,status:'offline',shareMusic:false};}
function failure(error:unknown):Error {
 const value=error as {code?:string;message?:string};
 if(value?.code==='42501'||value?.code==='PGRST202')return Error('El servidor no permite esta operación o no tiene disponible la función necesaria.');
 return Error(value?.message||'No se pudo sincronizar con Supabase. Vuelve a intentarlo.');
}
export interface LiveSocialService extends SocialService {refresh():Promise<void>;dispose():void}
export function createSupabaseSocialService(client:SupabaseClient,uid:string):LiveSocialService {
 let state=blank(),requests:RequestRow[]=[],disposed=false,reading:Promise<void>|null=null,mutating=false;
 const found=new Map<string,SocialProfile>();
 async function owner(){
  if(disposed)throw Error('La sesión social cambió.');
  const {data,error}=await client.auth.getSession();
  if(error||data.session?.user.id!==uid)throw Error('Inicia sesión con la cuenta correspondiente.');
 }
 async function rpc(name:string,args?:Record<string,unknown>){await owner();const {data,error}=await client.rpc(name,args);if(error){if(name==='cancel_friend_request'&&error.code==='PGRST202')throw Error('La cancelación está preparada en la app, pero falta instalar cancel_friend_request en Supabase. La solicitud no se ha cancelado.');throw failure(error);}return data;}
 async function paged(fetchPage:(from:number,to:number)=>PromiseLike<{data:unknown;error:unknown}>){
  const rows:unknown[]=[];
  for(let start=0;;start+=100){await owner();const {data,error}=await fetchPage(start,start+99);if(error)throw failure(error);const page=(data??[]) as unknown[];rows.push(...page);if(page.length<100)break;}
  return rows;
 }
 async function reload(){
  await owner();
  const friends=await paged((from,to)=>client.rpc('get_my_friends').order('friend_id').range(from,to)) as UserRow[];
  const pending=await paged((from,to)=>client.from('friend_requests').select('id,sender_id,receiver_id,status').eq('status','pending').or(`sender_id.eq.${uid},receiver_id.eq.${uid}`).order('id').range(from,to)) as RequestRow[];
  if(disposed)return;
  const next=blank(),people=new Map<string,SocialProfile>();
  // Do not retain private details learned from a former friendship.
  for(const [id,p] of found)people.set(id,{...profile(id),name:p.username||'Identidad no disponible',username:p.username});
  for(const row of friends){const id=row.friend_id;if(!id||id===uid)continue;people.set(id,profile(id,row));next.relationships[id]='friends';}
  for(const row of pending){
   if(row.status!=='pending'||(row.sender_id!==uid&&row.receiver_id!==uid))continue;
   const id=row.sender_id===uid?row.receiver_id:row.sender_id;if(!people.has(id))people.set(id,profile(id));
   if(next.relationships[id]!=='friends')next.relationships[id]=row.receiver_id===uid?'incoming':'outgoing';
  }
  next.profiles=[...people.values()];requests=pending;state=next;
 }
 async function refresh(){if(reading)return reading;reading=reload();try{await reading;}finally{reading=null;}}
 const unavailable=async()=>{throw Error('La mensajería todavía no está conectada.');};
 return {mode:'authenticated',snapshot:()=>structuredClone(state),refresh,dispose:()=>{disposed=true;state=blank();requests=[];found.clear();},
  findExact:async username=>{
   const normalized=username.trim().toLowerCase();if(normalized.length<3||normalized.length>30)throw Error('Escribe un nombre de usuario de 3 a 30 caracteres.');
   const rows=await rpc('search_user_by_username',{p_username:normalized}) as UserRow[];
   if(disposed)throw Error('La sesión social cambió.');const row=rows?.[0];if(!row?.user_id||row.user_id===uid)return null;
   const p=profile(row.user_id,row);found.set(p.id,p);if(found.size>30)found.delete(found.keys().next().value!);
   state={...state,profiles:[...state.profiles.filter(v=>v.id!==p.id),p]};return p;
  },
  friendship:async(id,action:FriendAction)=>{
   await owner();if(id===uid)throw Error('No puedes enviarte una solicitud a ti mismo.');if(mutating)throw Error('Espera a que termine la operación anterior.');
   if(action==='block'||action==='unblock')throw Error('La gestión de bloqueos todavía no está conectada.');
   mutating=true;
   try{
    if(reading)await reading;
    if(action==='request')await rpc('send_friend_request',{p_receiver_id:id});
    else if(action==='remove')await rpc('remove_friend',{p_friend_id:id});
    else if(action==='cancel'){
     const request=requests.find(r=>r.sender_id===uid&&r.receiver_id===id&&r.status==='pending');
     if(!request)throw Error('La solicitud enviada ya no está pendiente. Actualiza la lista.');
     await rpc('cancel_friend_request',{p_request_id:request.id});
    }
    else{const request=requests.find(r=>r.sender_id===id&&r.receiver_id===uid&&r.status==='pending');if(!request)throw Error('La solicitud recibida ya no está disponible. Actualiza la lista.');await rpc('respond_friend_request',{p_request_id:request.id,p_accept:action==='accept'});}
    try{if(reading)await reading;await refresh();}catch{throw Error('El servidor confirmó la operación, pero no se pudo actualizar la lista. Pulsa Actualizar; no repitas la operación.');}
   }finally{mutating=false;}
  },send:unavailable,read:unavailable,readNotice:()=>{},
  signInGoogle:async()=>{throw Error('Gestiona el inicio de sesión desde Cuenta.');},signOut:async()=>{throw Error('Gestiona el cierre de sesión desde Cuenta.');},
 };
}
