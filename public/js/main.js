import { DANCES, GENDERS, STYLES, lookColor, packLook, unpackLook } from './dancer.js';
import { Preview, Scene } from './scene.js';
import { ScreenPlayer } from './player.js';

const $ = (id) => document.getElementById(id);
const store = (area) => ({
  get: (k) => { try { return area().getItem(k); } catch { return null; } },
  set: (k, v) => { try { area().setItem(k, v); } catch { /* trình duyệt chặn lưu */ } },
});
const disk = store(() => localStorage), tab = store(() => sessionStorage);

const token = tab.get('vutruong-ve') ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
tab.set('vutruong-ve', token);
let name = disk.get('vutruong-ten') ?? '';
const randomColor = () => Math.floor(Math.random() * 30_000);
const saved = Number(disk.get('vutruong-nhanvat') ?? NaN);
const pick = Number.isInteger(saved) && saved >= 0 ? unpackLook(saved)
  : { gender: Math.floor(Math.random() * 2), style: Math.floor(Math.random() * STYLES.length), color: randomColor() };
let look = packLook(pick);
let dance = DANCES.some(([id]) => id === disk.get('vutruong-dieu')) ? disk.get('vutruong-dieu') : 'lac-lu';

let ws, me = null, inside = false, offset = 0, bestTrip = Infinity, retry = 0, stopped = false;
let music = { song: null, queue: [], need: 1 }, stage = { id: null, until: 0, line: [] };
const people = new Map();
let scene, screen;
const serverNow = () => Date.now() + offset;
const send = (msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };

// ---- cửa vào ----
const preview = new Preview($('preview'));
$('name').value = name;
preview.show(look, dance);
const dress = () => { look = packLook(pick); preview.show(look, dance); };
$('reroll').onclick = () => { pick.color = randomColor(); dress(); };
for (const [box, key, names] of [['genders', 'gender', GENDERS.map((g) => g[1])], ['styles', 'style', STYLES.map((s) => s[0])]]) {
  names.forEach((text, i) => {
    const l = document.createElement('label'), r = document.createElement('input');
    r.type = 'radio'; r.name = key; r.checked = pick[key] === i;
    r.onchange = () => { pick[key] = i; dress(); };
    l.append(r, text); $(box).append(l);
  });
}
$('door').onsubmit = (e) => {
  e.preventDefault();
  name = $('name').value.trim();
  if (!name) { $('door-msg').textContent = 'Bạn nhập tên trước nhé.'; return $('name').focus(); }
  $('enter').disabled = true;
  $('door-msg').textContent = 'Đang mở cửa, có khi mất khoảng một phút.';
  stopped = false;
  connect();
};

function connect() {
  bestTrip = Infinity;
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const mine = ws;
  ws.onopen = () => { send({ type: 'join', name, look, dance, token }); ping(); };
  ws.onmessage = (e) => { if (mine === ws) receive(JSON.parse(e.data)); };
  ws.onclose = () => {
    if (mine !== ws || stopped) return;
    if (inside) notice('Mất kết nối, đang vào lại…', true);
    setTimeout(connect, Math.min(10_000, 1000 * 2 ** retry++));
  };
}
const ping = () => send({ type: 'ping', c: Date.now() });
setInterval(() => inside && ping(), 20_000);

function backToDoor(text) {
  stopped = true; inside = false; ws.close();
  screen?.show(null);
  document.body.classList.add('outside'); preview.run(true);
  $('enter').disabled = false; $('door-msg').textContent = text;
}

function openClub() {
  inside = true;
  document.body.classList.remove('outside');
  disk.set('vutruong-ten', name); disk.set('vutruong-nhanvat', look);
  preview.run(false);
  if (scene) return;
  scene = new Scene($('canvas'), (x, z) => { if (stage.id !== me) send({ type: 'move', x, z }); });
  scene.clock = serverNow;
  screen = new ScreenPlayer($('screen'), {
    playing: (id, at, duration) => send({ type: 'song-playing', id, at, duration }),
    error: (id) => send({ type: 'song-error', id }),
    blocked: (yes) => { $('unblock').hidden = !yes; },
  }, serverNow);
  const fit = () => {
    const r = scene.layout($('scene').clientWidth, $('scene').clientHeight);
    if (r) for (const k in r) $('screen').style[k] = r[k] + 'px';
  };
  new ResizeObserver(fit).observe($('scene'));
  fit();
  const idle = () => scene.setIdle(['Chưa có nhạc', 'Dán link YouTube để mở màn']);
  idle();
  Promise.all([document.fonts.load('64px Bungee', 'Chưa có nhạc'), document.fonts.load('600 24px "Be Vietnam Pro"', 'Dán để mở màn')]).then(idle, () => {});
}

// ---- tin từ máy chủ ----
function receive(m) {
  switch (m.type) {
    case 'refused': return backToDoor(m.text);
    case 'replaced': return backToDoor('Bạn đã vào vũ trường ở một tab khác.');
    case 'welcome':
      me = m.you; retry = 0; offset = m.t - Date.now();
      openClub(); hideNotice();
      people.clear(); scene.clearPeople(); $('chat').replaceChildren();
      m.users.forEach(putPerson); m.chat.forEach((c) => addChat(c, true));
      return;
    case 'pong': {
      const now = Date.now(), trip = now - m.c;
      if (trip <= bestTrip + 50) { bestTrip = Math.min(bestTrip, trip); offset = m.t + trip / 2 - now; }
      return;
    }
    case 'user': return putPerson(m.user);
    case 'leave': people.delete(m.id); scene.removePerson(m.id); return countPeople();
    case 'chat': addChat(m); if (m.id) scene.say(m.id, m.text); return;
    case 'music': music = m; return drawMusic();
    case 'stage': stage = m; scene.setPerformer(m.id); return drawStage();
    case 'song-added': $('link').value = ''; $('add').querySelector('button').disabled = false; return;
    case 'notice': $('add').querySelector('button').disabled = false; return notice(m.text);
  }
}

