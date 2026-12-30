// The four illustrated divisions. Everything is drawn in a virtual space 180 units high and W units wide.
// Scenes read the state; they never change it. `V` holds smoothed values so the pictures glide between ticks.
import { clamp } from '../sim/util.js';
import { CHARTERS } from '../data/balance.js';

export const VH = 180;
const TAU = Math.PI * 2;
const C = {
  ink: '#292d25', cream: '#eee9d9', paper: '#fffcef', brick: '#a43e32', mustard: '#e4ae48', olive: '#819755',
  moss: '#4c594d', tan: '#ac966b', bun: '#c98f4e', patty: '#6d4630',
};
const SKY = [
  { sky: '#cfdcc0', far: '#a9bd8c', near: '#8da568', leaf: ['#7f9a54', '#96ad62', '#6d8a4c'], grass: '#93ab66', sun: '#f8e3a0' },
  { sky: '#dfe0b8', far: '#a5b57c', near: '#869a56', leaf: ['#6b8445', '#7b9350', '#5c763f'], grass: '#8a9f58', sun: '#f6d37b' },
  { sky: '#ead9b6', far: '#bda77a', near: '#a6965c', leaf: ['#c07c3c', '#d29a48', '#a85f36'], grass: '#a59c5c', sun: '#f1c06a' },
  { sky: '#d3d9d6', far: '#b9c1b6', near: '#a9b2a0', leaf: ['#7d8472', '#8c9380', '#6e7565'], grass: '#c3c9b8', sun: '#f3ecd2' },
];
const SKIN = ['#c98f63', '#e6b78c', '#8a5a3c', '#d9a878', '#a8724b', '#f0c9a0'];
const COATS = ['#7e994f', '#ccae50', '#6d7f8a', '#a43e32', '#8c6b4f', '#56684c', '#b9785a'];

const mix = (a, b, t) => {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  let s = '#';
  for (let i = 0; i < 3; i++) s += Math.round(p(a, i) + (p(b, i) - p(a, i)) * clamp(t, 0, 1)).toString(16).padStart(2, '0');
  return s;
};
const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const V = { ready: false };
function smooth(S, r, dt) {
  const goal = {
    feed: S.feed, soil: S.soil, cattle: S.cattle, patties: S.patties, disease: S.disease, morale: S.morale, board: S.board, trust: S.trust,
    out: r.out, sell: r.sell, demand: r.demand, hect: S.ext.hectares,
  };
  if (!V.ready) Object.assign(V, goal, { belt: 0, press: 0, serve: 0, water: 0, ready: true });
  const k = 1 - Math.exp(-dt * 3);
  for (const n in goal) V[n] += (goal[n] - V[n]) * k;
}
export function resetScenes() { V.ready = false; }

let c; // current context
let W = 400;
const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (x, y, a, b, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); };
const line = (x1, y1, x2, y2, col, w = 1) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
const rr = (x, y, w, h, r, col) => {
  c.fillStyle = col; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill();
};
const text = (s, x, y, size, col, align = 'left', font = 'Franklin') => { c.fillStyle = col; c.font = font === 'CaslonB' ? `700 ${size}px Caslon, serif` : `${font === 'Caslon' ? 'italic 400' : '600'} ${size}px ${font}, sans-serif`; c.textAlign = align; c.fillText(s, x, y); };

function hills(se, top, x0 = 0, x1 = W) {
  c.fillStyle = se.far; c.beginPath(); c.moveTo(x0, top + 40);
  for (let x = x0; x <= x1 + 10; x += 10) c.lineTo(x, top + 9 + Math.sin(x * 0.021 + 1) * 7 + Math.sin(x * 0.047) * 3);
  c.lineTo(x1 + 10, top + 40); c.fill();
  c.fillStyle = se.near; c.beginPath(); c.moveTo(x0, top + 50);
  for (let x = x0; x <= x1 + 10; x += 10) c.lineTo(x, top + 21 + Math.sin(x * 0.017 + 3) * 6);
  c.lineTo(x1 + 10, top + 50); c.fill();
}

function tree(x, y, s, col, winter) {
  rect(x - 1.6 * s, y - 12 * s, 3.2 * s, 12 * s, '#6b5638');
  if (winter) {
    for (const [a, b] of [[-6, -22], [6, -24], [-3, -28], [8, -17], [-8, -16]]) line(x, y - 10 * s, x + a * s, y + b * s, '#6b5638', 1.3 * s);
    oval(x, y - 22 * s, 8 * s, 3 * s, 'rgba(255,252,239,.75)');
    return;
  }
  disc(x, y - 20 * s, 8.5 * s, col);
  disc(x - 6 * s, y - 15 * s, 6 * s, col);
  disc(x + 6 * s, y - 15 * s, 6.5 * s, col);
  disc(x - 2.5 * s, y - 22 * s, 3.5 * s, 'rgba(255,252,239,.18)');
}

