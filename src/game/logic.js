// Lógica pura del juego (sin React, sin DOM, sin PostHog). Toda función recibe `now` (ms)
// y devuelve { state, events } para poder probarla en node.
export const STATS = ['descanso', 'fuerza', 'dieta', 'agua'];
export const DECAY_PER_HOUR = 2;
export const HOUR = 3600 * 1000;
export const INIT_STATS = { descanso: 62, fuerza: 64, dieta: 60, agua: 48 };

export const DELTAS = {
  dormir: { descanso: 30 },
  entrenar: { fuerza: 20, descanso: -6, agua: -8, dieta: -4 },
  comer: { dieta: 20 },
  chatarra: { dieta: 5, fuerza: -5 },
  agua: { agua: 25 }
};
export const ACTION_EVENT = {
  dormir: 'wey_durmio', entrenar: 'wey_entreno', comer: 'wey_comio_sano',
  chatarra: 'wey_comio_chatarra', agua: 'wey_tomo_agua'
};
export const MUSCLE = ['mamado', 'ultra', 'bestia'];
export const PERFECT_ABOVE = 70; // las 4 stats deben estar ARRIBA de 70 al final del día
export const BEAST_DAYS = 14;

export const clamp = (v) => Math.max(0, Math.min(100, v));
const round = (st) => Object.fromEntries(STATS.map((k) => [k, Math.round(st[k])]));
export const avgOf = (st) => Math.round(STATS.reduce((a, k) => a + Math.round(st[k]), 0) / 4);

// Copiado de Main.dc.html (diseño aprobado).
export function stageOf(st, junk, beast) {
  if (beast) return 'bestia';
  if (Math.min(st.descanso, st.agua) < 15) return 'enfermo';
  if (junk >= 3 && st.fuerza < 65) return 'gordo';
  const avg = (st.descanso + st.fuerza + st.dieta + st.agua) / 4;
  return avg < 40 ? 'flaco' : avg < 68 ? 'bien' : avg < 85 ? 'mamado' : 'ultra';
}
// Copiado de Main.dc.html. Devuelve el sprite de playera (full|torn1|torn2|torn3|none).
export function shirtOf(stage, torn) {
  if (stage === 'bestia') return 'torn3';
  if (stage === 'ultra') return 'torn2';
  if (stage === 'mamado') return torn >= 2 ? 'torn2' : 'torn1';
  return torn > 0 ? 'none' : 'full';
}
export const SHIRT_NAME = { full: 'nueva', torn1: 'rota', torn2: 'jirones', torn3: 'reventada', none: 'perdida' };

export function stageNow(s) { return stageOf(round(s.stats), s.junk, s.beast); }
// La playera perdida es para siempre: `lost` gana sobre shirtOf.
export function shirtNow(s) { return s.lost ? 'none' : shirtOf(stageNow(s), s.torn); }
export function playeraName(s) { return SHIRT_NAME[shirtNow(s)]; }
export function nivelOf(s) { return 1 + Math.floor(avgOf(s.stats) / 10); }

export function initialState(now) {
  const s = { v: 1, stats: { ...INIT_STATS }, junk: 0, torn: 0, lost: false, beast: false,
    streak: 0, ultraDays: 0, lastTs: now, stage: 'bien', log: [], days: {} };
  s.stage = stageNow(s);
  return s;
}

export const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const nextMidnight = (ts) => { const d = new Date(ts); d.setHours(24, 0, 0, 0); return d.getTime(); };

function decay(st, ms) {
  const d = (ms / HOUR) * DECAY_PER_HOUR;
  return Object.fromEntries(STATS.map((k) => [k, clamp(st[k] - d)]));
}

function emit(s, events, name, props) {
  events.push({ name, props });
  s.log = [{ name, ts: s.now }, ...s.log].slice(0, 30);
  const k = dayKey(s.now);
  s.days[k] = (s.days[k] || 0) + 1;
  const keep = Object.keys(s.days).sort().slice(-14);
  s.days = Object.fromEntries(keep.map((x) => [x, s.days[x]]));
}

