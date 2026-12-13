import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Suppress known @firebase/auth v13 PopupOperation race thrown asynchronously
// when a user closes the Google sign-in popup right as an auth event settles.
const isFirebasePopupCloseRace = (val: unknown): boolean => {
  const text = val instanceof Error ? val.message : String(val ?? '');
  return text.includes('Pending promise was never set');
};

window.addEventListener('unhandledrejection', (event) => {
  if (isFirebasePopupCloseRace(event.reason)) {
    event.preventDefault();
  }
});

window.addEventListener('error', (event) => {
  if (isFirebasePopupCloseRace(event.error ?? event.message)) {
    event.preventDefault();
  }
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
