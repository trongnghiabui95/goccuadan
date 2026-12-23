import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server/index.js';

test('máy chủ phục vụ Bể Cá Vui Vãi và các file đi kèm', async () => {
  const { server, port } = await startServer(0);
  try {
    const base = `http://localhost:${port}/nuoi-ca/`;
    const html = await (await fetch(base)).text();
    assert.match(html, /<title>Bể Cá Vui Vãi<\/title>/);
    for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) assert.equal((await fetch(base + src)).status, 200, src);
    for (const src of ['3d/models.js', '3d/scene.js', '3d/paint.js', '3d/view.js']) assert.equal((await fetch(base + src)).status, 200, src);
    assert.equal((await fetch(base + 'bia.jpg')).status, 200);
  } finally {
    server.close();
  }
});
