# MamadOS

Tamagochi web pixel art (Vite + React, sin backend, PWA). Estado en `localStorage`, eventos a PostHog.

```bash
cp .env.example .env     # llena VITE_POSTHOG_KEY y VITE_POSTHOG_HOST (opcional en local)
npm install
npm run dev              # http://localhost:5173 (sin clave, los eventos salen en la consola)
npm test                 # pruebas de la lógica (etapas, playera, racha, chatarra semanal)
npm run build && npm run preview   # prueba del build + service worker
npm run dev:lan          # para abrirlo desde el iPhone en la misma red
npm run icons            # regenera los íconos de public/icons
```

- `src/game/logic.js`: reglas puras. `src/game/store.js`: estado + localStorage. `src/analytics.js`: PostHog.
- Simular tiempo: en la consola, edita `lastTs` de `localStorage['mamados:v1']` (ej. restarle 20 h) y recarga.
- Easter egg del sol (3 toques): solo con `npm run dev`.
- Las variables `VITE_*` se incrustan al hacer build: si las cambias en Vercel, redeploy.
