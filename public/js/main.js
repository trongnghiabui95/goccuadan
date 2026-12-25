import { COLOR_COUNT, DANCES, GENDERS, PEOPLE, lookColor, packLook, peopleOf, unpackLook } from './dancer.js';
import { SKILLS, skillOf } from './skills.js';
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
const saved = Number(disk.get('vutruong-nguoi') ?? NaN);
const pick = Number.isInteger(saved) && saved >= 0 ? unpackLook(saved)
  : { gender: Math.floor(Math.random() * 2), color: Math.floor(Math.random() * COLOR_COUNT) };
pick.person ??= peopleOf(pick.gender)[Math.floor(Math.random() * 6)];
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
function choice(box, group, checked, label, onpick) {
  const l = document.createElement('label'), r = document.createElement('input');
  r.type = 'radio'; r.name = group; r.checked = checked; r.onchange = onpick;
  l.append(r, ...label); $(box).append(l);
}
function drawPeople() {
  $('people-pick').replaceChildren();
  for (const i of peopleOf(pick.gender)) {
    const [id, title] = PEOPLE[i], img = new Image(96, 96);
    img.src = `nguoi/${id}-mat.webp`; img.alt = title;
    choice('people-pick', 'person', i === pick.person, [img], () => { pick.person = i; dress(); });
  }
}
GENDERS.forEach(([, text], i) => choice('genders', 'gender', pick.gender === i, [text], () => {
  pick.gender = i;
  if (!peopleOf(i).includes(pick.person)) pick.person = (pick.person + 6) % 12;
  drawPeople(); dress();
}));
drawPeople();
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
  disk.set('vutruong-ten', name); disk.set('vutruong-nguoi', look);
  preview.run(false);
  if (scene) return;
  scene = new Scene($('canvas'), $('screen'), (x, z) => { if (stage.id !== me) send({ type: 'move', x, z }); });
  scene.clock = serverNow;
  screen = new ScreenPlayer($('screen'), {
    playing: (id, at, duration) => send({ type: 'song-playing', id, at, duration }),
    error: (id) => send({ type: 'song-error', id }),
    state: (s) => {
      $('unblock').hidden = s !== 'blocked'; $('reload').hidden = s !== 'stuck';
      $('video-state').textContent = { loading: 'Đang tải video…', blocked: 'Video đang dừng.', stuck: 'Video chưa chạy.' }[s] ?? '';
    },
  }, serverNow);
  const fit = () => scene.layout($('scene').clientWidth, $('scene').clientHeight);
  new ResizeObserver(fit).observe($('scene'));
  fit();
  const idle = () => scene.setIdle(['Chưa có nhạc', 'Đăng ký bài đầu tiên để mở màn']);
  idle();
  Promise.all([document.fonts.load('64px Bungee', 'Chưa có nhạc'), document.fonts.load('600 24px "Be Vietnam Pro"', 'Đăng ký để mở màn')]).then(idle, () => {});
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
    case 'moves':
      for (const [id, x, z, dance] of m.u) { const u = people.get(id); if (u) { Object.assign(u, { x, z, dance }); scene.setPerson(u, id === me); } }
      return;
    case 'skill': return scene.skill(m.id, m.skill, m.combo);
    case 'leave': people.delete(m.id); scene.removePerson(m.id); return countPeople();
    case 'chat': addChat(m); if (m.id) scene.say(m.id, m.text); return;
    case 'music': music = m; return drawMusic();
    case 'need': if (music) { music.need = m.need; drawMusic(); } return;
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
// Chat và hàng chờ thay nhau dùng cả phần dưới của cột, nên hàng chờ dài mấy cũng không lấn chỗ chat
for (const b of $('tabs').children) b.onclick = () => openTab(b.dataset.tab);
function openTab(tab) {
  $('side').dataset.tab = tab;
  for (const o of $('tabs').children) o.setAttribute('aria-selected', o.dataset.tab === tab);
  if (tab === 'talk') { unread = 0; drawUnread(); $('chat').scrollTop = $('chat').scrollHeight; }
}
openTab(matchMedia('(max-width:860px), (max-height:520px)').matches ? 'music' : 'talk');

