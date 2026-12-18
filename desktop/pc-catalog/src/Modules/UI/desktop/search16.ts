export const fold=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim()
type Song={id:string,title:string,artist:string,album?:string}
export function parseSearch(raw:string){
 const m=raw.match(/^\s*(artist|artista|track|canción|cancion|album|álbum):\s*(.*)$/i)
 const field:keyof Omit<Song,'id'>|null=m?(/^art/i.test(m[1])?'artist':/^[aá]l/i.test(m[1])?'album':'title'):null
 const term=(m?m[2]:raw).trim()
 return {term,field}
}
export function ranked<T extends Song>(songs:T[],raw:string,remote=false){
 const {term,field}=parseSearch(raw),q=fold(term)
 if(!q)return []
 const words=q.split(' ')
 const seen=new Set<string>()
 return songs.flatMap(t=>{
   if(seen.has(t.id))return []
   seen.add(t.id)
   const title=fold(t.title),artist=fold(t.artist),album=fold(t.album||'')
   const value=field?fold(t[field]||''):title+' '+artist+' '+album
   const matches=words.every(w=>value.includes(w))
   if(!matches&&(!remote||field))return []
   const score=field?Number(value===q)*3+Number(value.startsWith(q)):
     title===q?10:artist===q?9:title.startsWith(q)?8:artist.startsWith(q)?7:matches?5:0
   return [{t,score}]
 }).sort((a,b)=>b.score-a.score).map(x=>x.t)
}
