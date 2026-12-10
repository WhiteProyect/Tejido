import HeroInteractive from '../components/HeroInteractive.jsx';
import TimelineSection from '../components/TimelineSection.jsx';
import LoomSection from '../components/history/LoomSection.jsx';
import VideoText from '../components/VideoText.jsx';
import HomeCarousel from './HomeCarousel.jsx';
import HomeMapSection from './HomeMapSection.jsx';
import { BTN_CULTURAL_BASE, BTN_INK_MD } from '../components/uiStyles.js';

// En la invitacion (fondo naranja) el boton cultural va en blanco; el de contorno es propio de aqui.
const BTN_INVITE = `${BTN_CULTURAL_BASE} bg-white text-sunset hover:bg-ink-deep hover:text-white`;
const BTN_OUTLINE = 'bg-transparent border-2 border-solid border-white rounded-[999px] text-white cursor-pointer font-bold py-3.5 px-[30px] transition-all duration-300 ease-[ease] no-underline hover:bg-white hover:text-sunset';

export default function HomeScreen({ onExplore, publications = [] }) {
  return (
    <>
      <HeroInteractive onExplore={onExplore} publications={publications} />

      <HomeCarousel />

      <HomeMapSection publications={publications} />

      {/* Mismo aire que dejaba el padding del Pasaporte antes de la Cronologia. */}
      <VideoText className="mb-[100px] max800:mb-[70px]" />

      {/* Hitos fijos, editables en utils/timelineItems.js (no dependen de la base). */}
      <TimelineSection />

      {/* Portada de la historia del Bajo Cauca: lleva a #historia (screens/HistoryScreen.jsx). */}
      <LoomSection />

      <section className="bg-[linear-gradient(135deg,var(--sunset)_0%,var(--gold)_100%)] mt-[60px] mx-[4vw] mb-0 py-[100px] px-[8vw] rounded-[40px] text-center">
        <div className="max-w-[600px] my-0 mx-auto">
          <h2 className="leading-[.98] text-white text-[length:clamp(40px,5vw,64px)] font-extrabold tracking-[-.01em] mt-0 mx-0 mb-5">¿Listo para <em className="font-display underline underline-offset-8">tejer</em> historia?</h2>
          <p className="text-[rgba(255,255,255,0.9)] text-[18px] leading-[1.7] mt-0 mx-0 mb-8">
            Únete a la comunidad que construye el futuro del Bajo Cauca.
            Comparte, descubre, participa.
          </p>

          {/* Fila del correo: en escritorio, input de 280 px y boton al lado; mas angosto, el input se encoge (min-w-0);
              en <= 480 px se apilan a ancho completo. */}
          <div className="flex gap-3 justify-center mb-10 max480:flex-col max480:items-stretch">
            <input
              type="email"
              className="py-3.5 px-5 border-2 border-solid border-[rgba(255,255,255,0.3)] rounded-[999px] bg-[rgba(255,255,255,0.15)] text-white text-[14px] min-w-0 flex-1 basis-[280px] max-w-[280px] max480:flex-none max480:basis-auto max480:max-w-none max480:w-full backdrop-blur-[10px] placeholder:text-[rgba(255,255,255,0.7)] focus:outline-none focus:border-white focus:bg-[rgba(255,255,255,0.25)]"
              placeholder="Tu correo electrónico"
            />
            <button className={`${BTN_INK_MD} shrink-0 max480:w-full`} type="button">
              Quiero Participar
            </button>
          </div>

          <div className="flex gap-4 justify-center max768:flex-col">
            <button className={BTN_INVITE} type="button" onClick={onExplore}>
              Comenzar Ahora
            </button>
            <a className={BTN_OUTLINE} href="#mapa">
              Ver Mapa
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
