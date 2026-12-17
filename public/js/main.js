// Điều khiển chính: kết nối máy chủ, di chuyển nhân vật, ngồi bàn, đánh cờ.
import * as THREE from 'three';
import { Chess } from 'chess.js';
import { createWorld, makeAvatar, animateAvatar, seatPos, setLabelText, TABLES, TABLE_H, BOUNDS } from './world.js';
import { renderPieces, renderMarks, localToSquare } from './board.js';
import { hostCafe, joinCafe, normalizeCode, hasServer, joinServer } from './net.js';

const COLORS = ['#e76f51', '#2a9d8f', '#e9c46a', '#8ab17d', '#6d597a', '#457b9d', '#f4a261', '#d62828'];
const $ = (id) => document.getElementById(id);

const world = createWorld($('scene'));
const { scene, camera, renderer } = world;

// ---------- Trạng thái ----------
let net = null; // { send, close, code? }
let roomCode = null;
let myId = null;
const players = new Map(); // id -> { data, av, target }
const tables = []; // dữ liệu bàn từ máy chủ
let selected = null; // ô đang chọn
let targets = []; // ô đi được
let topView = false;
let walkTarget = null; // điểm chạm sàn
let pendingSit = null; // {table, seat} đi tới rồi ngồi
const keys = new Set();
let camYaw = 0, camPitch = 0.45, camDist = 5.5;

const me = () => players.get(myId);

// ---------- Màn hình vào quán ----------
let pickedColor = COLORS[Math.floor(Math.random() * COLORS.length)];
for (const c of COLORS) {
  const b = document.createElement('div');
  b.className = 'swatch' + (c === pickedColor ? ' on' : '');
  b.style.background = c;
  b.onclick = () => {
    pickedColor = c;
    document.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('on', s === b));
  };
  $('colors').appendChild(b);
}
$('name').value = localStorage.getItem('goccuadan-name') || '';
const urlRoom = normalizeCode(new URLSearchParams(location.search).get('room'));
if (urlRoom) {
  $('code').value = urlRoom;
  $('enter').classList.add('primary');
  $('host').classList.remove('primary');
}
$('name').addEventListener('keydown', (e) => e.key === 'Enter' && (urlRoom && !serverMode ? enter() : host()));
$('code').addEventListener('keydown', (e) => e.key === 'Enter' && enter());
$('host').onclick = host;
let serverMode = false;
(new URLSearchParams(location.search).has('peer') ? Promise.resolve(false) : hasServer()).then((yes) => {
  if (!yes || myId) return;
  // Có máy chủ: chỉ có một quán chung, không cần mã quán
  serverMode = true;
  document.querySelectorAll('.or, .joinRow').forEach((el) => el.classList.add('hidden'));
  $('host').textContent = 'Vào quán';
  $('host').classList.add('primary');
});
$('enter').onclick = enter;
$('invite').onclick = copyInvite;

function playerName() {
  const name = $('name').value.trim() || 'Khách';
  localStorage.setItem('goccuadan-name', name);
  return name;
}
function busy(on, text = '') {
  $('host').disabled = $('enter').disabled = on;
  $('joinMsg').textContent = text;
}

async function host() {
  if (serverMode) return enterServer();
  const name = playerName();
  busy(true, 'Đang mở quán…');
  try {
    net = await hostCafe(handle, setStatus);
    roomCode = net.code;
    net.send({ type: 'join', name, color: pickedColor });
    history.replaceState(null, '', inviteLink());
  } catch (err) {
    busy(false, 'Không mở được quán (' + (err.type || err.message) + '). Thử lại nhé.');
  }
}

async function enterServer() {
  const name = playerName();
  busy(true, 'Đang vào quán…');
  try {
    net = await joinServer(handle, () => setStatus('Mất kết nối với máy chủ. Tải lại trang để vào lại.'));
    net.send({ type: 'join', name, color: pickedColor });
  } catch (err) {
    busy(false, err.message + '. Máy chủ miễn phí có thể đang khởi động, đợi 1 phút rồi thử lại.');
  }
}

