import { useEffect, useState } from 'react';
export default function BrandLoading({ label, motion = true }: { label: string; entrance?: boolean; motion?: boolean }) {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { const media = matchMedia('(prefers-reduced-motion: reduce)'); const change = () => setReduced(media.matches); media.addEventListener('change', change); return () => media.removeEventListener('change', change); }, []);
  const src = reduced || !motion ? '/branding/logo-espiral.png' : '/branding/animacion-carga.gif';
  return <div className="brand-loading" role="status"><img src={src} alt="" /><span>{label}</span></div>;
}
