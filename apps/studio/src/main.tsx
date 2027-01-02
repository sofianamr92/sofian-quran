import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Fonts are bundled from npm, never fetched from a CDN.
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';

import '@sofian/ui/tokens.css';
import './index.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
