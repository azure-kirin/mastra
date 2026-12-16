import { StrictMode } from 'react';
import type { ReactNode } from 'react';

import '@/index.css';

import { createRoot } from 'react-dom/client';

import App from './App.tsx';

/** `overlay`: drawn over Studio inside its query client (the demo layer's step control). */
export function startStudio({ overlay }: { overlay?: ReactNode } = {}) {
  if (import.meta.env.DEV && import.meta.env.VITE_REACT_GRAB === 'true') {
    void import('react-grab');
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App overlay={overlay} />
    </StrictMode>,
  );
}
