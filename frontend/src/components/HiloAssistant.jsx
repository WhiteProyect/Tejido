/**
 * HILOASSISTANT.JSX — Asistente Virtual con Personalidad
 *
 * Hilo es el guía virtual de TEJIDO. No es solo un botón — es un compañero
 * que reacciona a lo que haces en la plataforma.
 *
 * Estructura (rediseño visual 2026-11, "anillo de hilos"; piezas en components/hilo/):
 * - Lanzador (HiloLauncher): cápsula tinta "Habla con Hilo · Guía de Caucasia" a la izquierda de Hilo, que
 *   crece con la pantalla, y un susurro contextual ARRIBA de Hilo (prop `screen`) que se esconde a los 5 s.
 * - Panel, Brújula en dos fases: Fase 1 (HiloWelcome), bienvenida con el saludo por la hora y el botón
 *   "Entrar a navegación circular"; Fase 2 (HiloRing), anillo de cuatro hebras trenzadas con los cuatro
 *   destinos como nudos a las 10, 2, 8 y 4 en punto. Abrir desde el lanzador empieza siempre en la Fase 1;
 *   "Volver a Brújula" desde el chat regresa a la fase en la que estaba.
 * - En móvil el panel es una hoja a pantalla completa que sigue al visualViewport (el teclado no tapa el
 *   campo ni los mensajes; con poco alto, Hilo y el anillo se reducen).
 * - Chat Turístico: reglas por palabras clave contra las publicaciones reales (prop
 *   `publications`), sin IA ni API externa. Si encuentra algo responde con una mini-tarjeta
 *   y píldoras de seguimiento; si no, lo dice sin inventar.
 * - Interacción: indicador de escritura, chips contextuales por pantalla, búsqueda libre por
 *   puntaje, memoria de sesión del chat y reacciones a guardar/compartir (utils/hiloBus.js).
 *
 * Personalidad (sin cambios): saludo según la hora, confeti al descubrir algo, poses que
 * cambian con el contexto y un mensaje si el usuario lleva un rato inactivo.
 *
 * Poses de Hilo (WebP en /images/hilo/, nombradas por su PNG original; ver poseSrc): saluda, senala, lee, piensa, explica,
 * celebra, sorprendido, descubre, teje.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Icon from './Icon.jsx';
import HiloLauncher from './hilo/HiloLauncher.jsx';
import HiloRing from './hilo/HiloRing.jsx';
import HiloWelcome from './hilo/HiloWelcome.jsx';
import { POSE_BY_NODE, REST_POSE, WELCOME_QUESTION, greetingFor, poseSrc, preloadPoses } from './hilo/hiloLook.js';
import { KIND_LABELS } from '../utils/constants.js';
import { branchLabel, branchSlug, isActiveKey } from '../utils/culturalBranches.js';
import { onHiloReaction } from '../utils/hiloBus.js';
import { exploreHash } from '../utils/search.js';

const WHISPER_MS = 5000;
const CHAT_KEY = 'tejido_hilo_chat_v1';
const MAX_STORED_MESSAGES = 30;

/**
 * Brújula: los 4 destinos (nudos del anillo), en el orden del reloj: 10, 2, 8 y 4 en punto.
 * color: hebra y borde del nudo; text: tono de texto de la paleta (>= 4.5:1 sobre crema) para el titulo curvo
 * y el icono. La pose de cada nudo vive en components/hilo/hiloLook.js (POSE_BY_NODE).
 */
const COMPASS = [
  { key: 'mapa', label: 'Recorrer Caucasia', sub: 'El mapa vivo', hash: 'mapa', icon: 'compass', color: '#1d8fa3', text: '#1a7e8f', clock: 10 },
  { key: 'agenda', label: 'Encontrar un plan', sub: 'Eventos y agenda', hash: 'agenda', icon: 'calendar', color: '#d85b36', text: '#a44727', clock: 2 },
  { key: 'oportunidades', label: 'Convocatorias', sub: 'Oportunidades abiertas', hash: 'oportunidades', icon: 'seal', color: '#d4a843', text: '#7a5c12', clock: 8 },
  { key: 'talento', label: 'Conocer gente y talento', sub: 'Quiénes mueven el territorio', hash: 'talento', icon: 'people', color: '#173f36', text: '#173f36', clock: 4 },
];
// La posición de cada nudo es su `clock` (antes KNOT_POSITIONS): HiloRing la convierte en el punto del anillo.
// Acciones secundarias, más discretas que los nudos. [etiqueta, hash, icono, pose]
const SECONDARY = [
  ['Mis guardados', 'guardadas', 'bookmark', 'hilo-lee.png'],
  ['Enviar sugerencia', 'nosotros', 'pen', 'hilo-explica.png'],
];
// Pantallas a las que Hilo lleva al usuario (y cierra el panel).
const NAVIGATES = ['mapa', 'agenda', 'oportunidades', 'talento', 'guardadas', 'nosotros'];

/**
 * Susurros del lanzador según la pantalla activa (route.screen de App).
 */
