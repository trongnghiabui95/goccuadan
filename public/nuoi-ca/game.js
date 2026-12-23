// Luật chơi, vòng lặp và giao diện của Bể Cá Vui Vãi.
'use strict';
const $ = (id) => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const fmt = (n) => Math.round(n).toLocaleString('vi-VN');

/* ---------- số liệu ---------- */
const COINS = { bac: 15, vang: 35, chau: 100, ngoc: 150, kc: 260, lixi: 120, ruby: 480, sao: 40 };
const FISH = {
  chep: { name: 'Cá Chép', price: 100, hunger: 34, speed: 78, r: 24, info: 'Ăn no thì lớn dần: cá con, cá nhỡ nhả xu bạc, cá lớn nhả xu vàng, rồi hoá rồng nhả ngọc.' },
  noc: { name: 'Cá Nóc', price: 350, hunger: 40, speed: 62, r: 28, info: 'Nhả ngọc trai. Gặp quái thì phồng lên, quái cắn vào là đau điếng.' },
  mu: { name: 'Cá Mú', price: 1000, hunger: 55, speed: 88, r: 40, info: 'Nhả kim cương. Không ăn viên thức ăn, chỉ ăn cá chép con.' },
  me: { name: 'Cá Mẹ', price: 250, hunger: 36, speed: 55, r: 30, info: 'Lâu lâu đẻ một cá chép con miễn phí.' },
  kiem: { name: 'Cá Kiếm', price: 900, hunger: 40, speed: 95, r: 32, info: 'Nhả xu vàng. Quái tới thì xông vào đâm.' },
  sao: { name: 'Sao Biển', price: 500, hunger: 1, speed: 0, r: 26, info: 'Nằm trên cát, không cần ăn. Thả ngôi sao nổi lên, chạm để lấy xu hoặc để dành cho Cá Đuối.' },
  duoi: { name: 'Cá Đuối', price: 2200, hunger: 60, speed: 80, r: 36, info: 'Nhả hồng ngọc, đắt nhất bể. Chỉ ăn ngôi sao của Sao Biển.' },
};
const MAX_FISH = 30;
const DROP_OF = { noc: ['chau', 14], mu: ['kc', 16], me: ['bac', 12], kiem: ['vang', 10], duoi: ['ruby', 15], sao: ['sao', 13] };
const GROW = [3, 9, 24]; // điểm ăn để lên cá nhỡ, cá lớn, hoá rồng
const DROP = [null, ['bac', 10], ['vang', 10], ['ngoc', 14]];
const FOES = {
  muc: { name: 'Mực Tham Ăn', hp: 100, speed: 62, r: 46, mouth: [0, 18], prize: ['kc'] },
  map: { name: 'Cá Mập Răng Sún', hp: 240, speed: 74, r: 56, mouth: [52, 6], prize: ['kc', 'kc'] },
  luon: { name: 'Lươn Điện', hp: 330, speed: 86, r: 50, mouth: [68, 4], prize: ['kc', 'kc'] },
  bachtuoc: { name: 'Bạch Tuộc Chúa', hp: 760, speed: 58, r: 72, mouth: [0, 20], prize: ['kc', 'kc', 'kc', 'kc'] },
  longden: { name: 'Cá Lồng Đèn', hp: 620, speed: 70, r: 56, mouth: [40, 14], prize: ['kc', 'ruby'] },
  suadoc: { name: 'Sứa Độc', hp: 520, speed: 64, r: 50, mouth: [0, 14], prize: ['kc', 'kc'] },
  thuongluong: { name: 'Thuồng Luồng', hp: 2400, speed: 66, r: 74, mouth: [88, 14], prize: ['ruby', 'ruby', 'ruby', 'kc', 'kc'] },
};
const SKILLS = {
  mua: { name: 'Mưa mồi', from: 1, cd: 55, info: 'Rải 10 viên thức ăn miễn phí khắp bể.' },
  bang: { name: 'Đóng băng', from: 2, cd: 45, info: 'Quái đứng im 5 giây và ăn đòn đau gấp rưỡi.' },
  hut: { name: 'Nam châm', from: 3, cd: 40, info: 'Hút hết xu và ngọc trong bể.' },
};
const PETS = {
  cua: { name: 'Cua Thu Ngân', info: 'Chạy dưới đáy bể, tự gom xu rơi xuống cát.' },
  tom: { name: 'Tôm Đầu Bếp', info: 'Thấy cá đói thì tự thả thức ăn miễn phí.' },
  rua: { name: 'Rùa Gươm', info: 'Cụ rùa vác gươm, quái vào là lao ra chém.' },
  sua: { name: 'Sứa Đèn Lồng', info: 'Toả sáng dịu êm, cá lâu đói hơn.' },
  ngua: { name: 'Cá Ngựa May Mắn', info: 'Thỉnh thoảng phát bao lì xì.' },
  heo: { name: 'Cá Heo Xiếc', info: 'Tung bóng một cái, xu bạc hoá xu vàng, xu vàng hoá ngọc trai.' },
  canhcut: { name: 'Cánh Cụt Thợ Lặn', info: 'Bơi khắp bể nhặt đồ đang rơi.' },
  rong: { name: 'Rồng Con', info: 'Quái tới là phun lửa phụ bạn.' },
};
const LEVELS = [
  { name: 'Hồ Sen', bg: 'sen', key: 400, shop: ['chep', 'ngon', 'nhieu', 'khoa'], foes: ['muc'], first: 100, gap: 80, pet: 'cua', intro: 'Chạm vào nước để thả thức ăn, chạm vào xu để nhặt. Mua đủ 3 chìa khoá để mở rương báu.' },
  { name: 'Vịnh Đá', bg: 'vinh', key: 900, shop: ['chep', 'me', 'noc', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['muc', 'map'], first: 80, gap: 70, pet: 'tom', intro: 'Có thêm Cá Mẹ, Cá Nóc, súng bong bóng và kỹ năng Mưa mồi. Coi chừng cá mập.' },
  { name: 'Rạn San Hô', bg: 'sanho', key: 2000, shop: ['chep', 'me', 'noc', 'mu', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['map', 'muc', 'map'], first: 75, gap: 66, pet: 'rua', intro: 'Có thêm Cá Mú, nhả kim cương nhưng chỉ ăn cá chép con. Kỹ năng mới: Đóng băng.' },
  { name: 'Tàu Đắm', bg: 'tau', key: 3500, shop: ['chep', 'me', 'noc', 'mu', 'kiem', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['luon', 'map', 'luon'], first: 70, gap: 62, pet: 'sua', intro: 'Lươn Điện đang phát sáng thì bắn không ăn thua. Chờ nó tắt rồi hãy bắn. Có thêm Cá Kiếm và Nam châm.' },
  { name: 'Thuỷ Cung', bg: 'cung', key: 6000, shop: ['chep', 'me', 'noc', 'mu', 'kiem', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['map', 'luon', 'bachtuoc'], first: 70, gap: 60, pet: 'ngua', intro: 'Bạch Tuộc Chúa canh giữ rương ở đây. Nâng súng trước khi nó tới.' },
  { name: 'Hang Pha Lê', bg: 'phale', key: 8000, shop: ['chep', 'me', 'noc', 'mu', 'kiem', 'sao', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['longden', 'luon', 'map'], first: 65, gap: 58, pet: 'heo', intro: 'Cá Lồng Đèn tới là bể tối om, nhìn theo ánh đèn của nó mà bắn. Có thêm Sao Biển.' },
  { name: 'Biển Băng', bg: 'bang', key: 11000, shop: ['chep', 'me', 'noc', 'mu', 'kiem', 'sao', 'duoi', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['suadoc', 'longden', 'bachtuoc'], first: 65, gap: 56, pet: 'canhcut', intro: 'Sứa Độc bị bắn hạ sẽ tách làm ba con nhỏ. Có thêm Cá Đuối nhả hồng ngọc.' },
  { name: 'Núi Lửa', bg: 'lua', key: 15000, shop: ['chep', 'me', 'noc', 'mu', 'kiem', 'sao', 'duoi', 'ngon', 'nhieu', 'sung', 'khoa'], foes: ['suadoc', 'longden', 'bachtuoc', 'thuongluong'], first: 60, gap: 54, pet: 'rong', intro: 'Hang ổ của Thuồng Luồng. Nó phun cầu lửa, chạm vào cầu lửa để dập.' },
  { name: 'Bể tự do', bg: 'dem', key: 0, shop: ['chep', 'me', 'noc', 'mu', 'kiem', 'sao', 'duoi', 'ngon', 'nhieu', 'sung'], foes: ['muc', 'map', 'luon', 'suadoc', 'bachtuoc', 'longden', 'thuongluong'], first: 90, gap: 65, free: true, intro: 'Không có rương, nuôi được bao lâu thì nuôi. Quái mỗi lúc một mạnh.' },
];
const UP = {
  ngon: { name: 'Thức ăn', price: [200, 500], val: [1, 2, 3] },
  nhieu: { name: 'Số viên', price: [120, 250, 450, 800], val: [2, 4, 6, 8, 11] },
  sung: { name: 'Súng', price: [300, 800, 1800, 3500], val: [10, 18, 30, 50, 80] },
};
const FOOD_PRICE = 3, FREE_FROM = 2; // bể tự do mở sau khi qua màn 2

/* ---------- lưu tiến trình ---------- */
const KEY = 'bcvv-save';
const FREE = LEVELS.length - 1;
const store = { v: 2, un: 0, pets: [], best: {}, run: null, sound: true, look: '3d', shells: 0, perk: {}, own: [], on: [], stat: {}, done: [], gift: { d: '', n: 0 } };
try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && (j.v === 1 || j.v === 2)) {
  if (j.v === 1) { if (j.run && j.run.lv === 5) j.run.lv = FREE; if (j.best && j.best[5]) { j.best[FREE] = j.best[5]; delete j.best[5]; } j.v = 2; } // bản đầu để bể tự do ở số 5
  Object.assign(store, j);
} } catch (e) { /* chế độ riêng tư */ }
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
let S = 1, W = 800, H = 600, floor = 500, top0 = 70, dpr = 1, maxDpr = 2, bg = null, front = null, bgName = '';
function resize() {
  const w = innerWidth, h = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, maxDpr);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  S = clamp(Math.sqrt(w * h) / 720, 0.6, 1.7);
  W = w / S; H = h / S;
  const bar = $('bar').hidden ? 40 : $('bar').offsetHeight + 6;
  floor = H - bar / S - 16;
  top0 = ($('hud').hidden ? 20 : 74) / S;
  bg = front = null; sprites.clear(); spritePx = 0;
  if (view3) view3.resize();
  if (G) for (const o of [...G.fish, ...G.drops, ...G.pets, ...G.foes]) { o.x = clamp(o.x, 20, W - 20); o.y = Math.min(o.y, floor); }
}
function background(name) {
  if (bg && bgName === name) return bg;
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; bgName = name;
  const c = bg.getContext('2d'); c.scale(S * dpr, S * dpr); paintScene(c, W, H, floor, name); front = paintFront(W, H, floor, name);
  return bg;
}

/* ---------- ván chơi ---------- */
let G = null, paused = false;
const fx = [];
function newGame(lv, run) {
  const L = LEVELS[lv];
  G = { lv, L, state: 'play', coins: run ? run.coins : 200 + perk('von') * 100, shown: 0, up: run ? run.up : { ngon: 0, nhieu: 0, sung: perk('sung') && L.shop.includes('sung') ? 1 : 0 }, keys: run ? run.keys : 0,
    fish: [], food: [], drops: [], foes: [], pets: [], t: run ? run.t : 0, nextFoe: run ? run.nextFoe : L.first, warned: false, wave: run ? run.wave : 0,
    earned: run ? run.earned : 0, chest: 0, end: 0, hint: 0, ink: 0, shake: 0, dark: 0, shots: [], combo: 0, comboT: 0, cd: { mua: 0, bang: 0, hut: 0 } };
  fx.length = 0;
  if (run) run.fish.forEach((f) => addFish(f.kind, f)); else { addFish('chep'); addFish('chep'); }
  store.pets.forEach((k) => addPet(k));
  G.shown = G.coins;
}
function addFish(kind, from) {
  const f = { kind, stage: 0, v: Math.floor(rand(0, 4)), food: 0, hunger: rand(0.7, 0.85), x: rand(W * 0.15, W * 0.85), y: from ? rand(top0 + 60, floor - 80) : top0 - 10,
    vx: rand(-20, 20), vy: from ? 0 : 160, face: Math.random() < 0.5 ? -1 : 1, t: rand(0, 9), tx: 0, ty: 0, think: 0, drop: rand(5, 10), open: 0, happy: 0, pop: 0, puff: 0, birth: rand(14, 20), cd: 0, ...from };
  if (kind === 'sao') f.y = floor - 16;
  G.fish.push(f); return f;
}
function addPet(kind) { G.pets.push({ kind, x: rand(W * 0.2, W * 0.8), y: kind === 'cua' ? floor - 12 : rand(top0 + 80, floor - 90), vx: 0, vy: 0, face: 1, t: rand(0, 9), cd: 6, tx: W / 2, ty: H / 2, think: 0, hit: 0 }); }
const live = () => G.fish.filter((f) => !f.dead);
const radius = (f) => (f.kind === 'chep' ? FISH.chep.r * CARP_SIZE[f.stage] : FISH[f.kind].r);
const eatsPellet = (f) => !['mu', 'duoi', 'sao'].includes(f.kind);
const swimmers = () => live().filter((f) => f.kind !== 'sao');

function burst(x, y, n, col, sp = 120, kind = 'dot') { for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(sp * 0.3, sp); fx.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.4, 0.9), max: 0.9, r: rand(2, 5), col }); } }
function text(x, y, s, col = '#fff', size = 20) { fx.push({ kind: 'text', x: clamp(x, 50, W - 50), y: Math.max(y, top0 + 20), vx: 0, vy: -46, life: 1.2, max: 1.2, s, col, size }); }
function bubble(x, y, r = rand(2, 6)) { fx.push({ kind: 'bubble', x, y, vx: 0, vy: -rand(40, 80), life: 9, max: 9, r, w: rand(0, 6) }); }