function cow(x, y, s, dir, i, t, sick, calm) {
  c.save();
  c.translate(x, y);
  c.scale(s * dir, s);
  const hide = i % 3 === 0 ? '#a9714a' : i % 3 === 1 ? '#f2ebd5' : '#f7f1df';
  const spot = i % 3 === 0 ? '#e9d3b4' : '#5a4a3a';
  const step = calm ? 0 : Math.sin(t * 3 + i) * 1.2;
  c.fillStyle = 'rgba(41,45,37,.16)'; c.beginPath(); c.ellipse(0, 0.5, 13, 2.5, 0, 0, TAU); c.fill();
  c.fillStyle = '#4a3d2c';
  c.fillRect(-8 + step, -7, 2.6, 7); c.fillRect(-4 - step, -7, 2.6, 7); c.fillRect(4 + step, -7, 2.6, 7); c.fillRect(7 - step, -7, 2.6, 7);
  c.fillStyle = hide;
  c.beginPath(); c.moveTo(-10, -16); c.lineTo(9, -16); c.quadraticCurveTo(12, -11, 10, -6); c.lineTo(-9, -6); c.quadraticCurveTo(-12, -11, -10, -16); c.fill();
  c.fillStyle = spot; c.beginPath(); c.ellipse(-3, -12, 4, 3, 0.3, 0, TAU); c.ellipse(6, -9.5, 2.6, 2, 0, 0, TAU); c.fill();
  line(-10, -15, -12.5, -8 + Math.sin(t * 4 + i * 2), '#4a3d2c', 1);
  const graze = calm ? 0 : Math.max(0, Math.sin(t * 0.5 + i * 1.7)) * 8;
  c.fillStyle = hide; c.fillRect(8, -19 + graze, 8, 7);
  c.fillStyle = '#dfae94'; c.fillRect(13.5, -15.5 + graze, 3.5, 4);
  c.fillStyle = spot; c.fillRect(7.5, -21 + graze, 2, 3); c.fillRect(12.5, -21 + graze, 2, 3);
  c.fillStyle = sick ? C.brick : C.ink; c.fillRect(11.5, -17.3 + graze, 1.4, 1.6);
  c.restore();
}

// ---- 01 The Land -----------------------------------------------------------------------------

