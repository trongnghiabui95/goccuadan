// Âm thanh tự tạo bằng Web Audio, không dùng tệp ghi sẵn.
let ac, bus, noise;
export const tieng = {
  on: true,
  mo() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ac = new A(); bus = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .55; bus.connect(g).connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  },
  tone(f, f2, t, v, type = 'sine', at = 0) {
    if (!this.on || !ac || ac.state !== 'running') return;
    const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f2, n + t);
    g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0001, n + t);
    o.connect(g).connect(bus); o.start(n); o.stop(n + t + .02);
  },
  hiss(f, f2, t, v, at = 0, q = 1) {
    if (!this.on || !ac || ac.state !== 'running') return;
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + at;
    s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(f2, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t);
    s.connect(b).connect(g).connect(bus); s.start(n, Math.random() * .5); s.stop(n + t);
  },
  chon() { this.tone(620, 780, .09, .2, 'triangle'); },
  sai() { this.tone(200, 150, .14, .2, 'triangle'); },
  buoc(d) { for (let i = 0; i < Math.min(2 + d, 6); i++) this.hiss(500, 200, .07, .35, i * .13); },
  dap() { this.tone(130, 45, .25, .7); this.hiss(400, 120, .15, .5); },
  kiem() { for (const f of [1900, 2750, 4100]) this.tone(f, f * .97, .28, .12, 'triangle'); this.hiss(5000, 2500, .1, .3); },
  gio() { this.hiss(500, 2600, .3, .5, 0, 2); },
  no(v = 1) { this.tone(110, 30, .6, .9 * v); this.hiss(900, 80, .55, 1.1 * v, 0, .6); },
  hi() { this.tone(900, 500, .35, .14, 'sawtooth'); this.tone(1250, 700, .3, .07, 'sawtooth', .04); },
  voi() { this.tone(330, 560, .22, .16, 'sawtooth'); this.tone(560, 390, .3, .16, 'sawtooth', .2); },
  bay() { [784, 988, 1175].forEach((f, i) => this.tone(f, f, .3, .09, 'sine', i * .06)); },
  chieu() { this.tone(180, 90, .3, .8); this.tone(180, 90, .3, .8, 'sine', .2); this.tone(520, 510, 1.1, .22, 'triangle', .2); },
  thang() { [523, 587, 698, 784, 1047].forEach((f, i) => this.tone(f, f, .5, .2, 'triangle', i * .13)); },
  thua() { [523, 466, 392, 349].forEach((f, i) => this.tone(f, f, .5, .17, 'triangle', i * .17)); },
};
