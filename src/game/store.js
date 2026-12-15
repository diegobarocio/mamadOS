// Cliente: el servidor (api/) es la fuente de verdad. Aquí solo se cachea el último estado para
// mostrarlo al instante y se aplican las acciones de forma optimista con la misma lógica pura.
import { useEffect, useReducer } from 'react';
import { advance, act, glass, meal, normalize } from './logic.js';

const TOKEN = 'mamados:token', CACHE = 'mamados:cache', LEGACY = 'mamados:v1';
const listeners = new Set();
let current = null, config = null, status = 'loading', booted = false, inflight = null;
const notify = () => listeners.forEach((f) => f());
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

async function api(path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const tok = localStorage.getItem(TOKEN); if (tok) headers['x-app-token'] = tok;
  let r;
  try { r = await fetch(`/api/${path}`, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { status = 'offline'; notify(); throw new Error('offline'); }
  if (r.status === 401) { status = 'auth'; notify(); throw new Error('auth'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 409) { status = 'error'; notify(); throw new Error(j.error || r.status); }
  return j;
}
function take(j) {
  if (j.config) config = j.config;
  if (j.state) { current = normalize(j.state); try { localStorage.setItem(CACHE, JSON.stringify(current)); } catch { /* lleno */ } status = 'ok'; }
  notify();
}

export async function refresh(open = false) {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      let j = await api(open ? 'state?open=1' : 'state');
      if (j.none) { // primera vez en el servidor: importa el Beto local (si había) o crea uno nuevo
        const legacy = read(LEGACY) || read(CACHE);
        j = await api('import', { state: legacy });
      }
      take(j);
    } catch { /* status ya quedó marcado */ } finally { inflight = null; }
  })();
  return inflight;
}

export function boot() {
  if (booted) return; booted = true;
  const cached = read(CACHE);
  if (cached) { current = normalize(cached); }
  refresh(true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(true); });
  window.addEventListener('focus', () => refresh(true));
  setInterval(() => refresh(false), 60000);
}

export const setToken = (t) => { localStorage.setItem(TOKEN, t.trim()); status = 'loading'; notify(); refresh(true); };

// Aplica local (instantáneo) y confirma con el servidor, que manda la verdad.
async function send(path, body, local) {
  if (current && local) { current = local(current, Date.now()).state; notify(); }
  try { const j = await api(path, body); take(j); return j.blocked; } catch { await refresh(); }
}
export async function doAction(kind) {
  const r = current && act(current, kind, Date.now());
  if (r?.blocked) { await refresh(); return r.blocked; }
  return send('action', { kind }, (s, n) => act(s, kind, n));
}
export const doGlass = () => send('glass', {}, (s, n) => glass(s, n));
export const doMeal = (tipo, porcion) => send('meal', { tipo, porcion }, (s, n) => meal(s, tipo, porcion, n));
export const doNewBeto = () => send('newbeto', {}, null);
export const doBeastToggle = () => send('beast', {}, null);
export async function connectStrava() { const j = await api('strava/connect', {}); if (j.url) location.href = j.url; }
export async function syncStrava() { try { take(await api('strava/sync', {})); } catch { /* status */ } }

export function useGame() {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => { boot(); listeners.add(force); force(); return () => listeners.delete(force); }, []);
  if (!booted) boot();
  // Para mostrar: el desgaste se calcula con la hora real (sin eventos; eso lo hace el servidor).
  const state = current ? advance(current, Date.now()).state : null;
  return { state, status, config };
}
