import {useEffect,useRef,useState} from 'react';
import {useAuth,getAuthenticatedClient} from '../../auth/AuthProvider';
import {createSupabaseSocialService,type LiveSocialService} from './supabaseSocial';
import type {FriendAction} from './socialService';
import type {SocialSnapshot} from './socialModel';
const empty=():SocialSnapshot=>({profiles:[],relationships:{},messages:[],notices:[]});
export function useSocial(){
 const uid=useAuth().session?.user.id;
 const active=useRef<{uid:string;service:LiveSocialService}|null>(null);
 const [value,setValue]=useState<{uid?:string;snapshot:SocialSnapshot;loading:boolean;error:string}>({snapshot:empty(),loading:false,error:''});
 const [demoSession,setGeneration]=useState(0);
 useEffect(()=>{
  setGeneration(n=>n+1);const client=getAuthenticatedClient();
  if(!uid||!client){active.current=null;setValue({snapshot:empty(),loading:false,error:''});return;}
  const service=createSupabaseSocialService(client,uid),entry={uid,service};active.current=entry;
  let stopped=false,ticking=false,timer:ReturnType<typeof setTimeout>|undefined;
  async function refresh(){
   if(stopped)return;
   setValue(v=>({uid,snapshot:v.uid===uid?v.snapshot:empty(),loading:true,error:''}));
   try{await service.refresh();if(!stopped)setValue({uid,snapshot:service.snapshot(),loading:false,error:''});}
   catch(e){if(!stopped)setValue(v=>({...v,uid,loading:false,error:e instanceof Error?e.message:'No se pudo actualizar.'}));}
  }
  async function tick(){if(ticking||stopped)return;ticking=true;clearTimeout(timer);await refresh();ticking=false;if(!stopped&&document.visibilityState==='visible')timer=setTimeout(()=>void tick(),30000);}
  function visibility(){clearTimeout(timer);if(document.visibilityState==='visible')void tick();}
  void tick();document.addEventListener('visibilitychange',visibility);
  return()=>{stopped=true;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility);service.dispose();if(active.current===entry)active.current=null;};
 },[uid]);
 function current(){const entry=active.current;if(!uid||entry?.uid!==uid)throw Error('Inicia sesi\u00f3n en Cuenta para usar las funciones sociales.');return entry;}
 async function perform<T>(work:(service:LiveSocialService)=>Promise<T>):Promise<T>{
  const entry=current();try{const result=await work(entry.service);if(active.current!==entry)throw Error('La sesi\u00f3n social cambi\u00f3.');setValue({uid:entry.uid,snapshot:entry.service.snapshot(),loading:false,error:''});return result;}
  catch(error){if(active.current===entry)setValue(v=>({...v,error:error instanceof Error?error.message:'No se pudo completar la operaci\u00f3n.'}));throw error;}
 }
 return {snapshot:value.uid===uid?value.snapshot:empty(),demoSession,mode:uid?'authenticated' as const:'unconfigured' as const,
  loading:value.uid===uid&&value.loading,error:value.uid===uid?value.error:'',
  refresh:()=>perform(s=>s.refresh()),findExact:(name:string)=>perform(s=>s.findExact(name)),
  friendship:(id:string,action:FriendAction)=>perform(s=>s.friendship(id,action)),
  send:(id:string,body:string)=>perform(s=>s.send(id,body)),read:(id:string)=>perform(s=>s.read(id)),readNotice:()=>{},
 };
}
export type SocialController=ReturnType<typeof useSocial>;
