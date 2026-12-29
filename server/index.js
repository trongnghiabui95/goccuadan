// Máy chủ vũ trường: phục vụ trang web và WebSocket /ws cho mọi người chung một phòng.
import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { Club } from './club.js';
import { CoTuong } from './co-tuong.js';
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
  // Một máy chủ, hai đường: /ws là vũ trường, /co-tuong/ws là phòng cờ tướng
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  const club = new Club({ lookup, search }), co = new CoTuong();
  const paths = {
    '/ws': { join: (conn, msg) => (msg.type === 'join' ? club.join(conn, msg) : null), message: (u, msg) => club.message(u, msg), leave: (u, conn) => club.disconnect(u, conn) },
    '/co-tuong/ws': { join: (conn, msg) => (msg.type === 'tao' || msg.type === 'vao' ? co.join(conn, msg) : null), message: (u, msg) => co.message(u, msg), leave: (u) => co.leave(u) },
  };
  server.on('upgrade', (req, socket, head) => {
    const place = Object.hasOwn(paths, req.url.split('?')[0]) && paths[req.url.split('?')[0]];
    if (!place) { socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, place));
  });

  // Một tin gửi cả phòng chỉ chuyển thành chữ một lần
  let last = null, text = '';
  const encode = (msg) => { if (msg !== last) { text = JSON.stringify(msg); last = msg; } return text; };

  wss.on('connection', (ws, place) => {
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
      if (user) place.message(user, msg);
      else user = place.join(conn, msg);
    });
    ws.on('close', () => { clearTimeout(joinTimer); place.leave(user, conn); });
  });

  const ticker = setInterval(() => { club.tick(); co.tick(); }, 500);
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
