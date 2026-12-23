// Luật chơi, vòng lặp và giao diện của Bể Cá Vui Vãi.
'use strict';
const $ = (id) => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const fmt = (n) => Math.round(n).toLocaleString('vi-VN');

/* ---------- số liệu ---------- */
const COINS = { bac: 15, vang: 35, chau: 100, ngoc: 150, kc: 260, lixi: 120 };
const FISH = {
  chep: { name: 'Cá Chép', price: 100, hunger: 34, speed: 78, r: 24, info: 'Ăn no thì lớn dần: cá con, cá nhỡ nhả xu bạc, cá lớn nhả xu vàng, rồi hoá rồng nhả ngọc.' },
  noc: { name: 'Cá Nóc', price: 350, hunger: 40, speed: 62, r: 28, info: 'Nhả ngọc trai. Gặp quái thì phồng lên, quái cắn vào là đau điếng.' },
  mu: { name: 'Cá Mú', price: 1000, hunger: 55, speed: 88, r: 40, info: 'Nhả kim cương. Không ăn viên thức ăn, chỉ ăn cá chép con.' },
};
const GROW = [3, 9, 24]; // điểm ăn để lên cá nhỡ, cá lớn, hoá rồng
const DROP = [null, ['bac', 10], ['vang', 10], ['ngoc', 14]];
const FOES = {
  muc: { name: 'Mực Tham Ăn', hp: 100, speed: 62, r: 46, mouth: [0, 18], prize: ['kc'] },
  map: { name: 'Cá Mập Răng Sún', hp: 240, speed: 74, r: 56, mouth: [52, 6], prize: ['kc', 'kc'] },
  luon: { name: 'Lươn Điện', hp: 330, speed: 86, r: 50, mouth: [68, 4], prize: ['kc', 'kc'] },
  bachtuoc: { name: 'Bạch Tuộc Chúa', hp: 760, speed: 58, r: 72, mouth: [0, 20], prize: ['kc', 'kc', 'kc', 'kc'] },
};
const PETS = {
  cua: { name: 'Cua Thu Ngân', info: 'Chạy dưới đáy bể, tự gom xu rơi xuống cát.' },
  tom: { name: 'Tôm Đầu Bếp', info: 'Thấy cá đói thì tự thả thức ăn miễn phí.' },
  rua: { name: 'Rùa Gươm', info: 'Cụ rùa vác gươm, quái vào là lao ra chém.' },
  sua: { name: 'Sứa Đèn Lồng', info: 'Toả sáng dịu êm, cá lâu đói hơn.' },
  ngua: { name: 'Cá Ngựa May Mắn', info: 'Thỉnh thoảng phát bao lì xì.' },
};
const LEVELS = [
  { name: 'Hồ Sen', bg: 'sen', key: 400, shop: ['chep', 'ngon', 'nhieu', 'khoa'], foes: ['muc'], first: 100, gap: 80, pet: 'cua', intro: 'Chạm vào nước để thả thức ăn, chạm vào xu để nhặt. Mua đủ 3 chìa khoá để mở rương báu.' },
  { name: 'Vịnh Đá', bg: 'vinh', key: 900, shop: ['chep', 'noc', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['muc', 'map'], first: 80, gap: 70, pet: 'tom', intro: 'Có thêm Cá Nóc và súng bong bóng. Coi chừng cá mập.' },
  { name: 'Rạn San Hô', bg: 'sanho', key: 2000, shop: ['chep', 'noc', 'mu', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['map', 'muc', 'map'], first: 75, gap: 66, pet: 'rua', intro: 'Có thêm Cá Mú, nhả kim cương nhưng chỉ ăn cá chép con.' },
  { name: 'Tàu Đắm', bg: 'tau', key: 3500, shop: ['chep', 'noc', 'mu', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['luon', 'map', 'luon'], first: 70, gap: 62, pet: 'sua', intro: 'Lươn Điện đang phát sáng thì bắn không ăn thua. Chờ nó tắt rồi hãy bắn.' },
  { name: 'Thuỷ Cung', bg: 'cung', key: 6000, shop: ['chep', 'noc', 'mu', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['map', 'luon', 'bachtuoc'], first: 70, gap: 60, pet: 'ngua', intro: 'Bạch Tuộc Chúa canh giữ rương cuối cùng. Nâng súng trước khi nó tới.' },
  { name: 'Bể tự do', bg: 'dem', key: 0, shop: ['chep', 'noc', 'mu', 'ngon', 'nhieu', 'sung'], foes: ['muc', 'map', 'luon', 'bachtuoc'], first: 90, gap: 65, free: true, intro: 'Không có rương, nuôi được bao lâu thì nuôi. Quái mỗi lúc một mạnh.' },
];
const UP = {
  ngon: { name: 'Thức ăn', price: [200, 500], val: [1, 2, 3] },
  nhieu: { name: 'Số viên', price: [120, 250, 450, 800], val: [2, 4, 6, 8, 11] },
  sung: { name: 'Súng', price: [300, 800, 1800, 3500], val: [10, 18, 30, 48, 75] },
};
const FOOD_PRICE = 3, FREE_FROM = 2; // bể tự do mở sau khi qua màn 2

/* ---------- lưu tiến trình ---------- */
const KEY = 'bcvv-save';
const store = { v: 1, un: 0, pets: [], best: {}, run: null, sound: true };
try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) Object.assign(store, j); } catch (e) { /* chế độ riêng tư */ }
function save() {
  store.run = G && G.state === 'play' ? snapshot() : null;
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* bỏ qua */ }
}
function snapshot() {
  const { lv, coins, up, keys, t, nextFoe, wave, earned } = G;
  return { lv, coins: coins + G.drops.reduce((s, d) => s + COINS[d.kind], 0), up, keys, t, nextFoe: Math.max(nextFoe, 20), wave, earned,
    fish: G.fish.filter((f) => !f.dead).map(({ kind, stage, v, food, hunger }) => ({ kind, stage, v, food, hunger })) };
}

/* ---------- khung hình ---------- */
let S = 1, W = 800, H = 600, floor = 500, top0 = 70, dpr = 1, maxDpr = 2, bg = null, bgName = '';
function resize() {
  const w = innerWidth, h = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, maxDpr);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  S = clamp(Math.sqrt(w * h) / 720, 0.6, 1.7);
  W = w / S; H = h / S;
  const bar = $('bar').hidden ? 40 : $('bar').offsetHeight + 6;
  floor = H - bar / S - 16;
  top0 = ($('hud').hidden ? 20 : 66) / S;
  bg = null;
  if (G) for (const o of [...G.fish, ...G.drops, ...G.pets, ...G.foes]) { o.x = clamp(o.x, 20, W - 20); o.y = Math.min(o.y, floor); }
}
function background(name) {
  if (bg && bgName === name) return bg;
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; bgName = name;
  const c = bg.getContext('2d'); c.scale(S * dpr, S * dpr); paintScene(c, W, H, floor, name);
  return bg;
}

