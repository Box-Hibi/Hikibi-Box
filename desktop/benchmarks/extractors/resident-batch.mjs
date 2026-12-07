import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createInterface} from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
const [mode,output]=process.argv.slice(2),root=path.resolve(import.meta.dirname,'../..');
const begin=performance.now(),results=[];
let child,lines;
if(mode==='resident'){
 child=spawn(path.join(root,'tools/audio/python/python.exe'),['-u',path.join(root,'tools/audio/extractor_worker.py')],{windowsHide:true,stdio:['pipe','pipe','ignore']});
 lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
}
try{
 for(const id of ['5NV6Rdv1a3I','FGBhQbmPwH8','gAjR4_CbPpQ']){
  const start=performance.now();const row={id,start_ms:start-begin,ok:false};
  try{
   let data;
   if(child){child.stdin.write(JSON.stringify({target:`https://www.youtube.com/watch?v=${id}`,flat:false})+'\n');const line=await lines.next();if(line.done)throw Error('closed');const response=JSON.parse(line.value);if(!response.ok)throw Error('extract');data=response.data;row.pid=child.pid;}
   else{
    const args=['--ignore-config','--no-playlist','--no-warnings','--no-progress','--no-cache-dir','--socket-timeout','10','--retries','1','--extractor-retries','1','--age-limit','17','--dump-single-json','--js-runtimes',`node:${path.join(root,'tools/audio/node.exe')}`,'--check-formats','--format','bestaudio[ext=m4a][protocol=https]/bestaudio[protocol=https]','--',`https://www.youtube.com/watch?v=${id}`];
    const result=await promisify(execFile)(path.join(root,'tools/audio/yt-dlp.exe'),args,{windowsHide:true,timeout:45000,maxBuffer:8_000_000});data=JSON.parse(result.stdout);
   }
   row.resolved_ms=performance.now()-start;row.format=data.format_id;
   const url=new URL(data.url);if(url.protocol!=='https:'||!url.hostname.endsWith('.googlevideo.com'))throw Error('media');
   const response=await fetch(url,{headers:{Range:'bytes=0-65535'},signal:AbortSignal.timeout(15000),redirect:'error'});
   if(!response.ok||!response.headers.get('content-type')?.startsWith('audio/'))throw Error('media');
   const reader=response.body.getReader();let bytes=0;try{while(bytes<65536){const chunk=await reader.read();if(chunk.done)break;if(!bytes)row.first_bytes_ms=performance.now()-start;bytes+=chunk.value.length;}}finally{await reader.cancel();}
   row.ok=bytes>0;
  }catch{row.error='extraction_or_probe_failed';}
  row.end_ms=performance.now()-begin;results.push(row);fs.writeFileSync(output,JSON.stringify({mode,results}));
 }
}finally{child?.stdin.end();}
