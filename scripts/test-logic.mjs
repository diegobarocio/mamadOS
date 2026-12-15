import assert from 'node:assert/strict';
import { stageOf, shirtOf, initialState, advance, act, toggleBeast, estadoProps, shirtNow, HOUR, meal, glass, stravaActivity, newBeto, normalize, dayKey, mondayKey, nextMidnight } from '../src/game/logic.js';

// Ciudad de México es UTC-6 todo el año: las horas de prueba son horas locales del jugador, sin depender del TZ del proceso.
const mx = (y, m, d, h = 0, mi = 0) => Date.UTC(y, m, d, h + 6, mi);

const st = (d, f, di, a) => ({ descanso: d, fuerza: f, dieta: di, agua: a });
// umbrales de etapa
assert.equal(stageOf(st(14, 90, 90, 90), 0, false), 'enfermo');
assert.equal(stageOf(st(90, 90, 90, 14), 0, false), 'enfermo');
assert.equal(stageOf(st(50, 64, 50, 50), 3, false), 'gordo');
assert.equal(stageOf(st(50, 65, 50, 50), 3, false), 'bien');
assert.equal(stageOf(st(40, 40, 40, 39), 0, false), 'flaco');
assert.equal(stageOf(st(40, 40, 40, 40), 0, false), 'bien');
assert.equal(stageOf(st(68, 68, 68, 68), 0, false), 'mamado');
assert.equal(stageOf(st(85, 85, 85, 85), 0, false), 'ultra');
assert.equal(stageOf(st(0, 0, 0, 0), 0, true), 'bestia');
assert.equal(shirtOf('mamado', 1), 'torn1');
assert.equal(shirtOf('bien', 1), 'none');

const T0 = mx(2026, 11, 14, 9, 0); // lunes 14 dic 2026, 9:00
let s = initialState(T0);
assert.equal(estadoProps(s).etapa, 'bien');
assert.equal(estadoProps(s).playera, 'nueva');

// desgaste: -2 por hora
let r = advance(s, T0 + 5 * HOUR);
assert.equal(Math.round(r.state.stats.descanso), 52);

// acciones
r = act(s, 'dormir', T0); assert.equal(Math.round(r.state.stats.descanso), 92);
r = act(s, 'entrenar', T0); assert.deepEqual([r.state.stats.fuerza, r.state.stats.descanso, r.state.stats.agua, r.state.stats.dieta], [84, 56, 40, 56]);
r = act(s, 'chatarra', T0); assert.equal(r.state.junk, 1); assert.equal(r.state.stats.dieta, 65);

// playera: se rompe en mamado/ultra, se pierde para siempre
s = { ...initialState(T0), stats: st(70, 70, 70, 70) }; s.stage = 'mamado';
r = advance(s, T0); // settle
s = r.state; assert.equal(shirtNow(s), 'none' === shirtNow(s) ? 'x' : shirtNow(s));
r = act(s, 'dormir', T0); s = r.state; assert.equal(s.torn >= 1, true);
// baja a bien => pierde la playera y el evento sale una sola vez
r = advance(s, T0 + 6 * HOUR);
assert.equal(r.state.stage, 'bien');
assert.equal(r.state.lost, true);
assert.equal(r.events.filter((e) => e.name === 'wey_perdio_playera').length, 1);
assert.deepEqual(r.events.find((e) => e.name === 'wey_cambio_etapa').props, { de: 'mamado', a: 'bien' });
// y regresa a mamado: la playera NO vuelve
s = r.state;
s = act(s, 'dormir', T0 + 6 * HOUR).state; s = act(s, 'comer', T0 + 6 * HOUR).state; s = act(s, 'agua', T0 + 6 * HOUR).state; s = act(s, 'entrenar', T0 + 6 * HOUR).state;
assert.equal(estadoProps(s).etapa, 'mamado'); assert.equal(estadoProps(s).playera, 'perdida');

