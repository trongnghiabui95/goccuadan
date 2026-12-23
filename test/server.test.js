import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server/index.js';

test('máy chủ phục vụ trang danh mục, game và link cũ', async () => {
  const { server, port } = await startServer(0);
  try {
    const base = `http://localhost:${port}`;
    assert.equal(await (await fetch(base + '/healthz')).text(), 'ok');

    const home = await (await fetch(base + '/')).text();
    const links = [...home.matchAll(/<a class="game" href="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(links.includes('nha-hang-vui-vai/'));
    assert.ok(links.includes('nuoi-ca/'));
    for (const link of links) assert.equal((await fetch(`${base}/${link}`)).status, 200, link);

    const game = await (await fetch(base + '/nha-hang-vui-vai/')).text();
    assert.match(game, /<title>Nhà Hàng Vui Vãi<\/title>/);
    // Khoá lưu không được đổi, nếu không người chơi cũ mất quán
    assert.match(game, /KEY='quanmayvui-v1'/);
    assert.match(home, /'quanmayvui-v1'/);

    const old = await fetch(base + '/quan-may-vui/', { redirect: 'manual' });
    assert.equal(old.status, 302);
    assert.equal(old.headers.get('location'), '/nha-hang-vui-vai/');
  } finally {
    server.close();
  }
});
