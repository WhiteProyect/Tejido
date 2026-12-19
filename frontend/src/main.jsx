import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { preloadScreen } from './screens/lazyScreens.js';
import { getRoute } from './utils/route.js';
// Va con los estilos globales, antes que ellos: con las pantallas descargadas aparte quedaria al final.
import './components/map/map.css';
import './styles/tailwind.css';
import './styles/art.css';
import './styles/artist.css';

// La primera pintura espera la pantalla de la URL: sale completa, sin un hueco entre el header y el footer.
preloadScreen(getRoute().screen).then(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
));
