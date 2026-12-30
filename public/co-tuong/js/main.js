import * as THREE from 'three';
import { Canh, xOf, zOf } from './canh.js';
import { Quan, HAN, TEN, chu, quenChu, napQuan } from './quan.js';
import { Danh } from './danh.js';
import { tieng } from './tieng.js';
import { Game, legal, from, to, mv, kingSq, DO } from './luat.js';

const $ = id => document.getElementById(id), KEY = 'cotuonghosen-v1';
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(o) { try { localStorage.setItem(KEY, JSON.stringify({ ...store.get(), ...o })); } catch { /* trình duyệt chặn lưu thì thôi */ } } };
const saved = store.get();
const opt = { viet: false, dem: false, gan: true, nhanh: false, tieng: true, mode: 'may', level: 1, side: 1, name: '', ...saved.opt };
const keep = () => store.set({ opt });
const phone = matchMedia('(pointer:coarse)').matches;

const canh = new Canh($('c'), phone), danh = new Danh(canh);
let game = new Game(), men = new Map(), me = DO, mode = null, over = null, sel = -1, busy = false, epoch = 0, thinking = false, names = {}, net = null, waiting = false;

// ---------- Quân trên bàn ----------
function layout() {
  for (const q of men.values()) q.bo();
  men = new Map();
  game.board.forEach((p, i) => { if (!p) return; const q = new Quan(p); q.obj.position.set(xOf(i), 0, zOf(i)); canh.scene.add(q.obj); men.set(i, q); });
}

// ---------- Dấu hiệu trên bàn ----------
const flat = (geo, color, o = 1) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); m.visible = false; m.renderOrder = 1; canh.scene.add(m); return m; };
const place = (m, i, y = .02) => { m.visible = i >= 0; if (i >= 0) m.position.set(xOf(i), y, zOf(i)); };
const dots = Array.from({ length: 18 }, () => flat(new THREE.CircleGeometry(.17, 24), '#17915f', .92)), hits = Array.from({ length: 10 }, () => flat(new THREE.RingGeometry(.36, .47, 32), '#e0201a'));
const pick = flat(new THREE.RingGeometry(.36, .46, 32), '#17915f'), last = [flat(new THREE.CircleGeometry(.4, 32), '#ffb629', .5), flat(new THREE.CircleGeometry(.46, 32), '#ffb629', .6)];
const danger = flat(new THREE.CircleGeometry(.55, 32), '#ff2a1a', .6), tips = [flat(new THREE.RingGeometry(.34, .48, 32), '#8a3fd1'), flat(new THREE.RingGeometry(.34, .48, 32), '#8a3fd1')];

function marks() {
  const h = game.hist.at(-1);
  place(last[0], h ? from(h.m) : -1, .012); place(last[1], h ? to(h.m) : -1, .012);
  place(danger, game.check ? kingSq(game.board, game.turn) : -1, .016);
  place(pick, sel, .024);
  const ms = sel < 0 ? [] : game.moves().filter(m => from(m) === sel).map(to), free = ms.filter(t => !game.board[t]), foe = ms.filter(t => game.board[t]);
  dots.forEach((d, i) => place(d, free[i] ?? -1, .026)); hits.forEach((d, i) => place(d, foe[i] ?? -1, .028));
  tips.forEach(t => place(t, -1));
}