// Revisa etapa y playera tras cualquier cambio (acción, desgaste o fin de día).
function settle(s, events) {
  const stage = stageNow(s);
  if (stage === 'mamado') s.torn = Math.max(s.torn, 1);
  if (stage === 'ultra') s.torn = 2;
  if (stage === 'bestia') s.torn = Math.max(s.torn, 2);
  if (stage !== s.stage) { emit(s, events, 'wey_cambio_etapa', { de: s.stage, a: stage }); s.stage = stage; }
  if (!s.lost && s.torn > 0 && !MUSCLE.includes(stage)) { s.lost = true; emit(s, events, 'wey_perdio_playera'); }
}

function dayEnd(s, events) {
  const r = round(s.stats);
  const perfect = STATS.every((k) => r[k] > PERFECT_ABOVE);
  if (perfect) {
    s.streak += 1;
    s.ultraDays = stageOf(r, s.junk, false) === 'ultra' ? s.ultraDays + 1 : 0;
    if (s.ultraDays >= BEAST_DAYS && !s.beast) { s.beast = true; emit(s, events, 'wey_modo_bestia'); }
  } else { s.streak = 0; s.ultraDays = 0; }
}

// Desgaste con la hora real. Pasa por cada medianoche para cerrar días (racha) y semanas (chatarra).
export function advance(state, now) {
  const s = { ...state, stats: { ...state.stats }, log: state.log, days: { ...state.days }, now };
  const events = [];
  if (now <= s.lastTs) { s.lastTs = Math.min(s.lastTs, now); delete s.now; return { state: s, events }; }
  let t = s.lastTs;
  let m = nextMidnight(t);
  while (m <= now) {
    s.now = m;
    s.stats = decay(s.stats, m - t);
    t = m;
    // Cierra el día que terminó en `m`.
    dayEnd(s, events);
    if (new Date(m).getDay() === 1) s.junk = 0; // nuevo lunes: chatarra de la semana en cero
    m = nextMidnight(t);
  }
  s.now = now;
  s.stats = decay(s.stats, now - t);
  s.lastTs = now;
  settle(s, events);
  delete s.now;
  return { state: s, events };
}

export function act(state, kind, now) {
  const adv = advance(state, now);
  const s = { ...adv.state, stats: { ...adv.state.stats }, days: { ...adv.state.days }, now };
  const events = [...adv.events];
  if (kind === 'entrenar' && stageNow(s) === 'enfermo') { delete s.now; return { state: s, events, blocked: 'enfermo' }; }
  Object.entries(DELTAS[kind]).forEach(([k, d]) => { s.stats[k] = clamp(s.stats[k] + d); });
  if (kind === 'chatarra') { s.junk += 1; s.beast = false; s.ultraDays = 0; }
  emit(s, events, ACTION_EVENT[kind]);
  settle(s, events);
  delete s.now;
  return { state: s, events };
}

// Easter egg del sol (solo se llama en modo dev).
export function toggleBeast(state, now) {
  const adv = advance(state, now);
  const s = { ...adv.state, days: { ...adv.state.days }, now };
  const events = [...adv.events];
  s.beast = !s.beast;
  if (s.beast) emit(s, events, 'wey_modo_bestia');
  settle(s, events);
  delete s.now;
  return { state: s, events };
}

// Propiedades de wey_estado. Los nombres NO deben cambiar (los lee un widget de iPhone).
export function estadoProps(s) {
  const r = round(s.stats);
  return { descanso: r.descanso, fuerza: r.fuerza, dieta: r.dieta, agua: r.agua, chatarra: s.junk,
    etapa: stageNow(s), playera: playeraName(s), racha: s.streak, nivel: nivelOf(s) };
}
