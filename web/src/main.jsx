import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './hooks/useAuth.jsx';
import { ToastProvider } from './hooks/useToast.jsx';
import { ConfirmProvider } from './ui/useConfirm.jsx';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import '@fontsource-variable/geist/wght.css';
import './styles.css';
import './styles/vehicle.css';
import { registerServiceWorker } from './lib/push.js';

// Service worker: recebe as notificações push (registrado cedo para já estar pronto)
registerServiceWorker();

// Site que já veio pronto em HTML (scripts/prerender.mjs): a entrada animada já começou, o React só assume a página
if (document.getElementById('root').hasAttribute('data-prerendered')) document.documentElement.classList.add('lp-ready');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary full>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ErrorBoundary>
  </StrictMode>
);
