// Luật cờ tướng. Bàn cờ là mảng 90 ô, ô = hàng*9+cột; hàng 0 là phía Xanh, hàng 9 là phía Đỏ.
// Quân Đỏ mang số dương, quân Xanh mang số âm.
export const TUONG = 1, SI = 2, VOI = 3, MA = 4, XE = 5, PHAO = 6, TOT = 7;
export const DO = 1, XANH = -1;

export function startBoard() {
  const b = new Int8Array(90), back = [XE, MA, VOI, SI, TUONG, SI, VOI, MA, XE];
  for (let c = 0; c < 9; c++) { b[c] = -back[c]; b[81 + c] = back[c]; }
  for (const c of [1, 7]) { b[18 + c] = -PHAO; b[63 + c] = PHAO; }
  for (let c = 0; c < 9; c += 2) { b[27 + c] = -TOT; b[54 + c] = TOT; }
  return b;
}

const on = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
const palace = (r, c, s) => c > 2 && c < 6 && (s > 0 ? r > 6 : r < 3);
const table = f => Array.from({ length: 90 }, (_, i) => f(Math.floor(i / 9), i % 9));
const ORTHO = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const HOP = [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [1, -2], [-1, 2], [1, 2]];

const RAYS = table((r, c) => ORTHO.map(([dr, dc]) => {
  const a = [];
  for (let y = r + dr, x = c + dc; on(y, x); y += dr, x += dc) a.push(y * 9 + x);
  return a;
}));
const leg = (dr, dc) => [Math.trunc(dr / 2), Math.trunc(dc / 2)];
// Mỗi nước mã: [đích, ô cản chân]
const KNIGHT = table((r, c) => HOP.filter(([dr, dc]) => on(r + dr, c + dc)).map(([dr, dc]) => {
  const [lr, lc] = leg(dr, dc);
  return [(r + dr) * 9 + c + dc, (r + lr) * 9 + c + lc];
}));
// Các ô có mã chiếu được tới đây: [ô mã đứng, ô cản chân của con mã đó]
const KNIGHT_FROM = table((r, c) => HOP.filter(([dr, dc]) => on(r + dr, c + dc)).map(([dr, dc]) => {
  const [lr, lc] = leg(-dr, -dc);
  return [(r + dr) * 9 + c + dc, (r + dr + lr) * 9 + c + dc + lc];
}));
const bySide = f => ({ 1: table((r, c) => f(r, c, 1)), '-1': table((r, c) => f(r, c, -1)) });
const KING = bySide((r, c, s) => ORTHO.filter(([a, b]) => palace(r + a, c + b, s)).map(([a, b]) => (r + a) * 9 + c + b));
const GUARD = bySide((r, c, s) => DIAG.filter(([a, b]) => palace(r + a, c + b, s)).map(([a, b]) => (r + a) * 9 + c + b));
const ELE = bySide((r, c, s) => DIAG.filter(([a, b]) => on(r + 2 * a, c + 2 * b) && (s > 0 ? r + 2 * a > 4 : r + 2 * a < 5))
  .map(([a, b]) => [(r + 2 * a) * 9 + c + 2 * b, (r + a) * 9 + c + b]));
const PAWN = bySide((r, c, s) => {
  const over = s > 0 ? r < 5 : r > 4, a = [];
  if (on(r - s, c)) a.push((r - s) * 9 + c);
  if (over) { if (c > 0) a.push(r * 9 + c - 1); if (c < 8) a.push(r * 9 + c + 1); }
  return a;
});

// Nước đi gói trong một số: từ*90+đến
export const mv = (f, t) => f * 90 + t, from = m => Math.floor(m / 90), to = m => m % 90;

