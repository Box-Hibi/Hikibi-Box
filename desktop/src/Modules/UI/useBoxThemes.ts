import {useState} from 'react';
import {parseTheme} from './boxTheme';
import type {BoxTheme} from './boxTheme';
type Store={active:BoxTheme|null;items:BoxTheme[]};
const same=(a:BoxTheme|null,b:BoxTheme|null)=>JSON.stringify(a)===JSON.stringify(b);
function read():Store{try{const data=JSON.parse(localStorage.getItem('hb-themes-v1')||'{}');const items:BoxTheme[]=[];for(const item of (Array.isArray(data.items)?data.items:[]).slice(0,40)){try{items.push(parseTheme(JSON.stringify(item)));}catch{}}return {active:data.active?parseTheme(JSON.stringify(data.active)):null,items};}catch{return {active:null,items:[]};}}
export function useBoxThemes(){
 const [store,setStore]=useState<Store>(read);const [preview,setPreview]=useState<BoxTheme|null|undefined>();
 function save(next:Store){try{localStorage.setItem('hb-themes-v1',JSON.stringify(next));}catch{throw Error('No se pudo guardar el tema en este PC. Revisa el espacio disponible.');}setStore(next);setPreview(undefined);}
 return {theme:preview===undefined?store.active:preview,active:store.active,items:store.items,preview:setPreview,cancel:()=>setPreview(undefined),apply:(theme:BoxTheme|null,collect=false)=>{const valid=theme?parseTheme(JSON.stringify(theme)):null;const exists=store.items.some(t=>same(t,valid));if(collect&&!exists&&store.items.length>=40)throw Error('Tienes 40 temas guardados. Elimina uno antes de añadir otro.');save({active:valid,items:collect&&valid&&!exists?[...store.items,valid]:store.items});},remove:(index:number)=>save({active:same(store.items[index],store.active)?null:store.active,items:store.items.filter((_,i)=>i!==index)})};
}