async function enter() {
  const code = normalizeCode($('code').value);
  if (!code) { $('joinMsg').textContent = 'Nhập mã quán bạn bè gửi cho bạn.'; return; }
  const name = playerName();
  busy(true, 'Đang vào quán ' + code + '…');
  try {
    net = await joinCafe(code, handle, () => {
      setStatus('Chủ quán đã đóng quán hoặc mất kết nối. Tải lại trang để vào quán khác.');
      toast('Mất kết nối với quán');
    });
    roomCode = code;
    net.send({ type: 'join', name, color: pickedColor });
  } catch (err) {
    const why = err.type === 'peer-unavailable' || err.message === 'timeout' ? 'Không tìm thấy quán ' + code + '. Kiểm tra lại mã, hoặc chủ quán đã tắt trang.' : 'Lỗi kết nối (' + (err.type || err.message) + ').';
    busy(false, why);
  }
}

function inviteLink() {
  const u = new URL(location.href);
  if (serverMode) { u.search = ''; return u.toString(); }
  u.search = '';
  u.searchParams.set('room', roomCode);
  const peer = new URLSearchParams(location.search).get('peer');
  if (peer) u.searchParams.set('peer', peer);
  return u.toString();
}

async function copyInvite() {
  const link = inviteLink();
  try {
    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) await navigator.share({ title: 'Vào Góc Cờ đánh cờ', url: link });
    else { await navigator.clipboard.writeText(link); toast('Đã sao chép link mời'); }
  } catch {
    prompt('Gửi link này cho bạn bè:', link);
  }
}

function send(msg) {
  net?.send(msg);
}

function handle(msg) {
  switch (msg.type) {
    case 'welcome': {
      myId = msg.id;
      msg.players.forEach(upsertPlayer);
      msg.tables.forEach(updateTable);
      $('join').classList.add('hidden');
      ['hud', 'help', 'chat', 'invite'].forEach((id) => $(id).classList.remove('hidden'));
      $('invite').textContent = serverMode ? 'Mời bạn' : `Mã quán ${roomCode} · Mời bạn`;
      const p = me().data;
      camYaw = 0;
      setStatus(`Chào ${p.name}! Đi tới một bàn và bấm vào ghế để ngồi.`);
      if (net.code && !serverMode) toast('Bạn là chủ quán: giữ trang này mở để bạn bè chơi được');
      break;
    }
    case 'player':
      upsertPlayer(msg.player);
      if (msg.player.id === myId) onMySeatChanged();
      break;
    case 'pos': {
      const p = players.get(msg.id);
      if (p) Object.assign(p.data, { x: msg.x, z: msg.z, ry: msg.ry });
      break;
    }
    case 'leave': {
      const p = players.get(msg.id);
      if (p) { scene.remove(p.av); players.delete(msg.id); }
      updateOnline();
      break;
    }
    case 'table':
      updateTable(msg.table);
      break;
    case 'chat':
      addChat(msg.name, msg.text);
      break;
    case 'error':
      toast(msg.message);
      break;
  }
}

function upsertPlayer(data) {
  let p = players.get(data.id);
  if (!p) {
    const av = makeAvatar(data.color, data.id === myId ? `${data.name} (bạn)` : data.name);
    av.position.set(data.x, 0, data.z);
    av.rotation.y = data.ry;
    scene.add(av);
    p = { data: { ...data }, av, moving: false };
    players.set(data.id, p);
  } else {
    Object.assign(p.data, data);
  }
  if (data.table !== null && data.table !== undefined) {
    const s = seatPos(data.table, data.seat);
    p.av.position.set(s.x, 0, s.z);
    p.av.rotation.y = s.ry;
  }
  updateOnline();
}

function updateOnline() {
  $('online').textContent = `${players.size} người trong quán`;
}

// ---------- Bàn cờ ----------
function updateTable(t) {
  tables[t.id] = t;
  const g = world.tableGroups[t.id];
  const chess = new Chess(t.fen);
  renderPieces(g.pieces, chess.board());
  const mine = me()?.data.table === t.id;
  if (!mine || t.status !== 'playing' || t.turn !== me().data.seat) { selected = mine ? null : selected; targets = mine ? [] : targets; }
  drawMarks(t.id);
  const n = (t.seats.w ? 1 : 0) + (t.seats.b ? 1 : 0);
  const state = t.status === 'playing' ? 'đang đánh' : n === 0 ? 'trống' : n === 1 ? 'chờ đối thủ' : 'vừa xong ván';
  setLabelText(g.label, `Bàn ${t.id + 1} · ${state}`, t.status === 'playing' ? '#a4471f' : '#2f6b4f');
  if (mine) refreshPanel();
}

