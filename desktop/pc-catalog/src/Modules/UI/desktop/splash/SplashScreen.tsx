import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import "./splash-screen.css";

/* ========================================================================== */
/* API pública                                                                */
/* ========================================================================== */

export interface SplashScreenProps {
  /** Se llama una sola vez cuando la animación terminó y ya puedes desmontar el componente. */
  onComplete: () => void;
  /**
   * Elemento donde aterriza el logo (el logo de la barra lateral).
   * Debe ser el propio ícono, no su botón: se usa su tamaño y posición.
   * Alternativa a `targetRef`. Ejemplo: "#sidebar-logo"
   */
  targetSelector?: string;
  /** Igual que `targetSelector`, pero con una ref de React. Tiene prioridad. */
  targetRef?: RefObject<HTMLElement | null>;
  /** Color de fondo del splash. Debe coincidir con el fondo de la app. Por defecto "#000". */
  background?: string;
  /** Color de la línea y del logo. Por defecto "#ececec". */
  color?: string;
  /** Velocidad de reproducción (1 = normal, 2 = el doble de rápido). Por defecto 1. */
  speed?: number;
  /** Diámetro del logo en el centro, como fracción del lado menor de la ventana. Por defecto 0.3. */
  logoSize?: number;
  /** Oculta el elemento destino mientras dura la animación para que no se vea doble. Por defecto true. */
  hideTarget?: boolean;
  /** Permite saltar la primera parte con clic o Escape. Por defecto true. */
  skippable?: boolean;
  className?: string;
}

/** Duración de cada fase en segundos (a velocidad 1). Total ≈ 6.2 s. */
export const SPLASH_TIMING = { draw: 2.4, absorb: 1.2, thicken: 0.8, hold: 0.6, fly: 1.2 } as const;

/* ========================================================================== */
/* Geometría del logo (cuadrícula local de 200×200)                           */
/* ========================================================================== */

const LINE_W = 2.5;      // grosor de la línea (px)
const LOGO_W = 17;       // grosor del logo en la cuadrícula local
const LOGO_EXTENT = 177; // diámetro del logo en la cuadrícula local
const FALLBACK = { cx: 39, cy: 50, size: 28 }; // destino si no se encuentra el elemento

/** Espiral dibujada DESDE el extremo exterior (derecha) HACIA el centro. */
function buildSpiral() {
  const th1 = 6 * Math.PI + 0.25;
  const th0 = th1 - 2.55 * 2 * Math.PI;
  const r0 = 6;
  const r1 = 80;
  const k = (r1 - r0) / (th1 - th0);
  const a = r0 - k * th0;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 240; i++) {
    const th = th1 - ((th1 - th0) * i) / 240;
    const r = a + k * th;
    pts.push([100 + r * Math.cos(th), 100 + r * Math.sin(th)]);
  }
  return { d: "M" + pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("L"), first: pts[0] };
}
const SPIRAL = buildSpiral();
/** Trazado del logo (viewBox 0 0 200 200, trazo 17, extremos redondeados). Igual que assets/hikibi-logo.svg. */
export const HIKIBI_SPIRAL_PATH = SPIRAL.d;

/* ========================================================================== */
/* Utilidades                                                                 */
/* ========================================================================== */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Curva suave (Catmull-Rom → Bézier) que pasa por todos los puntos. */
function smooth(p: Array<[number, number]>): string {
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] || p2;
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

/** Muestra solo el tramo [a, b] (en unidades de longitud) de un trazado. */
function dash(path: SVGPathElement, a: number, b: number, total: number) {
  const len = b - a;
  path.style.visibility = len < 0.05 ? "hidden" : "visible";
  path.setAttribute("stroke-dasharray", `${Math.max(len, 0)} ${total * 2}`);
  path.setAttribute("stroke-dashoffset", String(-a));
}

interface Geo {
  W: number;
  H: number;
  s0: number; // escala del logo en el centro
  s1: number; // escala del logo en su destino
  sx: number; // centro del destino (px)
  sy: number;
  L1: number; // longitud de la línea que recorre la pantalla
  Ls: number; // longitud de la espiral
  t1: number;
  t2: number;
  t3: number;
  t4: number;
  t5: number;
}

/* ========================================================================== */
/* Componente                                                                 */
/* ========================================================================== */

