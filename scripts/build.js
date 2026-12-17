// Tạo thư mục _site (trang tĩnh) để đưa lên GitHub Pages nếu cần.
import { cpSync, rmSync } from 'node:fs';

rmSync('_site', { recursive: true, force: true });
cpSync('public', '_site', { recursive: true });
console.log('Đã tạo _site/');