function drawMarks(id) {
  const t = tables[id];
  if (!t) return;
  let checkSquare = null;
  const chess = new Chess(t.fen);
  if (t.inCheck) {
    for (const row of chess.board()) for (const c of row) if (c && c.type === 'k' && c.color === t.turn) checkSquare = c.square;
  }
  const mine = me()?.data.table === id;
  const captures = mine ? targets.filter((sq) => chess.get(sq)) : [];
  renderMarks(world.tableGroups[id].marks, {
    lastMove: t.lastMove,
    checkSquare,
    selected: mine ? selected : null,
    targets: mine ? targets : [],
    captures,
  });
}

function nameOf(id) {
  return id ? players.get(id)?.data.name ?? '?' : '(trống)';
}

function refreshPanel() {
  const p = me()?.data;
  if (!p || p.table === null) return;
  const t = tables[p.table];
  const color = p.seat === 'w' ? 'Trắng' : 'Đen';
  $('tableTitle').textContent = `Bàn ${t.id + 1} · bạn cầm quân ${color}`;
  let info = `♔ Trắng: <b>${esc(nameOf(t.seats.w))}</b><br>♚ Đen: <b>${esc(nameOf(t.seats.b))}</b><br>`;
  if (t.status === 'waiting') info += 'Đang chờ người ngồi ghế đối diện…';
  else if (t.status === 'playing') {
    info += t.turn === p.seat ? '<b>Tới lượt bạn.</b> Bấm quân rồi bấm ô muốn đi.' : 'Đối thủ đang suy nghĩ…';
    if (t.inCheck) info += '<br><b style="color:#c0392b">Chiếu tướng!</b>';
    if (t.lastMove) info += `<br>Nước vừa đi: ${esc(t.lastMove.san)}`;
  } else if (t.result) {
    const w = t.result.winner;
    info += `<b>${w === null ? 'Hòa' : w === p.seat ? 'Bạn thắng! 🎉' : 'Bạn thua'}</b> · ${esc(t.result.reason)}`;
  }
  $('tableInfo').innerHTML = info;
  $('resignBtn').disabled = t.status !== 'playing';
  $('rematchBtn').disabled = t.status !== 'ended' || !t.seats.w || !t.seats.b;
  setStatus(t.status === 'playing' ? (t.turn === p.seat ? 'Tới lượt bạn' : 'Chờ đối thủ đi') : `Bạn đang ngồi ở Bàn ${t.id + 1}`);
}

function onMySeatChanged() {
  const p = me().data;
  selected = null;
  targets = [];
  if (p.table !== null) {
    $('tablePanel').classList.remove('hidden');
    $('help').classList.add('hidden');
    refreshPanel();
  } else {
    $('tablePanel').classList.add('hidden');
    $('help').classList.remove('hidden');
    $('promo').classList.add('hidden');
    topView = false;
    setStatus('Bạn đang dạo trong quán');
    // Đứng dậy ra phía sau ghế
    const s = me().av.position;
    const ry = me().av.rotation.y;
    s.x += Math.sin(ry) * 0.6;
    s.z += Math.cos(ry) * 0.6;
    camYaw = ry;
    Object.assign(p, { x: s.x, z: s.z, ry });
    send({ type: 'pos', x: s.x, z: s.z, ry });
  }
  tables.forEach((t) => t && drawMarks(t.id));
}

let promoResolve = null;
document.querySelectorAll('#promo button').forEach((b) => {
  b.onclick = () => { $('promo').classList.add('hidden'); promoResolve?.(b.dataset.p); promoResolve = null; };
});

async function clickSquare(sq) {
  const p = me().data;
  const t = tables[p.table];
  if (!t || t.status !== 'playing' || t.turn !== p.seat) return;
  const chess = new Chess(t.fen);
  if (selected && targets.includes(sq)) {
    const piece = chess.get(selected);
    let promotion;
    if (piece.type === 'p' && (sq[1] === '8' || sq[1] === '1')) {
      $('promo').classList.remove('hidden');
      promotion = await new Promise((r) => (promoResolve = r));
    }
    send({ type: 'move', from: selected, to: sq, promotion });
    selected = null;
    targets = [];
  } else {
    const piece = chess.get(sq);
    if (piece && piece.color === p.seat && sq !== selected) {
      selected = sq;
      targets = [...new Set(chess.moves({ square: sq, verbose: true }).map((m) => m.to))];
    } else {
      selected = null;
      targets = [];
    }
  }
  drawMarks(t.id);
}

