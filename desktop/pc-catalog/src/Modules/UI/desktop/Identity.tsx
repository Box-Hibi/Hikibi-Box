import {useState} from 'react'
import type {Player} from './Desktop'
import {I} from './shell'
const key='hb-desktop-identity'
function read(){try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}}
export default function Identity({p,social}:{p:Player,social:boolean}){
 const [d,set]=useState<Record<string,string>>(()=>({...read(),name:p.profile.name,photo:p.profile.photo}))
 const change=(k:string,v:string)=>set(o=>({...o,[k]:v}))
 const [contact,setContact]=useState('')
 const [url,setUrl]=useState('')
 const [contacts,save]=useState<{name:string;url:string}[]>(()=>{try{return JSON.parse(localStorage.getItem('hb-contact-links')||'[]')}catch{return []}})
 function persist(xs:typeof contacts){localStorage.setItem('hb-contact-links',JSON.stringify(xs));save(xs)}
 const valid=(s:string)=>/^https:\/\/(discord\.gg|discord\.com|www\.tiktok\.com|t\.me)\//i.test(s)
 async function share(){
  const t=p.track
  if(!t)return
  const text=t.title+' · '+t.artist+(t.catalogId?.startsWith('yt:')?' https://youtu.be/'+t.catalogId.slice(3):'')
  try{await navigator.clipboard.writeText(text);p.setMessage('Canción copiada para compartir')}catch{p.setMessage('No se pudo copiar')}
 }
 if(social)return <><h1>Social</h1><p className="sub tabs">Amigos, mensajes y música compartida</p>
 <div className="set">{contacts.map((x,i)=><div key={i}><a href={x.url} target="_blank" rel="noreferrer">{x.name}</a><button onClick={()=>persist(contacts.filter(c=>c!==x))}>Quitar</button></div>)}
 <div><span>{p.track?.title||'Elige una canción'}<small>{p.track?.artist}</small></span><button className="pill" disabled={!p.track} onClick={share}>Copiar para compartir</button></div></div>
 <h2>Añadir contacto</h2><form className="opts" onSubmit={e=>{e.preventDefault();if(!valid(url)){p.setMessage('Usa un enlace de Discord, Telegram o TikTok');return}persist([...contacts,{name:contact,url}]);setContact('');setUrl('')}}>
 <input className="txi" required placeholder="Nombre" value={contact} onChange={e=>setContact(e.target.value)}/><input className="txi" required type="url" placeholder="Enlace de contacto" value={url} onChange={e=>setUrl(e.target.value)}/><button className="pill">Añadir</button></form>
 <h2>Conexiones</h2><div className="opts"><a className="pill" href="https://discord.com/app" target="_blank" rel="noreferrer">Discord</a><a className="pill" href="https://www.tiktok.com/messages" target="_blank" rel="noreferrer">TikTok</a></div></>
 function field(k:string,ph:string){return <input className="txi" placeholder={ph} maxLength={k==='name'?32:200} required={k==='name'} value={d[k]||''} onChange={e=>change(k,e.target.value)}/>}
 function options(k:string,xs:string[][]){return <span className="opts">{xs.map(([v,t])=><button type="button" key={v} className={'pill '+((d[k]||'')===v?'active':'')} onClick={()=>change(k,v)}>{t}</button>)}</span>}
 function upload(k:string,t:string){return <label className="pill">{t}<input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return
 try{const img=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,(k==='photo'?480:1450)/img.width,1200/img.height)
 c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);img.close();change(k,c.toDataURL('image/jpeg',.9))}catch{p.setMessage('Imagen no disponible')}
 }}/></label>}
 const image=(u:string)=>u?.startsWith('data:image/')?'url('+JSON.stringify(u)+') center/cover':undefined
 return <form onSubmit={e=>{e.preventDefault();if(!d.name.trim())return
 if(d.dc&&!valid(d.dc)){p.setMessage('Comprueba el enlace');return}
 try{const {name,photo,...more}=d;localStorage.setItem(key,JSON.stringify(more));p.saveProfile({name,photo});p.setMessage('Perfil guardado')}catch{p.setMessage('No se pudo guardar el perfil')}}}>
 <div className={'ban '+(d.fb||'')} style={{background:image(d.bn)}}/><div className="pf" style={{paddingLeft:36}}><div className={'avw '+(d.fa==='ring'?'fr-ring':'')}>{d.fa==='ears'&&<svg className="ears" viewBox="0 0 112 50"><path fill="#ddd" d="M5 48L8 0 42 18H70L104 0 107 48Z"/></svg>}<div className="cv" style={{background:image(d.photo)}}/></div><div><h1 style={{fontSize:30}}><span className={'nm '+(d.ns||'')}>{d.name||'Perfil'}</span>{d.bd&&<span className="bdg" dangerouslySetInnerHTML={{__html:I('flask')}}/>}</h1><span className="sub">{d.desc}</span><br/><span className="stt">{d.game&&'Jugando a '+d.game+' · '}{p.playing&&'Escuchando '+p.track?.title}</span></div>{valid(d.dc)&&<a href={d.dc} target="_blank" rel="noreferrer">Discord</a>}</div>
 <h2>Personalizar</h2><div className="set">
 <div>Nombre y descripción<span className="opts">{field('name','Nombre')}{field('desc','Descripción')}</span></div>
 <div>Enlace de Discord{field('dc','https://discord.gg/…')}</div>
 <div>Estado{field('game','Juego actual')}</div>
 <div>Foto y banner<span className="opts">{upload('photo','Foto')}{upload('bn','Banner')}</span></div>
 <div>Marco de foto{options('fa',[['','Ninguno'],['ring','Aro'],['ears','Orejas de gato']])}</div>
 <div>Marco de banner{options('fb',[['','Ninguno'],['fr-glow','Resplandor'],['fr-dbl','Doble borde']])}</div>
 <div>Estilo del nombre{options('ns',[['','Normal'],['gold','Oro'],['neon','Neón'],['aura','Aurora']])}</div>
 <div>Insignia de beta tester{options('bd',[['1','Visible'],['','Oculta']])}</div></div>
 <button className="btn tabs">Guardar perfil</button></form>
}