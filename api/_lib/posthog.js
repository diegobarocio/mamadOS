// Eventos a PostHog desde el servidor (mismos nombres y distinct_id fijo "beto").
import { estadoProps } from '../../src/game/logic.js';

const KEY = process.env.POSTHOG_KEY || process.env.VITE_POSTHOG_KEY;
const HOST = (process.env.POSTHOG_HOST || process.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/$/, '');
export const posthogEnabled = Boolean(KEY);

// events: [{name, props}]. wey_estado va SIEMPRE al final (el widget lee el último).
export async function sendEvents(events, state, { estado = true } = {}) {
  const list = [...events];
  if (estado) list.push({ name: 'wey_estado', props: estadoProps(state) });
  if (!list.length) return;
  if (!KEY) { list.forEach((e) => console.info('[posthog]', e.name, e.props || '')); return; }
  const t0 = Date.now();
  const batch = list.map((e, i) => ({ event: e.name, distinct_id: 'beto', properties: { ...(e.props || {}), $lib: 'mamados-server' }, timestamp: new Date(t0 + i).toISOString() }));
  try {
    const r = await fetch(`${HOST}/batch/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: KEY, batch }), signal: AbortSignal.timeout(4000) });
    if (!r.ok) console.error('[posthog] error', r.status);
  } catch (e) { console.error('[posthog] fallo', e.message); } // el juego no depende de PostHog
}
