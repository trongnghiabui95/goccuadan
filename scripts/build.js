// Tạo thư mục _site (trang tĩnh) để đưa lên GitHub Pages.
import { cpSync, rmSync } from 'node:fs';
import { VENDOR } from './vendor.js';

rmSync('_site', { recursive: true, force: true });
cpSync('public', '_site', { recursive: true });
for (const [name, dir] of VENDOR) cpSync(dir, `_site/vendor/${name}`, { recursive: true });
console.log('Đã tạo _site/');
