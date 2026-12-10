import { GEO_HEIGHT, GEO_WIDTH, MUNICIPALITY_KNOTS, MUNICIPALITY_SHAPES, REGION_OUTLINE, RIVERS } from '../../utils/geoMap.js';
import { MUNICIPALITY_BY_SLUG, MUNICIPALITY_LIST } from '../../utils/municipalities.js';

// Mini mapa de la historia (#historia): las siluetas reales de los seis municipios (utils/geoMap.js) con los
// del capitulo en curso resaltados en tinta (o toda la region en menta). El cambio de color es una transicion
// CSS corta, solo con movimiento permitido (motion-safe). El dibujo es decorativo (aria-hidden): lo que
// resalta se dice en texto debajo.
export function highlightedSlugs(highlight) {
  if (highlight === 'region' || !highlight) return MUNICIPALITY_LIST.map(({ slug }) => slug);
  return Array.isArray(highlight) ? highlight : [highlight];
}

export function highlightCaption(highlight) {
  if (highlight === 'region' || !highlight) return 'Todo el Bajo Cauca';
  const names = highlightedSlugs(highlight).map((slug) => MUNICIPALITY_BY_SLUG[slug]?.name).filter(Boolean);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0] || '';
}

export default function HistoryMap({ highlight = 'region', className = '' }) {
  const region = highlight === 'region' || !highlight;
  const active = new Set(highlightedSlugs(highlight));
  return (
    <figure className={`m-0 ${className}`} data-mapa-historia={region ? 'region' : [...active].join(',')}>
      <svg viewBox={`0 0 ${GEO_WIDTH} ${GEO_HEIGHT}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
        {MUNICIPALITY_LIST.map(({ slug }) => {
          const on = active.has(slug);
          const fill = region ? '#cfe5d9' : on ? '#173f36' : '#ece3d1';
          return (
            <path key={slug} d={MUNICIPALITY_SHAPES[slug]} fill={fill} stroke="#fff9ec" strokeWidth="3" strokeLinejoin="round"
              className="motion-safe:transition-[fill] motion-safe:duration-500" data-municipio={slug} data-activo={on && !region ? '1' : undefined} />
          );
        })}
        <path d={REGION_OUTLINE} fill="none" stroke="#173f36" strokeOpacity=".35" strokeWidth="2.5" strokeLinejoin="round" />
        <path d={RIVERS.cauca} fill="none" stroke="#1d8fa3" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity=".85" />
        <path d={RIVERS.nechi} fill="none" stroke="#1d8fa3" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeOpacity=".85" />
        {!region && [...active].map((slug) => {
          const knot = MUNICIPALITY_KNOTS[slug];
          return knot ? <circle key={slug} cx={knot.x} cy={knot.y} r="13" fill="#d4a843" stroke="#fff9ec" strokeWidth="5" /> : null;
        })}
      </svg>
      <figcaption className="mt-2 text-center text-[13px] font-bold text-[#3f514a]">{highlightCaption(highlight)}</figcaption>
    </figure>
  );
}
