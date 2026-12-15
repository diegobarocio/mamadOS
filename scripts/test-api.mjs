// Prueba del handler de api/ sin red: Strava y PostHog simulados.
import assert from 'node:assert/strict';
process.env.NODE_ENV = 'production';
process.env.APP_TOKEN = 'secreto-de-prueba'; process.env.KV_REST_API_URL = 'https://kv.test'; process.env.KV_REST_API_TOKEN = 't';
process.env.STRAVA_CLIENT_ID = '1'; process.env.STRAVA_CLIENT_SECRET = 'x'; process.env.STRAVA_VERIFY_TOKEN = 'verif';
process.env.POSTHOG_KEY = 'phc_test'; process.env.POSTHOG_HOST = 'https://ph.test';

const sent = []; let stravaCalls = 0; const redis = new Map();
globalThis.fetch = async (url, opt) => {
  const u = String(url);
  if (u.startsWith('https://kv.test')) { // Redis (Upstash REST) simulado
    const [cmd, k, v, ...rest] = JSON.parse(opt.body); let result = null;
    if (cmd === 'GET') result = redis.get(k) ?? null;
    else if (cmd === 'SET') { if (rest.includes('NX') && redis.has(k)) result = null; else { redis.set(k, v); result = 'OK'; if (rest.includes('PX')) setTimeout(() => redis.delete(k), Number(rest[rest.indexOf('PX') + 1])).unref(); } }
    else if (cmd === 'DEL') { redis.delete(k); result = 1; }
    return new Response(JSON.stringify({ result }), { status: 200 });
  }
  if (u.startsWith('https://ph.test')) { sent.push(...JSON.parse(opt.body).batch); return new Response('{}', { status: 200 }); }
  if (u.includes('strava.com/api/v3/activities/')) { stravaCalls++; return new Response(JSON.stringify({ id: 777, sport_type: 'Ride', moving_time: 3000, start_date: new Date(Date.now() - 600000).toISOString() }), { status: 200 }); }
  throw new Error('fetch inesperado ' + u);
};
const { handle } = await import('../api/_lib/router.js');
const entries = { connect: (await import('../api/strava/connect.js')).default, callback: (await import('../api/strava/callback.js')).default, webhook: (await import('../api/strava/webhook.js')).default, subscribe: (await import('../api/strava/subscribe.js')).default, sync: (await import('../api/strava/sync.js')).default };
const catchAll = (await import('../api/[...route].js')).default;
// Igual que Vercel: las rutas strava/* entran por su archivo, el resto por el catch-all
const handler = (req, res) => { const m = /^\/api\/strava\/(\w+)/.exec(req.url); return (m ? entries[m[1]] : catchAll)(req, res); };
const { setJson } = await import('../api/_lib/store.js');

async function call(method, path, { body, token = true } = {}) {
  const req = { method, url: path, headers: { host: 'x.test', ...(token ? { 'x-app-token': 'secreto-de-prueba' } : {}) }, body };
  let out = { status: 0, body: '', headers: {} };
  const res = { setHeader: (k, v) => { out.headers[k] = v; }, end: (b) => { out.body = b || ''; }, set statusCode(c) { out.status = c; }, get statusCode() { return out.status; } };
  await handler(req, res);
  try { out.json = JSON.parse(out.body); } catch { /* no json */ }
  return out;
}

assert.equal((await call('GET', '/api/state', { token: false })).status, 401);          // sin código
assert.equal((await call('GET', '/api/state')).json.none, true);                          // aún no hay estado
const imp = await call('POST', '/api/import', { body: { state: null } }); assert.equal(imp.status, 200);
assert.equal(imp.json.state.stage, 'bien');
assert.equal(sent.at(-1).event, 'wey_estado'); assert.equal(sent.at(-1).distinct_id, 'beto');
assert.deepEqual(Object.keys(sent.at(-1).properties).filter((k) => !k.startsWith('$')).sort(), ['agua', 'chatarra', 'descanso', 'dieta', 'etapa', 'fuerza', 'nivel', 'playera', 'racha']);

// concurrencia: 6 vasos a la vez no pierden ninguno
const base = (await call('GET', '/api/state')).json.state.stats.agua;
await Promise.all(Array.from({ length: 6 }, () => call('POST', '/api/glass', { body: {} })));
const after = (await call('GET', '/api/state')).json.state.stats.agua;
assert.ok(Math.abs(after - Math.min(100, base + 72)) < 0.5, `agua ${base} -> ${after}`);

// orden: wey_estado siempre al final de cada lote
sent.length = 0; await call('POST', '/api/meal', { body: { tipo: 'fit', porcion: 'cena' } });
assert.deepEqual(sent.map((e) => e.event), ['wey_comio', 'wey_comio_sano', 'wey_estado']);

// rutas de desarrollo no existen en producción
assert.equal((await call('POST', '/api/dev/activity', { body: { id: 1, moving_time: 600 } })).status, 404);
assert.equal((await call('POST', '/api/beast', { body: {} })).status, 404);

// webhook de Strava
assert.equal((await call('GET', '/api/strava/webhook?hub.mode=subscribe&hub.verify_token=mal&hub.challenge=abc', { token: false })).status, 403);
const ch = await call('GET', '/api/strava/webhook?hub.mode=subscribe&hub.verify_token=verif&hub.challenge=abc', { token: false });
assert.equal(ch.status, 200); assert.equal(ch.json['hub.challenge'], 'abc');
await setJson('mamados:strava', { access_token: 'a', refresh_token: 'r', expires_at: Date.now() / 1000 + 9999, athlete_id: 42 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wh = async (owner) => { const r = await call('POST', '/api/strava/webhook', { token: false, body: { object_type: 'activity', aspect_type: 'create', object_id: 777, owner_id: owner } }); await sleep(150); return r; }; // en Vercel el trabajo sigue vía waitUntil
await wh(999); assert.equal(stravaCalls, 0); // otro atleta: se ignora
sent.length = 0; await wh(42);
assert.ok(sent.some((e) => e.event === 'wey_actividad_strava' && e.properties.tipo === 'Ride' && e.properties.minutos === 50));
assert.equal(sent.at(-1).event, 'wey_estado');
sent.length = 0; await wh(42); await wh(42); // reenvíos: no se acredita dos veces
assert.equal(sent.filter((e) => e.event === 'wey_actividad_strava').length, 0);

// callback con state falso
assert.equal((await call('GET', '/api/strava/callback?code=c&state=1.abc', { token: false })).status, 400);
console.log('api OK');