function putPerson(u) { people.set(u.id, u); scene.setPerson(u, u.id === me); countPeople(); }
function countPeople() { $('people-n').textContent = `${people.size} người`; }

let noticeTimer;
function notice(text, stay) {
  $('notice').textContent = text; $('notice').hidden = false;
  clearTimeout(noticeTimer);
  if (!stay) noticeTimer = setTimeout(hideNotice, 5000);
}
function hideNotice() { $('notice').hidden = true; }

// ---- chat ----
let unread = 0;
function addChat(m, old) {
  const box = $('chat'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  const li = document.createElement('li');
  if (m.system) li.className = 'system';
  else {
    const b = document.createElement('b');
    b.textContent = m.name; b.style.color = people.has(m.id) ? lookColor(people.get(m.id).look) : '';
    li.append(b);
  }
  li.append(m.text);
  box.append(li);
  while (box.children.length > 200) box.firstChild.remove();
  if (atEnd || m.id === me || old) box.scrollTop = box.scrollHeight;
  if (!old && !m.system && $('side').dataset.tab !== 'talk') { unread++; drawUnread(); }
}
function drawUnread() { $('unread').textContent = unread > 9 ? '9+' : unread; $('unread').hidden = !unread; }
$('say').onsubmit = (e) => {
  e.preventDefault();
  const text = $('text').value.trim();
  if (!text) return;
  if (ws?.readyState !== 1) return notice('Đang mất kết nối, tin chưa gửi được.');
  send({ type: 'chat', text }); $('text').value = '';
};
for (const b of $('tabs').children) b.onclick = () => {
  $('side').dataset.tab = b.dataset.tab;
  for (const o of $('tabs').children) o.setAttribute('aria-selected', o === b);
  if (b.dataset.tab === 'talk') { unread = 0; drawUnread(); $('chat').scrollTop = $('chat').scrollHeight; }
};

// ---- nhạc ----
function drawMusic() {
  const s = music.song;
  scene.playing = Boolean(s);
  screen.show(s);
  $('now-title').textContent = s ? s.title : 'Chưa có bài nào';
  $('now-by').textContent = s ? `${s.by} đăng ký` : 'Dán link YouTube bên dưới để mở màn.';
  $('now-bar').hidden = !s;
  if (s) {
    const own = s.byId === me, voted = s.votes.includes(me);
    $('skip').textContent = own ? 'Rút bài của mình' : `${voted ? 'Đã vote bỏ' : 'Vote bỏ bài'} ${s.votes.length}/${music.need}`;
    $('skip').classList.toggle('on', voted);
    $('skip').setAttribute('aria-pressed', voted);
  }
  $('queue-n').textContent = music.queue.length || '';
  $('queue').replaceChildren(...(music.queue.length ? music.queue.map((q) => {
    const li = document.createElement('li'), d = document.createElement('div'), b = document.createElement('b'), by = document.createElement('small');
    b.textContent = b.title = q.title; by.textContent = q.byId === me ? 'Bạn đăng ký' : q.by;
    d.append(b, by); li.append(d);
    if (q.byId === me) {
      const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Rút';
      x.setAttribute('aria-label', `Rút bài ${q.title}`); x.onclick = () => send({ type: 'song-remove', id: q.id });
      li.append(x);
    }
    return li;
  }) : [Object.assign(document.createElement('li'), { className: 'empty', textContent: 'Hàng chờ đang trống.' })]));
}
$('skip').onclick = () => music.song && send({ type: 'song-skip', id: music.song.id });
$('unblock').onclick = () => screen.play();
$('add').onsubmit = (e) => {
  e.preventDefault();
  const link = $('link').value.trim();
  if (!link) return $('link').focus();
  if (ws?.readyState !== 1) return notice('Đang mất kết nối, chưa thêm được bài.');
  const b = $('add').querySelector('button');
  b.disabled = true; setTimeout(() => { b.disabled = false; }, 8000);
  send({ type: 'song-add', link });
};

// ---- điệu nhảy và sân khấu ----
for (const [id, label] of DANCES) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = label; b.setAttribute('role', 'radio'); b.dataset.id = id;
  b.onclick = () => { dance = id; disk.set('vutruong-dieu', id); send({ type: 'dance', dance: id }); drawDances(); };
  $('dances').append(b);
}
function drawDances() { for (const b of $('dances').children) b.setAttribute('aria-checked', b.dataset.id === dance); }
drawDances();

function drawStage() {
  const at = stage.line.indexOf(me), on = stage.id === me;
  const left = Math.max(0, Math.ceil((stage.until - serverNow()) / 1000));
  const b = $('stage-btn');
  b.classList.toggle('on', on || at >= 0);
  b.textContent = on ? (left ? `Xuống sân khấu (${left}s)` : 'Xuống sân khấu')
    : at >= 0 ? `Bạn thứ ${at + 1}, bấm để huỷ`
    : stage.line.length ? `Xin lên sân khấu (${stage.line.length} chờ)` : 'Xin lên sân khấu';
}
$('stage-btn').onclick = () => send({ type: stage.id === me || stage.line.includes(me) ? 'stage-leave' : 'stage-join' });
setInterval(() => inside && stage.id === me && drawStage(), 500);
