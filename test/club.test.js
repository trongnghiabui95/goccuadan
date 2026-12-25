import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Club, LIMITS, parseVideoId, cleanText } from '../server/club.js';
import { createSearch, lookupVideo } from '../server/youtube.js';

const V = (n) => String(n).padStart(11, 'a');
function setup(lookup = async (id) => ({ title: 'Bài ' + id }), search) {
  const clock = { t: 1_000_000 };
  const club = new Club({ lookup, search, now: () => clock.t });
  const enter = (name, token) => {
    const inbox = [];
    const conn = { send: (m) => inbox.push(structuredClone(m)), close() {} };
    return { user: club.join(conn, { type: 'join', name, token }), conn, inbox };
  };
  const wait = (ms) => { for (let left = ms; left > 0; left -= 500) { clock.t += Math.min(500, left); club.tick(); } };
  return { club, clock, enter, wait };
}

test('đọc mã video từ các kiểu link', () => {
  for (const s of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x', 'https://youtu.be/dQw4w9WgXcQ?si=1', 'm.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ']) assert.equal(parseVideoId(s), 'dQw4w9WgXcQ', s);
  for (const s of ['', null, 'nhạc hay', 'https://evil.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/playlist?list=PL1']) assert.equal(parseVideoId(s), null, String(s));
});

test('tên được làm sạch, không trùng, bắt buộc có', () => {
  const { enter } = setup();
  assert.equal(enter('  \u202eNghĩa\n ').user.name, 'Nghĩa');
  assert.equal(enter('nghĩa').user.name, 'nghĩa 2');
  assert.equal(enter('   ').user, null);
  assert.equal([...enter('x'.repeat(99)).user.name].length, LIMITS.name);
  assert.equal(cleanText('a\u0000b', 9), 'a b');
});

test('bài hát phát theo thứ tự đăng ký và tự sang bài khi hết', async () => {
  const { club, enter, wait } = setup();
  const a = enter('A').user, b = enter('B').user;
  await club.addSong(a, V(1)); await club.addSong(b, V(2)); await club.addSong(a, V(3));
  assert.equal(club.song.videoId, V(1));
  assert.deepEqual(club.queue.map((s) => s.videoId), [V(2), V(3)]);
  wait(10_000);                                    // đang xem quảng cáo, đồng hồ chưa chạy
  assert.equal(club.song.startedAt, null);
  club.message(a, { type: 'song-playing', id: club.song.id, at: 0, duration: 100 });
  wait(99_000); assert.equal(club.song.videoId, V(1));
  wait(3_000); assert.equal(club.song.videoId, V(2));
});

test('giới hạn 3 bài chờ mỗi người, không trùng bài, chỉ rút bài của mình', async () => {
  const { club, enter } = setup();
  const a = enter('A').user, b = enter('B').user;
  for (let i = 1; i <= 5; i++) await club.addSong(a, V(i));
  assert.equal(club.queue.length, 3);
  await club.addSong(b, V(1));
  assert.equal(club.queue.length, 3);
  club.removeSong(b, club.queue[0].id); assert.equal(club.queue.length, 3);
  club.removeSong(a, club.queue[0].id); assert.equal(club.queue.length, 2);
});

test('vote bỏ bài cần quá nửa số người, bấm lại là rút phiếu, người về thì tính lại', async () => {
  const { club, enter } = setup();
  const p = ['A', 'B', 'C', 'D'].map((n) => enter(n));
  await club.addSong(p[0].user, V(1)); await club.addSong(p[0].user, V(2));
  const id = club.song.id;
  assert.equal(club.votesNeeded(), 3);
  club.voteSkip(p[1].user, id); club.voteSkip(p[1].user, id);
  assert.equal(club.song.votes.size, 0);
  club.voteSkip(p[1].user, id); club.voteSkip(p[2].user, id);
  assert.equal(club.song.id, id);
  club.disconnect(p[3].user, p[3].conn);           // còn 3 người, 2 phiếu là quá nửa
  assert.equal(club.song.videoId, V(2));
  club.voteSkip(p[1].user, id);                    // phiếu của bài cũ không tính cho bài mới
  assert.equal(club.song.votes.size, 0);
  club.voteSkip(p[0].user, club.song.id);          // người đăng ký tự rút bài đang phát
  assert.equal(club.song, null);
});

test('bài không ai phát được thì tự bỏ, một người lỗi thì không', async () => {
  const { club, enter, wait } = setup();
  const [a, b, c] = ['A', 'B', 'C'].map((n) => enter(n).user);
  await club.addSong(a, V(1)); await club.addSong(a, V(2));
  club.reportPlaying(a, { id: club.song.id, at: 0, duration: 300 });
  club.reportError(b, club.song.id);
  wait(20_000); assert.equal(club.song.videoId, V(1));
  club.reportError(c, club.song.id);
  wait(500); assert.equal(club.song.videoId, V(2));
  club.reportError(a, club.song.id);
  wait(6_000); assert.equal(club.song, null);
});

test('sân khấu theo lượt 60 giây', () => {
  const { club, enter, wait } = setup();
  const a = enter('A'), b = enter('B'), c = enter('C');
  for (const p of [a, b, c, b]) club.joinStage(p.user);
  assert.equal(club.stage.id, a.user.id);
  assert.deepEqual(club.stage.line, [b.user.id, c.user.id]);
  wait(LIMITS.turnMs); assert.equal(club.stage.id, b.user.id);
  club.leaveStage(b.user); assert.equal(club.stage.id, c.user.id);
  wait(LIMITS.turnMs * 2); assert.equal(club.stage.id, c.user.id);   // không ai chờ thì nhảy tiếp
  club.joinStage(a.user); assert.equal(club.stage.id, a.user.id);
  club.disconnect(a.user, a.conn); wait(LIMITS.graceMs);
  assert.equal(club.stage.id, null);
});

test('rớt mạng vào lại giữ chỗ, phòng trống lâu thì dọn nhạc', async () => {
  const { club, enter, wait } = setup();
  const token = 'x'.repeat(20);
  const a = enter('A', token);
  club.joinStage(a.user); await club.addSong(a.user, V(1));
  club.disconnect(a.user, a.conn); wait(5_000);
  const again = enter('A', token);
  assert.equal(again.user.id, a.user.id); assert.equal(club.stage.id, a.user.id); assert.equal(again.user.name, 'A');
  club.disconnect(a.user, a.conn);                 // kết nối cũ đóng muộn không đẩy người mới ra
  assert.ok(again.user.conn);
  club.disconnect(again.user, again.conn); wait(LIMITS.emptyMs + 500);
  assert.equal(club.users.size, 0); assert.equal(club.song, null);
});

test('chat bị chặn khi nhắn dồn dập', () => {
  const { club, enter, wait } = setup();
  const a = enter('A');
  const mine = () => club.chat.filter((m) => m.id === a.user.id).length;
  for (let i = 0; i < 20; i++) club.message(a.user, { type: 'chat', text: 'hi ' + i });
  assert.equal(mine(), 5);
  wait(3_000); club.message(a.user, { type: 'chat', text: 'lại' }); assert.equal(mine(), 6);
  for (const bad of [null, 5, {}, { type: 'move', x: 'a' }, { type: 'dance', dance: '__proto__' }]) club.message(a.user, bad);
});

test('oEmbed: video cấm nhúng bị từ chối, mất mạng vẫn nhận', async () => {
  await assert.rejects(lookupVideo(V(1), async () => ({ status: 401, ok: false })), /không cho phát/);
  await assert.rejects(lookupVideo(V(1), async () => ({ status: 400, ok: false })), /Không tìm thấy/);
  assert.deepEqual(await lookupVideo(V(1), async () => { throw new Error('mạng'); }), { title: '' });
  assert.deepEqual(await lookupVideo(V(1), async () => ({ status: 200, ok: true, json: async () => ({ title: 'Hay' }) })), { title: 'Hay' });
});

test('nhập tên bài thì tìm rồi đưa vào hàng chờ, link hỏng thì không tìm', async () => {
  const asked = [];
  const { club, enter } = setup(undefined, async (q) => { asked.push(q); return V(9); });
  const a = enter('A');
  await club.addSong(a.user, '  Lạc   trôi ');
  assert.deepEqual(asked, ['Lạc trôi']); assert.equal(club.song.videoId, V(9));
  await club.addSong(a.user, 'lạc trôi');                    // tìm ra đúng bài đang phát
  assert.equal(club.queue.length, 0);
  for (const bad of ['', 'https://example.com/a', 'youtube.com/playlist?list=1']) await club.addSong(a.user, bad);
  assert.equal(asked.length, 2);
});

test('tìm bài: nhớ kết quả, báo rõ khi thiếu khoá, hết lượt, không có bài', async () => {
  let calls = 0;
  const reply = (status, body) => async (url, opt) => { calls++; assert.equal(opt.headers['x-goog-api-key'], 'k'); assert.doesNotMatch(url, /key=/); return { ok: status === 200, status, json: async () => body }; };
  const find = createSearch({ key: 'k', fetchFn: reply(200, { items: [{ id: { videoId: V(1) } }] }) });
  assert.equal(await find('Lạc Trôi'), V(1)); assert.equal(await find('lạc trôi'), V(1)); assert.equal(calls, 1);
  await assert.rejects(createSearch({ key: '' })('x'), /chưa được bật/);
  await assert.rejects(createSearch({ key: 'k', fetchFn: reply(403, {}) })('x'), /hết lượt/);
  await assert.rejects(createSearch({ key: 'k', fetchFn: reply(200, { items: [] }) })('x'), /Không tìm thấy/);
});

test('đi lại và đổi điệu được gộp chung một tin mỗi nhịp', () => {
  const sent = [], conn = { send: (m) => sent.push(m), close() {} };
  const club = new Club({ lookup: async () => ({ title: 'x' }), search: async () => null });
  const a = club.join(conn, { name: 'An' }), b = club.join({ send() {}, close() {} }, { name: 'Bình' });
  sent.length = 0;
  club.message(a, { type: 'move', x: 1, z: 1 }); club.message(a, { type: 'move', x: 2.123, z: 1 });
  club.message(b, { type: 'dance', dance: 'quay' });
  assert.equal(sent.length, 0);
  club.flush(); club.flush();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, 'moves');
  assert.deepEqual(sent[0].u[0], [a.id, 2.12, 1, 'lac-lu']);
  assert.equal(sent[0].u[1][3], 'quay');
});

