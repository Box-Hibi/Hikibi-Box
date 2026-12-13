export type PresenceStatus='online'|'idle'|'dnd'|'offline';
export type SocialProfile={id:string;name:string;username:string;photo:string;description:string;discord:string;banner:string;background:string;decoration:string;badges:string[];likes:number|null;status:PresenceStatus;shareMusic:boolean};
export type SocialRoute='profile'|'edit'|'friends'|'requests'|'messages'|'personalization'|'account';
export type Relationship='none'|'outgoing'|'incoming'|'friends'|'blocked';
export type SocialMessage={id:string;from:string;to:string;body:string;at:string;read:boolean};
export type SocialNotice={id:string;kind:'friend-request'|'friend-accepted'|'message'|'badge';title:string;body:string;route:SocialRoute;userId?:string;read:boolean};
export type SocialSnapshot={profiles:SocialProfile[];relationships:Record<string,Relationship>;messages:SocialMessage[];notices:SocialNotice[]};
export function validUsername(value:string){return /^[a-z0-9_]{3,24}$/.test(value);}
export function discordUrl(value:string){if(!value.trim())return '';try{const u=new URL(value);return value.length<=300&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['discord.gg','discord.com','www.discord.com'].includes(u.hostname)&&u.pathname!=='/'?u.href:null;}catch{return null;}}
export function visibleMusic(status:PresenceStatus,share:boolean,playing:boolean){return status==='online'&&share&&playing;}
export function canMessage(relationship:Relationship|undefined){return relationship==='friends';}

// IDs are data, never HTML or executable expressions. Server-issued badges are
// not editable profile fields; a future adapter must verify grants server-side.
export const profileBackgrounds=[
 {id:'sakura',name:'Sakura',accent:'#ff2a3c',stage:'radial-gradient(ellipse at 30% 20%,#5a1018,#1a0508 60%,#0a0204)',banner:'radial-gradient(circle at 80% 20%,#ff5a6a80,transparent 55%),linear-gradient(120deg,#8a1220,#2a060b)'},
 {id:'noche',name:'Noche neón',accent:'#8a5cff',stage:'radial-gradient(ellipse at 70% 10%,#2b1a6b,#0d0a24 65%,#05030f)',banner:'radial-gradient(circle at 20% 30%,#00dcff73,transparent 50%),linear-gradient(120deg,#3a1d9a,#0d0a24)'},
 {id:'bosque',name:'Bosque',accent:'#2ee59d',stage:'radial-gradient(ellipse at 30% 10%,#0f4a38,#07211a 65%,#030d0a)',banner:'radial-gradient(circle at 75% 25%,#b4ff7866,transparent 50%),linear-gradient(120deg,#12664a,#07211a)'},
 {id:'ambar',name:'Ámbar',accent:'#ffb020',stage:'radial-gradient(ellipse at 60% 10%,#5a3a05,#201203 65%,#0c0601)',banner:'radial-gradient(circle at 25% 25%,#ffdc7880,transparent 50%),linear-gradient(120deg,#8a5a08,#201203)'},
];
export const profileDecorations=[{id:'none',name:'Ninguna'},{id:'dual',name:'Aro dual'},{id:'halo',name:'Aureola'},{id:'wings',name:'Alas'},{id:'laurel',name:'Laurel'},{id:'orbit',name:'Pétalos'}];
export const profileBadges=[{id:'creator',name:'Creador',color:'#ffcc33'},{id:'beta',name:'Beta tester',color:'#4fd1ff'},{id:'pioneer',name:'Pionero',color:'#ff7ad9'},{id:'y1',name:'1 año',color:'#d9823b'},{id:'y2',name:'2 años',color:'#c4cadb'},{id:'y3',name:'3 años',color:'#ffd166'}];
export const presenceOptions:[PresenceStatus,string,string][]=[['online','En línea','#3ba55d'],['idle','Suspensión','#faa61a'],['dnd','No molestar','#ed4245'],['offline','Desconectado','#747f8d']];
