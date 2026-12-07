import {useEffect,useState} from 'react';
import {useAuth,getAuthenticatedClient} from '../auth/AuthProvider';
import type {LocalProfile} from '../Modules/UI/Profile';
import {ProfileLink,type ProfileLinkState} from './profileLink';
import {createProfileAdapter} from './supabaseProfile';

export function useProfileLink(readGuest:()=>LocalProfile,saveGuest:(profile:LocalProfile)=>void){
  const auth=useAuth(),uid=auth.session?.user.id;
  const [guest,setGuest]=useState(readGuest);
  const [active,setActive]=useState<{uid:string;controller:ProfileLink;state:ProfileLinkState}|null>(null);
  useEffect(()=>{
    const client=getAuthenticatedClient();
    if(!uid||!client){setActive(null);setGuest(readGuest());return;}
    const controller=new ProfileLink(localStorage,uid,readGuest(),createProfileAdapter(client,uid),state=>setActive({uid,controller,state}));
    setActive({uid,controller,state:controller.state});void controller.load();
    return()=>controller.stop();
  },[uid,readGuest]);
  const current=active?.uid===uid?active:null;
  function save(next:LocalProfile){
    const normalized={...next,name:next.name.trim().slice(0,32)};
    if(uid){if(!current)throw Error('Espera a que se recupere el perfil de esta cuenta.');current.controller.save(normalized);}
    else{saveGuest(normalized);setGuest(normalized);}
  }
  return {profile:current?.state.profile??guest,save,profileLink:uid?{
    linked:current?.state.linked??false,dirty:current?.state.dirty??false,busy:current?.state.busy??true,
    error:current?.state.error??'',remote:current?.state.remote??null,
    upload:()=>current?.controller.upload(),recover:()=>current?.controller.recover(),reload:()=>current?.controller.load(),
  }:null};
}
export type ProfileLinkControls=ReturnType<typeof useProfileLink>['profileLink'];
