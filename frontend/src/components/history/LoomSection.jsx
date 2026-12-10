import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import Icon from '../Icon.jsx';
import { TitleText } from '../ScreenIntro.jsx';
import { BTN_INK_MD, TITLE_SCREEN } from '../uiStyles.js';
import { consumeHistoryReturn, markHistoryReturn } from '../../utils/historyReturn.js';

// "Lo que el rio tejio": portada de la historia del Bajo Cauca en el inicio (entre "El hilo del tiempo" y la
// invitacion final). Un telar en SVG: hilos de urdimbre de la paleta bajan del travesaño, convergen en un tejido
// central y se abren hacia el de abajo. Al entrar en pantalla los hilos se dibujan (pathLength); al pasar el
// cursor o el foco por "Recorrer la historia" se tensan (se enderezan con un muelle que los deja vibrar).
// Con movimiento reducido el dibujo queda quieto y completo. Fondo crema solido, sin degradados.
// Lleva a #historia; al volver (marca de utils/historyReturn.js) la seccion se pone a la vista.

const PALETTE = ['#173f36', '#75b79b', '#d4a843', '#b8502b', '#1d8fa3', '#8a4f7d'];
const W = 520;
const TOP = 30;
const BOTTOM = 370;
const CLOTH = { x: 196, w: 128, top: 150, bottom: 250 };
const COUNT = 12;
const WEFT_ROWS = 8;

const warp = Array.from({ length: COUNT }, (_, i) => {
  const xt = 40 + (i * (W - 80)) / (COUNT - 1);
  const xc = CLOTH.x + (i * CLOTH.w) / (COUNT - 1);
  // Suelto: curvas en S. Tenso: lineas rectas (puntos de control sobre la recta), mismo numero de comandos para
  // que framer-motion pueda interpolar `d`.
  const relaxed = `M${xt} ${TOP} C${xt} 96 ${xc} 104 ${xc} ${CLOTH.top} L${xc} ${CLOTH.bottom} C${xc} 296 ${xt} 304 ${xt} ${BOTTOM}`;
  const tense = `M${xt} ${TOP} C${(2 * xt + xc) / 3} 70 ${(xt + 2 * xc) / 3} 110 ${xc} ${CLOTH.top} L${xc} ${CLOTH.bottom} C${(2 * xc + xt) / 3} 290 ${(xc + 2 * xt) / 3} 330 ${xt} ${BOTTOM}`;
  return { xt, xc, relaxed, tense, color: PALETTE[i % PALETTE.length] };
});
const weftY = Array.from({ length: WEFT_ROWS }, (_, r) => CLOTH.top + 8 + (r * (CLOTH.bottom - CLOTH.top - 16)) / (WEFT_ROWS - 1));

function Loom({ tense, className }) {
  const ref = useRef(null);
  const reduceMotion = useReducedMotion();
  const inView = useInView(ref, { once: true, margin: '0px 0px -15% 0px' });
  const drawn = reduceMotion || inView;
  const draw = (delay, duration = 0.9) => (reduceMotion
    ? { initial: false }
    : { initial: { pathLength: 0 }, animate: { pathLength: drawn ? 1 : 0 }, transition: { pathLength: { duration, delay, ease: [0.22, 1, 0.36, 1] } } });
  return (
    <svg ref={ref} viewBox={`0 0 ${W} 400`} className={className} aria-hidden="true" focusable="false">
      {/* Travesaños del telar */}
      <rect x="20" y="14" width={W - 40} height="16" rx="8" fill="#173f36" />
      <rect x="20" y={BOTTOM} width={W - 40} height="16" rx="8" fill="#173f36" />
      {/* Trama del tejido central (debajo de la urdimbre) */}
      {weftY.map((y, r) => (
        <motion.path key={`t-${y}`} d={`M${CLOTH.x - 10} ${y} H${CLOTH.x + CLOTH.w + 10}`} stroke={PALETTE[(r + 2) % PALETTE.length]} strokeWidth="6" strokeLinecap="round" fill="none"
          {...draw(0.7 + r * 0.06, 0.5)} />
      ))}
      {/* Urdimbre: se dibuja al entrar y se tensa con el boton */}
      {warp.map(({ relaxed, tense: straight, color }, i) => (
        <motion.path key={`u-${i}`} stroke={color} strokeWidth="3" strokeLinecap="round" fill="none"
          d={relaxed}
          {...(reduceMotion
            ? { initial: false }
            : {
              initial: { pathLength: 0, d: relaxed },
              animate: { pathLength: drawn ? 1 : 0, d: tense ? straight : relaxed },
              transition: {
                pathLength: { duration: 1.1, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] },
                d: { type: 'spring', stiffness: 420, damping: tense ? 7 : 14, delay: (i % 4) * 0.02 },
              },
            })} />
      ))}
      {/* Puntadas de trama por encima de la urdimbre (una si, una no): el cruce que hace que se vea tejido */}
      {weftY.map((y, r) => warp.map(({ xc }, i) => ((r + i) % 2 === 0 ? (
        <motion.path key={`p-${r}-${i}`} d={`M${xc - 4} ${y} H${xc + 4}`} stroke={PALETTE[(r + 2) % PALETTE.length]} strokeWidth="6" strokeLinecap="round" fill="none"
          {...(reduceMotion ? {} : { initial: { opacity: 0 }, animate: { opacity: drawn ? 1 : 0 }, transition: { duration: 0.3, delay: 1.2 + r * 0.05 } })} />
      ) : null)))}
    </svg>
  );
}

export default function LoomSection() {
  const sectionRef = useRef(null);
  const [tense, setTense] = useState(false);

  useEffect(() => {
    if (consumeHistoryReturn()) sectionRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  const on = () => setTense(true);
  const off = () => setTense(false);

  return (
    <section id="historia-entrada" ref={sectionRef} aria-labelledby="historia-entrada-titulo"
      className="mx-[4vw] mt-[60px] scroll-mt-24 overflow-hidden rounded-[40px] bg-cream py-[80px] px-[6vw] text-ink max800:py-[56px] max480:px-5">
      <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-center gap-12 max900:grid-cols-[minmax(0,1fr)] max900:gap-6">
        <div className="max900:order-2">
          <p className="mt-0 mb-[18px] text-[11px] font-extrabold uppercase tracking-[.18em] text-[#4a5a53]">Memoria del territorio</p>
          <h2 id="historia-entrada-titulo" className={TITLE_SCREEN}><TitleText title="Lo que el río {tejió}" color="#a44727" /></h2>
          <p className="mt-5 mb-8 max-w-[460px] text-[17px] leading-[1.6] text-[#3f514a]">
            Seis municipios, dos ríos y siglos de historia: un recorrido por la memoria del Bajo Cauca, desde los primeros pueblos hasta hoy.
          </p>
          <a href="#historia" className={`${BTN_INK_MD} gap-2`} onClick={markHistoryReturn}
            onMouseEnter={on} onMouseLeave={off} onFocus={on} onBlur={off} data-recorrer-historia>
            Recorrer la historia <Icon name="arrow-right" className="size-4" />
          </a>
        </div>
        <Loom tense={tense} className="h-auto w-full max-w-[560px] justify-self-center max900:order-1 max900:max-h-[230px] max480:max-h-[190px]" />
      </div>
    </section>
  );
}
