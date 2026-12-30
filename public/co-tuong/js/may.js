// Máy chơi: tìm kiếm alpha-beta sâu dần, có bảng nhớ thế cờ. Chạy trong Web Worker.
import { TUONG, SI, VOI, MA, XE, PHAO, TOT, pseudo, inCheck, legal, from, to } from './luat.js';

const VAL = [0, 10000, 120, 120, 280, 600, 300, 40];
const PST = Array.from({ length: 8 }, (_, k) => Array.from({ length: 90 }, (_, i) => {
  const r = Math.floor(i / 9), c = i % 9, mid = 4 - Math.abs(c - 4), up = 9 - r; // nhìn từ phía Đỏ
  switch (k) {
    case TUONG: return c === 4 && r === 9 ? 12 : r === 9 ? 0 : -25;
    case SI: return c === 4 ? 8 : 0;
    case VOI: return c === 4 ? 10 : r === 9 ? 2 : -4;
    case MA: return mid * 6 + (up > 1 && up < 9 ? 10 + Math.min(up, 7) * 4 : -8) - (c === 4 && r === 8 ? 25 : 0);
    case XE: return (up ? 8 : 0) + mid * 3 + (up > 4 ? 10 : 0) + (up === 8 ? 8 : 0);
    case PHAO: return mid * 4 + (c === 4 ? 14 : 0) + (up === 9 ? 10 : 0);
    case TOT: return up < 5 ? (c === 4 ? 12 : 0) + (up === 4 ? 6 : 0) : up === 9 ? 15 : 45 + mid * 8 + (up - 5) * 9;
    default: return 0;
  }
}));
const worth = (p, i) => (p > 0 ? VAL[p] + PST[p][i] : -(VAL[-p] + PST[-p][89 - i]));

const N = 1 << 19, MATE = 30000;
const tLo = new Int32Array(N), tHi = new Int32Array(N), tVal = new Int16Array(N), tMove = new Int16Array(N);
const tDep = new Int8Array(N), tFlag = new Uint8Array(N);
let seed = 20261229;
const rnd = () => { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return seed | 0; };
const Z = Array.from({ length: 15 }, () => Array.from({ length: 90 }, () => [rnd(), rnd()])), ZT = [rnd(), rnd()];

let b, lo, hi, score, stop, end, nodes, path, killers, history;

function setup(board, turn) {
  b = board; lo = hi = score = 0;
  for (let i = 0; i < 90; i++) if (b[i]) { lo ^= Z[b[i] + 7][i][0]; hi ^= Z[b[i] + 7][i][1]; score += worth(b[i], i); }
  if (turn < 0) { lo ^= ZT[0]; hi ^= ZT[1]; }
}
const tog = (p, i) => { lo ^= Z[p + 7][i][0]; hi ^= Z[p + 7][i][1]; };
function make(m) {
  const f = from(m), t = to(m), p = b[f], cap = b[t];
  tog(p, f); tog(p, t); score += worth(p, t) - worth(p, f);
  if (cap) { tog(cap, t); score -= worth(cap, t); }
  b[t] = p; b[f] = 0; lo ^= ZT[0]; hi ^= ZT[1];
  return cap;
}
function unmake(m, cap) {
  const f = from(m), t = to(m), p = b[t];
  tog(p, f); tog(p, t); score += worth(p, f) - worth(p, t);
  if (cap) { tog(cap, t); score += worth(cap, t); }
  b[f] = p; b[t] = cap; lo ^= ZT[0]; hi ^= ZT[1];
}
function order(ms, best, ply) {
  const k = killers[ply] || 0;
  const s = ms.map(m => {
    const cap = b[to(m)];
    return m === best ? 1e9 : cap ? 1e6 + VAL[Math.abs(cap)] * 10 - VAL[Math.abs(b[from(m)])] : m === k ? 9e5 : history[m];
  });
  return ms.map((m, i) => i).sort((x, y) => s[y] - s[x]).map(i => ms[i]);
}
const late = () => { if ((++nodes & 1023) === 0 && performance.now() > end) stop = true; return stop; };

