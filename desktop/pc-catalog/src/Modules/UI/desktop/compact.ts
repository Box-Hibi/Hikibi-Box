import {isTauri} from '@tauri-apps/api/core';
import {getCurrentWindow} from '@tauri-apps/api/window';
import {LogicalSize} from '@tauri-apps/api/dpi';

let restore:(()=>Promise<void>)|undefined;
let serial=Promise.resolve();
export function compact(enabled:boolean,lyrics=false){
 const work=async()=>{
  document.body.classList.toggle('mini',enabled);
  if(!isTauri())return;
  const win=getCurrentWindow();
  if(!enabled){
   if(restore)await restore();
   restore=undefined;
   document.body.classList.remove('native-mini');
   return;
  }
  if(!restore){
   const [size,pos,max]=await Promise.all([win.innerSize(),win.outerPosition(),win.isMaximized()]);
   restore=async()=>{
    await win.setAlwaysOnTop(false);
    await win.setDecorations(true);
    await win.setMinSize(new LogicalSize(340,420));
    await win.setSize(size);
    await win.setPosition(pos);
    if(max)await win.maximize();
   };
   if(max)await win.unmaximize();
   await win.setMinSize(new LogicalSize(340,72));
   await win.setDecorations(false);
   await win.setAlwaysOnTop(true);
   document.body.classList.add('native-mini');
   document.getElementById('mini')!.onpointerdown=e=>{
    if(e.button!==0||(e.target as Element).closest('button')||!document.body.classList.contains('native-mini'))return;
    void win.startDragging().catch(()=>{});
   };
  }
  await win.setSize(new LogicalSize(460,lyrics?200:76));
 };
 const task=serial.then(work);
 serial=task.catch(async()=>{
  document.body.classList.remove('native-mini');
  if(restore){try{await restore();restore=undefined}catch{}}
 });
 return task;
}
