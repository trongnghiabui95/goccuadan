import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { startServer } from '../server/index.js';
import { DANCES } from '../server/club.js';
import { readFileSync } from 'node:fs';

const lookup = async (id) => ({ title: 'Bài ' + id });

test('máy chủ phục vụ vũ trường, hai game đã cất và link cũ', async () => {
  const { stop, port } = await startServer(0, { lookup });
  try {
    const base = `http://localhost:${port}`;
    assert.equal(await (await fetch(base + '/healthz')).text(), 'ok');

    const home = await (await fetch(base + '/')).text();
    assert.match(home, /<title>Vũ Trường/);
    assert.match(home, /strict-origin-when-cross-origin/);   // YouTube báo lỗi 153 nếu thiếu Referer
    for (const f of ['/js/main.js', '/style.css', '/vendor/three/three.module.js']) assert.equal((await fetch(base + f)).status, 200, f);

    const list = await (await fetch(base + '/game/')).text();
    const links = [...list.matchAll(/<a class="game" href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(links, ['../nha-hang-vui-vai/', '../nuoi-ca/']);
    for (const link of links) assert.equal((await fetch(new URL(link, base + '/game/'))).status, 200, link);

    const game = await (await fetch(base + '/nha-hang-vui-vai/')).text();
    assert.match(game, /<title>Nhà Hàng Vui Vãi<\/title>/);
    // Khoá lưu không được đổi, nếu không người chơi cũ mất quán
    assert.match(game, /KEY='quanmayvui-v1'/);
    assert.match(list, /'quanmayvui-v1'/);

    const old = await fetch(base + '/quan-may-vui/', { redirect: 'manual' });
    assert.equal(old.status, 302);
    assert.equal(old.headers.get('location'), '/nha-hang-vui-vai/');
  } finally { stop(); }
});

test('hai người nối WebSocket thấy nhau, chat và nghe chung một bài', async () => {
  const { stop, port } = await startServer(0, { lookup });
  const open = (name) => new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`), inbox = [], waits = [];
    ws.on('message', (raw) => { inbox.push(JSON.parse(raw)); waits.splice(0).forEach((f) => f()); });
    ws.on('open', () => { ws.send(JSON.stringify({ type: 'join', name })); resolve({ ws, until }); });
    async function until(ok) { for (;;) { const m = inbox.find(ok); if (m) return m; await new Promise((r) => waits.push(r)); } }
  });
  try {
    const a = await open('An'); await a.until((m) => m.type === 'welcome');
    const b = await open('Bình'); assert.equal((await b.until((m) => m.type === 'welcome')).users.length, 2);
    await a.until((m) => m.type === 'user' && m.user.name === 'Bình');
    b.ws.send('không phải json'); b.ws.send(JSON.stringify({ type: 'chat', text: '<b>chào</b>' }));
    assert.equal((await a.until((m) => m.type === 'chat' && m.name === 'Bình')).text, '<b>chào</b>');
    b.ws.send(JSON.stringify({ type: 'song-add', link: 'https://youtu.be/dQw4w9WgXcQ' }));
    const song = (await a.until((m) => m.type === 'music' && m.song)).song;
    assert.equal(song.videoId, 'dQw4w9WgXcQ');
    a.ws.send(JSON.stringify({ type: 'song-playing', id: song.id, at: 1, duration: 200 }));
    assert.ok((await b.until((m) => m.type === 'music' && m.song?.startedAt)).song.startedAt);
  } finally { stop(); }
});

test('điệu nhảy trên trang khớp với danh sách máy chủ nhận', () => {
  const src = readFileSync(new URL('../public/js/dancer.js', import.meta.url), 'utf8');
  const block = src.match(/export const DANCES = \[([\s\S]*?)\n\];/)[1];
  assert.deepEqual([...block.matchAll(/\['([\w-]+)'/g)].map((m) => m[1]), DANCES);
});
