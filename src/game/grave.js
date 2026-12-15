// Tumba de Beto (cuando muere). Se dibuja con el mismo sprite() del diseño.
import { sprite } from './sprites.js';

const PAL = { G: '#C9CCD1', g: '#9AA0A8', k: '#5A5F66', L: '#5DA93C', D: '#7A4C25' };
function map() {
  const W = 26, H = 26, g = Array.from({ length: H }, () => Array(W).fill('.'));
  const put = (x, y, c) => { g[y][x] = c; };
  for (let y = 8; y <= 23; y++) {
    const [a, b] = y === 8 ? [9, 16] : y === 9 ? [8, 17] : [7, 18];
    for (let x = a; x <= b; x++) put(x, y, x === b ? 'g' : 'G');
  }
  for (let y = 11; y <= 17; y++) { put(12, y, 'k'); put(13, y, 'k'); }
  for (let x = 10; x <= 15; x++) { put(x, 13, 'k'); }
  for (let x = 4; x <= 21; x++) { put(x, 24, 'L'); put(x, 25 - 0, '.'); }
  for (let x = 6; x <= 19; x++) put(x, 23, x < 7 || x > 18 ? 'L' : 'G');
  return g.map((r) => r.join(''));
}
export const graveSprite = () => sprite(map(), PAL);
