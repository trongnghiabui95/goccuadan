// Trạng thái quán: người chơi, bàn cờ và luật cờ vua (chess.js).
// Tách khỏi phần mạng để dễ kiểm thử.
import { Chess } from 'chess.js';

export const TABLE_COUNT = 4;
const MAX_NAME = 16;
const COLORS = ['#e76f51', '#2a9d8f', '#e9c46a', '#8ab17d', '#6d597a', '#457b9d', '#f4a261', '#d62828'];

function cleanName(name) {
  const s = String(name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, MAX_NAME);
  return s || 'Khách';
}

function cleanColor(c) {
  return COLORS.includes(c) ? c : COLORS[Math.floor(Math.random() * COLORS.length)];
}

function num(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(lo, Math.min(hi, n));
}

export class Cafe {
  constructor() {
    this.players = new Map(); // id -> {id,name,color,x,z,ry,table,seat}
    this.tables = [];
    for (let i = 0; i < TABLE_COUNT; i++) this.tables.push(this.#newTable(i));
    this.nextId = 1;
  }

  #newTable(id) {
    return { id, seats: { w: null, b: null }, chess: new Chess(), status: 'waiting', result: null, lastMove: null };
  }

  addPlayer({ name, color }) {
    const id = String(this.nextId++);
    const p = { id, name: cleanName(name), color: cleanColor(color), x: (Math.random() - 0.5) * 2, z: 7, ry: Math.PI, table: null, seat: null };
    this.players.set(id, p);
    return p;
  }

  removePlayer(id) {
    const changed = this.stand(id);
    this.players.delete(id);
    return changed;
  }

  movePlayer(id, { x, z, ry }) {
    const p = this.players.get(id);
    if (!p || p.table !== null) return false;
    p.x = num(x, -12, 12);
    p.z = num(z, -12, 12);
    p.ry = num(ry, -10, 10);
    return true;
  }

  // Ngồi vào ghế. Trả về bàn đã thay đổi hoặc ném lỗi có thông điệp tiếng Việt.
  sit(id, tableId, seat) {
    const p = this.players.get(id);
    const t = this.tables[tableId];
    if (!p) throw new Error('Không tìm thấy người chơi');
    if (!t) throw new Error('Bàn không tồn tại');
    if (seat !== 'w' && seat !== 'b') throw new Error('Ghế không hợp lệ');
    if (t.seats[seat] && t.seats[seat] !== id) throw new Error('Ghế này đã có người ngồi');
    if (p.table !== null) this.stand(id);
    t.seats[seat] = id;
    p.table = tableId;
    p.seat = seat;
    if (t.seats.w && t.seats.b && t.status !== 'playing') this.#start(t);
    return t;
  }

  // Đứng dậy. Nếu đang đánh thì người còn lại thắng.
  stand(id) {
    const p = this.players.get(id);
    if (!p || p.table === null) return null;
    const t = this.tables[p.table];
    if (t.status === 'playing') {
      t.status = 'ended';
      t.result = { winner: p.seat === 'w' ? 'b' : 'w', reason: 'Đối thủ rời bàn' };
    }
    t.seats[p.seat] = null;
    p.table = null;
    p.seat = null;
    if (!t.seats.w && !t.seats.b) Object.assign(t, this.#newTable(t.id));
    return t;
  }

  #start(t) {
    t.chess = new Chess();
    t.status = 'playing';
    t.result = null;
    t.lastMove = null;
  }

  playMove(id, { from, to, promotion }) {
    const p = this.players.get(id);
    if (!p || p.table === null) throw new Error('Bạn chưa ngồi vào bàn');
    const t = this.tables[p.table];
    if (t.status !== 'playing') throw new Error('Ván cờ chưa bắt đầu');
    if (t.chess.turn() !== p.seat) throw new Error('Chưa tới lượt bạn');
    let mv;
    try {
      mv = t.chess.move({ from: String(from), to: String(to), promotion: promotion ? String(promotion) : 'q' });
    } catch {
      throw new Error('Nước đi không hợp lệ');
    }
    t.lastMove = { from: mv.from, to: mv.to, san: mv.san };
    const c = t.chess;
    if (c.isCheckmate()) t.result = { winner: p.seat, reason: 'Chiếu hết' };
    else if (c.isStalemate()) t.result = { winner: null, reason: 'Hết nước đi (hòa)' };
    else if (c.isThreefoldRepetition()) t.result = { winner: null, reason: 'Lặp lại 3 lần (hòa)' };
    else if (c.isInsufficientMaterial()) t.result = { winner: null, reason: 'Không đủ quân chiếu hết (hòa)' };
    else if (c.isDraw()) t.result = { winner: null, reason: 'Hòa theo luật 50 nước' };
    if (t.result) t.status = 'ended';
    return t;
  }

  resign(id) {
    const p = this.players.get(id);
    if (!p || p.table === null) throw new Error('Bạn chưa ngồi vào bàn');
    const t = this.tables[p.table];
    if (t.status !== 'playing') throw new Error('Không có ván đang đánh');
    t.status = 'ended';
    t.result = { winner: p.seat === 'w' ? 'b' : 'w', reason: 'Xin thua' };
    return t;
  }

  // Ván mới: cần đủ 2 người. Hai bên đổi màu quân cho công bằng.
  rematch(id) {
    const p = this.players.get(id);
    if (!p || p.table === null) throw new Error('Bạn chưa ngồi vào bàn');
    const t = this.tables[p.table];
    if (t.status === 'playing') throw new Error('Ván đang diễn ra');
    if (!t.seats.w || !t.seats.b) throw new Error('Cần đủ 2 người để chơi');
    const { w, b } = t.seats;
    t.seats = { w: b, b: w };
    this.players.get(b).seat = 'w';
    this.players.get(w).seat = 'b';
    this.#start(t);
    return t;
  }

  tableView(t) {
    return {
      id: t.id,
      seats: { ...t.seats },
      fen: t.chess.fen(),
      turn: t.chess.turn(),
      inCheck: t.chess.inCheck(),
      status: t.status,
      result: t.result,
      lastMove: t.lastMove,
    };
  }

  playerView(p) {
    return { id: p.id, name: p.name, color: p.color, x: p.x, z: p.z, ry: p.ry, table: p.table, seat: p.seat };
  }

  snapshot() {
    return {
      players: [...this.players.values()].map((p) => this.playerView(p)),
      tables: this.tables.map((t) => this.tableView(t)),
    };
  }
}

export { COLORS };
