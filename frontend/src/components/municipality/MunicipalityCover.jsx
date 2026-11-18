import { useLayoutEffect, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { coverFallback, coverImage, useMunicipalityImages } from '../../utils/municipalityImages.js';

// Modulo 1: portada territorial. Se pinta de inmediato con utils/municipalities.js (no espera al
// endpoint). Capas:
// - fondo: al llegar desde el hub (morphFrom = caja de la imagen de la tarjeta pulsada) se pone encima de
//   esa imagen antes de pintarse y crece hasta su tamaño en 280 ms (ver utils/municipalityTransition.js).
//   Crece animando su caja (no con scale): la imagen de la tarjeta que lleva dentro (object-cover) se
//   re-encuadra sin deformarse, asi el crecimiento empieza identico a la tarjeta. Sin imagen de tarjeta, el
//   color solido del municipio (el mismo de la tarjeta) pasa al de la portada;
// - el marco de la portada: con foto del admin (cover_url), la foto con una capa PLANA de tinta encima
//   (sin degradados); sin foto, el color solido (coverFallback: el del punto si el texto claro llega a
//   4.5:1 sobre el, si no la tinta). Entra con un fundido cuando termina el morph;
// - insignia y nombre entran juntos, la frase 80 ms despues y luego los datos rapidos
//   (MunicipalityInfo, con entranceDelays).
// El acento va en el borde de la insignia, su punto y la franja lateral (decorativos).
export const COVER_EASE = [0.22, 1, 0.36, 1];

const MORPH_SECONDS = 0.28;
const RADIUS = '24px';

export function entranceDelays(viaMorph) {
  // Desde el hub el contenido espera al morph (140-420 ms de la coreografia, ya montada a los 140).
  const base = viaMorph ? 0.28 : 0.05;
  return { photo: viaMorph ? 0.28 : 0, badge: base, title: base, phrase: base + 0.08, facts: base + 0.16 };
}

export default function MunicipalityCover({ municipality, headingRef, morphFrom = null, morphRadius = null }) {
  const reduceMotion = useReducedMotion();
  const viaMorph = Boolean(morphFrom) && !reduceMotion;
  const layerRef = useRef(null);
  const [failedImage, setFailedImage] = useState(null);
  const images = useMunicipalityImages();
  const coverUrl = images?.[municipality.slug]?.cover_url || null;
  const cardUrl = images?.[municipality.slug]?.card_url || null;
  const solid = coverFallback(municipality.slug);
  const [morphing, setMorphing] = useState(viaMorph);

  // Morph: medir el destino, poner la capa sobre la imagen de la tarjeta (antes de pintar) y animar su caja.
  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!viaMorph || !layer) return undefined;
    // Medir sin estilos del morph: en desarrollo StrictMode repite el efecto y la primera pasada ya los puso.
    const reset = () => {
      Object.assign(layer.style, { left: '', top: '', width: '', height: '', right: '', bottom: '', borderRadius: RADIUS, backgroundColor: '' });
    };
    reset();
    const to = layer.getBoundingClientRect();
    const start = {
      left: `${morphFrom.left - to.left}px`, top: `${morphFrom.top - to.top}px`,
      width: `${morphFrom.width}px`, height: `${morphFrom.height}px`, right: 'auto', bottom: 'auto',
      borderRadius: morphRadius || `${morphFrom.height / 2}px`, backgroundColor: municipality.dot || solid,
    };
    Object.assign(layer.style, start);
    const controls = animate(layer, {
      left: [start.left, '0px'], top: [start.top, '0px'], width: [start.width, `${to.width}px`], height: [start.height, `${to.height}px`],
      borderRadius: [start.borderRadius, RADIUS], backgroundColor: [start.backgroundColor, solid],
    }, { duration: MORPH_SECONDS, ease: COVER_EASE });
    controls.then(() => { reset(); setMorphing(false); });
    return () => { controls.stop(); reset(); };
  }, [viaMorph, morphFrom, morphRadius, municipality.dot, solid]);

  const showImage = coverUrl && failedImage !== coverUrl;
  const cover = showImage ? coverImage(coverUrl) : null;
  const delays = entranceDelays(viaMorph);
  const rise = (delay) => (reduceMotion ? {} : {
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.24, delay, ease: COVER_EASE },
  });

  return (
    <section aria-labelledby="municipio-titulo" className="relative isolate flex min-h-[440px] flex-col justify-end p-8 md:p-14 max600:min-h-[380px]"
      data-portada={showImage ? 'foto' : 'color'}>
      <div ref={layerRef} aria-hidden="true" className="absolute inset-0 -z-20 overflow-hidden" style={{ borderRadius: RADIUS, backgroundColor: solid }} data-capa-morph>
        {/* Durante el crecimiento, la imagen de la tarjeta (si la hay) se re-encuadra dentro de la capa. */}
        {viaMorph && morphing && cardUrl && <img src={cardUrl} alt="" className="absolute inset-0 size-full object-cover" decoding="async" />}
      </div>
      {/* Durante el morph este marco no se ve: si no, ocuparia ya la portada entera. */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 -z-10 overflow-hidden rounded-3xl"
        style={{ backgroundColor: showImage ? undefined : solid }}
        {...(viaMorph ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2, delay: delays.photo } } : {})}
      >
        {showImage && (
          <motion.img
            src={cover.src}
            srcSet={cover.srcSet}
            sizes={cover.srcSet ? cover.sizes : undefined}
            alt=""
            className="absolute inset-0 size-full object-cover"
            decoding="async"
            onError={() => setFailedImage(coverUrl)}
            {...(reduceMotion ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, delay: delays.photo } })}
          />
        )}
        {showImage && <span className="absolute inset-0 bg-ink/75" />}
        <span className="absolute inset-y-0 left-0 w-2" style={{ backgroundColor: municipality.accent }} />
      </motion.div>
      <motion.p
        className="m-0 inline-flex w-fit max-w-full items-center gap-2 rounded-full border-[1.5px] bg-ink/60 py-1.5 px-4 text-[12px] font-bold uppercase tracking-[.12em] text-paper"
        style={{ borderColor: municipality.accent }}
        {...rise(delays.badge)}
      >
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: municipality.accent }} />
        Portada territorial · Bajo Cauca Antioqueño
      </motion.p>
      <motion.h1
        id="municipio-titulo"
        ref={headingRef}
        tabIndex={-1}
        className="normal-case mt-6 mb-0 font-title font-bold text-[length:clamp(48px,8vw,104px)] leading-[1] tracking-[-.01em] text-paper outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-paper"
        {...rise(delays.title)}
      >
        {municipality.name}
      </motion.h1>
      <motion.p className="mt-5 mb-0 max-w-[640px] font-display text-[length:clamp(20px,2.4vw,30px)] italic leading-[1.35] text-paper" {...rise(delays.phrase)}>
        {municipality.phrase}
      </motion.p>
    </section>
  );
}