function quiet(s, alpha, beta, ply) {
  if (late()) return 0;
  const stand = score * s;
  if (stand >= beta || ply > 40) return stand;
  if (stand > alpha) alpha = stand;
  for (const m of order(pseudo(b, s, true), 0, ply)) {
    if (Math.abs(b[to(m)]) === TUONG) return MATE - ply;
    if (stand + VAL[Math.abs(b[to(m)])] + 120 < alpha) continue;
    const cap = make(m), v = inCheck(b, s) ? -MATE : -quiet(-s, -beta, -alpha, ply + 1);
    unmake(m, cap);
    if (stop) return 0;
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

function search(s, depth, alpha, beta, ply, nullOk) {
  if (late()) return 0;
  const chk = inCheck(b, s), id = hi * 4294967296 + (lo >>> 0);
  // Lặp thế: bên đang bị chiếu dai có lợi, còn lại coi như hoà
  if (path.get(id)) return chk ? 400 : 0;
  if (chk) depth++;
  if (depth <= 0) return quiet(s, alpha, beta, ply);
  const slot = (lo ^ (hi << 3)) & (N - 1), a0 = alpha;
  let best = 0;
  if (tLo[slot] === lo && tHi[slot] === hi) {
    best = tMove[slot];
    if (tDep[slot] >= depth) {
      let v = tVal[slot];
      if (v > MATE - 200) v -= ply; else if (v < 200 - MATE) v += ply;
      if (tFlag[slot] === 0 || (tFlag[slot] === 1 && v >= beta) || (tFlag[slot] === 2 && v <= alpha)) return v;
    }
  }
  if (nullOk && !chk && depth >= 3 && score * s >= beta && beta < MATE - 200) {
    lo ^= ZT[0]; hi ^= ZT[1];
    const v = -search(-s, depth - 3, -beta, 1 - beta, ply + 1, false);
    lo ^= ZT[0]; hi ^= ZT[1];
    if (stop) return 0;
    if (v >= beta && v < MATE - 200) return v;
  }
  path.set(id, 1);
  let top = -MATE + ply, pick = 0, n = 0;
  for (const m of order(pseudo(b, s), best, ply)) {
    const cap = make(m);
    if (inCheck(b, s)) { unmake(m, cap); continue; }
    let v;
    if (n++ === 0) v = -search(-s, depth - 1, -beta, -alpha, ply + 1, true);
    else {
      const cut = n > 5 && depth > 2 && !cap && !chk ? 2 : 1;
      v = -search(-s, depth - cut, -alpha - 1, -alpha, ply + 1, true);
      if (!stop && v > alpha && (cut > 1 || v < beta)) v = -search(-s, depth - 1, -beta, -alpha, ply + 1, true);
    }
    unmake(m, cap);
    if (stop) break;
    if (v > top) { top = v; pick = m; }
    if (v > alpha) alpha = v;
    if (alpha >= beta) { if (!cap) { killers[ply] = m; history[m] += depth * depth; } break; }
  }
  path.delete(id);
  if (stop) return 0;
  tLo[slot] = lo; tHi[slot] = hi; tDep[slot] = depth; tMove[slot] = pick;
  tVal[slot] = top > MATE - 200 ? top + ply : top < 200 - MATE ? top - ply : top;
  tFlag[slot] = top >= beta ? 1 : top <= a0 ? 2 : 0;
  return top;
}

// Cấp độ: độ sâu tối đa, thời gian nghĩ (ms), độ ngẫu nhiên (điểm)
export const LEVELS = [{ d: 1, ms: 300, noise: 90 }, { d: 3, ms: 700, noise: 25 }, { d: 6, ms: 1500, noise: 4 }, { d: 30, ms: 3500, noise: 0 }];

export function think(board, turn, past, level) {
  const { d, ms, noise } = LEVELS[level];
  tLo.fill(0); tHi.fill(0); killers = []; history = new Float64Array(8100); path = new Map(); nodes = 0; stop = false;
  // past: các thế cờ cũ [bàn cờ, lượt], để máy tránh lặp thế
  for (const [pb, pt] of past) { setup(Int8Array.from(pb), pt); path.set(hi * 4294967296 + (lo >>> 0), 1); }
  setup(Int8Array.from(board), turn);
  let ms0 = legal(b, turn);
  if (!ms0.length) return 0;
  end = performance.now() + ms;
  let best = ms0[0];
  for (let dep = 1; dep <= d; dep++) {
    const out = [];
    let alpha = -MATE;
    for (const m of order(ms0, best, 0)) {
      const cap = make(m);
      // Có ngẫu nhiên thì phải biết điểm thật của mọi nước nên mở rộng cửa sổ
      const v = -search(-turn, dep - 1, -MATE, noise ? MATE : -alpha, 1, true);
      unmake(m, cap);
      if (stop) break;
      out.push([m, v]);
      if (v > alpha) alpha = v;
    }
    if (out.length && !(stop && noise)) {
      const w = out.map(([m, v]) => [m, v + (dep === d || noise < 10 ? Math.random() * noise : 0)]);
      best = w.reduce((x, y) => (y[1] > x[1] ? y : x))[0];
    }
    if (stop || alpha > MATE - 200) break;
  }
  return best;
}

if (typeof self !== 'undefined' && typeof document === 'undefined' && 'postMessage' in self)
  self.onmessage = e => { const { id, board, turn, past, level } = e.data; self.postMessage({ id, move: think(board, turn, past, level) }); };
