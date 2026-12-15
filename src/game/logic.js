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
export const DEATH_DAYS = 30; // 30 fines de día seguidos como enfermo o flaco = muere
export const VASO = 12; // un vaso de agua

// Comidas: tipo (efecto base) x porción (escala). Extra no penaliza por sí mismo: solo escala.
export const MEAL_TYPES = ['fit', 'normal', 'grasosa', 'azucarada', 'entrenamiento', 'procesada'];
export const PORTIONS = ['colacion', 'desayuno', 'comida', 'cena', 'extra'];
export const MEAL_BASE = {
  fit: { dieta: 20 }, normal: { dieta: 8 }, entrenamiento: { dieta: 12, fuerza: 3 },
  grasosa: { dieta: 3, fuerza: -4 }, azucarada: { dieta: 3, fuerza: -3 }, procesada: { dieta: 2, fuerza: -3 }
};
export const JUNK_TYPES = ['grasosa', 'azucarada', 'procesada'];
export const PORTION_SCALE = { colacion: 0.5, desayuno: 1, comida: 1, cena: 1, extra: 0.7 };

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

export function stageNow(s) { return s.dead ? 'muerto' : stageOf(round(s.stats), s.junk, s.beast); }
// La playera perdida es para siempre: `lost` gana sobre shirtOf.
export function shirtNow(s) { return s.lost ? 'none' : shirtOf(stageNow(s), s.torn); }
export function playeraName(s) { return SHIRT_NAME[shirtNow(s)]; }
export function nivelOf(s) { return 1 + Math.floor(avgOf(s.stats) / 10); }

export function initialState(now) {
  const s = { v: 2, stats: { ...INIT_STATS }, junk: 0, torn: 0, lost: false, beast: false,
    streak: 0, ultraDays: 0, lastTs: now, stage: 'bien', log: [], days: {},
    dead: false, badDays: 0, deaths: 0, strava: { linked: false, acts: [], weeks: {} } };
  s.stage = stageNow(s);
  return s;
}
// Completa campos que falten (estados guardados con una versión anterior).
export function normalize(raw) {
  const s = { ...initialState(raw.lastTs || Date.now()), ...raw };
  s.v = 2;
  s.strava = { linked: false, acts: [], weeks: {}, ...(raw.strava || {}) };
  s.stage = raw.stage || stageNow(s);
  return s;
}

// Días y semanas se miden en la zona del jugador (no en la del proceso: en Vercel sería UTC).
let ZONE = 'America/Mexico_City';
let FMT = null;
export function setZone(z) { ZONE = z; FMT = null; }
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function parts(ts) {
  FMT = FMT || new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
  const p = Object.fromEntries(FMT.formatToParts(ts).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second, wd: WD[p.weekday] };
}
const offsetAt = (ts) => { const p = parts(ts); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ts / 1000) * 1000; };
const zonedMidnight = (y, m, d) => { const g = Date.UTC(y, m - 1, d); return g - offsetAt(g - offsetAt(g)); };
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (ts) => { const p = parts(ts); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
export const nextMidnight = (ts) => { const p = parts(ts); return zonedMidnight(p.y, p.m, p.d + 1); };
export const weekdayOf = (ts) => parts(ts).wd;
export const hourOf = (ts) => parts(ts).h;
export const shiftKey = (key, days) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10); };
export const mondayKey = (ts) => shiftKey(dayKey(ts), -((weekdayOf(ts) + 6) % 7));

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
  if (stage === 'muerto') {
    if (stage !== s.stage) { emit(s, events, 'wey_cambio_etapa', { de: s.stage, a: stage }); s.stage = stage; }
    return;
  }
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
  // "Mal estado": enfermo o flaco al cierre del día. Un mes seguido y Beto muere.
  const st = stageOf(r, s.junk, false);
  s.badDays = st === 'enfermo' || st === 'flaco' ? s.badDays + 1 : 0;
  if (s.badDays >= DEATH_DAYS && !s.dead) { s.dead = true; s.beast = false; emit(s, events, 'wey_murio', { dias: s.badDays }); }
}

// Lunes a medianoche: si el ritmo de ejercicio (Strava) cayó >20% vs la semana anterior, baja la fuerza.
function weeklyCheck(s, m, events) {
  if (!s.strava.linked) return;
  const ended = mondayKey(m - 3600 * 1000), prev = shiftKey(ended, -7);
  const a = s.strava.weeks[ended] || 0, b = s.strava.weeks[prev] || 0;
  if (b >= 60 && a < b * 0.8) {
    const pen = Math.min(25, Math.round((1 - a / b) * 30));
    s.stats.fuerza = clamp(s.stats.fuerza - pen);
    emit(s, events, 'wey_ritmo_bajo', { minutos: Math.round(a), anterior: Math.round(b), fuerza: -pen });
  }
  const keep = Object.keys(s.strava.weeks).sort().slice(-8);
  s.strava.weeks = Object.fromEntries(keep.map((k) => [k, s.strava.weeks[k]]));
}

const copy = (state, now) => ({ ...state, stats: { ...state.stats }, days: { ...state.days }, strava: { ...state.strava, weeks: { ...state.strava.weeks }, acts: [...state.strava.acts] }, now });

