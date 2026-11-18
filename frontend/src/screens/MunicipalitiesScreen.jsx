import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import MunicipalityCard, { CARD_IMAGE_RADIUS } from '../components/municipality/MunicipalityCard.jsx';
import ScreenIntro from '../components/ScreenIntro.jsx';
import ScreenBackdrop from '../components/ScreenBackdrop.jsx';
import { SCREEN_SECTION } from '../components/uiStyles.js';
import { MUNICIPALITY_LIST } from '../utils/municipalities.js';
import { loadMunicipalityImages, preloadCovers, useMunicipalityImages } from '../utils/municipalityImages.js';
import { startMorph } from '../utils/municipalityTransition.js';

// Hub de municipios: #municipios. Cabecera (h1 en dos lineas) y seis tarjetas (MunicipalityCard) en 3/2/1
// columnas que flotan despacio (muniFloat en el <li>, 4 px, cada una con su desfase; se pausa al pasar el
// cursor o con el foco dentro). Al hacer clic (o Enter) en una:
//   0-140 ms: rebote de la pulsada (0.95 -> 1.08) y las otras cinco se desvanecen (0.9).
//   ~140 ms: arriba del todo y cambio de hash; la imagen de la tarjeta crece hasta la portada del municipio
//   (MunicipalityCover, con la caja que se guarda aqui) y alli entra el contenido en cascada.
// Solo se intercepta el clic izquierdo sin modificadores: Ctrl/Cmd/Shift/clic central abren como un
// enlace normal. Durante la animacion se ignoran los clics. Con movimiento reducido: sin flote, sin zoom,
// sin entrada con movimiento, y el enlace navega directo.
// Las imagenes (utils/municipalityImages.js) se piden al montar y se precargan las portadas, para que el
// crecimiento no parpadee. Solo la primera fila carga sin diferir.
const BOUNCE_MS = 140;
const EASE = [0.22, 1, 0.36, 1];

// Hilos decorativos de las esquinas (arriba a la derecha y abajo a la izquierda), muy tenues.
function CornerThreads({ className }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 320 220" fill="none" className={`pointer-events-none absolute w-[clamp(180px,26vw,340px)] ${className}`}>
      <path d="M320 18C250 30 214 76 170 82S82 50 18 96" stroke="#173f36" strokeOpacity=".09" strokeWidth="2" strokeLinecap="round" />
      <path d="M320 54C262 60 230 104 186 116S96 98 40 150" stroke="#b8502b" strokeOpacity=".1" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M320 92C276 98 252 136 214 150S138 146 92 196" stroke="#d4a843" strokeOpacity=".16" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M320 128C292 134 274 160 248 172S196 178 168 214" stroke="#1d8fa3" strokeOpacity=".1" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export default function MunicipalitiesScreen() {
  const reduceMotion = useReducedMotion();
  const images = useMunicipalityImages();
  const [leaving, setLeaving] = useState(null);
  const timer = useRef(null);

  useEffect(() => {
    document.title = 'Municipios · TEJIDO';
    loadMunicipalityImages().then(preloadCovers);
    return () => window.clearTimeout(timer.current);
  }, []);

  function handleClick(event, slug) {
    const card = event.currentTarget;
    if (reduceMotion) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (leaving) return;
    setLeaving(slug);
    timer.current = window.setTimeout(() => {
      // Caja de la imagen de la tarjeta tal como se ve en pantalla (con la escala del rebote), medida ANTES de
      // subir: la pagina del municipio se pinta arriba del todo y la portada crece desde ese mismo lugar de la
      // pantalla (en movil la tarjeta pulsada puede estar muy abajo en la pagina).
      const box = card.querySelector('[data-imagen-tarjeta]') || card;
      startMorph(slug, box.getBoundingClientRect(), { radius: CARD_IMAGE_RADIUS });
      window.scrollTo(0, 0);
      window.location.hash = `municipio/${slug}`;
    }, BOUNCE_MS);
  }

  const cardState = (slug) => {
    if (!leaving) return { opacity: 1, scale: 1 };
    return leaving === slug ? { opacity: 1, scale: [1, 0.95, 1.08] } : { opacity: 0, scale: 0.9 };
  };
  const enter = (index) => (reduceMotion ? {} : {
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.42, delay: 0.08 + index * 0.06, ease: EASE },
  });

  return (
    <section className={`${SCREEN_SECTION} relative isolate overflow-hidden`} aria-labelledby="municipios-titulo">
      <ScreenBackdrop color="naranja" />
      <CornerThreads className="top-0 right-0" />
      <CornerThreads className="bottom-0 left-0 rotate-180" />
      <div className="max-w-[980px]">
        <ScreenIntro id="municipios-titulo" srPrefix="Municipios del Bajo Cauca antioqueño." eyebrow="Bajo Cauca antioqueño"
          title="ELIGE UN TERRITORIO Y ENTRA A SU {MEMORIA, SU GENTE Y SU TALENTO}" color="naranja" className="mb-0" />

        <ul className="mt-12 grid list-none grid-cols-1 gap-6 p-0 min-[600px]:grid-cols-2 min-[1024px]:grid-cols-3 max600:mt-9" data-tarjetas-municipios>
          {MUNICIPALITY_LIST.map((municipality, index) => (
            <li
              key={municipality.slug}
              className="hover:[animation-play-state:paused] focus-within:[animation-play-state:paused]"
              // Propiedades sueltas (no el atajo `animation`): el atajo en linea fijaria animation-play-state y la pausa
              // del hover/foco (clase) no ganaria.
              style={reduceMotion ? undefined : {
                '--muni-float': '-4px', animationName: 'muniFloat', animationDuration: `${5.2 + index * 0.65}s`, animationTimingFunction: 'ease-in-out',
                animationDelay: `${-index * 1.4}s`, animationIterationCount: 'infinite',
              }}
            >
              <motion.div className="h-full" {...enter(index)}>
                <MunicipalityCard
                  municipality={municipality}
                  image={images?.[municipality.slug]?.card_url || null}
                  eager={index < 3}
                  initial={false}
                  animate={cardState(municipality.slug)}
                  transition={{ duration: BOUNCE_MS / 1000, ease: 'easeOut' }}
                  onClick={(event) => handleClick(event, municipality.slug)}
                />
              </motion.div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
