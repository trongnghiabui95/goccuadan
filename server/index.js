// Máy chủ tĩnh cho trang danh mục và các game trong public/ (dùng khi deploy lên Render hoặc chạy trên máy).
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp() {
  const app = express();
  app.get('/healthz', (_req, res) => res.send('ok'));
  // Đường dẫn cũ của Nhà Hàng Vui Vãi, giữ lại để link đã chia sẻ vẫn vào được
  app.get(['/quan-may-vui', '/quan-may-vui/'], (_req, res) => res.redirect(302, '/nha-hang-vui-vai/'));
  app.use(express.static(path.join(root, 'public')));
  return app;
}

export function startServer(port = Number(process.env.PORT) || 3000) {
  return new Promise((resolve) => {
    const server = createApp().listen(port, () => resolve({ server, port: server.address().port }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().then(({ port }) => console.log(`Trang game đang chạy tại http://localhost:${port}`));
}
