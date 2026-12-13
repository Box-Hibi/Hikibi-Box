const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.join(process.env.USERPROFILE,'.gradle/caches/modules-2/files-2.1');
const dest='src-tauri/target/newpipe';
fs.mkdirSync(dest,{recursive:true});
for(const name of ['NewPipeExtractor-v0.27.1','nanojson-*','protobuf-javalite-4.36.2','okhttp-jvm-5.5.0','okio-jvm-3.18.2','kotlin-stdlib-2.4.21','jsoup-1.24.1','rhino-1.8.1','rhino-engine-1.8.1','jsr305-3.0.2']){
 const artifact=name.slice(0,name.lastIndexOf('-'));
 const f=fs.globSync('*/'+artifact+'/*/*/'+name+'.jar',{cwd:root})[0];
 if(!f)throw Error(name);
 fs.copyFileSync(path.join(root,f),path.join(dest,path.basename(f)));
}
// Audio-only fork of NewPipeExtractor v0.27.1, GPL-3.0. No related videos or live chat.
const source='src-tauri/target/YoutubeStreamExtractor.java';
if(!fs.existsSync(source))execFileSync('curl.exe',['-fsSL','https://raw.githubusercontent.com/TeamNewPipe/NewPipeExtractor/v0.27.1/extractor/src/main/java/org/schabi/newpipe/extractor/services/youtube/extractors/YoutubeStreamExtractor.java','-o',source]);
const java=fs.readFileSync(source,'utf8');
if(require('crypto').createHash('sha256').update(java).digest('hex')!=='b9ce3aba104fcaeed81300a6de2446ba9b5ff60037faeefaabb62bcbe9703f79')throw Error('Unexpected source');
const start=java.indexOf('final byte[] nextBody =',java.indexOf('public void onFetchPage'));
const end=java.indexOf('findLiveChatContinuation(nextResponse);',start);
if(start<0||end<start)throw Error('Unexpected extractor');
const fork=dest+'/YoutubeStreamExtractor.java';
fs.writeFileSync(fork,java.slice(0,start)+'// HiKibi PC: omit unrelated next and chat requests for audio-only extraction.'+java.slice(end+'findLiveChatContinuation(nextResponse);'.length));
execFileSync('javac',['--release','17','-cp',dest+'/*','-d',dest,'scripts/PipeProbe.java',fork],{stdio:'inherit'});
