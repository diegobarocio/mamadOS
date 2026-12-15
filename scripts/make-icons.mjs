// Genera los PNG del ícono (192, 512, 180) con el sprite de Beto, sin dependencias (solo zlib).
import fs from 'node:fs';
import { drawGuy } from '../src/game/sprites.js';
import { png, hex } from './lib/png.mjs';

const px = drawGuy('mamado', 'torn1'); // sprite en cuadrícula -1..26 (28x28)
function render(size) {
  const buf = Buffer.alloc(size * size * 3);
  const bg = hex('#9FD4F5'), grass = hex('#5DA93C'), dirt = hex('#9A6535');
  const unit = size / 36, ox = (size - 28 * unit) / 2, oy = size * 0.1; // 36 unidades de ancho: deja aire (zona segura maskable)
  const set = (x, y, c) => { if (x >= 0 && x < size && y >= 0 && y < size) { const i = (y * size + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; } };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) set(x, y, y > size * 0.86 ? dirt : y > size * 0.82 ? grass : bg);
  for (const p of px) {
    const c = hex(p.f), x0 = Math.round(ox + (p.x + 1) * unit), x1 = Math.round(ox + (p.x + 2) * unit), y0 = Math.round(oy + (p.y + 1) * unit), y1 = Math.round(oy + (p.y + 2) * unit);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, c);
  }
  return png(size, size, buf);
}
fs.mkdirSync('public/icons', { recursive: true });
fs.writeFileSync('public/icons/icon-192.png', render(192));
fs.writeFileSync('public/icons/icon-512.png', render(512));
fs.writeFileSync('public/icons/apple-touch-icon.png', render(180));
console.log('íconos listos');
