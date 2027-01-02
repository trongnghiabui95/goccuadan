// Giao diện: thanh thông tin, cửa hàng xây dựng, bảng chuồng, sổ tay, cài đặt.
import { N, PATHS, BIOMES, SPECIES, ITEMS, RARE, OFFLINE, MISSIONS } from './data.js';
import { play, toggle, soundOn, musicOn, toggleMusic } from './sound.js';
const $ = (id) => document.getElementById(id), vn = (n) => Math.round(n).toLocaleString('vi-VN');
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TOTAL = Object.keys(SPECIES).length;
const TABS = [['duong', 'Đường đi'], ['chuong', 'Chuồng'], ['thu', 'Động vật'], ['do', 'Cây & trang trí'], ['quan', 'Dịch vụ'], ['vui', 'Trò chơi'], ['doi', 'Di chuyển'], ['pha', 'Phá dỡ']];
const HINT = { duong: 'Bấm hoặc kéo trên mặt đất để lát đường', chuong: 'Kéo một khung chữ nhật để dựng chuồng, nhỏ nhất 3 x 3 ô', thu: 'Chọn con thú rồi bấm vào chuồng đúng môi trường sống', do: 'Bấm vào ô trống để đặt, phím R để xoay', quan: 'Đặt sát đường đi thì khách mới vào được, phím R để xoay', vui: 'Đặt sát đường đi. Riêng ga tàu phải sát hàng rào ngoài cùng, đường ray tự chạy quanh vườn', doi: 'Bấm vào một món đồ, rồi bấm chỗ mới', pha: 'Bấm vào thứ muốn phá. Đường hoàn đủ tiền, đồ và chuồng hoàn một nửa' };

