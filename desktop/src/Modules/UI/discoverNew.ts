import {invoke,isTauri} from '@tauri-apps/api/core';
import {searchCatalog} from './catalog';
import type {CatalogTrack} from './catalog';
import {relatedSongs,songIdentity,shuffled} from './collectionModel';
const genres=new Map<string,string>();try{const data=JSON.parse(localStorage.getItem('hb-artist-genres-v1')||'{}');for(const [name,value] of Object.entries(data).slice(0,200))if(name.length<300&&typeof value==='string'&&value.length<80)genres.set(name,value);}catch{}
const artistKey=(name:string)=>name.split(/,| feat\.? | ft\.? | & /i)[0].trim();
export function cachedGenre(artist:string){return genres.get(artistKey(artist));}
export async function genreFor(artist:string){
 const name=artist.split(/,| feat\.? | ft\.? | & /i)[0].trim();
 if(genres.has(name))return genres.get(name)!;
 try{const data:{genre?:string}=isTauri()?await invoke<{genre?:string}>('artist_profile',{name}):await fetch('/api/music/artist?'+new URLSearchParams({q:name}),{signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():{});const genre=data.genre||'';if(genres.size>=200)genres.delete(genres.keys().next().value!);genres.set(name,genre);try{localStorage.setItem('hb-artist-genres-v1',JSON.stringify(Object.fromEntries(genres)));}catch{}return genre;}catch{return '';}
}
export async function discoverNew(artist:string,provider:string,known:{id:string;artist:string;title:string}[],excluded:string[]){
 const ids=new Set([...known.map(s=>s.id),...excluded]),titles=new Set(known.map(s=>songIdentity(s.artist,s.title)));
 const [same,genre]=await Promise.all([searchCatalog(artist,undefined,provider,true),genreFor(artist)]);
 const direct=relatedSongs<CatalogTrack>(same,artist,ids,titles);
 let other:CatalogTrack[]=[];
 if(genre){try{other=await searchCatalog(genre+' canciones populares',undefined,provider,true);}catch{/* Same-artist results remain useful if genre search fails. */}}
 const seen=new Set(ids),seenTitles=new Set(titles);
 return [...shuffled(direct),...shuffled(other)].filter(s=>{const title=songIdentity(s.artist,s.title);if(seen.has(s.id)||seenTitles.has(title))return false;seen.add(s.id);seenTitles.add(title);return true;}).slice(0,15);
}

