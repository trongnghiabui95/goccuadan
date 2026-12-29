import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startServer } from '../server/index.js';
import { Zoo, TRACK, trackAt } from '../public/vuon-thu/js/sim.js';
import { SPECIES, MISSIONS, GATE, BIOMES, ITEMS, GUESTS } from '../public/vuon-thu/js/data.js';

const seeded = (n = 7) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const fresh = () => new Zoo(null, { rand: seeded() });
const run = (z, sec, step = 0.25) => { for (let t = 0; t < sec; t += step) z.tick(step); };

test('máy chủ phục vụ Vườn Thú Vui Vãi và mọi loài đều có mô hình', async () => {
  const { stop, port } = await startServer(0);
  try {
    const base = `http://localhost:${port}/vuon-thu/`, html = await (await fetch(base)).text();
    assert.match(html, /<title>Vườn Thú Vui Vãi<\/title>/);
    for (const f of ['js/main.js', 'js/sim.js', 'style.css', 'bia.webp', 'thu/thu.bin']) assert.equal((await fetch(base + f)).status, 200, f);
    const meta = JSON.parse(readFileSync(new URL('../public/vuon-thu/thu/thu.json', import.meta.url)));
    for (const k of Object.keys(SPECIES)) { assert.ok(meta[k], k); assert.ok(BIOMES[SPECIES[k].biome]); }
  } finally { stop(); }
});

test('lát đường, dựng chuồng, thả thú, hoàn tác và phá dỡ tính tiền đúng', () => {
  const z = fresh(), c = z.s.coins;
  assert.equal(z.layPath([[24, 26], [25, 26], [22, 30]], 'da'), null); // ô thứ ba đã là đường
  assert.equal(z.s.coins, c - 40);
  assert.ok(z.undo()); assert.equal(z.s.coins, c); assert.equal(z.isPath(24, 26), false);
  assert.match(z.addHabitat({ x: 24, z: 20, w: 2, h: 5 }, 'rung'), /3 x 3/);
  assert.equal(z.addHabitat({ x: 24, z: 20, w: 4, h: 4 }, 'rung'), null);
  const h = z.s.habitats.at(-1);
  assert.match(z.addAnimal('ngua-van', 'f', h), /Thảo nguyên/);
  assert.equal(z.addAnimal('huou-sao', 'f', h), null);
  assert.match(z.addAnimal('ho', 'f', h), /ở riêng/);
  assert.match(z.remove(25, 21), /còn thú/);
  z.s.coins = 10; assert.match(z.addItem('xe-kem', 2, 2), /chưa đủ tiền/); assert.equal(z.s.coins, 10);
  assert.match(z.remove(GATE.x, GATE.z), /lối vào/);
});

test('chuồng chật thì không nhận thêm thú', () => {
  const z = fresh(); z.s.coins = 1e6; z.addHabitat({ x: 2, z: 2, w: 4, h: 4 }, 'thao-nguyen');
  assert.equal(z.addAnimal('voi', 'f', z.s.habitats.at(-1)), null); assert.match(z.addAnimal('voi', 'm', z.s.habitats.at(-1)), /chật/);
});

test('một ngày trọn: khách mua vé, xem thú, đi trên đường và về hết', () => {
  const z = fresh(), c = z.s.coins; let max = 0, off = 0, night = 99;
  for (let t = 0; t < 420; t += 0.25) { z.tick(0.25); if (z.hour > 23) night = Math.min(night, z.guests.length); max = Math.max(max, z.guests.length); for (const g of z.guests) { const [x, y] = z.tileOf(g); if (!z.isPath(x, y)) off++; } }
  assert.ok(max > 8, 'quá ít khách: ' + max); assert.equal(off, 0); assert.ok(z.s.coins > c + 500, 'lãi ' + (z.s.coins - c));
  assert.equal(night, 0, 'nửa đêm còn khách kẹt lại'); assert.ok(z.dayNo >= 2);
});

test('phá đường khi đang đông khách thì không ai kẹt mãi', () => {
  const z = fresh(); run(z, 90); assert.ok(z.guests.length);
  for (let y = 36; y < 42; y++) { z.remove(22, y); z.remove(23, y); }
  z.s.open = false; run(z, 300); assert.equal(z.guests.length, 0);
});

test('nâng cấp chuồng tốn xu và làm khách trả nhiều hơn, cho ăn vặt có hạn giờ', () => {
  const z = fresh(), h = z.s.habitats[0], b = z.boost(h), cost = z.upCost(h); z.s.coins = cost;
  assert.equal(z.upgrade(h), null); assert.equal(z.s.coins, 0); assert.equal(z.lv(h), 2); assert.ok(z.boost(h) > b); assert.match(z.upgrade(h), /chưa đủ tiền/);
  assert.equal(z.treat(h), null); assert.match(z.treat(h), /no/); run(z, 200); assert.equal(z.treated(h), false);
  h.lv = 10; assert.match(z.upgrade(h), /cao nhất/);
});