export class UI {
  constructor(g) { // g: { sim, thumbs, setTool, focus, save, reset, photo, setSpeed, speed, quality, setQuality }
    this.g = g; this.tab = 'duong'; this.filter = ''; this.sex = {}; this.info = null; this.last = {};
    $('zooname').textContent = g.sim.s.name ?? 'Vườn Thú Vui Vãi'; $('stars').textContent = '★★★★★';
    document.querySelectorAll('[data-sp]').forEach((b) => b.onclick = () => { g.setSpeed(+b.dataset.sp); play('tap'); });
    $('gate').onclick = () => { g.sim.s.open = !g.sim.s.open; play('tap'); }; $('b-build').onclick = () => this.build(!this.open); $('b-book').onclick = () => this.book(); $('b-set').onclick = () => this.settings(); $('stars').onclick = () => this.rating(); $('b-photo').onclick = () => g.photo(); $('b-watch').onclick = () => { play('tap'); g.watch(); };
    $('b-sound').classList.toggle('off', !soundOn()); $('b-sound').onclick = () => $('b-sound').classList.toggle('off', !toggle());
    TABS.forEach(([k, t], i) => { const b = el('button', '', `${t} <kbd>${i + 1}</kbd>`); b.setAttribute('role', 'tab'); b.onclick = () => { this.tab = k; this.filter = ''; this.draw(); play('tap'); }; b.dataset.k = k; $('tabs').append(b); });
    const u = el('button', '', 'Hoàn tác'); u.id = 'undo'; u.onclick = () => this.undo(); $('tabs').append(u);
    this.low = matchMedia('(max-height:500px)'); this.low.onchange = () => this.open && this.draw();
    const mini = $('mini'), go = (e) => { const r = mini.getBoundingClientRect(); g.focus((e.clientX - r.left - 6) / (r.width - 12) * N * 2, (e.clientY - r.top - 6) / (r.height - 12) * N * 2); }; mini.onpointerdown = (e) => { mini.setPointerCapture(e.pointerId); go(e); }; mini.onpointermove = (e) => { if (e.buttons) go(e); };
    $('dlg').addEventListener('click', (e) => { if (e.target === $('dlg')) $('dlg').close(); });
    addEventListener('keydown', (e) => { if (e.target.matches?.('input') || $('dlg').open) return; const i = +e.key - 1; if (i >= 0 && i < TABS.length) { this.build(true); this.tab = TABS[i][0]; this.filter = ''; this.draw(); } if (e.key === 'Escape') { this.info ? this.panel(null) : this.build(false); } if (e.key === 'b') this.build(!this.open); if (e.key === ' ') { e.preventDefault(); g.setSpeed(g.speed() ? 0 : 1); } if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); this.undo(); } });
  }
  undo() { if (this.g.sim.undo()) { play('put'); this.toast('Đã hoàn tác'); } else play('no'); }
  build(on) { this.open = on; $('shop').hidden = !on; $('low').hidden = on; document.body.classList.toggle('build', on); const b = $('b-build'); b.classList.toggle('on', on); b.querySelector('span').textContent = on ? 'Xong' : 'Xây dựng'; if (on) { this.panel(null); this.draw(); } else this.g.setTool(null); play('tap'); }
  draw() {
    if (this.low.matches) this.filter = ''; // màn hình thấp ẩn hàng lọc
    const { sim, thumbs, setTool } = this.g, tab = this.tab, C = $('cards'), chips = $('chips'); document.querySelectorAll('#tabs [data-k]').forEach((b) => { b.classList.toggle('on', b.dataset.k === tab); if (b.dataset.k === tab) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); $('hint').textContent = HINT[tab]; C.textContent = ''; chips.textContent = '';
    const card = (img, name, cost, note, tool, pickKey) => { const b = el('button', 'it', `<img alt="" src="${img}"><b>${name}</b><i>${cost}</i>${note ? `<small>${note}</small>` : ''}`); b.onclick = () => { this.sel = pickKey; C.querySelectorAll('.it').forEach((q) => q.classList.toggle('on', q === b)); setTool(tool()); play('tap'); }; b.dataset.key = pickKey; C.append(b); return b; };
    const chip = (list) => list.forEach(([k, t]) => { const b = el('button', k === this.filter ? 'on' : '', t); b.onclick = () => { this.filter = k; this.draw(); }; chips.append(b); });
    if (tab === 'duong') for (const [k, p] of Object.entries(PATHS)) card(thumbs['p-' + k], p.name, p.cost + ' xu/ô', '', () => ({ kind: 'path', k }), k);
    if (tab === 'chuong') for (const [k, b] of Object.entries(BIOMES)) card(thumbs['b-' + k], b.name, b.cost + ' xu/ô', '', () => ({ kind: 'hab', b: k }), k);
    if (tab === 'thu') {
      chip([['', 'Tất cả'], ...Object.entries(BIOMES).map(([k, b]) => [k, b.name])]);
      for (const [k, d] of Object.entries(SPECIES).sort((a, b) => a[1].cost - b[1].cost)) { if (this.filter && d.biome !== this.filter) continue; const b = card(thumbs[k], d.name, vn(d.cost) + ' xu', BIOMES[d.biome].name, () => ({ kind: 'animal', sp: k, sex: this.sex[k] ?? 'f' }), k); const s = el('div', 'sex'); for (const [q, t] of [['f', '♀ Cái'], ['m', '♂ Đực']]) { const p = el('span', q + ((this.sex[k] ?? 'f') === q ? ' on' : ''), t); p.onclick = () => { this.sex[k] = q; s.querySelectorAll('span').forEach((z) => z.classList.toggle('on', z === p)); }; s.append(p); } b.append(s); }
    }
    if (tab === 'do') { chip([['', 'Tất cả'], ['cay', 'Cây xanh'], ['trang-tri', 'Trang trí']]); for (const [k, i] of Object.entries(ITEMS)) if (i.g !== 'dich-vu' && i.g !== 'vui' && (!this.filter || i.g === this.filter)) card(thumbs['i-' + k], i.name, vn(i.cost) + ' xu', '', () => ({ kind: 'item', k }), k); }
    if (tab === 'quan') for (const [k, i] of Object.entries(ITEMS)) if (i.g === 'dich-vu') card(thumbs['i-' + k], i.name, vn(i.cost) + ' xu', i.price ? `Thu ${i.price} xu mỗi lượt` : 'Khách cần lắm', () => ({ kind: 'item', k }), k);
    if (tab === 'vui') for (const [k, i] of Object.entries(ITEMS)) if (i.g === 'vui') card(thumbs['i-' + k], i.name, vn(i.cost) + ' xu', `Vé ${i.price} xu, ${i.seats} chỗ`, () => ({ kind: 'item', k }), k);
    if (tab === 'pha') setTool({ kind: 'del' }); else if (tab === 'doi') setTool({ kind: 'move' }); else { const f = [...C.children].find((b) => b.dataset.key === this.sel) ?? C.firstElementChild; f?.click(); }
  }
  hint(t) { if (this.open) $('hint').textContent = t || HINT[this.tab]; }
  toast(t, cls = '', ms = 2600) { const L = $('toasts'); if ([...L.children].some((q) => q.textContent === t)) return; const e = el('div', 'toast ' + cls); e.textContent = t; L.append(e); while (L.children.length > 4) L.firstChild.remove(); setTimeout(() => e.remove(), ms); }

  // Thẻ giới thiệu khi có loài mới
  found(sp) { const d = SPECIES[sp], F = $('found'); F.innerHTML = `<img alt="" src="${this.g.thumbs[sp]}"><div><small>Thêm vào sổ tay ${this.g.sim.s.seen.length}/${TOTAL}</small><b>${d.name}</b><p>${d.fact}</p></div>`; F.hidden = false; F.style.animation = 'none'; void F.offsetWidth; F.style.animation = ''; clearTimeout(this.ft); this.ft = setTimeout(() => { F.hidden = true; }, 7500); F.onclick = () => { F.hidden = true; }; }

  // --- bảng chuồng ---
  panel(h) { this.info = h?.id ?? null; $('info').hidden = !h; if (h) { this.infoKey = ''; this.drawInfo(); } }
  drawInfo() {
    const { sim, thumbs } = this.g, h = sim.hab(this.info), P = $('info'); if (!h) return this.panel(null); const A = sim.animalsIn(h), j = sim.joy(h), cost = sim.upCost(h), lv = sim.lv(h), fed = sim.treated(h), key = [lv, fed, A.map((a) => a.id + '.' + a.age).join(), j.v | 0, sim.version, cost > sim.s.coins].join('|'); if (key === this.infoKey) return; this.infoKey = key; const top = P.scrollTop;
    const g = (t, v) => `<div class="gauge"><span>${t}</span><div class="bar"><i class="${v < 40 ? 'low' : ''}" style="width:${v}%"></i></div><span>${Math.round(v)}</span></div>`;
    P.innerHTML = `<div class="row"><h2>Chuồng ${BIOMES[h.b].name}</h2><button class="x" aria-label="Đóng">×</button></div>${A.length ? `<p class="lv"><b>Cấp ${lv}</b><span>${sim.boost(h) > 1 ? `Khách trả thêm ${Math.round((sim.boost(h) - 1) * 100)}%` : 'Nâng cấp để khách trả thêm'}</span></p>` + g('Vui', j.v) : '<p style="margin:0">Chuồng đang trống. Mở Xây dựng, chọn Động vật để thả thú vào.</p>'}${j.why.length ? `<small>${esc(j.why.join(', '))}</small>` : ''}${sim.beside(h.x, h.z, h.w, h.h).length ? '' : '<small style="color:var(--red)">Chưa có đường đi sát chuồng nên khách không xem được</small>'}<div class="row"><button class="btn up" id="i-u" style="flex:1">${cost ? `Nâng cấp ${vn(cost)} xu` : 'Đã cấp cao nhất'}</button><button class="btn alt" id="i-f">${fed ? 'Đang no nê' : 'Cho ăn vặt'}</button></div>`;
    for (const a of A) { const d = SPECIES[a.sp], e = el('div', 'pet', `<img alt="" src="${thumbs[a.sp]}"><div><b>${esc(a.name)}</b><small>${d.name} ${a.sex === 'f' ? 'cái' : 'đực'}${a.age < 3 ? ', bé con' : ''}${a.rare ? `, <span class="rare"><i style="background:${RARE[a.rare].dot}"></i>${RARE[a.rare].name}</span>` : ''}</small></div>`), b = el('button', 'btn bad', `Bán ${vn(sim.sellPrice(a))}`); b.onclick = () => { if (b.dataset.sure) { sim.sell(a.id); play('coin'); this.infoKey = ''; } else { b.dataset.sure = 1; b.textContent = 'Chắc chứ?'; setTimeout(() => { delete b.dataset.sure; b.textContent = `Bán ${vn(sim.sellPrice(a))}`; }, 2500); } }; e.append(b); P.append(e); }
    P.querySelector('.x').onclick = () => this.panel(null); const f = $('i-f'), u = $('i-u'), act = (e, k) => { if (e) { this.toast(e, 'bad'); play('no'); } else { play(k); this.drawInfo(); } }; f.disabled = !A.length || fed; u.disabled = !cost || cost > sim.s.coins; f.onclick = () => act(sim.treat(h), 'put'); u.onclick = () => act(sim.upgrade(h), 'win'); P.scrollTop = top;
  }

  // --- hộp thoại ---
  dialog(title, body) { const d = $('dlg'); d.innerHTML = `<div class="row"><h2>${title}</h2><button class="x" aria-label="Đóng">×</button></div>`; d.append(body); d.querySelector('.x').onclick = () => d.close(); if (!d.open) d.showModal(); }
  book() {
    const { sim, thumbs, focus } = this.g, w = el('div', 'book'); for (const [k, d] of Object.entries(SPECIES)) { const L = sim.s.animals.filter((a) => a.sp === k), seen = sim.s.seen.includes(k), a = el('article', seen ? '' : 'un', `<img alt="" src="${thumbs[k]}"><b>${d.name}</b><small>${BIOMES[d.biome].name}, giá ${vn(d.cost)} xu, cần ${d.room} ô</small>${seen ? `<span>${d.fact}</span><small>Ăn: ${d.eat}</small><div class="vars"><small>Màu hiếm:</small>${Object.entries(RARE).map(([q, r]) => { const has = sim.s.vars[k]?.includes(q); return `<i class="${has ? '' : 'no'}" style="background:${has ? r.dot : 'none'}" title="${has ? r.name : 'Chưa gặp'}"></i>`; }).join('')}</div>` : '<span>Nuôi thử để mở trang này.</span>'}`); if (L.length) { const b = el('button', 'btn alt', `Tìm trong vườn (${L.length})`); b.onclick = () => { const h = sim.hab(L[0].hab); $('dlg').close(); focus((h.x + h.w / 2) * 2, (h.z + h.h / 2) * 2, 24); this.build(false); this.panel(h); }; a.append(b); } w.append(a); } this.dialog(`Sổ tay động vật ${sim.s.seen.length}/${Object.keys(SPECIES).length}`, w);
  }
  rating() { const { sim } = this.g, s = sim.s, kinds = new Set(s.animals.map((a) => a.sp)).size, w = el('div'); w.innerHTML = `<p>Vườn thú đang đạt <b>${s.stars.toFixed(1)} sao</b>. Sao càng cao, khách càng đông.</p><p>Số loài thú: ${kinds}/${TOTAL}</p><p>Khách hài lòng: ${Math.round(s.mood)}/100</p><p>Dịch vụ đã có: ${new Set(s.items.map((i) => ITEMS[i.k].need).filter((n) => n && n !== 'vui')).size}/5 (ăn, uống, ghế nghỉ, vệ sinh, quà)</p><p>Trò chơi đã có: ${new Set(s.items.filter((i) => ITEMS[i.k].g === 'vui').map((i) => i.k)).size}/6, đã đón ${vn(s.stats.rides ?? 0)} lượt chơi</p><p>Cây cối, trang trí: ${s.items.reduce((q, i) => q + (ITEMS[i.k].green ?? 0), 0)}/140 điểm đẹp</p><p>Tổng khách đã đón: ${vn(s.stats.guests)}. Khách VIP: ${s.stats.vip ?? 0}. Bé thú chào đời: ${s.stats.births}, trong đó ${s.stats.rare ?? 0} bé màu hiếm.</p>`; this.dialog('Đánh giá', w); }
  back(n, sec) { const w = el('div', 'back'), h = Math.floor(sec / 3600), m = Math.round(sec % 3600 / 60); w.innerHTML = `<p>Bạn đi vắng ${h ? h + ' giờ ' : ''}${m} phút. Cả vườn vẫn đón khách và để dành cho bạn:</p><p class="coin big">${vn(n)} xu</p>`; const b = el('button', 'btn', 'Nhận xu'); b.onclick = () => { $('dlg').close(); play('coin'); }; w.append(b); this.dialog('Mừng bạn quay lại', w); }
  settings() {
    const { sim } = this.g, s = sim.s, w = el('div', 'set'); w.innerHTML = `<label>Tên vườn thú<input id="q-n" type="text" maxlength="24" value="${esc(s.name ?? 'Vườn Thú Vui Vãi')}"></label><label>Giá vé <b id="q-pv"></b><input id="q-p" type="range" min="5" max="60" step="5" value="${s.price}"></label><small>Nhân viên tự cho thú ăn và dọn chuồng. Khi bạn đi vắng vườn vẫn kiếm xu, tối đa ${OFFLINE.cap / 3600} giờ mỗi lần.</small><div class="row"><span>Nhạc nền</span><button class="btn" id="q-s"></button></div><div class="row"><span>Đồ hoạ</span><span class="row" id="q-q"></span></div><div class="row"><a class="btn alt" href="../" style="text-decoration:none;display:grid;place-items:center">Về trang chủ</a><button class="btn bad" id="q-r">Xây lại từ đầu</button></div>`;
    this.dialog('Quản lý vườn thú', w); const show = () => { $('q-pv').textContent = s.price + ' xu' + (s.price > 40 ? ', hơi đắt nên ít khách' : ''); }; show();
    $('q-n').onchange = (e) => { s.name = e.target.value.trim() || 'Vườn Thú Vui Vãi'; $('zooname').textContent = s.name; this.g.rename(s.name); }; $('q-p').oninput = (e) => { s.price = +e.target.value; show(); };
    const nh = $('q-s'), ns = (v) => { nh.textContent = v ? 'Đang bật' : 'Đang tắt'; nh.classList.toggle('alt', !v); }; ns(musicOn()); nh.onclick = () => ns(toggleMusic());
    for (const [k, t] of [['thap', 'Nhẹ'], ['vua', 'Vừa'], ['cao', 'Đẹp']]) { const b = el('button', 'btn' + (this.g.quality() === k ? '' : ' alt'), t); b.onclick = () => this.g.setQuality(k); $('q-q').append(b); }
    $('q-r').onclick = (e) => { if (e.target.dataset.sure) this.g.reset(); else { e.target.dataset.sure = 1; e.target.textContent = 'Xoá hết vườn cũ, chắc chứ?'; } };
  }

  // --- cập nhật đều ---
  put(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; return true; } return false; }
  tick() {
    const { sim } = this.g, s = sim.s, h = sim.hour, m = sim.mission(); if (this.put('coins', vn(s.coins) + ' xu')) { const c = $('coins'); c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); }
    this.put('time', `Ngày ${sim.dayNo} · ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h * 60 % 60 / 5) * 5).padStart(2, '0')}`); this.put('part', h < 5 ? 'Đêm khuya' : h < 11 ? 'Buổi sáng' : h < 13.5 ? 'Buổi trưa' : h < 18 ? 'Buổi chiều' : h < 21 ? 'Buổi tối' : 'Đêm khuya'); $('sun').classList.toggle('moon', h < 5.8 || h > 18.4);
    this.put('n-g', String(sim.guests.length)); this.put('n-a', String(s.animals.length)); $('stars').style.setProperty('--p', s.stars * 20 + '%'); const book = `${s.seen.length}/${TOTAL} loài`; this.put('book-n', book);
    document.querySelectorAll('[data-sp]').forEach((b) => b.classList.toggle('on', +b.dataset.sp === this.g.speed())); const G = $('gate'); G.classList.toggle('shut', !sim.openNow); this.txt(G.firstElementChild, sim.openNow ? 'Đang mở cửa' : s.open ? 'Hết giờ đón khách' : 'Đang đóng cửa'); this.txt(G.lastElementChild, sim.openNow ? 'Bấm để đóng' : s.open ? 'Mở lại lúc 7:00' : 'Bấm để mở');
    $('mission').hidden = !m; if (m) { this.put('m-no', `NHIỆM VỤ ${m.i + 1}/${MISSIONS.length}`); this.put('m-r', `+${vn(m.r)} xu`); this.put('m-t', m.t); this.put('m-n', `${vn(m.cur)}/${vn(m.n)}`); $('m-bar').style.width = m.cur / m.n * 100 + '%'; }
    if (this.info) this.drawInfo(); $('undo').disabled = !sim.undoStack.length;
    if (this.open) document.querySelectorAll('#cards .it').forEach((b) => { const k = b.dataset.key, c = this.tab === 'thu' ? SPECIES[k].cost : ITEMS[k]?.cost ?? 0; b.classList.toggle('poor', c > s.coins); });
  }
  txt(e, t) { if (e.textContent !== t) e.textContent = t; }
  minimap(cam) {
    const c = $('mini'); if (!c.offsetParent) return; const x = c.getContext('2d'), S = this.g.sim, k = 176 / N; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#86b757'; x.fillRect(0, 0, 176, 176);
    for (const h of S.s.habitats) { x.fillStyle = BIOMES[h.b].c; x.fillRect(h.x * k, h.z * k, h.w * k, h.h * k); x.strokeStyle = '#4a3a2255'; x.strokeRect(h.x * k, h.z * k, h.w * k, h.h * k); }
    x.fillStyle = '#efe1bd'; for (let z = 0; z < N; z++) for (let q = 0; q < N; q++) if (S.s.path[q + z * N]) x.fillRect(q * k, z * k, k + 0.4, k + 0.4); for (const i of S.s.items) if (ITEMS[i.k].need && (x.fillStyle = ITEMS[i.k].g === 'vui' ? '#c03f8a' : '#c4632b')) x.fillRect(i.x * k, i.z * k, ITEMS[i.k].w * k, ITEMS[i.k].w * k);
    x.fillStyle = '#7a3f18'; for (const f of cam.fauna.values()) { x.beginPath(); x.arc(f.x / 2 * k, f.z / 2 * k, 1.8, 0, 7); x.fill(); } x.fillStyle = '#2a5fb0'; for (const g of S.guests) x.fillRect(g.x * k - 1, g.z * k - 1, 2, 2);
    if (cam.quad.length === 4) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); cam.quad.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a / 2 * k, b / 2 * k)); x.closePath(); x.stroke(); x.lineWidth = 1; }
  }
}
