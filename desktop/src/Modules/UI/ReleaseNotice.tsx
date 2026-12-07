import {NoticeSource} from './GlobalNotifications';
import {globalNotices} from './globalNoticeStore';
import type {SocialNotice,SocialRoute} from './socialModel';
import {useEffect,useRef,useState} from 'react';
import {invoke,isTauri} from '@tauri-apps/api/core';
import type {Update} from '@tauri-apps/plugin-updater';
import Icon from './Icon';
import SessionDialog from './SessionDialog';
import NotificationPanel from './NotificationPanel';
import type {NotificationItem} from './notificationCatalog';
import type {NoticeState} from './notificationState';
import {parseNoticeState,changeNotices} from './notificationState';
import history from '../../../CHANGELOG.md?raw';
import './notifications.css';
type Release={id:number;name:string;body:string;date:string};
const localId='local:desktop-review-2026-11';
function readState(){try{const saved=parseNoticeState(localStorage.getItem('hb-notifications-v1'));return {read:saved.read.filter(id=>!id.startsWith('social:')),dismissed:saved.dismissed.filter(id=>!id.startsWith('social:'))};}catch{return parseNoticeState(null);}}
export default function ReleaseNotice({socialNotices=[],onSocial,demoSession=0}:{socialNotices?:SocialNotice[];onSocial?:(route:SocialRoute,userId?:string)=>void;demoSession?:number}){
 const [open,setOpen]=useState(false),[details,setDetails]=useState(false),[state,setState]=useState(readState);
 const [news,setNews]=useState<Release[]>([]),[update,setUpdate]=useState<Update|null>(null),[notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false),[progress,setProgress]=useState<number|null>(null),[enabled,setEnabled]=useState(()=>localStorage.getItem('hb-update-notices')!=='false');
 const [demoState,setDemoState]=useState<NoticeState>({read:[],dismissed:[]});
 const [toast,setToast]=useState('');const undo=useRef<{real:NoticeState;demo:NoticeState}|null>(null),toastTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>()=>clearTimeout(toastTimer.current),[]);
 function save(next:NoticeState){try{localStorage.setItem('hb-notifications-v1',JSON.stringify(next));setState(next);return true;}catch{setNotice('No se pudieron guardar las notificaciones.');return false;}}
 useEffect(()=>{setDemoState({read:[],dismissed:[]});undo.current=null;setToast('');clearTimeout(toastTimer.current);},[demoSession]);
 function restore(){if(undo.current&&save(undo.current.real)){setDemoState(undo.current.demo);undo.current=null;setToast('');clearTimeout(toastTimer.current);}}
 const anchor=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const change=()=>setEnabled(localStorage.getItem('hb-update-notices')!=='false');window.addEventListener('hb-notification-preferences',change);return()=>window.removeEventListener('hb-notification-preferences',change);},[]);
 useEffect(()=>{
  if(!isTauri())return;let live=true,resource:Update|null=null;
  const timer=setTimeout(()=>{
   void invoke<Release[]>('release_news').then(data=>{if(live)setNews(data);}).catch(()=>{});
   void import('@tauri-apps/plugin-updater').then(api=>api.check()).then(value=>{resource=value;if(live){setUpdate(value);}else void value?.close();}).catch(()=>{});
  },8000);
  return()=>{live=false;clearTimeout(timer);void resource?.close();};
 },[]);
 useEffect(()=>{if(!open)return;anchor.current?.querySelector<HTMLElement>('.notification-menu button')?.focus();const outside=(e:PointerEvent)=>{if(!anchor.current?.contains(e.target as Node))setOpen(false);};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();setOpen(false);trigger.current?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
 const noticeRead=[...state.read,...demoState.read,...socialNotices.filter(n=>n.read).map(n=>'social:'+n.id)];
 const items:NotificationItem[]=[{id:'discord',name:'Comunidad de Discord',body:'Comunidad, soporte y novedades de la app.',type:'discord'}, {id:localId,name:'Mejoras de la app',body:'Revisa las novedades y correcciones de HiKibi Box.',type:'update'}, {id:'beta:welcome-v1',name:'HiKibi Box está en beta',body:'Un mensaje del creador: HiKibi Box nace para disfrutar de la música gratuitamente. Soy un solo desarrollador y sigo mejorando la app; gracias por tu paciencia. Únete a Discord para informar errores, proponer mejoras y compartir tus ideas. Tu ayuda hace crecer este proyecto.',type:'announcement',action:'discord'},...(update&&enabled?[{id:'update:'+update.version,name:'HiKibi Box '+update.version+' disponible',body:'Nueva actualizaci\u00f3n disponible para este equipo.',type:'release' as const}]:[]),...socialNotices.map(n=>({id:'social:'+n.id,name:n.title,body:n.body,type:n.kind,actionLabel:'Abrir ejemplo',open:()=>{setOpen(false);onSocial?.(n.route,n.userId);}}))].filter(n=>!(n.id.startsWith('social:')?demoState:state).dismissed.includes(n.id)) as NotificationItem[];
 useEffect(()=>{if(update&&enabled&&!state.read.includes('update:'+update.version)&&!state.dismissed.includes('update:'+update.version))globalNotices.show({id:'update-available',kind:'update',title:'Nueva actualizaci\u00f3n disponible',body:'HiKibi Box '+update.version,actions:[{label:'Ver detalles',run:()=>setDetails(true)}]});else globalNotices.remove('update-available');},[update,enabled]);
 const unread=items.filter(n=>!noticeRead.includes(n.id)).length;
 function change(ids:string[],action:'read'|'dismissed'){
  const realIds=ids.filter(id=>!id.startsWith('social:'));
  const demoIds=ids.filter(id=>id.startsWith('social:'));
  if(realIds.length&&!save(changeNotices(state,realIds,action)))return;
  setDemoState(changeNotices(demoState,demoIds,action));
  undo.current={real:state,demo:demoState};setToast(action==='read'?'Marcadas como le\u00eddas':'Notificaciones eliminadas');clearTimeout(toastTimer.current);
  toastTimer.current=setTimeout(()=>{undo.current=null;setToast('');},5000);
 }
 function showHistory(id?:string){if(id)change([id],'read');setOpen(false);setDetails(true);}
 async function install(){if(!update||busy)return;setBusy(true);setProgress(null);setNotice('Descargando actualización…');let bytes=0,total=0;try{await update.downloadAndInstall(event=>{if(event.event==='Started')total=event.data.contentLength||0;if(event.event==='Progress'){bytes+=event.data.chunkLength;setProgress(total?Math.min(100,Math.round(bytes/total*100)):null);}});setNotice('Actualización instalada. Vuelve a abrir HiKibi Box.');change(['update:'+update.version],'read');}catch{setNotice('No se pudo instalar la actualización. La versión actual se conserva.');}finally{setBusy(false);}}
 return <div className="notification-anchor" ref={anchor}>
  <button ref={trigger} className="notification-trigger" aria-label="Notificaciones" aria-expanded={open} aria-controls="notification-menu" onClick={()=>setOpen(!open)}><Icon name="bell" size={20}/>{unread>0&&<span className="notification-count" aria-label={`${unread} pendientes`}>{unread>99?'99+':unread}</span>}</button>
  {open&&<NotificationPanel items={items} read={noticeRead} onRead={ids=>change(ids,'read')} onDismiss={ids=>change(ids,'dismissed')} onClose={()=>{setOpen(false);trigger.current?.focus();}} onHistory={showHistory} onError={setNotice} notice={notice}/>}
  {toast&&<NoticeSource notice={{id:'notice-undo',kind:'notice',title:toast,duration:4500,actions:[{label:'Deshacer',run:restore}],onDismiss:()=>setToast('')}}/>}
  {notice&&!details&&!open&&<NoticeSource notice={{id:'update-status',kind:'update',title:notice,duration:busy?null:8000,progress:busy?{value:progress??0,total:progress===null?0:100,label:'Descarga de actualización'}:undefined,onDismiss:()=>setNotice('')}}/>}
  {details&&<SessionDialog title="Historial de mejoras" onClose={()=>setDetails(false)}>{update&&<section className="notification-update"><h3>HiKibi Box {update.version} disponible</h3><button disabled={busy} onClick={()=>void install()}>{busy?'Instalando…':'Descargar e instalar'}</button>{busy&&<progress aria-label="Descarga de actualización" max={100} value={progress??undefined}/>}</section>}{notice&&<p role="status">{notice}</p>}<div className="notification-history">{history}</div>{news.filter(n=>!/aviso de prueba|alerta falsa/i.test(n.name+' '+n.body)).map(n=><article className="notification-history" key={n.id}><h3>{n.name}</h3><small>{n.date?.slice(0,10)}</small><p>{n.body}</p></article>)}</SessionDialog>}
 </div>;
}
