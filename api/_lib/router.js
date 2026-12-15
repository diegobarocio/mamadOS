// Lógica de /api/*. Cada archivo de api/ la usa como punto de entrada (Vercel no enruta bien rutas anidadas con un solo catch-all).
import crypto from 'node:crypto';
import * as L from '../../src/game/logic.js';
import { getJson, setJson, withLock, persistent } from './store.js';
import { sendEvents, posthogEnabled } from './posthog.js';
import * as S from './strava.js';

L.setZone(process.env.GAME_TZ || 'America/Mexico_City');
const PROD = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
const KEY = 'mamados:state';

const json = (res, code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
const origin = (req) => process.env.PUBLIC_URL || `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers['x-forwarded-host'] || req.headers.host}`;

async function readBody(req) {
  if (req.body !== undefined && req.body !== null) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  const chunks = []; for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString();
  return raw ? JSON.parse(raw) : {};
}

function authed(req) {
  const tok = process.env.APP_TOKEN;
  if (!tok) return !PROD; // en local sin APP_TOKEN no se pide código; en producción sí es obligatorio
  const got = String(req.headers['x-app-token'] || '');
  return got.length === tok.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(tok));
}

const config = async () => ({ posthog: posthogEnabled, persistent, strava: { configured: S.stravaConfigured, linked: Boolean(await getJson('mamados:strava')) }, dev: !PROD });
const view = async (state, extra = {}) => ({ state, now: Date.now(), config: await config(), ...extra });

// Lee -> cambia -> guarda -> manda eventos a PostHog, todo bajo candado.
// wey_estado sale siempre que haya eventos de cambio; si no, solo cuando se pide (con `throttle` mínimo entre envíos).
async function mutate(fn, { estado = true, throttle = 0 } = {}) {
  return withLock(async () => {
    const raw = await getJson(KEY);
    if (!raw) return { none: true };
    const now = Date.now();
    const r = await fn(L.normalize(raw), now);
    const send = r.events.length > 0 || (estado && (!throttle || now - (r.state.estadoAt || 0) > throttle));
    if (send) r.state.estadoAt = now;
    await setJson(KEY, r.state);
    if (send) await sendEvents(r.events, r.state);
    return r;
  });
}

async function applyActivities(state, acts, now) {
  let cur = state; const events = []; let credited = 0;
  for (const a of acts) { const r = L.stravaActivity(cur, a, now); cur = r.state; events.push(...r.events); if (!r.duplicate) credited++; }
  return { state: cur, events, credited };
}

async function syncStrava() {
  const after = Math.floor((Date.now() - 15 * 86400000) / 1000);
  const acts = await S.listActivities(after);
  return mutate(async (st, now) => applyActivities(st, acts, now), { estado: false });
}

export async function handle(req, res, forcedRoute) {
  const url = new URL(req.originalUrl || req.url, 'http://x');
  const route = forcedRoute ?? url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const method = req.method;
  try {
    // ---------- rutas públicas (verifican por su cuenta) ----------
    if (route === 'strava/callback' && method === 'GET') {
      const code = url.searchParams.get('code');
      if (!S.checkState(url.searchParams.get('state')) || !code) { res.statusCode = 400; return res.end('state inválido o autorización cancelada'); }
      await S.saveFromCode(code);
      await mutate(async (st, now) => { const r = L.advance(st, now); r.state.strava.linked = true; return r; }, { estado: false });
      res.statusCode = 302; res.setHeader('Location', '/?strava=ok'); return res.end();
    }
    if (route === 'strava/webhook') {
      if (method === 'GET') {
        if (url.searchParams.get('hub.verify_token') !== S.VERIFY || !S.VERIFY) return json(res, 403, { error: 'verify_token' });
        return json(res, 200, { 'hub.challenge': url.searchParams.get('hub.challenge') });
      }
      if (method === 'POST') {
        const ev = await readBody(req);
        const tok = await getJson('mamados:strava');
        const work = (async () => {
          if (ev.object_type !== 'activity' || !['create', 'update'].includes(ev.aspect_type) || !tok || String(ev.owner_id) !== String(tok.athlete_id)) return;
          const act = await S.fetchActivity(ev.object_id);
          await mutate(async (st, now) => applyActivities(st, [act], now), { estado: false });
        })().catch((e) => console.error('[strava webhook]', e.message));
        const { waitUntil } = await import('@vercel/functions').catch(() => ({}));
        if (waitUntil && PROD) { waitUntil(work); return json(res, 200, { ok: true }); } // responde rápido (Strava pide <2 s)
        await work; return json(res, 200, { ok: true });
      }
    }

    // ---------- rutas con código de acceso ----------
    if (!authed(req)) return json(res, process.env.APP_TOKEN ? 401 : 503, { error: process.env.APP_TOKEN ? 'codigo' : 'APP_TOKEN no configurado en el servidor' });

    if (PROD && !persistent) return json(res, 503, { error: 'falta la base de datos (Upstash) en el servidor' }); // en serverless la memoria se pierde

    if (route === 'state' && method === 'GET') {
      const r = await mutate(async (st, now) => L.advance(st, now), { estado: url.searchParams.get('open') === '1', throttle: 5 * 60 * 1000 });
      return json(res, 200, r.none ? { none: true, config: await config() } : await view(r.state));
    }
    if (route === 'import' && method === 'POST') {
      const { state } = await readBody(req);
      return json(res, 200, await withLock(async () => {
        if (await getJson(KEY)) return view(L.normalize(await getJson(KEY)), { imported: false });
        const now = Date.now();
        const st = L.advance(state && state.stats ? L.normalize(state) : L.initialState(now), now).state;
        st.estadoAt = now; await setJson(KEY, st); await sendEvents([], st);
        return view(st, { imported: true });
      }));
    }

    const body = method === 'POST' ? await readBody(req) : {};
    const run = async (fn, opts) => { const r = await mutate(fn, opts); return json(res, r.none ? 409 : 200, r.none ? { none: true } : await view(r.state, { blocked: r.blocked })); };
    if (method === 'POST') {
      if (route === 'action' && L.DELTAS[body.kind]) return run((st, now) => L.act(st, body.kind, now));
      if (route === 'glass') return run((st, now) => L.glass(st, now));
      if (route === 'meal') return run((st, now) => L.meal(st, body.tipo, body.porcion, now));
      if (route === 'newbeto') return run((st, now) => L.newBeto(st, now));
      if (route === 'beast' && !PROD) return run((st, now) => L.toggleBeast(st, now));
      if (route === 'strava/connect') { if (!S.stravaConfigured) return json(res, 400, { error: 'Falta STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET' }); return json(res, 200, { url: S.authorizeUrl(origin(req)) }); }
      if (route === 'strava/sync') { const r = await syncStrava(); return json(res, r.none ? 409 : 200, r.none ? { none: true } : await view(r.state, { credited: r.credited })); }
      if (route === 'strava/subscribe') return json(res, 200, await S.subscribe(origin(req)));
      if (route === 'dev/activity' && !PROD) return run((st, now) => L.stravaActivity(st, { id: body.id, type: body.type || 'Run', moving_time: body.moving_time, start: body.start || now }, now), { estado: false });
    }
    return json(res, 404, { error: 'no existe' });
  } catch (e) {
    console.error('[api]', route, e);
    return json(res, 500, { error: e.message });
  }
}
