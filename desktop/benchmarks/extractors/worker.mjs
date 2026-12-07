import fs from 'node:fs';
import vm from 'node:vm';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const [input,output]=process.argv.slice(2);
const config=JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,''));
const start=performance.now();
const result={id:config.id,engine:config.engine,ok:false,phase:'resolve',resolved_ms:null,first_audio_byte_ms:null,probe_ms:null};
try {
 if(!/^[\w-]{11}$/.test(config.id))throw Error('invalid_id');
 let url;
 if(config.engine==='yt-dlp'||config.engine==='youtube-dl'){
  const args=['--ignore-config','--no-playlist','--no-warnings','--no-progress','--no-cache-dir','--socket-timeout','10','--retries','1','--extractor-retries','1','--age-limit','17','--dump-single-json'];
  if(config.engine==='yt-dlp')args.push('--js-runtimes',`node:${process.execPath}`,'--check-formats');
  args.push('--format','bestaudio[ext=m4a][protocol=https]','--',`https://www.youtube.com/watch?v=${config.id}`);
  const {stdout}=await promisify(execFile)(config.extractor,args,{windowsHide:true,timeout:60000,maxBuffer:8_000_000});
  const data=JSON.parse(stdout);if(data.id!==config.id||data.is_drm||data.age_limit>17)throw Error('unavailable');
  url=data.url;result.format=String(data.format_id);result.codec=data.acodec;result.duration=data.duration;
 }else if(config.engine==='direct'){
  // Independently published MIT library; no Liner code or services.
  const {Innertube,Platform}=await import('youtubei.js');
  Platform.shim.eval=async(data,env)=>new vm.Script(`(function(){${data.output}\n})()`).runInNewContext({...env},{timeout:2000,contextCodeGeneration:{strings:false,wasm:false}});
  const client=await Innertube.create({enable_safety_mode:true,enable_session_cache:false});
  const info=await client.getInfo(config.id);
  if(info.playability_status?.status!=='OK')throw Error('unavailable');
  const format=info.chooseFormat({type:'audio',format:'mp4',quality:'best'});
  url=await format.decipher(client.session.player);result.format=String(format.itag);result.codec=format.mime_type;result.duration=info.basic_info.duration;
 }else throw Error('invalid_engine');
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||!parsed.hostname.endsWith('.googlevideo.com'))throw Error('invalid_media_host');
 result.resolved_ms=performance.now()-start;result.phase='probe';
 const response=await fetch(url,{headers:{Range:'bytes=0-65535'},signal:AbortSignal.timeout(20000),redirect:'error'});
 result.http_status=response.status;
 if(!response.ok)throw Error('media_http_'+response.status);
 const reader=response.body.getReader();let received=0;
 try{while(received<65536){const {done,value}=await reader.read();if(done)break;if(value.length&&result.first_audio_byte_ms===null)result.first_audio_byte_ms=performance.now()-start;received+=value.length;}}finally{await reader.cancel();}
 if(!received||!response.headers.get('content-type')?.startsWith('audio/'))throw Error('not_audio');
 result.bytes_received=received;result.probe_ms=performance.now()-start-result.resolved_ms;result.ok=true;result.phase='complete';
}catch(error){
 // Never write signed audio URLs, response bodies or credentials into reports.
 const message=String(error?.message||'');
 result.error=/media_http_\d+|unavailable|not_audio|invalid_\w+/.exec(message)?.[0]||(error?.killed?'timeout':error?.code==='ENOENT'?'missing_executable':/decipher|interpreter|evaluate/i.test(message)?'decipher_failed':/fetch|network|timed out/i.test(message)?'network_failed':'extraction_failed');
}finally{result.total_worker_ms=performance.now()-start;fs.writeFileSync(output,JSON.stringify(result));}
