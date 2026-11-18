import { useEffect, useId, useRef, useState } from 'react';
import { motion, useAnimationControls, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import Icon from '../Icon.jsx';
import { POSE_BY_NODE, REST_POSE, poseSrc } from './hiloLook.js';

// Fase 2 del panel de Hilo: anillo cerrado de 360° hecho de cuatro hebras trenzadas (rio, terracota, tinta y
// dorado: guiones desfasados que se cruzan como cuerda), con Hilo al centro y cuatro nudos-destino a las 10, 2,
// 8 y 4 en punto, cada uno con su titulo curvo por fuera (<textPath>, decorativo). Todo en un viewBox de 420
// que escala con el contenedor (aspect-square).
// - Entrada: el anillo se teje (mascara con pathLength 0 -> 1, 450 ms) y los nudos brotan escalonados con
//   efecto elastico. En reposo, las hebras corren (stroke-dashoffset, 14 s) y la textura gira despacio; los
//   nudos, los textos y Hilo no giran.
// - Nudo activo (hover, foco o toque): crece, anillo exterior dorado que late, el texto gana grosor, Hilo cambia
//   de pose (POSE_BY_NODE) y una hebra dorada sale de su mano hasta el nudo (curva Bezier con resorte).
// - Clic o Enter: la cuerda se contrae (0.94 -> 1.08), el nudo destella y se navega a los 250 ms.
// Con movimiento reducido: sin giro, sin guiones animados, sin resorte ni elasticos (la hebra salta al nudo);
// los cambios de pose se mantienen y se navega directo.
const SIZE = 420;
const C = SIZE / 2;
const R = 122;
const STRANDS = [
  { color: '#1d8fa3', dr: -4.5, offset: 0 },
  { color: '#d85b36', dr: -1.5, offset: 7 },
  { color: '#173f36', dr: 1.5, offset: 14 },
  { color: '#d4a843', dr: 4.5, offset: 21 },
];
// Mano de Hilo (punto de salida de la hebra dorada), en unidades del viewBox.
const HAND = { x: 238, y: 200 };
const point = (deg, r) => ({ x: C + r * Math.cos((deg * Math.PI) / 180), y: C + r * Math.sin((deg * Math.PI) / 180) });
export const clockAngle = (hour) => hour * 30 - 90;

// Arco para el titulo curvo: arriba se recorre en sentido horario (las letras miran hacia fuera); abajo, en
// sentido antihorario (asi se lee de izquierda a derecha y queda por fuera del anillo).
function labelArc(deg) {
  const top = Math.sin((deg * Math.PI) / 180) < 0;
  const r = top ? 168 : 183;
  const from = point(top ? deg - 42 : deg + 42, r);
  const to = point(top ? deg + 42 : deg - 42, r);
  return `M ${from.x.toFixed(2)} ${from.y.toFixed(2)} A ${r} ${r} 0 0 ${top ? 1 : 0} ${to.x.toFixed(2)} ${to.y.toFixed(2)}`;
}

function Strand({ d, active, reduce }) {
  const target = active ? { x: active.x, y: active.y } : HAND;
  const springOptions = { stiffness: 260, damping: 20 };
  const x = useSpring(target.x, springOptions);
  const y = useSpring(target.y, springOptions);
  useEffect(() => {
    if (reduce) { x.jump(target.x); y.jump(target.y); return; }
    x.set(target.x);
    y.set(target.y);
  }, [target.x, target.y, reduce]); // eslint-disable-line react-hooks/exhaustive-deps
  const path = useTransform([x, y], ([tx, ty]) => {
    const cx = (HAND.x + tx) / 2;
    const cy = Math.min(HAND.y, ty) - 34;
    return `M ${HAND.x} ${HAND.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
  });
  return (
    <motion.path d={path} fill="none" stroke="#d4a843" strokeWidth="3" strokeLinecap="round" data-hebra-dorada={d || undefined}
      initial={false} animate={{ opacity: active ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.18 }} />
  );
}

export default function HiloRing({ nodes, onGo }) {
  const reduce = useReducedMotion();
  const id = useId().replace(/:/g, '');
  const [active, setActive] = useState(null);
  const [flash, setFlash] = useState(null);
  const leaving = useRef(false);
  const timer = useRef(null);
  const rope = useAnimationControls();
  useEffect(() => () => clearTimeout(timer.current), []);

  const activeNode = nodes.find((node) => node.key === active);
  const activePoint = activeNode ? point(clockAngle(activeNode.clock), R) : null;
  const pose = activeNode ? POSE_BY_NODE[activeNode.key] : REST_POSE;

  function go(node) {
    if (leaving.current) return;
    setActive(node.key);
    if (reduce) { onGo(node); return; }
    leaving.current = true;
    setFlash(node.key);
    rope.start({ scale: [1, 0.94, 1.08, 1], transition: { duration: 0.3, times: [0, 0.35, 0.75, 1], ease: 'easeOut' } });
    timer.current = setTimeout(() => onGo(node), 250);
  }

  const knotsVariants = { show: { transition: { staggerChildren: reduce ? 0 : 0.08, delayChildren: reduce ? 0 : 0.35 } } };
  const knotVariant = reduce
    ? { hidden: { opacity: 1, scale: 1 }, show: { opacity: 1, scale: 1 } }
    : { hidden: { opacity: 0, scale: 0 }, show: { opacity: 1, scale: [0, 1.12, 1], transition: { duration: 0.42, times: [0, 0.65, 1], ease: 'easeOut' } } };

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[420px]" data-hilo-anillo data-nudo-activo={active || ''}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
        <defs>
          <mask id={`${id}-tejer`}>
            {/* Se teje desde las 12 en punto: el anillo aparece a medida que la mascara recorre la vuelta. */}
            <motion.circle cx={C} cy={C} r={R} fill="none" stroke="#fff" strokeWidth="34" transform={`rotate(-90 ${C} ${C})`}
              initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }} />
          </mask>
          {nodes.map((node) => <path key={node.key} id={`${id}-arco-${node.key}`} d={labelArc(clockAngle(node.clock))} fill="none" />)}
        </defs>

        <motion.g animate={rope} style={{ transformOrigin: `${C}px ${C}px` }}>
          <g mask={`url(#${id}-tejer)`}>
            <circle cx={C} cy={C} r={R} fill="none" stroke="#efe4cf" strokeWidth="16" />
            <g className="motion-safe:animate-[hilo-ring-spin_120s_linear_infinite]" style={{ transformOrigin: `${C}px ${C}px`, transformBox: 'view-box' }}>
              {STRANDS.map((strand) => (
                <circle key={strand.color} cx={C} cy={C} r={R + strand.dr} fill="none" stroke={strand.color} strokeWidth="3.4" strokeLinecap="round"
                  strokeDasharray="16 12" style={{ '--offset': `${strand.offset}px`, strokeDashoffset: `${strand.offset}px` }}
                  className="motion-safe:animate-[hilo-strand_14s_linear_infinite]" data-hebra={strand.color} />
              ))}
            </g>
          </g>
        </motion.g>

        <Strand d={active} active={activePoint} reduce={reduce} />

        {nodes.map((node) => (
          <text key={node.key} fontSize="15" fontWeight={active === node.key ? 800 : 700} fill={node.text} letterSpacing=".2" data-titulo-curvo={node.key}
            style={{ transition: 'font-weight .15s' }}>
            <textPath href={`#${id}-arco-${node.key}`} startOffset="50%" textAnchor="middle">{node.label}</textPath>
          </text>
        ))}
      </svg>

      {/* Hilo al centro: cambia de pose al instante (las poses se precargan al abrir el panel). */}
      <img src={poseSrc(pose)} alt="" aria-hidden="true" data-hilo-pose={pose}
        className="pointer-events-none absolute top-1/2 left-1/2 h-[42%] w-[36%] -translate-x-1/2 -translate-y-[46%] object-contain [filter:drop-shadow(0_10px_12px_rgba(23,58,49,.18))]" />

      <motion.ul className="m-0 list-none p-0" initial="hidden" animate="show" variants={knotsVariants}>
        {nodes.map((node) => {
          const p = point(clockAngle(node.clock), R);
          const on = active === node.key;
          return (
            <motion.li key={node.key} variants={knotVariant} className="absolute size-[12%]"
              style={{ left: `${(p.x / SIZE) * 100}%`, top: `${(p.y / SIZE) * 100}%`, translate: '-50% -50%' }}>
              <motion.button
                type="button"
                className="relative grid size-full cursor-pointer place-items-center rounded-full border-2 bg-[#fffdf8] p-0 [box-shadow:0_8px_18px_rgba(23,58,49,.14)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                style={{ borderColor: node.color, color: node.text }}
                aria-label={`${node.label}. ${node.sub}`}
                data-nudo={node.key}
                animate={{ scale: on ? 1.15 : 1 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 18 }}
                onPointerEnter={() => setActive(node.key)}
                onPointerLeave={(event) => { if (event.pointerType === 'mouse' && !leaving.current) setActive(null); }}
                onFocus={() => setActive(node.key)}
                onBlur={() => { if (!leaving.current) setActive(null); }}
                onClick={() => go(node)}
              >
                {on && <span aria-hidden="true" className="absolute -inset-[6px] rounded-full border-[3px] border-[#f4b942] motion-safe:animate-[hilo-knot-pulse_1.2s_ease-in-out_infinite]" data-anillo-activo />}
                {flash === node.key && !reduce && (
                  <motion.span aria-hidden="true" className="absolute inset-0 rounded-full bg-[#f4b942]" initial={{ opacity: 0.9, scale: 1 }} animate={{ opacity: 0, scale: 1.9 }} transition={{ duration: 0.35 }} />
                )}
                <Icon name={node.icon} className="relative size-[48%]" strokeWidth={1.8} />
              </motion.button>
            </motion.li>
          );
        })}
      </motion.ul>
    </div>
  );
}
