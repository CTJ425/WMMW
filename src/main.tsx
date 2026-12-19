import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { UpdatePrompt } from './components/UpdatePrompt';
import { trackStandaloneHeight } from './lib/standaloneHeight';
import '@fontsource/public-sans/latin-400.css';
import '@fontsource/public-sans/latin-500.css';
import '@fontsource/public-sans/latin-600.css';
import '@fontsource/public-sans/latin-700.css';
import './style.css';

// Cache left behind by the hand-written service worker before vite-plugin-pwa.
if ('caches' in window) {
  void caches.delete('ivan-account-shell-v1').catch(() => {});
}

trackStandaloneHeight();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <UpdatePrompt />
  </React.StrictMode>,
);
