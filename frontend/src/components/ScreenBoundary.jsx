import { Component, Suspense } from 'react';
import { BTN_INK_MD, EYEBROW, H1, SCREEN_SECTION } from './uiStyles.js';

// Envuelve cada pantalla de screens/lazyScreens.js. Mientras se descarga reserva el alto (el mismo hueco
// que App usa al validar la sesion), para que el footer no salte. Si la descarga falla (sin conexion, o
// una version nueva publicada con la pestaña abierta) ofrece recargar, en vez de dejar la app en blanco.
export default class ScreenBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <section className={SCREEN_SECTION} role="alert">
          <p className={EYEBROW}>TEJIDO</p>
          <h1 className={H1}>No pudimos abrir esta pantalla.</h1>
          <button type="button" className={`${BTN_INK_MD} mt-7`} onClick={() => window.location.reload()}>Reintentar</button>
        </section>
      );
    }
    return <Suspense fallback={<section className="min-h-[62vh]" aria-busy="true" />}>{this.props.children}</Suspense>;
  }
}
