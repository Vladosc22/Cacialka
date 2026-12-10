import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { DataProvider } from './lib/data';
import { UIProvider } from './components/ui';
import App from './App';
import './index.css';

// Ask the browser not to evict IndexedDB under storage pressure (Safari otherwise may after weeks of no use).
void navigator.storage?.persist?.().catch(() => undefined);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js'); });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <UIProvider>
        <DataProvider>
          <App />
        </DataProvider>
      </UIProvider>
    </HashRouter>
  </StrictMode>,
);
