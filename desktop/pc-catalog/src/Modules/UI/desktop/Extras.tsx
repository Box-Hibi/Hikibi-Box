import {lazy} from 'react'
import type {Player} from './Desktop'
import SessionDialog from '../SessionDialog'
import {clearMusicCache} from '../catalog'
const SettingsDialog=lazy(()=>import('../SettingsDialog'))
const ThemeGallery=lazy(()=>import('../ThemeGallery'))

const Editor=lazy(()=>import('../PlaylistCoverEditor'))
const ReleaseNotice=lazy(()=>import('../ReleaseNotice'))
export default function Extras({p,crop,onCrop,onProfile,enableFont,enableLyrics}:{onProfile:()=>void,enableFont:()=>void,enableLyrics:()=>void,p:Player,crop?:File,onCrop:(url?:string)=>void}){
 const {profileOpen,setProfileOpen,importOpen,setImportOpen,sleepTrack,setSleepTrack,shortcuts,setShortcuts,sleepOpen,setSleepOpen,sleepAt,setSleepAt,setQueue,currentId,volume,setVolume,font,setFont,lyricsFont,setLyricsFont,playlists,expanded,settings,setSettings,themes,preferences,setPreferences,themesOpen,setThemesOpen,light,setLight,themeLight,motion,setMotion,message,setMessage,updatePlaylists,asTrack}=p
 return <>
 <ReleaseNotice/>
    {sleepOpen&&<SessionDialog title="Temporizador" onClose={()=>setSleepOpen(false)}><p>Detiene la música al terminar. No apaga Windows.</p><div className="session-options">{currentId&&<button onClick={()=>{setSleepAt(null);setSleepTrack(sleepTrack?'':currentId);setSleepOpen(false)}}>{sleepTrack?'Cancelar pausa al finalizar':'Al terminar esta canci\u00f3n'}</button>}{[15,30,45,60,90].map(n=><button key={n} onClick={()=>{setSleepTrack('');setSleepAt(Date.now()+n*60000);setSleepOpen(false);}}>Dentro de {n} minutos</button>)}{sleepAt&&<><p>Se detendrá a las {new Date(sleepAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}.</p><button onClick={()=>setSleepAt(null)}>Cancelar temporizador</button></>}</div></SessionDialog>}
    {shortcuts&&<SessionDialog title="Atajos de teclado" onClose={()=>setShortcuts(false)}><dl className="shortcut-list"><dt>Espacio</dt><dd>Reproducir / pausar</dd><dt>Ctrl + → / ←</dt><dd>Siguiente / anterior</dd><dt>Ctrl + K</dt><dd>Buscar música</dd><dt>Ctrl + Q</dt><dd>Abrir la cola</dd><dt>Esc</dt><dd>Cerrar ventana</dd><dt>?</dt><dd>Ver estos atajos</dd></dl></SessionDialog>}
    {settings && !themesOpen && !expanded && !profileOpen && <SettingsDialog onClose={()=>setSettings(false)} onThemes={()=>{setSettings(false);setThemesOpen(true);}} onProfile={()=>{setSettings(false);onProfile();}} light={themeLight} onLight={value=>{try{themes.apply(null);setLight(value);}catch(error){setMessage(error instanceof Error?error.message:'No se pudo guardar.');}}} motion={motion} onMotion={setMotion} font={font} onFont={v=>{enableFont();setFont(v)}} lyricsFont={lyricsFont} onLyricsFont={v=>{enableLyrics();setLyricsFont(v)}} preferences={preferences} onPreferences={setPreferences} volume={volume} onVolume={setVolume} onClearCache={clearMusicCache}/>}
    {themesOpen && <ThemeGallery themes={themes} onClose={() => {setThemesOpen(false);setSettings(false);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.theme-launch')?.focus());}}/>}
 {crop&&<Editor file={crop} onClose={()=>onCrop()} onSave={onCrop}/>}
 {p.profileOpen&&<SessionDialog title="Artistas favoritos" onClose={()=>p.setProfileOpen(false)}><form onSubmit={e=>{e.preventDefault();const txt=String(new FormData(e.currentTarget).get('artists'));p.setTaste(t=>({...t,artists:[...new Set(txt.split(',').map(a=>a.trim()).filter(Boolean))].slice(0,30)}));p.setProfileOpen(false)}}><input className="txi" name="artists" placeholder="Separados por comas" defaultValue={p.taste.artists.join(', ')}/><button className="btn">Guardar</button></form></SessionDialog>}
 </>
}