// Luật của vũ trường, không dính tới mạng để kiểm thử được:
// người trong phòng, chat, hàng chờ bài hát, vote bỏ bài, lượt lên sân khấu.

import { skillOf } from '../public/js/skills.js';

export const DANCES = ['lac-lu', 'nhun-nhay', 'tinh-cam', 'sanh-dieu', 'chat-choi', 'boc-lua', 'quay', 'tinh-nghich', 'tau-hai', 'quyen-ru'];
export const FLOOR = { x: 5, zMin: -3.6, zMax: 4 };
export const LIMITS = {
  people: 60, name: 20, chat: 200, history: 50,
  queue: 50, queuePerPerson: 3,
  turnMs: 60_000,          // một lượt trên sân khấu
  graceMs: 15_000,         // rớt mạng trong khoảng này vẫn giữ chỗ
  startWaitMs: 45_000,     // chờ người đầu tiên phát được bài (có thể đang xem quảng cáo)
  errorWaitMs: 5_000,      // có người báo lỗi mà không ai phát được thì bỏ bài
  unknownMs: 600_000,      // bài không rõ độ dài
  skillSlackMs: 400,       // mạng lúc nhanh lúc chậm: cho tung sớm hơn giờ hồi chiêu một chút
  comboMs: 4_000,          // nhiều người tung kỹ năng trong khoảng này thì thành combo
  emptyMs: 120_000,        // phòng trống lâu thì dọn nhạc
};

const ID = /^[\w-]{11}$/;

/** Lấy mã video từ link YouTube (watch, youtu.be, shorts, live, embed) hoặc mã trần. */
export function parseVideoId(text) {
  const s = String(text ?? '').trim();
  if (ID.test(s)) return s;
  let url;
  try { url = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = url.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, kind, rest] = url.pathname.split('/');
    id = kind === 'watch' ? url.searchParams.get('v') : ['shorts', 'live', 'embed'].includes(kind) ? rest : null;
  }
  return id && ID.test(id) ? id : null;
}

/** Bỏ ký tự điều khiển và ký tự đảo chiều chữ, gộp khoảng trắng. */
export function cleanText(text, max) {
  const s = String(text ?? '').normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, ' ')
    .replace(/\s+/g, ' ').trim();
  return [...s].slice(0, max).join('').trim();
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (Number.isFinite(v) ? v : d);

export class Club {
  /**
   * @param lookup async (videoId) => ({ title }) hoặc ném lỗi có .userMessage
   * @param search async (tên bài) => videoId hoặc ném lỗi có .userMessage
   */
  constructor({ lookup, search, now = Date.now, random = Math.random }) {
    Object.assign(this, { lookup, search, now, random });
    this.users = new Map();   // id -> người (kể cả đang rớt mạng tạm thời)
    this.chat = [];
    this.queue = [];
    this.song = null;
    this.stage = { id: null, until: 0, line: [] };
    this.nextId = 1;
    this.moved = new Set();   // ai vừa đi lại hay đổi điệu, gửi gộp trong flush()
    this.need = 0;
    this.skills = new Map();  // ai vừa tung kỹ năng, lúc nào
    this.emptySince = null;
  }

  // ---- gửi tin ----
  online() { return [...this.users.values()].filter((u) => u.conn); }
  broadcast(msg, except) { for (const u of this.online()) if (u !== except) u.conn.send(msg); }
  publicUser(u) { return { id: u.id, name: u.name, look: u.look, dance: u.dance, x: u.x, z: u.z }; }
  musicState() {
    const s = this.song;
    return {
      type: 'music', t: this.now(),
      song: s && { id: s.id, videoId: s.videoId, title: s.title, by: s.by, byId: s.byId, startedAt: s.startedAt, votes: [...s.votes] },
      need: this.votesNeeded(),
      queue: this.queue.map(({ id, videoId, title, by, byId }) => ({ id, videoId, title, by, byId })),
    };
  }
  stageState() { return { type: 'stage', t: this.now(), ...this.stage, line: [...this.stage.line] }; }
  sendMusic() { const m = this.musicState(); this.need = m.need; this.broadcast(m); }
  /** Người ra vào chỉ làm đổi số phiếu cần có, không cần gửi lại cả hàng chờ. */
  sendNeed() { const need = this.votesNeeded(); if (need !== this.need) { this.need = need; this.broadcast({ type: 'need', need }); } }
  /** Gộp mọi thay đổi vị trí, điệu nhảy trong một nhịp vào một tin: phòng 60 người đỡ hẳn số tin. */
  flush() {
    const u = [...this.moved].filter((p) => this.users.has(p.id)).map((p) => [p.id, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100, p.dance]);
    this.moved.clear();
    if (u.length) this.broadcast({ type: 'moves', u });
  }
  sendStage() { this.broadcast(this.stageState()); }
  say(text) { this.pushChat({ system: true, text }); }
  pushChat(entry) {
    const m = { type: 'chat', t: this.now(), ...entry };
    this.chat.push(m);
    if (this.chat.length > LIMITS.history) this.chat.shift();
    this.broadcast(m);
  }

