// Máy chủ: phục vụ trang web tĩnh + WebSocket cho chơi online.
import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { Cafe } from './game.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;

export function startServer(port = PORT) {
  const app = express();
  app.use(express.static(path.join(root, 'public')));
  // Thư viện dùng ở trình duyệt, lấy thẳng từ node_modules (không cần bước build).
  app.use('/vendor/three', express.static(path.join(root, 'node_modules/three/build')));
  app.use('/vendor/three-addons', express.static(path.join(root, 'node_modules/three/examples/jsm')));
  app.use('/vendor/chess.js', express.static(path.join(root, 'node_modules/chess.js/dist/esm')));
  app.get('/healthz', (_req, res) => res.send('ok'));

  const server = createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  const cafe = new Cafe();
  const sockets = new Map(); // id -> ws

  const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
  const broadcast = (msg, exceptId) => {
    const data = JSON.stringify(msg);
    for (const [id, ws] of sockets) if (id !== exceptId && ws.readyState === 1) ws.send(data);
  };
  const tableUpdate = (t) => t && broadcast({ type: 'table', table: cafe.tableView(t) });
  const playerUpdate = (id) => {
    const p = cafe.players.get(id);
    if (p) broadcast({ type: 'player', player: cafe.playerView(p) });
  };

  wss.on('connection', (ws) => {
    let id = null;
    ws.isAlive = true;
    ws.on('pong', () => (ws.isAlive = true));

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'join') {
        if (id) return;
        const p = cafe.addPlayer(msg);
        id = p.id;
        sockets.set(id, ws);
        send(ws, { type: 'welcome', id, ...cafe.snapshot() });
        broadcast({ type: 'player', player: cafe.playerView(p) }, id);
        return;
      }
      if (!id) return;

      try {
        switch (msg.type) {
          case 'pos':
            if (cafe.movePlayer(id, msg)) {
              const p = cafe.players.get(id);
              broadcast({ type: 'pos', id, x: p.x, z: p.z, ry: p.ry }, id);
            }
            break;
          case 'sit':
            tableUpdate(cafe.sit(id, Number(msg.table), msg.seat));
            playerUpdate(id);
            break;
          case 'stand':
            tableUpdate(cafe.stand(id));
            playerUpdate(id);
            break;
          case 'move':
            tableUpdate(cafe.playMove(id, msg));
            break;
          case 'resign':
            tableUpdate(cafe.resign(id));
            break;
          case 'rematch': {
            const t = cafe.rematch(id);
            tableUpdate(t);
            playerUpdate(t.seats.w);
            playerUpdate(t.seats.b);
            break;
          }
          case 'chat': {
            const text = String(msg.text ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 140);
            if (text) broadcast({ type: 'chat', id, name: cafe.players.get(id).name, text });
            break;
          }
        }
      } catch (err) {
        send(ws, { type: 'error', message: err.message });
      }
    });

    ws.on('close', () => {
      if (!id) return;
      sockets.delete(id);
      tableUpdate(cafe.removePlayer(id));
      broadcast({ type: 'leave', id });
    });
  });

  // Ngắt kết nối chết (mất mạng) để giải phóng ghế.
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) ws.terminate();
      else {
        ws.isAlive = false;
        ws.ping();
      }
    }
  }, 15000);
  wss.on('close', () => clearInterval(ping));

  return new Promise((resolve) => {
    server.listen(port, () => resolve({ server, wss, port: server.address().port }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().then(({ port }) => console.log(`Quán cờ đang mở tại http://localhost:${port}`));
}
