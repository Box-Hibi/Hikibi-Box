import AuthAccount from '../../../auth/AuthAccount';
import Social from './Social';
import {useState,useEffect} from 'react'
import {invoke,isTauri} from '@tauri-apps/api/core';
import type {Player} from './Desktop'
import {I} from './shell'
const key='hb-desktop-identity'
function read(){try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}}
export default function Identity({p,social}:{p:Player,social:boolean}){
 const [d,set]=useState<Record<string,string>>(()=>({...read(),name:p.profile.name,photo:p.profile.photo}))
 const [editing,setEditing]=useState(false)
 const [game,setGame]=useState('');useEffect(()=>{let live=true;const poll=()=>{if(isTauri())void invoke<string>('current_game').then(v=>{if(live)setGame(v)}).catch(()=>{})};poll();const timer=setInterval(poll,15000);return()=>{live=false;clearInterval(timer)}},[]);
 const change=(k:string,v:string)=>set(o=>({...o,[k]:v}))
 const [contact,setContact]=useState('')
 const [url,setUrl]=useState('')
 const [contacts,save]=useState<{name:string;url:string}[]>(()=>{try{return JSON.parse(localStorage.getItem('hb-contact-links')||'[]')}catch{return []}})
 function persist(xs:typeof contacts){localStorage.setItem('hb-contact-links',JSON.stringify(xs));save(xs)}
 const valid=(s:string)=>/^https:\/\/(discord\.gg|discord\.com)\//i.test(s)
 async function share(){
  const t=p.track
  if(!t)return
  const text=t.title+' · '+t.artist+(t.catalogId?.startsWith('yt:')?' https://youtu.be/'+t.catalogId.slice(3):'')
  try{await navigator.clipboard.writeText(text);p.setMessage('Canción copiada para compartir')}catch{p.setMessage('No se pudo copiar')}
 }
 if(social)return <Social/>;
 function field(k:string,ph:string){return <input className="txi" placeholder={ph} maxLength={k==='name'?32:200} required={k==='name'} value={d[k]||''} onChange={e=>change(k,e.target.value)}/>}
 function options(k:string,xs:string[][]){return <span className="tiles">{xs.map(([v,t])=><button type="button" key={v} className={'tile '+((d[k]||'')===v?'on':'')} onClick={()=>change(k,v)}>{k==='fa'?<span className={'pc12-frame-preview '+v} style={{background:image(d.photo)}}/>:k==='fb'?<span className={'pc12-banner-preview '+v} style={{background:image(d.bn)}}/>:k==='ns'?<strong className={'pc12-name-preview '+v}>{d.name||'Perfil'}</strong>:k==='bd'?<span className="pc12-badge-preview">{v?'⚗':'—'}</span>:null}{t}</button>)}</span>}
 function upload(k:string,t:string){return <label className="pc12-pencil" title={t}><span aria-hidden="true">✎</span><input aria-label={t} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return
 try{const img=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,(k==='photo'?480:1450)/img.width,1200/img.height)
 c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);img.close();change(k,c.toDataURL('image/jpeg',.9))}catch{p.setMessage('Imagen no disponible')}
 }}/></label>}
 const image=(u:string)=>u?.startsWith('data:image/')?'url('+JSON.stringify(u)+') center/cover':undefined
 return <form className="pc13-identity" onSubmit={e=>{e.preventDefault();if(!d.name.trim())return
 if(d.dc&&!valid(d.dc)){p.setMessage('Comprueba el enlace');return}
 try{const {name,photo,...more}=d;localStorage.setItem(key,JSON.stringify(more));p.saveProfile({name,photo});p.setMessage('Perfil guardado');setEditing(false)}catch{p.setMessage('No se pudo guardar el perfil')}}}>
 <div className={'pc13-profile-banner '+(d.fb||'')} style={{background:image(d.bn)}}>{editing&&<div className="pc11-photo-overlay">{upload('bn','Cambiar banner')}</div>}</div><div className="pc13-profile-row"><div className={'pc13-profile-avatar '+(d.fa==='ring'?'fr-ring':'')}>{d.fa==='ears'&&<svg className="ears" viewBox="0 0 112 50"><path fill="#ddd" d="M5 48L8 0 42 18H70L104 0 107 48Z"/></svg>}<div className="pc13-profile-photo" style={{background:image(d.photo)}}/>{editing&&<div className="pc11-photo-overlay">{upload('photo','Cambiar foto')}</div>}</div><div><h1 style={{fontSize:30}}><span className={'pc13-profile-name '+(d.ns||'')}>{d.name||'Perfil'}</span>{d.bd&&<span className="bdg" dangerouslySetInnerHTML={{__html:I('flask')}}/>}</h1><span className="sub">{d.desc}</span><br/><span className="stt">{game&&'Jugando a '+game+' · '}{p.playing&&'Escuchando '+p.track?.title}</span></div>{valid(d.dc)&&<a href={d.dc} target="_blank" rel="noreferrer">Discord</a>}</div>
 {!editing&&<button className="pill pc11-edit-profile" type="button" onClick={()=>setEditing(true)}>Editar perfil</button>}{editing&&<><div className="sec">Personalizar</div><div className="set">
 <div>Nombre y descripción<span className="opts">{field('name','Nombre')}{field('desc','Descripción')}</span></div>

 <div>Actividad<span>{game?"Jugando a "+game:"Sin juego detectado"}{p.playing&&p.track?" · Escuchando "+p.track.title:""}</span></div>
 
 <div>Marco de foto{options('fa',[['','Ninguno'],['ring','Aro'],['ears','Orejas de gato']])}</div>
 <div>Marco de banner{options('fb',[['','Ninguno'],['fr-glow','Resplandor'],['fr-dbl','Doble borde']])}</div>
 <div>Estilo del nombre{options('ns',[['','Normal'],['gold','Oro'],['neon','Neón'],['aura','Aurora']])}</div>
 <div>Insignia de beta tester{options('bd',[['1','Visible'],['','Oculta']])}</div></div>
 <h2>Conexiones</h2><div className="set"><div>Discord{field('dc','https://discord.gg/…')}</div></div><div className="pc11-edit-actions"><button type="button" className="pill" onClick={()=>{set({...read(),name:p.profile.name,photo:p.profile.photo});setEditing(false)}}>Cancelar</button><button className="btn">Guardar perfil</button></div></>}<div className="sec">Cuenta</div><AuthAccount/></form>
}