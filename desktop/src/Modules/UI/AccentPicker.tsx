import {useState} from 'react';
import {accentPresets} from './accent';
export default function AccentPicker({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const [error,setError]=useState('');
 function choose(color:string){try{onChange(color);setError('');}catch{setError('No se pudo guardar el color. Revisa el espacio disponible.');}}
 return <section className="accent-picker" aria-label="Color de acento"><h3>Color de acento</h3><div>{accentPresets.map(([name,color])=><button key={name} aria-label={'Acento '+name} aria-pressed={value.toLowerCase()===color} onClick={()=>choose(color)} style={{background:color}}><span>{name}</span></button>)}<label>Personalizado<input aria-label="Color de acento personalizado" type="color" value={value} onChange={e=>choose(e.target.value)}/></label></div>{error&&<p role="alert">{error}</p>}</section>;
}