/* ---------- ván chơi ---------- */
let G = null, paused = false;
const fx = [];
function newGame(lv, run) {
  const L = LEVELS[lv];
  G = { lv, L, state: 'play', coins: run ? run.coins : 200, shown: 0, up: run ? run.up : { ngon: 0, nhieu: 0, sung: 0 }, keys: run ? run.keys : 0,
    fish: [], food: [], drops: [], foes: [], pets: [], t: run ? run.t : 0, nextFoe: run ? run.nextFoe : L.first, warned: false, wave: run ? run.wave : 0,
    earned: run ? run.earned : 0, chest: 0, end: 0, hint: 0, ink: 0, shake: 0 };
  fx.length = 0;
  if (run) run.fish.forEach((f) => addFish(f.kind, f)); else { addFish('chep'); addFish('chep'); }
  store.pets.forEach((k) => addPet(k));
  G.shown = G.coins;
}
function addFish(kind, from) {
  const f = { kind, stage: 0, v: Math.floor(rand(0, 4)), food: 0, hunger: rand(0.7, 0.85), x: rand(W * 0.15, W * 0.85), y: from ? rand(top0 + 60, floor - 80) : top0 - 10,
    vx: rand(-20, 20), vy: from ? 0 : 160, face: Math.random() < 0.5 ? -1 : 1, t: rand(0, 9), tx: 0, ty: 0, think: 0, drop: rand(5, 10), open: 0, happy: 0, pop: 0, puff: 0, ...from };
  G.fish.push(f); return f;
}
function addPet(kind) { G.pets.push({ kind, x: rand(W * 0.2, W * 0.8), y: kind === 'cua' ? floor - 12 : rand(top0 + 80, floor - 90), vx: 0, vy: 0, face: 1, t: rand(0, 9), cd: 6, tx: W / 2, ty: H / 2, think: 0, hit: 0 }); }
const live = () => G.fish.filter((f) => !f.dead);
const radius = (f) => (f.kind === 'chep' ? FISH.chep.r * CARP_SIZE[f.stage] : FISH[f.kind].r);
const eatsPellet = (f) => f.kind !== 'mu';

function burst(x, y, n, col, sp = 120, kind = 'dot') { for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(sp * 0.3, sp); fx.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.4, 0.9), max: 0.9, r: rand(2, 5), col }); } }
function text(x, y, s, col = '#fff', size = 20) { fx.push({ kind: 'text', x: clamp(x, 50, W - 50), y: Math.max(y, top0 + 20), vx: 0, vy: -46, life: 1.2, max: 1.2, s, col, size }); }
function bubble(x, y, r = rand(2, 6)) { fx.push({ kind: 'bubble', x, y, vx: 0, vy: -rand(40, 80), life: 9, max: 9, r, w: rand(0, 6) }); }

function dropCoin(x, y, kind) { G.drops.push({ kind, x: clamp(x, 18, W - 18), y, vy: 20, t: rand(0, 3), rest: 0 }); }
function collect(d) {
  d.gone = true; const v = COINS[d.kind]; G.coins += v; G.earned += v;
  fx.push({ kind: 'fly', x: d.x, y: d.y, sx: d.x, sy: d.y, life: 0.45, max: 0.45, coin: d.kind, vx: 0, vy: 0 });
  text(d.x, d.y - 14, '+' + v, d.kind === 'bac' ? '#ffffff' : '#ffe65c', v >= 100 ? 26 : 20);
  Sound.play(v >= 100 ? 'gem' : 'coin');
}

function tap(x, y) {
  if (!G || G.state !== 'play' || paused) return;
  const hit = G.foes.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + 20 / S);
  if (hit) return shoot(hit, x, y);
  const near = G.drops.filter((d) => !d.gone).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (near && Math.hypot(near.x - x, near.y - y) < Math.max(30, 28 / S)) return collect(near);
  if (G.foes.length) { fx.push({ kind: 'shot', x, y, vx: 0, vy: 0, life: 0.2, max: 0.2, lv: G.up.sung }); Sound.play('miss'); return; }
  feed(x, y);
}
function feed(x, y) {
  if (G.food.filter((f) => !f.free).length >= UP.nhieu.val[G.up.nhieu]) {
    if (G.shop0 !== 1) { G.shop0 = 1; toast('Mỗi lúc chỉ thả được ' + UP.nhieu.val[G.up.nhieu] + ' viên. Mua thêm ở nút Số viên.'); }
    Sound.play('no'); return;
  }
  if (G.coins >= FOOD_PRICE) G.coins -= FOOD_PRICE; // hết sạch xu thì được cho không, khỏi kẹt ván
  G.food.push({ x, y: clamp(y, top0, floor - 20), q: G.up.ngon, t: rand(0, 6), rest: 0 });
  burst(x, y, 4, '#ffffff', 50); Sound.play('feed');
}
function shoot(q, x, y) {
  fx.push({ kind: 'shot', x, y, vx: 0, vy: 0, life: 0.28, max: 0.28, lv: G.up.sung });
  if (q.glow) { text(x, y - 20, 'Trơ trơ!', '#fff27a', 20); Sound.play('zap'); return; }
  hurt(q, UP.sung.val[G.up.sung], q.x - x, q.y - y); Sound.play('shoot');
}
function hurt(q, dmg, dx, dy) {
  if (q.hp <= 0) return;
  const l = Math.hypot(dx, dy) || 1, k = q.kind === 'bachtuoc' ? 45 : 95;
  q.vx += (dx / l) * k; q.vy += (dy / l) * k; q.hp -= dmg; q.flash = 0.09;
  text(q.x + rand(-20, 20), q.y - q.r, '-' + dmg, '#ff9d8a', 18);
  if (q.kind === 'muc' && !q.inked && q.hp < q.max / 2) { q.inked = true; G.ink = 3.2; text(q.x, q.y - 60, 'Phụt mực!', '#e3bcff', 24); }
  if (q.hp <= 0) {
    G.shake = 0.35; burst(q.x, q.y, 34, '#fff', 260); burst(q.x, q.y, 18, '#ffd23e', 200, 'star'); for (let i = 0; i < 14; i++) bubble(q.x + rand(-40, 40), q.y + rand(-30, 30));
    FOES[q.kind].prize.forEach((p) => dropCoin(q.x + rand(-45, 45), q.y + rand(-20, 20), p));
    text(q.x, q.y - 30, 'Đuổi được rồi!', '#fff', 26); Sound.play('boom');
  }
}

