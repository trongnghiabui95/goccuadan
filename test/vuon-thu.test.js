import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startServer } from '../server/index.js';
import { Zoo } from '../public/vuon-thu/js/sim.js';
import { SPECIES, MISSIONS, GATE, BIOMES } from '../public/vuon-thu/js/data.js';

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
  assert.equal(z.layPath([[24, 30], [25, 30], [22, 30]], 'da'), null); // ô thứ ba đã là đường
  assert.equal(z.s.coins, c - 40);
  assert.ok(z.undo()); assert.equal(z.s.coins, c); assert.equal(z.isPath(24, 30), false);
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

test('đói và bẩn làm thú buồn, người chăm tự lo', () => {
  const z = fresh(), h = z.s.habitats[0]; h.food = 5; h.clean = 5; assert.ok(z.joy(h).v < 40);
  z.s.keepers = 1; z.tick(0.1); assert.ok(z.joy(h).v > 90);
});

test('thú vui có đủ đực cái thì sinh con', () => {
  const z = fresh(); z.s.keepers = 1; run(z, 60 * 40, 0.5); assert.ok(z.s.stats.births > 0);
});

test('nhiệm vụ đầu tiên trả thưởng, lưu và nạp lại giữ nguyên', () => {
  const z = fresh(); z.layPath([[24, 30], [25, 30], [26, 30], [27, 30], [28, 30]], 'gach'); const c = z.s.coins; z.tick(1.1);
  assert.equal(z.s.mission, 1); assert.ok(z.s.coins >= c + MISSIONS[0].r);
  const w = Zoo.load(z.save()); assert.deepEqual(w.s, z.s); assert.equal(Zoo.load('{hỏng'), null);
});