// Desgaste con la hora real. Pasa por cada medianoche para cerrar días (racha) y semanas (chatarra, Strava).
export function advance(state, now) {
  const s = copy(state, now);
  const events = [];
  if (s.dead || now <= s.lastTs) { s.lastTs = s.dead ? now : Math.min(s.lastTs, now); delete s.now; return { state: s, events }; }
  let t = s.lastTs;
  let m = nextMidnight(t);
  while (m <= now && !s.dead) {
    s.now = m;
    s.stats = decay(s.stats, m - t);
    t = m;
    dayEnd(s, events); // cierra el día que terminó en `m`
    if (weekdayOf(m) === 1) { s.junk = 0; weeklyCheck(s, m, events); } // nuevo lunes
    m = nextMidnight(t);
  }
  s.now = now;
  if (!s.dead) s.stats = decay(s.stats, now - t);
  s.lastTs = now;
  settle(s, events);
  delete s.now;
  return { state: s, events };
}

function begin(state, now) {
  const adv = advance(state, now);
  return { s: copy(adv.state, now), events: [...adv.events] };
}
const done = (s, events, extra) => { delete s.now; return { state: s, events, ...extra }; };
const junkHit = (s) => { s.junk += 1; s.beast = false; s.ultraDays = 0; };

export function act(state, kind, now) {
  const { s, events } = begin(state, now);
  if (s.dead) return done(s, events, { blocked: 'muerto' });
  if (kind === 'entrenar' && stageNow(s) === 'enfermo') return done(s, events, { blocked: 'enfermo' });
  Object.entries(DELTAS[kind]).forEach(([k, d]) => { s.stats[k] = clamp(s.stats[k] + d); });
  if (kind === 'chatarra') junkHit(s);
  emit(s, events, ACTION_EVENT[kind]);
  settle(s, events);
  return done(s, events);
}

// Un vaso de agua (+12).
export function glass(state, now) {
  const { s, events } = begin(state, now);
  if (s.dead) return done(s, events, { blocked: 'muerto' });
  s.stats.agua = clamp(s.stats.agua + VASO);
  emit(s, events, 'wey_tomo_agua', { vaso: 1 });
  settle(s, events);
  return done(s, events);
}

export function meal(state, tipo, porcion, now) {
  if (!MEAL_BASE[tipo] || !(porcion in PORTION_SCALE)) return { state, events: [], blocked: 'invalida' };
  const { s, events } = begin(state, now);
  if (s.dead) return done(s, events, { blocked: 'muerto' });
  const k = PORTION_SCALE[porcion];
  Object.entries(MEAL_BASE[tipo]).forEach(([stat, d]) => { s.stats[stat] = clamp(s.stats[stat] + d * k); });
  if (JUNK_TYPES.includes(tipo)) junkHit(s);
  emit(s, events, 'wey_comio', { tipo, porcion });
  if (tipo === 'fit') emit(s, events, 'wey_comio_sano');
  if (JUNK_TYPES.includes(tipo)) emit(s, events, 'wey_comio_chatarra');
  settle(s, events);
  return done(s, events);
}

// Actividad de Strava: a = { id, type, moving_time (s), start (ms) }. Idempotente por id.
export function stravaActivity(state, a, now) {
  const { s, events } = begin(state, now);
  const id = String(a.id);
  if (s.strava.acts.includes(id)) return done(s, events, { duplicate: true });
  s.strava.acts = [...s.strava.acts, id].slice(-300);
  const mins = Math.max(0, a.moving_time / 60);
  const wk = mondayKey(a.start);
  s.strava.weeks[wk] = (s.strava.weeks[wk] || 0) + mins;
  if (s.dead || now - a.start > 36 * HOUR || mins < 5) return done(s, events, { recorded: true }); // viejas: solo cuentan para el ritmo semanal
  s.stats.fuerza = clamp(s.stats.fuerza + Math.min(25, mins / 3));
  s.stats.descanso = clamp(s.stats.descanso - Math.min(8, mins / 12));
  s.stats.agua = clamp(s.stats.agua - Math.min(10, mins / 10));
  emit(s, events, 'wey_actividad_strava', { tipo: a.type, minutos: Math.round(mins) });
  settle(s, events);
  return done(s, events);
}

export function newBeto(state, now) {
  const s = initialState(now);
  s.deaths = (state.deaths || 0) + 1;
  s.strava = { ...state.strava };
  s.now = now;
  const events = [];
  emit(s, events, 'wey_nuevo_beto', { muertes: s.deaths });
  return done(s, events);
}

// Easter egg del sol (solo se llama en modo dev).
export function toggleBeast(state, now) {
  const { s, events } = begin(state, now);
  if (s.dead) return done(s, events, { blocked: 'muerto' });
  s.beast = !s.beast;
  if (s.beast) emit(s, events, 'wey_modo_bestia');
  settle(s, events);
  return done(s, events);
}

// Propiedades de wey_estado. Los nombres NO deben cambiar (los lee un widget de iPhone).
export function estadoProps(s) {
  const r = round(s.stats);
  return { descanso: r.descanso, fuerza: r.fuerza, dieta: r.dieta, agua: r.agua, chatarra: s.junk,
    etapa: stageNow(s), playera: playeraName(s), racha: s.streak, nivel: nivelOf(s) };
}