function buy(id) {
  if (!G || G.state !== 'play' || paused) return;
  const p = price(id);
  if (p == null) return;
  if (G.coins < p) { Sound.play('no'); const b = $('buy-' + id); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
  G.coins -= p;
  if (FISH[id]) { const f = addFish(id); for (let i = 0; i < 8; i++) bubble(f.x + rand(-14, 14), f.y + rand(10, 50)); Sound.play('buy'); }
  else if (id === 'khoa') {
    G.keys++; Sound.play('key'); burst(chestX(), floor - 30, 22, '#ffd23e', 180, 'star');
    if (G.keys === 3) { G.state = 'won'; G.end = 0; $('toast').classList.remove('on'); G.foes.forEach((q) => { q.hp = 0; }); }
    else toast('Mở được ổ khoá thứ ' + G.keys + ', còn ' + (3 - G.keys) + ' ổ nữa.');
  } else { G.up[id]++; Sound.play('grow'); toast({ ngon: 'Thức ăn ngon hơn, cá no lâu và mau lớn.', nhieu: 'Giờ thả được ' + UP.nhieu.val[G.up.nhieu] + ' viên cùng lúc.', sung: 'Súng mạnh hơn: mỗi phát ' + UP.sung.val[G.up.sung] + ' sát thương.' }[id]); }
  hud(); save();
}
function price(id) {
  if (FISH[id]) return FISH[id].price;
  if (id === 'khoa') return G.keys < 3 ? G.L.key : null;
  return UP[id].price[G.up[id]] ?? null;
}
const chestX = () => W - 62;

function steer(o, tx, ty, sp, acc, dt) {
  const dx = tx - o.x, dy = ty - o.y, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 30);
  o.vx += ((dx / l) * sp * k - o.vx) * Math.min(1, acc * dt); o.vy += ((dy / l) * sp * k - o.vy) * Math.min(1, acc * dt);
}
function move(o, dt, m = 26) {
  o.x += o.vx * dt; o.y += o.vy * dt;
  if (o.x < m) { o.x = m; o.vx = Math.abs(o.vx) * 0.4; } if (o.x > W - m) { o.x = W - m; o.vx = -Math.abs(o.vx) * 0.4; }
  o.y = clamp(o.y, Math.min(top0 - 10, floor - 40), floor - m * 0.7);
  if (Math.abs(o.vx) > 9) o.face += (Math.sign(o.vx) - o.face) * Math.min(1, dt * 9);
}
function wander(o, dt, sp, hi = floor - 40) {
  o.think -= dt;
  if (o.think <= 0) { o.think = rand(1.6, 4.5); o.tx = rand(40, W - 40); o.ty = clamp(o.y + rand(-150, 150), top0 + 30, hi); }
  steer(o, o.tx, o.ty, sp, 1.6, dt);
}
function nearest(o, list) { let b = null, d = 1e9; for (const q of list) { const k = dist(o, q); if (k < d) { d = k; b = q; } } return b; }

