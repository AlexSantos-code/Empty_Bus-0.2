import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/all.min.css';
import 'leaflet/dist/leaflet.css';
import './styles/style.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { init as initAuth } from './lib/auth.js';

const start = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);

// carrega a sessão (e conclui links de e-mail) antes da primeira tela; se demorar demais, abre mesmo assim
Promise.race([initAuth(), new Promise((resolve) => setTimeout(resolve, 10000))]).finally(start);
