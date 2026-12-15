import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './components/ui';
import './styles.css';
import { Capacitor } from '@capacitor/core';

// Android app: open straight on the customer catalogue (no Admin/Catalogue chooser).
if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('native-app');
  if (!location.hash || location.hash === '#/' || location.hash === '#') location.hash = '#/catalogue';
  // WhatsApp, phone, maps and other outside links: hand them to the phone's own apps.
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a) return;
    const href = a.href;
    if (/^(tel|mailto|whatsapp|intent):/i.test(href) || (/^https?:/i.test(href) && new URL(href).host !== location.host)) {
      e.preventDefault();
      location.href = href;
    }
  }, true);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <ToastProvider>
        <App />
      </ToastProvider>
    </HashRouter>
  </React.StrictMode>,
);
