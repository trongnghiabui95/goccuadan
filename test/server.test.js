import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server/index.js';

test('máy chủ phục vụ game và trang kiểm tra sức khoẻ', async () => {
  const { server, port } = await startServer(0);
  try {
    const base = `http://localhost:${port}`;
    assert.equal(await (await fetch(base + '/healthz')).text(), 'ok');
    const html = await (await fetch(base + '/')).text();
    assert.match(html, /<title>Nhà Hàng Vui Vãi<\/title>/);
    const old = await fetch(base + '/quan-may-vui/', { redirect: 'manual' });
    assert.equal(old.status, 301);
    assert.equal(old.headers.get('location'), '/');
  } finally {
    server.close();
  }
});