export function pseudo(b, s, capsOnly = false) {
  const out = [];
  const add = (f, t) => { const q = b[t] * s; if (q < 0 || (q === 0 && !capsOnly)) out.push(f * 90 + t); };
  for (let i = 0; i < 90; i++) {
    const k = b[i] * s;
    if (k <= 0) continue;
    if (k === XE) {
      for (const ray of RAYS[i]) for (const t of ray) { add(i, t); if (b[t]) break; }
    } else if (k === PHAO) {
      for (const ray of RAYS[i]) {
        let hop = false;
        for (const t of ray) {
          if (!hop) { if (b[t]) hop = true; else if (!capsOnly) out.push(i * 90 + t); }
          else if (b[t]) { if (b[t] * s < 0) out.push(i * 90 + t); break; }
        }
      }
    } else if (k === MA) { for (const [t, l] of KNIGHT[i]) if (!b[l]) add(i, t); }
    else if (k === TOT) { for (const t of PAWN[s][i]) add(i, t); }
    else if (k === VOI) { for (const [t, e] of ELE[s][i]) if (!b[e]) add(i, t); }
    else if (k === SI) { for (const t of GUARD[s][i]) add(i, t); }
    else for (const t of KING[s][i]) add(i, t);
  }
  return out;
}

export function kingSq(b, s) {
  const base = s > 0 ? 66 : 3;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (b[base + r * 9 + c] === s) return base + r * 9 + c;
  return -1;
}

export function inCheck(b, s) {
  const k = kingSq(b, s);
  if (k < 0) return true;
  for (const ray of RAYS[k]) {
    let seen = 0;
    for (const t of ray) {
      const q = b[t] * -s;
      if (!b[t]) continue;
      if (seen === 0 && (q === XE || q === TUONG)) return true; // gồm cả lộ mặt tướng
      if (seen === 1) { if (q === PHAO) return true; break; }
      seen++;
    }
  }
  for (const [f, l] of KNIGHT_FROM[k]) if (b[f] * -s === MA && !b[l]) return true;
  if (b[k - 9 * s] * -s === TOT) return true;
  return b[k - 1] * -s === TOT || b[k + 1] * -s === TOT;
}

export function legal(b, s) {
  return pseudo(b, s).filter(m => {
    const f = from(m), t = to(m), cap = b[t];
    b[t] = b[f]; b[f] = 0;
    const ok = !inCheck(b, s);
    b[f] = b[t]; b[t] = cap;
    return ok;
  });
}

export class Game {
  constructor(moves = []) {
    this.board = startBoard(); this.turn = DO; this.hist = []; this.keys = [this.key()];
    for (const m of moves) { if (!legal(this.board, this.turn).includes(m)) break; this.play(m); }
  }
  key() { return this.turn + ':' + this.board.join(''); }
  moves() { return legal(this.board, this.turn); }
  play(m) {
    const f = from(m), t = to(m), cap = this.board[t];
    this.board[t] = this.board[f]; this.board[f] = 0;
    this.turn = -this.turn;
    this.hist.push({ m, cap, check: inCheck(this.board, this.turn) });
    this.keys.push(this.key());
    return cap;
  }
  undo() {
    const h = this.hist.pop();
    if (!h) return null;
    this.keys.pop();
    this.board[from(h.m)] = this.board[to(h.m)]; this.board[to(h.m)] = h.cap;
    this.turn = -this.turn;
    return h;
  }
  get check() { return this.hist.length > 0 && this.hist[this.hist.length - 1].check; }
  // null khi ván còn tiếp; ngược lại {win: DO|XANH|0, why}
  result() {
    if (!this.moves().length) return { win: -this.turn, why: this.check ? 'mate' : 'stuck' };
    const n = this.hist.length, now = this.keys[n];
    const same = this.keys.flatMap((k, i) => (k === now ? [i] : []));
    if (same.length >= 3) {
      const loop = this.hist.slice(same[same.length - 3]);
      const all = p => loop.filter((_, i) => i % 2 === p).every(h => h.check);
      const mover = all((loop.length - 1) % 2), other = all(loop.length % 2);
      if (mover !== other) return { win: mover ? this.turn : -this.turn, why: 'perpetual' };
      return { win: 0, why: 'repeat' };
    }
    if (n >= 120 && this.hist.slice(-120).every(h => !h.cap)) return { win: 0, why: 'quiet' };
    return null;
  }
}
