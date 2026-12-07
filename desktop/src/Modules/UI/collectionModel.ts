export function playlistDuration(seconds:number){const n=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));return `${Math.floor(n/60)} min ${n%60} s`;}
export function durationLabel(seconds?:number) {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '—';
  const total=Math.floor(seconds);return `${Math.floor(total/60)}:${String(total%60).padStart(2,'0')}`;
}
export function shuffled<T>(items:T[],random:()=>number=Math.random):T[]{
  const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  // Toggling shuffle should visibly change an upcoming queue with distinct entries.
  if(result.length>1&&result.every((v,i)=>v===items[i]))result.push(result.shift()!);
  return result;
}
export function restoreOrder(upcoming:string[],original:string[]){
  const remaining=[...upcoming],restored:string[]=[];
  for(const id of original){const index=remaining.indexOf(id);if(index>=0){restored.push(id);remaining.splice(index,1);}}
  return [...restored,...remaining];
}
export function orderedSongs<T extends {id:string}>(songs:T[],ids:string[]){const byId=new Map(songs.map(s=>[s.id,s]));return ids.map(id=>byId.get(id)).filter((s):s is T=>!!s);}
const normalize=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export function relatedSongs<T extends {id:string;artist:string;title:string}>(items:T[],artist:string,excluded:Set<string>,knownTitles:Set<string>=new Set()){
 const key=normalize(artist);if(!key)return [];
 const titles=new Set(knownTitles);return items.filter(item=>{const title=normalize(item.artist+' '+item.title);if(excluded.has(item.id)||!normalize(item.artist).includes(key)||titles.has(title))return false;titles.add(title);return true;});
}
export const songIdentity=(artist:string,title:string)=>normalize(artist+' '+title);