const ORDER = Array.from({ length: 110 }, (_, i) => ({ i, x: (i * 0.6180339 + 0.21) % 1, y: (i * 0.7548777 + 0.37) % 1 }));
function land(S, r, t, still) {
  const qi = S.q % 4;
  const se = SKY[qi];
  const winter = qi === 3;
  rect(0, 0, W, 70, se.sky);
  const day = S.qt / 120;
  disc(W * (0.12 + day * 0.78), 34 - Math.sin(day * Math.PI) * 14, 12, se.sun);
  for (let i = 0; i < 3; i++) {
    const x = ((hash(i, 2) * W + t * (2 + i)) % (W + 80)) - 40;
    oval(x, 16 + i * 9, 20, 5, 'rgba(255,252,239,.55)'); oval(x + 12, 13 + i * 9, 13, 5, 'rgba(255,252,239,.55)');
  }
  hills(se, 38);
  rect(0, 66, W, VH - 66, se.grass);

  // Protected woodland: trees fall from the near edge as hectares are cleared.
  const N = Math.round(W / 24);
  const standing = N * (1 - clamp(V.hect / 24, 0, 1));
  for (let i = 0; i < N; i++) {
    const x = 10 + i * ((W - 16) / N) + hash(i) * 9;
    const y = 73 + hash(i, 4) * 5;
    const s = 0.9 + hash(i, 5) * 0.45;
    if (i < standing - 1) tree(x + (still ? 0 : Math.sin(t * 0.8 + i) * 0.4), y, s, se.leaf[i % 3], winter);
    else if (i < standing) { c.save(); c.translate(x, y); c.rotate((1 - (standing - i)) * 1.4); tree(0, 0, s, se.leaf[i % 3], winter); c.restore(); }
    else { rect(x - 2.5, y - 4, 6, 5, '#7a6040'); oval(x + 0.5, y - 4, 3, 1.4, '#d8bd8a'); }
  }
  if (S.pol.clearing) {
    const x = clamp(10 + standing * ((W - 16) / N) + (still ? 0 : Math.sin(t * 1.5) * 5), 14, W - 40);
    rr(x, 64, 22, 9, 2, C.mustard); rr(x + 10, 55, 11, 10, 2, '#c98f2e'); rect(x + 12, 57, 6, 5, '#d9e2d6');
    rr(x - 1, 72, 24, 6, 3, C.ink); poly([[x - 7, 78], [x - 7, 64], [x - 3, 67], [x - 3, 78]], '#6e7567');
    rect(x + 6, 58, 2, 6, C.ink);
    for (let i = 0; i < 4; i++) disc(x + 7 + Math.sin(t + i) * 2 - i * 3, 55 - ((t * 9 + i * 7) % 28), 2 + ((t * 9 + i * 7) % 28) * 0.17, 'rgba(90,84,70,.28)');
  }

  // Field
  const fw = W * 0.5;
  const soil = clamp((V.soil - 10) / 90, 0, 1);
  poly([[0, 86], [fw - 8, 86], [fw + 16, VH], [0, VH]], mix('#c2a878', '#6f5839', soil));
  const grow = clamp(V.feed / 190, 0.06, 1);
  const ripe = mix(winter ? '#a7ab86' : '#a8bf5c', qi === 2 ? '#dcae4a' : '#d0c05a', clamp(V.feed / 420, 0, 1));
  for (let row = 0; row < 7; row++) {
    const k = row / 6;
    const y = 93 + k * k * 58 + k * 25;
    const s = 0.55 + k * 0.85;
    const right = fw - 10 + ((y - 86) / 94) * 22;
    line(0, y + 1, right, y + 1, mix('#a98f60', '#574428', soil), 1.4 + k * 1.6);
    const gap = 9.5 * s;
    const h = (4 + grow * 15) * s;
    const lean = still ? 0 : Math.sin(t * 1.4 + row) * 1.2 * s * grow;
    c.strokeStyle = ripe; c.lineWidth = 1.5 * s; c.beginPath();
    for (let x = gap * 0.6 + (row % 2) * gap * 0.4; x < right - 3; x += gap) {
      c.moveTo(x, y); c.lineTo(x + lean, y - h);
      if (grow > 0.2) { c.moveTo(x, y - h * 0.4); c.lineTo(x - 3 * s, y - h * 0.75); c.moveTo(x, y - h * 0.4); c.lineTo(x + 3 * s, y - h * 0.75); }
    }
    c.stroke();
    if (grow > 0.45) {
      c.fillStyle = qi === 2 ? '#e8bd57' : mix('#c8d47e', '#e4c662', grow);
      for (let x = gap * 0.6 + (row % 2) * gap * 0.4; x < right - 3; x += gap) c.fillRect(x + lean - 1.2 * s, y - h - 2.4 * s, 2.4 * s, 4 * s);
    }
  }
  if (soil < 0.4) {
    c.strokeStyle = 'rgba(84,62,36,.5)'; c.lineWidth = 1; c.beginPath();
    for (let i = 0; i < 9; i++) { const x = hash(i, 9) * fw * 0.9; const y = 100 + hash(i, 8) * 70; c.moveTo(x, y); c.lineTo(x + 9, y + 3); c.lineTo(x + 14, y - 1); c.moveTo(x + 9, y + 3); c.lineTo(x + 11, y + 8); }
    c.stroke();
  }
  // Irrigation
  for (let i = 0; i < S.up.irrigation; i++) {
    const x = fw * (0.14 + i * 0.19);
    const y = 104 + (i % 2) * 34;
    rect(x - 1, y - 16, 2, 18, '#7c8676'); disc(x, y - 16, 2.2, C.moss);
    const a = still ? 0.6 : (t * 1.8 + i) % 3;
    c.fillStyle = 'rgba(118,150,158,.75)';
    for (let d = 0; d < 7; d++) { const u = d / 7; const w = (6 + u * 18) * Math.cos(a); c.fillRect(x + w, y - 16 - Math.sin(u * Math.PI) * 9 + u * 10, 1.8, 1.8); }
  }
  if (S.pol.aquifer) {
    const x = 17; const y = 122; const nod = still ? 0 : Math.sin(t * 3) * 0.25;
    poly([[x - 9, y], [x, y - 24], [x + 9, y]], C.moss); poly([[x - 4, y], [x, y - 16], [x + 4, y]], se.grass);
    c.save(); c.translate(x, y - 25); c.rotate(nod); rect(-15, -2, 30, 4, C.brick); rr(-18, -4, 7, 9, 2, C.brick); c.restore();
    line(x + 14, y - 22 + nod * 30, x + 14, y + 2, C.ink, 1.3); oval(x + 26, y + 2, 14, 3.5, '#7f9ca3');
  }

  // Pasture
  const px = fw + 14;
  const pw = W - px;
  const bw = 34 + S.up.pasture * 6;
  const bx = W - bw - 8;
  rect(bx, 66, bw, 24, '#9c4a3a'); poly([[bx - 5, 67], [bx + bw / 2, 50 - S.up.pasture], [bx + bw + 5, 67]], '#6d3a2f');
  rect(bx + bw / 2 - 7, 72, 14, 18, '#4f2c24'); line(bx + bw / 2 - 7, 72, bx + bw / 2 + 7, 90, '#d9b89a', 1); line(bx + bw / 2 + 7, 72, bx + bw / 2 - 7, 90, '#d9b89a', 1);
  for (let i = 0; i < Math.floor(S.up.pasture / 2); i++) { rr(bx - 16 - i * 13, 58, 11, 32, 4, '#c9c6b0'); line(bx - 16 - i * 13, 70, bx - 5 - i * 13, 70, '#a3a18c', 1); }
  for (let x = px - 6; x < W; x += 17) { rect(x, 86, 2.5, 13, '#75664a'); }
  line(px - 6, 90, W, 90, '#e3d6ae', 2); line(px - 6, 95, W, 95, '#e3d6ae', 2);
  const n = Math.min(110, Math.round(V.cattle));
  const herd = ORDER.slice(0, n).sort((a, b) => a.y - b.y);
  const sick = V.disease > 45;
  for (const h of herd) {
    const drift = still ? 0 : Math.sin(t * 0.17 + h.i * 2.1) * 9;
    const y = 106 + h.y * 68;
    const left = px + 12 + (y - 86) * 0.13;
    const x = left + h.x * (pw - 34) + drift;
    const dir = Math.cos(t * 0.17 + h.i * 2.1) > 0 ? 1 : -1;
    cow(clamp(x, left, W - 14), y, 0.62 + h.y * 0.42, still ? (h.i % 2 ? 1 : -1) : dir, h.i, t, sick && h.i % 3 === 0, still);
  }
  if (n === 0) text('(no cattle)', px + pw / 2, 142, 11, '#4d5640', 'center', 'Caslon');
  if (S.pol.clearing) { rect(0, 0, W, VH, 'rgba(178,150,104,.17)'); }
  if (winter && !still) { c.fillStyle = 'rgba(255,252,239,.85)'; for (let i = 0; i < 34; i++) c.fillRect((hash(i) * W + Math.sin(t + i) * 8 + W) % W, (hash(i, 1) * VH + t * (12 + (i % 5) * 4)) % VH, 1.8, 1.8); }
}

// ---- 02 The Factory --------------------------------------------------------------------------

function patty(x, y, s, bad) { oval(x, y, 7 * s, 2.7 * s, bad ? '#6b6a3a' : C.patty); oval(x - 1 * s, y - 0.9 * s, 5 * s, 1.3 * s, bad ? '#87854c' : '#8b5b3d'); }