export function SplashScreen(props: SplashScreenProps) {
  const { background = "#000", color = "#ececec", className } = props;

  // Siempre las últimas props, sin reiniciar la animación cuando cambian.
  const optsRef = useRef(props);
  optsRef.current = props;

  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const wGlowRef = useRef<SVGPathElement>(null);
  const wanderRef = useRef<SVGPathElement>(null);
  const logoRef = useRef<SVGGElement>(null);
  const sGlowRef = useRef<SVGPathElement>(null);
  const spiralRef = useRef<SVGPathElement>(null);
  const headRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const bg = bgRef.current;
    const svg = svgRef.current;
    const wGlow = wGlowRef.current;
    const wander = wanderRef.current;
    const logo = logoRef.current;
    const sGlow = sGlowRef.current;
    const spiral = spiralRef.current;
    const head = headRef.current;
    if (!root || !bg || !svg || !wGlow || !wander || !logo || !sGlow || !spiral || !head) return;

    const T = SPLASH_TIMING;
    let G: Geo;
    let raf = 0;
    let timer = 0;
    let done = false;
    let started = false;
    let t0 = 0; // se fija en el primer fotograma, con el mismo reloj que usa requestAnimationFrame
    let lastNow = 0;
    let speed = Math.max(0.25, optsRef.current.speed ?? 1);

    /* ---- Elemento destino ---- */
    let hiddenEl: HTMLElement | null = null;
    let prevVisibility = "";
    const findTarget = (): HTMLElement | null => {
      const o = optsRef.current;
      if (o.targetRef?.current) return o.targetRef.current;
      return o.targetSelector ? document.querySelector<HTMLElement>(o.targetSelector) : null;
    };
    const hideTarget = (el: HTMLElement | null) => {
      if (!el || hiddenEl || optsRef.current.hideTarget === false) return;
      hiddenEl = el;
      prevVisibility = el.style.visibility;
      el.style.visibility = "hidden";
    };
    const showTarget = () => {
      if (hiddenEl) hiddenEl.style.visibility = prevVisibility;
      hiddenEl = null;
    };

    /* ---- Geometría (se recalcula si cambia el tamaño de la ventana) ---- */
    const setup = () => {
      const o = optsRef.current;
      const W = window.innerWidth;
      const H = window.innerHeight;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

      const el = findTarget();
      const r = el ? el.getBoundingClientRect() : null;
      const ok = !!r && r.width > 0;
      const size = ok ? r!.width : FALLBACK.size;
      const sx = ok ? r!.left + r!.width / 2 : FALLBACK.cx;
      const sy = ok ? r!.top + r!.height / 2 : FALLBACK.cy;
      hideTarget(el);

      const s0 = (Math.min(W, H) * (o.logoSize ?? 0.3)) / LOGO_EXTENT;
      const s1 = size / 200;
      // Extremo exterior de la espiral, ya en pantalla
      const E: [number, number] = [W / 2 + (SPIRAL.first[0] - 100) * s0, H / 2 + (SPIRAL.first[1] - 100) * s0];
      const pts: Array<[number, number]> = [
        [-0.06 * W, 0.9 * H], [0.14 * W, 0.18 * H], [0.3 * W, 0.82 * H], [0.46 * W, 0.1 * H],
        [0.64 * W, 0.86 * H], [0.82 * W, 0.14 * H], [0.97 * W, 0.55 * H],
        [E[0] - 0.02 * W, Math.min(0.92 * H, E[1] + 0.3 * H)], E, // entra a la espiral subiendo
      ];
      const d = smooth(pts);
      wander.setAttribute("d", d);
      wGlow.setAttribute("d", d);

      const t1 = T.draw;
      const t2 = t1 + T.absorb;
      const t3 = t2 + T.thicken;
      const t4 = t3 + T.hold;
      G = { W, H, s0, s1, sx, sy, L1: wander.getTotalLength(), Ls: spiral.getTotalLength(), t1, t2, t3, t4, t5: t4 + T.fly };
    };

    /* ---- Un fotograma (solo toca atributos de unos pocos elementos) ---- */
    const frame = (t: number) => {
      const { W, H, s0, s1, L1, Ls, t1, t2, t4 } = G;

      // 1) la línea recorre toda la pantalla   2) su cola se enrolla en la espiral
      const draw = easeIO(clamp(t / t1));
      const ab = easeIO(clamp((t - t1) / T.absorb));
      dash(wander, ab * L1, draw * L1, L1);
      dash(wGlow, ab * L1, draw * L1, L1);
      dash(spiral, 0, ab * Ls, Ls);
      dash(sGlow, 0, ab * Ls, Ls);

      // punto luminoso en la punta
      let hx: number;
      let hy: number;
      if (t < t1) {
        const p = wander.getPointAtLength(draw * L1);
        hx = p.x;
        hy = p.y;
      } else {
        const p = spiral.getPointAtLength(Math.max(ab * Ls, 0.01));
        hx = W / 2 + (p.x - 100) * s0;
        hy = H / 2 + (p.y - 100) * s0;
      }
      head.setAttribute("cx", String(hx));
      head.setAttribute("cy", String(hy));
      head.style.opacity = String(t < t2 ? 1 : clamp(1 - (t - t2) / 0.3));

      // 3) de línea fina a logo
      const th = easeOut(clamp((t - t2) / T.thicken));
      const w = lerp(LINE_W / s0, LOGO_W, th);
      spiral.setAttribute("stroke-width", String(w));

      // 5) el logo se encoge y viaja a su lugar
      const f = easeIO(clamp((t - t4) / T.fly));
      const s = lerp(s0, s1, f);
      logo.setAttribute(
        "transform",
        `translate(${lerp(W / 2, G.sx, f)} ${lerp(H / 2, G.sy, f)}) scale(${s}) translate(-100 -100)`,
      );

      // resplandor barato: un trazo más ancho y translúcido (sin filtros)
      const glow = th * (1 - f);
      sGlow.setAttribute("stroke-width", String(w + 10));
      sGlow.style.opacity = String(0.22 * glow);

      // el fondo se desvanece mientras el logo viaja y revela la interfaz que ya está montada debajo
      bg.style.opacity = String(1 - easeIO(clamp((t - t4 - 0.05) / (T.fly * 0.9))));
    };

    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      frame(G.t5);
      showTarget(); // aparece el logo real…
      root.classList.add("hkb-splash--out"); // …mientras la capa se desvanece
      timer = window.setTimeout(() => optsRef.current.onComplete(), 180);
    };

    const loop = (now: number) => {
      if (!started) {
        started = true;
        t0 = now;
      }
      lastNow = now;
      const t = ((now - t0) / 1000) * speed;
      if (t >= G.t5) return finish();
      frame(t);
      raf = requestAnimationFrame(loop);
    };

    /** Salta directo al momento en que el logo ya está formado y empieza a viajar. */
    const skip = () => {
      if (done || optsRef.current.skippable === false) return;
      if (!started) return;
      if (((lastNow - t0) / 1000) * speed < G.t4) t0 = lastNow - (G.t4 / speed) * 1000;
    };

    const onResize = () => {
      if (!done) setup();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };

    /* ---- Arranque ---- */
    setup();
    frame(0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      finish(); // movimiento reducido: sin recorrido, solo un desvanecimiento
    } else {
      speed = Math.max(0.25, optsRef.current.speed ?? 1);
      raf = requestAnimationFrame(loop);
    }
    root.addEventListener("click", skip);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      root.removeEventListener("click", skip);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      showTarget();
    };
  }, []);

  const style = { "--hkb-splash-bg": background, "--hkb-splash-color": color } as CSSProperties;

  return (
    <div ref={rootRef} className={["hkb-splash", className].filter(Boolean).join(" ")} style={style} aria-hidden="true">
      <div ref={bgRef} className="hkb-splash__bg" />
      <svg ref={svgRef} className="hkb-splash__svg">
        <defs>
          <radialGradient id="hkb-splash-head">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path ref={wGlowRef} className="hkb-splash__stroke hkb-splash__wglow" strokeWidth={8} />
        <path ref={wanderRef} className="hkb-splash__stroke" strokeWidth={LINE_W} />
        <g ref={logoRef}>
          <path ref={sGlowRef} className="hkb-splash__stroke hkb-splash__sglow" d={SPIRAL.d} />
          <path ref={spiralRef} className="hkb-splash__stroke" d={SPIRAL.d} />
        </g>
        <circle ref={headRef} r={14} fill="url(#hkb-splash-head)" className="hkb-splash__head" />
      </svg>
    </div>
  );
}

export default SplashScreen;
