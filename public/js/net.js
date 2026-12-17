// Kết nối ngang hàng bằng PeerJS (WebRTC). Không cần máy chủ riêng:
// trình duyệt của chủ quán giữ trạng thái, khách nối thẳng vào chủ quán.
// Máy chủ bắt cặp mặc định là dịch vụ miễn phí 0.peerjs.com.
import { Hub } from './hub.js';

const PREFIX = 'goccuadan-v1-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

function peerOptions() {
  // ?peer=host:port dùng máy chủ PeerJS riêng (ví dụ khi thử trên máy)
  const custom = new URLSearchParams(location.search).get('peer');
  if (!custom) return { debug: 1 };
  const [host, port] = custom.split(':');
  return { host, port: Number(port) || 9000, path: '/', secure: location.protocol === 'https:', debug: 1 };
}

export function normalizeCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

// Mở quán. Trả về { code, send, close }. onMessage nhận tin như một người chơi bình thường.
export function hostCafe(onMessage, onStatus) {
  return new Promise((resolve, reject) => {
    const tryOpen = (attempt) => {
      const code = randomCode();
      const peer = new window.Peer(PREFIX + code, peerOptions());
      const hub = new Hub();
      hub.connect('local', (msg) => queueMicrotask(() => onMessage(msg)));

      // Nhịp tim để khách biết chủ quán còn mở
      const conns = new Set();
      const beat = setInterval(() => conns.forEach((c) => c.open && c.send({ type: 'ping' })), 3000);
      peer.on('open', () => {
        resolve({
          code,
          send: (msg) => hub.message('local', msg),
          close: () => { clearInterval(beat); peer.destroy(); },
        });
      });
      peer.on('connection', (conn) => {
        conn.on('open', () => {
          conns.add(conn);
          hub.connect(conn.peer, (msg) => conn.open && conn.send(msg));
          conn.on('data', (msg) => hub.message(conn.peer, msg));
        });
        const gone = () => { conns.delete(conn); hub.disconnect(conn.peer); };
        conn.on('close', gone);
        conn.on('error', gone);
      });
      peer.on('disconnected', () => {
        onStatus('Mất liên lạc với máy chủ bắt cặp, đang thử lại…');
        peer.reconnect();
      });
      peer.on('error', (err) => {
        if (err.type === 'unavailable-id' && attempt < 3) { peer.destroy(); tryOpen(attempt + 1); return; }
        if (!peer.open) reject(err);
        else onStatus('Lỗi kết nối: ' + err.type);
      });
    };
    tryOpen(0);
  });
}

// Vào quán của người khác theo mã phòng.
export function joinCafe(code, onMessage, onClose) {
  return new Promise((resolve, reject) => {
    const peer = new window.Peer(peerOptions());
    let done = false;
    const fail = (err) => { if (!done) { done = true; peer.destroy(); reject(err); } };
    const timer = setTimeout(() => fail(new Error('timeout')), 15000);
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      conn.on('open', () => {
        done = true;
        clearTimeout(timer);
        let lastSeen = Date.now();
        let closed = false;
        const lost = () => { if (!closed) { closed = true; clearInterval(watch); onClose(); } };
        const watch = setInterval(() => Date.now() - lastSeen > 10000 && lost(), 2000);
        conn.on('data', (msg) => { lastSeen = Date.now(); if (msg?.type !== 'ping') onMessage(msg); });
        conn.on('close', lost);
        peer.on('error', lost);
        resolve({ send: (msg) => conn.open && conn.send(msg), close: () => peer.destroy() });
      });
      conn.on('error', fail);
    });
    peer.on('error', (err) => {
      clearTimeout(timer);
      fail(err);
    });
  });
}

// Chế độ máy chủ (Render): mọi người vào chung một quán qua WebSocket.
export async function hasServer() {
  try {
    const r = await fetch('./api/mode', { cache: 'no-store' });
    return r.ok && (await r.json()).mode === 'server';
  } catch {
    return false;
  }
}

export function joinServer(onMessage, onClose) {
  return new Promise((resolve, reject) => {
    const url = new URL('./ws', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(url);
    let opened = false;
    ws.onopen = () => {
      opened = true;
      resolve({ send: (msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg)), close: () => ws.close() });
    };
    ws.onmessage = (e) => onMessage(JSON.parse(e.data));
    ws.onclose = () => (opened ? onClose() : reject(new Error('Không kết nối được máy chủ')));
  });
}