function updateFish(f, dt) {
  const F = FISH[f.kind], foe = nearest(f, G.foes), r = radius(f);
  f.t += dt * (5 + Math.hypot(f.vx, f.vy) * 0.055); f.pop = Math.max(0, f.pop - dt * 2); f.happy -= dt;
  if (f.dead) { f.dead += dt; f.vx *= 0.97; f.x += f.vx * dt; f.y += (top0 + 4 - f.y) * dt * 0.5; if (f.dead > 4) f.gone = true; return; }
  f.hunger -= dt / F.hunger * (G.foes.length ? 0.4 : 1) * (store.pets.includes('sua') ? 0.75 : 1);
  if (f.hunger <= 0) { f.dead = 0.01; Sound.play('die'); text(f.x, f.y - 20, 'Đói quá...', '#ffd0c8', 20); return; }
  const hungry = f.hunger < 0.62;
  let goal = null;
  if (foe && dist(f, foe) < foe.r + 150 && f.kind !== 'noc') {
    steer(f, f.x + (f.x - foe.x) * 2, clamp(f.y + (f.y - foe.y) * 2, top0 + 20, floor - 30), F.speed * 1.35, 3, dt); f.scared = 0.4;
  } else {
    f.scared = Math.max(0, (f.scared || 0) - dt);
    if (hungry) goal = nearest(f, eatsPellet(f) ? G.food : G.fish.filter((q) => q.kind === 'chep' && q.stage === 0 && !q.dead && !q.gone && q.y > top0 + 20));
    if (goal) steer(f, goal.x, goal.y, F.speed * (f.hunger < 0.3 ? 2.1 : 1.75), 5, dt); else wander(f, dt, F.speed * (hungry ? 0.85 : 0.6));
  }
  f.open += ((goal && dist(f, goal) < 80 ? 1 : 0) - f.open) * Math.min(1, dt * 10);
  if (goal && dist(f, goal) < r + 8) {
    goal.gone = true; f.happy = 1; f.open = 0; Sound.play('eat');
    if (f.kind === 'mu') { f.hunger = 1; burst(goal.x, goal.y, 10, '#ffb03a', 90); text(f.x, f.y - 34, 'Ngoàm!', '#fff', 22); }
    else {
      f.hunger = Math.min(1, f.hunger + 0.5 + goal.q * 0.12); f.food += UP.ngon.val[goal.q];
      if (f.kind === 'chep' && f.stage < 3 && f.food >= GROW[f.stage]) {
        f.stage++; f.pop = 1; f.drop = 3; const drg = f.stage === 3;
        burst(f.x, f.y, drg ? 30 : 12, '#ffe65c', drg ? 220 : 130, 'star'); Sound.play(drg ? 'dragon' : 'grow');
        text(f.x, f.y - 40, drg ? 'Hoá rồng!' : 'Lớn rồi!', '#ffe65c', drg ? 30 : 20);
      }
    }
  }
  f.puff += ((f.kind === 'noc' && foe ? 1 : 0) - f.puff) * Math.min(1, dt * 4);
  const d = f.kind === 'chep' ? DROP[f.stage] : f.kind === 'noc' ? ['chau', 14] : ['kc', 16];
  if (d && f.hunger > 0.25) { f.drop -= dt; if (f.drop <= 0) { f.drop = d[1] * rand(0.85, 1.15); dropCoin(f.x, f.y + r * 0.6, d[0]); } }
  if (Math.random() < dt * 0.12) bubble(f.x + Math.sign(f.face) * r, f.y);
  move(f, dt, r);
}
function updateFoe(q, dt) {
  const F = FOES[q.kind]; q.t += dt * 4; q.flash = Math.max(0, q.flash - dt); q.chew = Math.max(0, q.chew - dt); q.clock += dt;
  if (q.hp <= 0) { q.gone = true; return; }
  if (q.kind === 'luon') { const g = q.clock % 5.2 > 3.6; if (g && !q.glow) Sound.play('zap'); q.glow = g ? 1 : 0; }
  const prey = live(), soft = prey.filter((f) => f.kind !== 'noc'), aim = nearest(q, soft.length ? soft : prey);
  const dash = q.kind === 'map' && q.clock % 4.5 > 3.5 ? 2.3 : q.glow ? 1.5 : 1;
  if (q.chew > 0) steer(q, q.x, q.y, 0, 2, dt); else if (aim) steer(q, aim.x, aim.y, F.speed * dash, 1.8, dt); else wander(q, dt, F.speed);
  q.open += ((q.chew > 0 ? 0.5 + 0.5 * Math.sin(q.clock * 14) : aim && dist(q, aim) < q.r + 70 ? 1 : 0) - q.open) * Math.min(1, dt * 12);
  move(q, dt, 40);
  if (q.chew > 0) return;
  const mx = q.x + F.mouth[0] * Math.sign(q.face), my = q.y + F.mouth[1];
  for (const f of prey) {
    if (Math.hypot(f.x - mx, f.y - my) > radius(f) * 0.7 + (q.kind === 'bachtuoc' ? 42 : 26)) continue;
    if (f.kind === 'noc') { q.chew = 1; hurt(q, 30, q.x - f.x, q.y - f.y); text(f.x, f.y - 44, 'Ái gai!', '#fff', 22); Sound.play('chomp'); }
    else { f.gone = true; q.chew = q.kind === 'bachtuoc' ? 1.8 : 2.4; burst(f.x, f.y, 14, '#ffb03a', 150); text(f.x, f.y - 30, 'Ngoạm!', '#ff9d8a', 26); Sound.play('chomp'); G.shake = 0.2; }
    break;
  }
}
function updatePet(p, dt) {
  p.t += dt * 4; p.cd -= dt; p.hit = Math.max(0, p.hit - dt * 3);
  if (p.kind === 'cua') {
    const d = nearest(p, G.drops.filter((q) => q.y > floor - 60)); p.y = floor - 12;
    const tx = d ? d.x : p.tx; if (!d) { p.think -= dt; if (p.think < 0) { p.think = rand(2, 5); p.tx = rand(40, W - 40); } }
    const dx = tx - p.x; p.x += clamp(dx, -1, 1) * Math.min(Math.abs(dx), (d ? 105 : 40) * dt); if (Math.abs(dx) > 3) p.t += dt * 6;
    if (d && Math.abs(dx) < 22) collect(d);
  } else if (p.kind === 'tom') {
    const h = G.foes.length ? null : live().filter((f) => eatsPellet(f) && f.hunger < 0.5).sort((a, b) => a.hunger - b.hunger)[0];
    if (h) steer(p, h.x, Math.max(top0 + 30, h.y - 80), 90, 2, dt); else wander(p, dt, 40);
    move(p, dt);
    if (h && p.cd <= 0 && dist(p, h) < 190) { p.cd = 6; G.food.push({ x: p.x + 14 * Math.sign(p.face), y: p.y + 14, q: G.up.ngon, t: 0, rest: 0, free: true }); Sound.play('feed'); }
  } else if (p.kind === 'rua') {
    const q = nearest(p, G.foes);
    if (q) { steer(p, q.x, q.y, p.cd > 0 ? 40 : 210, 3, dt); if (p.cd <= 0 && dist(p, q) < q.r + 40) { p.cd = 1.1; p.hit = 1; if (!q.glow) hurt(q, 16 + G.lv * 5, q.x - p.x, q.y - p.y); Sound.play('shoot'); p.vx *= -1; } } else wander(p, dt, 34);
    move(p, dt, 36);
  } else {
    wander(p, dt, 32); move(p, dt, 36);
    if (p.kind === 'ngua' && p.cd <= 0) { p.cd = rand(22, 30); dropCoin(p.x, p.y, 'lixi'); Sound.play('grow'); }
  }
}
function spawnFoe() {
  const L = G.L; let kinds = [L.foes[G.wave % L.foes.length]];
  if (G.lv >= 3 && G.wave >= 3 && G.wave % 3 === 0) kinds.push('muc');
  if (L.free && G.wave >= 6) kinds.push(L.foes[(G.wave + 1) % 3]);
  const k = L.free ? 0.7 + G.wave * 0.14 + G.wave * G.wave * 0.02 : 1 + Math.min(G.wave, 8) * 0.07;
  kinds.forEach((kind, i) => {
    const side = (G.wave + i) % 2 ? -1 : 1, hp = Math.round(FOES[kind].hp * k);
    G.foes.push({ kind, x: side > 0 ? -50 : W + 50, y: rand(top0 + 90, floor - 120), vx: side * 160, vy: 0, face: side, hp, max: hp, r: FOES[kind].r, t: 0, clock: 0, chew: 0.8, open: 0, flash: 0, glow: 0, tx: 0, ty: 0, think: 0 });
    toast(FOES[kind].name + ' tới! Chạm liên tục vào nó để đuổi.');
  });
  G.wave++; G.warned = false; G.nextFoe = L.gap * rand(0.9, 1.15);
}
const HINTS = [
  [() => G.t > 0.6, 'Cá đói rồi. Chạm vào nước để thả thức ăn.'],
  [() => G.drops.length > 0, 'Cá nhả xu kìa, chạm vào xu để nhặt.'],
  [() => G.coins >= 100 && G.t > 25 && live().length < 5, 'Đủ xu rồi, mua thêm Cá Chép ở thanh dưới.'],
  [() => G.coins >= G.L.key, 'Đủ xu mua Chìa khoá. Mua 3 cái để mở rương.'],
];
function update(dt) {
  for (const p of fx) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'bubble') { p.x += Math.sin(p.life * 3 + p.w) * 12 * dt; if (p.y < 0) p.life = 0; } else if (p.kind !== 'text') { p.vx *= 1 - 2 * dt; p.vy *= 1 - 2 * dt; } }
  for (let i = fx.length; i--;) if (fx[i].life <= 0) fx.splice(i, 1);
  if (!G) return;
  G.ink = Math.max(0, G.ink - dt); G.shake = Math.max(0, G.shake - dt);
  if (G.state === 'play') {
    G.t += dt;
    if (!G.foes.length) {
      G.nextFoe -= dt;
      if (G.nextFoe < 7 && !G.warned) { G.warned = true; Sound.play('warn'); }
      if (G.nextFoe <= 0) spawnFoe();
    }
    if (G.lv === 0 && G.keys === 0 && G.hint < HINTS.length && HINTS[G.hint][0]()) toast(HINTS[G.hint++][1], 5);
  }
  for (const f of G.food) { f.t += dt * 1.6; if (f.y < floor - 6) f.y += 42 * dt; else if ((f.rest += dt) > 1.6) f.gone = true; f.x += Math.sin(f.t * 2) * 8 * dt; }
  G.fish.slice().forEach((f) => { if (!f.gone) updateFish(f, dt); });
  G.foes.forEach((q) => updateFoe(q, dt));
  G.pets.forEach((p) => updatePet(p, dt));
  for (const d of G.drops) { d.t += dt; if (d.y < floor - 10) d.y += (d.vy = Math.min(62, d.vy + 60 * dt)) * dt; else if ((d.rest += dt) > 7) d.gone = true; }
  for (const k of ['food', 'fish', 'foes', 'drops']) G[k] = G[k].filter((o) => !o.gone);
  Sound.danger = G.foes.length > 0;
  if (G.state === 'play' && !G.fish.length && G.coins + G.drops.reduce((s, d) => s + COINS[d.kind], 0) < 100) { G.state = 'lost'; G.end = 0; Sound.play('lose'); }
  if (G.state === 'won') { G.chest = Math.min(1, G.chest + dt); if (Math.random() < dt * 14) burst(chestX() + rand(-20, 20), floor - 50, 2, '#ffd23e', 160, 'star'); }
  if (G.state === 'won' || G.state === 'lost') { G.end += dt; if (G.end > (G.state === 'won' ? 2.2 : 1.4)) finish(G.state === 'won'); }
}

