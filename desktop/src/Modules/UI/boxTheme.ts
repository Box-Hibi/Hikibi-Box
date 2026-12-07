import {contrastText} from './musicTaste.ts';
export const MAX_THEME_BYTES=65536;
export type BoxTheme={format:'HiKibiBox.theme';version:1;name:string;author:string;mode:'dark'|'light';colors:{background:string;panel:string;text:string;muted:string;accent:string};glass:{opacity:number;blur:number;radius:number;artworkGlow:boolean}};
const record=(x:unknown):Record<string,unknown>=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('El tema debe ser un objeto JSON.');return x as Record<string,unknown>;};
const label=(x:unknown,max:number,required=false)=>{if(typeof x!=='string'||x.length>max||(required&&!x.trim())||/[\x00-\x1f]/.test(x))throw Error('Nombre o autor del tema no válido.');return x.trim();};
const color=(x:unknown)=>{if(typeof x!=='string'||!/^#[a-f0-9]{6}$/i.test(x))throw Error('Los colores deben usar el formato #RRGGBB.');return x.toLowerCase();};
const range=(x:unknown,min:number,max:number)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)throw Error('Un ajuste visual del tema está fuera de rango.');return x;};
export function parseTheme(raw:string):BoxTheme{
 if(new TextEncoder().encode(raw).length>MAX_THEME_BYTES)throw Error('El tema supera el límite de 64 KB.');
 let data:Record<string,unknown>;try{data=record(JSON.parse(raw.replace(/^\uFEFF/,'')));}catch{throw Error('El archivo no contiene un tema JSON válido.');}
 if(data.format!=='HiKibiBox.theme'||data.version!==1)throw Error('Este formato o versión de tema no es compatible.');
 if(data.mode!=='dark'&&data.mode!=='light')throw Error('El modo del tema debe ser claro u oscuro.');
 const c=record(data.colors),g=record(data.glass);
 if(typeof g.artworkGlow!=='boolean')throw Error('El ajuste de color de portada no es válido.');
 return {format:'HiKibiBox.theme',version:1,name:label(data.name,60,true),author:label(data.author??'',60),mode:data.mode,colors:{background:color(c.background),panel:color(c.panel),text:color(c.text),muted:color(c.muted),accent:color(c.accent)},glass:{opacity:range(g.opacity,20,100),blur:range(g.blur,0,40),radius:range(g.radius,0,32),artworkGlow:g.artworkGlow}};
}
export const serializeTheme=(theme:BoxTheme)=>JSON.stringify(parseTheme(JSON.stringify(theme)),null,2)+'\n';
export function themeFileName(theme:BoxTheme,extension:'boxTheme'|'json'='boxTheme'){return (theme.name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'mi-tema')+'.'+extension;}
export function themeUrl(input:string){let url:URL;try{url=new URL(input.trim());}catch{throw Error('Pega un enlace HTTPS directo al archivo de tema.');}if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443'||!url.hostname.includes('.')||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(url.hostname)||/\.(local|localhost)$/i.test(url.hostname)||url.hostname.startsWith('['))throw Error('Usa un enlace HTTPS público, sin usuario ni contraseña.');return url.href;}
const make=(name:string,colors:BoxTheme['colors'],mode:BoxTheme['mode']='dark'):BoxTheme=>({format:'HiKibiBox.theme',version:1,name,author:'HiKibi Box',mode,colors,glass:{opacity:72,blur:24,radius:18,artworkGlow:false}});
export const builtInThemes:BoxTheme[]=[
 make('Cristal violeta',{background:'#15121e',panel:'#292334',text:'#f4eefb',muted:'#b7a9c9',accent:'#d7b8fa'}),
 make('Medianoche',{background:'#090d15',panel:'#172334',text:'#eef5ff',muted:'#a1b1c7',accent:'#81bfff'}),
 make('Menta',{background:'#0c1813',panel:'#1a3026',text:'#effbf2',muted:'#a3bdae',accent:'#75e6ac'}),
 make('Naranja',{background:'#101014',panel:'#202127',text:'#f0f0f3',muted:'#a5a6b1',accent:'#ff9b50'}),
 make('Coral claro',{background:'#f7e9e5',panel:'#fff8f5',text:'#35272e',muted:'#795f69',accent:'#b63157'},'light'),
];
export function themeVariables(t:BoxTheme):Record<string,string>{return {'--bg':t.colors.background,'--text':contrastText(t.colors.panel),'--muted':contrastText(t.colors.panel)==='#ffffff'?'#c7c7cf':'#42424a','--accent':t.colors.accent,'--panel':t.colors.panel,'--line':t.colors.text+'24','--theme-glass':t.colors.panel+Math.round(t.glass.opacity/100*255).toString(16).padStart(2,'0'),'--theme-blur':t.glass.blur+'px','--theme-radius':t.glass.radius+'px','--theme-glow':t.glass.artworkGlow?'22%':'0%'};}
