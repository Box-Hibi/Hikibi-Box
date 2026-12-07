import {useEffect,useRef,useState} from 'react';
import {useAuth} from '../../auth/AuthProvider';
import AuthAccount from '../../auth/AuthAccount';
import LanguagePicker from './LanguagePicker';
import type {LocalProfile} from './Profile';
import {validUsername} from './socialModel';

export const WELCOME_KEY='hb-welcome-completed-v1';
export function hasCompletedWelcome(name:string){
  if(name.trim())return true; // Preserve existing installations without migrating their identity.
  try{return localStorage.getItem(WELCOME_KEY)==='true';}catch{return false;}
}
export default function WelcomeDialog({profile,save,onContinue}:{profile:LocalProfile;save:(p:LocalProfile)=>void;onContinue:()=>void}){
  const ref=useRef<HTMLDialogElement>(null),auth=useAuth();
  const [name,setName]=useState(profile.name),[username,setUsername]=useState(profile.username||''),[error,setError]=useState('');
  useEffect(()=>{const dialog=ref.current!;dialog.showModal();return()=>dialog.close();},[]);
  function finish(){try{localStorage.setItem(WELCOME_KEY,'true');onContinue();}catch{setError('No se pudo recordar tu elección. Puedes entrar igualmente y volver a intentarlo después.');onContinue();}}
  function create(){if(!name.trim()){setError('Escribe un nombre visible para guardar tu perfil local.');return;}if(username&&!validUsername(username)){setError('El usuario admite 3–24 letras a-z, números o _. No necesita contener números.');return;}try{save({...profile,name,username});finish();}catch{setError('No se pudo guardar el perfil en este equipo.');}}
  return <dialog ref={ref} className="hb-welcome" aria-labelledby="welcome-title" onCancel={e=>{e.preventDefault();finish();}}>
    <img className="welcome-mark" src="/branding/logo-espiral-blanco-transparente.png" alt="HikibiBox"/>
    <p className="social-kicker">TU MÚSICA. TU ESPACIO.</p><h1 id="welcome-title">Bienvenido a HikibiBox</h1>
    <p>Escucha a tu manera. Tu cuenta es opcional y puedes conectarla cuando quieras.</p>
    <AuthAccount compact/>
    <div className="welcome-divider">o sigue a tu ritmo</div>
    <button className="social-primary welcome-continue" onClick={finish}>{auth.session?'Entrar a mi música':'Continuar sin cuenta'}</button>
    <details><summary>Crear un perfil local (opcional)</summary><div className="welcome-fields">
      <label>Nombre visible<input maxLength={32} value={name} onChange={e=>setName(e.target.value)} autoComplete="nickname"/></label>
      <label>Nombre de usuario (opcional)<input maxLength={24} value={username} onChange={e=>setUsername(e.target.value.toLowerCase())} autoCapitalize="none" spellCheck={false}/></label>
      <small>Un identificador como nombre_musical. Sin espacios ni acentos; no es un segundo nombre.</small>
      <button onClick={create}>Guardar perfil y entrar</button></div></details>
    <LanguagePicker/>{error&&<p role="alert">{error}</p>}<small>El perfil local se guarda solo en este equipo. La música no requiere registro.</small>
  </dialog>;
}