/* ---------- vẽ ---------- */
function flip(c, o, k = 1) { const f = Math.abs(o.face) < 0.15 ? 0.15 * (Math.sign(o.face) || 1) : o.face; c.scale(f * k, k); }
function mood(f) { return f.scared > 0 ? 'scared' : f.happy > 0 ? 'happy' : f.hunger < 0.3 ? 'sad' : f.hunger < 0.62 ? 'hungry' : 'ok'; }
function drawFish(c, f) {
  c.save(); c.translate(f.x, f.y);
  const pop = 1 + Math.sin(f.pop * Math.PI) * 0.35;
  flip(c, f, pop);
  if (f.dead) { c.globalAlpha = clamp(4 - f.dead, 0, 1); c.scale(1, -1); } else c.rotate(clamp(f.vy / 260, -0.4, 0.4));
  const o = { t: f.t * (f.dead ? 0.1 : 1), v: f.v, stage: f.stage, mood: f.dead ? 'sad' : mood(f), open: f.open, puff: f.puff, sick: f.dead ? 1 : clamp((0.3 - f.hunger) / 0.25, 0, 1) };
  (f.kind === 'chep' ? drawCarp : f.kind === 'noc' ? drawPuffer : drawGrouper)(c, o);
  c.restore();
  if (!f.dead && f.hunger < 0.3) { // bong bóng nghĩ tới đồ ăn
    const r = radius(f), y = f.y - r - 20 - (f.kind === 'mu' ? 14 : 0), x = f.x + 12;
    dot(c, x - 11, y + 15, 2.6, '#fff', 1.4); dot(c, x, y, 12, '#fff', 2);
    c.save(); c.translate(x, y); if (f.kind === 'mu') { c.scale(0.45, 0.45); drawCarp(c, { stage: 0, v: 0, t: 0, mood: 'ok' }); } else drawFood(c, G.up.ngon, 0.4); c.restore();
  }
}
let demo = null, clock = 0;
function render() {
  const c = ctx, name = G ? G.L.bg : 'sen', T = THEMES[name], k = S * dpr;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(background(name), 0, 0);
  const sh = G && G.shake > 0 ? G.shake * 16 : 0;
  c.setTransform(k, 0, 0, k, rand(-sh, sh) * k, rand(-sh, sh) * k);
  // tia nắng
  c.fillStyle = T.ray;
  for (let i = 0; i < 4; i++) { const x = W * (0.12 + i * 0.26) + Math.sin(clock * 0.25 + i * 2) * 40, w = 30 + i * 9; c.globalAlpha = 0.07 + 0.04 * Math.sin(clock * 0.6 + i); c.beginPath(); c.moveTo(x, -10); c.lineTo(x + w, -10); c.lineTo(x + w * 2.4 - 130, floor); c.lineTo(x - 170, floor); c.fill(); }
  c.globalAlpha = 1;
  paintWeeds(c, W, floor, T, clock, false);
  const o = G || demo;
  if (o) {
    if (G && !G.L.free) { c.save(); c.translate(chestX(), floor + 8); drawChest(c, G.keys, G.chest); if (G.state === 'won') { const kid = G.L.pet, e = Math.min(1, G.end / 1.2); c.translate(-20 * e, -40 - 110 * e); c.scale(0.3 + 1.2 * e, 0.3 + 1.2 * e); PET_ART[kid](c, { t: clock * 4 }); } c.restore(); }
    for (const p of o.pets) if (p.kind !== 'cua') { c.save(); c.translate(p.x, p.y); flip(c, p); PET_ART[p.kind](c, p); c.restore(); }
    for (const f of o.fish) drawFish(c, f);
    for (const f of o.food) { c.save(); c.translate(f.x, f.y); drawFood(c, f.q, f.t); c.restore(); }
    for (const p of o.pets) if (p.kind === 'cua') { c.save(); c.translate(p.x, p.y); drawCrab(c, p); c.restore(); }
    for (const q of o.foes) {
      c.save(); c.translate(q.x, q.y); flip(c, q); if (q.kind !== 'muc' && q.kind !== 'bachtuoc') c.rotate(clamp(q.vy / 400, -0.3, 0.3)); FOE_ART[q.kind](c, { t: q.t, open: q.open, flash: q.flash > 0, glow: q.glow }); c.restore();
      const w = 80, y = q.y - q.r - (q.kind === 'bachtuoc' ? 54 : 34); shape(c, '#43201c', () => c.roundRect(q.x - w / 2, y, w, 10, 5), 3); if (q.hp > 0) { c.fillStyle = '#ff5a4a'; c.beginPath(); c.roundRect(q.x - w / 2, y, Math.max(8, w * q.hp / q.max), 10, 5); c.fill(); }
    }
    for (const d of o.drops) { if (d.rest > 5 && Math.floor(d.rest * 8) % 2) continue; c.save(); c.translate(d.x, d.y); drawCoin(c, d.kind, d.t); c.restore(); }
  }
  paintWeeds(c, W, floor, T, clock, true);
  if (G && G.ink > 0) { c.fillStyle = '#241038'; c.globalAlpha = Math.min(0.72, G.ink * 0.5); for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(W * ((i * 0.37 + 0.15) % 1), top0 + (floor - top0) * ((i * 0.23 + 0.2) % 1), 70 + (i % 3) * 26 + Math.sin(clock * 2 + i) * 6, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  for (const p of fx) {
    const a = clamp(p.life / p.max * 2, 0, 1); c.globalAlpha = a;
    if (p.kind === 'dot') dot(c, p.x, p.y, p.r, p.col);
    else if (p.kind === 'star') { c.fillStyle = p.col; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.r * 0.8 : p.r * 2.2, q = i * TAU / 8 + p.life * 3; c.lineTo(p.x + Math.cos(q) * r, p.y + Math.sin(q) * r); } c.fill(); }
    else if (p.kind === 'bubble') { c.globalAlpha = 0.75; c.lineWidth = 1.6; c.strokeStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.stroke(); dot(c, p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.25, '#fff'); }
    else if (p.kind === 'shot') { const e = 1 - p.life / p.max, r = (16 + p.lv * 7) * (0.5 + e); c.lineWidth = 5 * (1 - e) + 1; c.strokeStyle = ['#d8f7ff', '#c8ffd8', '#ffe6a0', '#ffc2ae', '#eccbff'][p.lv]; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.stroke(); for (let i = 0; i < 6; i++) dot(c, p.x + Math.cos(i * 1.05) * r * 1.3, p.y + Math.sin(i * 1.05) * r * 1.3, 4 * (1 - e) + 1, c.strokeStyle); }
    else if (p.kind === 'fly') { const e = 1 - p.life / p.max, q = e * e; c.globalAlpha = 1; c.save(); c.translate(p.sx + (34 / S - p.sx) * q, p.sy + (30 / S - p.sy) * q); c.scale(1 - q * 0.4, 1 - q * 0.4); drawCoin(c, p.coin, 0); c.restore(); }
    else { c.font = '800 ' + p.size + 'px "Baloo 2",system-ui,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(p.s, p.x, p.y); c.fillStyle = p.col; c.fillText(p.s, p.x, p.y); }
  }
  c.globalAlpha = 1;
  if (G && G.state === 'play' && G.nextFoe < 7 && !G.foes.length) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 0.25 + 0.2 * Math.sin(clock * 9); c.strokeStyle = '#ff3b2f'; c.lineWidth = 18; c.strokeRect(0, 0, innerWidth, innerHeight); c.globalAlpha = 1; }
}

/* ---------- giao diện ---------- */
const ICON = {
  chep: (c) => { c.scale(0.86, 0.86); drawCarp(c, { stage: 1, v: 0, t: 0.6, mood: 'ok' }); }, noc: (c) => { c.scale(0.72, 0.72); drawPuffer(c, { t: 0.6, mood: 'ok' }); }, mu: (c) => { c.scale(0.46, 0.46); drawGrouper(c, { t: 0.6, mood: 'ok' }); },
  ngon: (c) => { c.scale(1.7, 1.7); drawFood(c, Math.min(2, (G ? G.up.ngon : 0) + 1), 0.3); },
  nhieu: (c) => { c.scale(1.2, 1.2); for (const [x, y] of [[-9, 5], [8, 7], [0, -7]]) { c.save(); c.translate(x, y); drawFood(c, G ? G.up.ngon : 0, x); c.restore(); } },
  sung: (c) => { c.translate(-3, -1); c.scale(0.95, 0.95); drawGun(c, Math.min(4, (G ? G.up.sung : 0) + 1)); }, khoa: (c) => { c.translate(-2, 2); drawKey(c); },
};
function paintIcon(el, fn, box = 60) { const n = Math.round(el.clientWidth * 2) || 88; el.width = el.height = n; const c = el.getContext('2d'); c.translate(n / 2, n / 2); c.scale(n / box, n / box); fn(c); }
function buildBar() {
  const names = { chep: 'Cá Chép', noc: 'Cá Nóc', mu: 'Cá Mú', khoa: 'Chìa khoá' };
  $('bar').innerHTML = G.L.shop.map((id) => `<button id="buy-${id}" class="${id === 'khoa' ? 'key' : FISH[id] ? 'fish' : ''}"><canvas></canvas><span>${names[id] || UP[id].name}</span><b></b></button>`).join('');
  for (const id of G.L.shop) $('buy-' + id).onclick = () => buy(id);
  G.icons = '';
}
let lastHud = '';
function hud() {
  if (!G) return;
  const sig = Math.round(G.shown) + '|' + G.L.shop.map((id) => { const p = price(id); return p == null ? 'x' : G.coins >= p ? p : -p; }).join() + G.keys;
  if (sig === lastHud) return; lastHud = sig;
  $('coins').textContent = fmt(G.shown);
  for (const id of G.L.shop) {
    const b = $('buy-' + id), p = price(id); if (!b) return;
    b.classList.toggle('poor', p != null && G.coins < p); b.classList.toggle('max', p == null);
    b.lastChild.textContent = p == null ? 'Tối đa' : id === 'khoa' ? fmt(p) + ' · ' + G.keys + '/3' : fmt(p);
  }
  const ic = JSON.stringify(G.up); if (ic !== G.icons) { G.icons = ic; for (const id of G.L.shop) paintIcon($('buy-' + id).firstChild, ICON[id]); }
}
let toastT = 0;
function toast(s, sec = 3.4) { $('toast').textContent = s; $('toast').classList.add('on'); toastT = sec; }

function sheet(html, cls = '') { $('sheet').className = cls; $('card').innerHTML = html; $('sheet').hidden = false; $('card').scrollTop = 0; $('card').querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { Sound.init(); Sound.play('click'); act(b.dataset.a, b); }; }); }
function closeSheet() { $('sheet').hidden = true; }
function icons(map) { for (const [id, fn, box] of map) paintIcon($(id), fn, box); }

