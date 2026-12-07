import {useEffect,useState,type CSSProperties,type ReactNode} from 'react';
import {Music,Gamepad2,Crown,FlaskConical,Star,Shield} from 'lucide-react';
import AvatarFrame from './AvatarFrame';
import {presenceOptions,profileBadges,visibleMusic,type SocialProfile,type PresenceStatus} from './socialModel';
export type MusicPresence={title:string;artist:string;cover?:string;playing:boolean}|null;
export function PresenceIndicator({status}:{status:PresenceStatus}){
  const option=presenceOptions.find(p=>p[0]===status)||presenceOptions[3];
  return <span className={'presence-indicator '+option[0]} title={option[1]} aria-label={'Estado: '+option[1]} style={{'--presence-color':option[2]} as CSSProperties}/>;
}
export function ProfileAvatar({name,photo='',size=44,decoration='none',status}:{name:string;photo?:string;size?:number;decoration?:string;status?:PresenceStatus}){
  const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[photo]);
  return <span className="hb-avatar" style={{'--avatar-size':`${size}px`} as CSSProperties}><span className="hb-avatar-photo">{photo&&!failed?<img src={photo} alt={'Foto de '+(name||'perfil local')} onError={()=>setFailed(true)}/>:<span aria-hidden="true">{name.trim().slice(0,1).toUpperCase()||'H'}</span>}</span><AvatarFrame id={decoration}/>{status&&<PresenceIndicator status={status}/>}</span>;
}
/** Render-only slot; no inventory or grants are fabricated. */
export function BannerDecoration({image,label}:{image?:string;label?:string}){
  const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[image]);
  return image&&!failed?<img className="hb-banner-decoration" src={image} alt={label||''} onError={()=>setFailed(true)}/>:null;
}
export function ProfileBanner({image,background,decoration,children}:{image?:string;background:string;decoration?:{image:string;label:string};children?:ReactNode}){
  const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[image]);
  return <div className="social-banner" style={{backgroundImage:background}}>{image&&!failed&&<img className="hb-banner-image" src={image} alt="Banner de perfil" onError={()=>setFailed(true)}/>}<BannerDecoration image={decoration?.image} label={decoration?.label}/>{children}</div>;
}
export function ProfileBadges({equipped,owned}:{equipped:string[];owned?:string[]}){
  const render=(id:string,isEquipped:boolean)=>{const b=profileBadges.find(b=>b.id===id);if(!b)return null;const Glyph=id==='creator'?Crown:id==='beta'?FlaskConical:id==='pioneer'?Star:Shield;return <span key={id} tabIndex={0} className="hb-badge" title={`${b.name} · ${isEquipped?'Mostrada en este perfil':'Sin equipar'}`}><Glyph size={18}/><span>{b.name}</span>{owned&&<small>{isEquipped?'Equipada':'Sin equipar'}</small>}</span>;};
  return <div className="social-badges">{equipped.map(id=>render(id,true))}{owned?.filter(id=>!equipped.includes(id)).map(id=>render(id,false))}{!equipped.length&&!owned?.length&&<small>No hay insignias concedidas a este perfil.</small>}</div>;
}
export function ProfileActivity({profile,music}:{profile:SocialProfile;music:MusicPresence}){
  const visible=music&&visibleMusic(profile.status,profile.shareMusic,music.playing);
  return <section className="hb-activity-section"><h3>Actividad <small>Vista previa local</small></h3>{visible?<div className="social-activity" role="region" aria-label="Actividad musical"><div>{music.cover?<img src={music.cover} alt=""/>:<Music/>}</div><span><small>Escuchando en HikibiBox</small><strong>{music.title}</strong><small>{music.artist}</small></span><span className="social-eq" aria-hidden="true"><i/><i/><i/></span></div>:<p className="social-empty-inline">{profile.status!=='online'||!profile.shareMusic?'Tu actividad musical está oculta. Puedes cambiarlo en Privacidad y estado.':'Tu canción aparecerá aquí cuando comience a sonar.'}</p>}<p className="social-future"><Gamepad2 size={18}/>La detección de videojuegos aún no está integrada. No se comparte actividad externa.</p></section>;
}
