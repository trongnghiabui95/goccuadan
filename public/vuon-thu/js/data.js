// Bảng số liệu của Vườn Thú Vui Vãi. Muốn chỉnh giá, tên, nhiệm vụ thì sửa ở đây.
export const N = 44, TILE = 2, GATE = { x: 22, z: 43 };
export const START_COINS = 8000, MAX_GUESTS = 130, DAY_MIN = 1440, OPEN = 7 * 60, CLOSE = 21 * 60, MIN_PER_SEC = 2.4;

export const PATHS = {
  da: { id: 1, name: 'Đường đá', cost: 20 },
  gach: { id: 2, name: 'Đường gạch', cost: 15 },
  go: { id: 3, name: 'Lối gỗ', cost: 25 },
};
export const BIOMES = {
  'thao-nguyen': { name: 'Thảo nguyên', cost: 40, c: '#d9b56a', note: 'Đất vàng, cỏ khô, hàng rào gỗ' },
  'rung': { name: 'Rừng nhiệt đới', cost: 50, c: '#4f9a4a', note: 'Cỏ xanh, dương xỉ, cọ' },
  'bang': { name: 'Băng giá', cost: 70, c: '#cfe6f5', note: 'Tuyết, tảng băng, thông phủ tuyết' },
  'dam': { name: 'Đầm nước', cost: 60, c: '#5fae9c', note: 'Hồ nước, lau sậy' },
};
// room: số ô mỗi con cần, fun: sức hút, social: thích có bạn, meat: thú dữ phải ở riêng loài
export const SPECIES = {
  'huou-sao': { name: 'Hươu sao', cost: 800, biome: 'rung', room: 3, fun: 5, social: 2, r: 0.5, sp: 0.75, eat: 'Cỏ và lá cây', fact: 'Đốm trắng trên lưng giúp hươu sao lẫn vào nắng lọt qua tán lá.' },
  'heo-voi': { name: 'Heo vòi', cost: 1500, biome: 'rung', room: 5, fun: 8, r: 0.65, sp: 0.55, eat: 'Lá non, quả rụng', fact: 'Heo vòi bơi giỏi, chiếc vòi ngắn dùng làm ống thở khi lặn.' },
  'bao': { name: 'Báo đốm', cost: 3000, biome: 'rung', room: 7, fun: 14, meat: true, r: 0.55, sp: 0.8, eat: 'Thịt', fact: 'Báo hay tha mồi lên cây để không bị tranh mất.' },
  'ho': { name: 'Hổ', cost: 4500, biome: 'rung', room: 9, fun: 20, meat: true, r: 0.7, sp: 0.75, eat: 'Thịt', fact: 'Vằn của mỗi con hổ là duy nhất, giống như vân tay người.' },
  'gau-truc': { name: 'Gấu trúc', cost: 5000, biome: 'rung', room: 7, fun: 24, r: 0.6, sp: 0.4, eat: 'Tre', fact: 'Gấu trúc ăn tre khoảng 12 giờ mỗi ngày.' },
  'ngua-van': { name: 'Ngựa vằn', cost: 1200, biome: 'thao-nguyen', room: 5, fun: 7, social: 2, r: 0.6, sp: 0.9, eat: 'Cỏ', fact: 'Không có hai con ngựa vằn nào có vằn giống hệt nhau.' },
  'da-dieu': { name: 'Đà điểu', cost: 1300, biome: 'thao-nguyen', room: 5, fun: 7, r: 0.5, sp: 1.0, eat: 'Hạt, cỏ, côn trùng', fact: 'Đà điểu là loài chim lớn nhất và chạy nhanh nhất thế giới.' },
  'huou-cao-co': { name: 'Hươu cao cổ', cost: 3200, biome: 'thao-nguyen', room: 9, fun: 16, social: 2, r: 0.8, sp: 0.7, eat: 'Lá cây trên cao', fact: 'Cổ dài vậy nhưng cũng chỉ có 7 đốt sống, bằng cổ người.' },
  'su-tu': { name: 'Sư tử', cost: 3800, biome: 'thao-nguyen', room: 9, fun: 18, social: 2, meat: true, r: 0.65, sp: 0.65, eat: 'Thịt', fact: 'Tiếng gầm của sư tử có thể vang xa tới 8 km.' },
  'voi': { name: 'Voi', cost: 6000, biome: 'thao-nguyen', room: 14, fun: 26, social: 2, r: 1.3, sp: 0.5, eat: 'Cỏ, lá, vỏ cây', fact: 'Vòi voi có hàng chục nghìn bó cơ và không có xương nào.' },
  'canh-cut': { name: 'Chim cánh cụt', cost: 700, biome: 'bang', room: 2, fun: 6, social: 4, r: 0.3, sp: 0.35, eat: 'Cá', fact: 'Chim cánh cụt hoàng đế bố ấp trứng trên chân suốt hai tháng.' },
  'cao-tuyet': { name: 'Cáo tuyết', cost: 900, biome: 'bang', room: 3, fun: 7, r: 0.35, sp: 0.9, eat: 'Thịt, trứng, quả mọng', fact: 'Mùa hè bộ lông trắng của cáo tuyết chuyển sang nâu.' },
  'tuan-loc': { name: 'Tuần lộc', cost: 1400, biome: 'bang', room: 5, fun: 9, social: 2, r: 0.6, sp: 0.75, eat: 'Địa y, cỏ', fact: 'Tuần lộc cái cũng có gạc, khác với các loài hươu khác.' },
  'gau-trang': { name: 'Gấu Bắc Cực', cost: 4800, biome: 'bang', room: 11, fun: 22, meat: true, r: 0.9, sp: 0.55, eat: 'Thịt, cá', fact: 'Dưới bộ lông trắng, da gấu Bắc Cực màu đen.' },
  'rua': { name: 'Rùa khổng lồ', cost: 900, biome: 'dam', room: 3, fun: 6, r: 0.5, sp: 0.14, eat: 'Cỏ, rau, quả', fact: 'Rùa khổng lồ có thể sống hơn 100 năm.' },
  'hong-hac': { name: 'Hồng hạc', cost: 900, biome: 'dam', room: 2, fun: 7, social: 4, wade: true, r: 0.35, sp: 0.4, eat: 'Tép và tảo', fact: 'Hồng hạc có màu hồng nhờ thức ăn, lúc mới nở lông màu xám.' },
  'ca-sau': { name: 'Cá sấu', cost: 2400, biome: 'dam', room: 7, fun: 13, meat: true, wade: true, r: 0.9, sp: 0.3, eat: 'Thịt, cá', fact: 'Nhiệt độ ổ trứng quyết định cá sấu con là đực hay cái.' },
  'ha-ma': { name: 'Hà mã', cost: 4000, biome: 'dam', room: 11, fun: 19, wade: true, r: 1.0, sp: 0.45, eat: 'Cỏ', fact: 'Hà mã tiết ra chất đỏ trên da, vừa chống nắng vừa kháng khuẩn.' },
};
Object.assign(SPECIES, {
  'capybara': { name: 'Capybara', cost: 1000, biome: 'dam', room: 3, fun: 12, social: 3, wade: true, r: 0.45, sp: 0.4, eat: 'Cỏ, cây thuỷ sinh', fact: 'Capybara là loài gặm nhấm lớn nhất thế giới, tính rất hiền nên con gì cũng thích ngồi cạnh.' },
  'trau': { name: 'Trâu nước', cost: 1600, biome: 'dam', room: 7, fun: 10, social: 2, wade: true, r: 0.8, sp: 0.5, eat: 'Cỏ, rơm', fact: 'Trâu ngâm bùn để mát người và tránh ruồi muỗi.' },
  'gau-truc-do': { name: 'Gấu trúc đỏ', cost: 2600, biome: 'rung', room: 3, fun: 16, r: 0.35, sp: 0.6, eat: 'Lá tre, quả', fact: 'Gấu trúc đỏ quấn chiếc đuôi xù quanh mình để giữ ấm khi ngủ.' },
  'cong': { name: 'Công', cost: 1100, biome: 'rung', room: 3, fun: 11, r: 0.45, sp: 0.5, eat: 'Hạt, côn trùng, quả', fact: 'Chỉ công trống mới có chiếc quạt đuôi rực rỡ.' },
  'chuot-tui': { name: 'Chuột túi', cost: 1800, biome: 'thao-nguyen', room: 5, fun: 12, social: 2, r: 0.5, sp: 1.3, eat: 'Cỏ', fact: 'Chuột túi mới sinh chỉ to bằng hạt đậu, lớn lên trong túi của mẹ.' },
  'lac-da': { name: 'Lạc đà', cost: 2200, biome: 'thao-nguyen', room: 7, fun: 12, r: 0.75, sp: 0.6, eat: 'Cỏ khô, bụi gai', fact: 'Bướu lạc đà chứa mỡ chứ không phải nước.' },
  'te-giac': { name: 'Tê giác', cost: 5200, biome: 'thao-nguyen', room: 12, fun: 23, r: 1.1, sp: 0.5, eat: 'Cỏ, lá cây', fact: 'Sừng tê giác làm từ keratin, giống móng tay người.' },
  'hai-cau': { name: 'Hải cẩu', cost: 1700, biome: 'bang', room: 4, fun: 13, social: 2, r: 0.55, sp: 0.35, eat: 'Cá, mực', fact: 'Hải cẩu ngủ được cả trên băng lẫn dưới nước.' },
  'soi': { name: 'Sói xám', cost: 2300, biome: 'bang', room: 6, fun: 13, social: 3, meat: true, r: 0.45, sp: 0.95, eat: 'Thịt', fact: 'Mỗi con sói có tiếng hú riêng để cả đàn nhận ra nhau.' },
  'bao-tuyet': { name: 'Báo tuyết', cost: 4200, biome: 'bang', room: 7, fun: 20, meat: true, r: 0.5, sp: 0.75, eat: 'Thịt', fact: 'Báo tuyết không gầm được, nó chỉ khịt mũi và rừ rừ.' },
});
// Màu lông hiếm của thú con: c là số hiệu trong shader
export const RARE = { trang: { c: 1, name: 'Bạch tạng', dot: '#ffffff' }, vang: { c: 2, name: 'Hoàng kim', dot: '#f2bd3a' }, den: { c: 3, name: 'Hắc tuyền', dot: '#2a2730' }, hong: { c: 4, name: 'Hồng đào', dot: '#f59ab8' } };
export const RARE_ODDS = 0.16;
// w: cạnh (ô), need: nhu cầu của khách mà nó giải quyết, price: tiền khách trả, green: điểm đẹp
export const ITEMS = {
  'cay-xanh': { name: 'Cây tán rộng', cost: 60, w: 1, g: 'cay', green: 3 },
  'cay-thong': { name: 'Cây thông', cost: 60, w: 1, g: 'cay', green: 3 },
  'cay-co': { name: 'Cây cọ', cost: 80, w: 1, g: 'cay', green: 3 },
  'cay-dao': { name: 'Cây hoa đào', cost: 150, w: 1, g: 'cay', green: 6 },
  'bui-cay': { name: 'Bụi cây', cost: 30, w: 1, g: 'cay', green: 2 },
  'bui-hoa': { name: 'Bụi hoa', cost: 45, w: 1, g: 'cay', green: 4 },
  'cam-tu-cau': { name: 'Cẩm tú cầu', cost: 60, w: 1, g: 'cay', green: 5 },
  'ghe': { name: 'Ghế đá', cost: 80, w: 1, g: 'trang-tri', need: 'met', green: 1 },
  'den': { name: 'Đèn đường', cost: 90, w: 1, g: 'trang-tri', green: 1 },
  'tuong-da': { name: 'Tảng đá rêu', cost: 70, w: 1, g: 'trang-tri', green: 2 },
  'dai-phun': { name: 'Đài phun nước', cost: 1500, w: 2, g: 'trang-tri', green: 25 },
  'thong-noel': { name: 'Cây thông Noel', cost: 900, w: 2, g: 'trang-tri', green: 20 },
  'xe-kem': { name: 'Xe kem', cost: 600, w: 1, g: 'dich-vu', need: 'doi', price: 12 },
  'quan-nuoc': { name: 'Quán nước mía', cost: 800, w: 2, g: 'dich-vu', need: 'khat', price: 14 },
  'luu-niem': { name: 'Quầy lưu niệm', cost: 1600, w: 2, g: 'dich-vu', need: 'qua', price: 35 },
  've-sinh': { name: 'Nhà vệ sinh', cost: 700, w: 2, g: 'dich-vu', need: 'wc', price: 0 },
  // seats: số chỗ, ride: giây chơi mỗi lượt
  'nha-nhun': { name: 'Nhà nhún', cost: 900, w: 2, g: 'vui', need: 'vui', price: 8, seats: 4, ride: 12 },
  'san-khau': { name: 'Sân khấu', cost: 2200, w: 3, g: 'vui', need: 'vui', price: 10, seats: 24, ride: 14, green: 5 },
  'ngua-go': { name: 'Đu quay ngựa gỗ', cost: 3000, w: 3, g: 'vui', need: 'vui', price: 18, seats: 10, ride: 16, green: 8 },
  'thien-nga': { name: 'Thuyền thiên nga', cost: 4000, w: 4, g: 'vui', need: 'vui', price: 22, seats: 10, ride: 20, green: 10 },
  'ga-tau': { name: 'Ga tàu hoả', cost: 5000, w: 2, g: 'vui', need: 'vui', price: 35, seats: 18, train: true, green: 8 },
  'vong-quay': { name: 'Vòng quay mặt trời', cost: 7000, w: 4, g: 'vui', need: 'vui', price: 30, seats: 20, ride: 26, green: 15 },
};
// Các kiểu khách. p: độ hay gặp, who: người trong nhóm, pay: hệ số chi tiêu, v: tốc độ, need: nhu cầu tăng nhanh gấp mấy lần, look: xem lâu gấp mấy lần
export const GUESTS = {
  le: { name: 'Khách lẻ', p: 26, who: [['nam', 'nu', 'vay', 'nonla']], pay: 1 },
  'gia-dinh': { name: 'Gia đình', p: 24, who: [['nam'], ['nu', 'vay'], ['be'], ['be', null]], pay: 1, need: { doi: 1.4 }, balloon: true },
  'ban-tre': { name: 'Nhóm bạn trẻ', p: 16, who: [['nam', 'nu'], ['nu', 'vay'], ['nam', null]], pay: 1, v: 1.12, need: { vui: 2.2, khat: 1.4 } },
  'hoc-sinh': { name: 'Đoàn học sinh', p: 5, who: [['nu', 'nam'], ...Array(6).fill(['hocsinh']), ['hocsinh', null]], pay: 0.5, need: { vui: 1.6 } },
  'ong-ba': { name: 'Ông bà', p: 11, who: [['ong'], ['ba']], pay: 1.2, v: 0.62, look: 1.4, need: { met: 2.4, vui: 0.3 } },
  'chup-anh': { name: 'Người chụp ảnh', p: 8, who: [['nhiepanh']], pay: 1.6, look: 2.4, need: { vui: 0.2 }, flash: true },
  'du-khach': { name: 'Khách du lịch', p: 8, who: [['dukhach'], ['dukhach', null]], pay: 1.8, need: { qua: 2.6 }, stay: 3 },
  vip: { name: 'Khách VIP', p: 2.2, who: [['vip'], ['vip', null]], pay: 6, stay: 4 },
};
export const OFFLINE = { cap: 8 * 3600, keep: 0.06 };