function home() {
  G = null; paused = false; Sound.danger = false; lastHud = ''; $('toast').classList.remove('on');
  $('bar').hidden = $('hud').hidden = true; closeSheet(); $('home').hidden = false;
  $('cont').hidden = !store.run; if (store.run) $('cont').textContent = 'Chơi tiếp: ' + LEVELS[store.run.lv].name;
  $('cont').onclick = () => { Sound.init(); play(store.run.lv, store.run); };
  resize();
  const mk = (kind, stage, v, x, y) => ({ kind, stage, v, x: W * x, y: H * y, vx: 20, vy: 0, face: x < 0.5 ? 1 : -1, t: x * 9, hunger: 1, open: 0, happy: 0, pop: 0, puff: 0, tx: W * x, ty: H * y, think: rand(0, 2) });
  demo = { fish: [mk('mu', 0, 0, 0.8, 0.82), mk('noc', 0, 0, 0.16, 0.76), mk('chep', 1, 1, 0.75, 0.13), mk('chep', 2, 1, 0.2, 0.15), mk('chep', 0, 3, 0.5, 0.88), mk('chep', 3, 0, 0.42, 0.74)], pets: [], food: [], drops: [], foes: [] };
}
function play(lv, run) {
  newGame(lv, run); $('home').hidden = true; closeSheet(); $('hud').hidden = $('bar').hidden = false; $('lvname').textContent = G.L.name;
  buildBar(); lastHud = ''; resize(); paused = false;
  G.pets.forEach((p) => { if (p.kind === 'cua') p.y = floor - 12; }); G.fish.forEach((f) => { f.y = run ? rand(top0 + 60, floor - 60) : rand(top0 + 60, floor * 0.6); f.vy = 0; });
  hud(); save();
  if (!run) { paused = true; sheet(`<h2>${lv < 5 ? 'Màn ' + (lv + 1) + ': ' : ''}${G.L.name}</h2><p>${G.L.intro}</p><button class="big" data-a="go">Bắt đầu nuôi</button>`); }
}
function openMap() {
  const T = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  sheet(`<h2>Chọn bể</h2><div class="map">${LEVELS.map((L, i) => { const ok = L.free ? store.un >= FREE_FROM : i <= store.un, b = store.best[i];
    return `<button data-a="lv" data-i="${i}" ${ok ? '' : 'disabled'}><canvas id="m${i}"></canvas><b>${L.free ? '' : i + 1 + '. '}${L.name}</b><small>${!ok ? (L.free ? 'Mở sau khi qua màn 2' : 'Qua màn ' + i + ' để mở') : b ? (L.free ? 'Kỷ lục ' + fmt(b) + ' xu' : 'Nhanh nhất ' + T(b)) : 'Chưa chơi xong'}</small></button>`; }).join('')}</div><button data-a="close">Quay lại</button>`, 'wide');
  LEVELS.forEach((L, i) => { const el = $('m' + i); el.width = 320; el.height = 180; const c = el.getContext('2d'); c.scale(0.4, 0.4); paintScene(c, 800, 450, 380, L.bg); });
}
function help() {
  const foe = (k, s, dx = 0) => ['h-' + k, (c) => { c.translate(dx, 0); FOE_ART[k](c, { t: 1 }); }, s];
  const li = (id, n, d) => `<li><canvas id="h-${id}"></canvas><div><b>${n}</b>${d}</div></li>`;
  sheet(`<h2>Cách chơi</h2><ul>${li('ngon', 'Cho ăn', `Chạm vào nước, mỗi viên ${FOOD_PRICE} xu. Cá xanh xao, mếu máo là sắp chết đói.`)}${Object.entries(FISH).map(([k, f]) => li(k, f.name, f.info)).join('')}${li('khoa', 'Chìa khoá', 'Mua đủ 3 chìa để mở rương, qua màn và có thêm bạn đồng hành.')}</ul>
  <h3>Quái biển</h3><p>Chạm liên tục vào quái để bắn. Trong lúc có quái thì không cho ăn được.</p><ul>${li('muc', FOES.muc.name, 'Sắp thua thì phụt mực che bể.')}${li('map', FOES.map.name, 'Lâu lâu lao một cú rất nhanh.')}${li('luon', FOES.luon.name, 'Đang phát sáng thì không bắn được.')}${li('bachtuoc', FOES.bachtuoc.name, 'Trùm cuối, rất trâu.')}</ul>
  <h3>Bạn đồng hành</h3><ul>${Object.entries(PETS).map(([k, p]) => li(k, p.name, p.info + (store.pets.includes(k) ? '' : ' (chưa có)'))).join('')}</ul><button class="big" data-a="close">Đã hiểu</button>`, 'wide');
  icons([['h-ngon', ICON.ngon], ['h-chep', ICON.chep], ['h-noc', ICON.noc], ['h-mu', ICON.mu], ['h-khoa', ICON.khoa], foe('muc', 160), foe('map', 170), foe('luon', 200, 18), foe('bachtuoc', 220), ...Object.keys(PETS).map((k) => ['h-' + k, (c) => PET_ART[k](c, { t: 1 }), 104])]);
}
function pauseMenu() {
  if (!G || G.state !== 'play') return; paused = true; save();
  sheet(`<h2>Tạm dừng</h2><button class="big" data-a="go">Chơi tiếp</button><button data-a="help">Cách chơi</button><button data-a="again">Chơi lại màn này</button><button data-a="home">Về màn hình chính</button>`);
}
function finish(won) {
  const { lv, L, t, earned } = G; paused = true; G.state = 'done';
  if (won) {
    const isNew = !store.pets.includes(L.pet); if (isNew) store.pets.push(L.pet);
    store.un = Math.max(store.un, lv + 1); store.best[lv] = Math.min(store.best[lv] || 1e9, Math.round(t)); save(); Sound.play('win');
    const p = PETS[L.pet], last = lv === 4;
    sheet(`<h2>${last ? 'Phá đảo rồi!' : 'Mở được rương!'}</h2><canvas id="prize"></canvas><h3>${isNew ? 'Bạn mới: ' : ''}${p.name}</h3><p>${p.info}</p><button class="big" data-a="lv" data-i="${lv + 1}">${last ? 'Chơi Bể tự do' : 'Sang màn ' + (lv + 2)}</button><button data-a="home">Về màn hình chính</button>`, 'win');
    icons([['prize', (c) => PET_ART[L.pet](c, { t: 1 }), 112]]);
  } else {
    let rec = false; if (L.free && earned > (store.best[lv] || 0)) { store.best[lv] = Math.round(earned); rec = true; } save();
    sheet(`<h2>Bể trống trơn rồi</h2><p>${L.free ? `Bạn kiếm được ${fmt(earned)} xu${rec ? ', kỷ lục mới!' : '. Kỷ lục là ' + fmt(store.best[lv]) + ' xu.'}` : 'Nhớ cho cá ăn đều và để dành ít xu phòng khi quái tới.'}</p><button class="big" data-a="again">Nuôi lại từ đầu</button><button data-a="home">Về màn hình chính</button>`);
  }
}
function act(a, b) {
  if (a === 'go') { closeSheet(); paused = false; }
  else if (a === 'close') { if (G) pauseMenu(); else closeSheet(); }
  else if (a === 'help') help();
  else if (a === 'map') openMap();
  else if (a === 'home') { save(); home(); }
  else if (a === 'again') play(G.lv);
  else if (a === 'lv') play(+b.dataset.i);
}
function soundIcon() { document.querySelectorAll('.snd').forEach((b) => { b.classList.toggle('off', !Sound.on); b.setAttribute('aria-pressed', Sound.on); }); }