const WHISPERS = {
  explorar: 'Cada categoría cultural es una puerta. ¿Por cuál entramos?',
  categoria: 'Aquí se juntan los que tejen esta rama. Mira quién la mueve.',
  mapa: 'Seis municipios, un mismo río. Toca uno y te cuento qué pasa ahí.',
  agenda: 'Mira lo que viene en el calendario. ¿Hay plan para el fin de semana?',
  oportunidades: 'Hay convocatorias abiertas. Puede que una sea para ti.',
  talento: 'Detrás de cada nombre hay una historia del Bajo Cauca.',
  guardadas: 'Lo que guardas no se pierde: aquí lo tienes a mano.',
  nosotros: '¿Una idea para TEJIDO? Cuéntanosla, la leemos todas.',
  perfil: 'Este es tu rincón. Desde aquí sigues tu recorrido.',
  moneystack: 'Suena a Caucasia. ¿Le damos play?',
};
const DEFAULT_WHISPER = '¿Te ayudo a descubrir Caucasia?';
const whisperFor = (screen) => WHISPERS[screen] || DEFAULT_WHISPER;

/**
 * Chips de arranque del chat, según la pantalla en la que está el usuario.
 * Reutilizan las intenciones y los destinos que ya conoce el asistente.
 */
const STARTERS = {
  agenda: [
    { label: '¿Qué hay esta noche?', intent: 'evento' },
    { label: 'Planes de fin de semana', intent: 'evento' },
    { label: 'Abrir el mapa', hash: 'mapa' },
  ],
  mapa: [
    { label: '¿Dónde comer?', intent: 'comer' },
    { label: '¿Qué hay esta noche?', intent: 'evento' },
    { label: 'Música y talento', intent: 'talento' },
  ],
  talento: [
    { label: 'Música y talento', intent: 'talento' },
    { label: '¿Qué hay esta noche?', intent: 'evento' },
    { label: 'Ver la agenda', hash: 'agenda' },
  ],
  oportunidades: [
    { label: 'Ver convocatorias', hash: 'oportunidades' },
    { label: 'Música y talento', intent: 'talento' },
    { label: 'Abrir el mapa', hash: 'mapa' },
  ],
  guardadas: [
    { label: 'Mis guardados', hash: 'guardadas' },
    { label: '¿Qué hay esta noche?', intent: 'evento' },
    { label: 'Música y talento', intent: 'talento' },
  ],
  default: [
    { label: '¿Qué hay esta noche?', intent: 'evento' },
    { label: '¿Dónde comer?', intent: 'comer' },
    { label: 'Música y talento', intent: 'talento' },
  ],
};
const startersFor = (screen) => STARTERS[screen] || STARTERS.default;

/**
 * Mensajes reactivos de Hilo según la acción del usuario.
 * Se usan para dar personalidad a las interacciones.
 */
const REACTIVE_MESSAGES = {
  share: [
    '¡Genial! Compartir es tejer comunidad. +10 puntos para ti.',
    '¡Eso! Cada share une más al Bajo Cauca.',
    'Compartido. La gente se entera gracias a ti.',
  ],
  favorite: [
    '¡Buena elección! Lo guardo en tu hilo personal.',
    'Guardado. Ese contenido es especial.',
    'Sumado a tu colección. No se te va a olvidar.',
  ],
  unfavorite: [
    'Lo quité de tu ruta. Cuando quieras vuelve a guardarlo.',
  ],
  interest: [
    '¡Anotado! Ya sé qué te mueve del territorio.',
    'Esa señal me ayuda a mostrarte cosas parecidas.',
    'Me interesa que te interese. Sigo tu hilo.',
  ],
  explore: [
    'Descubriendo el territorio... me encanta.',
    'Cada rincón de Caucasia tiene algo que contar.',
    'Sigues el río de las historias.',
  ],
  idle: [
    '¿Sigues ahí? Puedo contarte algo del Bajo Cauca.',
    'Hey, no te vayas sin explorar todo.',
    'Hay mucho por descubrir aún.',
  ],
};

/**
 * Elige un mensaje aleatorio de una lista.
 */
function pickRandom(messages) {
  return messages[Math.floor(Math.random() * messages.length)];
}

/**
 * Genera confetti simple usando CSS animations (sin librería externa).
 * Crea partículas de colores que caen y desaparecen.
 */
function triggerConfetti() {
  const container = document.createElement('div');
  container.className = 'hilo-confetti-container';
  container.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;';

  const colors = ['#d4a843', '#1d8fa3', '#d85b36', '#8a4f7d', '#75b79b', '#f4b942'];

  for (let i = 0; i < 30; i++) {
    const particle = document.createElement('div');
    const color = colors[Math.floor(Math.random() * colors.length)];
    const left = Math.random() * 100;
    const delay = Math.random() * 0.5;
    const size = 6 + Math.random() * 8;

    particle.style.cssText = `
      position:absolute;
      top:-20px;
      left:${left}%;
      width:${size}px;
      height:${size}px;
      background:${color};
      border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
      animation:hiloConfettiFall ${1.5 + Math.random()}s ease-out ${delay}s forwards;
    `;
    container.appendChild(particle);
  }

  document.body.appendChild(container);
  // Limpiar después de la animación
  setTimeout(() => container.remove(), 3000);
}

// ─── Chat Turístico: intenciones por palabras clave ─────────────────────────
// Sin IA: se normaliza el texto (minúsculas, sin tildes) y la primera intención con una
// palabra clave presente decide el filtro sobre las publicaciones reales. Cada intención
// trae su frase en voz Hilo y sus píldoras de seguimiento.
const normalize = (value) => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const textOf = (pub) => normalize([pub.title, pub.summary, pub.location].filter(Boolean).join(' '));
const timeOf = (value) => (value ? new Date(value).getTime() : NaN);