// ---------- Giao diện ----------
const face = p => (chu.viet ? TEN[Math.abs(p)] : HAN[p]);
let bannerT;
function banner(text, hot, stay) { const b = $('banner'); clearTimeout(bannerT); b.textContent = text; b.className = text ? 'on' + (hot ? ' hot' : '') : ''; if (!stay) bannerT = setTimeout(() => { b.className = ''; }, 1700); }
const mine = () => mode === 'hai' ? !over : !over && game.turn === me && (mode !== 'online' || (net?.open && names.ready && me !== 0));
function plates() {
  const bottom = canh.side;
  for (const [id, s] of [['p-top', -bottom], ['p-bot', bottom]]) {
    const el = $(id), turn = !over && game.turn === s;
    el.className = `plate ${s > 0 ? 'do' : 'xanh'}${turn ? ' turn' : ''}`;
    el.querySelector('b').textContent = names[s] || (s > 0 ? 'Bên Đỏ' : 'Bên Xanh');
    el.querySelector('small').textContent = names.off?.[s] ? 'Mất kết nối' : over ? (over.win === s ? 'Thắng' : over.win ? 'Thua' : 'Hoà') : turn ? (thinking ? 'Đang nghĩ…' : mode !== 'hai' && s === me ? 'Lượt bạn' : 'Đang đi') : s > 0 ? 'Quân Đỏ' : 'Quân Xanh';
    const caps = game.hist.filter(h => h.cap && Math.sign(h.cap) === -s).map(h => h.cap).sort((a, b) => Math.abs(a) - Math.abs(b)), n = {};
    for (const p of caps) n[p] = (n[p] || 0) + 1;
    el.querySelector('.caps').replaceChildren(...Object.keys(n).map(p => { const e = document.createElement('span'); e.className = p > 0 ? 'do' : 'xanh'; e.textContent = (chu.viet ? TEN[Math.abs(p)] : HAN[p]) + (n[p] > 1 ? `×${n[p]}` : ''); return e; }));
  }
  const online = mode === 'online';
  $('b-undo').disabled = !game.hist.length || (online ? !!over || !me : busy); $('b-hint').hidden = online; $('b-hint').disabled = !mine() || busy;
  $('b-draw').hidden = !online; $('b-draw').disabled = $('b-quit').disabled = !!over || (online && (!me || !names.ready)); $('b-quit').hidden = mode === 'hai';
}
const refresh = () => { marks(); plates(); };

const dlg = $('dlg');
function ask(title, text, buttons, extra) {
  const h = document.createElement('h2'), p = document.createElement('p'), col = document.createElement('div');
  h.textContent = title; p.textContent = text; col.className = 'col';
  for (const [label, f, soft] of buttons) { const b = document.createElement('button'); b.className = 'big' + (soft ? ' soft' : ''); b.textContent = label; b.addEventListener('click', () => { if (f?.(b) !== false) dlg.close(); }); col.append(b); }
  dlg.replaceChildren(h, ...(text ? [p] : []), ...(extra ? [extra] : []), col);
  if (!dlg.open) dlg.showModal();
}
const WHY = { mate: 'Chiếu hết.', stuck: 'Hết nước đi.', perpetual: 'Chiếu dai quá ba lần thì xử thua.', repeat: 'Lặp lại thế cờ ba lần.', quiet: 'Sáu mươi nước không ăn quân.', resign: 'Đối thủ đầu hàng.', agree: 'Hai bên đồng ý hoà.', left: 'Một bên rời phòng quá lâu.' };
function finish() {
  sel = -1; refresh(); store.set({ game: null });
  const w = over.win, solo = mode === 'hai' || !me, title = !w ? 'Hoà cờ' : solo ? `Bên ${w > 0 ? 'Đỏ' : 'Xanh'} thắng` : w === me ? 'Bạn thắng!' : 'Bạn thua rồi';
  banner(''); if (w && (solo || w === me)) tieng.thang(); else tieng.thua();
  if (w) for (const q of men.values()) if (q.side === w) { const t0 = Math.random() * .3; canh.tween(2.4, k => { q.fig.position.y = Math.max(0, Math.sin((k * 2.4 + t0) * 9)) * .22 * (1 - k); }); }
  const why = over.why === 'resign' && w !== me && !solo ? 'Bạn đã đầu hàng.' : WHY[over.why] || '', e = epoch;
  setTimeout(() => { if (e !== epoch || !over) return;
    ask(title, why, [mode === 'online' ? (me ? ['Chơi ván nữa', () => { send({ type: 'xin', what: 'lai' }); banner('Đã mời chơi lại, chờ trả lời', false, true); }] : ['Đóng', null]) : ['Chơi ván nữa', () => start(mode)], ['Xem lại bàn cờ', null, true], ['Về màn hình chính', goHome, true]]);
  }, 1300);
}

