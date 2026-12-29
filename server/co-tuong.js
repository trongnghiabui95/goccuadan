// Phòng cờ tướng online: mỗi phòng hai người chơi, ai vào sau thì xem. Máy chủ giữ ván và kiểm tra nước đi.
import { randomInt, randomUUID } from 'node:crypto';
import { Game, DO } from '../public/co-tuong/js/luat.js';

export const CO_LIMITS = { rooms: 200, viewers: 20, idleMs: 30 * 60_000, graceMs: 90_000 };
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const cleanName = (v) => String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 20) || 'Khách';

export class CoTuong {
  constructor({ now = Date.now } = {}) { this.now = now; this.rooms = new Map(); }

  // Trả về người trong phòng, hoặc null nếu không vào được
  join(conn, msg) {
    let room;
    if (msg.type === 'tao') {
      if (this.rooms.size >= CO_LIMITS.rooms) return this.refuse(conn, 'Máy chủ đang đông, thử lại sau ít phút.');
      let code; do code = Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join(''); while (this.rooms.has(code));
      room = { code, game: new Game(), seats: { 1: null, '-1': null }, viewers: new Set(), over: null, ask: null, touched: this.now() };
      this.rooms.set(code, room);
    } else {
      room = this.rooms.get(String(msg.code ?? '').toUpperCase());
      if (!room) return this.refuse(conn, 'Không tìm thấy phòng này. Có thể phòng đã đóng.');
    }
    const user = { conn, room, side: 0, name: cleanName(msg.name), token: null };
    // Rớt mạng quay lại đúng ghế cũ nhờ mã riêng của mình
    const mine = [DO, -DO].find((s) => room.seats[s] && typeof msg.token === 'string' && room.seats[s].token === msg.token);
    const want = msg.type === 'tao' && msg.side === -1 ? [-1, 1] : [1, -1];
    const side = mine ?? want.find((s) => !room.seats[s]);
    if (side) {
      const old = room.seats[side];
      if (old?.user) { old.user.side = 0; old.user.gone = true; old.user.conn.close(); }
      user.side = side; user.token = old?.token ?? randomUUID();
      room.seats[side] = { token: user.token, name: user.name, user, left: 0 };
    } else {
      if (room.viewers.size >= CO_LIMITS.viewers) return this.refuse(conn, 'Phòng đã đủ người.');
      room.viewers.add(user);
    }
    room.touched = this.now();
    conn.send({ type: 'vao', code: room.code, side: user.side, token: user.token, moves: room.game.hist.map((h) => h.m), over: room.over });
    this.people(room);
    return user;
  }
  refuse(conn, text) { conn.send({ type: 'loi', text }); return null; }

  message(user, msg) {
    const { room, side } = user, g = room.game;
    if (!side || user.gone) return;
    room.touched = this.now();
    const foe = room.seats[-side];
    if (msg.type === 'di') {
      const again = () => user.conn.send({ type: 'van', moves: g.hist.map((h) => h.m), over: room.over });
      if (room.over || !foe || g.turn !== side || msg.n !== g.hist.length || !Number.isInteger(msg.m) || !g.moves().includes(msg.m)) return again();
      g.play(msg.m); room.ask = null;
      room.over = g.result();
      this.all(room, { type: 'di', m: msg.m, n: g.hist.length, over: room.over });
    } else if (msg.type === 'hang' && !room.over && foe) this.finish(room, { win: -side, why: 'resign' });
    else if (msg.type === 'xin') {
      const what = msg.what;
      if (!foe?.user || room.ask || (what === 'lai' ? !room.over : room.over) || !['hoa', 'lui', 'lai'].includes(what)) return;
      if (what === 'lui' && !g.hist.some((_, i) => (i % 2 === 0 ? 1 : -1) === side)) return;
      room.ask = { what, side };
      foe.user.conn.send({ type: 'xin', what, name: user.name });
    } else if (msg.type === 'dap' && room.ask && room.ask.side === -side) {
      const { what } = room.ask; room.ask = null;
      if (!msg.ok) { foe?.user?.conn.send({ type: 'tuchoi', what }); return; }
      if (what === 'hoa') this.finish(room, { win: 0, why: 'agree' });
      else {
        if (what === 'lui') { g.undo(); if (g.turn !== -side) g.undo(); }
        else {
          // Ván mới thì đổi bên cho công bằng
          room.game = new Game(); room.over = null;
          room.seats = { 1: room.seats[-1], '-1': room.seats[1] };
          for (const s of [1, -1]) if (room.seats[s]?.user) room.seats[s].user.side = s;
        }
        for (const u of this.users(room)) u.conn.send({ type: 'van', side: u.side, moves: room.game.hist.map((h) => h.m), over: null });
        this.people(room);
      }
    }
  }
  finish(room, over) { room.over = over; room.ask = null; this.all(room, { type: 'xong', over }); }

  leave(user) {
    if (!user || user.gone) return;
    const { room, side } = user; user.gone = true;
    if (side) { room.seats[side].user = null; room.seats[side].left = this.now(); if (room.ask) { room.ask = null; room.seats[-side]?.user?.conn.send({ type: 'tuchoi', what: 'roi' }); } }
    else room.viewers.delete(user);
    this.people(room);
  }
  users(room) { return [room.seats[1]?.user, room.seats[-1]?.user, ...room.viewers].filter(Boolean); }
  all(room, msg) { for (const u of this.users(room)) u.conn.send(msg); }
  people(room) {
    const s = (k) => room.seats[k] && { name: room.seats[k].name, on: !!room.seats[k].user };
    this.all(room, { type: 'nguoi', do: s(1), xanh: s(-1), xem: room.viewers.size });
  }
  tick() {
    const t = this.now();
    for (const room of this.rooms.values()) {
      const [a, b] = [room.seats[1], room.seats[-1]];
      // Vắng quá lâu giữa ván thì xử thua
      if (!room.over && a && b && (a.user || b.user)) for (const s of [1, -1]) if (!room.seats[s].user && t - room.seats[s].left > CO_LIMITS.graceMs) { this.finish(room, { win: -s, why: 'left' }); break; }
      const empty = !this.users(room).length;
      if (t - room.touched > (empty ? CO_LIMITS.graceMs * 2 : CO_LIMITS.idleMs * 4)) { this.all(room, { type: 'loi', text: 'Phòng đã đóng vì lâu không có ai đi.' }); this.rooms.delete(room.code); for (const u of this.users(room)) { u.gone = true; u.conn.close(); } }
    }
  }
}
