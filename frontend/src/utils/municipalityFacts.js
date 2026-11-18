import { useEffect, useState } from 'react';

// Datos rapidos de un municipio (GET /api/municipalities/{slug}/facts: Wikidata y Open-Meteo, solo los que
// haya). Aparte de la pagina del municipio para no frenarla. Se guardan por slug durante la visita.
const cache = new Map();

// { status: 'loading' | 'ready', facts } (con error, facts vacio: la seccion se oculta).
export function useMunicipalityFacts(slug) {
  const [state, setState] = useState(() => (cache.has(slug) ? { status: 'ready', facts: cache.get(slug) } : { status: 'loading', facts: {} }));
  useEffect(() => {
    if (cache.has(slug)) { setState({ status: 'ready', facts: cache.get(slug) }); return undefined; }
    let alive = true;
    setState({ status: 'loading', facts: {} });
    fetch(`/api/municipalities/${slug}/facts`)
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}))
      .then((facts) => {
        const clean = facts && typeof facts === 'object' ? facts : {};
        cache.set(slug, clean);
        if (alive) setState({ status: 'ready', facts: clean });
      });
    return () => { alive = false; };
  }, [slug]);
  return state;
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const coord = (value, positive, negative) => `${Math.abs(value).toFixed(2).replace('.', ',')}° ${value >= 0 ? positive : negative}`;

export function formatFounded({ value, precision }) {
  const [year, month, day] = value.split('-');
  if (precision === 'day') return `${Number(day)} de ${MONTHS[Number(month) - 1]} de ${year}`;
  if (precision === 'month') return `${MONTHS[Number(month) - 1]} de ${year}`;
  return year;
}

const source = (...parts) => `Fuente: ${parts.filter(Boolean).join(' · ')}`;

// Filas de la tarjeta de datos rapidos, en orden; solo las que tengan valor.
export function factRows(facts) {
  const rows = [];
  if (facts.location) {
    const { lat, lng } = facts.location;
    rows.push({ key: 'location', value: facts.location.value, detail: `${coord(lat, 'N', 'S')} · ${coord(lng, 'E', 'O')}`, source: source(facts.location.source) });
  }
  if (facts.altitude || facts.climate) {
    // Espacios duros entre numero y unidad: "°C" o "m s. n. m." nunca quedan solos en una linea.
    const value = [facts.altitude && `${thousands(facts.altitude.value)} m s. n. m.`, facts.climate && `${facts.climate.value} °C`].filter(Boolean).join(' · ');
    const sources = [...new Set([facts.altitude?.source, facts.climate?.source].filter(Boolean))];
    const climateYear = facts.climate?.year;
    rows.push({ key: 'altitudeClimate', value, source: source(...sources.map((name) => (name === 'Open-Meteo' && climateYear && facts.climate ? `${name} ${climateYear}` : name))) });
  }
  if (facts.population) {
    rows.push({ key: 'population', value: `${thousands(facts.population.value)} habitantes`, source: source(facts.population.source, facts.population.year) });
  }
  if (facts.founded) {
    rows.push({ key: 'founded', value: formatFounded(facts.founded), source: source(facts.founded.source) });
  }
  return rows;
}
