# MamadOS

Tamagochi web pixel art (Vite + React, PWA). El estado vive en el servidor (funciones `api/` de Vercel + Upstash Redis); Strava y PostHog también pasan por ahí.

```bash
cp .env.example .env     # llena VITE_POSTHOG_KEY y VITE_POSTHOG_HOST (opcional en local)
npm install
npm run dev              # http://localhost:5173 (sin clave, los eventos salen en la consola)
npm test                 # pruebas de la lógica (etapas, playera, racha, chatarra semanal)
npm run build && npm run preview   # prueba del build + service worker
npm run dev:lan          # para abrirlo desde el iPhone en la misma red
npm run icons            # regenera los íconos de public/icons
```

- `src/game/logic.js`: reglas puras (se usan en el cliente y en el servidor). `src/game/store.js`: cliente. `api/`: servidor (estado, Strava, PostHog).
- En local no hacen falta cuentas: `npm run dev` sirve `/api` con memoria (se borra al reiniciar). Rutas de prueba solo fuera de producción: `POST /api/dev/activity {id, moving_time}` simula una actividad de Strava.
- Simular tiempo: ya no hay `lastTs` en localStorage; las pruebas de tiempo están en `npm test`.
- Easter egg del sol (3 toques): solo con `npm run dev`.
- Las variables `VITE_*` se incrustan al hacer build: si las cambias en Vercel, redeploy.
