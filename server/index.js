// Máy chủ thử trên máy: chỉ phục vụ trang tĩnh (giống hệt GitHub Pages).
// Việc chơi online đi qua PeerJS, không qua máy chủ này.
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { VENDOR } from '../scripts/vendor.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.static(path.join(root, 'public')));
for (const [name, dir] of VENDOR) app.use(`/vendor/${name}`, express.static(path.join(root, dir)));
app.listen(PORT, () => console.log(`Góc Cờ đang chạy tại http://localhost:${PORT}`));
