import { useEffect, useSyncExternalStore } from 'react';
import { cdnImage, cdnSrcSet } from './cloudinaryUrl.js';
import { MUNICIPALITY_BY_SLUG } from './municipalities.js';

// Imagenes de los municipios (GET /api/municipalities/images -> {slug: {card_url, cover_url}}). Las sube el
// admin (pestaña Municipios); sin imagen se usa un color solido. Se piden UNA vez por carga de la app
// (como utils/categoryCovers.js) y el panel del admin actualiza todo lo montado con setMunicipalityImages.
// null mientras llegan; si la peticion falla, el mapa queda vacio (todo con color solido).
let state = null;
let request = null;
const listeners = new Set();

function emit(next) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function loadMunicipalityImages() {
  if (!request) {
    request = fetch('/api/municipalities/images')
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}))
      .then((data) => { emit(data || {}); return data; });
  }
  return request;
}

export function setMunicipalityImages(map) {
  request = Promise.resolve(map || {});
  emit(map || {});
  fetch('/api/municipalities/images', { cache: 'reload' }).catch(() => {});
}

const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const snapshot = () => state;

export function useMunicipalityImages() {
  const value = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => { loadMunicipalityImages(); }, []);
  return value;
}

// Portada sin foto: el color del punto si el texto claro de la portada (#fff9ec) llega a 4.5:1 sobre el;
// si no (dorado 2.1:1, rio 3.6:1), la tinta. Calculado en la Entrega 4: tinta 11.1, ocre 4.7, morado 5.7.
const COVER_SAFE = new Set(['#173f36', '#b8502b', '#8a4f7d']);
export function coverFallback(slug) {
  const dot = MUNICIPALITY_BY_SLUG[slug]?.dot || '#173f36';
  return COVER_SAFE.has(dot) ? dot : '#173f36';
}

// Portada de #municipio/<slug>: misma fuente y mismo srcset en la portada y en la precarga del hub, para que
// el navegador ya tenga en cache la que va a pedir (el crecimiento tarjeta -> portada no parpadea).
export const COVER_SIZES = '(max-width: 1280px) 100vw, 1240px';
export const coverImage = (url) => ({ src: cdnImage(url, { width: 1600 }), srcSet: cdnSrcSet(url, [640, 960, 1600]), sizes: COVER_SIZES });

export function preloadCovers(map) {
  Object.values(map || {}).forEach((images) => {
    if (!images?.cover_url) return;
    const { src, srcSet, sizes } = coverImage(images.cover_url);
    const img = new Image();
    img.decoding = 'async';
    if (srcSet) { img.sizes = sizes; img.srcset = srcSet; }
    img.src = src;
  });
}
