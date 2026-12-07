import type {ReactNode} from 'react';
import type {SocialProfile} from './socialModel';
import {ProfileAvatar} from './ProfileVisuals';
export default function FriendCard({profile,onOpen,children}:{profile:SocialProfile;onOpen:()=>void;children:ReactNode}){
  return <article className="social-person"><button className="social-person-identity" onClick={onOpen} aria-label={'Ver perfil de '+(profile.name||profile.username)}><ProfileAvatar name={profile.name} photo={profile.photo}/><span className="social-person-copy"><strong>{profile.name||'Sin nombre visible'}</strong><small>{profile.username?'@'+profile.username:'Sin nombre de usuario'}</small></span></button><div className="social-person-actions">{children}</div></article>;
}
