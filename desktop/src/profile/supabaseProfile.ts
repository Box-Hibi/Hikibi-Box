import type {SupabaseClient} from '@supabase/supabase-js';
import type {LocalProfile} from '../Modules/UI/Profile';
import type {ProfileAdapter,RemoteProfile} from './profileLink';

const columns='id,display_name,username,bio,avatar_url,banner_url,discord_url,updated_at';
export function createProfileAdapter(client:SupabaseClient,userId:string):ProfileAdapter {
  async function assertOwner(){
    const {data,error}=await client.auth.getSession();
    if(error||data.session?.user.id!==userId)throw Error('La cuenta cambió. Vuelve a abrir tu perfil.');
    // RLS is the authorization boundary; this check prevents accidental stale-account writes.
  }
  async function read(){
    await assertOwner();
    const {data,error}=await client.from('profiles').select(columns).eq('id',userId).maybeSingle();
    if(error)throw error;
    if(!data)throw Error('No existe una fila de perfil para esta cuenta. Debe crearla el servidor; el cliente no tiene permiso INSERT. Tus datos locales se conservan.');
    return data as RemoteProfile;
  }
  async function image(value:string,bucket:'profile-avatars'|'profile-banners'){
    if(!value)return null;
    if(!value.startsWith('data:')){
      const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password)throw Error('La imagen del perfil necesita una URL HTTPS válida.');
      return url.href;
    }
    const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
    if(!match)throw Error('Formato de imagen no compatible. Se conserva la imagen local.');
    const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
    if(bytes.length>(bucket==='profile-avatars'?5:10)*1024*1024)throw Error('La imagen supera el límite del bucket. Se conserva la imagen local.');
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    const path=`${userId}/${hash}.${match[1]}`;
    await assertOwner();
    const {error}=await client.storage.from(bucket).upload(path,bytes,{contentType:`image/${match[1]}`,upsert:true,cacheControl:'31536000'});
    if(error)throw error;
    return client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }
  return {read,async write(profile:LocalProfile,previous:RemoteProfile){
    if(previous.id!==userId)throw Error('El perfil no corresponde a la cuenta actual.');
    if(!profile.name.trim())throw Error('Escribe un nombre antes de vincular el perfil.');
    const avatar_url=await image(profile.photo,'profile-avatars');
    const banner_url=await image(profile.banner??'','profile-banners');
    await assertOwner();
    // No upsert: profiles permits SELECT/UPDATE only. updated_at prevents silent conflicts.
    let request=client.from('profiles').update({display_name:profile.name.trim(),username:profile.username||null,
      bio:profile.description||null,discord_url:profile.discord||null,avatar_url,banner_url})
      .eq('id',userId).eq('updated_at',previous.updated_at);
    // Also compare field values: safety does not depend on an undocumented timestamp trigger.
    for(const field of ['display_name','username','bio','avatar_url','banner_url','discord_url'] as const){
      request=previous[field]===null?request.is(field,null):request.eq(field,previous[field]);
    }
    const {data,error}=await request.select(columns).maybeSingle();
    if(error)throw error;
    if(!data)throw Error('El perfil cambió en el servidor o no pudo actualizarse. Recupera la versión de la cuenta antes de volver a editar. Tu copia local está conservada.');
    return data as RemoteProfile;
  }};
}
