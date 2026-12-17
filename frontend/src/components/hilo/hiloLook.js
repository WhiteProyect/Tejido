// Piezas visuales de Hilo compartidas por el lanzador y el panel (components/HiloAssistant.jsx y components/hilo/):
// saludo por la hora, poses por nudo de la Brujula y su precarga.

// Saludo por la hora LOCAL del navegador: 05:00-11:59 dias, 12:00-18:59 tardes, 19:00-04:59 noches.
// (El susurro del lanzador y la bienvenida del panel usan esta misma funcion.)
export function greetingFor(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return '¡Buenos días! Soy Hilo. ';
  if (hour >= 12 && hour < 19) return '¡Buenas tardes! Soy Hilo. ';
  return '¡Buenas noches! Soy Hilo. ';
}

export const WELCOME_QUESTION = '¿Qué quieres descubrir hoy?';

// Pose de Hilo por nudo de la Brujula. UNICO lugar a cambiar cuando lleguen los sprites de apuntado
// (hilo-apunta-mapa.png, hilo-apunta-agenda.png, hilo-apunta-talento.png, hilo-apunta-oportunidades.png):
// mientras tanto se usan las poses que ya existen en /images/hilo/.
export const POSE_BY_NODE = {
  mapa: 'hilo-senala.png',
  agenda: 'hilo-descubre.png',
  talento: 'hilo-lee.png',
  oportunidades: 'hilo-celebra.png',
  reposo: 'hilo-saluda.png',
};
export const REST_POSE = POSE_BY_NODE.reposo;

// Poses que el panel puede mostrar de inmediato (nudos, reposo y "pensando" del chat). Son WebP de
// 16-76 KB: se precargan al abrir el panel o al pasar por el lanzador para que el cambio no parpadee.
const PRELOAD = [...new Set([...Object.values(POSE_BY_NODE), 'hilo-piensa.png', 'hilo-explica.png'])];
const preloaded = new Map();

// Las poses se nombran por su PNG original ('hilo-saluda.png'); en /images/hilo/ se sirven en WebP, al
// doble del tamano maximo en pantalla (los PNG quedaron en tejido-originales/hilo/).
export const poseSrc = (pose) => `/images/hilo/${pose.replace(/\.png$/, '.webp')}`;

export function preloadPoses() {
  for (const pose of PRELOAD) {
    if (preloaded.has(pose)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = poseSrc(pose);
    // decode() deja la imagen lista para pintar sin parpadeo; si falla, la imagen igual queda en cache.
    img.decode?.().catch(() => {});
    preloaded.set(pose, img);
  }
}
