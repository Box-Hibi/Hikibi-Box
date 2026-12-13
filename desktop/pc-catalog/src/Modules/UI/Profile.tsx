import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import {readTaste} from './musicTaste';
import { companionAssets } from './companionAssets';
import type { CompanionExpression } from './companionAssets';

export const PROFILE_KEY = 'hb-profile-v1';
export type LocalProfile = { name: string; photo: string };
// Replace public/branding/companion.png and rebuild; no code changes required.
export const COMPANION_IMAGE = companionAssets.idle;

function readProfile(): LocalProfile {
  try {
    const value = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null');
    return { name: typeof value?.name === 'string' ? value.name.trim().slice(0, 32) : '',
      photo: typeof value?.photo === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(value.photo) ? value.photo : '' };
  } catch { return { name: '', photo: '' }; }
}

export function useLocalProfile() {
  const [profile, setProfile] = useState(readProfile);
  function save(next: LocalProfile) {
    const normalized = { ...next, name: next.name.trim().slice(0, 32) };
    // Update UI only after storage succeeds, so a failed write cannot dismiss welcome.
    localStorage.setItem(PROFILE_KEY, JSON.stringify(normalized));
    setProfile(normalized);
  }
  return { profile, save };
}

export function Companion({ className = '', expression = 'idle' }: { className?: string; expression?: CompanionExpression }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [expression]);
  return <img className={`companion-art ${className}`} src={failed ? '/branding/logo-espiral-blanco-transparente.png' : companionAssets[expression]}
    onError={() => setFailed(true)} alt="" />;
}

export function ProfileWidget({ profile }: { profile: LocalProfile }) {
  return <div className="profile-widget" aria-label="Perfil local">
    <span className="profile-identity">
      {profile.photo ? <img className="profile-avatar" src={profile.photo} alt="Foto de perfil" /> : <span className="profile-avatar profile-initial" aria-hidden="true">{profile.name.slice(0, 1).toUpperCase() || 'H'}</span>}
      <span className="profile-caption"><strong>{profile.name || 'Tu perfil'}</strong><small>Tu espacio musical</small></span>
    </span>

  </div>;
}

async function photoData(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw new Error('Elige una foto PNG, JPG o WebP de hasta 8 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { throw new Error('No se pudo leer esa imagen. Elige otra foto.'); }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No se pudo preparar la foto.');
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL('image/webp', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

export function ProfileDialog({ profile, save, onClose }: { profile: LocalProfile; save: (value: LocalProfile) => void; onClose: () => void }) {
  const mandatory = !profile.name;
  const dialog = useRef<HTMLDialogElement>(null);
  const [artists,setArtists]=useState(()=>readTaste().artists.join(', '));
  const [name, setName] = useState(profile.name);
  const [photo, setPhoto] = useState(profile.photo);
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
    try { localStorage.setItem('hb-taste-v1',JSON.stringify({...readTaste(),artists:[...new Set(artists.split(',').map(s=>s.trim()).filter(Boolean))].slice(0,30)})); window.dispatchEvent(new Event('hb-taste-changed'));save({ name, photo }); onClose(); }
    catch { setError('No se pudo guardar el perfil en esta computadora. Comprueba el espacio disponible e inténtalo de nuevo.'); }
  }
  function reset() {
    try { save({ name: '', photo: profile.photo }); setName(''); setPhoto(profile.photo); setConfirmReset(false); setError(''); }
    catch { setError('No se pudo restablecer la bienvenida. Inténtalo de nuevo.'); }
  }
  return <dialog ref={dialog} className="profile-dialog" aria-labelledby="profile-title"
    onCancel={event => { event.preventDefault(); if (!mandatory && !reading) onClose(); }}>
    <Companion className="welcome-companion" expression="welcome" />
    <form onSubmit={submit}>
      <header><div><p className="eyebrow">HIKIBI BOX · TU ESPACIO</p><h2 id="profile-title">{mandatory ? 'Bienvenido a HiKibi Box' : 'Tu perfil'}</h2></div></header>
      <p>{mandatory ? '¿Cómo te llamamos? Elige un nombre para comenzar.' : 'Haz que este espacio se sienta tuyo.'}</p>
      <label className="profile-field">Nombre<input autoFocus required maxLength={32} autoComplete="nickname" value={name} onChange={event => setName(event.target.value)} /></label>
      <label className="profile-field">Artistas favoritos (opcional)<input aria-label="Artistas favoritos" placeholder="Artista 1, Artista 2…" maxLength={900} value={artists} onChange={e=>setArtists(e.target.value)}/></label><div className="profile-photo-row">
        {photo ? <img className="profile-avatar" src={photo} alt="Vista previa del perfil" /> : <span className="profile-avatar profile-initial" aria-hidden="true">{name.trim().slice(0, 1).toUpperCase() || 'H'}</span>}
        <label className="profile-file">Foto de perfil (opcional)<input type="file" accept="image/png,image/jpeg,image/webp" disabled={reading} onChange={async event => {
          const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
          setReading(true); setError('');
          try { setPhoto(await photoData(file)); } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo leer la foto.'); }
          finally { setReading(false); }
        }} /></label>
      </div>
      {photo && <button type="button" className="profile-text-button" disabled={reading} onClick={() => setPhoto('')}>Quitar foto</button>}
      <p className="profile-privacy">El nombre y la foto se guardan solo en esta computadora. No necesitas una cuenta.</p>
      {error && <p role="alert" className="profile-error">{error}</p>}
      <footer>{!mandatory && <button type="button" disabled={reading} onClick={onClose}>Cancelar</button>}<button className="profile-primary" disabled={!name.trim() || reading}>{reading ? 'Preparando foto…' : mandatory ? 'Comenzar' : 'Guardar cambios'}</button></footer>
      {!mandatory && <div className="profile-reset">{confirmReset ? <><p>Volverás a elegir un nombre. Se conservarán tu foto, música, favoritos y apariencia.</p><button type="button" disabled={reading} onClick={reset}>Confirmar restablecimiento</button><button type="button" onClick={() => setConfirmReset(false)}>Mantener perfil</button></> : <button type="button" onClick={() => setConfirmReset(true)}>Restablecer bienvenida</button>}</div>}
    </form>
  </dialog>;
}