// enfermo no puede entrenar
s = { ...initialState(T0), stats: st(10, 60, 60, 60) };
r = act(s, 'entrenar', T0); assert.equal(r.blocked, 'enfermo'); assert.equal(Math.round(r.state.stats.fuerza), 60);

// racha: día perfecto (todo > 70 a medianoche) suma; un hueco de 3 días la rompe y baja stats
const T1 = mx(2026, 11, 14, 22, 0);
s = { ...initialState(T1), stats: st(100, 100, 100, 100), streak: 4 };
r = advance(s, T1 + 3 * HOUR); // cruza medianoche: 100-6=94 -> racha 5
assert.equal(r.state.streak, 5);
r = advance(s, T1 + 3 * 24 * HOUR); // 72h sin entrar: a la 1ª medianoche aún >70 (94), a la 2ª no
assert.equal(r.state.streak, 0);
assert.ok(r.state.stats.descanso <= 100 - 2 * 72 + 0.001 || r.state.stats.descanso === 0);

// chatarra semanal: se reinicia el lunes a medianoche
const DOM = mx(2026, 11, 20, 20, 0); // domingo
s = { ...initialState(DOM), junk: 4 };
assert.equal(advance(s, DOM + 5 * HOUR).state.junk, 0); // cruza al lunes
const MAR = mx(2026, 11, 15, 20, 0); // martes -> miércoles no resetea
s = { ...initialState(MAR), junk: 4 };
assert.equal(advance(s, MAR + 5 * HOUR).state.junk, 4);

// modo bestia: 14 días perfectos siendo ultra; chatarra lo quita
s = { ...initialState(T1), stats: st(100, 100, 100, 100), ultraDays: 13, streak: 13 };
r = advance(s, T1 + 3 * HOUR);
assert.equal(r.state.beast, true);
assert.ok(r.events.some((e) => e.name === 'wey_modo_bestia'));
assert.equal(act(r.state, 'chatarra', T1 + 3 * HOUR).state.beast, false);
// easter egg
assert.equal(toggleBeast(initialState(T0), T0).state.beast, true);


// ---- zona horaria: el día cambia a las 00:00 de México aunque el proceso corra en UTC ----
assert.equal(dayKey(mx(2026, 11, 14, 23, 59)), '2026-12-14');
assert.equal(dayKey(mx(2026, 11, 15, 0, 0)), '2026-12-15');
assert.equal(nextMidnight(mx(2026, 11, 14, 18, 30)), mx(2026, 11, 15, 0, 0)); // a las 18:00 UTC-6 aún no es medianoche
assert.equal(mondayKey(mx(2026, 11, 20, 12)), '2026-12-14');
assert.equal(mondayKey(mx(2026, 11, 21, 0, 5)), '2026-12-21');

// ---- comidas ----
const base = (st) => ({ ...initialState(T0), stats: st });
let m = meal(base(st(60, 60, 60, 60)), 'fit', 'comida', T0).state; assert.equal(Math.round(m.stats.dieta), 80);
m = meal(base(st(60, 60, 60, 60)), 'fit', 'colacion', T0).state; assert.equal(Math.round(m.stats.dieta), 70);
let g = meal(base(st(60, 60, 60, 60)), 'grasosa', 'cena', T0); assert.equal(g.state.junk, 1); assert.equal(Math.round(g.state.stats.fuerza), 56);
assert.ok(g.events.some((e) => e.name === 'wey_comio' && e.props.tipo === 'grasosa' && e.props.porcion === 'cena'));
assert.ok(g.events.some((e) => e.name === 'wey_comio_chatarra'));
g = meal(base(st(60, 60, 60, 60)), 'entrenamiento', 'extra', T0).state; assert.equal(g.junk, 0); assert.equal(Math.round(g.stats.fuerza * 10), 621); // +3*0.7
assert.equal(meal(base(st(60, 60, 60, 60)), 'nada', 'cena', T0).blocked, 'invalida');
assert.equal(Math.round(glass(base(st(60, 60, 60, 60)), T0).state.stats.agua), 72);

