import {useEffect,useState} from 'react'
import {invoke,isTauri} from '@tauri-apps/api/core'

export const invite='https://discord.gg/4eFGkYukW4'
export function openServer(){
 if(!isTauri()){window.open(invite,'_blank','noopener,noreferrer');return}
 void invoke('discord_server').catch(()=>window.alert('Abre '+invite+' en el navegador.'))
}
export function Community({compact=false}:{compact?:boolean}){
 const [label,set]=useState('Copiar invitación')
 return <section className={'club18 '+(compact?'short':'')}>
  <svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor" aria-hidden="true"><path d="M20.3 4.5a19 19 0 0 0-4.8-1.6l-.6 1.3a17 17 0 0 0-5.8 0l-.6-1.3a19 19 0 0 0-4.8 1.6A20 20 0 0 0 .4 18.1a19 19 0 0 0 5.9 3l1.2-2a12 12 0 0 1-1.9-.9l.5-.4a14 14 0 0 0 11.8 0l.5.4-1.9.9 1.2 2a19 19 0 0 0 5.9-3 20 20 0 0 0-3.3-13.6ZM8.2 15.5c-2.9 0-2.9-5.1 0-5.1s2.9 5.1 0 5.1Zm7.6 0c-2.9 0-2.9-5.1 0-5.1s2.9 5.1 0 5.1Z"/></svg>
  <div><strong>HiKibi en Discord</strong><p>Comparte playlists, descubre diseños y conversa con la comunidad.</p>
  <button onClick={openServer}>Entrar al servidor ↗</button><button onClick={()=>void navigator.clipboard.writeText(invite).then(()=>set('Invitación copiada')).catch(()=>set(invite))}>{label}</button></div>
 </section>
}
export function DiscordLink({change}:{change:(id:string)=>void}){
 const [id,app]=useState(''),[name,user]=useState(()=>localStorage.getItem('discord-name18')||''),[pending,busy]=useState(false),[error,say]=useState('')
 useEffect(()=>{if(isTauri())void invoke<string>('discord_app').then(app).catch(()=>{})},[])
 async function login(){
  busy(true);say('')
  try{
    const u=await invoke<{name:string}>('discord_connect')
    user(u.name);localStorage.setItem('discord-name18',u.name);change(id)
  }catch(e){say(String(e))}finally{busy(false)}
 }
 return <><Community/>{id&&<section className="h17-box"><h2>Cuenta de Discord</h2>
 {name?<><p>Perfil vinculado · {name}</p><button onClick={()=>{change('');user('');localStorage.removeItem('discord-name18')}}>Desvincular de este equipo</button></>:<><p>Autoriza tu nombre de perfil en tu navegador. HiKibi no guarda tu contraseña ni el token de sesión.</p><button disabled={pending} onClick={login}>{pending?'Esperando a Discord…':'Vincular cuenta'}</button></>}
 <p role="status">{error}</p></section>}</>
}

const paths=[
 'M3 4h18v16H3zM3 9h18M9 9v11',
 'M3 12h3l3-9 5 18 3-9h4',
 'M3 5h18v14H3zM7 12h4m2 0h4M7 15h10',
 'M4 4h5v16H4zM13 5l4-1 4 15-4 1z',
 'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
 'M4 4v7m0 4v5M12 4v2m0 4v10M20 4v11m0 4v1M2 12h4m4-4h4m4 9h4',
 'M4 4h7v7H4zM14 4h6v7h-6zM4 14h7v6H4zM14 14h6v6h-6z'
]
export function NavGlyph({i}:{i:number}){return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[i]}/></svg>}

export function Preview({radio,active,round,size,gap,disc,bar,quick,artists}:{radio:boolean;active:boolean;round:number;size:number;gap:number;disc:boolean;bar:number;quick:boolean;artists:boolean}){
 const corner=disc?'50%':round*.22
 return <span aria-hidden="true" className={'preview18 '+(radio?'cab18':'classic18')} data-active={active}>
  <i className="rail18"><b/><b/><b/><b/></i>
  <span className="screen18">
    <i/><strong><i/><small/><small/><em/></strong>
    <span style={{gap:gap*.22}}>{Array.from({length:quick?4:3},(_,i)=><b key={i} style={{width:size*.17+'%',borderRadius:corner}}>{artists&&<i/>}</b>)}</span>
  </span>
  <span className="mini18" style={radio?{}:{height:bar*.23+'%'}}><b style={{borderRadius:corner}}/><i/><span>◂　●　▸</span></span>
 </span>
}
export function Curve({bands,enabled}:{bands:number[],enabled:boolean}){
 const points=bands.map((a,i)=>[16+i*52,63-(enabled?a:0)*4])
 const path=points.map(([x,y],i)=>i?'C '+(x-26)+' '+points[i-1][1]+' '+(x-26)+' '+y+' '+x+' '+y:'M '+x+' '+y).join(' ')
 return <svg className="curve18" viewBox="0 0 500 126" role="img" aria-label={enabled?'Ganancia por banda en decibelios':'Ecualizador apagado'}>
 <defs><linearGradient id="eq18" x2="0" y2="1"><stop stopColor="#9cf6cf" stopOpacity=".5"/><stop offset="1" stopColor="#9cf6cf" stopOpacity="0"/></linearGradient></defs>
 {[15,39,63,87,111].map(y=><path key={y} stroke="#ffffff20" d={'M16 '+y+'h468'}/>)}
 <path fill="url(#eq18)" d={path+' L484 125 H16 Z'}/><path d={path} fill="none" stroke="#8df7d1" strokeWidth="2.5"/>
 {points.map(([x,y])=><circle key={x} cx={x} cy={y} r="4" fill="#171c21" stroke="#8df7d1" strokeWidth="2"/>)}
 </svg>
}
