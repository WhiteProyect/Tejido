import { motion, useReducedMotion } from 'framer-motion';
import Icon from '../Icon.jsx';
import { REST_POSE, poseSrc } from './hiloLook.js';

// Fase 1 del panel de Hilo (lo primero que se ve al abrirlo): el saludo por la hora en un globo arriba de Hilo,
// grande y al centro en pose de saludo, con arcos decorativos tenues detras (lineas punteadas y hebras
// onduladas de la paleta; sin degradados) y el boton para entrar al anillo (Fase 2).
// compact (pantallas bajas o teclado abierto): Hilo y los arcos se reducen para dejar sitio.
export default function HiloWelcome({ greeting, onEnterRing, compact = false }) {
  const reduce = useReducedMotion();
  const rise = (delay) => (reduce ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, delay, ease: [0.22, 1, 0.36, 1] } });
  return (
    <div className="relative grid justify-items-center px-2 pt-3 pb-1" data-hilo-bienvenida>
      {/* Arcos decorativos detras de Hilo */}
      <svg viewBox="0 0 400 300" className="pointer-events-none absolute inset-x-0 top-6 mx-auto w-full max-w-[420px]" aria-hidden="true" focusable="false">
        <path d="M60 250 A 140 140 0 0 1 340 250" fill="none" stroke="#1d8fa3" strokeOpacity=".28" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
        <path d="M86 250 A 114 114 0 0 1 314 250" fill="none" stroke="#d4a843" strokeOpacity=".42" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" />
        <path d="M34 238 C 70 150, 120 96, 200 92 S 330 150, 366 238" fill="none" stroke="#d85b36" strokeOpacity=".2" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M48 252 C 92 176, 132 128, 200 122 S 312 178, 352 252" fill="none" stroke="#173f36" strokeOpacity=".14" strokeWidth="2" strokeLinecap="round" />
        <path d="M22 210 Q 60 196 80 214 T 130 212" fill="none" stroke="#d4a843" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
        <path d="M270 212 Q 300 194 326 214 T 380 206" fill="none" stroke="#1d8fa3" strokeOpacity=".3" strokeWidth="2" strokeLinecap="round" />
      </svg>

      <motion.p className="relative z-[1] m-0 max-w-[300px] rounded-[18px] border-[1.5px] border-gold bg-[#fffdf8] py-2.5 px-4 text-center font-display text-[14px] italic leading-[1.35] text-ink [box-shadow:0_12px_26px_rgba(23,58,49,.12)]"
        data-hilo-saludo {...rise(0.05)}>
        {greeting}
        <span aria-hidden="true" className="absolute -bottom-[8px] left-1/2 size-3.5 -translate-x-1/2 rotate-45 border-r-[1.5px] border-b-[1.5px] border-gold bg-[#fffdf8]" />
      </motion.p>

      <motion.img src={poseSrc(REST_POSE)} alt="Hilo, guía de TEJIDO" data-hilo-pose={REST_POSE}
        className={`relative z-[1] mt-3 object-contain [filter:drop-shadow(0_10px_12px_rgba(23,58,49,.18))] motion-safe:animate-[hilo-float_3.4s_ease-in-out_infinite] ${compact ? 'h-[96px] w-[80px]' : 'h-[200px] w-[166px] max600:h-[176px] max600:w-[146px]'}`}
        {...rise(0.1)} />

      <motion.button type="button" onClick={onEnterRing} data-entrar-anillo
        className="relative z-[1] mt-3 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-0 bg-[#173f36] py-3 px-6 font-sans text-[15px] font-bold text-white [box-shadow:0_12px_24px_rgba(23,58,49,.22)] transition-colors duration-200 hover:bg-ink-deep focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ink"
        {...rise(0.16)}>
        Entrar a navegación circular <Icon name="arrow-right" className="size-4" strokeWidth={2} />
      </motion.button>
    </div>
  );
}
