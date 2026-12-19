import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Footer from './components/Footer.jsx';
import HiloAssistant from './components/HiloAssistant.jsx';
import SiteHeader from './components/SiteHeader.jsx';
import { VerifyEmailBanner } from './components/VerifyEmailNotice.jsx';
import { branchBySlug, useCulturalBranches } from './utils/culturalBranches.js';
import { clearMapReturn } from './utils/mapReturn.js';
import { clearHistoryReturn } from './utils/historyReturn.js';
import { navIndex } from './utils/navSections.js';
import { useToast } from './context/ToastContext.jsx';
import AcceptInviteScreen from './screens/AcceptInviteScreen.jsx';
import { ResetPasswordScreen, VerifyEmailScreen } from './screens/AccountTokenScreens.jsx';
import AdminDashboard from './screens/AdminDashboard.jsx';
import AgendaScreen from './screens/AgendaScreen.jsx';
import ArtistsScreen from './screens/ArtistsScreen.jsx';
import CategoryScreen from './screens/CategoryScreen.jsx';
import GestorDashboard from './screens/GestorDashboard.jsx';
import ArtistScreen from './screens/ArtistScreen.jsx';
import ArtistDashboard from './screens/ArtistDashboard.jsx';
import ArtistMediaKit from './screens/ArtistMediaKit.jsx';
import ExploreScreen from './screens/ExploreScreen.jsx';
import GestorProfileScreen from './screens/GestorProfileScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import MapScreen from './screens/MapScreen.jsx';
import MunicipalitiesScreen from './screens/MunicipalitiesScreen.jsx';
import MunicipalityScreen from './screens/MunicipalityScreen.jsx';
import MoneystackScreen from './screens/MoneystackScreen.jsx';
import LegalScreen from './screens/LegalScreen.jsx';
import LoginScreen from './screens/LoginScreen.jsx';
import NosotrosScreen from './screens/NosotrosScreen.jsx';
import HistoryScreen from './screens/HistoryScreen.jsx';
import NotFoundScreen from './screens/NotFoundScreen.jsx';
import OpportunitiesScreen from './screens/OpportunitiesScreen.jsx';
import ProfileScreen from './screens/ProfileScreen.jsx';
import PublicationScreen from './screens/PublicationScreen.jsx';
import SavedScreen from './screens/SavedScreen.jsx';
import TalentPreviewScreen from './screens/TalentPreviewScreen.jsx';
import TalentProfileScreen from './screens/TalentProfileScreen.jsx';
import TalentScreen from './screens/TalentScreen.jsx';

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('No fue posible cargar los contenidos');
  return response.json();
}

// true tras la primera navegacion dentro de la app: "Volver" puede usar history.back(); un
// enlace compartido abierto en una pestana nueva no tiene a donde volver y va a Explorar.
let hasNavigated = false;

