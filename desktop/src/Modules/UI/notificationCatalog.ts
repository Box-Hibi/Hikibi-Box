import {UserRoundPlus, UserRoundCheck, MessageSquareText, Award, Info} from 'lucide-react';
import ServiceIcon from './ServiceIcon';
const Discord=({size=20}:{size?:number})=>ServiceIcon({service:'discord',size});
const GitHub=({size=20}:{size?:number})=>ServiceIcon({service:'github',size});
const Hikibi=({size=20}:{size?:number})=>ServiceIcon({service:'hikibi',size});
export const notificationTypes={
 discord:{color:'var(--accent)',icon:Discord},
 update:{color:'var(--accent)',icon:Hikibi},
 build:{color:'var(--accent)',icon:GitHub},
 release:{color:'var(--accent)',icon:Hikibi},
 announcement:{color:'var(--accent)',icon:Hikibi},
 'friend-request':{color:'var(--accent)',icon:UserRoundPlus},
 'friend-accepted':{color:'var(--accent)',icon:UserRoundCheck},
 message:{color:'var(--accent)',icon:MessageSquareText},
 badge:{color:'var(--accent)',icon:Award},
 notice:{color:'var(--accent)',icon:Info},
} as const;
export type NotificationItem={id:string;name:string;body:string;date?:string;open?:()=>void;actionLabel?:string;action?:'discord';type:keyof typeof notificationTypes};
