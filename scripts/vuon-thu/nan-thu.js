// Nặn thú và người thành public/vuon-thu/thu/thu.bin + thu.json. Chạy: node scripts/vuon-thu/nan-thu.js
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { mesh } from './nan.js';
import { LOAI, NGUOI } from './loai.js';

// Người còn có bản '-xa' thô hơn cho máy yếu
const ALL = { ...LOAI, ...NGUOI, ...Object.fromEntries(Object.entries(NGUOI).map(([k, d]) => [k + '-xa', { ...d, step: d.step * 1.7 }])) };
if (!isMainThread) {
  for (const id of workerData) {
    const d = ALL[id], S = d.make(); d.fix?.(S);
    const m = mesh(S, d.step), n = m.n;
    let s = 0; for (const v of m.pos) s = Math.max(s, Math.abs(v));
    const vb = Buffer.alloc(n * 20), clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
      if (j < 3) { vb.writeInt16LE(clamp(m.pos[i * 3 + j] / s * 32767, -32767, 32767), i * 20 + j * 2); vb.writeInt8(clamp(m.nor[i * 3 + j] * 127, -127, 127), i * 20 + 8 + j); }
      vb[i * 20 + 12 + j] = clamp(m.col[i * 4 + j], 0, 255); vb[i * 20 + 16 + j] = clamp(m.rig[i * 4 + j], 0, 255);
    }
    if (n > 65535) throw new Error(id + ' nhiều đỉnh quá');
    let h = 0; for (let i = 1; i < m.pos.length; i += 3) h = Math.max(h, m.pos[i]);
    parentPort.postMessage({ id, scale: s, n, tri: m.idx.length / 3, h, pivot: S.pivot, vb, ib: Buffer.from(Uint16Array.from(m.idx).buffer) });
  }
} else {
  const ids = Object.keys(ALL), W = 6, out = {};
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => {
    const k = new Worker(fileURLToPath(import.meta.url), { workerData: ids.filter((_, i) => i % W === w) });
    k.on('message', (m) => { out[m.id] = m; }); k.on('error', no); k.on('exit', ok);
  })));
  const parts = [], meta = {}; let at = 0;
  const add = (b) => { b = Buffer.from(b); const o = at, pad = Buffer.alloc((4 - b.length % 4) % 4); parts.push(b, pad); at += b.length + pad.length; return o; };
  for (const id of ids) { const m = out[id]; meta[id] = { n: m.n, tri: m.tri, scale: +m.scale.toFixed(4), h: +m.h.toFixed(2), v: add(m.vb), i: add(m.ib), ...m.pivot }; console.log(id.padEnd(12), m.n, m.tri); }
  const dir = new URL('../../public/vuon-thu/thu/', import.meta.url);
  writeFileSync(new URL('thu.bin', dir), Buffer.concat(parts)); writeFileSync(new URL('thu.json', dir), JSON.stringify(meta));
  console.log('thu.bin', (at / 1024).toFixed(0) + ' KB');
}
