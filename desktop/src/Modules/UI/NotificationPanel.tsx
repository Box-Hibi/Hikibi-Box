import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {Check,CheckCheck,Trash2,History,ChevronRight,X} from 'lucide-react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import {notificationTypes,type NotificationItem} from './notificationCatalog';

function NoticeCard({item,unread,onRead,onDismiss,onHistory,onError}:{item:NotificationItem;unread:boolean;onRead:()=>void;onDismiss:()=>void;onHistory:()=>void;onError:(error:string)=>void}){
 const [shift,setShift]=useState(0),[leaving,setLeaving]=useState(false);
 const gesture=useRef<{x:number;y:number;active:boolean}|null>(null),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),suppress=useRef(false);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const type=notificationTypes[item.type],Glyph=type.icon;
 function dismiss(){if(leaving)return;setLeaving(true);setShift(-500);timer.current=setTimeout(onDismiss,190);}
 async function discord(){try{if(!isTauri())throw Error();await invoke('open_discord_invite');}catch{onError('No se pudo abrir Discord. Disponible en la aplicación de Windows.');}}
 return <div className={'notice-swipe'+(shift<0?' left':shift>0?' right':'')+(leaving?' leaving':'')}>
  <div className="notice-swipe-read"><Check/>Leída</div><div className="notice-swipe-delete">Eliminar<Trash2/></div>
  <article className={'notice-card'+(unread?' unread':'')} data-unread={unread} style={{transform:`translateX(${shift}px)`}} onClickCapture={e=>{if(suppress.current){e.preventDefault();e.stopPropagation();suppress.current=false;}}}
   onPointerDown={e=>{if(e.button!==0||(e.target as HTMLElement).closest('button'))return;gesture.current={x:e.clientX,y:e.clientY,active:false};}}
   onPointerMove={e=>{const g=gesture.current;if(!g)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.active){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){gesture.current=null;return;}if(Math.abs(dx)<=7||Math.abs(dx)<=Math.abs(dy))return;g.active=true;e.currentTarget.setPointerCapture(e.pointerId);}setShift(dx>0&&!unread?dx*.2:dx);}}
   onPointerCancel={()=>{gesture.current=null;setShift(0);}}
   onPointerUp={e=>{const g=gesture.current;gesture.current=null;if(!g?.active)return;suppress.current=true;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);const threshold=Math.min(110,e.currentTarget.offsetWidth*.3);if(shift < -threshold)dismiss();else{if(shift>threshold&&unread)onRead();setShift(0);}}}>
   <div className="notice-icon" style={{'--notice-color':type.color} as CSSProperties}><Glyph size={20}/></div>
   <div className="notice-copy"><div className="notice-title">{item.name}{unread&&<span className="notice-dot"/>}</div><div className="notice-body">{item.body}</div>
    {(item.type==='discord'||item.action==='discord')?<button className="notice-cta" aria-label="Unirse a Discord" onClick={()=>void discord()}>Unirme al servidor</button>:<button className="notice-details" onClick={()=>{if(item.open){onRead();item.open();}else onHistory();}}>{item.actionLabel||'Ver detalles'}</button>}
    {item.date&&<div className="notice-time">{item.date}</div>}
   </div>
   <div className="notice-actions">{unread&&<button aria-label={'Marcar como leída '+item.name} onClick={onRead}><Check size={16}/></button>}<button className="notice-delete" aria-label={'Eliminar '+item.name} onClick={dismiss}><Trash2 size={16}/></button></div>
  </article>
 </div>;
}
export default function NotificationPanel({items,read,onRead,onDismiss,onClose,onHistory,onError,notice}:{items:NotificationItem[];read:string[];onRead:(ids:string[])=>void;onDismiss:(ids:string[])=>void;onClose:()=>void;onHistory:(id?:string)=>void;onError:(error:string)=>void;notice:string}){
 const [filter,setFilter]=useState<'all'|'unread'>('all');const unread=items.filter(n=>!read.includes(n.id));const visible=filter==='all'?items:unread;
 return <section id="notification-menu" className="notification-menu" aria-label="Notificaciones">
  <header><h2>Notificaciones</h2>{unread.length>0&&<span className="notice-pill">{unread.length} {unread.length===1?'nueva':'nuevas'}</span>}<button className="notice-close" aria-label="Cerrar notificaciones" onClick={onClose}><X size={18}/></button></header>
  <div className="notice-tabs" aria-label="Filtrar notificaciones"><button aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>Todas {items.length}</button><button aria-pressed={filter==='unread'} onClick={()=>setFilter('unread')}>Sin leer {unread.length}</button></div>
  <div className="notice-hint">Arrastra ← para eliminar · → para marcar como leída</div>
  <div className="notice-list">{visible.map(item=><NoticeCard key={item.id} item={item} unread={!read.includes(item.id)} onRead={()=>onRead([item.id])} onDismiss={()=>onDismiss([item.id])} onHistory={()=>onHistory(item.id)} onError={onError}/>)}{!visible.length&&<div className="notice-empty"><CheckCheck size={30}/><strong>Estás al día</strong><span>{items.length?'No tienes notificaciones sin leer.':'No hay notificaciones por ahora.'}</span></div>}</div>
  <footer><div className="notice-footer-row"><button disabled={!unread.length} onClick={()=>onRead(items.map(n=>n.id))}><CheckCheck size={15}/>Marcar todas como leídas</button><button disabled={!items.length} onClick={()=>onDismiss(items.map(n=>n.id))}><Trash2 size={15}/>Limpiar</button></div><button className="notice-history" onClick={()=>onHistory()}><span><History size={18}/>Historial de mejoras</span><ChevronRight size={18}/></button></footer>
  {notice&&<p role="status" className="notice-status">{notice}</p>}
 </section>;
}
