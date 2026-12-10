import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll } from 'framer-motion';
import BackHomeButton from '../components/BackHomeButton.jsx';
import Icon from '../components/Icon.jsx';
import Reveal from '../components/Reveal.jsx';
import ScreenBackdrop from '../components/ScreenBackdrop.jsx';
import ScreenIntro from '../components/ScreenIntro.jsx';
import { Bone } from '../components/Skeleton.jsx';
import HistoryMap from '../components/history/HistoryMap.jsx';
import { CONTENT_WRAP, SCREEN_SECTION, TITLE_CARD, TITLE_SECTION } from '../components/uiStyles.js';
import { cdnImage } from '../utils/cloudinaryUrl.js';
import { HISTORIA_CAPITULOS, HISTORIA_FUENTES, HISTORIA_MUNICIPIOS } from '../utils/historiaContent.js';
import { markHistoryReturn } from '../utils/historyReturn.js';
import { MUNICIPALITY_BY_SLUG } from '../utils/municipalities.js';
import { useMunicipalityImages } from '../utils/municipalityImages.js';

// Historia del Bajo Cauca (#historia, y #historia/<capitulo> para llegar a uno). No es una pestaña del header.
// Contenido en utils/historiaContent.js (PROVISIONAL, cada dato con su fuente). Un hilo vertical continuo se
// dibuja con el scroll y une los capitulos con nudos (decorativo, aria-hidden); en escritorio un mini mapa
// pegajoso resalta el territorio del capitulo que se lee; en pantallas de 1024 px o menos cada capitulo lleva su
// mapa pequeño. "Volver al inicio" regresa a la seccion del telar del inicio (utils/historyReturn.js).
// Con movimiento reducido: el hilo queda completo y quieto, sin apariciones.

const MUNICIPIOS_ID = 'municipios';
const CAPITULOS = [...HISTORIA_CAPITULOS, { id: MUNICIPIOS_ID, titulo: 'Los seis municipios', mapa: 'region' }];
const DEV = import.meta.env.DEV;
const sectionId = (id) => `cap-${id}`;

function Sources({ keys }) {
  const list = [...new Set(keys)].map((key) => HISTORIA_FUENTES[key]).filter(Boolean);
  if (!list.length) return null;
  return (
    <p className="mt-4 mb-0 text-[13px] leading-[1.6] text-[#53645c]">
      Fuentes:{' '}
      {list.map((source, index) => (
        <span key={source.url}>
          {index > 0 && ' · '}
          <a href={source.url} target="_blank" rel="noreferrer" className="text-[#3f514a] underline decoration-[#cdbd9e] underline-offset-2 hover:decoration-ink">{source.corto}</a>
        </span>
      ))}
    </p>
  );
}

// Solo en desarrollo: lo que falta por documentar (nunca un dato inventado).
function Pending({ items }) {
  if (!DEV || !items?.length) return null;
  return (
    <div className="mt-5 rounded-[14px] border border-dashed border-[#b8502b] bg-[rgba(184,80,43,.06)] py-3 px-4 text-[13px] leading-[1.5] text-[#7a3a1f]" data-por-completar>
      <strong className="block">Por completar (solo se ve en desarrollo):</strong>
      <ul className="m-0 mt-1 pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>
  );
}

function Knot({ active }) {
  return (
    <span aria-hidden="true" className={`absolute top-[4px] left-[6px] size-[22px] rounded-full border-[3px] border-[#1d8fa3] motion-safe:transition-colors motion-safe:duration-300 ${active ? 'bg-[#d4a843]' : 'bg-paper'}`} />
  );
}

function ChapterHeading({ index, chapter, headingRef }) {
  return (
    <>
      <p className="mt-0 mb-2 text-[12px] font-extrabold uppercase tracking-[.16em] text-[#1a7e8f]">Capítulo {index + 1}</p>
      <h2 id={`${sectionId(chapter.id)}-titulo`} ref={headingRef} tabIndex={-1} className={`${TITLE_SECTION} outline-none`}>{chapter.titulo}</h2>
      {chapter.resumen && <p className="mt-3 mb-0 text-[18px] font-bold leading-[1.45] text-[#2d5a3d]">{chapter.resumen}</p>}
    </>
  );
}