test('kỹ năng: mỗi chiêu hồi riêng, đang diễn thì chưa tung chiêu khác', () => {
  const { club, clock, enter } = setup();
  const a = enter('A'), got = () => a.inbox.filter((m) => m.type === 'skill').map((m) => m.skill);
  const cast = (skill) => club.message(a.user, { type: 'skill', skill });
  cast('xoay'); cast('bat-nhay'); cast('xoay');
  assert.deepEqual(got(), ['xoay']);
  clock.t += 1700; cast('xoay'); cast('bat-nhay');           // diễn xong: chiêu khác được, chiêu cũ còn hồi
  assert.deepEqual(got(), ['xoay', 'bat-nhay']);
  clock.t += 2300; cast('xoay');
  assert.deepEqual(got(), ['xoay', 'bat-nhay', 'xoay']);
});

test('kỹ năng: có thời gian nghỉ, nhiều người cùng tung thì thành combo', () => {
  const { club, clock, enter } = setup();
  const a = enter('A'), b = enter('B'), c = enter('C');
  const got = () => a.inbox.filter((m) => m.type === 'skill');
  club.message(a.user, { type: 'skill', skill: 'xoay' }); club.message(a.user, { type: 'skill', skill: 'xoay' });
  club.message(b.user, { type: 'skill', skill: 'bay-len-troi' });
  assert.equal(got().length, 1);
  club.message(b.user, { type: 'skill', skill: 'lon-nhao' }); club.message(c.user, { type: 'skill', skill: 'xoay' });
  assert.deepEqual(got().map((m) => m.combo), [1, 2, 3]);
  clock.t += LIMITS.comboMs + 1;
  club.message(a.user, { type: 'skill', skill: 'xoay' });
  assert.equal(got().at(-1).combo, 1);
});
