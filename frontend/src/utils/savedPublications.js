// Aviso de que una publicacion se guardo o se quito (tarjeta, detalle, Guardadas, Oportunidades). App lo
// escucha para poner al dia `favorite` en su lista: Explorar y Categoria la reutilizan sin volver a pedirla.
const SAVED_EVENT = 'tejido:publicacion-guardada';

export function notifyPublicationSaved(id, favorite) {
  window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { id, favorite } }));
}

export function onPublicationSaved(handler) {
  const listener = (event) => handler(event.detail);
  window.addEventListener(SAVED_EVENT, listener);
  return () => window.removeEventListener(SAVED_EVENT, listener);
}
