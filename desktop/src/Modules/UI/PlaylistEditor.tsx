import {t} from './i18n';
import {useState} from 'react';
import type {Playlist} from './LibraryPanel';
import PlaylistCoverEditor from './PlaylistCoverEditor';
import SessionDialog from './SessionDialog';
import Icon from './Icon';

export default function PlaylistEditor({playlist,onSave,onClose,onDelete}:{playlist:Playlist;onSave:(p:Playlist)=>void;onClose:()=>void;onDelete:()=>void}){
 const [draft,setDraft]=useState({...playlist}),[crop,setCrop]=useState<File|null>(null),[error,setError]=useState(''),[deleting,setDeleting]=useState(false);
 async function banner(file?:File){if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8e6){setError('Elige una imagen PNG, JPG o WebP de hasta 8 MB.');return;}const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=1200;c.height=400;const scale=Math.max(c.width/img.width,c.height/img.height);c.getContext('2d')!.drawImage(img,(c.width-img.width*scale)/2,(c.height-img.height*scale)/2,img.width*scale,img.height*scale);setDraft(p=>({...p,banner:c.toDataURL('image/jpeg',.8)}));}catch{setError('No se pudo leer el banner.');}finally{URL.revokeObjectURL(url);}}
 return <SessionDialog title={t("Editar playlist")} onClose={onClose}><form className="playlist-editor-form" onSubmit={e=>{e.preventDefault();if(!draft.name.trim())return;try{onSave({...draft,name:draft.name.trim(),description:draft.description?.trim()});onClose();}catch{setError('No se pudo guardar. Revisa el espacio disponible.');}}}>
 <label className="editor-cover">{draft.cover?<img src={draft.cover} alt={t("Portada de playlist")}/>:<Icon name="playlist" size={48}/>}<span>{t("Cambiar portada")}</span><input aria-label={t("Portada de playlist")} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>8e6){setError('Elige una imagen PNG, JPG o WebP de hasta 8 MB.');return;}setCrop(f);}}/></label>
 <div><label>{t("Nombre")}<input required maxLength={60} aria-label={t("Nombre de la playlist")} value={draft.name} onChange={e=>setDraft(p=>({...p,name:e.target.value}))}/></label><label>{t("Descripción")}<textarea aria-label={t("Descripción de la playlist")} maxLength={500} value={draft.description||''} onChange={e=>setDraft(p=>({...p,description:e.target.value}))}/></label></div>
 <label className="editor-banner">{draft.banner&&<img src={draft.banner} alt={t("Banner de playlist")}/>}<span>{t("Cambiar banner")}</span><input aria-label={t("Banner de playlist")} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{void banner(e.target.files?.[0]);e.target.value='';}}/></label>
 <footer><button type="button" onClick={()=>setDraft(p=>({...p,banner:undefined}))}>{t("Quitar banner")}</button><button type="button" onClick={()=>setDeleting(true)}>{t("Eliminar playlist")}</button><button className="primary-action" disabled={!draft.name.trim()}>{t("Guardar cambios")}</button></footer>
 {deleting&&<div className="delete-confirm"><p>{t("¿Eliminar esta playlist? Las canciones seguirán en tu biblioteca.")}</p><button type="button" onClick={onDelete}>{t("Confirmar eliminación")}</button><button type="button" onClick={()=>setDeleting(false)}>{t("Cancelar")}</button></div>}{error&&<p role="alert">{t(error)}</p>}
 </form>{crop&&<PlaylistCoverEditor file={crop} onClose={()=>setCrop(null)} onSave={cover=>{setDraft(p=>({...p,cover}));setCrop(null);}}/>}</SessionDialog>;
}