function worker(x, y, s, i, t, morale, hat = true) {
  const sad = clamp((60 - morale) / 60, 0, 1);
  const bob = Math.sin(t * 2.4 + i * 1.9) * (1 - sad) * 1.4;
  c.save(); c.translate(x, y + sad * 4 + bob); c.scale(s, s);
  rr(-8, -20, 16, 24, 4, i % 2 ? '#5d6d74' : '#6d7a52'); rect(-4, -20, 8, 14, '#e9e1c6');
  c.translate(0, -26 + sad * 2); c.rotate(sad * 0.18);
  disc(0, 0, 6.6, SKIN[i % SKIN.length]);
  if (hat) { c.fillStyle = C.mustard; c.beginPath(); c.arc(0, -1.5, 7, Math.PI, 0); c.fill(); c.fillRect(-8.5, -2.2, 17, 2); }
  rect(-3, 0.5, 1.4, 1.6, C.ink); rect(1.6, 0.5, 1.4, 1.6, C.ink);
  c.strokeStyle = C.ink; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-2, 3.8 + sad); c.quadraticCurveTo(0, 5 - sad * 3, 2, 3.8 + sad); c.stroke();
  c.restore();
}

function factory(S, r, t, dt, still) {
  const se = SKY[S.q % 4];
  const bad = S.pol.cheapFeed;
  const ill = clamp((V.disease - 20) / 50, 0, 1);
  rect(0, 0, W, 60, se.sky);
  hills(se, 24);
  if (!still) {
    V.belt += V.out * dt * 26;
    V.press += V.out * dt * 3.2;
  }

  // Chimneys and smoke: cream when honest, green with questionable feed, dark with disease.
  const stacks = 1 + Math.ceil(S.up.line / 2);
  const smoke = bad ? mix('#9aa15c', '#4d5132', ill) : mix('#e9e4d2', '#77705f', ill);
  for (let i = 0; i < stacks; i++) {
    const x = W * 0.36 + i * 34;
    rect(x, 22, 11, 40, '#9a5a45'); rect(x - 1.5, 20, 14, 4, '#7d4636'); rect(x, 32, 11, 3, '#e6d9bd');
    const puff = clamp(V.out / 1.2, 0, 1);
    if (puff > 0.03) for (let k = 0; k < 6; k++) {
      const a = ((t * 0.28 + k / 6 + i * 0.13) % 1);
      c.globalAlpha = (1 - a) * 0.8 * puff;
      disc(x + 6 + a * 34 + Math.sin(k * 3 + t * 0.6) * 3, 17 - a * 20, 4 + a * 9, smoke);
    }
    c.globalAlpha = 1;
  }
  // Building: saw-tooth roof and a cut-away wall
  const bx = W * 0.27;
  c.fillStyle = C.moss; c.beginPath(); c.moveTo(bx, 62);
  for (let x = bx; x < W; x += 38) { c.lineTo(x, 46); c.lineTo(x + 38, 60); }
  c.lineTo(W, 66); c.lineTo(bx, 66); c.fill();
  rect(bx, 60, W - bx, 96, '#c3c6ab'); rect(bx, 60, W - bx, 5, '#5f6d5c'); rect(bx, 128, W - bx, 28, '#aeb296');
  rect(0, 156, W, 24, '#8c8a70'); rect(0, 156, W, 2, '#6f6e58');
  for (let x = bx + 12; x < W - 24; x += 46) { rect(x, 72, 30, 17, '#dfe5cf'); line(x + 15, 72, x + 15, 89, '#8d967f', 1.5); line(x, 80, x + 30, 80, '#8d967f', 1.5); }

  // Feedlot
  rect(0, 60, bx, 96, se.grass); rect(0, 130, bx, 28, '#927e58');
  const heads = Math.min(4, Math.ceil(V.cattle / 4));
  for (let i = 0; i < heads; i++) {
    const x = 9 + i * ((bx - 34) / 3.6);
    cow(x + 10, 147 + (i % 2) * 5, 0.95, 1, i + 1, t, ill > 0.5, still);
    if (ill > 0.45 && i % 2 === 0) for (let k = 0; k < 3; k++) disc(x + 16 + Math.sin(t * 5 + k * 2) * 7, 122 + Math.cos(t * 4 + k) * 4, 1, '#4d5132');
  }
  for (let x = 2; x < bx; x += 18) rect(x, 138, 3, 20, '#6c5d42');
  rect(0, 142, bx, 3, '#d8c99f'); rect(0, 149, bx, 3, '#d8c99f');
  // Silo
  const sx = bx - 25;
  if (bad) {
    for (let i = 0; i < 3; i++) { const x = sx - 14 + i * 12; const y = 128 - (i === 1 ? 17 : 0); rr(x, y, 11, 16, 2, '#6b6a3a'); rect(x, y + 4, 11, 1.5, '#4d5132'); rect(x, y + 11, 11, 1.5, '#4d5132'); }
    rr(sx - 12, 92, 32, 13, 1, C.paper); text('FEED?', sx + 4, 102, 9.5, C.brick, 'center');
  } else {
    rr(sx - 2, 82, 21, 60, 7, '#cfd0bb'); rect(sx - 2, 94, 21, 1.5, '#a3a591'); rect(sx - 2, 108, 21, 1.5, '#a3a591'); rect(sx - 2, 122, 21, 1.5, '#a3a591');
    rr(sx + 1, 98, 15, 8, 1, C.paper); text('FEED', sx + 8.5, 104.5, 5.6, C.ink, 'center');
  }
  if (S.disease > 45) {
    for (let x = 0; x < bx; x += 12) { rect(x, 118, 12, 6, C.mustard); poly([[x, 124], [x + 6, 118], [x + 10, 118], [x + 4, 124]], C.ink); }
  }

  // Line
  const x0 = bx + 6;
  const x1 = W - 62;
  const presses = 1 + S.up.line;
  const gap = (x1 - x0) / presses;
  for (let i = 0; i < Math.min(5, 2 + Math.floor(W / 260) + Math.floor(S.up.line / 3)); i++) worker(x0 + 14 + i * ((x1 - x0) / 4.4), 124, 0.92, i + 1, t, V.morale);
  rr(x0, 124, x1 - x0, 9, 4, '#6a705f'); rect(x0 + 3, 124, x1 - x0 - 6, 3, '#8e9480');
  for (let x = x0 + 8; x < x1; x += 22) { rect(x, 133, 4, 24, '#5c6353'); disc(x + 2, 129, 3.2, C.ink); disc(x + 2, 129, 1.2, '#9ca28e'); }
  const spacing = 19;
  const off = V.belt % spacing;
  if (V.out > 0.02) for (let x = x0 + off; x < x1 - 5; x += spacing) if (x > x0 + 6) patty(x, 122.5, 0.85, bad);
  for (let i = 0; i < presses; i++) {
    const x = x0 + gap * (i + 0.5);
    const p = still ? 0.35 : Math.max(0, Math.sin(V.press * 2 + i * 1.3));
    rect(x - 2.5, 65, 5, 28 + p * 14, '#7d8472'); rr(x - 9, 91 + p * 14, 18, 11, 2, S.pol.guards ? C.brick : '#59665a');
    if (!S.pol.guards) {
      c.strokeStyle = C.mustard; c.lineWidth = 1.8; c.strokeRect(x - 13, 88, 26, 33);
      line(x - 13, 99, x + 13, 99, C.mustard, 1); line(x - 13, 110, x + 13, 110, C.mustard, 1);
    } else if (p > 0.85 && V.out > 0.1) {
      for (let k = 0; k < 5; k++) line(x, 116, x + Math.cos(k * 1.3 + t * 9) * 12, 116 - Math.abs(Math.sin(k * 2.1 + t * 7)) * 12, '#f0c04e', 1.2);
    }
  }
  if (S.pol.guards) { const on = still || Math.sin(t * 6) > 0; disc(x1 + 2, 74, 4.5, on ? '#d3503f' : '#6d2d25'); rect(x1 - 3, 78, 10, 3, C.ink); }

  // Stock: one crate for every ten patties
  const crates = Math.min(24, Math.ceil(V.patties / 10));
  const cx = W - 56;
  if (S.up.cold) {
    rr(cx - 2, 88, 56, 69, 2, '#8fa3a6'); rr(cx + 1, 91, 50, 66, 1, '#c5d3d2');
    line(cx + 44, 94, cx + 44, 102, '#eef3ee', 1.4); line(cx + 40, 96, cx + 48, 100, '#eef3ee', 1.4); line(cx + 48, 96, cx + 40, 100, '#eef3ee', 1.4);
  }
  for (let i = 0; i < crates; i++) {
    const col = i % 4; const row = Math.floor(i / 4);
    const x = cx + 2 + col * 12.5; const y = 146 - row * 11;
    rect(x, y, 11.5, 10, '#b98c55'); rect(x, y + 3, 11.5, 1, '#8c6539'); rect(x, y + 6.5, 11.5, 1, '#8c6539');
  }
  if (S.up.lab) { rr(bx + 9, 70, 24, 21, 1, '#eef3e4'); poly([[bx + 21, 74], [bx + 26, 87], [bx + 16, 87]], '#7ea38f'); rect(bx + 19.5, 72, 3, 5, '#7ea38f'); }
  if (ill > 0.2) rect(0, 60, W, 120, `rgba(110,118,48,${(ill * 0.2).toFixed(3)})`);
}

