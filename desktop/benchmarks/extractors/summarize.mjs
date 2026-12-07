import fs from 'node:fs';
import path from 'node:path';
const file=process.argv[2];const rows=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const median=values=>{const v=values.filter(Number.isFinite).sort((a,b)=>a-b);return v.length?v.length%2?v[v.length>>1]:(v[v.length/2-1]+v[v.length/2])/2:null;};
const paired=rows.filter(r=>r.result.ok&&!r.measurement.timeout&&rows.some(s=>s.engine!==r.engine&&s.id===r.id&&s.repeat===r.repeat&&s.result.ok&&!s.measurement.timeout&&s.result.format===r.result.format));
const summary={scope:'Extraction and first audio bytes only; no decoding, player UI or proof of causality.',mode:'New process per trial; OS and network caches are not cleared.',paired_trials:paired.length/2,engines:[...new Set(rows.map(r=>r.engine))].map(engine=>{
 const all=rows.filter(r=>r.engine===engine),good=paired.filter(r=>r.engine===engine);
 return {engine,attempts:all.length,successful:all.filter(r=>r.result.ok).length,comparable:good.length,median_cpu_seconds:median(good.map(r=>r.measurement.cpu_seconds)),median_peak_cpu_percent:median(good.map(r=>r.measurement.peak_cpu_machine_percent)),median_resolve_ms:median(good.map(r=>r.result.resolved_ms)),median_first_audio_byte_ms:median(good.map(r=>r.result.first_audio_byte_ms)),errors:all.filter(r=>!r.result.ok).map(r=>({id:r.id,error:r.result.error}))};
})};
fs.writeFileSync(path.join(path.dirname(file),'summary.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
