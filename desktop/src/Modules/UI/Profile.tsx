import {useProfileLink} from '../../profile/useProfileLink';
import {validUsername,discordUrl,profileBackgrounds,profileDecorations,presenceOptions} from './socialModel';
import type {PresenceStatus} from './socialModel';
import {t} from './i18n';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import './profile.css';
import LanguagePicker from './LanguagePicker';
import { companionAssets } from './companionAssets';
import type { CompanionExpression } from './companionAssets';

export const PROFILE_KEY = 'hb-profile-v1';
export type LocalProfile = { name: string; photo: string; username?:string; description?:string; discord?:string; banner?:string; background?:string; decoration?:string; status?:PresenceStatus; shareMusic?:boolean };
// Replace public/branding/companion.png and rebuild; no code changes required.
export const COMPANION_IMAGE = companionAssets.idle;

function readProfile(): LocalProfile {
  try {
    const value = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null');
    return { username:typeof value?.username==='string'&&validUsername(value.username)?value.username:'', description:typeof value?.description==='string'?value.description.slice(0,120):'',discord:typeof value?.discord==='string'?(discordUrl(value.discord)||''):'',banner:validProfileImage(value?.banner)?value.banner:'',background:profileBackgrounds.some(b=>b.id===value?.background)?value.background:'sakura',decoration:profileDecorations.some(d=>d.id===value?.decoration)?value.decoration:'none',status:presenceOptions.some(s=>s[0]===value?.status)?value.status:'offline',shareMusic:value?.shareMusic===true, name: typeof value?.name === 'string' ? value.name.trim().slice(0, 32) : '',
      photo: validProfileImage(value?.photo) ? value.photo : '' };
  } catch { return { name: '', photo: '' }; }
}

function validProfileImage(value:unknown):value is string {
  if(typeof value!=='string')return false;
  if(/^data:image\/(png|jpeg|webp);base64,/.test(value))return true;
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}
}
function saveGuestProfile(profile:LocalProfile){localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));}
export function useLocalProfile() {return useProfileLink(readProfile,saveGuestProfile);}

export function Companion({ className = '', expression = 'idle' }: { className?: string; expression?: CompanionExpression }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [expression]);
  return <img className={`companion-art ${className}`} src={failed ? '/branding/logo-espiral-blanco-transparente.png' : companionAssets[expression]}
    onError={() => setFailed(true)} alt="" />;
}

export function ProfileWidget({ profile,onClick }: { profile: LocalProfile;onClick?:()=>void }) {
  return <button type="button" className="profile-widget" aria-label={t("Perfil local")} onClick={onClick}>
    <span className="profile-identity">
      {profile.photo ? <img className="profile-avatar" src={profile.photo} alt={t("Foto de perfil")} /> : <span className="profile-avatar profile-initial" aria-hidden="true">{profile.name.slice(0, 1).toUpperCase() || 'H'}</span>}
      <span className="profile-caption"><strong>{profile.name || 'Tu perfil'}</strong><small>{t("Tu espacio musical")}</small></span>
    </span>

  </button>;
}

export async function photoData(file: File, width=256, height=256): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw new Error('Elige una foto PNG, JPG o WebP de hasta 8 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { throw new Error('No se pudo leer esa imagen. Elige otra foto.'); }
    const canvas = document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No se pudo preparar la foto.');
    const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
    context.drawImage(image,(width-image.naturalWidth*scale)/2,(height-image.naturalHeight*scale)/2,image.naturalWidth*scale,image.naturalHeight*scale);
    // Bound new uploads, keeping previously saved banners readable.
    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      const data = canvas.toDataURL('image/webp', quality);
      if (data.length <= 700000) return data;
    }
    throw new Error('La imagen sigue siendo demasiado grande. Elige una imagen más sencilla.');
  } finally { URL.revokeObjectURL(url); }
}

