// Sprites de Beto. Copiados tal cual del diseño aprobado (Main.dc.html).
const PAL = { H: '#3B2416', S: '#F2B48C', s: '#C9825A', G: '#B9D48A', g: '#86A55A', R: '#E8744A', r: '#A9431F', E: '#151515', M: '#8B3A2A', C: '#FF8FA8', D: '#6EC6FF', Y: '#FFE34A', A: '#FFC93C', a: '#FF7A3C', T: '#F54E00', t: '#B83A00', P: '#4A6CF7', W: '#FFFFFF' };
const STAGES = {
  enfermo: { tw: 4, aw: 2, lw: 2, nw: 2, skin: 'G', face: 'sick' },
  flaco: { tw: 3, aw: 1, lw: 1, nw: 2, face: 'sad', ribs: true },
  gordo: { tw: 5, aw: 2, lw: 2, nw: 4, head: 5, belly: true, face: 'neutral' },
  bien: { tw: 4, aw: 2, lw: 2, nw: 3, face: 'happy' },
  mamado: { tw: 5, aw: 3, lw: 2, nw: 4, face: 'happy', def: true, tear: 1 },
  ultra: { tw: 6, aw: 4, lw: 3, nw: 5, face: 'happy', def: true, tear: 2 },
  bestia: { tw: 7, aw: 4, lw: 3, nw: 6, skin: 'R', face: 'beast', def: true, spikes: true, aura: true, tear: 3 }
};
function guyMap(o, shirt) {
  const W = 26, H = 26, g = Array.from({ length: H }, () => Array(W).fill('.'));
  const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
  const s2 = (dx, y, c) => { set(13 + dx, y, c); set(12 - dx, y, c); };
  const row = (y, hw, c) => { for (let dx = 0; dx < hw; dx++) s2(dx, y, c); };
  const K = o.skin || 'S', k = K.toLowerCase();
  row(1, 4, 'H'); row(2, 4, 'H');
  if (o.spikes) { s2(0, 0, 'H'); s2(2, 0, 'H'); s2(4, 1, 'H'); }
  row(3, 4, K); s2(3, 3, 'H');
  const hh = o.head || 4;
  row(4, hh, K); row(5, hh, K); row(6, hh, K); row(7, 3, K); row(8, o.nw, K);
  if (o.face === 'beast') { s2(1, 4, 'Y'); s2(1, 3, 'H'); s2(2, 3, 'H'); s2(0, 6, 'W'); s2(1, 6, 'M'); }
  else {
    s2(1, 4, 'E');
    if (o.face === 'happy') { s2(0, 6, 'M'); s2(1, 6, 'M'); s2(2, 5, 'C'); }
    else if (o.face === 'sad') { s2(0, 6, 'M'); set(14, 5, 'D'); }
    else if (o.face === 'sick') { s2(0, 6, 'M'); set(17, 2, 'D'); set(17, 3, 'D'); }
    else { s2(0, 6, 'M'); s2(2, 5, 'C'); }
  }
  const tw = o.tw, aw = o.aw;
  const skinAt = (dx, y) => {
    if (o.def) { if (y === 11 && dx < tw - 1) return k; if (dx === 0 && y >= 12 && y <= 15) return k; if ((y === 13 || y === 15) && dx === 1) return k; }
    if (o.ribs && (y === 11 || y === 13) && dx >= 1) return k;
    return K;
  };
  const shirtAt = (dx, y) => {
    if (shirt === 'none') return skinAt(dx, y);
    if (shirt === 'full') return (y === 9 && dx === 0) ? K : 'T';
    if (shirt === 'torn1') {
      if (y === 9 && dx === 0) return K;
      if (y >= 12 && y <= 14 && dx <= 1) return skinAt(dx, y);
      if (y === 11 && dx <= 1) return 't';
      if (y === 16 && dx % 2 === 1) return skinAt(dx, y);
      if (dx === tw - 1 && (y === 10 || y === 14)) return skinAt(dx, y);
      return 'T';
    }
    if (y === 9 && dx > 0) return 'T';
    if (y === 10 && dx % 2 === 1) return 't';
    return skinAt(dx, y);
  };
  for (let y = 9; y <= 16; y++) {
    const bw = o.belly && y >= 13 ? tw + 1 : tw;
    for (let dx = 0; dx < bw; dx++) {
      let c = shirtAt(dx, y);
      if (o.belly && (y >= 15 || dx >= tw)) c = (y === 15 && dx === 0) ? k : K;
      s2(dx, y, c);
    }
    if (y <= 15) {
      const gap = y <= 10 ? 0 : (o.belly && y >= 13 ? 2 : 1);
      for (let dx = tw + gap; dx < tw + gap + aw; dx++) s2(dx, y, (o.def && y === 11 && dx === tw + gap) ? k : K);
    }
  }
  const sw = Math.max(tw, 3) + (o.belly ? 1 : 0);
  for (let y = 17; y <= 19; y++) row(y, sw, 'P');
  s2(0, 19, '.');
  for (let y = 20; y <= 23; y++) for (let dx = 1; dx <= o.lw; dx++) s2(dx, y, K);
  for (let dx = 1; dx <= o.lw + 1; dx++) s2(dx, 24, 'W');
  if (o.aura) {
    const body = (x, y) => y >= 0 && y < H && x >= 0 && x < W && g[y][x] !== '.';
    const near = (x, y, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (body(x + a, y + b)) return true; return false; };
    const extra = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && !near(x, y, 1)) {
      const d = x < 13 ? 12 - x : x - 13;
      if (near(x, y, 2) && (d + y) % 2 === 0) extra.push([x, y, 'A']);
      else if (near(x, y, 3) && (d + y) % 3 === 0) extra.push([x, y, 'a']);
    }
    extra.forEach(([x, y, c]) => { g[y][x] = c; });
  }
  return g.map((r) => r.join(''));
}
function sprite(map, pal) {
  const out = [], H = map.length, W = map[0].length;
  const at = (x, y) => (y >= 0 && y < H && x >= 0 && x < W) ? map[y][x] : '.';
  const solid = (c) => c !== '.' && c !== 'A' && c !== 'a';
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    const c = at(x, y);
    if (solid(c) || c === 'A' || c === 'a') out.push({ x, y, f: pal[c] });
    else if ([[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => solid(at(x + a, y + b)))) out.push({ x, y, f: '#151515' });
  }
  return out;
}
function drawGuy(stage, shirt) { return sprite(guyMap(STAGES[stage], shirt), PAL); }
function icon(map, pal) { const out = []; map.forEach((r, y) => r.split('').forEach((c, x) => { if (c !== '.') out.push({ x, y, f: pal[c] }); })); return out; }
const IP = { K: '#151515', W: '#FFFFFF', O: '#F54E00', B: '#4A6CF7', Y: '#FFC93C', G: '#2F7A1F', R: '#D62F2F', D: '#4FA8E8', H: '#3B2416', S: '#F2B48C', E: '#151515', C: '#FF8FA8', M: '#8B3A2A', T: '#F54E00' };
const IC = {
  wey: ['.HHHHHH.','HHHHHHHH','HSSSSSSH','SSESSESS','SSSSSSSS','SCSMMSCS','.SSSSSS.','..TTTT..'],
  stats: ['........','......K.','......B.','...K..B.','...O..B.','Y..O..B.','Y..O..B.','KKKKKKKK'],
  log: ['.KKKKK..','.KWWWKK.','.KWKKWK.','.KWWWWK.','.KWKKWK.','.KWWWWK.','.KWKKWK.','.KKKKKK.'],
  coach: ['.KKKKKK.','KWWWWWWK','KWKWKWWK','KWWWWWWK','.KKKKKK.','..KK....','..K.....','........'],
  shop: ['...KK...','..K..K..','.KKKKKK.','.KOOOOK.','.KOWOOK.','.KOOOOK.','.KOOOOK.','.KKKKKK.'],
  trash: ['..KKKK..','KKKKKKKK','.KWWWWK.','.KWKKWK.','.KWKKWK.','.KWKKWK.','.KWWWWK.','..KKKK..'],
  moon: ['..YYY...','.YY.....','YY......','YY......','YY......','.YY...Y.','..YYYYY.','........'],
  barbell: ['........','.K....K.','KK....KK','KKOOOOKK','KK....KK','.K....K.','........','........'],
  apple: ['....G...','...G....','.RRRRR..','RRRRWRR.','RRRRRRR.','RRRRRRR.','.RRRRR..','..R.R...'],
  burger: ['........','.YYYYYY.','YYYYYYYY','GGGGGGGG','MMMMMMMM','RRRRRRRR','.YYYYYY.','........'],
  drop: ['...DD...','...DD...','..DDDD..','.DDDDDD.','.DDWDDD.','.DDWDDD.','..DDDD..','........']
};
const IPX = {}; Object.keys(IC).forEach((k) => { IPX[k] = icon(IC[k], IP); });
const GROUND = (() => { const out = []; let s = 11; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; for (let x = 0; x < 154; x++) { if (r() < 0.5) out.push({ x, y: 4, f: '#6BB64A' }); for (let k = 0; k < 2; k++) if (r() < 0.35) out.push({ x, y: 5 + Math.floor(r() * 9), f: r() < 0.5 ? '#7A4C25' : '#B57A44' }); } return out; })();
const STARS = (() => { const out = []; let s = 5; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; for (let i = 0; i < 40; i++) out.push({ x: Math.floor(r() * 154), y: Math.floor(r() * 50) }); return out; })();

export { PAL, STAGES, guyMap, sprite, drawGuy, icon, IPX, GROUND, STARS };
