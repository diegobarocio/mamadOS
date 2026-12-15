// Genera los PNG del ícono (192, 512, 180) con el sprite de Beto, sin dependencias (solo zlib).
import zlib from 'node:zlib';
import fs from 'node:fs';
import { drawGuy } from '../src/game/sprites.js';

const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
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