function dropCoin(x, y, kind) { G.drops.push({ kind, x: clamp(x, 18, W - 18), y, vy: 20, t: rand(0, 3), rest: 0 }); }
function collect(d, hand) {
  if (d.gone) return;
  d.gone = true; const v = COINS[d.kind]; G.coins += v; G.earned += v; bump('xu', v);
  if (hand) {
    G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 1.6; best('combo', G.combo);
    if (G.combo % 5 === 0) { const b = G.combo * 3 - 5; G.coins += b; G.earned += b; text(d.x, d.y - 44, 'Liền tay ×' + G.combo + '  +' + b, '#8dffb0', 26); Sound.play('grow'); }
  }
  fx.push({ kind: 'fly', x: d.x, y: d.y, sx: d.x, sy: d.y, life: 0.45, max: 0.45, coin: d.kind, vx: 0, vy: 0 });
  text(d.x, d.y - 14, '+' + v, d.kind === 'bac' ? '#ffffff' : '#ffe65c', v >= 100 ? 26 : 20);
  Sound.play(v >= 100 ? 'gem' : 'coin');
}

function tap(x, y) {
  if (!G || G.state !== 'play' || paused) return;
  const hit = G.foes.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + 20 / S);
  const ball = G.shots.find((b) => Math.hypot(b.x - x, b.y - y) < 30 + 12 / S);
  if (ball) { ball.gone = true; burst(ball.x, ball.y, 12, '#cfd6e6', 120); Sound.play('shoot'); return; }
  if (hit) return shoot(hit, x, y);
  const near = G.drops.filter((d) => !d.gone).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  if (near && Math.hypot(near.x - x, near.y - y) < Math.max(30, 28 / S)) return collect(near, true);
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
  if (q.frozen > 0) dmg = Math.round(dmg * 1.5);
  const l = Math.hypot(dx, dy) || 1, k = q.kind === 'bachtuoc' || q.kind === 'thuongluong' ? 40 : 95;
  q.vx += (dx / l) * k; q.vy += (dy / l) * k; q.hp -= dmg; q.flash = 0.09;
  text(q.x + rand(-20, 20), q.y - q.r, '-' + dmg, '#ff9d8a', 18);
  if (q.kind === 'muc' && !q.inked && q.hp < q.max / 2) { q.inked = true; G.ink = 3.2; text(q.x, q.y - 60, 'Phụt mực!', '#e3bcff', 24); }
  if (q.hp <= 0) {
    if (q.size < 1) { burst(q.x, q.y, 14, '#c6ff6b', 160); Sound.play('boom'); return; }
    bump('quai'); const won = { bachtuoc: 3, thuongluong: 5 }[q.kind] || 1; store.shells += won; text(q.x, q.y - 64, '+' + won + ' vỏ sò', '#ffb3d6', 22);
    if (q.kind === 'suadoc') for (const s of [-1, 0, 1]) G.foes.push({ ...makeFoe('suadoc', q.max * 0.22, q.x + s * 40, q.y, s || 1), size: 0.55, r: 32, vx: s * 190, vy: s ? -40 : 120 });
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
  if (FISH[id] && live().length >= MAX_FISH) { Sound.play('no'); toast('Bể chật rồi, tối đa ' + MAX_FISH + ' con.'); return; }
  G.coins -= p;
  if (FISH[id]) { bump('mua'); const f = addFish(id); for (let i = 0; i < 8; i++) bubble(f.x + rand(-14, 14), f.y + rand(10, 50)); Sound.play('buy'); }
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
  if (f.kind === 'sao') {
    f.t += dt * 3; f.x = clamp(f.x, 30, W - 120); f.y = floor - 16; f.drop -= dt;
    if (f.drop <= 0) { f.drop = DROP_OF.sao[1] * rand(0.85, 1.15); G.drops.push({ kind: 'sao', x: f.x, y: f.y - 20, vy: 0, t: 0, rest: 0 }); f.pop = 1; }
    return;
  }
  if (f.dead) { f.dead += dt; f.vx *= 0.97; f.x += f.vx * dt; f.y += (top0 + 4 - f.y) * dt * 0.5; if (f.dead > 4) f.gone = true; return; }
  f.hunger -= dt / F.hunger * (G.foes.length ? 0.4 : 1) * (store.pets.includes('sua') ? 0.75 : 1) * (1 - perk('no') * 0.08);
  f.cd -= dt;
  if (f.hunger <= 0) { f.dead = 0.01; Sound.play('die'); text(f.x, f.y - 20, 'Đói quá...', '#ffd0c8', 20); return; }
  const hungry = f.hunger < 0.62;
  let goal = null;
  if (foe && f.kind === 'kiem') {
    steer(f, foe.x, foe.y, f.cd > 0 ? -F.speed : 260, 4, dt);
    if (f.cd <= 0 && dist(f, foe) < foe.r + 34) { f.cd = 1.6; if (!foe.glow) hurt(foe, 9 + G.lv * 3, foe.x - f.x, foe.y - f.y); Sound.play('shoot'); }
  } else if (foe && dist(f, foe) < foe.r + 150 && f.kind !== 'noc') {
    steer(f, f.x + (f.x - foe.x) * 2, clamp(f.y + (f.y - foe.y) * 2, top0 + 20, floor - 30), F.speed * 1.35, 3, dt); f.scared = 0.4;
  } else {
    f.scared = Math.max(0, (f.scared || 0) - dt);
    if (hungry) goal = nearest(f, eatsPellet(f) ? G.food : f.kind === 'duoi' ? G.drops.filter((d) => d.kind === 'sao' && !d.gone) : G.fish.filter((q) => q.kind === 'chep' && q.stage === 0 && !q.dead && !q.gone && q.y > top0 + 20));
    if (goal) steer(f, goal.x, goal.y, F.speed * (f.hunger < 0.3 ? 2.1 : 1.75), 5, dt); else wander(f, dt, F.speed * (hungry ? 0.85 : 0.6));
  }
  f.open += ((goal && dist(f, goal) < 80 ? 1 : 0) - f.open) * Math.min(1, dt * 10);
  if (goal && dist(f, goal) < r + 8) {
    goal.gone = true; f.happy = 1; f.open = 0; Sound.play('eat'); bump('no');
    if (f.kind === 'mu') { f.hunger = 1; burst(goal.x, goal.y, 10, '#ffb03a', 90); text(f.x, f.y - 34, 'Ngoàm!', '#fff', 22); }
    else if (f.kind === 'duoi') { f.hunger = Math.min(1, f.hunger + 0.6); burst(goal.x, goal.y, 10, '#ffe14d', 120, 'star'); }
    else {
      f.hunger = Math.min(1, f.hunger + 0.5 + goal.q * 0.12); f.food += UP.ngon.val[goal.q];
      if (f.kind === 'chep' && f.stage < 3 && f.food >= GROW[f.stage]) {
        f.stage++; f.pop = 1; f.drop = 3; const drg = f.stage === 3; if (drg) bump('rong');
        burst(f.x, f.y, drg ? 30 : 12, '#ffe65c', drg ? 220 : 130, 'star'); Sound.play(drg ? 'dragon' : 'grow');
        text(f.x, f.y - 40, drg ? 'Hoá rồng!' : 'Lớn rồi!', '#ffe65c', drg ? 30 : 20);
      }
    }
  }
  f.puff += ((f.kind === 'noc' && foe ? 1 : 0) - f.puff) * Math.min(1, dt * 4);
  if (f.kind === 'me' && f.hunger > 0.3 && !foe && (f.birth -= dt) <= 0) {
    f.birth = rand(20, 26);
    if (live().length < MAX_FISH && live().filter((q) => q.kind === 'chep').length < 14) { addFish('chep', { x: f.x, y: f.y + 24, vy: 30 }); f.pop = 1; f.happy = 1.2; text(f.x, f.y - 40, 'Có em bé!', '#ffb3d6', 22); burst(f.x, f.y + 20, 8, '#ffb3d6', 80); Sound.play('grow'); }
  }
  if (f.kind === 'chep' && f.stage === 3 && Math.random() < dt * 5) fx.push({ kind: 'star', x: f.x - f.face * 30 + rand(-8, 8), y: f.y + rand(-16, 16), vx: -f.vx * 0.2, vy: rand(-8, 14), life: 0.8, max: 0.8, r: rand(1.2, 2.6), col: '#ffe37a' });
  const d = f.kind === 'chep' ? DROP[f.stage] : DROP_OF[f.kind];
  if (d && f.hunger > 0.25) { f.drop -= dt; if (f.drop <= 0) { f.drop = d[1] * rand(0.85, 1.15); dropCoin(f.x, f.y + r * 0.6, d[0]); } }
  if (Math.random() < dt * 0.12) bubble(f.x + Math.sign(f.face) * r, f.y);
  move(f, dt, r);
}
function updateFoe(q, dt) {
  const F = FOES[q.kind], sp = F.speed * (1.25 + Math.min(G.lv, 7) * 0.07); q.t += dt * 4; q.flash = Math.max(0, q.flash - dt); q.chew = Math.max(0, q.chew - dt); q.clock += dt;
  if (q.hp <= 0) { q.gone = true; return; }
  if (q.frozen > 0) { q.frozen -= dt; q.t -= dt * 4; q.clock -= dt; return; }
  if (q.kind === 'luon') { const g = q.clock % 5.2 > 3.6; if (g && !q.glow) Sound.play('zap'); q.glow = g ? 1 : 0; }
  if (q.kind === 'thuongluong' && q.clock > 2 && (q.fire -= dt) <= 0) { // phun ba quả cầu lửa
    q.fire = 4.6; const ps = swimmers(), sx = q.x + 90 * Math.sign(q.face), sy = q.y + 10; Sound.play('fire');
    for (let i = 0; i < 3 && ps.length; i++) { const p = ps[Math.floor(rand(0, ps.length))], a = Math.atan2(p.y - sy, p.x - sx) + (i - 1) * 0.16; G.shots.push({ x: sx, y: sy, vx: Math.cos(a) * 125, vy: Math.sin(a) * 125, t: 0 }); }
  }
  const prey = swimmers(), soft = prey.filter((f) => f.kind !== 'noc'), aim = nearest(q, soft.length ? soft : prey);
  const dash = q.kind === 'map' && q.clock % 4.5 > 3.5 ? 2.3 : q.glow ? 1.5 : 1;
  if (q.chew > 0) steer(q, q.x, q.y, 0, 2, dt); else if (aim) steer(q, aim.x, aim.y, sp * dash, 1.8, dt); else wander(q, dt, F.speed);
  q.open += ((q.chew > 0 ? 0.5 + 0.5 * Math.sin(q.clock * 14) : aim && dist(q, aim) < q.r + 70 ? 1 : 0) - q.open) * Math.min(1, dt * 12);
  move(q, dt, 40);
  if (q.chew > 0) return;
  const mx = q.x + F.mouth[0] * Math.sign(q.face), my = q.y + F.mouth[1];
  for (const f of prey) {
    if (Math.hypot(f.x - mx, f.y - my) > radius(f) * 0.7 + (q.kind === 'bachtuoc' ? 42 : 26)) continue;
    if (f.kind === 'noc') { q.chew = 1; hurt(q, 30, q.x - f.x, q.y - f.y); text(f.x, f.y - 44, 'Ái gai!', '#fff', 22); Sound.play('chomp'); }
    else { f.gone = true; q.chew = (q.kind === 'bachtuoc' ? 1.8 : 2.4) / q.size; burst(f.x, f.y, 14, '#ffb03a', 150); text(f.x, f.y - 30, 'Ngoạm!', '#ff9d8a', 26); Sound.play('chomp'); G.shake = 0.2; }
    break;
  }
}
function updatePet(p, dt) {
  p.t += dt * 4; p.cd -= dt; p.hit = Math.max(0, p.hit - dt * 3);
  if (p.kind === 'cua') {
    const d = nearest(p, G.drops.filter((q) => q.y > floor - 60 && q.kind !== 'sao')); p.y = floor - 12;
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
  } else if (p.kind === 'canhcut') {
    const d = nearest(p, G.drops.filter((q) => q.kind !== 'sao' && q.y > top0 + 20));
    if (d) steer(p, d.x, d.y, 95, 3, dt); else wander(p, dt, 40);
    move(p, dt, 30); if (d && dist(p, d) < 30) collect(d);
  } else if (p.kind === 'rong') {
    const q = nearest(p, G.foes);
    if (q) steer(p, q.x - Math.sign(q.x - p.x) * 150, q.y, 110, 2, dt); else wander(p, dt, 46);
    move(p, dt, 36); if (q) p.face = Math.sign(q.x - p.x) || 1;
    if (q && p.cd <= 0 && dist(p, q) < 260) {
      p.cd = 3; Sound.play('fire'); if (!q.glow) hurt(q, 20 + G.lv * 5, q.x - p.x, q.y - p.y);
      for (let i = 0; i < 22; i++) { const k = rand(0.7, 1.5); fx.push({ kind: 'fire', x: p.x + 30 * p.face, y: p.y, vx: (q.x - p.x) * k * 1.6 + rand(-40, 40), vy: (q.y - p.y) * k * 1.6 + rand(-50, 50), life: rand(0.3, 0.7), max: 0.7, r: rand(6, 14) }); }
    }
  } else {
    wander(p, dt, 32); move(p, dt, 36);
    if (p.kind === 'heo' && p.cd <= 0) {
      const up = { bac: 'vang', vang: 'chau' }, c = G.drops.filter((d) => up[d.kind]).slice(0, 3);
      if (c.length) { p.cd = 12; c.forEach((d) => { d.kind = up[d.kind]; burst(d.x, d.y, 8, '#ffe65c', 90, 'star'); }); Sound.play('gem'); text(p.x, p.y - 50, 'Úm ba la!', '#bfe6ff', 22); }
    }
    if (p.kind === 'ngua' && p.cd <= 0) { p.cd = rand(22, 30); dropCoin(p.x, p.y, 'lixi'); Sound.play('grow'); }
  }
}
function makeFoe(kind, hp, x, y, side) { return { kind, x, y, vx: side * 160, vy: 0, face: side, hp: Math.round(hp), max: Math.round(hp), size: 1, r: FOES[kind].r, t: 0, clock: 0, chew: 0.8, open: 0, flash: 0, glow: 0, frozen: 0, fire: 2, tx: 0, ty: 0, think: 0 }; }
function useSkill(id) {
  if (!G || G.state !== 'play' || paused || G.cd[id] > 0) return;
  if (id === 'bang' && !G.foes.length) { toast('Đóng băng chỉ dùng khi có quái.'); Sound.play('no'); return; }
  if (id === 'hut' && !G.drops.some((d) => d.kind !== 'sao')) { toast('Chưa có xu nào để hút.'); Sound.play('no'); return; }
  G.cd[id] = SKILLS[id].cd * (1 - perk('hoi') * 0.15);
  if (id === 'mua') { for (let i = 0; i < 10; i++) G.food.push({ x: W * (i + 0.5) / 10 + rand(-12, 12), y: top0 + rand(-10, 60), q: G.up.ngon, t: rand(0, 6), rest: 0, free: true }); Sound.play('rain'); }
  else if (id === 'bang') { G.foes.forEach((q) => { q.frozen = 5; burst(q.x, q.y, 20, '#d9f6ff', 200, 'star'); }); G.shots.forEach((b) => { b.gone = true; }); Sound.play('ice'); }
  else { G.drops.forEach((d) => { if (d.kind !== 'sao') collect(d); }); Sound.play('gem'); }
}
function spawnFoe() {
  const L = G.L; let kinds = [L.foes[G.wave % L.foes.length]];
  if (G.lv >= 3 && G.wave >= 3 && G.wave % 3 === 0) kinds.push('muc');
  if (L.free && G.wave >= 6) kinds.push(L.foes[(G.wave + 1) % L.foes.length]);
  const k = L.free ? 0.7 + G.wave * 0.14 + G.wave * G.wave * 0.02 : 1 + Math.min(G.wave, 8) * 0.07 + G.lv * 0.09;
  kinds.forEach((kind, i) => {
    const side = (G.wave + i) % 2 ? -1 : 1;
    G.foes.push(makeFoe(kind, FOES[kind].hp * k, side > 0 ? -50 : W + 50, rand(top0 + 90, floor - 120), side));
    if (!i) toast(kinds.map((q) => FOES[q].name).join(' và ') + ' tới! Chạm liên tục để đuổi.');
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
  G.comboT -= dt; for (const k in G.cd) G.cd[k] = Math.max(0, G.cd[k] - dt);
  G.dark += ((G.foes.some((q) => q.kind === 'longden') ? 1 : 0) - G.dark) * Math.min(1, dt * 1.6);
  for (const b of G.shots) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt; if (b.t > 7 || b.y > floor || b.y < 0 || b.x < -30 || b.x > W + 30) b.gone = true;
    const f = swimmers().find((q) => dist(q, b) < radius(q) + 10);
    if (f && !b.gone) { b.gone = true; burst(b.x, b.y, 14, '#ff9a3c', 150); if (f.kind !== 'noc') { f.hunger = Math.max(0.02, f.hunger - 0.4); f.scared = 1; text(f.x, f.y - 30, 'Nóng!', '#ff9d6a', 22); } Sound.play('chomp'); }
  }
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
  for (const d of G.drops) { d.t += dt; if (d.kind === 'sao') { d.y -= 24 * dt; d.x += Math.sin(d.t * 1.5) * 10 * dt; if (d.y < top0) d.gone = true; } else if (d.y < floor - 10) d.y += (d.vy = Math.min(62, d.vy + 60 * dt)) * dt; else if ((d.rest += dt) > 7 + perk('ben') * 3) d.gone = true; }
  for (const k of ['food', 'fish', 'foes', 'drops', 'shots']) G[k] = G[k].filter((o) => !o.gone);
  Sound.danger = G.foes.length > 0;
  if (G.state === 'play' && !G.fish.some((f) => f.kind !== 'sao') && G.coins + G.drops.reduce((s, d) => s + COINS[d.kind], 0) < 100) { G.state = 'lost'; G.end = 0; Sound.play('lose'); }
  if (G.state === 'won') { G.chest = Math.min(1, G.chest + dt); if (Math.random() < dt * 14) burst(chestX() + rand(-20, 20), floor - 50, 2, '#ffd23e', 160, 'star'); }
  if (G.state === 'won' || G.state === 'lost') { G.end += dt; if (G.end > (G.state === 'won' ? 2.2 : 1.4)) finish(G.state === 'won'); }
}

/* ---------- vẽ ---------- */
function flip(c, o, k = 1) { const f = Math.abs(o.face) < 0.15 ? 0.15 * (Math.sign(o.face) || 1) : o.face; c.scale(f * k, k); }
function mood(f) { return f.scared > 0 ? 'scared' : f.happy > 0 ? 'happy' : f.hunger < 0.3 ? 'sad' : f.hunger < 0.62 ? 'hungry' : 'ok'; }
// Mỗi dáng của con vật chỉ vẽ một lần vào ảnh nhỏ, tô thêm khối sáng tối, rồi dùng lại
const sprites = new Map(); let spritePx = 0;
const EXT = { chep: [72, 58], noc: [60, 58], mu: [78, 54], me: [64, 52], kiem: [90, 54], duoi: [88, 66], sao: [38, 38], pet: [92, 66] };
function shade(c, hw, hh) {
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = grad(c, -hh * 0.6, hh * 0.65, 'rgba(255,255,255,.14)', 'rgba(255,255,255,0)', 'rgba(50,15,95,.32)'); c.fillRect(-hw, -hh, hw * 2, hh * 2);
  c.globalCompositeOperation = 'source-over';
}
function sprite(key, hw, hh, draw) {
  let p = sprites.get(key);
  if (p) { sprites.delete(key); sprites.set(key, p); return p; }
  const k = S * dpr; p = document.createElement('canvas'); p.width = Math.ceil(hw * 2 * k); p.height = Math.ceil(hh * 2 * k); p.hw = hw; p.hh = hh;
  const c = p.getContext('2d'); c.scale(k, k); c.translate(hw, hh); draw(c); shade(c, hw, hh);
  sprites.set(key, p); spritePx += p.width * p.height;
  for (const [q, o] of sprites) { if (spritePx < 14e6 || q === key) break; sprites.delete(q); spritePx -= o.width * o.height; o.width = 0; } // bỏ dáng lâu không dùng
  return p;
}
const PHASES = 8, phase = (t) => ((Math.floor(t / TAU * PHASES) % PHASES) + PHASES) % PHASES;
function warp(c, p, t, amp) { // cắt ảnh thành dải dọc, xô nghiêng từng dải cho lượn liền mạch về phía đuôi
  const n = 7, w = p.hw * 2 / n, sw = p.width / n, y = (i) => Math.sin(t - i * 0.75) * amp * (1 - i / n) ** 2;
  for (let i = 0; i < n; i++) {
    const a = y(i), sx = i * sw, cut = Math.min(sw + 1, p.width - sx);
    c.save(); c.transform(1, (y(i + 1) - a) / w, 0, 1, -p.hw + i * w, a); c.drawImage(p, sx, 0, cut, p.height, 0, -p.hh, w * cut / sw, p.hh * 2); c.restore();
  }
}
function drawFish(c, f) {
  const drg = f.kind === 'chep' && f.stage === 3 && !f.dead;
  if (drg) glow(c, f.x, f.y, 74 + Math.sin(clock * 3) * 5, '255,180,50', 0.75);
  c.save(); c.translate(f.x, f.y);
  flip(c, f, 1 + Math.sin(f.pop * Math.PI) * 0.35);
  if (f.dead) { c.globalAlpha = clamp(4 - f.dead, 0, 1); c.scale(1, -1); } else c.rotate(clamp(f.vy / 260, -0.4, 0.4));
  const md = f.dead ? 'sad' : mood(f), open = Math.round(f.open * 2) / 2, puff = Math.round(f.puff * 4) / 4, sick = f.dead ? 1 : Math.round(clamp((0.3 - f.hunger) / 0.25, 0, 1) * 3) / 3;
  const ph = f.dead ? 0 : phase(f.t), k = f.kind === 'chep' ? CARP_SIZE[f.stage] : 1, [hw, hh] = EXT[f.kind];
  const p = sprite([f.kind, f.stage, f.kind === 'chep' && f.stage < 3 ? f.v % 4 : 0, ph, md, open, puff, sick].join(), hw * k, hh * k, (q) => FISH_ART[f.kind](q, { t: ph / PHASES * TAU, v: f.v, stage: f.stage, mood: md, open, puff, sick }));
  if (f.kind === 'sao') c.drawImage(p, -p.hw, -p.hh, p.hw * 2, p.hh * 2); else warp(c, p, f.t, f.dead ? 0 : (f.kind === 'noc' ? 2 : 6) * k);
  c.restore();
  thought(c, f);
}
function thought(c, f) {
  if (!f.dead && f.kind !== 'sao' && f.hunger < 0.3) { // bong bóng nghĩ tới đồ ăn
    const r = radius(f), y = f.y - r - 20 - (f.kind === 'mu' ? 14 : 0), x = f.x + 12;
    dot(c, x - 11, y + 15, 2.6, '#fff', 1.4); dot(c, x, y, 12, '#fff', 2);
    c.save(); c.translate(x, y); if (f.kind === 'mu') { c.scale(0.45, 0.45); drawCarp(c, { stage: 0, v: 0, t: 0, mood: 'ok' }); } else if (f.kind === 'duoi') { c.scale(0.55, 0.55); drawCoin(c, 'sao', 0); } else drawFood(c, G.up.ngon, 0.4); c.restore();
  }
}
function drawPet(c, p) {
  const ph = phase(p.t), hit = Math.round((p.hit || 0) * 2) / 2, [hw, hh] = EXT.pet;
  if (p.kind === 'sua') glow(c, p.x, p.y, 90, '255,200,90', 0.8);
  c.save(); c.translate(p.x, p.y); if (p.kind !== 'cua') flip(c, p);
  const q = sprite(['pet', p.kind, ph, hit].join(), hw, hh, (k) => PET_ART[p.kind](k, { t: ph / PHASES * TAU, hit }));
  c.drawImage(q, -hw, -hh, hw * 2, hh * 2); c.restore();
}
const stage = document.createElement('canvas');
function drawFoe(c, q) { // quái đổi dáng liên tục nên vẽ lại mỗi khung hình
  const hw = q.kind === 'thuongluong' ? 190 : 116, hh = 118, k = S * dpr, w = Math.ceil(hw * 2 * k), h = Math.ceil(hh * 2 * k);
  stage.width = w; stage.height = h; const s = stage.getContext('2d'); s.scale(k, k); s.translate(hw, hh);
  FOE_ART[q.kind](s, { t: q.t, open: q.open, flash: q.flash > 0, glow: q.glow }); shade(s, hw, hh);
  if (q.frozen > 0) { s.globalCompositeOperation = 'source-atop'; s.fillStyle = 'rgba(150,225,255,.62)'; s.fillRect(-hw, -hh, hw * 2, hh * 2); s.globalCompositeOperation = 'source-over'; }
  if (q.glow) glow(c, q.x, q.y, 150, '255,240,110', 0.8);
  c.save(); c.translate(q.x, q.y); flip(c, q, q.size); if (!['muc', 'bachtuoc', 'suadoc'].includes(q.kind)) c.rotate(clamp(q.vy / 400, -0.3, 0.3)); c.drawImage(stage, -hw, -hh, hw * 2, hh * 2); c.restore();
  hpBar(c, q);
}
function hpBar(c, q) {
  const bw = 80 * q.size, y = q.y - (q.r + (q.kind === 'bachtuoc' ? 54 : q.kind === 'longden' ? 46 : 34) * q.size);
  shape(c, '#43201c', () => c.roundRect(q.x - bw / 2, y, bw, 10, 5), 3); if (q.hp > 0) { c.fillStyle = q.frozen > 0 ? '#5fd0ff' : '#ff5a4a'; c.beginPath(); c.roundRect(q.x - bw / 2, y, Math.max(8, bw * q.hp / q.max), 10, 5); c.fill(); }
}
function dropGlow(c, d) {
  const gl = { ngoc: '90,255,170', kc: '130,220,255', ruby: '255,90,130', sao: '255,230,110', vang: '255,200,60' }[d.kind];
  if (gl) glow(c, d.x, d.y, d.kind === 'vang' ? 26 : 40, gl, 0.6 + 0.25 * Math.sin(d.t * 5));
}
const night = document.createElement('canvas');
function drawDark(c, a) { // bể tối om, chỉ còn quanh nguồn sáng
  const q = 0.25; night.width = Math.ceil(W * q) + 2; night.height = Math.ceil(H * q) + 2; const n = night.getContext('2d'); n.scale(q, q);
  n.fillStyle = 'rgba(8,4,34,.9)'; n.fillRect(0, 0, night.width / q, night.height / q); n.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => { const g = n.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(0.5, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = g; n.beginPath(); n.arc(x, y, r, 0, TAU); n.fill(); };
  for (const f of G.foes) hole(f.x + (f.kind === 'longden' ? 78 * f.face : 0), f.y - (f.kind === 'longden' ? 58 : 0), 170);
  for (const f of G.fish) if (f.kind === 'chep' && f.stage === 3) hole(f.x, f.y, 100);
  for (const p of G.pets) if (p.kind === 'sua') hole(p.x, p.y, 150);
  for (const p of fx) if (p.kind === 'shot') hole(p.x, p.y, 120);
  c.globalAlpha = a; c.drawImage(night, 0, 0, night.width / q, night.height / q); c.globalAlpha = 1;
}
let demo = null, clock = 0;
let view3 = null; // có giá trị khi đang xem bằng hình 3D
function render() {
  if (view3) return view3.draw();
  const c = ctx, name = G ? G.L.bg : 'sen', T = THEMES[name], k = S * dpr;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(background(name), 0, 0);
  const sh = G && G.shake > 0 ? G.shake * 16 : 0;
  c.setTransform(k, 0, 0, k, rand(-sh, sh) * k, rand(-sh, sh) * k);
  paintLightBack(c, W, H, floor, T, clock); paintCaustics(c, W, H, floor, clock);
  paintWeeds(c, W, floor, T, clock, false);
  const o = G || demo;
  const dk = Math.min(1, W / 640);
  store.on.forEach((id, i) => { c.save(); c.translate(W * [0.52, 0.25, 0.74][i], floor - 2); c.scale(dk, dk); DECOR_ART[id](c); c.restore(); });
  if (o) {
    c.fillStyle = '#1a0f3c'; for (const f of [...o.fish, ...o.foes]) { const z = clamp((f.y - top0) / (floor - top0), 0, 1), r = (f.r || radius(f)) * (1.5 - z * 0.5); c.globalAlpha = 0.05 + z * 0.17; c.beginPath(); c.ellipse(f.x, floor + 7, r, r * 0.2, 0, 0, TAU); c.fill(); } c.globalAlpha = 1;
    if (G && !G.L.free) { c.save(); c.translate(chestX(), floor + 8); drawChest(c, G.keys, G.chest); if (G.state === 'won') { const kid = G.L.pet, e = Math.min(1, G.end / 1.2); c.translate(-20 * e, -40 - 110 * e); c.scale(0.3 + 1.2 * e, 0.3 + 1.2 * e); PET_ART[kid](c, { t: clock * 4 }); } c.restore(); }
    for (const p of o.pets) if (p.kind !== 'cua') drawPet(c, p);
    for (const f of o.fish) drawFish(c, f);
    for (const f of o.food) { c.save(); c.translate(f.x, f.y); drawFood(c, f.q, f.t); c.restore(); }
    for (const p of o.pets) if (p.kind === 'cua') drawPet(c, p);
    for (const q of o.foes) drawFoe(c, q);
    for (const b of o.shots || []) { glow(c, b.x, b.y, 46, '255,140,40'); dot(c, b.x, b.y, 14 + Math.sin(b.t * 14) * 1.5, '#ff6a2c', 2.4); dot(c, b.x, b.y, 7, '#ffe37a'); if (Math.random() < 0.4) fx.push({ kind: 'fire', x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.4, max: 0.6, r: 8 }); }
    for (const d of o.drops) { if (d.rest > 5 + perk('ben') * 3 && Math.floor(d.rest * 8) % 2) continue; dropGlow(c, d); c.save(); c.translate(d.x, d.y); drawCoin(c, d.kind, d.t); c.restore(); }
  }
  paintWeeds(c, W, floor, T, clock, true);
  c.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { c.globalAlpha = 0.12 + (i % 4) * 0.08; c.beginPath(); c.arc((i * 97.3 + clock * (3 + i % 5)) % W, (i * 61.7 + Math.sin(clock * 0.4 + i) * 18 + H - (clock * (2 + i % 3)) % H) % H, 1 + (i % 3) * 0.7, 0, TAU); c.fill(); }
  c.globalAlpha = 0.4; c.drawImage(front, 0, 0, W, H); c.globalAlpha = 1;
  overlay(c);
}
function overlay(c) { // tối, mực, hạt, chữ: dùng chung cho hình 2D và 3D
  if (G && G.dark > 0.02) drawDark(c, G.dark);
  if (G && G.ink > 0) { c.fillStyle = '#241038'; c.globalAlpha = Math.min(0.72, G.ink * 0.5); for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(W * ((i * 0.37 + 0.15) % 1), top0 + (floor - top0) * ((i * 0.23 + 0.2) % 1), 70 + (i % 3) * 26 + Math.sin(clock * 2 + i) * 6, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  for (const p of fx) {
    const a = clamp(p.life / p.max * 2, 0, 1); c.globalAlpha = a;
    if (p.kind === 'dot') dot(c, p.x, p.y, p.r, p.col);
    else if (p.kind === 'fire') glow(c, p.x, p.y, p.r * 2.4, '255,130,40');
    else if (p.kind === 'star') { c.fillStyle = p.col; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.r * 0.8 : p.r * 2.2, q = i * TAU / 8 + p.life * 3; c.lineTo(p.x + Math.cos(q) * r, p.y + Math.sin(q) * r); } c.fill(); }
    else if (p.kind === 'bubble') { c.globalAlpha = 0.75; c.lineWidth = 1.6; c.strokeStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.stroke(); dot(c, p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.25, '#fff'); }
    else if (p.kind === 'shot') { const e = 1 - p.life / p.max, r = (16 + p.lv * 7) * (0.5 + e); c.lineWidth = 5 * (1 - e) + 1; c.strokeStyle = ['#d8f7ff', '#c8ffd8', '#ffe6a0', '#ffc2ae', '#eccbff'][p.lv]; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.stroke(); for (let i = 0; i < 6; i++) dot(c, p.x + Math.cos(i * 1.05) * r * 1.3, p.y + Math.sin(i * 1.05) * r * 1.3, 4 * (1 - e) + 1, c.strokeStyle); }
    else if (p.kind === 'fly') { const e = 1 - p.life / p.max, q = e * e; c.globalAlpha = 1; c.save(); c.translate(p.sx + (34 / S - p.sx) * q, p.sy + (30 / S - p.sy) * q); c.scale(1 - q * 0.4, 1 - q * 0.4); if (view3) c.drawImage(view3.thumb('item:' + p.coin), -16, -16, 32, 32); else drawCoin(c, p.coin, 0); c.restore(); }
    else { c.font = '800 ' + p.size + 'px "Baloo 2",system-ui,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(p.s, p.x, p.y); c.fillStyle = p.col; c.fillText(p.s, p.x, p.y); }
  }
  c.globalAlpha = 1;
  if (G && G.state === 'play' && G.nextFoe < 7 && !G.foes.length) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 0.25 + 0.2 * Math.sin(clock * 9); c.strokeStyle = '#ff3b2f'; c.lineWidth = 18; c.strokeRect(0, 0, innerWidth, innerHeight); c.globalAlpha = 1; }
}

/* ---------- giao diện ---------- */
const ICON = {
  chep: (c) => { c.scale(0.86, 0.86); drawCarp(c, { stage: 1, v: 0, t: 0.6, mood: 'ok' }); }, noc: (c) => { c.scale(0.72, 0.72); drawPuffer(c, { t: 0.6, mood: 'ok' }); }, mu: (c) => { c.scale(0.46, 0.46); drawGrouper(c, { t: 0.6, mood: 'ok' }); },
  me: (c) => { c.scale(0.66, 0.66); drawMother(c, { t: 0.6, mood: 'ok' }); }, kiem: (c) => { c.translate(-5, 0); c.scale(0.5, 0.5); drawSword(c, { t: 0.6, mood: 'ok' }); },
  sao: (c) => { c.scale(0.8, 0.8); drawStarfish(c, { t: 0 }); }, duoi: (c) => { c.translate(6, 0); c.scale(0.52, 0.52); drawRay(c, { t: 0.6, mood: 'ok' }); },
  ngon: (c) => { c.scale(1.7, 1.7); drawFood(c, Math.min(2, (G ? G.up.ngon : 0) + 1), 0.3); },
  nhieu: (c) => { c.scale(1.2, 1.2); for (const [x, y] of [[-9, 5], [8, 7], [0, -7]]) { c.save(); c.translate(x, y); drawFood(c, G ? G.up.ngon : 0, x); c.restore(); } },
  sung: (c) => { c.translate(-3, -1); c.scale(0.95, 0.95); drawGun(c, Math.min(4, (G ? G.up.sung : 0) + 1)); }, khoa: (c) => { c.translate(-2, 2); drawKey(c); },
};
// tên mô hình 3D ứng với từng biểu tượng
function key3(id) {
  const up = G ? G.up : { ngon: 0, sung: 0 };
  if (id === 'chep') return 'chep,1,0'; if (FISH[id]) return id;
  if (id === 'ngon') return 'item:f' + Math.min(2, up.ngon + 1); if (id === 'nhieu') return 'nhieu' + up.ngon; if (id === 'sung') return 'item:sung' + Math.min(4, up.sung + 1); if (id === 'khoa') return 'item:khoa';
  return PETS[id] ? 'pet:' + id : FOES[id] ? 'foe:' + id : DECOR[id] ? 'prop:' + id : { von: 'item:vang', no: 'chep,1,1', ben: 'item:bac', hoi: 'item:sao', vo: 'item:vo' }[id];
}
function paintIcon(el, fn, box = 60, id = '') {
  id = id || el.id.replace(/^[hs]-/, ''); const k = view3 && key3(id === 'sung' && el.id === 's-sung' ? 'sung' : id);
  if (k) { const n = Math.round(el.clientWidth * 2) || 88; el.width = el.height = n; const c = el.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(view3.thumb(k), 0, 0, n, n); return; }
  paintIcon2(el, fn, box);
}
function paintIcon2(el, fn, box) { const n = Math.round(el.clientWidth * 2) || 88; el.width = el.height = n; const c = el.getContext('2d'); c.translate(n / 2, n / 2); c.scale(n / box, n / box); fn(c); }
function buildBar() {
  const btn = (id) => `<button id="buy-${id}" class="${id === 'khoa' ? 'key' : FISH[id] ? 'fish' : ''}"><canvas></canvas><span>${id === 'khoa' ? 'Chìa khoá' : (FISH[id] || UP[id]).name}</span><b></b></button>`;
  $('bar').innerHTML = `<div class="fishes">${G.L.shop.filter((id) => FISH[id]).map(btn).join('')}</div><div class="tools">${G.L.shop.filter((id) => !FISH[id]).map(btn).join('')}</div>`;
  document.querySelectorAll('#skills button').forEach((b) => { const id = b.dataset.k; b.hidden = G.lv < SKILLS[id].from; b.onclick = () => useSkill(id); });
  for (const id of G.L.shop) $('buy-' + id).onclick = () => buy(id);
  G.icons = '';
}
let lastHud = '';
function hud() {
  if (!G) return;
  for (const id in SKILLS) { const c = G.cd[id], el = $('k-' + id), n = Math.ceil(c); if (el.n !== n) { el.n = n; el.style.setProperty('--p', c / SKILLS[id].cd * 100 + '%'); el.classList.toggle('wait', n > 0); el.lastChild.textContent = n || ''; } }
  const sig = Math.round(G.shown) + '|' + G.L.shop.map((id) => { const p = price(id); return p == null ? 'x' : G.coins >= p ? p : -p; }).join() + G.keys;
  if (sig === lastHud) return; lastHud = sig;
  $('coins').textContent = fmt(G.shown);
  for (const id of G.L.shop) {
    const b = $('buy-' + id), p = price(id); if (!b) return;
    b.classList.toggle('poor', p != null && G.coins < p); b.classList.toggle('max', p == null);
    b.lastChild.textContent = p == null ? 'Tối đa' : id === 'khoa' ? fmt(p) + ' · ' + G.keys + '/3' : fmt(p);
  }
  const ic = JSON.stringify(G.up); if (ic !== G.icons) { G.icons = ic; for (const id of G.L.shop) paintIcon($('buy-' + id).firstChild, ICON[id], 60, id); }
}
let toastT = 0;
function toast(s, sec = 3.4) { $('toast').textContent = s; $('toast').classList.add('on'); toastT = sec; }

function sheet(html, cls = '') { $('sheet').className = cls; $('card').innerHTML = html; $('sheet').hidden = false; $('card').scrollTop = 0; $('card').querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { Sound.init(); Sound.play('click'); act(b.dataset.a, b); }; }); }
function closeSheet() { $('sheet').hidden = true; }
function icons(map) { for (const [id, fn, box, k] of map) paintIcon($(id), fn, box, k); }

function home() {
  G = null; paused = false; Sound.danger = false; lastHud = ''; $('toast').classList.remove('on');
  homeInfo(); $('skills').hidden = $('bar').hidden = $('hud').hidden = true; closeSheet(); $('home').hidden = false;
  $('cont').hidden = !store.run; if (store.run) $('cont').textContent = 'Chơi tiếp: ' + LEVELS[store.run.lv].name;
  $('cont').onclick = () => { Sound.init(); play(store.run.lv, store.run); };
  resize();
  const mk = (kind, stage, v, x, y) => ({ kind, stage, v, x: W * x, y: H * y, vx: 20, vy: 0, face: x < 0.5 ? 1 : -1, t: x * 9, hunger: 1, open: 0, happy: 0, pop: 0, puff: 0, tx: W * x, ty: H * y, think: rand(0, 2) });
  demo = { fish: [mk('mu', 0, 0, 0.8, 0.84), mk('noc', 0, 0, 0.16, 0.8), mk('duoi', 0, 1, 0.78, 0.14), mk('chep', 2, 1, 0.2, 0.17), mk('me', 0, 3, 0.55, 0.9), mk('chep', 3, 0, 0.42, 0.78)], pets: [], food: [], drops: [], foes: [] };
}
function play(lv, run) {
  newGame(lv, run); $('home').hidden = true; closeSheet(); $('hud').hidden = $('bar').hidden = $('skills').hidden = false; $('lvname').textContent = G.L.name;
  buildBar(); lastHud = ''; resize(); paused = false;
  G.pets.forEach((p) => { if (p.kind === 'cua') p.y = floor - 12; }); G.fish.forEach((f) => { f.y = run ? rand(top0 + 60, floor - 60) : rand(top0 + 60, floor * 0.6); f.vy = 0; });
  hud(); save();
  if (!run) { paused = true; sheet(`<h2>${!G.L.free ? 'Màn ' + (lv + 1) + ': ' : ''}${G.L.name}</h2><p>${G.L.intro}</p><button class="big" data-a="go">Bắt đầu nuôi</button>`); }
}
const mapQueue = [];
function nextMap() { // dựng từng cảnh thu nhỏ một để máy không khựng
  const q = mapQueue.shift(); if (!q) return; if (q[0].isConnected && view3) { const c = q[0].getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(view3.sceneThumb(q[1]), 0, 0, 320, 180); } setTimeout(nextMap, 16);
}
function openMap() {
  const T = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  sheet(`<h2>Chọn bể</h2><div class="map">${LEVELS.map((L, i) => { const ok = L.free ? store.un >= FREE_FROM : i <= store.un, b = store.best[i];
    return `<button data-a="lv" data-i="${i}" ${ok ? '' : 'disabled'}><canvas id="m${i}"></canvas><b>${L.free ? '' : i + 1 + '. '}${L.name}</b><small>${!ok ? (L.free ? 'Mở sau khi qua màn 2' : 'Qua màn ' + i + ' để mở') : b ? (L.free ? 'Kỷ lục ' + fmt(b) + ' xu' : 'Nhanh nhất ' + T(b)) : 'Chưa chơi xong'}</small></button>`; }).join('')}</div><button data-a="close">Quay lại</button>`, 'wide');
  LEVELS.forEach((L, i) => { const el = $('m' + i); el.width = 320; el.height = 180; const c = el.getContext('2d'); c.scale(0.4, 0.4); if (view3) mapQueue.push([el, L.bg]); else paintScene(c, 800, 450, 380, L.bg); });
  if (view3) nextMap();
}
function help() {
  const foe = (k, s, dx = 0) => ['h-' + k, (c) => { c.translate(dx, 0); FOE_ART[k](c, { t: 1 }); }, s];
  const li = (id, n, d) => `<li><canvas id="h-${id}"></canvas><div><b>${n}</b>${d}</div></li>`;
  sheet(`<h2>Cách chơi</h2><ul>${li('ngon', 'Cho ăn', `Chạm vào nước, mỗi viên ${FOOD_PRICE} xu. Cá xanh xao, mếu máo là sắp chết đói.`)}${Object.entries(FISH).map(([k, f]) => li(k, f.name, f.info)).join('')}${li('khoa', 'Chìa khoá', 'Mua đủ 3 chìa để mở rương, qua màn và có thêm bạn đồng hành.')}</ul>
  <h3>Kỹ năng</h3><ul>${Object.values(SKILLS).map((k) => `<li><div><b>${k.name}</b>${k.info} Hồi sau ${k.cd} giây.</div></li>`).join('')}</ul><p>Nhặt xu liền tay bằng ngón của bạn, cứ 5 món là được thưởng thêm xu.</p>
  <h3>Quái biển</h3><p>Chạm liên tục vào quái để bắn. Trong lúc có quái thì không cho ăn được.</p><ul>${li('muc', FOES.muc.name, 'Sắp thua thì phụt mực che bể.')}${li('map', FOES.map.name, 'Lâu lâu lao một cú rất nhanh.')}${li('luon', FOES.luon.name, 'Đang phát sáng thì không bắn được.')}${li('bachtuoc', FOES.bachtuoc.name, 'Rất trâu, ăn nhanh.')}${li('longden', FOES.longden.name, 'Làm bể tối om, chỉ thấy quanh ánh đèn.')}${li('suadoc', FOES.suadoc.name, 'Bị hạ thì tách làm ba con nhỏ.')}${li('thuongluong', FOES.thuongluong.name, 'Trùm cuối, phun cầu lửa. Chạm cầu lửa để dập.')}</ul>
  <h3>Bạn đồng hành</h3><ul>${Object.entries(PETS).map(([k, p]) => li(k, p.name, p.info + (store.pets.includes(k) ? '' : ' (chưa có)'))).join('')}</ul><button class="big" data-a="close">Đã hiểu</button>`, 'wide');
  icons([['h-ngon', ICON.ngon], ['h-chep', ICON.chep], ['h-noc', ICON.noc], ['h-mu', ICON.mu], ['h-khoa', ICON.khoa], ...['me', 'kiem', 'sao', 'duoi'].map((k) => ['h-' + k, ICON[k]]), foe('longden', 200), foe('suadoc', 170), foe('thuongluong', 330, 24), foe('muc', 160), foe('map', 170), foe('luon', 200, 18), foe('bachtuoc', 220), ...Object.keys(PETS).map((k) => ['h-' + k, (c) => PET_ART[k](c, { t: 1 }), 104])]);
}
function pauseMenu() {
  if (!G || G.state !== 'play') return; paused = true; save();
  sheet(`<h2>Tạm dừng</h2><button class="big" data-a="go">Chơi tiếp</button><button data-a="help">Cách chơi</button><button class="look" data-a="look">${view3 ? 'Đổi sang hình 2D' : 'Đổi sang hình 3D'}</button><button data-a="again">Chơi lại màn này</button><button data-a="home">Về màn hình chính</button>`);
}
function finish(won) {
  const { lv, L, t, earned } = G; paused = true; G.state = 'done';
  if (won) {
    const isNew = !store.pets.includes(L.pet); if (isNew) store.pets.push(L.pet);
    store.un = Math.max(store.un, lv + 1); store.best[lv] = Math.min(store.best[lv] || 1e9, Math.round(t)); bump('thang'); const sh = isNew ? 6 : 2; store.shells += sh; save(); Sound.play('win');
    const p = PETS[L.pet], last = lv === FREE - 1;
    sheet(`<h2>${last ? 'Phá đảo rồi!' : 'Mở được rương!'}</h2><canvas id="prize"></canvas><h3>${isNew ? 'Bạn mới: ' : ''}${p.name}</h3><p>${p.info}</p><p class="wallet">Thưởng ${shellTag(sh)}</p><button class="big" data-a="lv" data-i="${lv + 1}">${last ? 'Chơi Bể tự do' : 'Sang màn ' + (lv + 2)}</button><button data-a="home">Về màn hình chính</button>`, 'win');
    icons([['prize', (c) => PET_ART[L.pet](c, { t: 1 }), 112, L.pet]]);
  } else {
    let rec = false; if (L.free && earned > (store.best[lv] || 0)) { store.best[lv] = Math.round(earned); rec = true; } save();
    sheet(`<h2>Bể trống trơn rồi</h2><p>${L.free ? `Bạn kiếm được ${fmt(earned)} xu${rec ? ', kỷ lục mới!' : '. Kỷ lục là ' + fmt(store.best[lv]) + ' xu.'}` : 'Nhớ cho cá ăn đều và để dành ít xu phòng khi quái tới.'}</p><button class="big" data-a="again">Nuôi lại từ đầu</button><button data-a="home">Về màn hình chính</button>`);
  }
}
function act(a, b) {
  if (a === 'go') { closeSheet(); paused = false; }
  else if (a === 'close') { if (G) pauseMenu(); else closeSheet(); }
  else if (a === 'help') help();
  else if (a === 'look') setLook(view3 ? '2d' : '3d');
  else if (a === 'map') openMap();
  else if (a === 'shop') openShop();
  else if (a === 'quests') openQuests();
  else if (a === 'perk' || a === 'decor') shopAct(a, b.dataset.k);
  else if (a === 'home') { save(); home(); }
  else if (a === 'again') play(G.lv);
  else if (a === 'lv') play(+b.dataset.i);
}
function soundIcon() { document.querySelectorAll('.snd').forEach((b) => { b.classList.toggle('off', !Sound.on); b.setAttribute('aria-pressed', Sound.on); }); }

/* ---------- hình 3D hay 2D ---------- */
let mod3 = null, loading3 = false;
async function setLook(want) {
  store.look = want;
  if (want === '3d' && !mod3 && !loading3) {
    loading3 = true; lookLabel();
    try { mod3 = (await import('./3d/view.js')).view; } catch (e) { console.warn('Không mở được hình 3D', e); toast('Chưa mở được hình 3D, tạm dùng hình 2D.'); if (!(e instanceof TypeError)) store.look = '2d'; /* rớt mạng thì lần vào sau thử lại */ }
    loading3 = false;
  }
  view3 = store.look === '3d' ? mod3 : null; $('c3').hidden = !view3; maxDpr = 2; slow = 0;
  resize(); if (G) { G.icons = ''; lastHud = ''; hud(); } lookLabel(); try { localStorage.setItem(KEY, JSON.stringify({ ...store, run: G ? snapshot() : store.run })); } catch (e) { /* bỏ qua */ }
}
function lookLabel() { document.querySelectorAll('.look').forEach((b) => { b.textContent = loading3 ? 'Đang tải 3D...' : view3 ? 'Đổi sang hình 2D' : 'Đổi sang hình 3D'; b.disabled = loading3; }); }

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
  for (const d of G.drops) if (!d.gone && Math.hypot(d.x - x, d.y - y) < 26 / S) collect(d, true);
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
  if (raw > 0.026 && raw < 0.2) { if (++slow > 120 && maxDpr > 1) { maxDpr = maxDpr > 1.5 ? 1.5 : 1; slow = 0; resize(); } else if (slow > 400 && view3) { toast('Máy hơi đuối với hình 3D. Muốn mượt hơn thì bấm tạm dừng rồi đổi sang hình 2D.', 6); slow = -1e9; } } else slow = Math.max(0, slow - 1); // máy yếu thì giảm độ nét
  if (!paused) update(dt);
  if (!G && demo) { demo.fish.forEach((f) => { f.t += dt * 6; wander(f, dt, 34); move(f, dt, 40); }); if (Math.random() < dt * 1.5) bubble(rand(0, W), floor); }
  if (G) { G.shown += (G.coins - G.shown) * Math.min(1, dt * 12); if (Math.abs(G.coins - G.shown) < 0.6) G.shown = G.coins; hud(); }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  render(); requestAnimationFrame(frame);
}
home(); requestAnimationFrame(frame); if (store.look === '3d') setLook('3d'); else lookLabel();
if (document.fonts) document.fonts.ready.then(resize);