// Eventos: primero los que vienen (el más próximo), luego los ya pasados (el más reciente).
function byUpcoming(a, b) {
  const now = Date.now();
  const ta = timeOf(a.start_date);
  const tb = timeOf(b.start_date);
  const fa = ta >= now;
  const fb = tb >= now;
  if (fa !== fb) return fa ? -1 : 1;
  if (Number.isNaN(ta) || Number.isNaN(tb)) return Number.isNaN(ta) - Number.isNaN(tb);
  return fa ? ta - tb : tb - ta;
}

const FOLLOW = {
  otroEvento: { label: 'Ver más eventos', intent: 'evento' },
  comer: { label: '¿Dónde comer?', intent: 'comer' },
  talento: { label: 'Música y talento', intent: 'talento' },
  mapa: { label: 'Abrir Mapa Vivo', hash: 'mapa' },
  agenda: { label: 'Ver la agenda', hash: 'agenda' },
};

const INTENTS = [
  {
    key: 'comer',
    words: ['comer', 'come', 'comida', 'comidas', 'comiendo', 'restaurante', 'gastronomia', 'gastronomico', 'hambre', 'cocina', 'almorzar', 'cenar', 'desayunar'],
    // Gastronomía cultural, o publicaciones que hablan de cocina/comida.
    filter: (pub) => pub.cultural_category === 'GASTRONOMIA_CULTURAL' || /gastronom|cocina|comida|sabor/.test(textOf(pub)),
    say: (pub, more) => `Para el antojo, mira "${pub.title}".${more ? ` Tengo ${more} más con sabor a Caucasia.` : ''}`,
    follow: [FOLLOW.otroEvento, FOLLOW.mapa],
  },
  {
    key: 'evento',
    words: ['evento', 'eventos', 'plan', 'planes', 'hoy', 'esta noche', 'que hacer', 'fiesta', 'festival', 'concierto', 'fin de semana', 'agenda'],
    filter: (pub) => pub.kind === 'EVENTO',
    sort: byUpcoming,
    say: (pub, more) => `Un plan: "${pub.title}"${pub.start_date ? `, el ${new Date(pub.start_date).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}` : ''}.${more ? ` Hay ${more} plan${more === 1 ? '' : 'es'} más en la agenda.` : ''}`,
    follow: [FOLLOW.otroEvento, FOLLOW.agenda, FOLLOW.mapa],
  },
  {
    key: 'talento',
    words: ['musica', 'arte', 'artista', 'artistas', 'talento', 'talentos', 'cantante', 'banda', 'baile', 'fotografia'],
    filter: (pub) => pub.cultural_category === 'MUSICA' || pub.kind === 'TALENTO',
    say: (pub, more) => `Te presento "${pub.title}".${more ? ` Y hay ${more} más que suenan a territorio.` : ''}`,
    follow: [FOLLOW.otroEvento, FOLLOW.mapa],
  },
  {
    key: 'hospedaje',
    words: ['dormir', 'hotel', 'hoteles', 'hospedaje', 'alojamiento', 'hostal', 'quedarme'],
    // No hay una categoría de hospedaje: se buscan lugares y se dice con honestidad.
    filter: (pub) => pub.kind === 'LUGAR',
    say: (pub) => `Aún no tengo hospedajes registrados como tal, pero este lugar puede orientarte: "${pub.title}".`,
    follow: [FOLLOW.mapa, FOLLOW.comer],
  },
];
const FREE_SEARCH_FOLLOW = [FOLLOW.otroEvento, FOLLOW.comer, FOLLOW.mapa];
const NOT_FOUND = 'No encontré nada con eso. Prueba con otro nombre, evento o lugar del Bajo Cauca.';

// Palabras vacías que no aportan a la búsqueda libre.
const STOPWORDS = new Set([
  'de', 'la', 'el', 'que', 'en', 'un', 'una', 'y', 'o', 'hay', 'para', 'por', 'con', 'del',
  'los', 'las', 'me', 'mi', 'tu', 'es', 'esta', 'este', 'como', 'donde', 'cuando', 'quien',
  'cual', 'al', 'se', 'su', 'mas', 'pero', 'muy', 'sin', 'sobre', 'entre', 'hasta', 'desde',
  'lo', 'le', 'les', 'algo', 'quiero', 'busco', 'ver', 'conocer', 'recomiendame',
]);

