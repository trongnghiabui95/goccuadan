import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { startServer } from '../server/index.js';
import { CoTuong, CO_LIMITS } from '../server/co-tuong.js';
import { Game, startBoard, legal, inCheck, from, to, mv, TUONG, XE, TOT, VOI, PHAO, MA } from '../public/co-tuong/js/luat.js';
import { think } from '../public/co-tuong/js/may.js';

const put = (list, turn = 1) => { const g = new Game(); g.board.fill(0); for (const [i, p] of list) g.board[i] = p; g.turn = turn; g.keys = [g.key()]; return g; };

test('đếm đúng số thế cờ từ thế ban đầu', () => {
  const b = startBoard();
  const count = (s, d) => legal(b, s).reduce((n, m) => {
    if (d === 1) return n + 1;
    const f = from(m), t = to(m), cap = b[t]; b[t] = b[f]; b[f] = 0;
    const k = count(-s, d - 1); b[f] = b[t]; b[t] = cap; return n + k;
  }, 0);
  assert.deepEqual([1, 2, 3].map((d) => count(1, d)), [44, 1920, 79666]);
});

test('lộ mặt tướng, cản chân mã, tượng không qua sông, pháo cần ngòi', () => {
  let g = put([[85, TUONG], [4, -TUONG], [49, XE]]);
  assert.ok(g.moves().every((m) => from(m) !== 49 || to(m) % 9 === 4), 'xe đang che mặt tướng chỉ được đi dọc');
  g = put([[84, TUONG], [4, -TUONG], [40, MA], [31, TOT]]);
  assert.ok(!g.moves().includes(mv(40, 21)) && g.moves().includes(mv(40, 29)));
  g = put([[84, TUONG], [4, -TUONG], [47, VOI]]);
  assert.ok(g.moves().filter((m) => from(m) === 47).every((m) => to(m) > 44));
  assert.ok(!inCheck(put([[84, TUONG], [4, -TUONG], [40, PHAO]]).board, -1));
  assert.ok(inCheck(put([[84, TUONG], [4, -TUONG], [40, PHAO], [22, TOT]]).board, -1));
});

test('chiếu hết, hết nước đi và chiếu dai', () => {
  let g = put([[84, TUONG], [4, -TUONG], [9, XE], [26, XE]]);
  g.play(mv(26, 8));
  assert.deepEqual(g.result(), { win: 1, why: 'mate' });
  g = put([[85, TUONG], [3, -TUONG], [14, XE]]);
  g.play(mv(14, 13));
  assert.deepEqual(g.result(), { win: 1, why: 'stuck' });
  g = put([[84, TUONG], [4, -TUONG], [45, XE]]);
  g.play(mv(45, 49));
  for (let i = 0; i < 3 && !g.result(); i++) for (const m of [mv(4, 5), mv(49, 50), mv(5, 4), mv(50, 49)]) if (!g.result()) g.play(m);
  assert.deepEqual(g.result(), { win: -1, why: 'perpetual' });
});

test('máy thấy nước chiếu hết và luôn đi đúng luật', () => {
  const g = put([[84, TUONG], [4, -TUONG], [9, XE], [26, XE]]);
  const m = think(g.board, 1, [], 2); g.play(m);
  assert.equal(g.result()?.why, 'mate');
  const h = new Game();
  for (let i = 0; i < 12; i++) { const x = think(h.board, h.turn, [], 0); assert.ok(h.moves().includes(x)); h.play(x); }
});

test('phòng online: hai người đi theo lượt, người thứ ba chỉ xem, vào lại đúng ghế', () => {
  let t = 0; const co = new CoTuong({ now: () => t });
  const conn = () => { const c = { box: [], send: (m) => c.box.push(structuredClone(m)), close() {}, last: (k) => c.box.filter((m) => m.type === k).at(-1) }; return c; };
  const [a, b, c, d] = [conn(), conn(), conn(), conn()];
  const A = co.join(a, { type: 'tao', name: 'An', side: 1 }), { code, token } = a.last('vao');
  co.message(A, { type: 'di', m: mv(70, 67), n: 0 });
  assert.equal(a.last('di'), undefined, 'chưa đủ người thì chưa được đi');
  const B = co.join(b, { type: 'vao', code: code.toLowerCase(), name: 'Bình' }), C = co.join(c, { type: 'vao', code });
  assert.deepEqual([A.side, B.side, C.side], [1, -1, 0]);
  co.message(B, { type: 'di', m: mv(19, 22), n: 0 }); co.message(C, { type: 'di', m: mv(70, 67), n: 0 });
  co.message(A, { type: 'di', m: mv(70, 5), n: 0 }); co.message(A, { type: 'di', m: 'x', n: 0 });
  assert.equal(b.last('di'), undefined);
  co.message(A, { type: 'di', m: mv(70, 67), n: 0 });
  assert.equal(b.last('di').m, mv(70, 67)); assert.equal(c.last('di').n, 1);
  co.message(A, { type: 'xin', what: 'lui' }); co.message(B, { type: 'dap', ok: true });
  assert.deepEqual(a.last('van').moves, []);
  co.leave(A); assert.equal(b.last('nguoi').do.on, false);
  const A2 = co.join(d, { type: 'vao', code, name: 'An', token }); assert.equal(A2.side, 1);
  co.leave(A2); t += CO_LIMITS.graceMs + 1; co.tick();
  assert.deepEqual(b.last('xong').over, { win: -1, why: 'left' });
  co.leave(B); co.leave(C); t += CO_LIMITS.graceMs * 3; co.tick(); assert.equal(co.rooms.size, 0);
  assert.equal(co.join(conn(), { type: 'vao', code }), null);
});

test('nối thật qua /co-tuong/ws, đường lạ bị từ chối', async () => {
  const { stop, port } = await startServer(0);
  try {
    const ws = new WebSocket(`ws://localhost:${port}/co-tuong/ws`);
    const got = new Promise((r) => ws.on('message', (x) => r(JSON.parse(x))));
    ws.on('open', () => ws.send(JSON.stringify({ type: 'tao', name: 'An' })));
    assert.match((await got).code, /^[A-Z0-9]{5}$/);
    await assert.rejects(new Promise((_, no) => new WebSocket(`ws://localhost:${port}/khac`).on('error', no)));
  } finally { stop(); }
});
