import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/500.css';
import '@fontsource/pixelify-sans/600.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import './styles.css';
import { boot } from './game/store.js';
import App from './ui/App.jsx';

boot(); // pide el estado al servidor (que aplica el desgaste y manda wey_estado)
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
