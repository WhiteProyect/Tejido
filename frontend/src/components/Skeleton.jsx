// Esqueletos de carga comunes de las pantallas publicas (sistema de diseño). Cada forma imita la tarjeta real
// para que al llegar los datos no salte el contenido. El pulso es suave y solo con movimiento permitido
// (motion-safe): con movimiento reducido quedan los bloques quietos. Todos llevan un aviso solo para lectores
// de pantalla (role="status") y el dibujo va oculto (aria-hidden).
// Moneystack y el carrusel del inicio conservan los suyos (fondos oscuros propios).

const BONE = 'rounded-[8px] bg-[#f3e4c8] motion-safe:animate-pulse motion-safe:[animation-duration:2.4s]';
const CARD = 'overflow-hidden rounded-[20px] border border-[#ddd5c7] bg-[#fff9ec]';

export function Bone({ className = '' }) {
  // `hidden` en className (mostrar solo en un corte) manda sobre el block por defecto.
  return <span className={`${/(^|\s)hidden(\s|$)/.test(className) ? '' : 'block '}${BONE} ${className}`} />;
}

function Status({ label }) {
  return <p className="sr-only" role="status">{label}</p>;
}

// Tarjeta vertical (Agenda, Oportunidades, Artistas, Talento): imagen 16:9, pildoras y texto.
export function SkeletonCards({ label = 'Cargando...', count = 4, pills = 3, buttons = false, columns = 2 }) {
  const grid = columns === 3
    ? 'grid-cols-[repeat(3,minmax(0,1fr))] max900:grid-cols-[repeat(2,minmax(0,1fr))] max600:grid-cols-[minmax(0,1fr)]'
    : 'grid-cols-[repeat(2,minmax(0,1fr))] max-[767px]:grid-cols-[minmax(0,1fr)]';
  return (
    <>
      <Status label={label} />
      <ul className={`m-0 mt-5 grid list-none gap-6 p-0 max-[1023px]:gap-4 ${grid}`} aria-hidden="true" data-esqueleto="tarjetas">
        {Array.from({ length: count }, (_, index) => (
          <li key={index} className={CARD}>
            <Bone className="aspect-[16/9] rounded-none max-[1023px]:aspect-auto max-[1023px]:h-[180px]" />
            {pills > 0 && <div className="flex gap-2 px-5 pt-3">{Array.from({ length: pills }, (_, i) => <Bone key={i} className="h-7 w-20 rounded-full" />)}</div>}
            <div className="grid gap-3 p-5">
              <Bone className="h-6 w-3/4" />
              <Bone className="h-4 w-full" />
              <Bone className="h-11 w-full" />
              {buttons && <div className="flex gap-3"><Bone className="h-12 w-40 rounded-full" /><Bone className="h-12 w-28 rounded-full" /></div>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

// Tarjeta de publicacion (PublicationCard): horizontal desde 768 px (imagen al 42 %), vertical en movil.
export function SkeletonPublications({ label = 'Cargando publicaciones...', count = 4 }) {
  return (
    <>
      <Status label={label} />
      <div className="grid grid-cols-2 gap-5 max1200:grid-cols-1" aria-hidden="true" data-esqueleto="publicaciones">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="flex flex-col overflow-hidden rounded-[24px] border border-[#e2d9ca] bg-[#fffaf2] md:flex-row">
            <Bone className="h-[220px] shrink-0 rounded-none md:h-auto md:min-h-[280px] md:w-[42%] md:min-w-[200px]" />
            <div className="flex flex-1 flex-col gap-3 px-6 py-5 md:pt-12">
              <Bone className="h-6 w-4/5" />
              <Bone className="h-5 w-3/5" />
              <Bone className="h-3.5 w-1/3" />
              <div className="mt-auto flex items-center justify-between border-t border-t-line pt-3.5">
                <Bone className="h-[37px] w-28 rounded-full" />
                <Bone className="size-9 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// Fichas pequeñas en fila (gestores de una categoria): circulo y nombre.
export function SkeletonChips({ label = 'Cargando...', count = 4 }) {
  return (
    <>
      <Status label={label} />
      <div className="flex flex-wrap justify-center gap-3" aria-hidden="true" data-esqueleto="fichas">
        {Array.from({ length: count }, (_, index) => (
          <span key={index} className="flex items-center gap-3 rounded-full border border-[#e2d9ca] bg-[#fffaf2] py-2 pr-5 pl-2">
            <Bone className="size-10 rounded-full" />
            <Bone className="h-4 w-28" />
          </span>
        ))}
      </div>
    </>
  );
}

// Lineas de texto (bloques pequeños: "Quiero participar", guardados por seccion).
export function SkeletonLines({ label = 'Cargando...', lines = 3 }) {
  const widths = ['w-3/4', 'w-full', 'w-1/2', 'w-5/6'];
  return (
    <>
      <Status label={label} />
      <div className="grid gap-2.5 py-2" aria-hidden="true" data-esqueleto="lineas">
        {Array.from({ length: lines }, (_, index) => <Bone key={index} className={`h-4 ${widths[index % widths.length]}`} />)}
      </div>
    </>
  );
}

// Pagina de detalle (publicacion, perfil de gestor): portada, titulo, texto y columna lateral.
export function SkeletonDetail({ label = 'Cargando...' }) {
  return (
    <>
      <Status label={label} />
      <div className="grid gap-6" aria-hidden="true" data-esqueleto="detalle">
        <Bone className="h-4 w-40" />
        <Bone className="h-12 w-3/4 max-w-[640px] rounded-[12px]" />
        <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-6 max900:grid-cols-[minmax(0,1fr)]">
          <div className="grid content-start gap-3">
            <Bone className="aspect-[16/9] w-full rounded-[20px]" />
            <Bone className="mt-2 h-4 w-full" />
            <Bone className="h-4 w-11/12" />
            <Bone className="h-4 w-2/3" />
          </div>
          <Bone className="h-[260px] rounded-[20px] max900:h-[160px]" />
        </div>
      </div>
    </>
  );
}
