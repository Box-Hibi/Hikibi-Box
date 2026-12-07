export type RepeatMode = 'off' | 'all' | 'one';
export type LyricLine = { time: number; text: string; words?: { time: number; text: string }[] };
/** Use real supplied timestamps only; never invent timing between anchors. */
export function karaokeWords(line:LyricLine,_nextTime?:number,_duration?:number):NonNullable<LyricLine['words']>{
 const words=line.words;
 if(!words?.length||words.map(w=>w.text).join('').trim()!==line.text.trim())return [];
 return words.every((w,i)=>Number.isFinite(w.time)&&w.time>=line.time&&(!i||w.time>=words[i-1].time))?words:[];
}
export function nextIndex(length: number, current: number, direction: -1 | 1, repeat: RepeatMode, shuffle: boolean, ended = false, random = Math.random): number | null {
  if (!length) return null;
  if (ended && repeat === 'one') return current;
  if (shuffle && length > 1) { const pick = Math.floor(random() * (length - 1)); return pick >= current ? pick + 1 : pick; }
  const next = current + direction;
  if (next >= 0 && next < length) return next;
  return repeat === 'all' || !ended ? (next + length) % length : null;
}
export function parseLrc(text: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const offset = Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
  const seconds = (match: RegExpMatchArray) => Number(match[1]) * 60 + Number(match[2]) + Number('0.' + (match[3] || '0'));
  for (const row of text.split(/\r?\n/)) {
    const content = row.replace(/\[[^\]]*\]/g, '').trim();
    const tags = [...content.matchAll(/<(\d+):(\d{2})(?:\.(\d{1,3}))?>/g)].filter(m => Number(m[2]) < 60);
    const words = tags.map((tag,i) => ({time: Math.max(0, seconds(tag) - offset), text: content.slice(tag.index! + tag[0].length, tags[i+1]?.index ?? content.length)})).filter(w => w.text.length);
    const clean = content.replace(/<\d+:\d{2}(?:\.\d{1,3})?>/g,'').trim() || '♪';
    for (const match of row.matchAll(/\[(\d+):(\d{2})(?:\.(\d{1,3}))?\]/g)) {
      if (Number(match[2]) < 60) lines.push({time: Math.max(0, seconds(match) - offset), text: clean, ...(words.length && words.every((w,i) => !i || w.time >= words[i-1].time) ? {words} : {})});
    }
  }
  return lines.sort((a,b) => a.time - b.time);
}
export function validateStream(raw: string) {
  const url = new URL(raw.trim());
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Usa un enlace HTTPS directo, sin credenciales.');
  const format = url.pathname.split('.').pop()?.toLowerCase();
  if (!['ogg', 'opus', 'm4a'].includes(format ?? '')) throw new Error('El enlace debe apuntar a un archivo .ogg, .opus o .m4a.');
  return { url: url.href, format: format as 'ogg' | 'opus' | 'm4a' };
}
