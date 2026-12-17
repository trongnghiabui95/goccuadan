import test from 'node:test';
import assert from 'node:assert/strict';
import { Cafe } from '../public/js/cafe.js';
import { Hub } from '../public/js/hub.js';

test('ngồi đủ hai người thì ván bắt đầu, đi sai lượt bị chặn', () => {
  const cafe = new Cafe();
  const a = cafe.addPlayer({ name: 'A' });
  const b = cafe.addPlayer({ name: 'B' });
  cafe.sit(a.id, 0, 'w');
  assert.equal(cafe.tables[0].status, 'waiting');
  assert.throws(() => cafe.sit(b.id, 0, 'w'), /đã có người/);
  cafe.sit(b.id, 0, 'b');
  assert.equal(cafe.tables[0].status, 'playing');
  assert.throws(() => cafe.playMove(b.id, { from: 'e7', to: 'e5' }), /Chưa tới lượt/);
  assert.throws(() => cafe.playMove(a.id, { from: 'e2', to: 'e5' }), /không hợp lệ/);
  cafe.playMove(a.id, { from: 'e2', to: 'e4' });
  assert.equal(cafe.tables[0].chess.turn(), 'b');
});

test('chiếu hết kết thúc ván, ván mới đổi màu', () => {
  const cafe = new Cafe();
  const a = cafe.addPlayer({ name: 'A' });
  const b = cafe.addPlayer({ name: 'B' });
  cafe.sit(a.id, 1, 'w');
  cafe.sit(b.id, 1, 'b');
  for (const [p, from, to] of [[a, 'f2', 'f3'], [b, 'e7', 'e5'], [a, 'g2', 'g4'], [b, 'd8', 'h4']]) cafe.playMove(p.id, { from, to });
  const t = cafe.tables[1];
  assert.equal(t.status, 'ended');
  assert.deepEqual(t.result, { winner: 'b', reason: 'Chiếu hết' });
  cafe.rematch(a.id);
  assert.equal(t.seats.w, b.id);
  assert.equal(cafe.players.get(a.id).seat, 'b');
  assert.equal(t.status, 'playing');
});

test('rời bàn giữa ván thì đối thủ thắng', () => {
  const cafe = new Cafe();
  const a = cafe.addPlayer({ name: 'A' });
  const b = cafe.addPlayer({ name: 'B' });
  cafe.sit(a.id, 2, 'w');
  cafe.sit(b.id, 2, 'b');
  cafe.removePlayer(a.id);
  assert.equal(cafe.tables[2].result.winner, 'b');
});

test('Hub phát nước đi cho người chơi khác', () => {
  const hub = new Hub();
  const inbox = { a: [], b: [] };
  hub.connect('a', (m) => inbox.a.push(m));
  hub.connect('b', (m) => inbox.b.push(m));
  hub.message('a', { type: 'join', name: 'An' });
  hub.message('b', { type: 'join', name: 'Bình' });
  hub.message('a', { type: 'sit', table: 3, seat: 'w' });
  hub.message('b', { type: 'sit', table: 3, seat: 'b' });
  hub.message('a', { type: 'move', from: 'd2', to: 'd4' });
  const upd = inbox.b.findLast((m) => m.type === 'table');
  assert.equal(upd.table.lastMove.san, 'd4');
  hub.message('a', { type: 'move', from: 'e2', to: 'e4' });
  assert.equal(inbox.a.at(-1).type, 'error');
  hub.disconnect('b');
  assert.equal(inbox.a.findLast((m) => m.type === 'table').table.result.winner, 'w');
});

test('máy chủ WebSocket cho hai người đánh cờ', async () => {
  const { default: WebSocket } = await import('ws');
  const { startServer } = await import('../server/index.js');
  const { server, wss, port } = await startServer(0);
  const open = (name) => new Promise((res) => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`);
    const inbox = [];
    ws.on('message', (d) => inbox.push(JSON.parse(d)));
    ws.on('open', () => { ws.send(JSON.stringify({ type: 'join', name })); res({ ws, inbox }); });
  });
  const wait = async (c, pred) => {
    for (let i = 0; i < 100; i++) {
      const m = c.inbox.find(pred);
      if (m) return m;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('hết giờ chờ');
  };
  const A = await open('An');
  const B = await open('Bình');
  await wait(A, (m) => m.type === 'welcome');
  await wait(B, (m) => m.type === 'welcome');
  A.ws.send(JSON.stringify({ type: 'sit', table: 3, seat: 'w' }));
  B.ws.send(JSON.stringify({ type: 'sit', table: 3, seat: 'b' }));
  await wait(A, (m) => m.type === 'table' && m.table.status === 'playing');
  A.ws.send(JSON.stringify({ type: 'move', from: 'd2', to: 'd4' }));
  const upd = await wait(B, (m) => m.type === 'table' && m.table.lastMove?.san === 'd4');
  assert.equal(upd.table.turn, 'b');
  A.ws.close();
  B.ws.close();
  wss.close();
  server.close();
});
