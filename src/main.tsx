import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource/nunito/800.css';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { hideSplash, initNative, isNative } from './lib/native';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

initNative();
requestAnimationFrame(() => setTimeout(hideSplash, 150));

// The phone app bundles its files, so the service worker is only for the web/PWA.
if (!isNative && 'serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