  // ---- vào, ra ----
  /** conn: { send(msg), close() }. Trả về người, hoặc null nếu không vào được. */
  join(conn, msg) {
    const name = cleanText(msg.name, LIMITS.name);
    if (!name) { conn.send({ type: 'refused', text: 'Bạn nhập tên trước nhé.' }); return null; }
    const token = typeof msg.token === 'string' && msg.token.length >= 16 && msg.token.length <= 64 ? msg.token : null;
    let user = token && [...this.users.values()].find((u) => u.token === token);
    const back = Boolean(user);
    if (user) {
      const old = user.conn;
      user.conn = null;
      if (old) { old.send({ type: 'replaced' }); old.close(); }
    } else {
      if (this.users.size >= LIMITS.people) { conn.send({ type: 'refused', text: 'Vũ trường đang kín chỗ, lát nữa bạn thử lại nhé.' }); return null; }
      user = {
        id: this.nextId++, token, dance: 'lac-lu', budget: { chat: 5, act: 20, at: this.now() }, adding: false,
        ...this.freeSpot(),
      };
      this.users.set(user.id, user);
    }
    user.conn = conn;
    user.goneAt = null;
    user.name = this.uniqueName(name, user);
    user.look = clamp(Math.trunc(num(msg.look, 0)), 0, 999_999);
    if (DANCES.includes(msg.dance)) user.dance = msg.dance;
    this.emptySince = null;
    conn.send({ type: 'welcome', t: this.now(), you: user.id, users: [...this.users.values()].map((u) => this.publicUser(u)), chat: this.chat });
    this.broadcast({ type: 'user', user: this.publicUser(user) }, user);
    if (!back) this.say(`${user.name} vừa vào vũ trường`);
    conn.send(this.musicState());
    this.sendNeed();        // số phiếu cần đổi theo số người
    conn.send(this.stageState());
    return user;
  }

  /** Chọn chỗ thoáng nhất trong vài chỗ ngẫu nhiên, để người mới không đứng chồng lên người khác. */
  freeSpot() {
    let best = null;
    for (let i = 0; i < 12; i++) {
      const x = (this.random() * 2 - 1) * 4.5, z = -2.8 + this.random() * 6.5;
      const room = Math.min(...[...this.users.values()].map((u) => Math.hypot(u.x - x, u.z - z)), 99);
      if (!best || room > best.room) best = { x, z, room };
    }
    return { x: best.x, z: best.z };
  }

