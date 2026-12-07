import type {ProfileLinkControls} from './useProfileLink';
export default function ProfileLinkPanel({link}:{link:ProfileLinkControls}){
  if(!link)return null;
  return <section className="auth-account" aria-label="Sincronización del perfil">
    <h2>Perfil de tu cuenta</h2>
    <p role="status">{link.busy?'Sincronizando perfil…':link.linked&&!link.dirty?'Perfil sincronizado con Supabase.':link.dirty?'Hay cambios locales pendientes de sincronizar.':'Elige cómo vincular tu perfil. Tu perfil sin cuenta se conservará.'}</p>
    {link.remote&&!link.linked&&<p>Nombre guardado en la cuenta: {link.remote.display_name}. Usar el perfil local reemplazará los campos del perfil de la cuenta; recuperar el de la cuenta conservará una copia de tu perfil local.</p>}
    {link.error&&<p role="alert">{link.error}</p>}
    {(!link.linked||link.dirty||link.error)&&<div>
      <button disabled={link.busy} onClick={()=>void link.upload()}>{link.linked?'Reintentar guardar cambios':'Vincular usando mi perfil local'}</button>
      <button disabled={link.busy} onClick={()=>void link.recover()}>Recuperar perfil de la cuenta</button>
      <button disabled={link.busy} onClick={()=>void link.reload()}>Comprobar conexión</button>
    </div>}
    <small>Foto y banner se guardan en los buckets públicos del proyecto. Apariencia, estado y preferencias musicales se conservan en este dispositivo. Mensajes y presencia siguen pendientes.</small>
  </section>;
}
