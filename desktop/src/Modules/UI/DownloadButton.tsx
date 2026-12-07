import Icon from './Icon';
import type {SongActions} from './TrackActions';
export default function DownloadButton({song,actions}:{song:{id:string;title:string};actions:SongActions}){
 if(!actions.onDownload||! /^(yt|sc):/.test(song.id))return null;
 const done=actions.isDownloaded?.(song.id),status=actions.downloadStatus?.(song.id),busy=status==='queued'||status==='downloading',percent=actions.downloadProgress?.(song.id);
 const label=done?'Descargada':busy&&actions.downloadsPaused?'Pausada':status==='queued'?'En cola':status==='downloading'?(percent===undefined?'Descargando…':`${percent}%`):status==='failed'?'Reintentar':'Descargar';
 return <button type="button" className={'direct-download'+(done?' downloaded':'')} disabled={done||busy} aria-label={`${label} ${song.title}`} onClick={()=>actions.onDownload?.(song)}><Icon name="download" size={14}/>{busy&&<progress aria-label={'Progreso de descarga de '+song.title} max={100} value={percent}/>}</button>;
}
