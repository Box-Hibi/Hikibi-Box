import {invoke,isTauri} from '@tauri-apps/api/core';
import {MAX_THEME_BYTES,parseTheme,serializeTheme,themeFileName,themeUrl} from './boxTheme';
import type {BoxTheme} from './boxTheme';
export async function importThemeLink(input:string,signal:AbortSignal){const url=themeUrl(input);if(isTauri()){const text=await invoke<string>('fetch_theme',{url}).catch(error=>{throw Error(typeof error==='string'?error:'No se pudo descargar el tema.');});return parseTheme(text);}
 const response=await fetch(url,{credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('El enlace no está disponible o ha caducado.');
 if(Number(response.headers.get('content-length'))>MAX_THEME_BYTES)throw Error('El tema supera 64 KB.');
 const reader=response.body?.getReader();if(!reader)throw Error('El enlace no contiene un archivo.');const chunks:Uint8Array[]=[];let size=0;try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_THEME_BYTES)throw Error('El tema supera 64 KB.');chunks.push(value);}}finally{await reader.cancel();}
 const bytes=new Uint8Array(size);let position=0;for(const chunk of chunks){bytes.set(chunk,position);position+=chunk.length;}return parseTheme(new TextDecoder().decode(bytes));
}
export function exportTheme(theme:BoxTheme,extension:'boxTheme'|'json'){const url=URL.createObjectURL(new Blob([serializeTheme(theme)],{type:'application/json'}));const anchor=document.createElement('a');anchor.href=url;anchor.download=themeFileName(theme,extension);document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
