import {useSyncExternalStore} from 'react';
import {contrastText} from './musicTaste';
export const DEFAULT_ACCENT='#ff9b50';
export const accentPresets=[['Naranja',DEFAULT_ACCENT],['Violeta','#bc9aff'],['Azul','#69b7ff'],['Menta','#75e6ac'],['Rosa','#ff87b8']] as const;
let accent:string=DEFAULT_ACCENT;
try{const stored=localStorage.getItem('hb-accent');if(stored&&/^#[a-f0-9]{6}$/i.test(stored))accent=stored;}catch{}
const listeners=new Set<()=>void>();
export function useAccent(){return useSyncExternalStore(fn=>{listeners.add(fn);return()=>{listeners.delete(fn);};},()=>accent);}
export function setAccent(value:string){if(!/^#[a-f0-9]{6}$/i.test(value))return;localStorage.setItem('hb-accent',value);accent=value;listeners.forEach(fn=>fn());}
export function accentVariables(value:string){return {'--accent':value,'--accent-primary':value,'--accent-hover':`color-mix(in srgb,${value} 82%,var(--text))`,'--accent-glow':`color-mix(in srgb,${value} 35%,transparent)`,'--accent-soft':`color-mix(in srgb,${value} 14%,transparent)`,'--accent-contrast':contrastText(value)};}
