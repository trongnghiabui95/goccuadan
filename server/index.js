// Máy chủ quán: phục vụ trang web + WebSocket để mọi người chơi chung một quán.
// Dùng khi deploy lên Render (hoặc chạy trên máy). Trên GitHub Pages thì game
// tự chuyển sang chế độ nối trực tiếp (PeerJS) vì không có máy chủ này.
import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { VENDOR } from '../scripts/vendor.js';
import { Hub } from '../public/js/hub.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function startServer(port = Number(process.env.PORT) || 3000) {
  const app = express();
  app.get('/api/mode', (_req, res) => res.json({ mode: 'server' }));
  app.get('/healthz', (_req, res) => res.send('ok'));
  app.use(express.static(path.join(root, 'public')));
  for (const [name, dir] of VENDOR) app.use(`/vendor/${name}`, express.static(path.join(root, dir)));

  const server = createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  const hub = new Hub();
  let nextKey = 1;

  wss.on('connection', (ws) => {
    const key = 'ws' + nextKey++;
    ws.isAlive = true;
    hub.connect(key, (msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg)));
    ws.on('pong', () => (ws.isAlive = true));
    ws.on('message', (raw) => {
      try { hub.message(key, JSON.parse(raw)); } catch { /* bỏ qua tin hỏng */ }
    });
    ws.on('close', () => hub.disconnect(key));
  });

  // Ngắt kết nối chết (mất mạng) để giải phóng ghế
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) ws.terminate();
      else { ws.isAlive = false; ws.ping(); }
    }
  }, 15000);
  wss.on('close', () => clearInterval(ping));

  return new Promise((resolve) => server.listen(port, () => resolve({ server, wss, port: server.address().port })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().then(({ port }) => console.log(`Góc Cờ đang chạy tại http://localhost:${port}`));
}