// ---- Strava ----
let sv = { ...initialState(T0), stats: st(60, 50, 60, 60) }; sv.strava.linked = true;
let r1 = stravaActivity(sv, { id: 1, type: 'Run', moving_time: 3600, start: T0 - HOUR }, T0);
assert.equal(Math.round(r1.state.stats.fuerza), 70); // 60 min / 3 = +20
assert.ok(r1.events.some((e) => e.name === 'wey_actividad_strava' && e.props.minutos === 60));
let r2 = stravaActivity(r1.state, { id: 1, type: 'Run', moving_time: 3600, start: T0 - HOUR }, T0 + 1000);
assert.equal(r2.duplicate, true); assert.equal(Math.round(r2.state.stats.fuerza), Math.round(r1.state.stats.fuerza));
let old = stravaActivity(sv, { id: 2, type: 'Run', moving_time: 3600, start: T0 - 5 * 24 * HOUR }, T0); // vieja: no da stats
assert.equal(Math.round(old.state.stats.fuerza), 50);

// ritmo bajo: semana anterior 200 min, esta 100 -> el lunes baja la fuerza
const SUN = mx(2026, 11, 20, 20, 0);
let wk = { ...initialState(SUN), stats: st(60, 80, 60, 60) }; wk.strava.linked = true;
wk.strava.weeks = { '2026-12-07': 200, '2026-12-14': 100 };
let rr = advance(wk, SUN + 5 * HOUR);
assert.ok(rr.events.some((e) => e.name === 'wey_ritmo_bajo'));
assert.ok(rr.state.stats.fuerza < 80 - 10); // 1-100/200 = 50% -> -15, más desgaste
wk.strava.weeks = { '2026-12-07': 200, '2026-12-14': 180 }; // -10%: sin penalización
assert.ok(!advance(wk, SUN + 5 * HOUR).events.some((e) => e.name === 'wey_ritmo_bajo'));
wk.strava.linked = false; wk.strava.weeks = { '2026-12-07': 200, '2026-12-14': 0 }; // sin Strava no hay penalización
assert.ok(!advance(wk, SUN + 5 * HOUR).events.some((e) => e.name === 'wey_ritmo_bajo'));

// ---- muerte: 30 cierres de día seguidos como enfermo/flaco ----
const D0 = mx(2026, 11, 1, 10, 0);
let dd = { ...initialState(D0), stats: st(5, 5, 5, 5) };
let a29 = advance(dd, D0 + 29 * 24 * HOUR - 9 * HOUR); // cierra 29 días
assert.equal(a29.state.dead, false); assert.equal(a29.state.badDays, 29);
let a30 = advance(dd, D0 + 30 * 24 * HOUR - 9 * HOUR);
assert.equal(a30.state.dead, true); assert.equal(estadoProps(a30.state).etapa, 'muerto');
assert.ok(a30.events.some((e) => e.name === 'wey_murio'));
assert.equal(act(a30.state, 'dormir', D0 + 31 * 24 * HOUR).blocked, 'muerto');
// un día bueno reinicia la cuenta
let rec = { ...initialState(D0), stats: st(5, 5, 5, 5), badDays: 20 };
rec.stats = st(90, 90, 90, 90); assert.equal(advance(rec, D0 + 14 * HOUR).state.badDays, 0);
// nuevo Beto
let nb = newBeto(a30.state, D0 + 40 * 24 * HOUR);
assert.equal(nb.state.dead, false); assert.equal(nb.state.deaths, 1); assert.equal(estadoProps(nb.state).etapa, 'bien');

// estados guardados con versión anterior se completan
const old1 = JSON.parse(JSON.stringify(initialState(T0))); delete old1.strava; delete old1.dead; old1.v = 1;
assert.equal(normalize(old1).strava.linked, false);

console.log('logic OK');
