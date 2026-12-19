import { lazy } from 'react';

// Pantallas que se descargan aparte del bundle inicial. Unico lugar con sus import(): App las pinta y
// preloadScreen las pide antes (arranque, enlace apuntado, clic y tiempo libre).
const LOADERS = {
  'admin-dashboard': () => import('./AdminDashboard.jsx'),
  agenda: () => import('./AgendaScreen.jsx'),
  artist: () => import('./ArtistScreen.jsx'),
  artistas: () => import('./ArtistsScreen.jsx'),
  categoria: () => import('./CategoryScreen.jsx'),
  cuenta: () => import('./AccountTokenScreens.jsx'),
  dashboard: () => import('./ArtistDashboard.jsx'),
  explorar: () => import('./ExploreScreen.jsx'),
  gestor: () => import('./GestorProfileScreen.jsx'),
  'gestor-dashboard': () => import('./GestorDashboard.jsx'),
  guardadas: () => import('./SavedScreen.jsx'),
  historia: () => import('./HistoryScreen.jsx'),
  invitacion: () => import('./AcceptInviteScreen.jsx'),
  legal: () => import('./LegalScreen.jsx'),
  login: () => import('./LoginScreen.jsx'),
  mapa: () => import('./MapScreen.jsx'),
  'media-kit': () => import('./ArtistMediaKit.jsx'),
  moneystack: () => import('./MoneystackScreen.jsx'),
  // El hub y el municipio van juntos: la portada crece desde la tarjeta en un solo render
  // (utils/municipalityTransition.js) y no puede esperar una descarga en medio.
  municipios: () => Promise.all([import('./MunicipalitiesScreen.jsx'), import('./MunicipalityScreen.jsx')])
    .then(([hub, detail]) => ({ MunicipalitiesScreen: hub.default, MunicipalityScreen: detail.default })),
  nosotros: () => import('./NosotrosScreen.jsx'),
  oportunidades: () => import('./OpportunitiesScreen.jsx'),
  perfil: () => import('./ProfileScreen.jsx'),
  publicacion: () => import('./PublicationScreen.jsx'),
  talento: () => import('./TalentScreen.jsx'),
  'talento-perfil': () => import('./TalentProfileScreen.jsx'),
  'talento-vista-previa': () => import('./TalentPreviewScreen.jsx'),
};

// route.screen -> descargas, cuando no es una sola con su mismo nombre. Los dashboards piden tambien el
// login: es lo que muestran sin sesion.
const NEEDS = {
  'admin-dashboard': ['admin-dashboard', 'login'],
  dashboard: ['dashboard', 'login'],
  'gestor-dashboard': ['gestor-dashboard', 'login'],
  municipio: ['municipios'],
  privacidad: ['legal'],
  restablecer: ['cuenta'],
  terminos: ['legal'],
  verificar: ['cuenta'],
};

const pending = new Map();
const modules = new Map();

function load(key) {
  if (!pending.has(key)) {
    pending.set(key, LOADERS[key]().then(
      (module) => { modules.set(key, module); return module; },
      (error) => { pending.delete(key); throw error; },
    ));
  }
  return pending.get(key);
}

// Nunca rechaza: si la descarga falla, el error sale al pintar la pantalla (ScreenBoundary).
export function preloadScreen(screen) {
  const keys = NEEDS[screen] || (LOADERS[screen] ? [screen] : []);
  return Promise.all(keys.map(load)).catch(() => {});
}

// React.lazy suspende al menos un instante aunque el modulo ya este descargado, y una vez que muestra el
// fallback puede sostenerlo hasta 300 ms. Con la pantalla precargada se le entrega un thenable que resuelve
// en el acto: se pinta en el mismo render, igual que cuando venia en el bundle.
function screen(key, pick = (module) => module.default) {
  const wrap = (module) => ({ default: pick(module) });
  return lazy(() => (modules.has(key) ? { then: (resolve) => { resolve(wrap(modules.get(key))); } } : load(key).then(wrap)));
}

export const AcceptInviteScreen = screen('invitacion');
export const AdminDashboard = screen('admin-dashboard');
export const AgendaScreen = screen('agenda');
export const ArtistDashboard = screen('dashboard');
export const ArtistMediaKit = screen('media-kit');
export const ArtistScreen = screen('artist');
export const ArtistsScreen = screen('artistas');
export const CategoryScreen = screen('categoria');
export const ExploreScreen = screen('explorar');
export const GestorDashboard = screen('gestor-dashboard');
export const GestorProfileScreen = screen('gestor');
export const HistoryScreen = screen('historia');
export const LegalScreen = screen('legal');
export const LoginScreen = screen('login');
export const MapScreen = screen('mapa');
export const MoneystackScreen = screen('moneystack');
export const MunicipalitiesScreen = screen('municipios', (module) => module.MunicipalitiesScreen);
export const MunicipalityScreen = screen('municipios', (module) => module.MunicipalityScreen);
export const NosotrosScreen = screen('nosotros');
export const OpportunitiesScreen = screen('oportunidades');
export const ProfileScreen = screen('perfil');
export const PublicationScreen = screen('publicacion');
export const ResetPasswordScreen = screen('cuenta', (module) => module.ResetPasswordScreen);
export const SavedScreen = screen('guardadas');
export const TalentPreviewScreen = screen('talento-vista-previa');
export const TalentProfileScreen = screen('talento-perfil');
export const TalentScreen = screen('talento');
export const VerifyEmailScreen = screen('cuenta', (module) => module.VerifyEmailScreen);