// ---- nhạc ----
function drawMusic() {
  const s = music.song;
  scene.setPlaying(Boolean(s));
  screen.show(s);
  $('now-title').textContent = s ? s.title : 'Chưa có bài nào';
  $('now-by').textContent = s ? `${s.by} đăng ký` : 'Nhập tên bài hát bên dưới để mở màn.';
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
$('reload').onclick = () => screen.reload();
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
  b.onclick = () => setDance(id);
  $('dances').append(b); $('dance-pick').append(new Option(label, id));
}
// Màn hình nhỏ dùng danh sách chọn thay cho hàng nút
$('dance-pick').onchange = (e) => setDance(e.target.value);
function setDance(id) { dance = id; disk.set('vutruong-dieu', id); send({ type: 'dance', dance: id }); drawDances(); }
function drawDances() { $('dance-pick').value = dance; for (const b of $('dances').children) b.setAttribute('aria-checked', b.dataset.id === dance); }
drawDances();

// Kỹ năng: bấm nút hoặc phím 1-6. Mỗi chiêu hồi riêng, đang diễn thì các chiêu khác chờ diễn xong.
const cool = new Map(SKILLS.map(([id]) => [id, { until: 0, own: false }]));
let cooling = 0;
function doSkill(id) {
  const now = performance.now(), [, , sec, rest] = skillOf(id);
  if (!inside || now < cool.get(id).until) return;
  send({ type: 'skill', skill: id });
  if (matchMedia('(max-height:520px)').matches) openSkills(false);          // điện thoại nằm ngang: bảng che gần hết sàn nên đóng lại
  for (const [key, c] of cool) {
    const own = key === id, until = now + (own ? rest : sec) * 1000;
    if (until <= c.until) continue;
    c.until = until; c.own = own;
    c.b.style.setProperty('--rest', until - now + 'ms'); c.b.classList.remove('cool', 'ready'); void c.b.offsetWidth; c.b.classList.add('cool'); c.b.setAttribute('aria-disabled', 'true');
  }
  drawCool(); cooling ||= setInterval(drawCool, 100);
}
/** Số giây còn lại trên nút; hồi xong thì nút loé sáng. */
function drawCool() {
  const now = performance.now(); let busy = false;
  for (const c of cool.values()) {
    const left = c.until - now, on = left > 0; busy ||= on;
    c.n.textContent = on && c.own ? Math.ceil(left / 1000) : '';
    if (on || !c.b.classList.contains('cool')) continue;
    c.b.classList.remove('cool'); if (c.own) c.b.classList.add('ready'); c.own = false; c.b.removeAttribute('aria-disabled');
  }
  if (!busy) { clearInterval(cooling); cooling = 0; }
}
SKILLS.forEach(([id, label, , rest, color, icon], i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.title = `Phím ${i + 1}, hồi ${rest} giây`; b.style.setProperty('--c', color); b.onclick = () => doSkill(id);
  b.innerHTML = `<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><b></b></i><span>${label}</span>`;
  Object.assign(cool.get(id), { b, n: b.querySelector('b') });
  $('skills').append(b);
});
function openSkills(on) { $('skills').classList.toggle('open', on); $('skill-btn').setAttribute('aria-expanded', on); scene.cover = on ? $('skills').offsetHeight : 0; }
$('skill-btn').onclick = () => openSkills(!$('skills').classList.contains('open'));
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, select, textarea')) return;
  const s = SKILLS[e.key - 1]; if (s) doSkill(s[0]);
});

const small = matchMedia('(max-width:860px), (max-height:520px)');
function drawStage() {
  const at = stage.line.indexOf(me), on = stage.id === me;
  const left = Math.max(0, Math.ceil((stage.until - serverNow()) / 1000));
  const b = $('stage-btn');
  b.classList.toggle('on', on || at >= 0);
  if (small.matches) b.textContent = on ? (left ? `Xuống (${left}s)` : 'Xuống') : at >= 0 ? `Thứ ${at + 1}, huỷ` : stage.line.length ? `Lên sân khấu (${stage.line.length})` : 'Lên sân khấu';
  else b.textContent = on ? (left ? `Xuống sân khấu (${left}s)` : 'Xuống sân khấu')
    : at >= 0 ? `Bạn thứ ${at + 1}, bấm để huỷ`
    : stage.line.length ? `Xin lên sân khấu (${stage.line.length} chờ)` : 'Xin lên sân khấu';
}
$('stage-btn').onclick = () => send({ type: stage.id === me || stage.line.includes(me) ? 'stage-leave' : 'stage-join' });
setInterval(() => inside && stage.id === me && drawStage(), 500);