const count = (s, f) => s.animals.filter(f).length, has = (s, k) => s.items.filter((i) => i.k === k).length, species = (s) => new Set(s.animals.map((a) => a.sp)).size;
export const MISSIONS = [
  { t: 'Lát 5 ô đường mới', r: 300, k: 'path', n: 5 },
  { t: 'Thả thêm 1 con ngựa vằn', r: 400, f: (s) => count(s, (a) => a.sp === 'ngua-van'), n: 3 },
  { t: 'Bấm vào chuồng rồi cho thú ăn vặt', r: 200, k: 'treat', n: 1 },
  { t: 'Đón 15 khách mua vé', r: 400, k: 'guests', n: 15 },
  { t: 'Đặt một xe kem cạnh đường đi', r: 400, f: (s) => s.items.filter((i) => i.k === 'xe-kem').length, n: 1 },
  { t: 'Dựng chuồng thứ hai', r: 600, f: (s) => s.habitats.length, n: 2 },
  { t: 'Có 3 loài thú khác nhau', r: 700, f: species, n: 3 },
  { t: 'Trồng 10 cây hoặc bụi hoa', r: 400, k: 'plant', n: 10 },
  { t: 'Đặt nhà vệ sinh cho khách', r: 400, f: (s) => s.items.filter((i) => i.k === 've-sinh').length, n: 1 },
  { t: 'Nâng một chuồng lên cấp 2', r: 500, f: (s) => Math.max(1, ...s.habitats.map((h) => h.lv ?? 1)), n: 2 },
  { t: 'Đặt nhà nhún cho các bé', r: 600, f: (s) => has(s, 'nha-nhun'), n: 1 },
  { t: 'Đón 100 khách', r: 1000, f: (s) => s.stats.guests, n: 100 },
  { t: 'Dựng đu quay ngựa gỗ', r: 1500, f: (s) => has(s, 'ngua-go'), n: 1 },
  { t: 'Dựng chuồng Băng giá', r: 800, f: (s) => s.habitats.filter((h) => h.b === 'bang').length, n: 1 },
  { t: 'Có 4 chú chim cánh cụt', r: 900, f: (s) => count(s, (a) => a.sp === 'canh-cut'), n: 4 },
  { t: 'Đạt 3 sao', r: 1200, f: (s) => Math.floor(s.stars), n: 3 },
  { t: 'Đón một bé thú chào đời', r: 1500, f: (s) => s.stats.births, n: 1 },
  { t: 'Đặt đài phun nước', r: 1000, f: (s) => s.items.filter((i) => i.k === 'dai-phun').length, n: 1 },
  { t: 'Bán quà lưu niệm 20 lần', r: 1500, f: (s) => s.stats.gifts, n: 20 },
  { t: 'Nuôi một con voi', r: 2000, f: (s) => count(s, (a) => a.sp === 'voi'), n: 1 },
  { t: 'Mở ga tàu hoả quanh vườn', r: 2500, f: (s) => has(s, 'ga-tau'), n: 1 },
  { t: 'Đón 3 khách VIP', r: 2000, f: (s) => s.stats.vip ?? 0, n: 3 },
  { t: 'Có đủ 4 môi trường sống', r: 2000, f: (s) => new Set(s.habitats.map((h) => h.b)).size, n: 4 },
  { t: 'Đạt 4 sao', r: 2500, f: (s) => Math.floor(s.stars), n: 4 },
  { t: 'Nuôi 10 loài thú', r: 3000, f: species, n: 10 },
  { t: 'Dựng vòng quay mặt trời', r: 3500, f: (s) => has(s, 'vong-quay'), n: 1 },
  { t: 'Có một bé thú màu hiếm', r: 3000, f: (s) => s.stats.rare ?? 0, n: 1 },
  { t: 'Đón 1.000 khách', r: 4000, f: (s) => s.stats.guests, n: 1000 },
  { t: 'Đạt 5 sao', r: 5000, f: (s) => Math.floor(s.stars + 0.05), n: 5 },
  { t: 'Nuôi 20 loài thú', r: 8000, f: species, n: 20 },
  { t: 'Sưu tầm đủ 28 loài', r: 20000, f: species, n: 28 },
];
export const SAY = {
  look: ['Nhìn kìa, dễ thương quá!', 'Chụp cho mình một tấm nào!', 'Nó đang nhìn mình kìa!', 'Đứng yên cho bố chụp nhé!', 'To hơn mình tưởng nhiều.', 'Con thích con này nhất!', 'Lông nó đẹp ghê.'],
  walk: ['Con nắm tay mẹ đi cho khỏi lạc!', 'Đi bên này trước nhé.', 'Hôm nay mát trời ghê.', 'Còn chuồng nào chưa xem không?', 'Lần sau rủ cả nhà đi.'],
  doi: ['Bụng réo rồi, có gì ăn không?', 'Con muốn ăn kem!'], khat: ['Khát nước quá.', 'Giá mà có ly nước mía.'], met: ['Mỏi chân quá, tìm ghế ngồi thôi.'], wc: ['Nhà vệ sinh ở đâu nhỉ?'], qua: ['Muốn mua quà mang về quá.'],
  vui: ['Tìm trò gì chơi đi!', 'Mình muốn đi đu quay!'], fun: ['Chơi lại lần nữa đi!', 'Vui quá trời!', 'Cao ghê, thấy cả vườn luôn!'], 'hoc-sinh': ['Cô ơi, con gì kia ạ?', 'Cả lớp ơi, lại đây xem!'], 'ong-ba': ['Thong thả thôi bà nó.', 'Hoa đẹp quá ông ạ.'], 'chup-anh': ['Tấm này chắc chắn được giải!', 'Ánh sáng đẹp quá!'], 'du-khach': ['Beautiful!', 'So cute!', 'Đẹp quá, cảm ơn!'], vip: ['Tôi muốn xem con hiếm nhất.', 'Vườn này đáng tiền đấy.'], rare: ['Ôi, màu lông hiếm kìa!'],
  sad: ['Con thú này trông buồn quá.', 'Hình như nó thiếu bạn.'], none: ['Vườn này còn ít thú quá.'],
  yum: ['Kem ngon quá!', 'Mát lạnh!'], bye: ['Vui quá, mai mình quay lại nhé!', 'Về thôi, tối rồi.'],
};
