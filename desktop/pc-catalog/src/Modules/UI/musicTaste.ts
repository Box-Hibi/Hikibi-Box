export type Taste={artists:string[];excluded:string[];history:{id:string;at:number;seconds:number}[]};
export const emptyTaste: Taste={artists:[],excluded:[],history:[]};
export function readTaste():Taste{try{const t=JSON.parse(localStorage.getItem('hb-taste-v1')||'{}');return {artists:Array.isArray(t.artists)?t.artists.filter((s:unknown)=>typeof s==='string').slice(0,30):[],excluded:Array.isArray(t.excluded)?t.excluded.filter((s:unknown)=>typeof s==='string').slice(0,2000):[],history:Array.isArray(t.history)?t.history.filter((e:any)=>typeof e.id==='string'&&Number.isFinite(e.at)&&Number.isFinite(e.seconds)).slice(-1000):[]};}catch{return emptyTaste;}}
export function recordListen(t:Taste,id:string,seconds:number,now=Date.now()):Taste{if(seconds<20||t.excluded.includes(id))return t;return {...t,history:[...t.history,{id,seconds:Math.min(seconds,1800),at:now}].slice(-1000)};}
export function recommendations<T extends {id:string;artist:string}>(songs:T[],taste:Taste,day=new Date().toISOString().slice(0,10),favorites:string[]=[]){
 const eligible=songs.filter(s=>!taste.excluded.includes(s.id));const scores=new Map<string,number>();for(const h of taste.history)scores.set(h.id,(scores.get(h.id)||0)+Math.min(h.seconds,240)/60);
 const hash=(s:string)=>[...s].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,7);
 const ranked=[...eligible].sort((a,b)=>((scores.get(b.id)||0)+(taste.artists.some(x=>b.artist.toLowerCase().includes(x.toLowerCase()))?4:0))-((scores.get(a.id)||0)+(taste.artists.some(x=>a.artist.toLowerCase().includes(x.toLowerCase()))?4:0))||hash(day+a.id)-hash(day+b.id));
 const byId=new Map(eligible.map(s=>[s.id,s]));
 const counts=new Map<string,number>(),artists=new Map<string,number>();
 const bookmarks=favorites.map(id=>byId.get(id)).filter((s):s is T=>!!s);
 for(const h of taste.history)counts.set(h.id,(counts.get(h.id)||0)+1);
 const most=eligible.filter(s=>counts.has(s.id)).sort((a,b)=>counts.get(b.id)!-counts.get(a.id)!).slice(0,15);
 const recent=[...new Set(taste.history.slice().reverse().map(h=>h.id))].map(id=>byId.get(id)).filter((s):s is T=>!!s).slice(0,8);
 const liked=new Set(favorites);
 recent.forEach((s,i)=>artists.set(s.artist,(artists.get(s.artist)||0)+3*Math.log2(2+(counts.get(s.id)||0))+1-i/40));
 for(const s of bookmarks)artists.set(s.artist,(artists.get(s.artist)||0)+2);
 const seeds=[...artists.keys()].sort((a,b)=>artists.get(b)!-artists.get(a)!);
 const mixes=[0,1,2,3].map(i=>{
   const score=(s:T)=>(seeds[i]===s.artist?8:0)+(artists.get(s.artist)||0)*.25+2*Math.log2(1+(counts.get(s.id)||0))+(liked.has(s.id)?3:0);
   return [...ranked].sort((a,b)=>score(b)-score(a)||hash(a.id+day+i)-hash(b.id+day+i)).slice(0,30);
 });
 return {recent,most,bookmarks:bookmarks.slice(0,12),today:ranked.slice(0,8),fresh:eligible.filter(s=>!scores.has(s.id)).slice(-8).reverse(),mixes};
}
export function moveItem<T>(items:T[],from:number,to:number):T[]{if(from<0||to<0||from>=items.length||to>=items.length)return items;const next=[...items];const [item]=next.splice(from,1);next.splice(to,0,item);return next;}
export function contrastText(hex:string){const values=hex.replace('#','').match(/../g);if(!values||values.length!==3)return '#ffffff';const [r,g,b]=values.map(v=>{const n=parseInt(v,16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b>.179?'#111111':'#ffffff';}