  uniqueName(name, self) {
    const taken = new Set([...this.users.values()].filter((u) => u !== self).map((u) => u.name?.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) {
      const tail = ` ${i}`;
      const candidate = [...name].slice(0, LIMITS.name - tail.length).join('').trim() + tail;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  disconnect(user, conn) {
    if (!user || user.conn !== conn) return;   // đã có kết nối mới thay thế
    user.conn = null;
    user.goneAt = this.now();
    if (this.song) { this.song.votes.delete(user.id); this.song.playing.delete(user.id); this.song.errors.delete(user.id); }
    if (!this.online().length) this.emptySince = this.now();
    this.checkSkip();
    this.sendMusic();
  }

  remove(user) {
    this.users.delete(user.id); this.skills.delete(user.id);
    this.broadcast({ type: 'leave', id: user.id });
    this.say(`${user.name} đã về`);
    this.stage.line = this.stage.line.filter((id) => id !== user.id);
    if (this.stage.id === user.id) this.nextPerformer();
    else this.sendStage();
  }

  // ---- tin từ người chơi ----
  spend(user, kind) {
    const b = user.budget, sec = (this.now() - b.at) / 1000;
    b.at = this.now();
    b.chat = Math.min(5, b.chat + sec * 0.7);
    b.act = Math.min(20, b.act + sec * 5);
    if (b[kind] < 1) return false;
    b[kind]--;
    return true;
  }
  tell(user, text) { user.conn?.send({ type: 'notice', text }); }

  message(user, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (!this.spend(user, msg.type === 'chat' ? 'chat' : 'act')) {
      if (msg.type === 'chat') this.tell(user, 'Bạn nhắn nhanh quá, chờ vài giây nhé.');
      return;
    }
    switch (msg.type) {
      case 'ping': return user.conn.send({ type: 'pong', c: msg.c, t: this.now() });
      case 'chat': {
        const text = cleanText(msg.text, LIMITS.chat);
        if (text) this.pushChat({ id: user.id, name: user.name, text });
        return;
      }
      case 'dance':
        if (DANCES.includes(msg.dance) && msg.dance !== user.dance) {
          user.dance = msg.dance;
          this.moved.add(user);
        }
        return;
      case 'move':
        if (this.stage.id === user.id || !Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
        user.x = clamp(msg.x, -FLOOR.x, FLOOR.x);
        user.z = clamp(msg.z, FLOOR.zMin, FLOOR.zMax);
        this.moved.add(user);
        return;
      case 'skill': {
        // Mỗi kỹ năng hồi riêng; đang diễn dở thì chưa tung chiêu khác được
        const now = this.now() + LIMITS.skillSlackMs, S = skillOf(msg.skill), rest = user.rest ??= {};
        if (!S || now < (rest[S[0]] ?? 0) || now < (rest.any ?? 0)) return;
        rest[S[0]] = this.now() + S[3] * 1000; rest.any = this.now() + S[2] * 1000;
        for (const [id, at] of this.skills) if (this.now() - at > LIMITS.comboMs) this.skills.delete(id);
        this.skills.set(user.id, this.now());
        return this.broadcast({ type: 'skill', id: user.id, skill: msg.skill, combo: this.skills.size });
      }
      case 'song-add': return this.addSong(user, msg.link);
      case 'song-remove': return this.removeSong(user, msg.id);
      case 'song-skip': return this.voteSkip(user, msg.id);
      case 'song-playing': return this.reportPlaying(user, msg);
      case 'song-error': return this.reportError(user, msg.id);
      case 'stage-join': return this.joinStage(user);
      case 'stage-leave': return this.leaveStage(user);
    }
  }

  // ---- nhạc ----
  /** text là link YouTube, hoặc tên bài hát để tìm. */
  async addSong(user, text) {
    if (user.adding) return;
    let videoId = parseVideoId(text);
    const query = videoId ? null : cleanText(text, 100);
    if (!videoId && (!query || /^https?:|^www\.|youtu\.?be/i.test(query))) return this.tell(user, 'Link này không phải video YouTube. Bạn dán link khác hoặc nhập tên bài hát nhé.');
    const problem = () => {
      if (this.queue.filter((s) => s.byId === user.id).length >= LIMITS.queuePerPerson) return `Mỗi người chờ tối đa ${LIMITS.queuePerPerson} bài. Đợi một bài phát xong rồi thêm tiếp nhé.`;
      if (this.queue.length >= LIMITS.queue) return 'Hàng chờ đã đầy, lát nữa bạn thêm nhé.';
      if (videoId && (this.song?.videoId === videoId || this.queue.some((s) => s.videoId === videoId))) return 'Bài này đang phát hoặc đã có trong hàng chờ rồi.';
      return null;
    };
    let why = problem();
    if (why) return this.tell(user, why);
    user.adding = true;
    let info;
    try {
      videoId ??= await this.search(query);
      info = await this.lookup(videoId);
    } catch (e) {
      return this.tell(user, e.userMessage ?? 'Chưa kiểm tra được bài này, bạn thử lại nhé.');
    } finally { user.adding = false; }
    if (this.users.get(user.id) !== user) return;
    why = problem();        // hàng chờ có thể đã đổi trong lúc hỏi YouTube
    if (why) return this.tell(user, why);
    const title = cleanText(info.title, 120) || 'Video YouTube';
    this.queue.push({ id: this.nextId++, videoId, title, by: user.name, byId: user.id });
    user.conn?.send({ type: 'song-added' });
    this.say(`${user.name} đăng ký bài: ${title}`);
    if (!this.song) this.nextSong(); else this.sendMusic();
  }

  removeSong(user, id) {
    const i = this.queue.findIndex((s) => s.id === id && s.byId === user.id);
    if (i < 0) return;
    this.queue.splice(i, 1);
    this.sendMusic();
  }

  nextSong() {
    const s = this.queue.shift();
    this.song = s ? { ...s, loadedAt: this.now(), startedAt: null, durations: new Map(), votes: new Set(), playing: new Set(), errors: new Set(), errorAt: null } : null;
    this.sendMusic();
  }

  votesNeeded() { return Math.floor(this.online().length / 2) + 1; }
  voteSkip(user, id) {
    const s = this.song;
    if (!s || s.id !== id) return;
    if (s.byId === user.id) { this.say(`${user.name} đã rút bài của mình`); return this.nextSong(); }
    if (!s.votes.delete(user.id)) s.votes.add(user.id);
    if (!this.checkSkip()) this.sendMusic();
  }
  checkSkip() {
    if (!this.song || !this.song.votes.size || this.song.votes.size < this.votesNeeded()) return false;
    this.say(`Đủ phiếu, bỏ bài: ${this.song.title}`);
    this.nextSong();
    return true;
  }

  // Đồng hồ của bài bắt đầu khi người đầu tiên phát được nội dung chính, không tính lúc quảng cáo.
  reportPlaying(user, { id, at, duration }) {
    const s = this.song;
    if (!s || s.id !== id) return;
    s.playing.add(user.id);
    s.errors.delete(user.id);
    if (Number.isFinite(duration) && duration > 0) s.durations.set(user.id, clamp(duration, 1, 43_200));
    if (s.startedAt === null) {
      s.startedAt = this.now() - clamp(num(at, 0), 0, 5) * 1000;
      this.sendMusic();
    }
  }
  reportError(user, id) {
    const s = this.song;
    if (!s || s.id !== id) return;
    s.errors.add(user.id);
    s.playing.delete(user.id);
    s.errorAt ??= this.now();
  }
  songLengthMs() {
    const d = [...this.song.durations.values()].sort((a, b) => a - b);   // trung vị, một người báo sai không làm lệch
    return d.length ? d[(d.length - 1) >> 1] * 1000 : LIMITS.unknownMs;
  }

  // ---- sân khấu ----
  joinStage(user) {
    const st = this.stage;
    if (st.id === user.id || st.line.includes(user.id)) return;
    st.line.push(user.id);
    if (!st.id || this.now() >= st.until) this.nextPerformer(); else this.sendStage();
  }
  leaveStage(user) {
    const st = this.stage;
    if (st.id === user.id) return this.nextPerformer();
    if (!st.line.includes(user.id)) return;
    st.line = st.line.filter((id) => id !== user.id);
    this.sendStage();
  }
  nextPerformer() {
    const st = this.stage;
    st.id = st.line.shift() ?? null;
    st.until = st.id ? this.now() + LIMITS.turnMs : 0;
    this.sendStage();
    if (st.id) this.say(`${this.users.get(st.id).name} lên sân khấu!`);
  }

  // ---- đồng hồ, gọi đều mỗi nửa giây ----
  tick() {
    const now = this.now();
    for (const u of [...this.users.values()]) if (!u.conn && now - u.goneAt >= LIMITS.graceMs) this.remove(u);
    // Hết lượt mà không ai chờ thì cứ nhảy tiếp, người kế tiếp xin là lên ngay
    if (this.stage.id && now >= this.stage.until && this.stage.line.length) this.nextPerformer();
    if (this.emptySince !== null && now - this.emptySince >= LIMITS.emptyMs) {
      this.emptySince = null;
      this.song = null; this.queue = []; this.chat = [];
    }
    const s = this.song;
    if (!s) return;
    const everyoneFails = s.errors.size && !s.playing.size && now - s.errorAt >= LIMITS.errorWaitMs;
    if (everyoneFails || (s.errors.size >= 2 && s.errors.size > this.online().length / 2)) {
      this.say(`Không phát được, bỏ qua bài: ${s.title}`);
      return this.nextSong();
    }
    if (s.startedAt === null) {
      if (now - s.loadedAt >= LIMITS.startWaitMs) { s.startedAt = now; this.sendMusic(); }
    } else if (now - s.startedAt >= this.songLengthMs() + 1000) this.nextSong();
  }
}