// ---- 03 The Counter --------------------------------------------------------------------------

function burgerAt(x, y, s) {
  c.fillStyle = C.bun; c.beginPath(); c.arc(x, y, 7 * s, Math.PI, 0); c.fill();
  rect(x - 7.5 * s, y, 15 * s, 1.8 * s, C.olive); rect(x - 7 * s, y + 1.6 * s, 14 * s, 2.6 * s, C.patty); rect(x - 7.5 * s, y + 4 * s, 15 * s, 1.2 * s, C.mustard);
  rr(x - 7 * s, y + 5 * s, 14 * s, 3 * s, 1.2 * s, C.bun);
}

function customer(x, y, i, t, mood, still) {
  const bob = still ? 0 : Math.abs(Math.sin(t * 2 + i * 1.7)) * 1.2;
  const tall = 0.9 + hash(i, 3) * 0.25;
  c.save(); c.translate(x, y - bob); c.scale(tall, tall);
  rect(-5, -14, 4, 14, '#4b4a40'); rect(1, -14, 4, 14, '#4b4a40');
  rr(-8, -38, 16, 26, 5, COATS[(i * 3) % COATS.length]);
  disc(0, -45, 7.2, SKIN[(i * 5) % SKIN.length]);
  c.fillStyle = ['#3d3226', '#7b5732', '#292d25', '#b48a4d', '#8a867a'][i % 5];
  c.beginPath(); c.arc(0, -46.5, 7.5, Math.PI, 0); c.fill();
  if (i % 3 === 1) { rect(-8, -47, 3, 9, ['#3d3226', '#7b5732', '#292d25', '#b48a4d', '#8a867a'][i % 5]); }
  if (i % 4 === 2) rr(-11, -30, 5, 11, 1, '#d8c59a');
  rect(2, -45.5, 1.4, 1.7, C.ink); rect(5, -45.5, 1.4, 1.7, C.ink);
  c.strokeStyle = C.ink; c.lineWidth = 0.9; c.beginPath(); c.moveTo(2, -41.3 + (mood < 0 ? 0.8 : 0)); c.quadraticCurveTo(4, -41.3 + mood * 1.6, 6, -41.3 + (mood < 0 ? 0.8 : 0)); c.stroke();
  c.restore();
}

