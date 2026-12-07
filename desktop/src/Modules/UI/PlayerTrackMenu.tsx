import ContextMenu from './ContextMenu';import type {MenuAction} from './ContextMenu';import type {IconName} from './Icon';
export type PlayerMenuAction=MenuAction;
const icons:Record<string,IconName>={like:'heart',queue:'list',timer:'clock',cover:'grid',expand:'expand',download:'download',remove:'close'};
export default function PlayerTrackMenu({actions,disabled=false}:{actions:PlayerMenuAction[];disabled?:boolean}){return <ContextMenu disabled={disabled} actions={actions.map(a=>({...a,icon:a.icon||icons[a.id],danger:a.id==='remove',group:a.id==='remove'?3:['cover','expand','download'].includes(a.id)?2:1}))}/>;}
