import { Bone } from '../Skeleton.jsx';
import { motion, useReducedMotion } from 'framer-motion';
import { COVER_EASE, entranceDelays } from './MunicipalityCover.jsx';
import { factRows, useMunicipalityFacts } from '../../utils/municipalityFacts.js';

// Modulos 2 y 3: datos rapidos (una sola tarjeta, cuatro datos con su barra de color fija) y memoria
// y esencia local. Los datos rapidos vienen de GET /api/municipalities/{slug}/facts (Wikidata y Open-Meteo,
// utils/municipalityFacts.js): mientras llegan, esqueletos del mismo alto; un dato ausente no se pinta ni
// deja hueco y, sin ninguno, la seccion no se muestra. Cada dato lleva su fuente real.
// Los datos rapidos entran despues de la portada (misma cascada, ver MunicipalityCover).
const FACTS = {
  location: ['Ubicación', '#1d8fa3'],
  altitudeClimate: ['Altitud / clima', '#d4a843'],
  population: ['Población', '#88c5a4'],
  founded: ['Fundación', '#c85a32'],
};
// Rio #1d8fa3 solo da 3.81:1 como texto sobre blanco: la etiqueta usa el tono ajustado (4.75:1).
const RIVER_TEXT = '#1a7e8f';
const CARD = 'rounded-2xl border border-[#ddd5c7] bg-white p-6 max600:p-5';
const GRID = 'm-0 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4';

export function QuickFacts({ municipality, viaMorph = false }) {
  const reduceMotion = useReducedMotion();
  const { status, facts } = useMunicipalityFacts(municipality.slug);
  const rows = factRows(facts);
  if (status === 'ready' && rows.length === 0) return null;
  const entrance = reduceMotion ? {} : {
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.32, delay: entranceDelays(viaMorph).facts, ease: COVER_EASE },
  };
  return (
    <motion.section aria-labelledby="municipio-datos" aria-busy={status === 'loading'} className={CARD} data-datos-rapidos={status} {...entrance}>
      <h2 id="municipio-datos" className="sr-only">Datos rápidos de {municipality.name}</h2>
      {status === 'loading' ? (
        <div className={GRID} aria-hidden="true">
          {Object.entries(FACTS).map(([key, [, color]]) => (
            <div key={key} className="min-w-0 border-l-4 pl-4" style={{ borderLeftColor: color }} data-esqueleto-dato>
              <Bone className="h-[13px] w-20" />
              <Bone className="mt-2.5 h-[18px] w-[85%]" />
              {/* En movil los valores ocupan dos lineas: el esqueleto tambien, para no saltar al llegar. */}
              <Bone className="mt-1 hidden h-[16px] w-[55%] max600:block" />
              <Bone className="mt-2 h-[14px] w-[60%]" />
              <Bone className="mt-2 h-[12px] w-24" />
            </div>
          ))}
        </div>
      ) : (
        <dl className={GRID}>
          {rows.map((row) => {
            const [label, color] = FACTS[row.key];
            return (
              <div key={row.key} className="min-w-0 border-l-4 pl-4" style={{ borderLeftColor: color }} data-dato={row.key}>
                <dt className="text-[11px] font-bold uppercase tracking-[.14em] text-[#53645c]">{label}</dt>
                <dd className="mt-1.5 mb-0 ml-0 text-[17px] font-bold leading-[1.35] text-ink break-words max480:text-[15px]">
                  {row.value}
                  {row.detail && <span className="mt-0.5 block text-[13px] font-semibold text-[#53645c]">{row.detail}</span>}
                  <span className="mt-1 block text-[12px] font-normal text-[#53645c]" data-fuente>{row.source}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </motion.section>
  );
}

export function MemoryCard({ municipality }) {
  const { memory } = municipality;
  if (!memory?.text && !memory?.quote) return null;
  return (
    <section aria-labelledby="municipio-memoria" className="h-full rounded-2xl border border-[#ddd5c7] bg-white p-8 max600:p-6">
      <p className="m-0 text-[12px] font-bold uppercase tracking-[.16em]" style={{ color: RIVER_TEXT }}>Memoria y esencia local</p>
      <h2 id="municipio-memoria" className="mt-2 mb-0 text-[26px] font-extrabold leading-[1.2] tracking-[-.01em] text-ink">
        {memory.title || `La memoria de ${municipality.name}`}
      </h2>
      {memory.text && <p className="mt-4 mb-0 text-[17px] leading-[1.7] text-[#44564f]">{memory.text}</p>}
      {memory.quote && (
        <blockquote className="mt-6 mb-0 ml-0 border-l-4 pl-5 font-display text-[20px] italic leading-[1.5] text-ink" style={{ borderColor: municipality.accent }}>
          {memory.quote}
        </blockquote>
      )}
    </section>
  );
}
