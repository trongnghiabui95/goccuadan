// Trình phát YouTube chính thức. Mỗi người xem bằng tài khoản YouTube trên trình duyệt của mình;
// không can thiệp vào quảng cáo, chỉ tua cho khớp cả phòng khi video chính đã chạy lại.
let api;
function loadApi() {
  return api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { api = null; s.remove(); reject(new Error('Không tải được YouTube')); };
    document.head.append(s);
  });
}

const DRIFT = 2.5;       // lệch quá số giây này mới tua
const COOLDOWN = 8000;   // tránh tua liên tục khi mạng chậm

export class ScreenPlayer {
  /** on: { playing(id, at, duration), error(id), blocked(bool) } */
  constructor(box, on, serverNow) {
    Object.assign(this, { box, on, serverNow, song: null, player: null, lastAt: 0, seekAt: 0, reported: 0 });
    setInterval(() => this.sync(), 1000);
  }

  async show(song) {
    const changed = song?.id !== this.song?.id;
    this.song = song;
    if (!changed) return;
    this.box.hidden = !song;
    this.on.blocked(false);
    this.lastAt = 0; this.seekAt = 0; this.reported = 0;
    if (!song) { this.player?.stopVideo?.(); return; }
    try {
      const YT = await loadApi();
      this.ready ??= new Promise((resolve) => {
        this.player = new YT.Player('player', {
          width: '100%', height: '100%',
          playerVars: { playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: resolve,
            onError: () => this.song && this.on.error(this.song.id),
            onAutoplayBlocked: () => this.on.blocked(true),
            onStateChange: (e) => { if (e.data === 1) this.on.blocked(false); },
          },
        });
      });
      await this.ready;
    } catch { this.failed = true; if (this.song === song) this.on.error(song.id); return; }
    if (this.song?.id !== song.id) return;      // đã sang bài khác trong lúc tải
    this.player.loadVideoById(song.videoId, Math.max(0, Math.floor(this.target() ?? 0)));
  }

  target() { return this.song?.startedAt ? (this.serverNow() - this.song.startedAt) / 1000 : null; }
  play() { this.player?.playVideo?.(); }

  sync() {
    const p = this.player, s = this.song;
    if (!s || !p?.getPlayerState || p.getPlayerState() !== 1) { this.lastAt = 0; return; }
    if (p.getVideoData?.().video_id !== s.videoId) return;
    const at = p.getCurrentTime(), moved = this.lastAt > 0 && at > this.lastAt;   // chỉ tính khi video chính thật sự chạy
    this.lastAt = at;
    if (!moved) return;
    const now = Date.now();
    if (now - this.reported > 20_000) { this.reported = now; this.on.playing(s.id, at, p.getDuration()); }
    const want = this.target();
    if (want === null || now - this.seekAt < COOLDOWN) return;
    const end = p.getDuration();
    if (Math.abs(want - at) > DRIFT && (!end || want < end - 1)) { this.seekAt = now; this.lastAt = 0; p.seekTo(want, true); }
  }
}