// ---------- Đi quân: mọi việc trên bàn xếp hàng, xong việc này mới tới việc kia ----------
let line = Promise.resolve();
const seq = f => (line = line.then(f).catch(e => console.error(e)));
function doMove(m, end, n) {
  const e = epoch;
  return seq(async () => {
    if (e !== epoch || (n && game.hist.length !== n - 1)) return;
    busy = true; sel = -1;
    const q = men.get(from(m)), foe = men.get(to(m));
    game.play(m); men.delete(from(m)); men.set(to(m), q);
    refresh(); place(danger, -1);
    await danh.move(q, to(m), foe);
    busy = false;
    if (e !== epoch) return;
    over = end ?? (mode === 'online' ? over : game.result());
    refresh(); saveGame();
    if (over) return finish();
    if (game.check) { tieng.chieu(); banner('Chiếu tướng!', true); }
    if (mode === 'may' && game.turn !== me) ai();
    if (mode === 'hai' && opt.xoay && canh.view) { canh.look(canh.view, game.turn).then(plates); }
  });
}
function saveGame() { if (mode === 'may' || mode === 'hai') store.set({ game: over || !game.hist.length ? null : { mode, me, level: opt.level, moves: game.hist.map(h => h.m) } }); }

let brain, jobs = 0; const pending = new Map();
function think(level) {
  if (!brain) {
    try { brain = new Worker(new URL('./may.js', import.meta.url), { type: 'module' }); brain.onmessage = e => { pending.get(e.data.id)?.(e.data.move); pending.delete(e.data.id); }; brain.onerror = e => { e.preventDefault(); brain = 'none'; for (const f of pending.values()) f(null); pending.clear(); }; }
    catch { brain = 'none'; }
  }
  const past = [], g = new Game(); for (const h of game.hist) { past.push([Array.from(g.board), g.turn]); g.play(h.m); }
  const job = { board: Array.from(game.board), turn: game.turn, past: past.slice(-16), level };
  // Trình duyệt không mở được Worker thì nghĩ ngay trên trang
  const here = () => import('./may.js').then(x => x.think(Int8Array.from(job.board), job.turn, job.past, Math.min(level, 2)));
  if (brain === 'none') return here();
  return new Promise(done => { const id = ++jobs; pending.set(id, done); brain.postMessage({ id, ...job }); }).then(m => m ?? here());
}
async function ai() {
  const e = epoch, t = performance.now(); thinking = true; plates();
  const m = await think(opt.level);
  await new Promise(r => setTimeout(r, Math.max(0, 450 - performance.now() + t)));
  if (e !== epoch) return; thinking = false;
  if (m) doMove(m);
}

// ---------- Bắt đầu ván ----------
function enter() { $('home').hidden = true; $('ui').hidden = false; pads(); }
function start(kind, resume) {
  epoch++; canh.cine = false; mode = kind; over = null; sel = -1; busy = thinking = false; names = {};
  if (resume) { me = resume.me; opt.level = resume.level; } else me = kind === 'may' ? opt.side : DO;
  if (kind === 'may') { names[me] = 'Bạn'; names[-me] = `Máy (${['dễ', 'vừa', 'khó', 'rất khó'][opt.level]})`; }
  const e = epoch;
  enter(); canh.look(opt.tren ? 'tren' : 'xien', me);
  seq(() => { if (e !== epoch) return; game = new Game(resume?.moves); layout(); refresh(); banner(game.turn > 0 ? 'Đỏ đi trước' : 'Xanh đi'); if (mode === 'may' && game.turn !== me) ai(); });
}
function goHome() {
  epoch++; canh.cine = false; const h = net; net = null; h?.ws?.close(); mode = null; over = null; sel = -1; thinking = false; banner('');
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  $('ui').hidden = true; $('home').hidden = false; showHome();
  seq(() => { game = new Game(); layout(); marks(); });
  canh.pad = { t: 20, b: 20 }; canh.look('xien', 1);
}