/* ---------- vào ván ---------- */
document.querySelectorAll('.snd').forEach((b) => { b.onclick = () => { Sound.init(); Sound.on = store.sound = !Sound.on; soundIcon(); save(); }; });
Sound.on = store.sound; soundIcon();
$('pause').onclick = pauseMenu;
document.querySelectorAll('#home [data-a]').forEach((b) => { b.onclick = () => { Sound.init(); Sound.play('click'); act(b.dataset.a, b); }; });
if (!location.pathname.includes('/nuoi-ca')) $('back').hidden = true; // bản chạy ngoài trang danh mục thì không có đường về
let down = false;
const at = (e) => [e.clientX / S, e.clientY / S];
cv.addEventListener('pointerdown', (e) => { Sound.init(); down = true; tap(...at(e)); });
cv.addEventListener('pointermove', (e) => { // giữ tay quét ngang để gom xu
  if (!down || !G || paused || G.state !== 'play') return; const [x, y] = at(e);
  for (const d of G.drops) if (!d.gone && Math.hypot(d.x - x, d.y - y) < 26 / S) collect(d);
});
addEventListener('pointerup', () => { down = false; }); addEventListener('pointercancel', () => { down = false; });
addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'p') { if (!paused) pauseMenu(); else if (G && G.state === 'play') act('go'); } });
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!paused) pauseMenu(); Sound.suspend(); } else Sound.resume(); });
addEventListener('pagehide', () => { if (G) save(); });
setInterval(() => { if (G && !paused && G.state === 'play') save(); }, 5000);

let last = 0, slow = 0;
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; clock += dt;
  if (raw > 0.026 && raw < 0.2) { if (++slow > 120 && maxDpr > 1) { maxDpr = maxDpr > 1.5 ? 1.5 : 1; slow = 0; resize(); } } else slow = Math.max(0, slow - 1); // máy yếu thì giảm độ nét
  if (!paused) update(dt);
  if (!G && demo) { demo.fish.forEach((f) => { f.t += dt * 7; wander(f, dt, 34); move(f, dt, 40); }); if (Math.random() < dt * 1.5) bubble(rand(0, W), floor); }
  if (G) { G.shown += (G.coins - G.shown) * Math.min(1, dt * 12); if (Math.abs(G.coins - G.shown) < 0.6) G.shown = G.coins; hud(); }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  render(); requestAnimationFrame(frame);
}
home(); requestAnimationFrame(frame);
if (document.fonts) document.fonts.ready.then(resize);
