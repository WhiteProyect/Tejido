// Pantalla (route.screen) y slug de la URL actual, o de otro hash: App la usa para precargar el destino de un enlace.
export function getRoute(fullHash = window.location.hash) {
  const path = window.location.pathname;
  const hash = fullHash.replace('#', '') || '';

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