function getRoute() {
  const path = window.location.pathname;
  const hash = window.location.hash.replace('#', '') || '';

  if (path.startsWith('/artistas/')) {
    const slug = path.split('/artistas/')[1]?.split('/')[0];
    const rest = path.split('/artistas/')[1] || '';
    if (rest.includes('/media-kit')) return { screen: 'media-kit', slug };
    if (rest.includes('/dashboard')) return { screen: 'dashboard', slug };
    return { screen: 'artist', slug };
  }

  if (hash.startsWith('artista/')) {
    const slug = hash.split('/')[1];
    if (hash.includes('/media-kit')) return { screen: 'media-kit', slug };
    if (hash.includes('/dashboard')) return { screen: 'dashboard', slug };
    return { screen: 'artist', slug };
  }

  // Pantalla de un municipio: #municipio/<slug> (slugs en utils/municipalities.js; uno invalido
  // lo manda la pantalla a #municipios). El hub es #municipios (cae en el caso general).
  if (hash.startsWith('municipio/')) {
    return { screen: 'municipio', slug: hash.slice('municipio/'.length) };
  }

  // Historia del Bajo Cauca con capitulo: #historia/<capitulo> (#historia sola cae en el caso general). No es
  // una pestaña del header (navSections.js no la conoce: ninguna queda marcada).
  if (hash.startsWith('historia/')) {
    return { screen: 'historia', slug: hash.slice('historia/'.length) };
  }

  // Categoria cultural: #categoria/<slug> (ramas activas, utils/culturalBranches.js).
  if (hash.startsWith('categoria/')) {
    return { screen: 'categoria', slug: hash.slice('categoria/'.length) };
  }

  // Dashboard de gestor con pestana: #gestor-dashboard/<mis-publicaciones|mi-categoria>.
  if (hash.startsWith('gestor-dashboard/')) {
    return { screen: 'gestor-dashboard', slug: hash.slice('gestor-dashboard/'.length) };
  }

  // Perfil publico de un gestor (lider o participante): #gestor/<slug>.
  if (hash.startsWith('gestor/')) {
    return { screen: 'gestor', slug: hash.slice('gestor/'.length) };
  }

  // Pagina de una publicacion (enlaces compartidos y "Ver detalles"): #publicacion/<id>.
  if (hash.startsWith('publicacion/')) {
    return { screen: 'publicacion', slug: hash.slice('publicacion/'.length) };
  }

  // Dashboard de admin con pestana: #admin-dashboard/<seccion> (la seccion viaja en `slug`).
  if (hash.startsWith('admin-dashboard/')) {
    return { screen: 'admin-dashboard', slug: hash.slice('admin-dashboard/'.length) };
  }

  // Talento contratable: #talento/<slug> (perfil) y #talento?cat=...&mun=...&q=...&disp=1 (listado
  // con filtros; TalentScreen los lee del hash).
  if (hash.startsWith('talento/')) {
    return { screen: 'talento-perfil', slug: hash.slice('talento/'.length) };
  }
  if (hash.startsWith('talento?')) {
    return { screen: 'talento', slug: null };
  }
  // Vista previa de un talento sin publicar (admin o lider de su rama): #talento-vista-previa/<id>.
  if (hash.startsWith('talento-vista-previa/')) {
    return { screen: 'talento-vista-previa', slug: hash.slice('talento-vista-previa/'.length) };
  }

  // Artistas de TEJIDO con filtros: #artistas?mun=...&genero=...&q=... (ArtistsScreen los lee del hash).
  if (hash.startsWith('artistas?')) {
    return { screen: 'artistas', slug: null };
  }

  // Agenda con filtros: #agenda?mun=...&cat=...&anteriores=1 (AgendaScreen los lee del hash).
  if (hash.startsWith('agenda?')) {
    return { screen: 'agenda', slug: null };
  }

  // Explorar con búsqueda y filtros: #explorar?q=...&kind=...&mun=...&cat=... (ExploreScreen).
  if (hash.startsWith('explorar?')) {
    return { screen: 'explorar', slug: null };
  }

  // Mapa vivo con deep link: #mapa?evento=<id> o #mapa?municipio=<slug> (MapScreen lo lee del hash).
  if (hash.startsWith('mapa?')) {
    return { screen: 'mapa', slug: null };
  }

  // Oportunidades con filtros: #oportunidades?mun=...&tipo=...&cat=...&pronto=1 (OpportunitiesScreen).
  if (hash.startsWith('oportunidades?')) {
    return { screen: 'oportunidades', slug: null };
  }

  // Enlaces de los correos de cuenta: #verificar?token=... y #restablecer?token=... (la pantalla
  // lee el token del hash y lo quita de la URL).
  if (hash.startsWith('verificar')) return { screen: 'verificar', slug: null };
  if (hash.startsWith('restablecer')) return { screen: 'restablecer', slug: null };

  // Link de invitacion de cuenta: #invitacion/<token> (el token viaja en `slug`).
  if (hash.startsWith('invitacion/')) {
    return { screen: 'invitacion', slug: hash.slice('invitacion/'.length) };
  }

  // La pantalla publica Colaborar se retiro (2026-09-22): los enlaces viejos van a Nosotros.
  if (hash === 'colaborador') {
    window.history.replaceState(null, '', '#nosotros');
    return { screen: 'nosotros', slug: null };
  }

  return { screen: hash || 'inicio', slug: null };
}

const isArtistScreen = (screen) => screen === 'artist' || screen === 'media-kit' || screen === 'dashboard';
// El hub (#municipios) y el municipio (#municipio/<slug>) comparten la clave de la transicion (ver
// screenKey mas abajo).
const screenKeyOf = (route) => (route.screen === 'municipio' ? 'municipios' : route.screen);

