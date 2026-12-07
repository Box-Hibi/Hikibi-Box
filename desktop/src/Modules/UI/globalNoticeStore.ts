export type NoticeKind = 'notice'|'music'|'error'|'playlist'|'queue'|'download'|'google'|'update'|'discord'|'friend-request'|'friend-accepted'|'message'|'cosmetic'|'purchase';
export type GlobalNotice = {
  id:string; kind:NoticeKind; title:string; body?:string; image?:string;
  tone?:'info'|'success'|'error'; duration?:number|null;
  progress?:{value:number;total:number;label:string};
  actions?:{label:string;run:()=>void}[]; onDismiss?:()=>void;
};
/** Memory only. Call from confirmed application events, never from simulated timers. */
export function createNoticeStore() {
  let items:GlobalNotice[]=[];
  const listeners=new Set<()=>void>();
  const emit=()=>listeners.forEach(listener=>listener());
  return {
    subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};},
    getSnapshot:()=>items,
    show(item:GlobalNotice){
      if(items.some(value=>value.id===item.id))items=items.map(value=>value.id===item.id?item:value);
      else items=[...items,item].slice(-20);
      emit();
    },
    remove(id:string){if(!items.some(item=>item.id===id))return;items=items.filter(item=>item.id!==id);emit();},
  };
}
export const globalNotices=createNoticeStore();