function counter(S, r, t, dt, still) {
  const se = SKY[S.q % 4];
  rect(0, 0, W, 150, '#ecd6ad'); rect(0, 96, W, 54, '#dcbd8b'); rect(0, 94, W, 3, '#b98f58');
  rect(0, 148, W, 32, '#9d7b52');
  for (let i = 0; i < W / 26 + 1; i++) { poly([[i * 26, 148], [i * 26 + 13, 148], [i * 26 + 4, 180], [i * 26 - 10, 180]], '#8f6e47'); }
  // Street window
  const ww = W * 0.36;
  rect(10, 26, ww, 62, '#6b543a'); rect(13, 29, ww - 6, 56, se.sky);
  c.save(); c.beginPath(); c.rect(13, 29, ww - 6, 56); c.clip();
  hills(se, 44, 0, ww + 10);
  for (let i = 0; i < 5; i++) { const x = 16 + i * ww / 5; const h = 16 + hash(i, 6) * 16; rect(x, 85 - h, ww / 6, h, mix('#8d8a78', se.far, 0.4)); for (let k = 0; k < 4; k++) rect(x + 3 + (k % 2) * 7, 88 - h + Math.floor(k / 2) * 7, 3.5, 3.5, '#e8dcae'); }
  c.restore();
  rect(10 + ww / 2 - 1, 26, 2.5, 62, '#6b543a');
  // Awning
  for (let i = 0; i < W / 22; i++) { const col = i % 2 ? '#f8edcd' : C.brick; rect(i * 22, 0, 22, 13, col); disc(i * 22 + 11, 13, 11, col); }
  rect(0, 0, W, 3, '#7d2c24');

  // Menu board
  const mx = W * 0.44; const mw = W * 0.53;
  rr(mx, 30, mw, 40, 2, '#3f4d3c'); c.strokeStyle = '#b98f58'; c.lineWidth = 2.5; c.strokeRect(mx, 30, mw, 40);
  text('Lunch', mx + 9, 46, 13, '#f3e8c6', 'left', 'Caslon');
  text(`$${r.price.toFixed(2)}`, mx + mw - 9, 47, 15, S.pol.surge ? '#ffb29f' : '#f1c865', 'right', 'CaslonB');
  text(S.pol.surge ? 'subject to your expression' : S.pol.cutCorners ? 'now more concise' : 'with everything on it', mx + 9, 59, 8.5, '#cfd6b4');
  for (let i = 0; i < 1 + S.up.menu; i++) rect(mx + 9 + i * 15, 63.5, 11, 2, '#9fae7e');
  if (S.buffs.some((b) => b.key === 'demandAdd' && b.left > 0)) {
    for (let i = 0; i < W / 16; i++) { const y = 21 + Math.sin(i * 0.8) * 2.5; poly([[i * 16, y], [i * 16 + 11, y], [i * 16 + 5.5, y + 9]], [C.mustard, C.olive, C.brick][i % 3]); }
  }

  // Staff
  const cx = W * 0.56;
  const staff = 2 + Math.ceil(S.up.kitchen / 2);
  const sag = clamp((62 - V.morale) / 62, 0, 1);
  for (let i = 0; i < staff; i++) {
    const x = cx + 24 + i * ((W - cx - 40) / Math.max(1, staff - 1));
    const busy = still ? 0 : Math.sin(t * (2 + V.sell * 2) + i * 2) * (1 - sag * 0.8);
    c.save(); c.translate(x, 117 + sag * 7);
    rr(-9, -22, 18, 34, 5, '#5f7350'); rr(-6, -17, 12, 28, 2, '#f2e8cd');
    line(-8, -14, -13, -2 + busy * 4, SKIN[(i + 2) % 6], 3.5); line(8, -14, 13, -2 - busy * 4, SKIN[(i + 2) % 6], 3.5);
    c.translate(sag * 2, -29 + sag * 3); c.rotate(sag * 0.32 * (i % 2 ? -1 : 1));
    disc(0, 0, 7.6, SKIN[(i + 2) % 6]); rr(-7.5, -11, 15, 7, 2, '#f8f1d6'); rect(-8, -5.5, 16, 2, C.brick);
    if (sag > 0.75) { line(-4.5, 0, -1.5, 0, C.ink, 1.2); line(1.5, 0, 4.5, 0, C.ink, 1.2); } else { rect(-3.6, -1, 1.6, 1.9, C.ink); rect(2, -1, 1.6, 1.9, C.ink); }
    c.strokeStyle = C.ink; c.lineWidth = 1; c.beginPath(); c.moveTo(-2.5, 3.7 + sag); c.quadraticCurveTo(0, 5.6 - sag * 4, 2.5, 3.7 + sag); c.stroke();
    c.restore();
  }
  // Counter top, till, pass
  rect(cx, 124, W - cx, 34, C.brick); rect(cx, 124, W - cx, 5, '#f0e4c4');
  for (let x = cx + 8; x < W; x += 20) rect(x, 134, 12, 18, '#8c3228');
  rr(cx + 6, 110, 17, 14, 2, '#4b5148'); rect(cx + 9, 113, 11, 5, '#a9c08a');
  const plates = Math.min(5, Math.ceil(V.patties / 6));
  for (let i = 0; i < plates; i++) { const x = cx + 36 + i * 21; if (x < W - 10) { oval(x, 124, 9, 2, '#fffcef'); burgerAt(x, 115 + (S.pol.cutCorners ? 3 : 0), S.pol.cutCorners ? 0.55 : 0.85); } }

  // Queue: demand sets its length, unmet demand makes it worse.
  const short = clamp(1 - V.sell / Math.max(0.05, V.demand), 0, 1);
  const room = Math.floor((cx - 4) / 19);
  const q = clamp(Math.round(V.demand * 2.4 + short * 9), V.demand < 0.15 ? 0 : 1, room + 4);
  if (!still) V.serve += V.sell * dt * 0.8;
  const slide = still ? 0 : (V.serve % 1) * 19;
  const shown = Math.floor(V.serve);
  for (let i = q; i >= 0; i--) {
    const x = cx - 13 - i * 19 + slide;
    if (x < -14) continue;
    c.globalAlpha = i === 0 ? clamp(1 - slide / 14, 0, 1) : 1;
    customer(x, 172 + (i % 2) * 3, shown + i, t, short > 0.45 ? -1 : V.trust > 60 ? 1 : 0, still);
    c.globalAlpha = 1;
  }
  if (!still && V.sell > 0.05) { const a = V.serve % 1; c.globalAlpha = 1 - a; burgerAt(cx - 4, 112 - a * 34, 0.8); c.globalAlpha = 1; }
  if (sag > 0.6) rect(0, 13, W, 167, `rgba(60,62,48,${((sag - 0.6) * 0.35).toFixed(3)})`);
}