function tokensOf(text) {
  return normalize(text)
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

// Puntúa una publicación según dónde aparecen las palabras buscadas.
function scorePublication(pub, tokens) {
  const title = normalize(pub.title || '');
  const summary = normalize(pub.summary || '');
  const location = normalize(pub.location || '');
  const meta = normalize([
    pub.cultural_category && branchLabel(pub.cultural_category),
    KIND_LABELS[pub.kind],
    pub.cultural_category,
  ].filter(Boolean).join(' '));
  let score = 0;
  for (const token of tokens) {
    if (title.includes(token)) score += 4;
    else if (location.includes(token)) score += 3;
    else if (meta.includes(token)) score += 2;
    else if (summary.includes(token)) score += 1;
  }
  return score;
}

function detectIntent(text) {
  const normalized = ` ${normalize(text).replace(/[^a-z0-9ñ ]+/g, ' ')} `;
  return INTENTS.find((intent) => intent.words.some((word) => normalized.includes(` ${word} `)));
}

// Devuelve { text, publication?, follow, pose } para un intento (offset = "ver otro").
function answerIntent(intent, publications, offset = 0) {
  const results = publications.filter(intent.filter);
  if (intent.sort) results.sort(intent.sort);
  if (!results.length) return { text: NOT_FOUND, follow: [FOLLOW.mapa, FOLLOW.agenda], pose: 'hilo-piensa.png', celebrate: false };
  const publication = results[offset % results.length];
  return {
    text: intent.say(publication, results.length - 1),
    publication,
    follow: intent.follow,
    pose: 'hilo-descubre.png',
    intent: intent.key,
    offset,
    celebrate: offset === 0,
  };
}

function answerFreeText(text, publications, offset = 0) {
  const tokens = tokensOf(text);
  const scored = publications
    .map((pub) => ({ pub, score: scorePublication(pub, tokens) }))
    .filter((entry) => entry.score >= 3)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.pub);

  if (!scored.length) {
    return { text: NOT_FOUND, follow: [FOLLOW.mapa, FOLLOW.agenda], pose: 'hilo-piensa.png', celebrate: false };
  }

  const publication = scored[offset % scored.length];
  const follow = scored.length > 1
    ? [{ label: 'Ver otra coincidencia', freeText: text, offset }, { label: 'Ver en Explorar', explore: text }, ...FREE_SEARCH_FOLLOW]
    : [{ label: 'Ver en Explorar', explore: text }, ...FREE_SEARCH_FOLLOW];

  return {
    text: `¡Encontré algo! "${publication.title}" — ${publication.location || 'Caucasia'}`,
    publication,
    follow,
    pose: 'hilo-sorprendido.png',
    freeText: text,
    offset,
    celebrate: offset === 0,
  };
}

// Lee la conversación guardada en la sesión (sobrevive a un recargo de página).
function loadConversation() {
  try {
    const raw = sessionStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_STORED_MESSAGES) : [];
  } catch {
    return [];
  }
}

// Guarda solo lo necesario de cada publicación, para no inflar el sessionStorage.
function slimConversation(conversation) {
  return conversation.slice(-MAX_STORED_MESSAGES).map((item) => (item.publication ? {
    ...item,
    publication: {
      id: item.publication.id,
      title: item.publication.title,
      location: item.publication.location,
      cultural_category: item.publication.cultural_category,
      kind: item.publication.kind,
    },
  } : item));
}

/**
 * Mini-tarjeta de una publicación dentro del chat. "Ver detalle" abre su página
 * (#publicacion/<id>); la categoría queda como enlace secundario.
 */
