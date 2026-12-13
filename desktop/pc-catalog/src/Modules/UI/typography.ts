import '@fontsource/outfit/latin-400.css';
import '@fontsource/outfit/latin-600.css';
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/unifrakturcook/latin-700.css';

export const fonts = {
  system: { label: 'Clásica · Sistema', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  outfit: { label: 'Moderna · Outfit', family: 'Outfit, sans-serif' },
  space: { label: 'Futurista · Space Grotesk', family: '"Space Grotesk", sans-serif' },
  editorial: { label: 'Elegante · Cormorant', family: '"Cormorant Garamond", Georgia, serif' },
  gothic: { label: 'Gótica · UnifrakturCook', family: 'UnifrakturCook, Georgia, serif' },
} as const;
export type FontChoice = keyof typeof fonts;
export function validFont(value: unknown): FontChoice { return typeof value === 'string' && Object.hasOwn(fonts, value) ? value as FontChoice : 'outfit'; }
