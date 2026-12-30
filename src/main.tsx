import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <div className="flex h-full w-full items-center justify-center text-rose-900">
        Happy Birthday Khánh Ly
      </div>
    </StrictMode>,
  );
}
