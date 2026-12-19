import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Footer from './components/Footer.jsx';
import HiloAssistant from './components/HiloAssistant.jsx';
import ScreenBoundary from './components/ScreenBoundary.jsx';
import SiteHeader from './components/SiteHeader.jsx';
import { VerifyEmailBanner } from './components/VerifyEmailNotice.jsx';
import { branchBySlug, useCulturalBranches } from './utils/culturalBranches.js';
import { clearMapReturn } from './utils/mapReturn.js';
import { clearHistoryReturn } from './utils/historyReturn.js';
import { navIndex } from './utils/navSections.js';
import { getRoute } from './utils/route.js';
import { apiRequest } from './utils/api.js';
import { onPublicationSaved } from './utils/savedPublications.js';
import { useToast } from './context/ToastContext.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import NotFoundScreen from './screens/NotFoundScreen.jsx';
import {
  AcceptInviteScreen, AdminDashboard, AgendaScreen, ArtistDashboard, ArtistMediaKit, ArtistScreen, ArtistsScreen, CategoryScreen,
  ExploreScreen, GestorDashboard, GestorProfileScreen, HistoryScreen, LegalScreen, LoginScreen, MapScreen, MoneystackScreen,
  MunicipalitiesScreen, MunicipalityScreen, NosotrosScreen, OpportunitiesScreen, ProfileScreen, PublicationScreen,
  ResetPasswordScreen, SavedScreen, TalentPreviewScreen, TalentProfileScreen, TalentScreen, VerifyEmailScreen, preloadScreen,
} from './screens/lazyScreens.js';

// true tras la primera navegacion dentro de la app: "Volver" puede usar history.back(); un
// enlace compartido abierto en una pestana nueva no tiene a donde volver y va a Explorar.
let hasNavigated = false;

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

// Las que mas se abren desde el inicio: se descargan en el tiempo libre del navegador.
const LIKELY_SCREENS = ['explorar', 'municipios', 'mapa', 'agenda', 'oportunidades', 'talento', 'artistas', 'nosotros', 'moneystack', 'publicacion', 'categoria', 'historia', 'login'];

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
  // Sesion (token) con la que se pidieron; null = aun no se piden.
  const publicationsSession = useRef(null);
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
      // La descarga empieza con el clic: aprovecha lo que tarda en salir la pantalla anterior.
      preloadScreen(next.screen);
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

  // Precarga para que el cambio de pantalla no espere la descarga: el destino de cualquier enlace interno al
  // apuntarlo, tocarlo o enfocarlo, y las mas probables cuando la pagina ya cargo y el navegador esta libre.
  useEffect(() => {
    const handlePoint = (event) => {
      const link = event.target.closest?.('a[href^="#"]');
      if (link) preloadScreen(getRoute(link.getAttribute('href')).screen);
    };
    document.addEventListener('pointerover', handlePoint);
    document.addEventListener('focusin', handlePoint);
    const idle = window.requestIdleCallback || ((run) => setTimeout(run, 1));
    const preloadLikely = () => idle(() => LIKELY_SCREENS.forEach(preloadScreen));
    if (document.readyState === 'complete') preloadLikely();
    else window.addEventListener('load', preloadLikely, { once: true });
    return () => {
      document.removeEventListener('pointerover', handlePoint);
      document.removeEventListener('focusin', handlePoint);
      window.removeEventListener('load', preloadLikely);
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

  // Las publicaciones se piden una vez por sesion (`favorite` es de cada usuario): al entrar o salir se
  // releen sin ocultar las que ya se ven. Si se entra por una pantalla enfocada, que no las usa, el pedido
  // espera hasta salir de ella.
  useEffect(() => {
    const session = localStorage.getItem('tejido_token') || '';
    if (isLoginRoute || publicationsSession.current === session) return;
    publicationsSession.current = session;
    const isCurrent = () => publicationsSession.current === session;
    apiRequest('/api/publications')
      .then((list) => { if (isCurrent()) { setPublications(list); setError(''); } })
      .catch(() => { if (loading && isCurrent()) setError('No fue posible cargar los contenidos'); })
      .finally(() => { if (isCurrent()) setLoading(false); });
  }, [isLoginRoute, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onPublicationSaved(({ id, favorite }) => {
    setPublications((list) => list.map((item) => (item.id === id ? { ...item, favorite } : item)));
  }), []);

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
                <ScreenBoundary>{content}</ScreenBoundary>
              </motion.div>
            </AnimatePresence>
          </main>
          {!isLoginRoute && <Footer />}
          {/* En inicio, HeroInteractive es la guía principal de Hilo; el asistente flotante acompaña las demás vistas (menos login). */}
          {route.screen !== 'inicio' && !isLoginRoute && <HiloAssistant publications={publications} screen={route.screen} />}
        </>
      )}
      {isArtistRoute && <ScreenBoundary key={route.screen}>{content}</ScreenBoundary>}
    </>
  );
}
