import type {LocalProfile} from '../Modules/UI/Profile';

export type RemoteProfile = {id:string; display_name:string; username:string|null; bio:string|null; avatar_url:string|null; banner_url:string|null; discord_url:string|null; updated_at:string};
export interface ProfileAdapter {
  read():Promise<RemoteProfile>;
  write(profile:LocalProfile, previous:RemoteProfile):Promise<RemoteProfile>;
}
export interface ProfileStorage {getItem(key:string):string|null; setItem(key:string,value:string):void}
export type ProfileLinkState = {profile:LocalProfile; linked:boolean; dirty:boolean; busy:boolean; error:string; remote:RemoteProfile|null};
type Saved = {profile:LocalProfile; linked:boolean; dirty:boolean; remote:RemoteProfile|null};
export function remoteToLocal(remote:RemoteProfile, local:LocalProfile):LocalProfile {
  // Preferences with no matching server column stay local. Never grant cosmetics or roles.
  return {...local,name:remote.display_name,username:remote.username??'',description:remote.bio??'',
    photo:remote.avatar_url??'',banner:remote.banner_url??'',discord:remote.discord_url??''};
}
export function profileError(error:unknown):string {
  const code=(error as {code?:string})?.code;
  if(code==='23505')return 'Ese nombre de usuario ya está ocupado. Cambia el nombre y vuelve a guardar. Tus datos locales se conservan.';
  if(code==='42501')return 'Supabase no permitió guardar el perfil con los permisos actuales. Tus datos locales se conservan.';
  if(error instanceof Error)return error.message;
  return 'No se pudo sincronizar el perfil. Tus cambios locales se conservan; vuelve a intentarlo.';
}

/** One instance per authenticated user. Late responses cannot affect another account. */
export class ProfileLink {
  state:ProfileLinkState;
  private key:string;
  private stopped=false;
  private storage:ProfileStorage;
  private adapter:ProfileAdapter;
  private emit:(state:ProfileLinkState)=>void;
  constructor(storage:ProfileStorage, userId:string, guest:LocalProfile, adapter:ProfileAdapter, emit:(state:ProfileLinkState)=>void) {
    this.storage=storage;this.adapter=adapter;this.emit=emit;
    this.key=`hb-linked-profile-v1:${userId}`;
    let saved:Saved|null=null;
    try {saved=JSON.parse(storage.getItem(this.key)??'null');}catch{/* Keep the original entry for recovery. */}
    this.state={profile:saved?.profile??guest,linked:saved?.linked===true,dirty:saved?.dirty===true,remote:saved?.remote??null,busy:false,error:''};
  }
  stop(){this.stopped=true;}
  private publish(patch:Partial<ProfileLinkState>){this.state={...this.state,...patch};if(!this.stopped)this.emit(this.state);}
  private persist(patch:Partial<Saved>){
    const next={...this.state,...patch};
    // Keep the original snapshot even after several edits or a failed upload.
    if(!this.storage.getItem(`${this.key}:backup`))this.storage.setItem(`${this.key}:backup`,JSON.stringify(this.state.profile));
    this.storage.setItem(this.key,JSON.stringify({profile:next.profile,linked:next.linked,dirty:next.dirty,remote:next.remote}));
    this.publish(patch);
  }
  async load(){
    if(this.state.busy||this.stopped)return;
    this.publish({busy:true,error:''});
    try {
      const remote=await this.adapter.read();if(this.stopped)return;
      // A pending local edit must never be overwritten by a refresh or restart.
      if(this.state.linked&&!this.state.dirty)this.persist({profile:remoteToLocal(remote,this.state.profile),remote});
      else if(!this.state.dirty||!this.state.remote)this.publish({remote});
    }catch(error){if(!this.stopped)this.publish({error:profileError(error)});}
    finally{if(!this.stopped)this.publish({busy:false});}
  }
  save(profile:LocalProfile){
    if(this.stopped||this.state.busy)throw Error('Espera a que termine la sincronización antes de guardar.');
    this.persist({profile,dirty:true});
    if(this.state.linked)void this.upload();
  }
  async upload(){
    if(this.stopped||this.state.busy)return;
    this.publish({busy:true,error:''});
    try{
      // Persist intent BEFORE any network write, including the first migration.
      this.persist({dirty:true});
      const previous=this.state.remote??await this.adapter.read();if(this.stopped)return;
      const remote=await this.adapter.write(this.state.profile,previous);if(this.stopped)return;
      this.persist({profile:remoteToLocal(remote,this.state.profile),remote,linked:true,dirty:false});
    }catch(error){if(!this.stopped)this.publish({error:profileError(error)});}
    finally{if(!this.stopped)this.publish({busy:false});}
  }
  async recover(){
    if(this.stopped||this.state.busy)return;
    this.publish({busy:true,error:''});
    try{
      const remote=await this.adapter.read();if(this.stopped)return;
      // Preserve the latest draft too, before explicitly choosing the server version.
      this.storage.setItem(`${this.key}:before-recovery`,JSON.stringify(this.state.profile));
      this.persist({profile:remoteToLocal(remote,this.state.profile),remote,linked:true,dirty:false});
    }catch(error){if(!this.stopped)this.publish({error:profileError(error)});}
    finally{if(!this.stopped)this.publish({busy:false});}
  }
}
