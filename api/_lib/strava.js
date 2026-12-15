import crypto from 'node:crypto';
import { getJson, setJson } from './store.js';

const ID = process.env.STRAVA_CLIENT_ID, SECRET = process.env.STRAVA_CLIENT_SECRET;
export const VERIFY = process.env.STRAVA_VERIFY_TOKEN;
export const stravaConfigured = Boolean(ID && SECRET);
const sign = (msg) => crypto.createHmac('sha256', process.env.APP_TOKEN || 'dev-secret').update(msg).digest('hex');

export function makeState() { const ts = String(Date.now()); return `${ts}.${sign(ts)}`; }
export function checkState(st) {
  const [ts, sig] = String(st || '').split('.');
  if (!ts || !sig || sig.length !== sign(ts).length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(sign(ts)))) return false;
  return Date.now() - Number(ts) < 15 * 60 * 1000;
}
export const authorizeUrl = (origin) => `https://www.strava.com/oauth/authorize?${new URLSearchParams({ client_id: ID, redirect_uri: `${origin}/api/strava/callback`, response_type: 'code', approval_prompt: 'auto', scope: 'read,activity:read_all', state: makeState() })}`;

async function tokenCall(body) {
  const r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: ID, client_secret: SECRET, ...body }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`strava token ${r.status}`);
  return r.json();
}
export async function saveFromCode(code) {
  const j = await tokenCall({ code, grant_type: 'authorization_code' });
  const tok = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at, athlete_id: j.athlete?.id };
  await setJson('mamados:strava', tok);
  return tok;
}
export async function getToken() {
  let tok = await getJson('mamados:strava');
  if (!tok) return null;
  if (tok.expires_at < Date.now() / 1000 + 120) {
    const j = await tokenCall({ grant_type: 'refresh_token', refresh_token: tok.refresh_token });
    tok = { ...tok, access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at }; // el refresh token puede rotar
    await setJson('mamados:strava', tok);
  }
  return tok;
}
async function api(path) {
  const tok = await getToken();
  if (!tok) throw new Error('Strava no conectado');
  const r = await fetch(`https://www.strava.com/api/v3${path}`, { headers: { Authorization: `Bearer ${tok.access_token}` }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`strava ${r.status}`);
  return r.json();
}
export const toAct = (a) => ({ id: a.id, type: a.sport_type || a.type || 'Workout', moving_time: a.moving_time || 0, start: Date.parse(a.start_date) });
export const fetchActivity = async (id) => toAct(await api(`/activities/${id}`));
export const listActivities = async (afterSec) => (await api(`/athlete/activities?after=${afterSec}&per_page=60`)).map(toAct);

export async function subscribe(origin) {
  const r = await fetch('https://www.strava.com/api/v3/push_subscriptions', { method: 'POST', body: new URLSearchParams({ client_id: ID, client_secret: SECRET, callback_url: `${origin}/api/strava/webhook`, verify_token: VERIFY }), signal: AbortSignal.timeout(10000) });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