test('không cần chăm, thú vui có đủ đực cái vẫn sinh con, có bé màu hiếm vào sổ', () => {
  const z = fresh(); run(z, 60 * 40, 0.5); assert.ok(z.s.stats.births > 0);
  let rare = 0; for (let n = 1; n < 12 && !rare; n++) { const q = new Zoo(null, { rand: seeded(n * 991) }); run(q, 60 * 40, 0.5); for (const a of q.s.animals) if (a.rare) { rare++; assert.ok(q.s.vars[a.sp].includes(a.rare)); } }
  assert.ok(rare, 'không có bé màu hiếm nào');
});

test('đi vắng vẫn có xu, có mức trần, đi một lát thì không', () => {
  const z = fresh(), c = z.s.coins; assert.equal(z.away(60), 0); assert.equal(z.s.coins, c);
  const a = z.away(3600), b = z.away(8 * 3600), d = z.away(90 * 3600); assert.ok(a > 0 && b > a * 7); assert.equal(b, d); assert.equal(z.s.coins, c + a + b + d);
});

test('bản lưu cũ chưa có cấp chuồng, tiền theo giờ, sổ màu vẫn chơi tiếp được', () => {
  const o = JSON.parse(fresh().save()); delete o.rate; delete o.vars; delete o.at; delete o.stats.vip; delete o.stats.rare; o.keepers = 2; for (const h of o.habitats) { delete h.lv; h.food = 3; h.clean = 3; }
  const z = Zoo.load(JSON.stringify(o)); run(z, 120); assert.ok(z.joy(z.s.habitats[0]).v > 60); assert.ok(Number.isFinite(z.s.coins) && Number.isFinite(z.away(3600)) && Number.isFinite(z.s.stars));
});

test('khách chơi đủ sáu trò, tàu trả khách về ga, không ai kẹt trên trò chơi', () => {
  const z = fresh(); z.s.coins = 1e6; for (const i of [...z.s.items]) z.remove(i.x, i.z); const path = (x0, x1, y) => z.layPath(Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]), 'da'); path(4, 21, 35); path(24, 40, 35);
  assert.match(z.addItem('ga-tau', 30, 38), /hàng rào/);
  for (const [k, x, y] of [['ga-tau', 20, 42], ['vong-quay', 24, 36], ['thien-nga', 28, 36], ['ngua-go', 19, 36], ['san-khau', 16, 36], ['nha-nhun', 14, 36]]) assert.equal(z.addItem(k, x, y), null, k);
  const used = new Set(), seats = new Set(); let train = 0;
  for (let t = 0; t < 420; t += 0.1) { z.tick(0.1); seats.clear(); for (const g of z.guests) { if (g.state === 'train') train++; if (g.state === 'train' || (g.use && g.wait > 0)) { const i = z.s.items.find((q) => q.id === g.use); if (!i || !ITEMS[i.k].seats) continue; used.add(i.k); const k = i.k === 'ga-tau' ? 'tau' + g.seat : i.id + '.' + g.seat; assert.ok(!seats.has(k), 'hai người một ghế: ' + k); assert.ok(g.seat < ITEMS[i.k].seats); seats.add(k); } } if (z.hour > 23.5) assert.equal(z.guests.length, 0, 'nửa đêm còn khách'); }
  assert.equal(used.size, 6, [...used].join()); assert.ok(train);
});

test('đường ray khép kín, mỗi kiểu khách có hình người và bấm khách được xu', () => {
  for (let p = 0; p < TRACK; p += 0.5) { const a = trackAt(p), b = trackAt(p + 0.5); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.51); }
  const meta = JSON.parse(readFileSync(new URL('../public/vuon-thu/thu/thu.json', import.meta.url))), z = fresh();
  for (const [k, d] of Object.entries(GUESTS)) { for (const w of d.who.flat()) assert.ok(w === null || meta[w], w); const L = z.party(k), c = z.s.coins; assert.ok(L.length); assert.ok(z.tip(L[0]) > 0); assert.ok(z.s.coins > c); }
});

test('nhiệm vụ đầu tiên trả thưởng, lưu và nạp lại giữ nguyên', () => {
  const z = fresh(); z.layPath([[24, 26], [25, 26], [26, 26], [27, 26], [28, 26]], 'gach'); const c = z.s.coins; z.tick(1.1);
  assert.equal(z.s.mission, 1); assert.ok(z.s.coins >= c + MISSIONS[0].r);
  const w = Zoo.load(z.save()); assert.deepEqual(w.s, z.s); assert.equal(Zoo.load('{hỏng'), null);
});
