import assert from 'node:assert/strict';
import { stageOf, shirtOf, initialState, advance, act, toggleBeast, estadoProps, shirtNow, HOUR } from '../src/game/logic.js';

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

const T0 = new Date(2026, 11, 14, 9, 0).getTime(); // lunes 14 dic 2026, 9:00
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
const T1 = new Date(2026, 11, 14, 22, 0).getTime();
s = { ...initialState(T1), stats: st(100, 100, 100, 100), streak: 4 };
r = advance(s, T1 + 3 * HOUR); // cruza medianoche: 100-6=94 -> racha 5
assert.equal(r.state.streak, 5);
r = advance(s, T1 + 3 * 24 * HOUR); // 72h sin entrar: a la 1ª medianoche aún >70 (94), a la 2ª no
assert.equal(r.state.streak, 0);
assert.ok(r.state.stats.descanso <= 100 - 2 * 72 + 0.001 || r.state.stats.descanso === 0);

// chatarra semanal: se reinicia el lunes a medianoche
const DOM = new Date(2026, 11, 20, 20, 0).getTime(); // domingo
s = { ...initialState(DOM), junk: 4 };
assert.equal(advance(s, DOM + 5 * HOUR).state.junk, 0); // cruza al lunes
const MAR = new Date(2026, 11, 15, 20, 0).getTime(); // martes -> miércoles no resetea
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

console.log('logic OK');