function HiloMiniCard({ publication, onNavigate }) {
  // Solo las ramas activas tienen pagina de categoria (utils/culturalBranches.js).
  const slug = isActiveKey(publication.cultural_category) ? branchSlug(publication.cultural_category) : null;
  const place = (publication.location || 'Caucasia').split(',')[0].trim();
  const meta = [(publication.cultural_category && branchLabel(publication.cultural_category)) || KIND_LABELS[publication.kind], place].filter(Boolean);
  return (
    <div className="mt-2 rounded-[16px] border-[1.5px] border-river bg-white p-3.5">
      <p className="m-0 truncate text-[10px] font-extrabold uppercase tracking-[.14em] text-river" title={publication.location || 'Caucasia'}>{meta.join(' · ')}</p>
      <p className="mt-1 mb-2.5 font-sans text-[15px] font-bold leading-[1.25] tracking-[-.01em] text-ink">{publication.title}</p>
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={`#publicacion/${publication.id}`}
          onClick={onNavigate}
          className="inline-flex items-center gap-1.5 rounded-full bg-river py-1.5 px-3 text-[12px] font-bold text-white no-underline transition-colors duration-200 hover:bg-[#167585] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Ver detalle <Icon name="arrow-right" className="size-3.5" strokeWidth={2} />
        </a>
        {slug && (
          <a
            href={`#categoria/${slug}`}
            onClick={onNavigate}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(29,143,163,.3)] py-1.5 px-3 text-[12px] font-bold text-river no-underline transition-colors duration-200 hover:bg-[rgba(29,143,163,.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Ver categoría
          </a>
        )}
      </div>
    </div>
  );
}

// Chips de arranque: la misma pieza en la Brújula y en el chat vacío.
function StarterChips({ items, onPick }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => onPick(item)}
          className="cursor-pointer rounded-full border border-gold bg-[rgba(212,168,67,.12)] py-1.5 px-3 text-[12px] font-bold text-[#7a5c12] transition-colors duration-200 hover:bg-[rgba(212,168,67,.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export default function HiloAssistant({ publications = [], screen = '' }) {
  /** Si el panel de Hilo está abierto */
  const [open, setOpen] = useState(false);
  /** Vista del panel: la Brújula (destinos) o el Chat Turístico */
  const [view, setView] = useState('brujula');
  /** Fase de la Brújula: bienvenida (Fase 1) o anillo (Fase 2). Se conserva al ir y volver del chat. */
  const [phase, setPhase] = useState('bienvenida');
  /** Alto visible en móvil (visualViewport): la hoja sigue al teclado */
  const [viewport, setViewport] = useState(null);
  const reduceMotion = useReducedMotion();
  /** Pose actual de Hilo (imagen PNG) */
  const [pose, setPose] = useState(REST_POSE);
  /** Mensaje actual de Hilo (el susurro del lanzador) */
  const [message, setMessage] = useState(() => `${greetingFor()}${whisperFor(screen)}`);
  /** Si el susurro está visible (se esconde solo a los 5 s) */
  const [whisperVisible, setWhisperVisible] = useState(true);
  /** Texto del input de búsqueda */
  const [input, setInput] = useState('');
  /** Historial de conversación (persistido en la sesión) */
  const [conversation, setConversation] = useState(loadConversation);
  /** Hilo está "escribiendo" su respuesta */
  const [typing, setTyping] = useState(false);
  /** Aviso breve de Hilo cuando reacciona con el panel abierto en el telar */
  const [reactionNote, setReactionNote] = useState('');
  /** Timestamp de la última interacción (para detectar idle) */
  const lastInteractionRef = useRef(Date.now());
  /** Si Hilo ya habló en idle durante esta sesión */
  const idleMessageRef = useRef(false);
  const chatEndRef = useRef(null);
  const firstScreenRef = useRef(true);
  const panelRef = useRef(null);
  const launcherRef = useRef(null);
  const typingTimerRef = useRef(null);
  const reactionTimerRef = useRef(null);

  /**
   * Detecta inactividad del usuario y Hilo reacciona una sola vez por sesión.
   * Si el usuario no hace nada por 60 segundos, Hilo dice algo.
   */
  useEffect(() => {
    const interval = setInterval(() => {
      if (open || idleMessageRef.current) return;
      if (document.visibilityState !== 'visible') return;
      const elapsed = Date.now() - lastInteractionRef.current;
      if (elapsed <= 60000) return;
      idleMessageRef.current = true;
      setMessage(pickRandom(REACTIVE_MESSAGES.idle));
      setPose('hilo-piensa.png');
      setTimeout(() => setPose(REST_POSE), 5200);
    }, 10000); // Revisar cada 10 segundos

    return () => clearInterval(interval);
  }, [open]);

  // Susurro contextual al cambiar de pantalla (el primero ya trae el saludo).
  useEffect(() => {
    if (firstScreenRef.current) { firstScreenRef.current = false; return; }
    setMessage(whisperFor(screen));
  }, [screen]);

  // Cada mensaje nuevo se muestra en el susurro y se esconde solo a los 5 s.
  useEffect(() => {
    if (!message || open) return undefined;
    setWhisperVisible(true);
    const timer = setTimeout(() => setWhisperVisible(false), WHISPER_MS);
    return () => clearTimeout(timer);
  }, [message, open]);

  // El chat baja solo al último mensaje (o al indicador de escritura).
  useEffect(() => {
    if (view === 'chat') chatEndRef.current?.scrollIntoView({ block: 'end' });
  }, [conversation, view, typing]);

  // Persistencia: la conversación sobrevive a un recargo de página.
  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_KEY, JSON.stringify(slimConversation(conversation)));
    } catch {
      // Si el navegador bloquea el storage, el chat sigue funcionando en memoria.
    }
  }, [conversation]);

  // Reacciones a acciones hechas fuera del panel (guardar, compartir).
  useEffect(() => onHiloReaction(({ kind }) => {
    const messages = REACTIVE_MESSAGES[kind];
    if (!messages) return;
    const text = pickRandom(messages);
    const nextPose = kind === 'favorite' ? 'hilo-celebra.png'
      : kind === 'share' ? 'hilo-teje.png'
        : kind === 'interest' ? 'hilo-senala.png'
          : 'hilo-lee.png';

    if (!open) {
      setMessage(text);
      setPose(nextPose);
      setTimeout(() => setPose(REST_POSE), 5200);
      return;
    }
    if (view === 'chat') {
      setConversation((current) => [...current, { type: 'hilo', text, pose: nextPose, follow: [] }]);
      return;
    }
    setReactionNote(text);
    clearTimeout(reactionTimerRef.current);
    reactionTimerRef.current = setTimeout(() => setReactionNote(''), 5000);
  }), [open, view]);

  // Escape cierra el panel y devuelve el foco al lanzador.
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key !== 'Escape') return;
      close();
      launcherRef.current?.focus();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Al abrir, el foco entra en el panel (lectores de pantalla y teclado) y se precargan las poses.
  useEffect(() => {
    if (!open) return;
    preloadPoses();
    panelRef.current?.focus();
  }, [open]);

  // Móvil: la hoja ocupa el alto VISIBLE (visualViewport), así el teclado virtual no tapa el campo ni los
  // mensajes. Con poco alto (teclado abierto, pantallas bajas) Hilo y el anillo se reducen.
  useEffect(() => {
    if (!open) return undefined;
    const vv = window.visualViewport;
    const update = () => setViewport({
      height: vv ? vv.height : window.innerHeight,
      top: vv ? vv.offsetTop : 0,
      mobile: window.innerWidth <= 600,
    });
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [open]);

  // Limpieza de temporizadores al desmontar.
  useEffect(() => () => {
    clearTimeout(typingTimerRef.current);
    clearTimeout(reactionTimerRef.current);
  }, []);

  /**
   * Registra una interacción del usuario (resetea el timer de idle).
   */
  const recordInteraction = useCallback(() => {
    lastInteractionRef.current = Date.now();
  }, []);

  /**
   * Cierra el panel de Hilo.
   */
  function close() {
    setOpen(false);
    setView('brujula');
    setPose(REST_POSE);
    setMessage('Aquí estaré cuando me necesites.');
  }

  /**
   * Lleva al usuario a una pantalla y cierra el panel.
   */
  function goTo(hash, nextPose) {
    recordInteraction();
    if (nextPose) setPose(nextPose);
    if (!NAVIGATES.includes(hash)) return;
    setOpen(false);
    setView('brujula');
    setMessage('Te traje hasta aquí. Sigue explorando.');
    window.location.hash = hash;
  }

  /**
   * Agrega al chat la pregunta del usuario y la respuesta de Hilo.
   * Hilo "piensa" un instante antes de responder, como un personaje.
   */
  function pushAnswer(userText, answer) {
    setView('chat');
    setTyping(true);
    setPose('hilo-piensa.png');
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setTyping(false);
      setPose(answer.pose);
      setConversation((current) => [...current, { type: 'user', text: userText }, { type: 'hilo', ...answer }]);
      if (answer.publication && answer.celebrate) {
        setTimeout(() => {
          setPose('hilo-descubre.png');
          triggerConfetti();
        }, 300);
      }
    }, 650);
  }

  /**
   * Maneja el envío de un mensaje del Chat Turístico.
   */
  function sendMessage(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;
    recordInteraction();
    const intent = detectIntent(text);
    pushAnswer(text, intent ? answerIntent(intent, publications) : answerFreeText(text, publications));
    setInput('');
  }

  /**
   * Píldora de seguimiento: relanza una intención (mostrando otro resultado) o navega.
   */
  function follow(item, previous) {
    recordInteraction();
    if (item.hash) { goTo(item.hash, 'hilo-senala.png'); return; }
    // Búsqueda libre: abrir Explorar con el mismo texto en el hash.
    if (item.explore) {
      setOpen(false);
      setView('brujula');
      setMessage('Te dejo en Explorar con tu búsqueda.');
      window.location.hash = exploreHash({ q: item.explore }).replace('#', '');
      return;
    }

    if (item.freeText) {
      const offset = (item.offset ?? previous?.offset ?? 0) + 1;
      let answer = answerFreeText(item.freeText, publications, offset);
      // No repetir justo lo que se acaba de mostrar.
      if (answer.publication && answer.publication.id === previous?.publication?.id) {
        answer = answerFreeText(item.freeText, publications, offset + 1);
      }
      pushAnswer(item.label, answer);
      return;
    }

    const intent = INTENTS.find((candidate) => candidate.key === item.intent);
    if (!intent) return;
    let answer = answerIntent(intent, publications, previous?.intent === intent.key ? (previous.offset ?? 0) + 1 : 0);
    // No repetir justo lo que se acaba de mostrar (p. ej. "Ver más eventos" tras una comida).
    if (answer.publication && answer.publication.id === previous?.publication?.id) {
      answer = answerIntent(intent, publications, (answer.offset ?? 0) + 1);
    }
    pushAnswer(item.label, answer);
  }

  /**
   * Chip de arranque: navega o lanza una intención, igual que una píldora.
   */
  function runStarter(starter) {
    recordInteraction();
    if (starter.hash) { goTo(starter.hash, 'hilo-senala.png'); return; }
    if (starter.text) { pushAnswer(starter.label, answerFreeText(starter.text, publications)); return; }
    const intent = INTENTS.find((candidate) => candidate.key === starter.intent);
    if (intent) pushAnswer(starter.label, answerIntent(intent, publications));
  }

  /**
   * Vacía la conversación sin cerrar el panel.
   */
  function resetChat() {
    setConversation([]);
    try { sessionStorage.removeItem(CHAT_KEY); } catch { /* storage bloqueado */ }
    setTyping(false);
    setView('brujula');
    setPose(REST_POSE);
  }

  /**
   * Mantiene el foco dentro del panel mientras está abierto (Tab / Shift+Tab).
   */
  function trapFocus(event) {
    if (event.key !== 'Tab' || !panelRef.current) return;
    const focusables = panelRef.current.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const whisperShown = !open && whisperVisible && Boolean(message);
  const starters = startersFor(screen);
  const welcome = `${greetingFor()}${WELCOME_QUESTION}`;
  const compact = Boolean(viewport && viewport.height < 560);
  const sheetStyle = viewport?.mobile ? { top: viewport.top, height: viewport.height } : undefined;
  const panelMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12 } }
    : { initial: { opacity: 0, scale: 0.9 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.92 }, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } };
  const stepMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.1 } }
    : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } };
  const messageMotion = reduceMotion ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.22, ease: 'easeOut' } };
  const step = view === 'chat' ? 'chat' : phase;

  function openPanel() {
    setOpen(true);
    setView('brujula');
    setPhase('bienvenida');
    setMessage('');
    setPose(REST_POSE);
    recordInteraction();
  }

  const suggestions = (
    <>
      <p className="m-0 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.16em] text-muted">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        Hilo te sugiere
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </p>
      <div className="mt-2.5">
        <StarterChips items={starters} onPick={runStarter} />
      </div>
      {reactionNote && (
        <p className="mt-3 mb-0 rounded-[14px] border border-[rgba(29,143,163,.25)] bg-[rgba(29,143,163,.08)] py-2 px-3 font-display text-[13px] leading-[1.3] text-ink motion-safe:animate-[hilo-whisper_.35s_ease-out]" aria-live="polite">
          {reactionNote}
        </p>
      )}
      <div className="mt-3.5 flex flex-wrap gap-2">
        {SECONDARY.map(([label, hash, icon, nextPose]) => (
          <button
            key={hash}
            type="button"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(138,79,125,.25)] bg-cream py-2 px-3.5 text-[12px] font-bold text-purple transition-colors duration-200 hover:border-purple focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            onClick={() => goTo(hash, nextPose)}
          >
            <Icon name={icon} className="size-3.5" strokeWidth={1.8} /> {label}
          </button>
        ))}
      </div>
      <p className="mt-5 mb-0 text-center font-display text-[12px] leading-[1.35] text-muted">
        Cada conversación teje un hilo nuevo en el Bajo Cauca.
      </p>
    </>
  );

  return (
    <section
      // En el perfil de talento, en movil, sube por encima de su barra fija de "Contratar".
      className={`fixed right-[18px] z-70 font-sans max600:right-2 ${screen === 'talento-perfil' ? 'bottom-3 max768:bottom-[96px]' : 'bottom-[calc(var(--barra-inferior,0px)+12px)] max600:bottom-[calc(var(--barra-inferior,0px)+8px)]'}`}
      aria-label="Asistente virtual de TEJIDO"
    >
      {!open && (
        <HiloLauncher
          pose={pose}
          message={message}
          whisperShown={whisperShown}
          onHideWhisper={() => setWhisperVisible(false)}
          onOpen={openPanel}
          onPreload={preloadPoses}
          launcherRef={launcherRef}
        />
      )}

      {/* Panel: se abre desde el lanzador (escalado y fundido con origen abajo a la derecha) */}
      <AnimatePresence>
        {open && (
          <motion.aside
            key="panel"
            ref={panelRef}
            tabIndex={-1}
            onKeyDown={trapFocus}
            className="fixed bottom-[18px] right-[18px] flex h-[min(730px,calc(100dvh-36px))] w-[min(510px,calc(100vw-36px))] flex-col overflow-hidden rounded-[32px] border border-[rgba(23,58,49,.14)] bg-[#fffaf0] outline-none [box-shadow:0_30px_90px_rgba(23,58,49,.32)] max600:inset-x-0 max600:top-0 max600:bottom-auto max600:h-dvh max600:w-auto max600:rounded-none max600:border-0"
            style={{ transformOrigin: 'bottom right', ...sheetStyle }}
            role="dialog"
            aria-modal="true"
            aria-label="Conversación con Hilo"
            data-hilo-panel={step}
            data-compacto={compact || undefined}
            {...panelMotion}
          >
            {/* Barra superior */}
            <div className="relative flex shrink-0 items-center gap-2 bg-ink py-2.5 pr-3 pl-4 text-white">
              {view === 'chat' ? (
                <button
                  type="button"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[rgba(255,255,255,.14)] py-1.5 px-3 text-[12px] font-bold text-white hover:bg-[rgba(255,255,255,.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  onClick={() => { setView('brujula'); setPose(REST_POSE); }}
                  data-volver-brujula
                >
                  <Icon name="arrow-left" className="size-3.5" strokeWidth={2} /> Volver a Brújula
                </button>
              ) : (
                <>
                  <span className="relative flex size-2 shrink-0" aria-hidden="true">
                    <span className="absolute inset-0 rounded-full bg-river opacity-60 motion-safe:animate-ping" />
                    <span className="relative size-2 rounded-full bg-river" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold uppercase tracking-[.13em] text-white/80">
                    Hilo está contigo · Descubre Caucasia
                  </span>
                </>
              )}
              <button
                className="ml-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-[rgba(255,255,255,.16)] text-[20px] leading-none text-white hover:bg-[rgba(255,255,255,.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                type="button"
                onClick={close}
                aria-label="Cerrar asistente"
              >
                &times;
              </button>
            </div>

            {/* En el chat, Hilo sigue presente en escritorio; en móvil (o con poco alto) cede el espacio. */}
            {view === 'chat' && !compact && (
              <div className="flex shrink-0 items-end gap-3 border-b border-b-[rgba(23,58,49,.1)] bg-[#cde5d5] px-5 pt-2 max600:hidden">
                <img className="h-[78px] w-[64px] shrink-0 object-contain object-bottom [filter:drop-shadow(0_8px_10px_rgba(23,58,49,.16))]" src={poseSrc(pose)} alt="Hilo, guía de TEJIDO" />
                <p className="m-0 pb-3 text-[13px] font-bold leading-[1.3] text-ink">
                  Pregúntame por planes, comida, música o lugares.
                </p>
              </div>
            )}

            {/* Cuerpo: Fase 1, Fase 2 o el Chat Turístico (transición suave entre ellos) */}
            <div className="min-h-0 flex-1 overflow-auto bg-[#fffaf0] px-[18px] pt-4 pb-3 max600:px-3" data-hilo-cuerpo>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={step} {...stepMotion}>
                  {step === 'bienvenida' && (
                    <>
                      <HiloWelcome greeting={welcome} compact={compact} onEnterRing={() => { recordInteraction(); setPhase('anillo'); }} />
                      <div className="mt-4">{suggestions}</div>
                    </>
                  )}

                  {step === 'anillo' && (
                    <div className="grid gap-3" data-hilo-fase-anillo>
                      <div className={compact ? 'mx-auto w-full max-w-[230px]' : ''}>
                        <HiloRing nodes={COMPASS} onGo={(node) => goTo(node.hash, POSE_BY_NODE[node.key])} />
                      </div>
                      <p className="relative m-0 mx-auto max-w-[340px] rounded-[18px] border-[1.5px] border-gold bg-[#fffdf8] py-2.5 px-4 text-center font-display text-[14px] leading-[1.35] text-ink" data-hilo-saludo>
                        {welcome}
                      </p>
                      {reactionNote && (
                        <p className="m-0 rounded-[14px] border border-[rgba(29,143,163,.25)] bg-[rgba(29,143,163,.08)] py-2 px-3 font-display text-[13px] leading-[1.3] text-ink" aria-live="polite">{reactionNote}</p>
                      )}
                      {/* Fila de chips que se desplaza en horizontal, sin barra visible */}
                      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Hilo te sugiere" data-fila-chips>
                        {starters.map((item) => (
                          <button key={item.label} type="button" onClick={() => runStarter(item)}
                            className="shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-gold bg-[rgba(212,168,67,.12)] py-1.5 px-3 text-[12px] font-bold text-[#7a5c12] transition-colors duration-200 hover:bg-[rgba(212,168,67,.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                            {item.label}
                          </button>
                        ))}
                        {SECONDARY.map(([label, hash, icon, nextPose]) => (
                          <button key={hash} type="button" onClick={() => goTo(hash, nextPose)}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[rgba(138,79,125,.25)] bg-cream py-1.5 px-3 text-[12px] font-bold text-purple transition-colors duration-200 hover:border-purple focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                            <Icon name={icon} className="size-3.5" strokeWidth={1.8} /> {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {step === 'chat' && (
                    <div aria-live="polite" role="log" aria-label="Conversación con Hilo">
                      {conversation.length === 0 && !typing && (
                        <div className="mb-3">
                          <p className="m-0 mb-2.5 text-[13px] text-muted">Escribe abajo o empieza con una idea:</p>
                          <StarterChips items={starters} onPick={runStarter} />
                        </div>
                      )}
                      {conversation.length > 0 && (
                        <div className="mb-2 flex justify-end">
                          <button
                            type="button"
                            className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-bold text-muted underline underline-offset-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                            onClick={resetChat}
                          >
                            Empezar de nuevo
                          </button>
                        </div>
                      )}
                      {conversation.map((item, index) => (item.type === 'user' ? (
                        <motion.p key={index} className="mt-0 mb-2.5 ml-auto w-fit max-w-[85%] rounded-[16px] rounded-br-[5px] bg-ink py-2.5 px-[13px] text-[13px] leading-[1.45] text-white" data-mensaje="usuario" {...messageMotion}>{item.text}</motion.p>
                      ) : (
                        <motion.div key={index} className="mb-3.5 flex items-start gap-2" data-mensaje="hilo" {...messageMotion}>
                          <img className="mt-0.5 h-10 w-[34px] shrink-0 object-contain object-top" src={poseSrc(item.pose)} alt="" aria-hidden="true" />
                          <div className="min-w-0 max-w-[85%]">
                            <p className="m-0 rounded-[16px] rounded-tl-[5px] border border-line bg-white py-2.5 px-[13px] text-[13px] leading-[1.45] text-ink">{item.text}</p>
                            {item.publication && <HiloMiniCard publication={item.publication} onNavigate={() => { recordInteraction(); setOpen(false); setView('brujula'); }} />}
                            {!typing && index === conversation.length - 1 && item.follow?.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {item.follow.map((pill) => (
                                  <button key={pill.label} type="button" className="cursor-pointer rounded-full border border-gold bg-[rgba(212,168,67,.12)] py-1.5 px-3 text-[12px] font-bold text-[#7a5c12] transition-colors duration-200 hover:bg-[rgba(212,168,67,.24)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" onClick={() => follow(pill, item)}>
                                    {pill.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )))}
                      {typing && (
                        <motion.div className="mb-3.5 flex items-start gap-2" aria-label="Hilo está escribiendo" data-escribiendo {...messageMotion}>
                          <img className="mt-0.5 h-10 w-[34px] shrink-0 object-contain object-top" src={poseSrc('hilo-piensa.png')} alt="" aria-hidden="true" />
                          <div className="flex items-center gap-1.5 rounded-[16px] rounded-tl-[5px] border border-line bg-white py-3 px-[13px]">
                            <span className="size-1.5 rounded-full bg-muted motion-safe:animate-bounce" />
                            <span className="size-1.5 rounded-full bg-muted motion-safe:animate-bounce [animation-delay:.15s]" />
                            <span className="size-1.5 rounded-full bg-muted motion-safe:animate-bounce [animation-delay:.3s]" />
                          </div>
                        </motion.div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Chat Turístico: al tocarlo, el panel pasa a la vista de conversación. Fijo abajo. */}
            <form className="flex shrink-0 gap-2 border-t border-t-line bg-[#fffaf0] px-4 pt-3 pb-4 max600:px-3 max600:pb-3" onSubmit={sendMessage} data-hilo-campo>
              <label className="sr-only" htmlFor="hilo-input">
                Chat Turístico: pregúntale a Hilo
              </label>
              <input
                className="min-w-0 flex-1 rounded-[999px] border border-line bg-white py-[13px] px-5 font-sans text-[16px] outline-0 focus:border-ink"
                id="hilo-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onFocus={() => setView('chat')}
                placeholder="Chat Turístico: ¿qué buscas?"
                autoComplete="off"
              />
              <button className="grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-[50%] border-0 bg-ink text-white transition-colors duration-200 hover:bg-ink-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" type="submit" aria-label="Enviar">
                <Icon name="send" className="size-5" strokeWidth={1.8} />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </section>
  );
}
