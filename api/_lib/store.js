// Almacenamiento: Upstash Redis (REST) en producción; memoria en local si no hay credenciales.
import crypto from 'node:crypto';

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const persistent = Boolean(URL_ && TOKEN);

const mem = (globalThis.__mamadosMem ||= new Map()); // { value, exp }

async function redis(...args) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(5000) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`redis: ${j.error || r.status}`);
  return j.result;
}

export async function getJson(key) {
  if (!persistent) { const e = mem.get(key); return e ? JSON.parse(e.value) : null; }
  const v = await redis('GET', key);
  return v ? JSON.parse(v) : null;
}
export async function setJson(key, val) {
  if (!persistent) { mem.set(key, { value: JSON.stringify(val) }); return; }
  await redis('SET', key, JSON.stringify(val));
}

async function setNx(key, val, ms) {
  if (!persistent) { const e = mem.get(key); if (e && e.exp > Date.now()) return false; mem.set(key, { value: val, exp: Date.now() + ms }); return true; }
  return (await redis('SET', key, val, 'NX', 'PX', String(ms))) === 'OK';
}
async function release(key, val) {
  if (!persistent) { if (mem.get(key)?.value === val) mem.delete(key); return; }
  if ((await redis('GET', key)) === val) await redis('DEL', key);
}

// Un solo escritor a la vez (la app y el webhook de Strava pueden coincidir).
export async function withLock(fn) {
  const id = crypto.randomUUID();
  let ok = false;
  for (let i = 0; i < 25 && !ok; i++) { ok = await setNx('mamados:lock', id, 8000); if (!ok) await new Promise((r) => setTimeout(r, 150)); }
  if (!ok) throw new Error('ocupado, intenta de nuevo');
  try { return await fn(); } finally { await release('mamados:lock', id); }
}