// ---------- Chơi online ----------
const wsUrl = () => new URL('ws', location.href.replace(/[#?].*/, '').replace(/index\.html$/, '')).href.replace(/^http/, 'ws');
const send = msg => { if (net?.ws?.readyState === 1) net.ws.send(JSON.stringify(msg)); };
const tokens = () => store.get().phong || {};
function connect(first) {
  const n = net = { open: false, code: first.code, tries: 0, first };
  const dial = () => {
    if (net !== n) return;
    let ws; try { ws = n.ws = new WebSocket(wsUrl()); } catch { return fail(); }
    ws.onopen = () => { const c = n.code; ws.send(JSON.stringify(c ? { type: 'vao', code: c, name: opt.name, token: tokens()[c] } : { ...first, name: opt.name })); };
    ws.onmessage = e => { if (net === n) hear(n, JSON.parse(e.data)); };
    ws.onclose = () => { if (net !== n) return; const was = n.open; n.open = false; if (n.dead) return; if (!was && !n.joined) return fail(); if (++n.tries > 20) return fail(); banner('Mất mạng, đang nối lại…', false, true); plates(); setTimeout(dial, Math.min(800 * n.tries, 5000)); };
  };
  const fail = () => { net = null; $('h-go').disabled = false; if (mode === 'online') goHome(); $('h-msg').textContent = 'Không nối được máy chủ. Chơi online cần mở game trên trang goccuadan, và máy chủ có thể mất khoảng một phút để thức dậy.'; };
  dial();
}
function sync(msg) {
  const e = ++epoch; canh.cine = false; over = msg.over || null; busy = false; sel = -1;
  if (msg.side !== undefined) { me = msg.side; canh.look(opt.tren ? 'tren' : 'xien', me || 1).then(plates); }
  seq(() => { if (e !== epoch) return; game = new Game(msg.moves); layout(); refresh(); if (over) finish(); });
}
const ASK = { hoa: ['xin hoà', 'Đồng ý hoà'], lui: ['xin đi lại nước vừa rồi', 'Cho đi lại'], lai: ['mời chơi ván nữa, đổi bên', 'Chơi luôn'] };
function hear(n, msg) {
  if (msg.type === 'vao') {
    n.open = n.joined = true; n.tries = 0; n.code = msg.code; $('h-go').disabled = false; $('h-msg').textContent = '';
    if (msg.token) { const t = Object.entries({ ...tokens(), [msg.code]: msg.token }).slice(-12); store.set({ phong: Object.fromEntries(t) }); }
    mode = 'online'; history.replaceState(null, '', '#' + msg.code); names = {}; enter(); banner(''); sync(msg);
  } else if (msg.type === 'nguoi') {
    const ready = !!(msg.do && msg.xanh);
    if (ready && !names.ready) { if (waiting) dlg.close(); waiting = false; tieng.chieu(); if (!over) banner(me ? 'Đủ hai người, bắt đầu!' : 'Bạn đang xem ván này'); }
    names = { ready, off: { 1: msg.do && !msg.do.on, '-1': msg.xanh && !msg.xanh.on }, 1: msg.do ? msg.do.name : 'Đang chờ', '-1': msg.xanh ? msg.xanh.name : 'Đang chờ' };
    if (me) names[me] += ' (bạn)';
    plates(); if (!ready && !waiting) invite();
  } else if (msg.type === 'di') {
    doMove(msg.m, msg.over, msg.n);
  } else if (msg.type === 'van') { if (dlg.open) dlg.close(); banner(msg.moves.length ? '' : 'Ván mới'); sync(msg); }
  else if (msg.type === 'xong') { const e = epoch; seq(() => { if (e === epoch) { over = msg.over; finish(); } }); }
  else if (msg.type === 'xin') ask(`${msg.name} ${ASK[msg.what][0]}`, '', [[ASK[msg.what][1], () => send({ type: 'dap', ok: true })], ['Không', () => send({ type: 'dap', ok: false }), true]]);
  else if (msg.type === 'tuchoi') banner(msg.what === 'roi' ? 'Đối thủ vừa rời phòng' : 'Đối thủ không đồng ý');
  else if (msg.type === 'loi') { n.dead = true; const t = msg.text; net = null; n.ws.close(); if (dlg.open) dlg.close(); $('h-go').disabled = false; goHome(); $('h-msg').textContent = t; }
}
function invite() {
  waiting = true; const url = location.href, box = document.createElement('div'); box.className = 'col'; box.style.marginBottom = '14px';
  const code = document.createElement('div'), link = document.createElement('div'); code.className = 'code'; code.textContent = net.code; link.className = 'link'; link.textContent = url; box.append(code, link);
  const copy = b => { (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(() => { b.textContent = 'Đã chép link'; }, () => { b.textContent = 'Giữ vào link ở trên để chép'; }); return false; };
  ask('Mời bạn vào chơi', 'Gửi link này, hoặc đọc mã phòng. Bạn vào là ván bắt đầu.', [...(navigator.share ? [['Gửi link', () => { navigator.share({ title: 'Cờ Tướng Hồ Sen', url }).catch(() => {}); return false; }]] : []), ['Chép link', copy, !!navigator.share], ['Huỷ phòng', () => { waiting = false; goHome(); }, true]], box);
}
dlg.addEventListener('cancel', e => { if (waiting) e.preventDefault(); });

// ---------- Bấm chọn trên bàn ----------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), at = new THREE.Vector3(), cap = new THREE.Box3();
function squareAt(ev) {
  mouse.set(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2); ray.setFromCamera(mouse, canh.cam);
  let node = -1;
  if (ray.ray.intersectPlane(ground, at)) { const c = Math.round(at.x + 4), r = Math.round(at.z + 4.5 + (at.z > 0 ? -.35 : .35)); if (c >= 0 && c < 9 && r >= 0 && r < 10 && Math.hypot(at.x - xOf(r * 9 + c), at.z - zOf(r * 9 + c)) < .62) node = r * 9 + c; }
  const goals = sel < 0 ? [] : game.moves().filter(m => from(m) === sel).map(to);
  if (goals.includes(node)) return node;
  // Bấm trúng thân nhân vật cũng tính là bấm vào quân đó
  let best = -1, dist = 1e9;
  for (const [i, q] of men) { const p = q.obj.position; cap.min.set(p.x - .3, 0, p.z - .3); cap.max.set(p.x + .3, 1.25, p.z + .3); const h = ray.ray.intersectBox(cap, at); if (h) { const d = h.distanceTo(canh.cam.position); if (d < dist && (q.side === game.turn || goals.includes(i))) { dist = d; best = i; } } }
  return best >= 0 ? best : node;
}
let down = null;
$('c').addEventListener('pointerdown', e => { tieng.mo(); down = e.isPrimary ? [e.clientX, e.clientY] : null; });
$('c').addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return; down = null;
  if (!mode || busy || !mine()) return;
  const i = squareAt(e), m = mv(sel, i);
  if (i < 0) { sel = -1; return refresh(); }
  if (sel >= 0 && i !== sel && game.moves().includes(m)) {
    sel = -1;
    if (mode === 'online') { send({ type: 'di', m, n: game.hist.length }); busy = true; marks(); setTimeout(() => { if (busy && !canh.fx.length) busy = false; }, 2500); } else { busy = true; doMove(m); }
    return;
  }
  if (Math.sign(game.board[i]) === game.turn && i !== sel) {
    sel = i; tieng.chon(); const q = men.get(i); canh.tween(.25, k => { q.fig.position.y = Math.sin(k * Math.PI) * .18; });
    if (!legal(game.board, game.turn).some(x => from(x) === i)) banner(game.check ? 'Phải đỡ nước chiếu trước' : `${TEN[q.kind]} này chưa đi được`);
  } else { if (sel >= 0 && i !== sel) tieng.sai(); sel = -1; }
  refresh();
});

// ---------- Nút ----------
const press = (id, f) => $(id).addEventListener('click', () => { tieng.mo(); f(); });
press('b-view', () => { opt.tren = canh.view !== 'tren'; keep(); $('b-view').setAttribute('aria-pressed', opt.tren); canh.look(opt.tren ? 'tren' : 'xien', canh.side); });
press('b-undo', () => {
  if (mode === 'online') { send({ type: 'xin', what: 'lui' }); return banner('Đã xin đi lại, chờ đối thủ'); }
  if (busy) return; epoch++; thinking = false; over = null; sel = -1;
  game.undo(); if (mode === 'may' && game.turn !== me && game.hist.length) game.undo();
  layout(); refresh(); saveGame(); if (mode === 'may' && game.turn !== me) ai();
});
press('b-hint', async () => { const e = epoch, n = game.hist.length; $('b-hint').disabled = true; const m = await think(2); if (e !== epoch || n !== game.hist.length || busy) return; plates(); place(tips[0], from(m), .03); place(tips[1], to(m), .03); banner(`Gợi ý: ${TEN[Math.abs(game.board[from(m)])]}`); });
press('b-draw', () => { send({ type: 'xin', what: 'hoa' }); banner('Đã xin hoà, chờ đối thủ'); });
press('b-quit', () => ask('Đầu hàng ván này?', '', [['Đầu hàng', () => { if (mode === 'online') send({ type: 'hang' }); else { epoch++; thinking = false; over = { win: -me, why: 'resign' }; seq(finish); } }], ['Chơi tiếp', null, true]]));
const OPTS = [['viet', 'Chữ trên quân', ['Hán', 'Việt']], ['dem', 'Khung cảnh', ['Ngày', 'Đêm']], ['gan', 'Quay gần khi đánh', ['Tắt', 'Bật']], ['nhanh', 'Tốc độ đi quân', ['Thường', 'Nhanh']], ['tieng', 'Âm thanh', ['Tắt', 'Bật']], ['xoay', 'Xoay bàn theo lượt', ['Tắt', 'Bật']]];
function apply() {
  if (chu.viet !== !!opt.viet) { chu.viet = !!opt.viet; quenChu(); for (const q of men.values()) q.relabel(); }
  if (canh.time !== (opt.dem ? 'dem' : 'ngay')) canh.setTime(opt.dem ? 'dem' : 'ngay');
  danh.close = opt.gan; danh.fast = opt.nhanh; tieng.on = opt.tieng; if (mode) plates();
}
press('b-menu', () => {
  const box = document.createElement('div'); box.className = 'col'; box.style.marginBottom = '16px';
  for (const [k, label, names2] of OPTS) {
    if (k === 'xoay' && mode !== 'hai') continue;
    const row = document.createElement('div'), t = document.createElement('span'), seg = document.createElement('div'); row.className = 'opt'; seg.className = 'seg'; t.textContent = label;
    names2.forEach((n, v) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', !!opt[k] === !!v); b.addEventListener('click', () => { opt[k] = !!v; keep(); apply(); [...seg.children].forEach(x => x.setAttribute('aria-pressed', x === b)); }); seg.append(b); });
    row.append(t, seg); box.append(row);
  }
  ask('Cài đặt', '', [['Chơi tiếp', null], ...(mode !== 'online' ? [['Ván mới', () => start(mode), true]] : []), [mode === 'online' ? 'Rời phòng' : 'Về màn hình chính', goHome, true]], box);
});

function seg(id, key) { const el = $(id), show = () => { for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.v === String(opt[key])); }; el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opt[key] = key === 'mode' ? b.dataset.v : +b.dataset.v; keep(); show(); showHome(); }); show(); }
function showHome() {
  const o = opt.mode === 'online'; $('for-online').hidden = $('for-code').hidden = !o; $('for-level').hidden = opt.mode !== 'may'; $('for-side').hidden = opt.mode === 'hai'; $('h-go').textContent = o ? 'Tạo phòng mới' : 'Vào chơi'; $('h-msg').textContent = ''; $('h-resume').hidden = !store.get().game;
}
const nameIt = () => { opt.name = $('h-name').value.trim(); keep(); };
$('h-name').value = opt.name; seg('h-mode', 'mode'); seg('h-level', 'level'); seg('h-side', 'side'); showHome();
press('h-go', () => { if (opt.mode !== 'online') return start(opt.mode); nameIt(); $('h-go').disabled = true; $('h-msg').textContent = 'Đang mở phòng…'; connect({ type: 'tao', side: opt.side }); });
const joinCode = c => { nameIt(); c = c.trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c)) { $('h-msg').textContent = 'Mã phòng gồm 5 chữ và số.'; return; } $('h-msg').textContent = 'Đang vào phòng…'; connect({ type: 'vao', code: c }); };
press('h-join', () => joinCode($('h-code').value));
press('h-resume', () => { const g = store.get().game; if (g) start(g.mode, g); });