// ---------- Nút ----------
$('standBtn').onclick = () => send({ type: 'stand' });
$('resignBtn').onclick = () => confirmResign();
$('rematchBtn').onclick = () => send({ type: 'rematch' });
$('viewBtn').onclick = () => {
  topView = !topView;
  $('viewBtn').textContent = topView ? 'Nhìn ngang' : 'Nhìn từ trên';
};
let resignArmed = 0;
function confirmResign() {
  if (Date.now() - resignArmed < 3000) { send({ type: 'resign' }); resignArmed = 0; return; }
  resignArmed = Date.now();
  toast('Bấm "Xin thua" lần nữa để xác nhận');
}

// ---------- Trò chuyện ----------
$('chatInput').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    const text = e.target.value.trim();
    if (text) send({ type: 'chat', text });
    e.target.value = '';
    e.target.blur();
  }
  if (e.key === 'Escape') e.target.blur();
});
function addChat(name, text) {
  const d = document.createElement('div');
  d.innerHTML = `<b>${esc(name)}:</b> ${esc(text)}`;
  $('chatLog').appendChild(d);
  while ($('chatLog').children.length > 40) $('chatLog').firstChild.remove();
  $('chatLog').scrollTop = 1e9;
}

// ---------- Bàn phím & chuột ----------
window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.key === 'Enter' && myId) { $('chatInput').focus(); e.preventDefault(); return; }
  keys.add(e.key.toLowerCase());
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let down = null;
const canvas = renderer.domElement;

canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, yaw: camYaw, pitch: camPitch, dragged: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (Math.hypot(dx, dy) > 6) down.dragged = true;
  if (down.dragged && me()?.data.table === null) {
    camYaw = down.yaw - dx * 0.006;
    camPitch = Math.max(0.1, Math.min(1.3, down.pitch + dy * 0.004));
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (down && !down.dragged) onClick(e);
  down = null;
});
canvas.addEventListener('wheel', (e) => {
  camDist = Math.max(2.5, Math.min(10, camDist + e.deltaY * 0.004));
}, { passive: true });

function onClick(e) {
  if (!myId) return;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const p = me().data;
  if (p.table !== null) {
    const pick = world.tableGroups[p.table].pick;
    const hit = raycaster.intersectObject(pick)[0];
    if (hit) {
      const local = pick.parent.worldToLocal(hit.point.clone());
      const sq = localToSquare(local.x, local.z);
      if (sq) clickSquare(sq);
    }
    return;
  }
  const chair = raycaster.intersectObjects(world.clickables)[0];
  if (chair) {
    const { table, seat } = chair.object.userData;
    const t = tables[table];
    if (t?.seats[seat]) { toast('Ghế này đã có người ngồi'); return; }
    const s = seatPos(table, seat);
    const pos = me().av.position;
    if (Math.hypot(pos.x - s.x, pos.z - s.z) < 2.2) send({ type: 'sit', table, seat });
    else { pendingSit = { table, seat }; walkTarget = new THREE.Vector3(s.x, 0, s.z); }
    return;
  }
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(floorPlane, hit)) {
    walkTarget = hit;
    pendingSit = null;
  }
}

// ---------- Vòng lặp ----------
const clock = new THREE.Clock();
let lastSent = 0;
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 6, 14);
const lookAt = new THREE.Vector3(0, 1, 0);

function step() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();
  const mine = me();

  if (mine && mine.data.table === null) moveMe(mine, dt, now);

  // Người chơi khác: trượt mượt tới vị trí mới
  for (const [id, p] of players) {
    const sitting = p.data.table !== null;
    if (id !== myId && !sitting) {
      const dx = p.data.x - p.av.position.x, dz = p.data.z - p.av.position.z;
      p.moving = Math.hypot(dx, dz) > 0.02;
      p.av.position.x += dx * Math.min(1, dt * 10);
      p.av.position.z += dz * Math.min(1, dt * 10);
      p.av.rotation.y = lerpAngle(p.av.rotation.y, p.data.ry, dt * 10);
    }
    animateAvatar(p.av, dt, p.moving && !sitting, sitting);
  }

  // Khi ngồi: ẩn nhân vật của mình và bảng tên bàn để không che bàn cờ
  const myTable = mine ? mine.data.table : null;
  if (mine) mine.av.visible = myTable === null;
  world.tableGroups.forEach((g, i) => (g.label.visible = myTable !== i));

  updateCamera(mine, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(step);
}

