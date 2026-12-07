import {useAuth} from './AuthProvider';
import ServiceIcon from '../Modules/UI/ServiceIcon';
export default function AuthAccount({compact=false}:{compact?:boolean}) {
  const auth = useAuth();
  return <section className="auth-account" aria-label="Inicio de sesión">{!compact&&<h2>Acceso a tu cuenta</h2>}
    {!auth.ready?<p role="status">Recuperando sesión…</p>:auth.session?<>
      <p>Sesión iniciada: {auth.session.user.email ?? auth.session.user.id}</p>
      <button disabled={auth.busy} onClick={()=>void auth.signOut()}>Cerrar sesión</button>
    </>:<>
      <button className="google-signin" disabled={!auth.configured||auth.busy||auth.waiting} onClick={()=>void auth.signIn()}><ServiceIcon service="google"/>Continuar con Google</button>
      {!auth.configured&&<p>El acceso requiere la aplicación Windows y la configuración de Supabase.</p>}
      {auth.waiting&&<><p role="status">Completa el acceso en tu navegador. Puedes seguir escuchando música.</p><button disabled={auth.busy} onClick={()=>void auth.cancel()}>Cancelar acceso</button></>}
    </>}
    {auth.error&&<p role="alert">{auth.error}</p>}
    {!compact&&<p>Tu música y tu perfil local siguen disponibles sin iniciar sesión. Puedes gestionar la vinculación de tu perfil en Cuenta. Las solicitudes y los amigos se gestionan en sus secciones; mensajes y presencia siguen pendientes.</p>}
  </section>;
}
