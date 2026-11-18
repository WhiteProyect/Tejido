import { useState } from 'react';
import { motion } from 'framer-motion';
import Icon from '../Icon.jsx';
import { cdnImage, cdnSrcSet } from '../../utils/cloudinaryUrl.js';

// Tarjeta de municipio del hub #municipios: UN solo enlace (<a href="#municipio/<slug>">) con nombre accesible
// "Caucasia, Malecón en la Cauca". Imagen apaisada 5:2 (la de tarjeta que sube el admin; sin ella, el color
// solido del punto), boton redondo dorado con flecha abajo a la derecha y el cuerpo con punto, nombre,
// subtitulo y "Explorar →". Caucasia lleva la etiqueta fija "Capital del Bajo Cauca".
// Hover y foco (iguales): chip "Ver territorio →", boton en ocre, la tarjeta sube un poco (propiedad
// `translate`, aparte del `transform` de framer-motion que usa el hub para el rebote) y la imagen hace un
// zoom suave (propiedad `scale`). Con movimiento reducido no hay elevacion ni zoom.
// La caja de la imagen ([data-imagen-tarjeta]) es el punto de partida del crecimiento hasta la portada.
export const CARD_IMAGE_RADIUS = '20px 20px 0 0';
const CARD = 'group relative flex h-full flex-col overflow-hidden rounded-[20px] border border-[#e2d9ca] bg-white no-underline [box-shadow:0_1px_2px_rgba(23,63,54,.06),0_4px_14px_rgba(23,63,54,.05)] transition-[translate,box-shadow] duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1 hover:[box-shadow:0_10px_28px_rgba(23,63,54,.14)] focus-visible:-translate-y-1 focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-ink motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0';
const REVEAL = 'opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none';

export default function MunicipalityCard({ municipality, image, eager = false, ...props }) {
  const [failed, setFailed] = useState(false);
  const capital = municipality.slug === 'caucasia';
  const showImage = image && !failed;
  return (
    <motion.a href={`#municipio/${municipality.slug}`} aria-label={`${municipality.name}, ${municipality.cardLine}`} className={CARD}
      data-tarjeta-municipio={municipality.slug} {...props}>
      <div className="relative aspect-[5/2] overflow-hidden rounded-t-[20px]" style={{ backgroundColor: municipality.dot }}
        data-imagen-tarjeta={showImage ? 'foto' : 'color'} aria-hidden="true">
        {showImage && (
          <img src={cdnImage(image, { width: 640 })} srcSet={cdnSrcSet(image, [320, 640, 960])} sizes="(min-width: 1024px) 310px, (min-width: 600px) 46vw, 92vw"
            alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)}
            className="size-full object-cover transition-[scale] duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.06] group-focus-visible:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100" />
        )}
        {capital && (
          <span className="absolute top-3 left-3 rounded-full bg-paper py-1 px-3 text-[11px] font-bold uppercase tracking-[.1em] text-ink" data-capital>Capital del Bajo Cauca</span>
        )}
        <span className={`absolute top-3 right-3 rounded-full bg-ink py-1 px-3 text-[12px] font-bold text-paper ${REVEAL}`} data-ver-territorio>Ver territorio →</span>
        <span className="absolute right-3 bottom-3 inline-flex size-11 items-center justify-center rounded-full bg-gold text-ink [box-shadow:0_0_0_2px_#fff9ec] transition-colors duration-200 group-hover:bg-[#b8502b] group-hover:text-paper group-focus-visible:bg-[#b8502b] group-focus-visible:text-paper motion-reduce:transition-none"
          data-boton-redondo>
          <Icon name="arrow-right" className="size-5" strokeWidth={2} />
        </span>
      </div>
      <div className="flex flex-1 items-center gap-3 py-4 px-5" aria-hidden="true">
        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: municipality.dot }} />
        <span className="min-w-0 flex-1">
          <span className="block text-[20px] font-bold leading-[1.2] tracking-[-.015em] text-ink">{municipality.name}</span>
          <span className="block text-[14px] leading-[1.35] text-[#53645c]">{municipality.cardLine}</span>
        </span>
        <span className="shrink-0 text-[14px] font-bold text-[#a44727]">Explorar →</span>
      </div>
    </motion.a>
  );
}
