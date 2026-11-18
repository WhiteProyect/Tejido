import { EYEBROW, INTRO_TEXT, KEYWORD_COLORS, TITLE_SCREEN } from './uiStyles.js';

// Entrada comun de las pantallas publicas del sistema de diseño (Explorar es la referencia): antetitulo
// (texto comun, 11 px, versalitas, #6a7c75), titulo de pantalla (Clash Display en mayusculas, tinta) con su palabra clave entre
// llaves en la misma fuente y uno de los cuatro colores, y la descripcion (texto comun, #53645c).
//   <ScreenIntro eyebrow="Voces desde capital" title="Descubre el {tejido} de la cultura" color="verde"
//                description="..." layout="aside" />
// layout: 'stack' (descripcion debajo) o 'aside' (descripcion a la derecha desde 801 px, abajo en movil).
// `as` cambia la etiqueta del titulo (h1 por defecto); `children` va debajo de la descripcion. srPrefix: texto solo
// para lectores de pantalla al inicio del titulo.

export function TitleText({ title, color = 'verde' }) {
  const parts = String(title).split(/(\{[^}]+\})/).filter(Boolean);
  return parts.map((part, index) => (part.startsWith('{') && part.endsWith('}')
    ? <span key={index} style={{ color: KEYWORD_COLORS[color] || color }} data-palabra-clave>{part.slice(1, -1)}</span>
    : <span key={index}>{part}</span>));
}

export default function ScreenIntro({ eyebrow, title, color = 'verde', description, layout = 'stack', as: Title = 'h1', id, srPrefix, className = '', children }) {
  const heading = (
    <>
      {eyebrow && <p className={EYEBROW}>{eyebrow}</p>}
      <Title id={id} className={TITLE_SCREEN} tabIndex={id ? -1 : undefined}>{srPrefix && <span className="sr-only">{srPrefix} </span>}<TitleText title={title} color={color} /></Title>
    </>
  );
  if (layout === 'aside') {
    return (
      <header className={`mb-[34px] flex items-end justify-between gap-[50px] max800:flex-col max800:items-start max800:gap-5 ${className}`} data-entrada-pantalla>
        <div className="min-w-0 max-w-[820px]">{heading}</div>
        {(description || children) && (
          <div className="max-w-[360px] shrink-0 max800:max-w-[560px]">
            {description && <p className={`${INTRO_TEXT} text-[17px]`}>{description}</p>}
            {children}
          </div>
        )}
      </header>
    );
  }
  return (
    <header className={`mb-[45px] max-w-[820px] ${className}`} data-entrada-pantalla>
      {heading}
      {description && <p className={`${INTRO_TEXT} mt-5`}>{description}</p>}
      {children}
    </header>
  );
}