// ---- 04 The Boardroom ------------------------------------------------------------------------

function director(x, y, i, t, still) {
  const p = V.board / 100;
  const cross = clamp((p - 0.25) / 0.6, 0, 1);
  const bull = i % 2 === 1;
  const jolt = still ? 0 : Math.sin(t * (1.5 + cross * 9) + i * 2) * (0.6 + cross * 1.2);
  const rise = cross > 0.85 && i === 2 ? -12 : 0;
  const fur = mix(bull ? '#8a6a4c' : ['#ac966b', '#95805a', '#b9a57c'][i % 3], '#b5503f', cross * 0.55);
  c.save(); c.translate(x, y + rise + jolt);
  rr(-17, 14, 34, 44, 8, ['#3f4d42', '#4a4438', '#38434a'][i % 3]);
  poly([[-7, 14], [7, 14], [0, 32]], '#f4edd6'); poly([[-2.5, 16], [2.5, 16], [3.3, 30], [0, 34], [-3.3, 30]], [C.brick, C.mustard, C.olive][i % 3]);
  if (bull) { // horns
    c.strokeStyle = '#f0e6c8'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-11, -8); c.quadraticCurveTo(-22, -10, -20, -20); c.moveTo(11, -8); c.quadraticCurveTo(22, -10, 20, -20); c.stroke(); c.lineCap = 'butt';
  } else { disc(-11, -11, 5.5, fur); disc(11, -11, 5.5, fur); disc(-11, -11, 2.6, '#d8c49a'); disc(11, -11, 2.6, '#d8c49a'); }
  disc(0, 0, 15, fur); oval(0, 6, 8, 6, bull ? '#d9bda0' : '#d8c49a');
  oval(0, 3, 2.8, 1.8, C.ink);
  disc(-5.5, -3, 1.7, C.ink); disc(5.5, -3, 1.7, C.ink);
  line(-9, -7 - (1 - cross) * 1.5 - cross, -3, -8 + cross * 3.5, C.ink, 1.7); line(9, -7 - (1 - cross) * 1.5 - cross, 3, -8 + cross * 3.5, C.ink, 1.7);
  if (i === 0) { c.strokeStyle = C.ink; c.lineWidth = 1; c.beginPath(); c.arc(5.5, -3, 4, 0, TAU); c.stroke(); line(9.5, -3, 13, 10, C.ink, 0.7); }
  c.strokeStyle = C.ink; c.lineWidth = 1.3;
  if (cross > 0.85 && i % 2 === 0) oval(0, 9.5, 3.6, 2.8, '#4f1f1a');
  else { c.beginPath(); c.moveTo(-4, 9 + cross * 2); c.quadraticCurveTo(0, 12 - cross * 6, 4, 9 + cross * 2); c.stroke(); }
  if (rise) line(14, 22, 31, 6, ['#3f4d42', '#4a4438', '#38434a'][i % 3], 6);
  c.restore();
}

