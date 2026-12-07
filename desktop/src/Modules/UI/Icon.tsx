import type { CSSProperties } from 'react';
export type IconName = 'download' | 'bell' | 'clock' | 'keyboard' | 'play' | 'pause' | 'next' | 'previous' | 'repeat' | 'shuffle' | 'heart' | 'search' | 'settings' | 'more' | 'plus' | 'expand' | 'close' | 'back' | 'library' | 'link' | 'music' | 'volume' | 'arrow' | 'home' | 'playlist' | 'lyrics' | 'minimize' | 'grid' | 'list';
const paths: Record<IconName, string> = {
 download:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',
 bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6',
 clock:'M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 keyboard:'M3 5h18v14H3zM6 9h1M10 9h1M14 9h1M18 9h1M6 12h1M10 12h1M14 12h1M18 12h1M7 16h10',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  playlist: 'M4 5h13M4 10h13M4 15h7M17 13v8M13 17h8',
  lyrics: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 8h10M7 12h7M7 16h9',
  minimize: 'M3 9h6V3M21 9h-6V3M3 15h6v6M21 15h-6v6',
  play: 'M8 5.5v13l11-6.5z', pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  next: 'M5 5.5v13L16 12zM18 5v14', previous: 'M19 5.5v13L8 12zM6 5v14',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  shuffle: 'M3 6h2c5 0 9 12 14 12h2M17 14l4 4-4 4M3 18h2c2 0 4-2 5-4M14 8c2-2 3-2 5-2h2M17 2l4 4-4 4',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z',
  search: 'M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  settings: 'M9 3h6l.6 2.4 2 .9 2.3-.7 3 5.2-1.8 1.7v2.3l1.8 1.7-3 5.2-2.3-.7-2 .9L15 24H9l-.6-2.1-2-.9-2.3.7-3-5.2 1.8-1.7v-2.3L1.1 10.8l3-5.2 2.3.7 2-.9L9 3zM16 13.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0', more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14', expand: 'M8 3H4a1 1 0 0 0-1 1v4M16 3h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4M21 16v4a1 1 0 0 1-1 1h-4', close: 'M6 6l12 12M6 18L18 6',
  back: 'M5 9l7 7 7-7', library: 'M4 4v16M9 4v16M14 5l5-1 3 15-5 1z',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3h3M20 16a3 3 0 1 1-3-3h3',
  volume: 'M11 4L6 8H3v8h3l5 4zM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14', arrow: 'M7 17L17 7M7 7h10v10',
};
export default function Icon({ name, filled = false, size = 22, style }: { name: IconName; filled?: boolean; size?: number; style?: CSSProperties }) {
  const solid = filled || name === 'play' || name === 'pause';
  return <svg className="icon" aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={name === 'more' ? 4 : 1.8} strokeLinecap="round" strokeLinejoin="round" style={style}><path d={paths[name]} /></svg>;
}