export function ProfileDialog({ profile, save, onClose }: { profile: LocalProfile; save: (value: LocalProfile) => void; onClose: () => void }) {
  const mandatory = !profile.name;
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(profile.name);
  const [photo, setPhoto] = useState(profile.photo);
  const [username,setUsername]=useState(profile.username||'');const [description,setDescription]=useState(profile.description||'');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || reading) return;
    if(username&&!validUsername(username)){setError('Usa de 3 a 24 letras a-z, numeros o guion bajo.');return;}
    try { save({ ...profile, name, photo,username,description }); onClose(); }
    catch { setError('No se pudo guardar el perfil en esta computadora. Comprueba el espacio disponible e inténtalo de nuevo.'); }
  }
  function reset() {
    try { save({ ...profile,name: '', photo: profile.photo }); setName(''); setPhoto(profile.photo); setConfirmReset(false); setError(''); }
    catch { setError('No se pudo restablecer la bienvenida. Inténtalo de nuevo.'); }
  }
  return <dialog ref={dialog} className="profile-dialog" aria-labelledby="profile-title"
    onCancel={event => { event.preventDefault(); if (!mandatory && !reading) onClose(); }}>
    <Companion className="welcome-companion" expression="welcome" />
    <form onSubmit={submit}>
      <header><div><p className="eyebrow">{t("HIKIBI BOX · TU ESPACIO")}</p><h2 id="profile-title">{mandatory ? t("Bienvenido a HiKibi Box") : t("Tu perfil")}</h2></div></header>
      <p>{mandatory ? t("¿Cómo te llamamos? Elige un nombre para comenzar.") : t("Haz que este espacio se sienta tuyo.")}</p>
      <label className="profile-field">{t("Nombre")}<input autoFocus required maxLength={32} autoComplete="nickname" value={name} onChange={event => setName(event.target.value)} /></label>
      <label className="profile-field">Nombre de usuario (provisional)<input maxLength={24} value={username} onChange={e=>setUsername(e.target.value.toLowerCase())}/></label><small>Solo local: la disponibilidad y exclusividad se verificaran cuando exista el servidor.</small><label className="profile-field">Descripcion<input maxLength={120} value={description} onChange={e=>setDescription(e.target.value)}/></label><button type="button" disabled>Continuar con Google</button><small>Google OAuth no esta configurado. No has iniciado sesion.</small>
      <LanguagePicker/><div className="profile-photo-row">
        {photo ? <img className="profile-avatar" src={photo} alt={t("Vista previa del perfil")} /> : <span className="profile-avatar profile-initial" aria-hidden="true">{name.trim().slice(0, 1).toUpperCase() || 'H'}</span>}
        <label className="profile-file">{t("Foto de perfil (opcional)")}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={reading} onChange={async event => {
          const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
          setReading(true); setError('');
          try { setPhoto(await photoData(file)); } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo leer la foto.'); }
          finally { setReading(false); }
        }} /></label>
      </div>
      {photo && <button type="button" className="profile-text-button" disabled={reading} onClick={() => setPhoto('')}>{t("Quitar foto")}</button>}
      <p className="profile-privacy">{t("El nombre y la foto se guardan solo en esta computadora. No necesitas una cuenta.")}</p>
      {error && <p role="alert" className="profile-error">{t(error)}</p>}
      <footer>{!mandatory && <button type="button" disabled={reading} onClick={onClose}>{t("Cancelar")}</button>}<button className="profile-primary" disabled={!name.trim() || reading}>{reading ? t("Preparando foto…") : mandatory ? t("Comenzar") : t("Guardar cambios")}</button></footer>
      {!mandatory && <div className="profile-reset">{confirmReset ? <><p>{t("Volverás a elegir un nombre. Se conservarán tu foto, música, favoritos y apariencia.")}</p><button type="button" disabled={reading} onClick={reset}>{t("Confirmar restablecimiento")}</button><button type="button" onClick={() => setConfirmReset(false)}>{t("Mantener perfil")}</button></> : <button type="button" onClick={() => setConfirmReset(true)}>{t("Restablecer bienvenida")}</button>}</div>}
    </form>
  </dialog>;
}
