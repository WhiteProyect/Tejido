// Volver a la seccion "Lo que el rio tejio" del inicio (mismo patron que utils/mapReturn.js): al entrar a
// #historia desde esa seccion queda una marca en sessionStorage; si se vuelve al inicio (boton "Volver al
// inicio", Atras o el enlace Inicio) la seccion se pone a la vista y la marca se borra. App la borra al ir a
// cualquier otra pantalla. sessionStorage puede fallar (modo privado): entonces no hay retorno.
const KEY = 'tejido_volver_a_historia';

export function markHistoryReturn() {
  try { sessionStorage.setItem(KEY, '1'); } catch { /* sin almacenamiento: no hay retorno */ }
}

export function clearHistoryReturn() {
  try { sessionStorage.removeItem(KEY); } catch { /* idem */ }
}

// true si habia marca (y la borra).
export function consumeHistoryReturn() {
  try {
    const marked = sessionStorage.getItem(KEY) === '1';
    sessionStorage.removeItem(KEY);
    return marked;
  } catch {
    return false;
  }
}