function Chapter({ chapter, index, active, headingRef }) {
  return (
    <section id={sectionId(chapter.id)} aria-labelledby={`${sectionId(chapter.id)}-titulo`} className="relative scroll-mt-28 pb-16 pl-14 max480:pl-11" data-capitulo={chapter.id}>
      <Knot active={active} />
      <ChapterHeading index={index} chapter={chapter} headingRef={headingRef} />
      <HistoryMap highlight={chapter.mapa} className="mt-5 hidden w-full max-w-[280px] max1024:block" />
      <div className="mt-5 grid max-w-[680px] gap-4">
        {chapter.parrafos.map((paragraph) => (
          <Reveal key={paragraph.texto.slice(0, 40)} as="p" className="m-0 text-[17px] leading-[1.7] text-[#2f413a]">{paragraph.texto}</Reveal>
        ))}
      </div>
      {chapter.datos?.length > 0 && (
        <Reveal as="dl" className="mt-6 mb-0 grid max-w-[680px] grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          {chapter.datos.map((item) => (
            <div key={item.etiqueta} className="rounded-[16px] border border-[#e2d9ca] bg-[#fffaf2] py-3 px-4">
              <dt className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#53645c]">{item.etiqueta}</dt>
              <dd className="m-0 mt-1 text-[16px] font-bold leading-[1.35] text-ink">{item.valor}</dd>
            </div>
          ))}
        </Reveal>
      )}
      {chapter.nota && <p className="mt-4 mb-0 max-w-[680px] rounded-[12px] bg-[rgba(212,168,67,.14)] py-2.5 px-3.5 text-[14px] leading-[1.5] text-[#5c4510]">{chapter.nota}</p>}
      <Sources keys={[...chapter.parrafos.flatMap((p) => p.fuente), ...(chapter.datos || []).flatMap((d) => d.fuente)]} />
      <Pending items={chapter.pendiente} />
    </section>
  );
}

function MunicipalityCards({ index, active, headingRef, onHover }) {
  const images = useMunicipalityImages();
  const chapter = CAPITULOS[index];
  return (
    <section id={sectionId(MUNICIPIOS_ID)} aria-labelledby={`${sectionId(MUNICIPIOS_ID)}-titulo`} className="relative scroll-mt-28 pb-6 pl-14 max480:pl-11" data-capitulo={MUNICIPIOS_ID}>
      <Knot active={active} />
      <ChapterHeading index={index} chapter={{ ...chapter, resumen: 'Cada uno con su propia historia, y todos con el mismo río.' }} headingRef={headingRef} />
      <ul className="m-0 mt-6 grid list-none grid-cols-[repeat(2,minmax(0,1fr))] gap-5 p-0 max600:grid-cols-[minmax(0,1fr)]">
        {HISTORIA_MUNICIPIOS.map((item) => {
          const municipality = MUNICIPALITY_BY_SLUG[item.slug];
          if (!municipality) return null;
          const url = images?.[item.slug]?.card_url;
          return (
            <Reveal as="li" key={item.slug} className="flex min-w-0"
              onMouseEnter={() => onHover(item.slug)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(item.slug)} onBlur={() => onHover(null)}>
              <article className="flex w-full flex-col overflow-hidden rounded-[20px] border border-[#e2d9ca] bg-[#fffaf2]" data-tarjeta-municipio={item.slug}>
                <div className="relative h-[150px] shrink-0" style={{ backgroundColor: municipality.dot }}>
                  {images === null ? <Bone className="absolute inset-0 rounded-none" /> : url
                    ? <img src={cdnImage(url, { width: 640 })} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" decoding="async" />
                    : null}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className={`${TITLE_CARD} normal-case`}>{municipality.name}</h3>
                  <p className="mt-1 mb-0 text-[13px] font-bold text-[#53645c]">Fundación: {item.fundacion} · Municipio desde {item.ereccion}</p>
                  <p className="mt-3 mb-0 text-[15px] leading-[1.6] text-[#2f413a]">{item.texto}</p>
                  {item.nota && <p className="mt-2 mb-0 text-[13px] leading-[1.5] text-[#5c4510]">{item.nota}</p>}
                  <a href={`#municipio/${item.slug}`} className="mt-auto inline-flex min-h-11 items-center gap-2 self-start pt-3 text-[15px] font-bold text-ink underline decoration-[#ddd5c7] decoration-2 underline-offset-4 hover:decoration-ink">
                    Conocer {municipality.name} <Icon name="arrow-right" className="size-4" />
                  </a>
                </div>
              </article>
            </Reveal>
          );
        })}
      </ul>
      <Sources keys={HISTORIA_MUNICIPIOS.flatMap((item) => item.fuente)} />
    </section>
  );
}

