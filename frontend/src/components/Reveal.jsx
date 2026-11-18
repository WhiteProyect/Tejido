import { useLayoutEffect, useRef } from 'react';
import { animate, inView, useReducedMotion } from 'framer-motion';

// Aparicion al hacer scroll, comun a las pantallas publicas (sistema de diseño): sube 16 px y aparece en 450 ms
// la primera vez que entra en pantalla (80 px antes del borde inferior). Los elementos que entran en el mismo
// cuadro (una fila de tarjetas) se escalonan 60 ms en orden, con tope de 8 pasos: el escalon cuenta desde el
// primero que entra, no desde el principio de la lista (la tarjeta 12 no espera 700 ms).
// - Lo que ya se ve al cargar la pantalla no se anima: se mide su posicion antes de pintar.
// - Con movimiento reducido no hace nada.
// - Anima con framer-motion el propio elemento y al terminar quita los estilos en linea: no interfiere con la
//   transicion entre pantallas de App.jsx (que mueve el contenedor de la pantalla) ni con los `translate` de los
//   hover de las tarjetas.
export const REVEAL = { rise: 16, duration: 0.45, stagger: 0.06, maxSteps: 8, bottomMargin: 80 };
const EASE = [0.22, 1, 0.36, 1];

let batch = [];
function enqueue(start) {
  batch.push(start);
  if (batch.length > 1) return;
  requestAnimationFrame(() => {
    const current = batch;
    batch = [];
    current.forEach((run, step) => run(Math.min(step, REVEAL.maxSteps - 1) * REVEAL.stagger));
  });
}

export function useReveal(ref) {
  const reduceMotion = useReducedMotion();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduceMotion) return undefined;
    if (el.getBoundingClientRect().top < window.innerHeight - REVEAL.bottomMargin) return undefined;
    el.style.opacity = '0';
    el.style.transform = `translateY(${REVEAL.rise}px)`;
    let controls = null;
    let alive = true;
    const clear = () => { el.style.opacity = ''; el.style.transform = ''; };
    const stop = inView(el, () => {
      enqueue((delay) => {
        if (!alive) return;
        controls = animate(el, { opacity: [0, 1], y: [REVEAL.rise, 0] }, { duration: REVEAL.duration, delay, ease: EASE });
        controls.then(() => { if (alive) clear(); });
      });
    }, { margin: `0px 0px -${REVEAL.bottomMargin}px 0px` });
    return () => { alive = false; stop(); controls?.stop(); clear(); };
  }, [ref, reduceMotion]);
}

export default function Reveal({ as: Tag = 'div', children, ...rest }) {
  const ref = useRef(null);
  useReveal(ref);
  return <Tag ref={ref} {...rest} data-reveal>{children}</Tag>;
}