function boardroom(S, r, t, dt, still) {
  const se = SKY[S.q % 4];
  rect(0, 0, W, VH, '#b9bfa6'); rect(0, 100, W, 80, '#98a088'); rect(0, 98, W, 3, '#7d866e');
  // Window over the city
  const ww = W * 0.24;
  rect(8, 12, ww, 72, '#6d5a3d'); rect(11, 15, ww - 6, 66, se.sky);
  for (let i = 0; i < 6; i++) { const w = (ww - 6) / 6; const h = 18 + hash(i, 11) * 34; rect(11 + i * w, 81 - h, w - 1, h, mix('#76806c', se.far, hash(i, 12) * 0.6)); for (let k = 0; k < 6; k++) if (hash(i * 7 + k, 13) > 0.4) rect(13 + i * w + (k % 2) * 5, 85 - h + Math.floor(k / 2) * 8, 2.5, 3.5, '#efe2ad'); }
  rect(8 + ww / 2 - 1, 12, 2, 72, '#6d5a3d');

  // The chart: actual trading profit against the target
  const gx = W * 0.3; const gw = W - gx - 10; const gy = 9; const gh = 84;
  rr(gx, gy, gw, gh, 2, '#6d5a3d'); rect(gx + 3, gy + 3, gw - 6, gh - 6, '#fbf6e2');
  const ix = gx + 30; const iw = gw - 42; const iy = gy + 20; const ih = gh - 32;
  const H = S.hist.length ? S.hist : [[S.profit, r.target, S.profit]];
  let lo = 0; let hi = 4;
  for (const h of H) { hi = Math.max(hi, h[0], h[1], h[2]); lo = Math.min(lo, h[0]); }
  hi *= 1.08;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) { lo = 0; hi = 4.32; }
  if (hi - lo <= 0) hi = lo + 4;
  const py = (v) => iy + ih - ((v - lo) / (hi - lo)) * ih;
  const px = (i) => ix + (H.length < 2 ? iw : (i / (H.length - 1)) * iw);
  const raw = (hi - lo) / 10;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const stepV = [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= raw) || 10 * mag;
  const first = Math.ceil(lo / stepV) * stepV;
  for (let i = 0; i < 16 && first + i * stepV <= hi; i++) {
    const v = Number((first + i * stepV).toPrecision(12));
    line(ix, py(v), ix + iw, py(v), v === 0 ? '#8c8a70' : '#e2dabb', v === 0 ? 1 : 0.8); text(`${v < 0 ? '\u2212' : ''}$${Math.abs(v)}`, ix - 4, py(v) + 3, 8.5, '#5f604e', 'right');
  }
  const plot = (k, col, w, dash) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.lineJoin = 'round'; c.beginPath(); H.forEach((h, i) => (i ? c.lineTo(px(i), py(h[k])) : c.moveTo(px(i), py(h[k])))); c.stroke(); c.setLineDash([]); };
  c.fillStyle = 'rgba(129,151,85,.22)'; c.beginPath(); c.moveTo(px(0), py(0)); H.forEach((h, i) => c.lineTo(px(i), py(h[0]))); c.lineTo(px(H.length - 1), py(0)); c.fill();
  plot(1, '#a8741a', 1.6, [4, 3]);
  if (S.pol.books) plot(2, C.brick, 1.4, [2, 2]);
  plot(0, '#4f6a35', 2.2);
  const e = H[H.length - 1]; disc(px(H.length - 1), py(e[0]), 2.8, '#4f6a35');
  line(gx + 9, gy + 11.5, gx + 21, gy + 11.5, '#4f6a35', 2.2); text('Profit/s', gx + 24, gy + 14.5, 9, C.ink);
  line(gx + 64, gy + 11.5, gx + 76, gy + 11.5, '#a8741a', 1.6); text('Target', gx + 79, gy + 14.5, 9, C.ink);
  if (S.pol.books && gw > 175) { line(gx + 114, gy + 11.5, gx + 126, gy + 11.5, C.brick, 1.6); text('As reported', gx + 129, gy + 14.5, 9, C.brick); }

  // Filing cabinet: memos stick out of the drawer
  const fx = 8 + ww * 0.12;
  rr(fx, 104, 26, 46, 2, '#6e7a6c'); for (let i = 0; i < 3; i++) { rect(fx + 2, 107 + i * 14, 22, 12, '#7f8b7b'); rect(fx + 10, 111 + i * 14, 6, 2, C.ink); }
  for (let i = 0; i < Math.min(6, S.memos); i++) { c.save(); c.translate(fx + 5 + i * 3, 107); c.rotate(-0.3 + i * 0.13); rect(-3, -10, 8, 12, '#fffcef'); rect(-1.5, -8, 5, 1, C.brick); rect(-1.5, -5.5, 5, 1, '#a9a78f'); c.restore(); }

  // Directors and the table
  const n = W > 520 ? 7 : 5;
  const x0 = W * 0.2; const span = W - x0 - 26;
  for (let i = 0; i < n; i++) director(x0 + 4 + i * (span / (n - 1)), 121, i, t, still);
  c.fillStyle = '#5f4a2f'; c.beginPath(); c.ellipse(W * 0.54, 176, W * 0.5, 23, 0, 0, TAU); c.fill();
  c.fillStyle = '#7c6240'; c.beginPath(); c.ellipse(W * 0.54, 172, W * 0.5, 21, 0, 0, TAU); c.fill();
  for (let i = 0; i < n; i++) {
    const x = x0 + 10 + i * (span / (n - 1));
    c.save(); c.translate(x, 164); c.rotate(-0.08 + hash(i) * 0.16); rect(-9, -4, 16, 9, '#fffcef'); rect(-7, -2, 9, 1, '#a9a78f'); rect(-7, 0.5, 11, 1, '#a9a78f'); c.restore();
    if (i % 2 === 0) { rr(x + 11, 157, 7, 7, 2, '#f4edd6'); if (!still) { c.strokeStyle = 'rgba(255,252,239,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 14, 155); c.quadraticCurveTo(x + 17 + Math.sin(t * 2 + i) * 2, 150, x + 14, 146); c.stroke(); } }
  }
  // Warnings served: envelopes on the table
  const max = CHARTERS[S.charter].strikes;
  for (let i = 0; i < Math.min(S.warnings, max); i++) { const x = W * 0.44 + i * 30; rect(x, 168, 22, 12, C.brick); line(x, 168, x + 11, 175, '#e9c9b4', 1); line(x + 22, 168, x + 11, 175, '#e9c9b4', 1); }
  if (V.board > 60) rect(0, 0, W, VH, `rgba(164,62,50,${(((V.board - 60) / 40) * 0.14).toFixed(3)})`);
}



export function sizeCanvas(cv) {
  const box = cv.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1); // flat art gains nothing past 2x, and mid-range phones lose frames
  const w = Math.max(1, Math.round(box.width * dpr));
  const h = Math.max(1, Math.round(box.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}

export function drawScene(cv, index, S, r, t, dt, still) {
  if (!cv.width || !cv.height) return;
  c = cv.getContext('2d');
  const k = cv.height / VH;
  W = cv.width / k;
  smooth(S, r, dt);
  c.setTransform(k, 0, 0, k, 0, 0);
  if (index === 0) land(S, r, still ? 1.2 : t, still);
  else if (index === 1) factory(S, r, still ? 1.2 : t, dt, still);
  else if (index === 2) counter(S, r, still ? 1.2 : t, dt, still);
  else boardroom(S, r, still ? 1.2 : t, dt, still);
}

