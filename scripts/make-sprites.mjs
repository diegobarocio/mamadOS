// Genera los sprites de Beto (7 etapas x 5 playeras + tumba) y el ícono de la app iOS desde src/game/sprites.js.
import fs from 'node:fs';
import { drawGuy, STAGES, IPX } from '../src/game/sprites.js';
import { graveSprite } from '../src/game/grave.js';
import { png, hex } from './lib/png.mjs';

const SCALE = 8, GRID = 28; // el sprite vive en la cuadrícula -1..26
const SHIRTS = ['full', 'torn1', 'torn2', 'torn3', 'none'];
const cat = 'ios/Shared/Assets.xcassets';

function rgba(px) {
  const size = GRID * SCALE, buf = Buffer.alloc(size * size * 4);
  for (const p of px) {
    const c = hex(p.f);
    for (let y = 0; y < SCALE; y++) for (let x = 0; x < SCALE; x++) {
      const X = (p.x + 1) * SCALE + x, Y = (p.y + 1) * SCALE + y, i = (Y * size + X) * 4;
      buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
    }
  }
  return png(size, size, buf, 4);
}
function imageset(name, data) {
  const dir = `${cat}/${name}.imageset`;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/${name}.png`, data);
  fs.writeFileSync(`${dir}/Contents.json`, JSON.stringify({ images: [{ idiom: 'universal', filename: `${name}.png` }], info: { version: 1, author: 'xcode' } }, null, 2));
}

fs.rmSync(cat, { recursive: true, force: true });
fs.mkdirSync(cat, { recursive: true });
fs.writeFileSync(`${cat}/Contents.json`, JSON.stringify({ info: { version: 1, author: 'xcode' } }, null, 2));
let n = 0;
for (const stage of Object.keys(STAGES)) for (const shirt of SHIRTS) { imageset(`beto_${stage}_${shirt}`, rgba(drawGuy(stage, shirt))); n++; }
imageset('beto_muerto', rgba(graveSprite())); n++;

// Íconos pixel 8x8 de los botones (se usan en los widgets), a 16 px por celda.
for (const name of ['drop', 'apple', 'burger', 'moon', 'barbell']) {
  const size = 8 * 16, buf = Buffer.alloc(size * size * 4);
  for (const p of IPX[name]) { const c = hex(p.f); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = ((p.y * 16 + y) * size + p.x * 16 + x) * 4; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255; } }
  imageset(`icon_${name}`, png(size, size, buf, 4)); n++;
}

// Ícono 1024x1024 (opaco): Beto "bien" sobre cielo y pasto.
const S = 1024, buf = Buffer.alloc(S * S * 3), sky = hex('#9FD4F5'), grass = hex('#5DA93C'), dirt = hex('#9A6535');
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = y > S * 0.86 ? dirt : y > S * 0.82 ? grass : sky; const i = (y * S + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; }
const unit = S / 36, ox = (S - GRID * unit) / 2, oy = S * 0.1;
for (const p of drawGuy('mamado', 'torn1')) {
  const c = hex(p.f), x0 = Math.round(ox + (p.x + 1) * unit), x1 = Math.round(ox + (p.x + 2) * unit), y0 = Math.round(oy + (p.y + 1) * unit), y1 = Math.round(oy + (p.y + 2) * unit);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * S + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; }
}
const ic = 'ios/App/Assets.xcassets';
fs.rmSync(ic, { recursive: true, force: true });
fs.mkdirSync(`${ic}/AppIcon.appiconset`, { recursive: true });
fs.writeFileSync(`${ic}/Contents.json`, JSON.stringify({ info: { version: 1, author: 'xcode' } }, null, 2));
fs.writeFileSync(`${ic}/AppIcon.appiconset/icon-1024.png`, png(S, S, buf, 3));
fs.writeFileSync(`${ic}/AppIcon.appiconset/Contents.json`, JSON.stringify({ images: [{ idiom: 'universal', platform: 'ios', size: '1024x1024', filename: 'icon-1024.png' }], info: { version: 1, author: 'xcode' } }, null, 2));
console.log(`${n} sprites + ícono`);