function pads() { const t = document.querySelector('header.bar').getBoundingClientRect(), b = document.querySelector('footer.bar').getBoundingClientRect(); if (!$('ui').hidden) { canh.pad = { t: t.bottom + 6, b: innerHeight - b.top + 6 }; canh.resize(); } }
addEventListener('resize', pads);
$('b-view').setAttribute('aria-pressed', !!opt.tren);

// ---------- Vòng vẽ ----------
const seen = new THREE.Frustum(), ball = new THREE.Sphere(), tmp = new THREE.Vector3(), mtx = new THREE.Matrix4();
const clock = { t: performance.now(), sum: 0, n: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - clock.t) / 1000, dt = Math.min(raw, .05); clock.t = now;
  canh.update(dt);
  if (canh.cine) { canh.cam.updateMatrixWorld(); seen.setFromProjectionMatrix(mtx.multiplyMatrices(canh.cam.projectionMatrix, canh.cam.matrixWorldInverse)); }
  const tall = innerHeight > innerWidth, size = tall ? .47 : .37, big = tall ? 1.28 : 1.12;
  for (const q of men.values()) { const o = q.obj.position; if (!q.busy) { q.tag.visible = !canh.cine; q.khuat = canh.cine && (o.distanceTo(canh.cam.position) < 3.3 || !!canh.che3?.(o)); q.obj.visible = q.an < .97 && (!canh.cine || seen.intersectsSphere(ball.set(tmp.set(o.x, .5, o.z), 1.5))); if (!q.obj.visible && !q.khuat) q.an = Math.min(q.an, .96); }
    if (q.obj.visible) q.pose(dt, canh.top, size, big); else q.last = null; }
  last.forEach(m => { m.material.opacity = canh.cine ? .16 : .5; });
  const s = 1 + Math.sin(now / 180) * .07; danger.scale.setScalar(s); tips.forEach(t => t.scale.setScalar(s));
  canh.render();
  if (raw < .2) { clock.sum += raw; if (++clock.n === 90) { canh.slow(clock.sum / 90); clock.sum = clock.n = 0; } }
}
await napQuan(k => { $('load-bar').style.width = k * 100 + '%'; }).catch(e => { $('load').textContent = 'Không tải được quân cờ. Bạn tải lại trang nhé.'; throw e; });
$('load').remove(); $('home').hidden = false;
apply(); layout(); canh.pad = { t: 20, b: 20 }; canh.look('xien', 1, 0); danh.warm(); requestAnimationFrame(frame);
Promise.all([document.fonts.load('700 78px "Noto Serif TC"', Object.values(HAN).join('')), document.fonts.load('800 40px "Be Vietnam Pro"', 'Tướng Sĩ Mã Pháo Tốt Xe Tượng')]).then(() => document.fonts.ready).then(() => { quenChu(); for (const q of men.values()) q.relabel(); }).catch(() => {});
if (/^#[A-Za-z0-9]{5}$/.test(location.hash)) { opt.mode = 'online'; $('h-mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === 'online')); showHome(); $('h-code').value = location.hash.slice(1).toUpperCase(); if (tokens()[$('h-code').value] || opt.name) joinCode($('h-code').value); else { $('h-go').hidden = $('for-side').hidden = true; $('h-msg').textContent = 'Ghi tên rồi bấm Vào phòng.'; } }

if (/[?&]thu\b/.test(location.search)) window.__co = { canh, danh, doMove, get game() { return game; }, get men() { return men; }, get busy() { return busy; }, set(b, turn) { epoch++; game.board = Int8Array.from(b); game.turn = turn; layout(); refresh(); } };
