import {memo,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {Music2,TriangleAlert,ListMusic,ListPlus,Download,Info,UserRoundPlus,UserRoundCheck,MessageSquareText,Gift,CheckCircle2,X} from 'lucide-react';
import ServiceIcon from './ServiceIcon';
import {globalNotices,type GlobalNotice,type NoticeKind} from './globalNoticeStore';
import {useAuth} from '../../auth/AuthProvider';
import './globalNotifications.css';

function NoticeIcon({kind}:{kind:NoticeKind}) {
  if(kind==='discord'||kind==='google')return <ServiceIcon service={kind} size={24}/>;
  if(kind==='update')return <ServiceIcon service="hikibi" size={24}/>;
  const Icon={music:Music2,error:TriangleAlert,playlist:ListMusic,queue:ListPlus,download:Download,notice:Info,
    'friend-request':UserRoundPlus,'friend-accepted':UserRoundCheck,message:MessageSquareText,cosmetic:Gift,purchase:CheckCircle2}[kind];
  return <Icon size={24} aria-hidden="true"/>;
}

/** Bridge for existing state-based notices; does not own the underlying operation. */
export function NoticeSource({notice}:{notice:GlobalNotice}) {
  const latest=useRef(notice);latest.current=notice;
  const signature=JSON.stringify(notice);
  useEffect(()=>{const value=latest.current;globalNotices.show({...value,onDismiss:()=>latest.current.onDismiss?.(),actions:value.actions?.map((action,index)=>({label:action.label,run:()=>latest.current.actions?.[index]?.run()}))});},[signature]);
  useEffect(()=>()=>globalNotices.remove(notice.id),[notice.id]);
  return null;
}

function Card({item}:{item:GlobalNotice}) {
  const [paused,setPaused]=useState(false),[closing,setClosing]=useState(false),[failed,setFailed]=useState(false);
  const latest=useRef(item);latest.current=item;
  const duration=item.duration===undefined?5500:item.duration;
  const remaining=useRef(duration);
  useEffect(()=>{setFailed(false);},[item.image]);
  useEffect(()=>{remaining.current=duration;setClosing(false);},[item.title,duration]);
  useEffect(()=>{
    if(paused||closing||remaining.current===null)return;
    const started=Date.now(),timer=setTimeout(()=>setClosing(true),remaining.current);
    return()=>{clearTimeout(timer);if(remaining.current!==null)remaining.current=Math.max(0,remaining.current-(Date.now()-started));};
  },[paused,closing,item.title,duration]);
  useEffect(()=>{if(!closing)return;const timer=setTimeout(()=>{globalNotices.remove(item.id);latest.current.onDismiss?.();},250);return()=>clearTimeout(timer);},[closing,item.id]);
  const progress=item.progress,percent=progress&&progress.total>0?Math.max(0,Math.min(100,progress.value/progress.total*100)):undefined;
  return <article className={'hb-global-notice'+(closing?' is-leaving':'')} data-notice-id={item.id} data-kind={item.kind} data-tone={item.tone||'info'}
    role={item.tone==='error'?'alert':'status'} onPointerEnter={()=>setPaused(true)} onPointerLeave={()=>setPaused(false)}
    onFocusCapture={()=>setPaused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setPaused(false);}}>
    <span className="hb-notice-icon">{item.image&&!failed?<img src={item.image} alt="" onError={()=>setFailed(true)}/>:<NoticeIcon kind={item.kind}/>}</span>
    <div className="hb-notice-copy"><strong>{item.title}</strong>{item.body&&<p>{item.body}</p>}
      {progress&&<><progress aria-label={progress.label} max={100} value={percent}/><small>{progress.label}{percent===undefined?'':` · ${Math.round(percent)}%`}</small></>}
      {!!item.actions?.length&&<div className="hb-notice-actions">{item.actions.map(action=><button key={action.label} onClick={action.run}>{action.label}</button>)}</div>}
    </div><button className="hb-notice-close" aria-label="Cerrar aviso" onClick={()=>setClosing(true)}><X size={16}/></button>
  </article>;
}

export default memo(function GlobalNotifications() {
  const items=useSyncExternalStore(globalNotices.subscribe,globalNotices.getSnapshot);
  const auth=useAuth(),previous=useRef({ready:false,id:''});
  useEffect(()=>{
    const id=auth.session?.user.id||'';
    if(auth.ready&&previous.current.ready&&!previous.current.id&&id)globalNotices.show({id:'auth-success',kind:'google',title:'Sesión iniciada',body:'Tu cuenta está conectada.',tone:'success'});
    previous.current={ready:auth.ready,id};
  },[auth.ready,auth.session?.user.id]);
  useEffect(()=>{if(auth.error)globalNotices.show({id:'auth-error',kind:'error',title:'No se pudo completar el acceso',body:auth.error,tone:'error',duration:10000});else globalNotices.remove('auth-error');},[auth.error]);
  return <section className="hb-global-notifications" aria-label="Avisos de la aplicación">{items.slice(0,4).map(item=><Card key={item.id} item={item}/>)}</section>;
});
