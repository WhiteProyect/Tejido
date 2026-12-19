import ThreadsBackdrop from './ThreadsBackdrop.jsx';

// Fondo con movimiento de las pantallas publicas del sistema de diseño: los hilos animados del hero
// (ThreadsBackdrop, sin modificarlo) con la misma configuracion que estrenó Talento, en el color de la palabra
// clave del titulo de cada pantalla y con opacidad baja para no estorbar la lectura.
// Va como primer hijo de la raiz de la pantalla, que debe ser `relative isolate`: la capa ocupa toda la pantalla
// detras del contenido (-z-10) y el lienzo, del alto de la ventana, queda pegado arriba mientras se recorre.
// Con movimiento reducido o sin WebGL no se monta (queda el fondo crema solido de la pagina, uno solo). Un solo
// lienzo por pantalla: Threads lo libera (loseContext) al desmontarse. A 30 fps como maximo: con speed 0.2 no se nota.
// En escritorio va a resolucion completa: el grosor de los hilos se mide en pixeles del lienzo, y a media resolucion
// escalada x2 salen el doble de gruesos (o punteados, si se compensa el grosor).
const COLORS = {
  verde: [0.153, 0.404, 0.286], // #276749
  naranja: [0.722, 0.314, 0.169], // #b8502b
  celeste: [0.114, 0.561, 0.639], // #1d8fa3
  morado: [0.541, 0.31, 0.49], // #8a4f7d
};

export default function ScreenBackdrop({ color = 'celeste' }) {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true" data-fondo-pantalla={color}>
      <div className="sticky top-0 h-screen overflow-hidden max768:h-svh">
        {/* Movil: el lienzo se dibuja a media resolucion (la mitad de ancho y alto) y se escala x2: 4 veces menos
            pixeles por cuadro (medido: con la CPU 4x mas lenta pasaba de 60 a 15 fps a resolucion completa). Los hilos
            son difusos y no se nota. Opacidad 0.3 (0.22 en movil): tenue, no estorba la lectura. */}
        <div className="absolute inset-0 max768:h-1/2 max768:w-1/2 max768:origin-top-left max768:scale-200">
          <ThreadsBackdrop className="absolute inset-0 opacity-30 max768:opacity-[.22]" amplitude={3.7} distance={0.4} enableMouseInteraction={false}
            speed={0.2} maxFps={30} color={COLORS[color] || COLORS.celeste} />
        </div>
      </div>
    </div>
  );
}
