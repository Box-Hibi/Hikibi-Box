import {t} from './i18n';
import { useEffect, useState } from 'react';
export default function BrandLoading({ label, entrance = false, motion = true }: { label: string; entrance?: boolean; motion?: boolean }) {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { const media = matchMedia('(prefers-reduced-motion: reduce)'); const change = () => setReduced(media.matches); media.addEventListener('change', change); return () => media.removeEventListener('change', change); }, []);
  const src = reduced || !motion ? '/branding/logo-espiral.png' : `/branding/animacion-${entrance ? 'entrada' : 'carga'}.gif`;
  return <div className={`brand-loading ${entrance ? 'entrance-art' : ''}`} role="status"><img src={src} alt="" /><span>{t(label)}</span></div>;
}
