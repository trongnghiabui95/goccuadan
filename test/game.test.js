import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { Cafe } from '../server/game.js';
import { startServer } from '../server/index.js';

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

test('hai người chơi qua WebSocket', async () => {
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
