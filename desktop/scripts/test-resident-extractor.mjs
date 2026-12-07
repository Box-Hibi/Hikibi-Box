import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const child=spawn(path.join(root,'tools/audio/python/python.exe'),['-u',path.join(root,'tools/audio/extractor_worker.py')],{windowsHide:true,stdio:['pipe','pipe','ignore']});
const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
const timer=setTimeout(()=>{child.kill();process.exitCode=1;},90000);
try{
 async function request(payload){child.stdin.write(JSON.stringify(payload)+'\n');const line=await lines.next();if(line.done)throw Error('worker exited');const data=JSON.parse(line.value);if(!data.ok)throw Error('extractor failed');return data.data;}
 const initial=await request({op:'ping'});
 for(const id of ['5NV6Rdv1a3I','FGBhQbmPwH8']){
  const start=performance.now();
  const data=await request({target:'https://www.youtube.com/watch?v='+id,flat:false});
  const url=new URL(data.url);if(url.protocol!=='https:'||!url.hostname.endsWith('.googlevideo.com'))throw Error('invalid media');
  const response=await fetch(url,{headers:{Range:'bytes=0-65535'},signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!response.ok||!response.headers.get('content-type')?.startsWith('audio/'))throw Error('invalid audio response');
  const reader=response.body.getReader();const chunk=await reader.read();await reader.cancel();if(!chunk.value?.length)throw Error('empty audio');
  const current=await request({op:'ping'});if(current.pid!==initial.pid)throw Error('worker replaced');
  console.log(JSON.stringify({id,pid:current.pid,format:data.format_id,first_bytes_ms:Math.round(performance.now()-start),ok:true}));
 }
}finally{clearTimeout(timer);child.stdin.end();}
