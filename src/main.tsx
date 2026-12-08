import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

// Initialize PWA Service Worker
if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      console.log('Sandesh update ready.');
    },
    onOfflineReady() {
      console.log('Sandesh is ready for offline use.');
    },
  });
}

if (typeof window !== 'undefined') {
  (window as any).process = (window as any).process || {};
  (window as any).process.nextTick = (cb: () => void) => setTimeout(cb, 0);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