// Transicion del contenido. Entre dos pestañas del header (navIndex) se desliza de lado segun el
// movimiento de la pestaña (destino a la derecha: sale a la izquierda y entra desde la derecha); en
// cualquier otra navegacion, el fundido vertical de siempre. La direccion llega tambien a la salida
// por `custom` (el elemento que sale ya no recibe props nuevas).
const PAGE = {
  enter: ({ dir, reduce }) => (reduce ? { opacity: 0 } : dir ? { opacity: 0, x: dir * 40 } : { opacity: 0, y: 12 }),
  center: ({ dir, reduce }) => ({
    opacity: 1, x: 0, y: 0,
    transition: reduce ? { duration: 0.1 } : dir ? { duration: 0.24, ease: 'easeOut' } : { duration: 0.25, ease: 'easeInOut' },
  }),
  exit: ({ dir, reduce }) => (reduce
    ? { opacity: 0, transition: { duration: 0.1 } }
    : dir
      ? { opacity: 0, x: dir * -40, transition: { duration: 0.15, ease: 'easeIn' } }
      : { opacity: 0, y: -12, transition: { duration: 0.25, ease: 'easeInOut' } }),
};

export default function App() {
  const { showToast } = useToast();
  const reduceMotion = useReducedMotion();
  const [route, setRoute] = useState(getRoute);
  const { ready: branchesReady } = useCulturalBranches();
  const routeRef = useRef(route);
  const lastUrl = useRef(window.location.pathname + window.location.hash);
  // -1/1: deslizamiento hacia una pestaña a la izquierda/derecha; 0: fundido vertical.
  const [slide, setSlide] = useState(0);
  // Subir al principio cuando termine de salir la pantalla anterior (ver onExitComplete).
  const pendingScroll = useRef(false);
  const [publications, setPublications] = useState([]);
  const publicationsRequested = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  // true cuando ya se sabe si hay sesion (sin token, de inmediato; con token, tras /api/me).
  // Evita mandar a login desde #perfil mientras la sesion todavia se esta validando.
  const [authReady, setAuthReady] = useState(() => !localStorage.getItem('tejido_token'));

  useEffect(() => {
    // Cada navegacion trae popstate y luego hashchange: el segundo no cambia nada. Un enlace al hash
    // actual (p. ej. la pestaña en la que ya se esta) solo trae popstate: sube al principio, como antes.
    const handleChange = (event) => {
      const url = window.location.pathname + window.location.hash;
      if (url === lastUrl.current) {
        if (event.type === 'popstate') window.scrollTo(0, 0);
        return;
      }
      lastUrl.current = url;
      hasNavigated = true;
      const next = getRoute();
      const prev = routeRef.current;
      routeRef.current = next;
      // La vuelta al mapa del inicio solo vale desde un municipio (ver utils/mapReturn.js).
      if (next.screen !== 'inicio' && next.screen !== 'municipio') clearMapReturn();
      // Y la vuelta a la seccion del telar, solo desde #historia (ver utils/historyReturn.js).
      if (next.screen !== 'inicio' && next.screen !== 'historia') clearHistoryReturn();
      const from = navIndex(prev.screen);
      const to = navIndex(next.screen);
      setSlide(from !== null && to !== null && from !== to ? Math.sign(to - from) : 0);
      setRoute(next);
      // Misma clave (hub <-> municipio, otro filtro u otro slug de la misma pantalla) o pantallas de
      // artista (fuera de la transicion): arriba de inmediato. Si no, al entrar la pantalla nueva, para
      // que la que sale no salte hacia arriba.
      if (screenKeyOf(next) === screenKeyOf(prev) || isArtistScreen(next.screen) || isArtistScreen(prev.screen)) {
        window.scrollTo(0, 0);
      } else {
        pendingScroll.current = true;
      }
    };
    window.addEventListener('hashchange', handleChange);
    window.addEventListener('popstate', handleChange);

    const token = localStorage.getItem('tejido_token');
    if (token) {
      fetch('/api/me', { headers: { 'Authorization': `Bearer ${token}` } })
        .then(res => res.json())
        .then(data => {
          if (data.user) setUser(data.user);
        })
        .catch(() => {})
        .finally(() => setAuthReady(true));
    }

    return () => {
      window.removeEventListener('hashchange', handleChange);
      window.removeEventListener('popstate', handleChange);
    };
  }, []);

  // Cuenta sin verificar: al volver a la pestaña (p. ej. tras abrir el enlace del correo en otra)
  // se relee /api/me para quitar el aviso sin recargar.
  useEffect(() => {
    if (!user || user.email_verified !== false) return undefined;
    function refresh() {
      if (document.visibilityState !== 'visible') return;
      const token = localStorage.getItem('tejido_token');
      if (!token) return;
      fetch('/api/me', { headers: { Authorization: `Bearer ${token}` } })
        .then((res) => res.json())
        .then((data) => { if (data.user) setUser(data.user); })
        .catch(() => {});
    }
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [user]);

  function handleLogin(userData) {
    setUser(userData);
    const returnTo = sessionStorage.getItem('tejido_return_to');
    sessionStorage.removeItem('tejido_return_to');
    // Sin pantalla a la que volver (p. ej. tras cerrar sesion y entrar de nuevo), no se queda
    // en el formulario: va al perfil, que existe para cualquier rol.
    const next = returnTo || (window.location.hash === '#login' ? 'perfil' : '');
    if (next) window.location.hash = next;
  }

  // #perfil sin sesion: a Login, volviendo al perfil despues de entrar. Se mira tambien el hash
  // real: al cerrar sesion desde el perfil, handleLogout ya lo cambio a #login antes de que
  // llegue el hashchange, y no hay que guardar #perfil como pantalla de regreso.
  useEffect(() => {
    if (route.screen === 'perfil' && window.location.hash === '#perfil' && authReady && !user) {
      sessionStorage.setItem('tejido_return_to', 'perfil');
      window.location.replace('#login');
    }
  }, [route.screen, authReady, user]);

  function handleLogout() {
    localStorage.removeItem('tejido_token');
    setUser(null);
    // Al login, por si quiere entrar de nuevo (o con otra cuenta).
    window.location.hash = 'login';
    showToast({ tone: 'rio', eyebrow: 'Hasta pronto', title: 'Sesión cerrada', text: 'Vuelve cuando quieras seguir tejiendo tu recorrido.' });
  }

  const isArtistRoute = isArtistScreen(route.screen);
  // Login (y la activacion por invitacion) son pantallas enfocadas: sin header, footer ni Hilo
  // (traen su propio "Volver al inicio").
  const isLoginRoute = route.screen === 'login' || route.screen === 'invitacion';

  // Las publicaciones se piden una vez. Si se entra por una pantalla enfocada, que no las usa, el pedido
  // espera hasta salir de ella.
  useEffect(() => {
    if (isLoginRoute || publicationsRequested.current) return;
    publicationsRequested.current = true;
    getJson('/api/publications')
      .then(setPublications)
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
  }, [isLoginRoute]);

  let content;
  switch (route.screen) {
    case 'artist':
      content = <ArtistScreen slug={route.slug} user={user} />;
      break;
    case 'media-kit':
      content = <ArtistMediaKit slug={route.slug} />;
      break;
    case 'dashboard':
      content = user ? <ArtistDashboard slug={route.slug} /> : <LoginScreen onSuccess={handleLogin} />;
      break;
    case 'explorar':
      content = <ExploreScreen publications={publications} loading={loading} error={error} user={user} />;
      break;
    case 'gestor':
      content = <GestorProfileScreen slug={route.slug} user={user} />;
      break;
    case 'publicacion':
      content = <PublicationScreen id={route.slug} user={user} canGoBack={hasNavigated} />;
      break;
    case 'categoria': {
      // Un slug que no esta en la lista de respaldo espera a la lista real antes de decir que no existe.
      const category = branchBySlug(route.slug);
      if (category) content = <CategoryScreen categoryKey={category.key} publications={publications} loading={loading} error={error} user={user} />;
      else if (!branchesReady) content = <section className="min-h-[62vh]" aria-busy="true" />;
      else content = <NotFoundScreen />;
      break;
    }
    case 'admin-dashboard':
      // Solo admins. Sin sesion: login (y vuelve aqui); con otro rol: no existe para el.
      if (!authReady) content = <section className="min-h-[62vh]" aria-busy="true" />;
      else if (!user) content = <LoginScreen onSuccess={handleLogin} />;
      else content = user.role === 'ADMIN' ? <AdminDashboard user={user} section={route.slug} /> : <NotFoundScreen />;
      break;
    case 'gestor-dashboard':
      // Solo gestores. Sin sesion: login (y vuelve aqui); con otro rol: no existe para el.
      if (!authReady) content = <section className="min-h-[62vh]" aria-busy="true" />;
      else if (!user) content = <LoginScreen onSuccess={handleLogin} />;
      else content = user.role === 'GESTOR' ? <GestorDashboard user={user} section={route.slug} /> : <NotFoundScreen />;
      break;
    case 'mapa':
      content = <MapScreen />;
      break;
    case 'municipios':
      content = <MunicipalitiesScreen />;
      break;
    case 'municipio':
      content = <MunicipalityScreen slug={route.slug} user={user} />;
      break;
    case 'artistas':
      content = <ArtistsScreen />;
      break;
    case 'agenda':
      content = <AgendaScreen />;
      break;
    case 'oportunidades':
      content = <OpportunitiesScreen user={user} />;
      break;
    case 'talento':
      content = <TalentScreen user={user} />;
      break;
    case 'talento-perfil':
      content = <TalentProfileScreen slug={route.slug} user={user} />;
      break;
    case 'talento-vista-previa':
      content = <TalentPreviewScreen id={route.slug} user={user} authReady={authReady} />;
      break;
    case 'guardadas':
      content = <SavedScreen user={user} authReady={authReady} />;
      break;
    case 'nosotros':
      content = <NosotrosScreen />;
      break;
    case 'historia':
      content = <HistoryScreen slug={route.slug} />;
      break;
    // Paginas legales (screens/LegalScreen.jsx): #terminos y #privacidad.
    case 'terminos':
    case 'privacidad':
      content = <LegalScreen doc={route.screen} />;
      break;
    case 'perfil':
      // Mientras se valida la sesion (o se redirige a login) se reserva el espacio.
      content = user ? <ProfileScreen user={user} onLogout={handleLogout} onUserUpdate={setUser} /> : <section className="min-h-[62vh]" aria-busy="true" />;
      break;
    case 'moneystack':
      content = <MoneystackScreen user={user} />;
      break;
    case 'login':
      content = <LoginScreen onSuccess={handleLogin} />;
      break;
    case 'verificar':
      content = <VerifyEmailScreen user={user} onUserUpdate={setUser} />;
      break;
    case 'restablecer':
      content = <ResetPasswordScreen onSessionClosed={() => setUser(null)} />;
      break;
    case 'invitacion':
      content = <AcceptInviteScreen token={route.slug} onSuccess={handleLogin} />;
      break;
    case 'inicio':
    default:
      content = <HomeScreen onExplore={() => { window.location.hash = 'explorar'; }} publications={publications} />;
      break;
  }

  // El hub (#municipios) y el municipio (#municipio/<slug>) comparten la clave de la transicion:
  // entre ellos no hay fundido de salida/entrada y el cambio ocurre en un solo render, para que la
  // portada crezca desde la pildora pulsada sin esperar el fundido del hub (con "wait" se veria la
  // pantalla vacia en medio). Ver utils/municipalityTransition.js.
  const screenKey = screenKeyOf(route);
  const pageCustom = { dir: slide, reduce: reduceMotion };

  return (
    <>
      {!isArtistRoute && (
        <>
          {!isLoginRoute && <SiteHeader user={user} screen={route.screen} municipalitySlug={route.screen === 'municipio' ? route.slug : null} isMoneystack={route.screen === 'moneystack'} publications={publications} publicationsLoading={loading} onLogin={() => { sessionStorage.setItem('tejido_return_to', window.location.hash.replace('#', '') || 'inicio'); window.location.hash = 'login'; }} onLogout={handleLogout} />}
          {!isLoginRoute && <VerifyEmailBanner user={user} />}
          {/* overflow-x clip (no hidden): sin barra horizontal durante el deslizamiento y sin romper
              los sticky de las pantallas. */}
          <main className="overflow-x-clip">
            <AnimatePresence
              mode="wait"
              custom={pageCustom}
              onExitComplete={() => {
                if (!pendingScroll.current) return;
                pendingScroll.current = false;
                window.scrollTo(0, 0);
              }}
            >
              <motion.div key={screenKey} custom={pageCustom} variants={PAGE} initial="enter" animate="center" exit="exit">
                {content}
              </motion.div>
            </AnimatePresence>
          </main>
          {!isLoginRoute && <Footer />}
          {/* En inicio, HeroInteractive es la guía principal de Hilo; el asistente flotante acompaña las demás vistas (menos login). */}
          {route.screen !== 'inicio' && !isLoginRoute && <HiloAssistant publications={publications} screen={route.screen} />}
        </>
      )}
      {isArtistRoute && content}
    </>
  );
}
