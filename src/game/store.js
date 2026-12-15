import { useEffect, useReducer, useRef } from 'react';
import { initialState, advance, act, toggleBeast, estadoProps } from './logic.js';
import { track } from '../analytics.js';

const KEY = 'mamados:v1';
const SHAPE = ['stats', 'junk', 'torn', 'lost', 'beast', 'streak', 'ultraDays', 'lastTs', 'stage', 'log', 'days'];

function load(now) {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && SHAPE.every((k) => k in raw) && ['descanso', 'fuerza', 'dieta', 'agua'].every((k) => Number.isFinite(raw.stats[k]))) return raw;
  } catch { /* estado corrupto: empieza de cero */ }
  return initialState(now);
}
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* modo privado / lleno */ } };

// Manda los eventos de cambio y, al final, wey_estado (siempre el último).
function flush(state, events, { estado = true } = {}) {
  events.forEach((e) => track(e.name, e.props));
  if (estado) track('wey_estado', estadoProps(state));
}

// Estado del juego fuera de React: así StrictMode no duplica eventos.
let current = null;
let openSent = false;
let lastEstadoAt = 0;
const listeners = new Set();
const set = (s) => { current = s; save(s); listeners.forEach((f) => f()); };

export function boot() {
  if (current) return;
  const now = Date.now();
  const adv = advance(load(now), now);
  set(adv.state);
  if (!openSent) { openSent = true; lastEstadoAt = now; flush(adv.state, adv.events); } // "al abrir el juego"
}

function resume() {
  const now = Date.now();
  const adv = advance(current, now);
  set(adv.state);
  // Volver a la app desde el fondo cuenta como abrirla, pero sin spamear: mínimo 5 min entre wey_estado.
  const send = now - lastEstadoAt > 5 * 60 * 1000;
  if (send) lastEstadoAt = now;
  flush(adv.state, adv.events, { estado: send });
}

export function doAction(kind) {
  const r = act(current, kind, Date.now());
  set(r.state);
  lastEstadoAt = Date.now();
  flush(r.state, r.events);
  return r.blocked;
}
export function doBeastToggle() {
  const r = toggleBeast(current, Date.now());
  set(r.state); flush(r.state, r.events);
}

export function useGame() {
  const [, force] = useReducer((x) => x + 1, 0);
  const wired = useRef(false);
  useEffect(() => {
    boot();
    listeners.add(force);
    force();
    if (!wired.current) {
      wired.current = true;
      const onVis = () => { if (document.visibilityState === 'visible') resume(); };
      document.addEventListener('visibilitychange', onVis);
      window.addEventListener('focus', onVis);
    }
    // Re-render por minuto (el desgaste se deriva siempre de la hora real, no del timer).
    const id = setInterval(() => { const adv = advance(current, Date.now()); set(adv.state); flush(adv.state, adv.events, { estado: adv.events.length > 0 }); }, 60000);
    return () => { listeners.delete(force); clearInterval(id); };
  }, []);
  if (!current) boot();
  return current;
}
