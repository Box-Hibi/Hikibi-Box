import type {SocialProfile,SocialSnapshot,Relationship} from './socialModel';
export type FriendAction='request'|'cancel'|'accept'|'reject'|'remove'|'block'|'unblock';
/** Implement this boundary with an authenticated Supabase adapter later.
 * Server must enforce exact normalized username uniqueness; owner-only writes;
 * bilateral friendship and no blocks for reads/sends; private presence when not
 * online; server-issued badges/likes. Never trust client relationship checks.
 * OAuth must use browser + PKCE and OS-protected tokens, never localStorage.
 * Paginate users/messages and unsubscribe from realtime on closing the view.
 */
export interface SocialService{
 readonly mode:'unconfigured'|'demo'|'authenticated';
 snapshot():SocialSnapshot;
 findExact(username:string):Promise<SocialProfile|null>;
 friendship(userId:string,action:FriendAction):Promise<void>;
 send(userId:string,body:string):Promise<void>;
 read(userId:string):Promise<void>;
 readNotice(id:string):void;
 signInGoogle():Promise<void>;
 signOut():Promise<void>;
}
const empty=():SocialSnapshot=>({profiles:[],relationships:{},messages:[],notices:[]});
export function createUnavailableSocialService():SocialService{
 const unavailable=async()=>{throw Error('Supabase y Google OAuth todavía no están configurados. No se ha iniciado sesión.');};
 return {mode:'unconfigured',snapshot:empty,findExact:unavailable,friendship:unavailable,send:unavailable,read:unavailable,readNotice:()=>{},signInGoogle:unavailable,signOut:unavailable};
}
