import {useEffect,useRef,useState} from 'react';
import {useAuth} from '../../auth/AuthProvider';
import {createPortal} from 'react-dom';
import type {SocialRoute} from './socialModel';
const entries:[SocialRoute,string][]=[['profile','Ver perfil'],['edit','Editar perfil'],['friends','Amigos'],['requests','Solicitudes de amistad'],['messages','Mensajes'],['personalization','Personalización'],['account','Configuración de cuenta']];
export default function ProfileMenu({onNavigate,onClose}:{onNavigate:(route:SocialRoute)=>void;onClose:()=>void}){
 const auth=useAuth();
 const ref=useRef<HTMLDivElement>(null);const [position]=useState(()=>{const r=document.querySelector('.profile-widget')?.getBoundingClientRect();return {left:Math.min((r?.right??20)+10,innerWidth-250),top:Math.max(12,Math.min(r?.top??80,innerHeight-380))};});
 useEffect(()=>{ref.current?.querySelector('button')?.focus();const outside=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node)&&!(e.target as HTMLElement).closest('.profile-widget'))onClose();};const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};},[]);
 return createPortal(<div ref={ref} className="social-profile-menu" style={position} role="navigation" aria-label="Menú de perfil"><small>{auth.session?'Cuenta conectada · perfil local':'Perfil local · sin sesión'}</small>{entries.map(([id,label])=><button key={id} onClick={()=>{onNavigate(id);onClose();}}>{label}</button>)}</div>,document.body);
}
