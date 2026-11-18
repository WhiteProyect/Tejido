import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { poseSrc } from './hiloLook.js';

// Lanzador flotante de Hilo: capsula "Habla con Hilo" a la izquierda y a la base de Hilo, y el susurro ARRIBA
// de Hilo (globo crema con borde dorado y cola hacia abajo apuntando a Hilo), anclado al borde derecho del
// lanzador sin salirse de la pantalla. El susurro entra subiendo desde Hilo con un leve escalado y sale igual
// (con movimiento reducido, solo fundido). Hilo crece con la pantalla (alto x ancho ~1.2:1):
//   <= 600 px: 96 x 80 · 601-1023: 120 x 99 · 1024-1279: 136 x 112 · >= 1280: 150 x 124.
// La cola del globo apunta al centro de Hilo en cada tamaño.
const HILO_SIZE = 'h-[96px] w-[80px] min-[601px]:h-[120px] min-[601px]:w-[99px] min-[1024px]:h-[136px] min-[1024px]:w-[112px] min-[1280px]:h-[150px] min-[1280px]:w-[124px]';
const TAIL_RIGHT = 'right-[33px] min-[601px]:right-[43px] min-[1024px]:right-[49px] min-[1280px]:right-[55px]';

export default function HiloLauncher({ pose, message, whisperShown, onHideWhisper, onOpen, onPreload, launcherRef }) {
  const reduce = useReducedMotion();
  const whisperMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
      initial: { opacity: 0, y: 12, scale: 0.9 },
      animate: { opacity: 1, y: 0, scale: 1 },
      exit: { opacity: 0, y: 8, scale: 0.94 },
      transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
    };
  return (
    <div className="relative flex items-end" data-hilo-lanzador>
      <AnimatePresence>
        {whisperShown && (
          <motion.button
            key="susurro"
            type="button"
            className="absolute right-0 bottom-full mb-3 w-max max-w-[min(250px,calc(100vw-34px))] origin-bottom-right cursor-pointer rounded-[20px] border-[1.5px] border-gold bg-[#fffdf8] py-3 px-4 text-left font-display text-[14px] italic leading-[1.35] text-ink [box-shadow:0_14px_34px_rgba(23,58,49,.16)] max600:max-w-[min(250px,calc(100vw-16px))]"
            onClick={onHideWhisper}
            aria-label={`Hilo dice: ${message}. Tocar para ocultar`}
            data-hilo-susurro
            {...whisperMotion}
          >
            {message}
            {/* Cola hacia abajo, al centro de Hilo */}
            <span aria-hidden="true" className={`absolute -bottom-[8px] size-3.5 rotate-45 border-r-[1.5px] border-b-[1.5px] border-gold bg-[#fffdf8] ${TAIL_RIGHT}`} />
          </motion.button>
        )}
      </AnimatePresence>
      <button
        ref={launcherRef}
        className="group flex cursor-pointer items-end border-0 bg-transparent p-0"
        type="button"
        onClick={onOpen}
        onPointerEnter={onPreload}
        onFocus={onPreload}
        aria-label="Hablar con Hilo, guía de Caucasia"
      >
        <span className="mb-2 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-ink py-2.5 pr-5 pl-4 text-[13px] font-bold text-white [box-shadow:0_10px_24px_rgba(23,58,49,.28)] transition-colors duration-200 group-hover:bg-ink-deep">
          <span className="relative flex size-2.5" aria-hidden="true">
            <span className="absolute inset-0 rounded-full bg-river opacity-60 motion-safe:animate-ping" />
            <span className="relative size-2.5 rounded-full bg-river" />
          </span>
          Habla con Hilo<span className="text-white/70 max600:hidden">· Guía de Caucasia</span>
        </span>
        <img
          className={`relative z-1 -ml-4 object-contain [filter:drop-shadow(0_8px_10px_rgba(23,58,49,.2))] motion-safe:animate-[hilo-float_3.4s_ease-in-out_infinite] max600:-ml-3 ${HILO_SIZE}`}
          src={poseSrc(pose)}
          alt=""
          aria-hidden="true"
          data-hilo-figura
        />
      </button>
    </div>
  );
}
