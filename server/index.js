// Máy chủ vũ trường: phục vụ trang web và WebSocket /ws cho mọi người chung một phòng.
import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { Club } from './club.js';
import { createSearch, lookupVideo } from './youtube.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp() {
  const app = express();
  app.get('/healthz', (_req, res) => res.send('ok'));
  // Đường dẫn cũ của Nhà Hàng Vui Vãi, giữ lại để link đã chia sẻ vẫn vào được
  app.get(['/quan-may-vui', '/quan-may-vui/'], (_req, res) => res.redirect(302, '/nha-hang-vui-vai/'));
  for (const dir of ['build', 'examples/jsm']) app.use(`/vendor/three/${dir}`, express.static(path.join(root, 'node_modules/three', dir), { maxAge: '1d' }));
  // Mô hình, ảnh, điệu nhảy ít khi đổi: giữ trong máy người chơi, vào lại khỏi hỏi máy chủ từng tệp
  app.use('/nguoi', express.static(path.join(root, 'public/nguoi'), { maxAge: '1d' }));
  app.use(express.static(path.join(root, 'public')));
  return app;
}

export function startServer(port = Number(process.env.PORT) || 3000, { lookup = lookupVideo, search = createSearch() } = {}) {
  const server = createServer(createApp());
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
  const club = new Club({ lookup, search });

  // Một tin gửi cả phòng chỉ chuyển thành chữ một lần
  let last = null, text = '';
  const encode = (msg) => { if (msg !== last) { text = JSON.stringify(msg); last = msg; } return text; };

  wss.on('connection', (ws) => {
    let user = null;
    ws.isAlive = true;
    const conn = {
      send: (msg) => { if (ws.readyState === 1) ws.send(encode(msg)); },
      close: () => ws.close(),
    };
    const joinTimer = setTimeout(() => { if (!user) ws.close(); }, 10_000);
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('error', () => {});
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      if (user) club.message(user, msg);
      else if (msg.type === 'join') user = club.join(conn, msg);
    });
    ws.on('close', () => { clearTimeout(joinTimer); club.disconnect(user, conn); });
  });

  const ticker = setInterval(() => club.tick(), 500);
  const mover = setInterval(() => club.flush(), 120);
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) ws.terminate();
      else { ws.isAlive = false; ws.ping(); }
    }
  }, 15_000);
  server.on('close', () => { clearInterval(ticker); clearInterval(mover); clearInterval(ping); });
  const stop = () => { for (const ws of wss.clients) ws.terminate(); wss.close(); server.close(); };

  return new Promise((resolve) => server.listen(port, () => resolve({ server, club, stop, port: server.address().port })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().then(({ port }) => console.log(`Vũ trường đang mở tại http://localhost:${port}`));
}
