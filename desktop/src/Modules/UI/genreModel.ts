export function genreName(value?:string){
 if(!value||['youtube','soundcloud','audius'].includes(value.toLowerCase()))return '';
 const key=value.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/[-_]/g,' ');
 const aliases:Record<string,string>={reggaeton:'Reguetón',regueton:'Reguetón',phonk:'Phonk',funk:'Funk','hip hop':'Hip hop',hiphop:'Hip hop',rnb:'R&B','r&b':'R&B',latin:'Latino',latino:'Latino',pop:'Pop',rock:'Rock',dance:'Dance',electronic:'Electrónica',electronica:'Electrónica'};
 return aliases[key]||value.trim().slice(0,80);
}
export function matchesGenre(value:string,filter:string){return !filter||(!value?filter==='unknown':genreName(value)===filter);}
