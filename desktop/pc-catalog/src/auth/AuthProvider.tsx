import {createContext, useContext, useEffect, useState, type ReactNode} from 'react';
import {createClient, type Session, type SupabaseClient} from '@supabase/supabase-js';
import {invoke, isTauri} from '@tauri-apps/api/core';
import {getCurrent, onOpenUrl} from '@tauri-apps/plugin-deep-link';
import {AUTH_STORAGE_KEY, OAuthFlow, authConfig, clearPending, type AuthStorage} from './authFlow';

type AuthState = {session: Session | null; ready: boolean; configured: boolean; busy: boolean; error: string; waiting: boolean};
const initial: AuthState = {session:null, ready:false, configured:false, busy:false, error:'', waiting:false};
const storage: AuthStorage = {
  getItem: key => invoke<string | null>('auth_storage_get', {key}),
  setItem: (key,value) => invoke('auth_storage_set', {key,value}),
  removeItem: key => invoke('auth_storage_remove', {key}),
};
let state = initial;
let client: SupabaseClient | null = null;
// Share the existing authenticated client; do not create another OAuth/session store.
export function getAuthenticatedClient() {return client;}
let flow: OAuthFlow | null = null;
let initialization: Promise<void> | undefined;
const listeners = new Set<(value: AuthState) => void>();
function update(patch: Partial<AuthState>) {state = {...state,...patch}; listeners.forEach(listener=>listener(state));}
async function initialize() {
  try {
    const config = authConfig(import.meta.env.VITE_SUPABASE_URL || 'https://ivufyihuwjnmvhundypc.supabase.co', import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_DDk9Wyk6Etaqg2CZocCYcg_zCBGnLFC');
    if (!config || !isTauri()) {update({ready:true}); return;}
    const previousProject = await storage.getItem('hikibibox-auth-project');
    if (previousProject !== config.url) {
      await storage.removeItem(AUTH_STORAGE_KEY);
      await storage.removeItem(`${AUTH_STORAGE_KEY}-user`);
      await clearPending(storage);
      await storage.setItem('hikibibox-auth-project',config.url);
    }
    client = createClient(config.url, config.key, {auth:{flowType:'pkce', storageKey:AUTH_STORAGE_KEY,
      storage, persistSession:true, autoRefreshToken:true, detectSessionInUrl:false}});
    const auth = client.auth;
    flow = new OAuthFlow({
      authorize: async redirectTo => {
        const {data,error} = await auth.signInWithOAuth({provider:'google',options:{redirectTo,skipBrowserRedirect:true}});
        if (error || !data.url) throw Error('OAuth unavailable');
        return data.url;
      },
      open: url => invoke('auth_open_browser', {url, projectUrl:config.url}),
      exchange: async code => {const {error} = await auth.exchangeCodeForSession(code); if (error) throw error;},
      signOut: async () => {const {error} = await auth.signOut({scope:'local'}); if (error) throw error;},
    }, storage);
    // Lifetime matches the main webview, not route changes or React StrictMode mounts.
    auth.onAuthStateChange((_event,session)=>update({session}));
    const {data,error} = await auth.getSession();
    if (error) throw Error('No se pudo recuperar la sesión guardada.');
    update({session:data.session});
    await onOpenUrl(urls => {void receive(urls);});
    await receive(await getCurrent() ?? []);
    const pending = Number(await storage.getItem('hikibibox-oauth-pending'));
    update({waiting:pending>0 && Date.now()-pending<10*60*1000 && !state.session});
    update({ready:true,configured:true});
  } catch {
    update({ready:true,error:'No se pudo preparar el acceso. Revisa la configuración de Supabase y el almacenamiento seguro de Windows.'});
  }
}
async function receive(urls: string[]) {
  for (const url of urls) {
    try {if (await flow?.accept(url)) update({waiting:false,error:''});}
    catch (error) {update({waiting:false,error:error instanceof Error?error.message:'No se pudo completar el acceso.'});}
  }
}
async function signIn() {
  if (!flow || state.busy || !state.ready) return;
  update({busy:true,error:''});
  try {await flow.start(); update({waiting:true});}
  catch(error) {update({error:error instanceof Error?error.message:'No se pudo iniciar el acceso.'});}
  finally {update({busy:false});}
}
async function signOut() {
  if (!flow || state.busy) return;
  update({busy:true,error:''});
  try {await flow.signOut(); update({session:null,waiting:false});}
  catch {update({error:'No se pudo cerrar la sesión. Revisa la conexión e inténtalo de nuevo.'});}
  finally {update({busy:false});}
}
async function cancel() {
  if (!flow || state.busy) return;
  update({busy:true});
  try {await flow.cancel(); update({waiting:false,error:''});}
  catch {update({error:'No se pudo cancelar el acceso.'});}
  finally {update({busy:false});}
}
const AuthContext = createContext({...initial,signIn,signOut,cancel});
export function AuthProvider({children}:{children:ReactNode}) {
  const [value,setValue] = useState(state);
  useEffect(()=>{listeners.add(setValue);setValue(state);initialization ??= initialize();return()=>{listeners.delete(setValue);};},[]);
  return <AuthContext.Provider value={{...value,signIn,signOut,cancel}}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