function moveMe(mine, dt, now) {
  const av = mine.av;
  let mx = 0, mz = 0;
  if (keys.has('w') || keys.has('arrowup')) mz -= 1;
  if (keys.has('s') || keys.has('arrowdown')) mz += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  let dir = null;
  if (mx || mz) {
    walkTarget = null;
    pendingSit = null;
    // Đổi hướng phím theo góc camera
    const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
    dir = new THREE.Vector2(mx * cos + mz * sin, -mx * sin + mz * cos).normalize();
  } else if (walkTarget) {
    const d = new THREE.Vector2(walkTarget.x - av.position.x, walkTarget.z - av.position.z);
    const reach = pendingSit ? 1.0 : 0.15;
    if (d.length() < reach) {
      walkTarget = null;
      if (pendingSit) { send({ type: 'sit', ...pendingSit }); pendingSit = null; }
    } else dir = d.normalize();
  }
  mine.moving = !!dir;
  if (dir) {
    const speed = keys.has('shift') ? 5 : 3;
    let nx = av.position.x + dir.x * speed * dt;
    let nz = av.position.z + dir.y * speed * dt;
    // Va chạm đơn giản với bàn, cây, quầy
    for (const c of world.colliders) {
      const dx = nx - c.x, dz = nz - c.z;
      const dist = Math.hypot(dx, dz), min = c.r + 0.3;
      if (dist < min && dist > 1e-4) { nx = c.x + (dx / dist) * min; nz = c.z + (dz / dist) * min; }
    }
    av.position.x = Math.max(-BOUNDS, Math.min(BOUNDS, nx));
    av.position.z = Math.max(-BOUNDS, Math.min(BOUNDS, nz));
    av.rotation.y = lerpAngle(av.rotation.y, Math.atan2(-dir.x, -dir.y), dt * 12);
    if (now - lastSent > 80) {
      lastSent = now;
      send({ type: 'pos', x: av.position.x, z: av.position.z, ry: av.rotation.y });
      Object.assign(mine.data, { x: av.position.x, z: av.position.z, ry: av.rotation.y });
    }
  }
}

function updateCamera(mine, dt) {
  let want, look;
  if (!mine) {
    // Trước khi vào quán: máy quay lượn chậm quanh vườn
    const t = performance.now() / 9000;
    want = new THREE.Vector3(Math.sin(t) * 12, 6, Math.cos(t) * 12);
    look = new THREE.Vector3(0, 0.8, 0);
  } else if (mine.data.table !== null) {
    const tb = TABLES[mine.data.table];
    const side = mine.data.seat === 'w' ? 1 : -1;
    look = new THREE.Vector3(tb.x, TABLE_H, tb.z);
    want = topView
      ? new THREE.Vector3(tb.x, TABLE_H + 2.1, tb.z + side * 0.02)
      : new THREE.Vector3(tb.x, TABLE_H + 1.05, tb.z + side * 1.35);
  } else {
    const p = mine.av.position;
    look = camTarget.set(p.x, 1.0, p.z);
    want = new THREE.Vector3(
      p.x + Math.sin(camYaw) * camDist * Math.cos(camPitch),
      0.6 + camDist * Math.sin(camPitch),
      p.z + Math.cos(camYaw) * camDist * Math.cos(camPitch),
    );
  }
  const k = Math.min(1, dt * 6);
  camPos.lerp(want, k);
  lookAt.lerp(look, k);
  camera.position.copy(camPos);
  camera.lookAt(lookAt);
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

// ---------- Tiện ích ----------
function setStatus(text) { $('status').textContent = text; }
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2500);
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

requestAnimationFrame(step);

// Thêm ?debug vào địa chỉ để thử nghiệm từ bảng điều khiển trình duyệt
if (new URLSearchParams(location.search).has('debug')) window.__game = { send, world, camera, players, tables };
