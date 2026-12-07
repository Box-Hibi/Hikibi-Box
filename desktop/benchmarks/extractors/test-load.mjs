import {spawnSync} from 'node:child_process';
if(process.argv[2]==='child'){
 const until=performance.now()+800;
 while(performance.now()<until) Math.sqrt(Math.random());
}else{
 const child=spawnSync(process.execPath,[import.meta.filename,'child'],{windowsHide:true});
 process.exitCode=child.status??1;
}
