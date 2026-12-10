import Icon from '../Icon.jsx';
import { GEO_HEIGHT, GEO_WIDTH, MUNICIPAL_DIVISIONS, MUNICIPALITY_KNOTS, MUNICIPALITY_SHAPES, REGION_OUTLINE, RIVERS } from '../../utils/geoMap.js';
import { MUNICIPALITY_NAMES } from '../../utils/talent.js';

// "Dónde se ha presentado": mapa del Bajo Cauca con la geometria real (utils/geoMap.js, la misma del mapa del
// inicio y del mini mapa de cada municipio) en una tarjeta clara, y la lista de lugares al lado (debajo en
// <= 900 px). Colores planos, sin degradados ni filtros. Tres estados por municipio:
//  - donde reside: relleno ocre claro y pin dorado con borde de tinta (el pulso, solo con movimiento permitido);
//  - donde se ha presentado: relleno rio claro y punto lleno de tinta;
//  - el resto: neutro.
// Contraste: nombres en tinta (#173f36) sobre los tres rellenos, >= 7.8:1; los del resto en #53645c, 5:1; puntos
// y borde del pin >= 3:1 (el gris del resto, 3.8:1). Un
// halo de papel (trazo debajo del texto) los separa de rios y limites. El texto usa la tipografia de la pagina.
const FILL = { origin: '#f2cdb6', played: '#c6e3e8', other: '#efe6d4' };
const PIN_GOLD = '#d4a843';
const PIN_HEIGHT = 30;

function pinPath(x, tip) {
  const y = tip - PIN_HEIGHT;
  return `M ${x} ${tip} C ${x - 9} ${tip - 13} ${x - 18} ${y + 9} ${x - 18} ${y} A 18 18 0 1 1 ${x + 18} ${y} C ${x + 18} ${y + 9} ${x + 9} ${tip - 13} ${x} ${tip} Z`;
}

function Label({ slug, x, y, side, strong }) {
  const right = side === 'right';
  return (
    <text x={right ? x + 22 : x} y={right ? y + 10 : y + 52} textAnchor={right ? 'start' : 'middle'}
      className="text-[34px] max480:text-[42px]" fontWeight={strong ? 800 : 600} fill={strong ? '#173f36' : '#53645c'}
      stroke="#fffaf2" strokeWidth="8" strokeLinejoin="round" paintOrder="stroke">
      {MUNICIPALITY_NAMES[slug]}
    </text>
  );
}

export default function VenuesMap({ origin, venues, name }) {
  const played = new Set(venues.map((venue) => venue.municipality).filter(Boolean));
  const playedNames = [...played].map((key) => MUNICIPALITY_NAMES[key]).filter(Boolean);
  const description = `Mapa del Bajo Cauca: ${name} reside en ${MUNICIPALITY_NAMES[origin] || 'el Bajo Cauca'}`
    + (playedNames.length ? `; se ha presentado en ${playedNames.join(', ')}.` : '.');
  const state = (slug) => (slug === origin ? 'origin' : played.has(slug) ? 'played' : 'other');
  const pin = MUNICIPALITY_KNOTS[origin];

  return (
    <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-start gap-8 max900:grid-cols-[minmax(0,1fr)]">
      <div className="rounded-[14px] border border-[#e3d6bf] bg-[#fffaf2] p-4 max480:p-3">
        <p className="m-0 text-center text-[18px] font-extrabold tracking-[-.01em] text-ink" aria-hidden="true">Bajo Cauca</p>
        <svg viewBox={`0 0 ${GEO_WIDTH} ${GEO_HEIGHT}`} className="mt-1 block h-auto w-full" role="img" aria-label={description} data-mapa-talento>
          {Object.entries(MUNICIPALITY_SHAPES).map(([slug, d]) => (
            <path key={slug} d={d} fill={FILL[state(slug)]} data-estado={state(slug)} data-municipio={slug} />
          ))}
          <path d={MUNICIPAL_DIVISIONS} fill="none" stroke="#fffaf2" strokeWidth="4" strokeLinejoin="round" />
          <path d={REGION_OUTLINE} fill="none" stroke="#173f36" strokeOpacity=".45" strokeWidth="3" strokeLinejoin="round" />
          {Object.entries(RIVERS).map(([key, d]) => (
            <path key={key} d={d} fill="none" stroke="#1d8fa3" strokeOpacity=".7" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {Object.entries(MUNICIPALITY_KNOTS).map(([slug, knot]) => {
            const kind = state(slug);
            return (
              <g key={slug}>
                {kind === 'played' && <circle cx={knot.x} cy={knot.y} r="11" fill="#173f36" stroke="#fffaf2" strokeWidth="4" />}
                {kind === 'other' && <circle cx={knot.x} cy={knot.y} r="6" fill="#7d725d" />}
                <Label slug={slug} x={knot.x} y={knot.y} side={knot.label} strong={kind !== 'other'} />
              </g>
            );
          })}
          {pin && (
            <g data-pin-origen>
              <circle cx={pin.x} cy={pin.y} r="20" fill={PIN_GOLD}
                className="[transform-box:fill-box] [transform-origin:center] motion-safe:animate-[muniPinPulse_2.4s_ease-out_infinite] motion-reduce:hidden" />
              <path d={pinPath(pin.x, pin.y)} fill={PIN_GOLD} stroke="#173f36" strokeWidth="4" />
              <circle cx={pin.x} cy={pin.y - PIN_HEIGHT} r="7" fill="#173f36" />
            </g>
          )}
        </svg>
        <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-5 gap-y-1 px-2 pb-1 text-[13px] font-semibold text-[#3f514a]">
          <li className="inline-flex items-center gap-2">
            <span className="relative size-4 rounded-[4px] border border-[#173f36]/30" style={{ backgroundColor: FILL.origin }} aria-hidden="true">
              <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full border border-[#173f36]" style={{ backgroundColor: PIN_GOLD }} />
            </span>
            Reside aquí
          </li>
          {played.size > 0 && (
            <li className="inline-flex items-center gap-2">
              <span className="relative size-4 rounded-[4px] border border-[#173f36]/30" style={{ backgroundColor: FILL.played }} aria-hidden="true">
                <span className="absolute top-1/2 left-1/2 size-2 -translate-1/2 rounded-full bg-ink" />
              </span>
              Se ha presentado
            </li>
          )}
        </ul>
      </div>

      <div>
        <p className="m-0 inline-flex items-center gap-2 rounded-full bg-[rgba(216,91,54,.1)] py-1.5 px-3.5 text-[14px] font-bold text-[#a8431f]">
          <Icon name="pin" className="size-4" /> Reside en {MUNICIPALITY_NAMES[origin] || 'el Bajo Cauca'}
        </p>
        <ul className="mt-4 mb-0 grid list-none p-0">
          {venues.map((venue, index) => (
            <li key={index} className="relative flex items-start gap-3 pb-4 last:pb-0">
              {index < venues.length - 1 && <span className="absolute left-[10px] top-6 bottom-0 border-l-2 border-dotted border-l-ink" aria-hidden="true" />}
              <svg viewBox="0 0 24 24" className="relative size-[22px] shrink-0 text-ink" fill="currentColor" aria-hidden="true">
                <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" />
              </svg>
              <p className="m-0 text-[17px] leading-[1.3] text-ink [overflow-wrap:anywhere]">
                {venue.name}
                {venue.municipality && <span className="text-[14px] text-[#53645c]"> · {MUNICIPALITY_NAMES[venue.municipality]}</span>}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
