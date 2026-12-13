export type Taste={artists:string[];excluded:string[];history:{id:string;at:number;seconds:number}[]};
export const artistKey=(name:string)=>name.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();
export function uniqueArtists(names:string[]):string[]{return [...new Map(names.filter(n=>artistKey(n)).map(n=>[artistKey(n),n.trim()])).values()];}
export const emptyTaste: Taste={artists:[],excluded:[],history:[]};
export function readTaste():Taste{try{const t=JSON.parse(localStorage.getItem('hb-taste-v1')||'{}');return {artists:Array.isArray(t.artists)?uniqueArtists(t.artists.filter((s:unknown)=>typeof s==='string')).slice(0,30):[],excluded:Array.isArray(t.excluded)?t.excluded.filter((s:unknown)=>typeof s==='string').slice(0,2000):[],history:Array.isArray(t.history)?t.history.filter((e:any)=>typeof e.id==='string'&&Number.isFinite(e.at)&&Number.isFinite(e.seconds)).slice(-1000):[]};}catch{return emptyTaste;}}
export function recordListen(t:Taste,id:string,seconds:number,now=Date.now()):Taste{if(seconds<20||t.excluded.includes(id))return t;return {...t,history:[...t.history,{id,seconds:Math.min(seconds,1800),at:now}].slice(-1000)};}
export function recommendations<T extends {id:string;artist:string}>(songs:T[],taste:Taste,day=new Date().toISOString().slice(0,10)){
 const eligible=songs.filter(s=>!taste.excluded.includes(s.id));const scores=new Map<string,number>();for(const h of taste.history)scores.set(h.id,(scores.get(h.id)||0)+Math.min(h.seconds,240)/60);
 const hash=(s:string)=>[...s].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,7);
 const ranked=[...eligible].sort((a,b)=>((scores.get(b.id)||0)+(taste.artists.some(x=>b.artist.toLowerCase().includes(x.toLowerCase()))?4:0))-((scores.get(a.id)||0)+(taste.artists.some(x=>a.artist.toLowerCase().includes(x.toLowerCase()))?4:0))||hash(day+a.id)-hash(day+b.id));
 const recent=[...new Set(taste.history.slice().reverse().map(h=>h.id))].map(id=>eligible.find(s=>s.id===id)).filter((s):s is T=>!!s).slice(0,8);
 return {recent,today:ranked.slice(0,8),fresh:eligible.filter(s=>!scores.has(s.id)).slice(-8).reverse(),mixes:[0,1,2,3].map(i=>ranked.filter((_,j)=>j%4===i).slice(0,25))};
}
export function moveItem<T>(items:T[],from:number,to:number):T[]{if(from<0||to<0||from>=items.length||to>=items.length)return items;const next=[...items];const [item]=next.splice(from,1);next.splice(to,0,item);return next;}
export function contrastText(hex:string){const values=hex.replace('#','').match(/../g);if(!values||values.length!==3)return '#ffffff';const [r,g,b]=values.map(v=>{const n=parseInt(v,16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b>.179?'#111111':'#ffffff';}
