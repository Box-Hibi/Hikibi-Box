import {setRoom,useStudio} from './Studio17'
import {useState,useRef} from 'react'
import './interfaces.css'

type Skin={room?:string;size?:number;gap?:number;version:1;name:string;layout:'classic'|'studio';accent:string;spacing:'normal'|'compact';corners:number;shade:'ink'|'ocean'|'plum'}
const classic:Skin={version:1,name:'Original',layout:'classic',accent:'#ffffff',spacing:'normal',corners:22,shade:'ink'}
const aurora:Skin={version:1,name:'Aurora',layout:'studio',accent:'#83f0cc',spacing:'compact',corners:15,shade:'ocean'}
const defaults=[classic,aurora], key='hikibi-interfaces-v1'
export function validateSkin(value:unknown):Skin{
 const v=value as Skin
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!["room","size","gap"].includes(k)&&!Object.hasOwn(classic,k))||
 (v.size!==undefined&&(!Number.isInteger(v.size)||v.size<110||v.size>245))||
 (v.gap!==undefined&&(!Number.isInteger(v.gap)||v.gap<6||v.gap>32))||
 (v.room!==undefined&&!['base','wall','list','radio'].includes(v.room))||v.version!==1||typeof v.name!=='string'||!v.name.trim()||v.name.length>36||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(v.name)||
 typeof v.accent!=='string'||!/^#[0-9a-f]{6}$/i.test(v.accent)||!['classic','studio'].includes(v.layout)||
 !['normal','compact'].includes(v.spacing)||!['ink','ocean','plum'].includes(v.shade)||
 !Number.isInteger(v.corners)||v.corners<0||v.corners>32)throw Error('El archivo no corresponde al formato de interfaces de HiKibi Box.')
 const [r,g,b]=[1,3,5].map(i=>parseInt(v.accent.slice(i,i+2),16))
 if(.2126*r+.7152*g+.0722*b<145)throw Error('Elige un acento más claro para que el texto sea legible.')
 return {...v,name:v.name.trim()}
}
function read(){
 try{
  const data=JSON.parse(localStorage.getItem(key)||'null')
  const list:Skin[]=[...defaults,...data.items.slice(0,12).map(validateSkin)]
  return {list,index:Number.isInteger(data.index)&&list[data.index]?data.index:0}
 }catch{return {list:defaults,index:0}}
}
function apply(s:Skin){
 const root=document.documentElement
 root.dataset.layout=s.layout;root.dataset.spacing=s.spacing;root.dataset.shade=s.shade
 root.style.setProperty('--skin-accent',s.accent);root.style.setProperty('--skin-radius',s.corners+'px')
 root.dataset.skin=s===classic?'original':'custom'
}
const saved=read()
apply(saved.list[saved.index])
export default function Interfaces(){
 const studio=useStudio()
 const [catalog,showCatalog]=useState<Skin[]>([])
 const [q,filter]=useState('')
 const [pending,loading]=useState(false)
 async function gallery(){
   loading(true);report('')
   try{
    const r=await fetch('https://raw.githubusercontent.com/Box-Hibi/Hikibi-Box/pc17-studio/community/themes.json',{credentials:'omit',signal:AbortSignal.timeout(9000)})
    if(!r.ok||Number(r.headers.get('content-length'))>131072)throw Error()
    const text=await r.text()
    if(text.length>131072)throw Error()
    const data=JSON.parse(text)
    if(!Array.isArray(data))throw Error()
    const skins=data.slice(0,60).map(validateSkin)
    showCatalog(skins)
    localStorage.setItem('hb-gallery',JSON.stringify(skins))
   }catch{
    try{showCatalog(JSON.parse(localStorage.getItem('hb-gallery')||'[]').slice(0,60).map(validateSkin))}catch{}
    report('No se pudo actualizar la galería. Se muestran los diseños disponibles en el equipo.')
   }finally{loading(false)}
 }
 const [state,set]=useState(read),[message,report]=useState(''),[preview,show]=useState<Skin>()
 const [draft,edit]=useState<Skin>()
 const input=useRef<HTMLInputElement>(null)
 const {list,index}=state
 function save(items:Skin[],i:number){
  try{localStorage.setItem(key,JSON.stringify({items:items.slice(2),index:i}))}
  catch{report('No se pudo guardar el diseño. Libera espacio y vuelve a intentarlo.');return}
  setRoom(items[i].room||'base',items[i].corners,items[i].size??162,items[i].gap??16);apply(items[i]);set({list:items,index:i});show(undefined);edit(undefined);report('Interfaz activa · '+items[i].name)
 }
 async function load(file?:File){
  if(!file)return
  show(undefined)
  try{
   if(file.size>8192)throw Error('El archivo supera los 8 KB.')
   if(list.length>=14)throw Error('Elimina una interfaz importada para añadir otra.')
   const s=validateSkin(JSON.parse(await file.text()))
   if(list.some(v=>v.name.toLowerCase()===s.name.toLowerCase()))throw Error('Ya existe una interfaz con ese nombre.')
   show(s);report('')
  }catch(e){report(e instanceof SyntaxError?'No se pudo leer el JSON.':e instanceof Error?e.message:'Archivo inválido.')}
 }
 function share(){
  const blob=new Blob([JSON.stringify({...list[index],room:studio.layout,size:studio.size,gap:studio.gap,corners:Math.min(32,studio.round)},null,2)],{type:'application/json'})
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='HiKibi-interfaz.json'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 function sample(s:Skin){return <span className={'hb-sample '+s.layout+' '+s.shade} aria-hidden="true" style={{color:s.accent,borderRadius:s.corners/2}}><i/><i/><i/><i/><i/></span>}
 return <section className="hb-design" aria-label="Interfaces">
 <div className="h17-box">
 <h2>Galería de la comunidad</h2>
 <button disabled={pending} onClick={gallery}>{pending?'Buscando…':'Explorar en GitHub'}</button>
 {!!catalog.length&&<><input className="h17-input" aria-label="Buscar interfaces" placeholder="Buscar interfaces" value={q} onChange={e=>filter(e.target.value)}/>
 <div className="hb-options">{catalog.filter(s=>s.name.toLowerCase().includes(q.toLowerCase())).map(s=><button key={s.name} onClick={()=>{
   const i=list.findIndex(x=>x.name.toLowerCase()===s.name.toLowerCase())
   if(i>=0){save(list,i);return}
   if(list.length>=14){report('Quita un diseño para instalar otro.');return}
   save([...list,s],list.length)
 }}>{sample(s)}<strong>{s.name}</strong><small>Instalar y aplicar</small></button>)}</div></>}
 <button onClick={()=>void navigator.clipboard.writeText('https://github.com/Box-Hibi/Hikibi-Box/tree/pc17-studio/community').then(()=>report('Enlace de la galería copiado para Discord.')).catch(()=>report('No se pudo copiar el enlace.'))}>Copiar enlace de la comunidad</button>
 </div><div className="hb-options">{list.map((s,i)=><button key={s.name} type="button" aria-pressed={index===i} onClick={()=>save(list,i)}>
 {sample(s)}<strong>{s.name}</strong><small>{index===i?'En uso':s.layout==='studio'?'Panel lateral fijo':'Barra desplegable'}</small></button>)}</div>
 <div className="hb-actions">
 <input type="file" hidden ref={input} accept=".json,application/json" onChange={e=>{void load(e.target.files?.[0]);e.target.value=''}}/>
 <button onClick={()=>{show(undefined);edit({...list[index],room:studio.layout,size:studio.size,gap:studio.gap,corners:Math.min(32,studio.round),name:''});report('')}}>Crear diseño</button>
 <button onClick={()=>{edit(undefined);input.current?.click()}}>Importar diseño</button>
 <button onClick={share}>Exportar diseño</button>
 {index>1&&<button onClick={()=>save(list.filter((_,i)=>i!==index),0)}>Quitar diseño activo</button>}
 </div>
 {draft&&<div className="hb-editor">
 {sample(draft)}
 <label>Nombre<input maxLength={36} placeholder="Mi interfaz" value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/></label>
 <label>Distribución<select value={draft.layout} onChange={e=>edit({...draft,layout:e.target.value as Skin['layout']})}><option value="classic">Original</option><option value="studio">Aurora</option></select></label>
 <label>Modo de escritorio<select value={draft.room||'base'} onChange={e=>edit({...draft,room:e.target.value})}><option value="base">Clásica</option><option value="radio">Cabina</option><option value="wall">Mosaico</option><option value="list">Archivo</option></select></label>
 <label>Fondo<select value={draft.shade} onChange={e=>edit({...draft,shade:e.target.value as Skin['shade']})}><option value="ink">Grafito</option><option value="ocean">Océano</option><option value="plum">Ciruela</option></select></label>
 <label>Color de acento<input type="color" value={draft.accent} onChange={e=>edit({...draft,accent:e.target.value})}/></label>
 <label>Espaciado<select value={draft.spacing} onChange={e=>edit({...draft,spacing:e.target.value as Skin['spacing']})}><option value="normal">Normal</option><option value="compact">Compacto</option></select></label>
 <label>Esquinas · {draft.corners} px<input type="range" min="0" max="32" value={draft.corners} onChange={e=>edit({...draft,corners:Number(e.target.value)})}/></label>
 <div className="hb-actions"><button onClick={()=>{
 try{const item=validateSkin(draft);if(list.length>=14)throw Error('Ya tienes 12 diseños personalizados.');if(list.some(v=>v.name.toLowerCase()===item.name.toLowerCase()))throw Error('Elige un nombre diferente.');save([...list,item],list.length)}
 catch(e){report(!draft.name.trim()?'Escribe un nombre para el diseño.':e instanceof Error?e.message:'Datos incorrectos.')}
 }}>Guardar diseño</button><button onClick={()=>{edit(undefined);report('')}}>Cancelar</button></div></div>}
 {preview&&<div className="hb-preview">{sample(preview)}<b>{preview.name}</b><button onClick={()=>save([...list,preview],list.length)}>Guardar y aplicar</button><button onClick={()=>show(undefined)}>Cancelar</button></div>}
 <p role="status">{message||'Importa un diseño .json de la comunidad o exporta el tuyo para compartirlo en Discord.'}</p>
 </section>
}