export default function HistoryScreen({ slug }) {
  const reduceMotion = useReducedMotion();
  const threadRef = useRef(null);
  const headings = useRef({});
  const [active, setActive] = useState(CAPITULOS[0].id);
  const [hovered, setHovered] = useState(null);
  const { scrollYProgress } = useScroll({ target: threadRef, offset: ['start 65%', 'end 65%'] });

  useEffect(() => { document.title = 'Historia del Bajo Cauca · TEJIDO'; }, []);

  // Capitulo en lectura: el que cruza la franja central de la ventana.
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) setActive(entry.target.dataset.capitulo); });
    }, { rootMargin: '-35% 0px -60% 0px' });
    document.querySelectorAll('[data-capitulo]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // #historia/<capitulo>: llegar directo a ese capitulo.
  useEffect(() => {
    if (!slug) return undefined;
    const frame = requestAnimationFrame(() => {
      document.getElementById(sectionId(slug))?.scrollIntoView({ block: 'start' });
      headings.current[slug]?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [slug]);

  function goTo(event, id) {
    event.preventDefault();
    window.history.replaceState(null, '', `#historia/${id}`);
    document.getElementById(sectionId(id))?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    headings.current[id]?.focus({ preventScroll: true });
  }

  const current = CAPITULOS.find((chapter) => chapter.id === active) || CAPITULOS[0];
  const mapHighlight = active === MUNICIPIOS_ID && hovered ? hovered : current.mapa;
  const refFor = (id) => (el) => { headings.current[id] = el; };

  return (
    <section className={`${SCREEN_SECTION} relative isolate`}>
      <ScreenBackdrop color="celeste" />
      <div className={CONTENT_WRAP}>
        <div className="mb-8"><BackHomeButton inline onLeave={() => markHistoryReturn()} /></div>
        <ScreenIntro eyebrow="Memoria del territorio" title="Historia del {Bajo Cauca}" color="celeste"
          description="Del río y los primeros pueblos a los seis municipios de hoy: un recorrido corto por lo que el Bajo Cauca ha tejido." />

        {/* `block`: el CSS legado pone toda etiqueta nav en fila y la oculta en movil (tailwind.css). */}
        <nav aria-label="Capítulos de la historia" className="mb-12 block rounded-[20px] border border-[#e2d9ca] bg-[#fffaf2] p-5">
          <p className="mt-0 mb-3 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#53645c]">En esta página</p>
          <ol className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-x-6 gap-y-1 p-0">
            {CAPITULOS.map((chapter, index) => (
              <li key={chapter.id}>
                <a href={`#historia/${chapter.id}`} onClick={(event) => goTo(event, chapter.id)} aria-current={active === chapter.id ? 'true' : undefined}
                  className={`flex min-h-11 items-center gap-2 text-[15px] no-underline hover:underline ${active === chapter.id ? 'font-extrabold text-ink' : 'font-semibold text-[#3f514a]'}`}>
                  <span className="w-6 shrink-0 text-[13px] font-extrabold text-[#1a7e8f]">{index + 1}.</span>{chapter.titulo}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-14 max1024:grid-cols-[minmax(0,1fr)]">
          <div ref={threadRef} className="relative">
            {/* Hilo vertical continuo: el fondo tenue completo y, encima, el tramo que se dibuja con el scroll. */}
            <span aria-hidden="true" className="absolute top-[14px] bottom-0 left-[15px] w-[3px] rounded-full bg-[rgba(29,143,163,.18)]" />
            <motion.span aria-hidden="true" className="absolute top-[14px] bottom-0 left-[15px] w-[3px] origin-top rounded-full bg-[#1d8fa3]"
              style={reduceMotion ? undefined : { scaleY: scrollYProgress }} data-hilo-historia />
            {HISTORIA_CAPITULOS.map((chapter, index) => (
              <Chapter key={chapter.id} chapter={chapter} index={index} active={active === chapter.id} headingRef={refFor(chapter.id)} />
            ))}
            <MunicipalityCards index={CAPITULOS.length - 1} active={active === MUNICIPIOS_ID} headingRef={refFor(MUNICIPIOS_ID)} onHover={setHovered} />
          </div>

          <aside aria-label="Mapa del capítulo" className="max1024:hidden">
            <div className="sticky top-[calc(var(--header-height,88px)+24px)] rounded-[24px] border border-[#e2d9ca] bg-[#fffaf2] p-5">
              <p className="mt-0 mb-3 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#53645c]">{current.titulo}</p>
              <HistoryMap highlight={mapHighlight} />
            </div>
          </aside>
        </div>

        <section aria-labelledby="historia-fuentes" className="mt-16 rounded-[20px] border border-[#e2d9ca] bg-[#fffaf2] p-6 max480:p-5">
          <h2 id="historia-fuentes" className={TITLE_CARD}>Fuentes</h2>
          <p className="mt-2 mb-3 text-[14px] leading-[1.6] text-[#53645c]">Textos en revisión. Cuando las fuentes no coinciden, lo decimos en el capítulo.</p>
          <ul className="m-0 grid gap-2 pl-5 text-[14px] leading-[1.55] text-[#2f413a]">
            {Object.values(HISTORIA_FUENTES).map((source) => (
              <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" className="text-[#2f413a] underline decoration-[#cdbd9e] underline-offset-2 [overflow-wrap:anywhere] hover:decoration-ink">{source.label}</a></li>
            ))}
          </ul>
        </section>

        <div className="mt-10"><BackHomeButton inline onLeave={() => markHistoryReturn()} /></div>
      </div>
    </section>
  );
}
