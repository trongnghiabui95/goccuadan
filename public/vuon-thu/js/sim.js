// Luật chơi, không dính tới hình ảnh nên chạy được cả trong kiểm thử Node.
import { N, GATE, START_COINS, MAX_GUESTS, DAY_MIN, OPEN, CLOSE, MIN_PER_SEC, TILE, PATHS, BIOMES, SPECIES, ITEMS, RARE, RARE_ODDS, GUESTS, OFFLINE, MISSIONS, SAY } from './data.js';

const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const pick = (a, r) => a[Math.floor(r() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const inside = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
const at = (x, z) => x + z * N;
const NAMES = ['Bông', 'Tí', 'Mít', 'Bắp', 'Na', 'Cốm', 'Bơ', 'Mận', 'Sóc', 'Gạo', 'Đậu', 'Mơ', 'Khoai', 'Xoài', 'Nấm', 'Tôm', 'Ổi', 'Bí', 'Me', 'Sen', 'Dừa', 'Kẹo', 'Miu', 'Tét'];

// Đường ray chạy vòng ngoài hàng rào, bo góc. p: số mét tính từ góc trên trái
const TR = 2, RC = 3, SZ = N * TILE, STR = SZ + 2 * TR - 2 * RC, ARC = Math.PI / 2 * RC, SIDE = STR + ARC;
export const TRACK = SIDE * 4;
export function trackAt(p) {
  p = ((p % TRACK) + TRACK) % TRACK; const k = Math.floor(p / SIDE), q = p - k * SIDE; let x, z, a = Math.PI / 2; // chạy sang phải ở cạnh trên
  if (q < STR) { x = -TR + RC + q; z = -TR; } else { const b = (q - STR) / RC; x = SZ + TR - RC + Math.sin(b) * RC; z = -TR + RC - Math.cos(b) * RC; a -= b; }
  for (let i = 0; i < k; i++) { [x, z] = [SZ - z, x]; a -= Math.PI / 2; }
  return [x, z, a];
}
const KEEP = { vui: 0.34 };

export class Zoo {
  constructor(saved, { rand = Math.random } = {}) {
    this.rand = rand; this.guests = []; this.events = []; this.undoStack = []; this.gid = 1; this.spawn = 0; this.fields = new Map(); this.train = { p: 0, stop: 0, at: 0 }; this.inc = 0;
    this.s = saved ?? this.fresh(); this.s.rate ??= 3; this.s.vars ??= {}; this.layout();
  }

  fresh() {
    const s = { v: 1, coins: START_COINS, t: 8.5 * 60, open: true, price: 25, rate: 3, vars: {}, path: new Array(N * N).fill(0), habitats: [], animals: [], items: [], next: 1, mission: 0, prog: 0, stars: 1, mood: 70, stats: { guests: 0, births: 0, gifts: 0, earned: 0, vip: 0, rare: 0 }, day: { in: 0, out: 0 }, seen: [] };
    for (let z = N - 1; z >= 27; z--) s.path[at(GATE.x, z)] = s.path[at(GATE.x + 1, z)] = 1;
    for (let x = 14; x <= 31; x++) s.path[at(x, 35)] = 1;
    const add = (k, x, z, r = 0) => s.items.push({ id: s.next++, k, x, z, r });
    s.habitats.push({ id: s.next++, b: 'thao-nguyen', x: 14, z: 28, w: 8, h: 7, lv: 1 });
    for (const sex of ['f', 'm']) s.animals.push({ id: s.next++, sp: 'ngua-van', sex, hab: s.habitats[0].id, age: 5, name: sex === 'f' ? 'Bông' : 'Tí' });
    s.habitats.push({ id: s.next++, b: 'rung', x: 25, z: 28, w: 7, h: 7, lv: 1 });
    for (const [sex, name] of [['m', 'Ngọc'], ['f', 'Mơ']]) s.animals.push({ id: s.next++, sp: 'cong', sex, hab: s.habitats[1].id, age: 5, name });
    s.seen.push('ngua-van', 'cong');
    for (const [k, x, z, r] of [['den', 21, 41], ['den', 24, 38, 2], ['den', 21, 36], ['den', 24, 32, 2], ['den', 24, 28, 2], ['den', 17, 36], ['den', 29, 36], ['nha-nhun', 25, 36, 2], ['ghe', 24, 40, 3], ['ghe', 19, 36, 2], ['cam-tu-cau', 21, 39], ['cam-tu-cau', 24, 36], ['bui-hoa', 21, 42], ['bui-hoa', 24, 42], ['bui-hoa', 27, 36], ['cay-xanh', 18, 40], ['cay-dao', 31, 40], ['cay-xanh', 32, 37], ['cay-dao', 33, 34], ['cay-thong', 34, 38], ['cay-xanh', 33, 29], ['cam-tu-cau', 31, 36], ['bui-hoa', 28, 41], ['cay-xanh', 24, 25], ['cay-dao', 20, 26], ['cay-co', 16, 26], ['bui-hoa', 21, 25], ['cay-xanh', 29, 25], ['cay-thong', 9, 35], ['cam-tu-cau', 13, 37], ['bui-hoa', 12, 39], ['cay-dao', 11, 41], ['cay-co', 13, 36], ['cay-xanh', 12, 31], ['cay-dao', 15, 38], ['bui-cay', 16, 40]]) add(k, x, z, r);
    return s;
  }

  save(now = Date.now()) { this.s.at = now; return JSON.stringify(this.s); }
  // Xu kiếm được khi đi vắng
  away(sec) { if (sec < 120) return 0; const n = Math.round(this.s.rate * Math.min(sec, OFFLINE.cap) * OFFLINE.keep); this.s.coins += n; this.s.stats.earned += n; return n; }
  static load(text, o) { try { const s = JSON.parse(text); if (s?.v === 1 && s.path?.length === N * N) return new Zoo(s, o); } catch { /* bản lưu hỏng thì chơi mới */ } return null; }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { return this.events.splice(0); }

  // --- bản đồ ---
  layout() {
    const occ = this.occ = new Array(N * N).fill(null);
    for (const h of this.s.habitats) for (let z = h.z; z < h.z + h.h; z++) for (let x = h.x; x < h.x + h.w; x++) occ[at(x, z)] = { hab: h };
    for (const i of this.s.items) for (const [x, z] of this.foot(i)) occ[at(x, z)] = { item: i };
    this.fields.clear(); this.version = (this.version ?? 0) + 1; this.score();
  }
  foot(i) { const w = ITEMS[i.k].w, out = []; for (let z = 0; z < w; z++) for (let x = 0; x < w; x++) out.push([i.x + x, i.z + z]); return out; }
  isPath(x, z) { return inside(x, z) && this.s.path[at(x, z)] > 0; }
  free(x, z) { return inside(x, z) && !this.s.path[at(x, z)] && !this.occ[at(x, z)]; }
  what(x, z) { return inside(x, z) ? { path: this.s.path[at(x, z)], ...this.occ[at(x, z)] } : {}; }
  hab(id) { return this.s.habitats.find((h) => h.id === id); }
  animalsIn(h) { return this.s.animals.filter((a) => a.hab === h.id); }
  // Các ô đường sát mép chuồng hoặc sát món đồ
  beside(x, z, w, h) {
    const out = [];
    for (let i = 0; i < w; i++) for (const q of [z - 1, z + h]) if (this.isPath(x + i, q)) out.push([x + i, q]);
    for (let j = 0; j < h; j++) for (const q of [x - 1, x + w]) if (this.isPath(q, z + j)) out.push([q, z + j]);
    return out;
  }
  goals(key) {
    if (key === 'gate') return [[GATE.x, GATE.z]];
    const id = +key.slice(1);
    if (key[0] === 'h') { const h = this.hab(id); return h ? this.beside(h.x, h.z, h.w, h.h) : []; }
    const i = this.s.items.find((q) => q.id === id); if (!i) return []; const w = ITEMS[i.k].w; return this.beside(i.x, i.z, w, w);
  }
  field(key) {
    let f = this.fields.get(key); if (f) return f;
    f = new Int16Array(N * N).fill(-1); const q = [];
    for (const [x, z] of this.goals(key)) { f[at(x, z)] = 0; q.push([x, z]); }
    for (let i = 0; i < q.length; i++) { const [x, z] = q[i]; for (const [dx, dz] of DIR) if (this.isPath(x + dx, z + dz) && f[at(x + dx, z + dz)] < 0) { f[at(x + dx, z + dz)] = f[at(x, z)] + 1; q.push([x + dx, z + dz]); } }
    this.fields.set(key, f); return f;
  }
  reach(key) { return this.field(key)[at(GATE.x, GATE.z)] >= 0; }

  // --- xây dựng: mỗi hàm trả về null nếu được, hoặc câu giải thích ---
  pay(n) { if (this.s.coins < n) return `Cần ${n.toLocaleString('vi-VN')} xu, bạn chưa đủ tiền`; this.s.coins -= n; this.s.day.out += n; return null; }
  earn(n, x, z) { n = Math.round(n); if (!n) return; this.s.coins += n; this.s.stats.earned += n; this.s.day.in += n; this.inc += n; this.emit('coin', { n, x, z }); }
  mark() { const { path, habitats, animals, items, coins } = this.s; this.undoStack.push({ j: JSON.stringify({ path, habitats, animals, items }), coins }); if (this.undoStack.length > 25) this.undoStack.shift(); }
  done(cost) { this.undoStack.at(-1).cost = cost; this.layout(); return null; }
  undo() { const u = this.undoStack.pop(); if (!u) return false; Object.assign(this.s, JSON.parse(u.j)); this.s.coins = Math.max(0, this.s.coins + u.cost); this.layout(); this.emit('undo'); return true; }
  act(cost, f) { if (this.s.coins < cost) return this.pay(cost); this.mark(); this.pay(cost); f(); return this.done(cost); }

  pathCost(tiles, k) { return tiles.filter(([x, z]) => this.free(x, z)).length * PATHS[k].cost; }
  layPath(tiles, k) {
    const T = tiles.filter(([x, z]) => this.free(x, z)); if (!T.length) return 'Chỗ này đã có đồ rồi';
    return this.act(T.length * PATHS[k].cost, () => { for (const [x, z] of T) this.s.path[at(x, z)] = PATHS[k].id; this.count('path', T.length); });
  }
  habitatError(r) {
    if (r.w < 3 || r.h < 3) return 'Kéo rộng hơn, chuồng cần ít nhất 3 x 3 ô';
    if (r.w > 14 || r.h > 14) return 'Chuồng tối đa 14 x 14 ô';
    for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) if (!this.free(x, z)) return 'Vướng đường hoặc đồ có sẵn';
    return null;
  }
  addHabitat(r, b) {
    const e = this.habitatError(r); if (e) return e;
    return this.act(r.w * r.h * BIOMES[b].cost, () => { this.s.habitats.push({ id: this.s.next++, b, x: r.x, z: r.z, w: r.w, h: r.h, lv: 1 }); });
  }
  stations() { return this.s.items.filter((i) => ITEMS[i.k].train); }
  // Ga phải sát hàng rào ngoài để tàu ghé; mặt ga tự quay về phía đường ray
  edge(k, x, z) { const w = ITEMS[k].w; return z === 0 ? 2 : x + w === N ? 1 : x === 0 ? 3 : z + w === N ? 0 : -1; }
  // Quay mặt món đồ về phía đường đi sát bên
  toPath(k, x, z) { const w = ITEMS[k].w; if (ITEMS[k].train) return Math.max(0, this.edge(k, x, z)); let best = 0, bn = 0; for (let r = 0; r < 4; r++) { let n = 0; for (let i = 0; i < w; i++) if (this.isPath(...[[x + i, z + w], [x + w, z + i], [x + i, z - 1], [x - 1, z + i]][r])) n++; if (n > bn) { bn = n; best = r; } } return best; }
  itemError(k, x, z) { if (ITEMS[k].train && this.edge(k, x, z) < 0) return 'Đặt ga sát hàng rào ngoài cùng để tàu ghé vào'; return this.foot({ k, x, z }).every(([a, b]) => this.free(a, b)) ? null : 'Chỗ này đã có đồ rồi'; }
  addItem(k, x, z, r = 0) {
    const e = this.itemError(k, x, z); if (e) return e; if (ITEMS[k].train) r = this.edge(k, x, z);
    return this.act(ITEMS[k].cost, () => { this.s.items.push({ id: this.s.next++, k, x, z, r }); if (ITEMS[k].g === 'cay') this.count('plant', 1); });
  }
  room(h) { return h.w * h.h - this.animalsIn(h).reduce((a, q) => a + SPECIES[q.sp].room * (q.age < 2 ? 0.5 : 1), 0); }
  animalError(sp, h, skip) {
    const d = SPECIES[sp]; if (!h) return 'Bấm vào một chuồng để thả thú';
    if (h.b !== d.biome) return `${d.name} cần chuồng ${BIOMES[d.biome].name}`;
    const other = this.animalsIn(h).filter((a) => a.id !== skip && a.sp !== sp);
    if (other.length && (d.meat || other.some((a) => SPECIES[a.sp].meat))) return 'Thú ăn thịt phải ở riêng với loài khác';
    if (this.room(h) < d.room) return `Chuồng chật rồi, ${d.name} cần ${d.room} ô trống`;
    return null;
  }
  addAnimal(sp, sex, h) {
    const e = this.animalError(sp, h); if (e) return e;
    return this.act(SPECIES[sp].cost, () => { this.born(sp, sex, h, 3); });
  }
  born(sp, sex, h, age) { const a = { id: this.s.next++, sp, sex, hab: h.id, age, name: pick(NAMES, this.rand) }; this.s.animals.push(a); if (!this.s.seen.includes(sp)) { this.s.seen.push(sp); this.emit('new', { sp, hab: h.id }); } return a; }
  // Phá: đường hoàn đủ, đồ và chuồng hoàn một nửa
  remove(x, z) {
    const w = this.what(x, z);
    if (w.item) return this.act(-Math.floor(ITEMS[w.item.k].cost / 2), () => { this.s.items = this.s.items.filter((i) => i !== w.item); });
    if (w.path) { if (z >= N - 2 && (x === GATE.x || x === GATE.x + 1)) return 'Đây là lối vào, không phá được'; const c = Object.values(PATHS).find((p) => p.id === w.path).cost; return this.act(-c, () => { this.s.path[at(x, z)] = 0; }); }
    if (w.hab) { if (this.animalsIn(w.hab).length) return 'Chuồng còn thú, hãy chuyển hoặc bán thú trước'; return this.act(-Math.floor(w.hab.w * w.hab.h * BIOMES[w.hab.b].cost / 2), () => { this.s.habitats = this.s.habitats.filter((h) => h !== w.hab); }); }
    return 'Không có gì để phá';
  }
  moveItem(id, x, z, r) {
    const i = this.s.items.find((q) => q.id === id); if (!i) return 'Không tìm thấy món đồ';
    for (const [a, b] of this.foot({ k: i.k, x, z })) if (!inside(a, b) || this.s.path[at(a, b)] || (this.occ[at(a, b)] && this.occ[at(a, b)].item !== i)) return 'Chỗ này đã có đồ rồi';
    if (ITEMS[i.k].train) { r = this.edge(i.k, x, z); if (r < 0) return this.itemError(i.k, x, z); }
    return this.act(0, () => { Object.assign(i, { x, z, r }); });
  }
  moveAnimal(id, h) {
    const a = this.s.animals.find((q) => q.id === id); if (!a) return 'Không tìm thấy con thú'; if (h?.id === a.hab) return null;
    const e = this.animalError(a.sp, h, id); if (e) return e; return this.act(0, () => { a.hab = h.id; });
  }
  sellPrice(a) { return Math.floor((a.rare ? 5 : 1) * SPECIES[a.sp].cost * (a.age < 2 ? 0.3 : 0.5)); }
  sell(id) { const a = this.s.animals.find((q) => q.id === id); return a ? this.act(-this.sellPrice(a), () => { this.s.animals = this.s.animals.filter((q) => q !== a); }) : 'Không tìm thấy con thú'; }

  // --- chăm sóc: nhân viên tự lo ăn uống, người chơi chỉ nâng cấp và cho ăn vặt ---
  lv(h) { return h.lv ?? 1; }
  upCost(h) { return this.lv(h) >= 10 ? 0 : Math.round(300 * 1.75 ** (this.lv(h) - 1) / 50) * 50; }
  boost(h) { return (1 + 0.35 * (this.lv(h) - 1)) * (this.treated(h) ? 1.5 : 1); }
  upgrade(h) { if (this.lv(h) >= 10) return 'Chuồng đã đạt cấp cao nhất'; const e = this.pay(this.upCost(h)); if (e) return e; h.lv = this.lv(h) + 1; this.undoStack.length = 0; this.score(); this.emit('up', { hab: h.id }); return null; }
  treated(h) { return (h.treat ?? 0) > this.s.t; }
  treat(h) { if (this.treated(h)) return 'Cả đàn đang no, lát nữa cho ăn tiếp nhé'; if (!this.animalsIn(h).length) return 'Chuồng chưa có thú'; h.treat = this.s.t + 180; this.count('treat', 1); this.emit('treat', { hab: h.id }); return null; }
  funOf(h) { return this.animalsIn(h).reduce((q, a) => q + SPECIES[a.sp].fun * (a.rare ? 3 : 1), 0); }
  // Độ vui của đàn trong chuồng, kèm lý do để hiện cho người chơi
  joy(h, sp) {
    const A = this.animalsIn(h), why = []; if (!A.length) return { v: 0, why };
    let v = 100;
    if (this.room(h) < 0) { v -= 25; why.push('chật chội'); }
    const kinds = sp ? [sp] : [...new Set(A.map((a) => a.sp))]; let lonely = 0;
    for (const k of kinds) { const need = SPECIES[k].social ?? 1, n = A.filter((a) => a.sp === k).length; if (n < need) { lonely += 25 / kinds.length; why.push(`${SPECIES[k].name} muốn có thêm bạn`); } }
    return { v: clamp(v - lonely, 0, 100), why };
  }
  score() {
    const s = this.s, kinds = new Set(s.animals.map((a) => a.sp)).size, H = s.habitats.filter((h) => this.animalsIn(h).length);
    const joy = H.length ? H.reduce((q, h) => q + this.joy(h).v, 0) / H.length : 0, green = s.items.reduce((q, i) => q + (ITEMS[i.k].green ?? 0), 0), serv = new Set(s.items.map((i) => ITEMS[i.k].need).filter(Boolean)).size;
    this.fun = s.animals.reduce((q, a) => q + SPECIES[a.sp].fun * (a.age < 2 ? 1.5 : 1) * (a.rare ? 3 : 1), 0) + H.reduce((q, h) => q + (this.lv(h) - 1) * 6, 0) + s.items.reduce((q, i) => q + (ITEMS[i.k].g === 'vui' ? ITEMS[i.k].cost / 250 : 0), 0);
    s.stars = clamp(Math.min(1.8, kinds * 0.18) + joy / 100 * 0.9 + Math.min(0.7, green / 200) + serv * 0.12 + s.mood / 100, 0, 5);
    return s.stars;
  }

  // --- nhiệm vụ ---
  count(k, n) { const m = MISSIONS[this.s.mission]; if (m?.k === k) this.s.prog += n; }
  mission() { const m = MISSIONS[this.s.mission]; if (!m) return null; return { ...m, i: this.s.mission, cur: Math.min(m.n, m.k ? this.s.prog : m.f(this.s)) }; }
  checkMission() { const m = this.mission(); if (m && m.cur >= m.n) { this.s.mission++; this.s.prog = 0; this.s.coins += m.r; this.emit('mission', { t: m.t, r: m.r }); } }

  // --- thời gian ---
  get hour() { return (this.s.t % DAY_MIN) / 60; }
  get dayNo() { return Math.floor(this.s.t / DAY_MIN) + 1; }
  get openNow() { const m = this.s.t % DAY_MIN; return this.s.open && m >= OPEN && m < CLOSE; }
  tick(sec) { // sec: giây thật nhân tốc độ
    const s = this.s, quiet = !this.guests.length && !this.openNow && (this.hour >= 21 || this.hour < 7), min = sec * MIN_PER_SEC * (quiet ? 8 : 1), d0 = this.dayNo;
    const h0 = this.hour; s.t += min; if (h0 < 19.6 && this.hour >= 19.6 && this.openNow) this.emit('phao'); this.runTrain(sec);
    if (this.dayNo !== d0) this.midnight();
    this.spawnGuests(min); for (const g of this.guests) this.guest(g, sec, min);
    if (this.guests.some((g) => g.gone)) this.guests = this.guests.filter((g) => !g.gone);
    this.slow = (this.slow ?? 0) + sec; if (this.slow > 1) { s.rate += (this.inc / this.slow - s.rate) * Math.min(0.5, this.slow / 240); this.inc = 0; this.slow = 0; this.score(); this.checkMission(); }
  }
  runTrain(sec) {
    const T = this.train, S = this.stations(); if (!S.length) { T.p = 0; return; } if (T.stop > 0) { T.stop -= sec; return; }
    const go = sec * 5.5; let hit = null, hd = go;
    for (const i of S) { const d = ((this.dock(i) - T.p) % TRACK + TRACK) % TRACK; if (d <= hd && d > 1e-6) { hd = d; hit = i; } } T.p = (T.p + hd) % TRACK; if (!hit) return;
    T.stop = 5; T.at = hit.id; const on = this.guests.filter((g) => g.state === 'train'); let used = on.length;
    for (const g of on) if (g.use === hit.id) { this.finish(g); used--; }
    const taken = new Set(this.guests.filter((g) => g.state === 'train').map((g) => g.seat));
    if (this.s.t % DAY_MIN > CLOSE - 100) { for (const g of this.guests) if (g.state === 'queue') { g.state = 'pick'; g.use = 0; g.need.vui = 0; } return; } // chuyến cuối trong ngày chỉ trả khách
    for (const g of this.guests) if (g.state === 'queue' && g.use === hit.id && used < ITEMS['ga-tau'].seats) { let q = 0; while (taken.has(q)) q++; taken.add(q); g.seat = q; g.state = 'train'; used++; }
  }
  dock(i) { const m = (i.x + 1) * TILE - (RC - TR), n = (i.z + 1) * TILE - (RC - TR), r = i.r; return r === 2 ? m : r === 1 ? SIDE + n : r === 0 ? SIDE * 2 + STR - m : SIDE * 3 + STR - n; }
  midnight() {
    const s = this.s;
    for (const a of s.animals) a.age++;
    const babies = [];
    for (const h of s.habitats) for (const sp of new Set(this.animalsIn(h).map((a) => a.sp))) {
      const A = this.animalsIn(h).filter((a) => a.sp === sp && a.age >= 3);
      if (A.some((a) => a.sex === 'f') && A.some((a) => a.sex === 'm') && this.joy(h, sp).v >= 70 && this.room(h) >= SPECIES[sp].room * 0.5 && this.rand() < 0.4) { const b = this.born(sp, this.rand() < 0.5 ? 'f' : 'm', h, 0); s.stats.births++; if (this.rand() < RARE_ODDS) { b.rare = pick(Object.keys(RARE), this.rand); s.stats.rare = (s.stats.rare ?? 0) + 1; const V = (s.vars[sp] ??= []); if (!V.includes(b.rare)) V.push(b.rare); this.emit('rare', { a: b }); } babies.push(b.name + ' (' + SPECIES[sp].name + (b.rare ? ' ' + RARE[b.rare].name.toLowerCase() : '') + ')'); }
    }
    this.undoStack.length = 0; this.emit('day', { day: this.dayNo, in: s.day.in, out: s.day.out, babies }); s.day = { in: 0, out: 0 }; this.layout();
  }

  // --- khách ---
  spawnGuests(min) {
    const m = this.s.t % DAY_MIN; if (!this.openNow || m > CLOSE - 90 || this.guests.length >= MAX_GUESTS) return;
    const want = (4 + Math.sqrt(this.fun) * 1.9) * (0.45 + this.s.stars * 0.24) * clamp(1.7 - this.s.price / 40, 0.12, 1.5) * (m > 17 * 60 ? 0.55 : 1);
    this.spawn += want * min / 60; while (this.spawn >= 1) this.spawn -= this.party().length;
  }
  party(type) {
    const K = Object.keys(GUESTS); if (!type) { const ok = K.filter((k) => k !== 'vip' || this.s.stars >= 2); let r = this.rand() * ok.reduce((q, k) => q + GUESTS[k].p, 0); type = ok.find((k) => (r -= GUESTS[k].p) <= 0) ?? 'le'; }
    const L = []; for (const w of GUESTS[type].who) { const kind = pick(w, this.rand); if (kind) L.push(this.enter(type, kind, L[0], L.length)); } if (type === 'vip') { this.s.stats.vip = (this.s.stats.vip ?? 0) + 1; this.emit('vip', { g: L[0] }); } return L;
  }
  enter(type = 'le', kind = 'nam', lead = null, n = 0) {
    const r = this.rand, d = GUESTS[type], g = { id: this.gid++, type, kind, lead, x: GATE.x + r() * 0.6, z: GATE.z + 6.5 + n * 0.3, ox: (r() - 0.5) * 0.7, oz: (r() - 0.5) * 0.7, ang: Math.PI, v: (0.62 + r() * 0.2) * (d.v ?? 1) * (lead ? 1.1 : 1), state: 'vao', wait: 0, mood: 68, seen: [], need: { doi: r() * 40, khat: r() * 40, met: r() * 20, wc: r() * 30, qua: r() * 30, vui: 20 + r() * 45 }, stay: 5 + (d.stay ?? 0) + Math.floor(r() * 5), said: 0, step: 0, seed: r(), balloon: !!d.balloon && kind === 'be' && r() < 0.6 };
    g.next = [GATE.x + 0.5 + g.ox, GATE.z + 0.8]; g.x = GATE.x + 1 + (r() - 0.5) * 1.9; // từ sân trước đi vào cổng
    this.guests.push(g); this.s.stats.guests++; this.count('guests', 1); this.earn(this.s.price * d.pay, g.x, g.z); return g;
  }
  // Người trong nhóm đi theo trưởng nhóm
  follow(g) {
    const L = g.lead; if (L.gone || L.leaving) { g.state = 'go'; g.to = 'gate'; g.leaving = true; return; }
    if (L.to && L.to !== 'gate' && (L.state === 'go' || L.state === 'busy' || L.state === 'queue') && g.did !== L.to + '.' + L.trip) { g.did = L.to + '.' + L.trip; g.state = 'go'; g.to = L.to; g.spot = L.to[0] === 'h' ? pick(this.goals(L.to), this.rand) : null; if (g.to[0] === 'h' && L.spot) { const G = this.goals(L.to).filter(([a, b]) => Math.abs(a - L.spot[0]) + Math.abs(b - L.spot[1]) < 4); g.spot = pick(G.length ? G : this.goals(L.to), this.rand); } return; }
    g.wait = 0.6 + this.rand(); g.idle = true;
  }
  tileOf(g) { return [clamp(Math.floor(g.x), 0, N - 1), clamp(Math.floor(g.z), 0, N - 1)]; }
  say(g, k, p = 1) { if (this.rand() < p && this.s.t - g.said > 25) { g.said = this.s.t; this.emit('say', { g, text: pick(SAY[k], this.rand) }); } }
  choose(g) {
    const [x, z] = this.tileOf(g), late = this.s.t % DAY_MIN > CLOSE - 55 || this.hour < 6, near = (k) => this.field(k)[at(x, z)];
    if (g.lead && !late && this.s.open) return this.follow(g); g.trip = (g.trip ?? 0) + 1;
    if (late || !this.s.open || g.stay <= 0 || g.mood < 18) { g.state = 'go'; g.to = 'gate'; g.leaving = true; if (g.mood > 60) this.say(g, 'bye', 0.4); return; }
    const urgent = Object.entries(g.need).filter(([, v]) => v > 62).sort((a, b) => b[1] - a[1]);
    for (const [k] of urgent) {
      const L = this.s.items.filter((i) => ITEMS[i.k].need === k).map((i) => [near('i' + i.id), i]).filter(([d]) => d >= 0).sort((a, b) => a[0] - b[0]);
      if (L.length) { let O = k === 'vui' ? L.filter(([, i]) => i.id !== g.rode) : L.slice(0, 2); if (!O.length) O = L; const i = pick(O, this.rand)[1]; if (k === 'vui') g.rode = i.id; g.state = 'go'; g.to = 'i' + i.id; return; }
      if (k !== 'qua' && k !== 'vui') { g.mood -= 7; this.say(g, k, 0.5); } g.need[k] = 30;
    }
    const H = this.s.habitats.filter((h) => !g.seen.includes(h.id) && this.animalsIn(h).length && near('h' + h.id) >= 0);
    if (H.length) { const w = H.map((h) => (3 + this.funOf(h) ** 0.5) / (4 + near('h' + h.id))); let r = this.rand() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0 && i < H.length - 1) i++; g.state = 'go'; g.to = 'h' + H[i].id; const G = this.goals(g.to); g.spot = pick(G, this.rand); return; }
    // đã xem hết: dạo thêm một chút rồi về
    g.stay -= 2; if (!g.seen.length) { g.mood -= 12; this.say(g, 'none', 0.6); }
    const P = []; for (let i = 0; i < 12; i++) { const a = Math.floor(this.rand() * N), b = Math.floor(this.rand() * N); if (this.isPath(a, b)) P.push([a, b]); }
    g.state = 'stroll'; g.left = 6; g.last = null; if (!this.isPath(x, z)) g.state = 'go', g.to = 'gate';
  }
  guest(g, sec, min) {
    const r = this.rand; for (const [k, v] of [['doi', 0.36], ['khat', 0.42], ['met', 0.3], ['wc', 0.24], ['qua', 0.2], ['vui', KEEP.vui]]) g.need[k] = Math.min(100, g.need[k] + v * min * 0.6 * (GUESTS[g.type].need?.[k] ?? 1));
    if (g.state === 'train' || g.state === 'queue') { g.walk = 0; g.q = (g.q ?? 0) + sec; if (!this.s.items.some((i) => i.id === g.use) || (g.state === 'queue' && g.q > 100)) { g.state = 'pick'; g.use = 0; g.need.vui = 20; } return; }
    if (g.wait > 0) { g.wait -= sec; g.walk = 0; if (g.wait <= 0) { if (g.idle) { g.idle = false; g.state = 'pick'; } else this.finish(g); } return; }
    if (g.state === 'pick') { this.choose(g); if (g.wait > 0) return; } // người đi theo đang đứng chờ trưởng nhóm
    const [x, z] = this.tileOf(g);
    if (g.next && Math.hypot(g.next[0] - g.x, g.next[1] - g.z) > 0.12) { this.walk(g, sec); return; }
    g.next = null;
    if (g.state === 'exit') { g.gone = true; return; } if (g.state === 'vao') { g.state = 'pick'; return; }
    if (g.state === 'stroll') {
      const O = DIR.map(([a, b]) => [x + a, z + b]).filter(([a, b]) => this.isPath(a, b)), F = O.filter(([a, b]) => !g.last || a !== g.last[0] || b !== g.last[1]);
      if (!O.length || g.left-- <= 0) { g.state = 'pick'; return; } const t = pick(F.length ? F : O, r); g.last = [x, z]; this.aim(g, ...t); this.say(g, 'walk', 0.05); return;
    }
    const f = this.field(g.to), d = f[at(x, z)];
    if (d < 0) { // đường vừa bị phá: quay lại ô đường gần nhất
      let best = null, bd = 99; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (this.isPath(x + a, z + b) && Math.abs(a) + Math.abs(b) < bd) { bd = Math.abs(a) + Math.abs(b); best = [x + a, z + b]; }
      if (best && bd > 0) this.aim(g, ...best); else if (g.leaving || !best) { if (g.lost = (g.lost ?? 0) + 1, g.lost > 3) g.gone = true; } g.state = 'pick'; return;
    }
    if (d === 0 && (!g.spot || (g.spot[0] === x && g.spot[1] === z) || g.to[0] !== 'h')) return this.arrive(g, x, z);
    if (d === 0) { // đi dọc mép chuồng tới chỗ đứng đã chọn
      const O = DIR.map(([a, b]) => [x + a, z + b]).filter(([a, b]) => this.isPath(a, b) && f[at(a, b)] === 0 && Math.abs(a - g.spot[0]) + Math.abs(b - g.spot[1]) < Math.abs(x - g.spot[0]) + Math.abs(z - g.spot[1]));
      if (!O.length) return this.arrive(g, x, z); this.aim(g, ...pick(O, r)); return;
    }
    const O = DIR.map(([a, b]) => [x + a, z + b]).filter(([a, b]) => this.isPath(a, b) && f[at(a, b)] === d - 1); this.aim(g, ...pick(O, r)); this.say(g, 'walk', 0.012);
  }
  aim(g, x, z) { g.next = [x + 0.5 + g.ox, z + 0.5 + g.oz]; }
  walk(g, sec) { const dx = g.next[0] - g.x, dz = g.next[1] - g.z, d = Math.hypot(dx, dz), m = Math.min(d, g.v * sec); g.x += dx / d * m; g.z += dz / d * m; g.walk = 1; g.step += m; g.face = Math.atan2(dx, dz); }
  arrive(g, x, z) {
    g.spot = null;
    if (g.to === 'gate') { g.state = 'exit'; g.next = [GATE.x + 1 + g.ox * 2.6, GATE.z + 6.5]; this.s.mood += (g.mood - this.s.mood) * 0.04; return; }
    const id = +g.to.slice(1);
    if (g.to[0] === 'h') { const h = this.hab(id); g.wait = (4 + this.rand() * 7) * (GUESTS[g.type].look ?? 1); g.face = Math.atan2(clamp(g.x, h.x + 1, h.x + h.w - 1) - g.x, clamp(g.z, h.z + 1, h.z + h.h - 1) - g.z); g.look = id; const j = this.joy(h); this.say(g, j.v < 45 ? 'sad' : this.animalsIn(h).some((a) => a.rare) && this.rand() < 0.5 ? 'rare' : SAY[g.type] && this.rand() < 0.5 ? g.type : 'look', 0.35); }
    else {
      const i = this.s.items.find((q) => q.id === id), w = ITEMS[i.k].w, d = ITEMS[i.k];
      if (d.train) { g.use = id; g.q = 0; g.state = 'queue'; g.face = Math.atan2(i.x + 1 - g.x, i.z + 1 - g.z); return; }
      if (d.seats) { const T = new Set(this.guests.filter((q) => q.use === id && q.wait > 0).map((q) => q.seat)); let q = 0; while (T.has(q)) q++; if (q >= d.seats) { g.need.vui = 45; g.state = 'pick'; return; } g.seat = q; g.wait = d.ride; g.use = id; g.face = Math.atan2(i.x + w / 2 - g.x, i.z + w / 2 - g.z); g.state = 'busy'; return; } g.wait = ITEMS[i.k].need === 'met' ? 7 : 3.5; g.use = id; g.face = Math.atan2(i.x + w / 2 - g.x, i.z + w / 2 - g.z); }
    g.state = 'busy';
  }
  finish(g) {
    if (g.look) { const h = this.hab(g.look); if (h) { const j = this.joy(h).v, fun = this.funOf(h) ** 0.5; g.seen.push(h.id); g.mood = clamp(g.mood + (j - 45) / 12 + fun * 0.6, 0, 100); this.earn(j > 50 ? (1 + fun * 0.9) * this.boost(h) * GUESTS[g.type].pay : 0, g.x, g.z); } g.stay--; g.look = 0; }
    if (g.use) { const i = this.s.items.find((q) => q.id === g.use); if (i) { const d = ITEMS[i.k]; g.need[d.need] = 0; if (d.need === 'vui') { g.mood = clamp(g.mood + 10, 0, 100); this.say(g, 'fun', 0.4); this.s.stats.rides = (this.s.stats.rides ?? 0) + 1; } if (d.need === 'doi' || d.need === 'khat') g.need.wc += 18; g.mood = clamp(g.mood + 5, 0, 100); this.earn((d.price ?? 0) * GUESTS[g.type].pay, g.x, g.z); if (i.k === 'luu-niem') this.s.stats.gifts++; if (d.need === 'doi') this.say(g, 'yum', 0.5); } g.use = 0; }
    g.state = 'pick';
  }
  // Khách đang vui tặng thêm xu khi được bấm vào
  tip(g) { const n = Math.round((12 + this.s.stars * 8) * GUESTS[g.type].pay); this.earn(n, g.x, g.z); return n; }
}
