// Những thứ giữ lại qua các ván: vỏ sò, nâng cấp vĩnh viễn, trang trí, nhiệm vụ, quà mỗi ngày.
'use strict';
const PERKS = {
  von: { name: 'Vốn dày', info: 'Vào màn có thêm 100 xu mỗi cấp.', cost: [4, 8, 14], art: (c) => { c.scale(1.5, 1.5); drawCoin(c, 'vang', 0); } },
  no: { name: 'Cá dễ nuôi', info: 'Cá đói chậm hơn 8% mỗi cấp.', cost: [5, 10, 16], art: (c) => { c.scale(0.8, 0.8); drawCarp(c, { stage: 1, v: 1, t: 1, mood: 'happy' }); } },
  ben: { name: 'Xu nằm lâu', info: 'Xu rơi xuống cát nằm thêm 3 giây mỗi cấp.', cost: [3, 6], art: (c) => { c.scale(1.5, 1.5); drawCoin(c, 'bac', 0); } },
  hoi: { name: 'Hồi chiêu nhanh', info: 'Ba kỹ năng hồi nhanh hơn 15% mỗi cấp.', cost: [6, 12], art: (c) => { c.scale(1.4, 1.4); drawCoin(c, 'sao', 0); } },
  sung: { name: 'Súng sẵn tay', info: 'Vào màn đã có súng cấp 2.', cost: [12], art: (c) => drawGun(c, 1) },
};
const DECOR = {
  sanho: { name: 'San hô vàng', cost: 4 }, lau: { name: 'Lâu đài cát', cost: 6 }, trong: { name: 'Trống đồng', cost: 8 },
  cau: { name: 'Cầu đỏ', cost: 8 }, lan: { name: 'Đầu lân', cost: 10 }, tau: { name: 'Tàu ngầm', cost: 12 },
};
const QUESTS = [ // chỉ số, mốc, lời, thưởng vỏ sò
  ['rong', 1, 'Nuôi một con cá chép hoá rồng', 3], ['rong', 15, 'Nuôi 15 con cá chép hoá rồng', 8],
  ['quai', 5, 'Đuổi 5 con quái', 3], ['quai', 30, 'Đuổi 30 con quái', 6], ['quai', 100, 'Đuổi 100 con quái', 15],
  ['combo', 10, 'Nhặt liền tay 10 món', 3], ['combo', 25, 'Nhặt liền tay 25 món', 8],
  ['xu', 10000, 'Kiếm tổng cộng 10.000 xu', 4], ['xu', 100000, 'Kiếm tổng cộng 100.000 xu', 12],
  ['no', 150, 'Cho cá ăn 150 lần', 4], ['mua', 60, 'Mua 60 con cá', 5],
  ['thang', 3, 'Qua 3 màn', 4], ['thang', 8, 'Qua 8 màn', 15],
];
function bump(k, n = 1) { store.stat[k] = (store.stat[k] || 0) + n; checkQuests(k); }
function best(k, n) { if (n > (store.stat[k] || 0)) { store.stat[k] = n; checkQuests(k); } }
function checkQuests(k) {
  QUESTS.forEach((q, i) => {
    if (q[0] !== k || store.done.includes(i) || store.stat[k] < q[1]) return;
    store.done.push(i); store.shells += q[3]; Sound.play('key'); toast('Xong nhiệm vụ: ' + q[2] + '. Thưởng ' + q[3] + ' vỏ sò.', 4);
  });
}
const perk = (k) => store.perk[k] || 0;
const dayKey = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
const giftReady = () => store.gift.d !== dayKey(new Date());
function takeGift() {
  if (!giftReady()) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  store.gift = { d: dayKey(new Date()), n: store.gift.d === dayKey(y) ? store.gift.n + 1 : 1 };
  const win = 2 + Math.min(store.gift.n, 5); store.shells += win; save(); Sound.play('gem'); homeInfo();
  sheet(`<h2>Quà hôm nay</h2><canvas id="prize"></canvas><h3>${win} vỏ sò</h3><p>Ngày thứ ${store.gift.n} liên tiếp. Mai vào tiếp thì quà ${store.gift.n < 5 ? 'nhiều hơn' : 'vẫn nhiều như vầy'}.</p><button class="big" data-a="close">Nhận quà</button>`, 'win');
  icons([['prize', (c) => { c.scale(1.6, 1.6); drawShell(c); }, 100, 'vo']]);
}
const shellTag = (n) => `<i class="shell"></i>${n}`;
function openShop() {
  const row = (id, name, info, btn) => `<li><canvas id="s-${id}"></canvas><div><b>${name}</b>${info}</div>${btn}</li>`;
  sheet(`<h2>Cửa hàng vỏ sò</h2><p class="wallet">Bạn có ${shellTag(store.shells)}</p><p>Kiếm vỏ sò bằng cách đuổi quái, qua màn, làm nhiệm vụ và nhận quà mỗi ngày.</p>
  <h3>Nâng cấp vĩnh viễn</h3><ul>${Object.entries(PERKS).map(([k, p]) => { const l = perk(k), m = l >= p.cost.length; return row(k, `${p.name} ${l}/${p.cost.length}`, p.info, `<button data-a="perk" data-k="${k}" ${m || store.shells < p.cost[l] ? 'disabled' : ''}>${m ? 'Đủ' : shellTag(p.cost[l])}</button>`); }).join('')}</ul>
  <h3>Trang trí bể</h3><p>Bày được 3 món cùng lúc, hiện ở mọi bể.</p><ul>${Object.entries(DECOR).map(([k, d]) => { const own = store.own.includes(k), on = store.on.includes(k); return row(k, d.name, own ? (on ? 'Đang bày' : 'Đang cất') : 'Chưa có', `<button data-a="decor" data-k="${k}" ${own || store.shells >= d.cost ? '' : 'disabled'}>${own ? (on ? 'Cất' : 'Bày') : shellTag(d.cost)}</button>`); }).join('')}</ul><button class="big" data-a="close">Xong</button>`, 'wide');
  icons([...Object.entries(PERKS).map(([k, p]) => ['s-' + k, p.art, 62]), ...Object.keys(DECOR).map((k) => ['s-' + k, (c) => { c.translate(0, 44); DECOR_ART[k](c); }, 132])]);
}
function shopAct(a, k) {
  const y = $('card').scrollTop;
  if (a === 'perk') { const c = PERKS[k].cost[perk(k)]; if (c == null || store.shells < c) return; store.shells -= c; store.perk[k] = perk(k) + 1; Sound.play('grow'); }
  else {
    if (!store.own.includes(k)) { if (store.shells < DECOR[k].cost) return; store.shells -= DECOR[k].cost; store.own.push(k); Sound.play('buy'); }
    if (store.on.includes(k)) store.on = store.on.filter((q) => q !== k); else store.on = [...store.on, k].slice(-3);
  }
  save(); homeInfo(); openShop(); $('card').scrollTop = y;
}
function openQuests() {
  sheet(`<h2>Nhiệm vụ</h2><ul>${QUESTS.map(([k, n, s, w], i) => { const v = Math.min(n, store.stat[k] || 0), ok = store.done.includes(i); return `<li class="${ok ? 'ok' : ''}"><div class="q"><b>${s}</b><span class="track"><s style="width:${ok ? 100 : v / n * 100}%"></s></span>${ok ? 'Đã xong' : fmt(v) + ' / ' + fmt(n)}</div><span class="wallet">${shellTag(w)}</span></li>`; }).join('')}</ul><button class="big" data-a="close">Đóng</button>`, 'wide');
}
function homeInfo() { $('shells').innerHTML = shellTag(store.shells); $('gift').hidden = !giftReady(); $('gift').onclick = () => { Sound.init(); takeGift(); }; }
