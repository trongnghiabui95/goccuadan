// Bộ điều phối quán, chạy trong trình duyệt của người mở quán (chủ quán).
// Nhận tin từ các người chơi, cập nhật Cafe và phát lại cho mọi người.
import { Cafe } from './cafe.js';

export class Hub {
  constructor() {
    this.cafe = new Cafe();
    this.clients = new Map(); // khóa kết nối -> { send, id }
  }

  connect(key, send) {
    this.clients.set(key, { send, id: null });
  }

  #broadcast(msg, exceptId) {
    for (const c of this.clients.values()) if (c.id && c.id !== exceptId) c.send(msg);
  }
  #table(t) {
    if (t) this.#broadcast({ type: 'table', table: this.cafe.tableView(t) });
  }
  #player(id) {
    const p = this.cafe.players.get(id);
    if (p) this.#broadcast({ type: 'player', player: this.cafe.playerView(p) });
  }

  message(key, msg) {
    const c = this.clients.get(key);
    if (!c || !msg || typeof msg !== 'object') return;
    const cafe = this.cafe;

    if (msg.type === 'join') {
      if (c.id) return;
      const p = cafe.addPlayer(msg);
      c.id = p.id;
      c.send({ type: 'welcome', id: p.id, ...cafe.snapshot() });
      this.#broadcast({ type: 'player', player: cafe.playerView(p) }, p.id);
      return;
    }
    const id = c.id;
    if (!id) return;
    try {
      switch (msg.type) {
        case 'pos':
          if (cafe.movePlayer(id, msg)) {
            const p = cafe.players.get(id);
            this.#broadcast({ type: 'pos', id, x: p.x, z: p.z, ry: p.ry }, id);
          }
          break;
        case 'sit':
          this.#table(cafe.sit(id, Number(msg.table), msg.seat));
          this.#player(id);
          break;
        case 'stand':
          this.#table(cafe.stand(id));
          this.#player(id);
          break;
        case 'move':
          this.#table(cafe.playMove(id, msg));
          break;
        case 'resign':
          this.#table(cafe.resign(id));
          break;
        case 'rematch': {
          const t = cafe.rematch(id);
          this.#table(t);
          this.#player(t.seats.w);
          this.#player(t.seats.b);
          break;
        }
        case 'chat': {
          const text = String(msg.text ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 140);
          if (text) this.#broadcast({ type: 'chat', id, name: cafe.players.get(id).name, text });
          break;
        }
      }
    } catch (err) {
      c.send({ type: 'error', message: err.message });
    }
  }

  disconnect(key) {
    const c = this.clients.get(key);
    if (!c) return;
    this.clients.delete(key);
    if (!c.id) return;
    this.#table(this.cafe.removePlayer(c.id));
    this.#broadcast({ type: 'leave', id: c.id });
  }
}
