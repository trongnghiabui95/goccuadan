// Âm thanh tự tổng hợp bằng Web Audio, không dùng file ngoài.
'use strict';
const Sound = (() => {
  let ac, master, music, on = true, beat = 0, next = 0, danger = false, noiseBuf;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.34; music.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + 0.1;
    setInterval(schedule, 120);
  }
  function tone(f0, f1, dur, vol, type = 'sine', at = 0, out = master) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, at = 0, out = master) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
  }
  const FX = {
    feed: () => tone(420, 760, 0.09, 0.18),
    eat: () => { tone(260, 520, 0.07, 0.28, 'triangle'); tone(340, 620, 0.07, 0.22, 'triangle', 0.08); },
    coin: () => { tone(1180, 1180, 0.09, 0.16, 'square'); tone(1570, 1570, 0.22, 0.16, 'square', 0.07); },
    gem: () => [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, f, 0.2, 0.18, 'triangle', i * 0.055)),
    grow: () => [523, 659, 784].forEach((f, i) => tone(f, f * 1.02, 0.16, 0.22, 'triangle', i * 0.07)),
    dragon: () => { noise(0.4, 0.2, 1800); [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.35, 0.2, 'triangle', i * 0.08)); },
    buy: () => { tone(300, 900, 0.16, 0.24); noise(0.18, 0.16, 900, 0.05); },
    no: () => { tone(200, 160, 0.13, 0.22, 'square'); tone(160, 120, 0.16, 0.2, 'square', 0.12); },
    shoot: () => { tone(900, 240, 0.1, 0.2, 'triangle'); noise(0.07, 0.24, 1500); },
    miss: () => tone(500, 260, 0.08, 0.1),
    warn: () => [0, 0.28, 0.56].forEach((a) => { tone(620, 460, 0.13, 0.2, 'sawtooth', a); tone(460, 620, 0.12, 0.16, 'sawtooth', a + 0.13); }),
    chomp: () => { noise(0.16, 0.5, 500); tone(200, 60, 0.22, 0.4, 'sawtooth'); },
    die: () => { tone(500, 140, 0.5, 0.2, 'triangle'); },
    boom: () => { noise(0.4, 0.6, 300); tone(300, 50, 0.45, 0.4, 'square'); [784, 988, 1175].forEach((f, i) => tone(f, f, 0.25, 0.16, 'triangle', 0.3 + i * 0.08)); },
    zap: () => { for (let i = 0; i < 4; i++) tone(1400 - i * 200, 300, 0.05, 0.14, 'sawtooth', i * 0.05); },
    rain: () => { for (let i = 0; i < 9; i++) tone(500 + (i * 137) % 500, 900, 0.08, 0.13, 'sine', i * 0.05); },
    ice: () => { [2093, 1760, 2637, 3136].forEach((f, i) => tone(f, f * 0.98, 0.3, 0.12, 'triangle', i * 0.05)); noise(0.4, 0.2, 5000); },
    fire: () => { noise(0.4, 0.5, 420); tone(180, 70, 0.4, 0.22, 'sawtooth'); },
    key: () => [659, 784, 988, 1318].forEach((f, i) => tone(f, f, 0.28, 0.22, 'triangle', i * 0.1)),
    win: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => { tone(f, f, 0.34, 0.24, 'triangle', i * 0.13); tone(f / 2, f / 2, 0.34, 0.14, 'square', i * 0.13); }),
    lose: () => [440, 392, 349, 262].forEach((f, i) => tone(f, f * 0.97, 0.4, 0.22, 'triangle', i * 0.22)),
    click: () => tone(640, 820, 0.05, 0.16),
  };
  // nhạc nền ngũ cung thong thả; có quái thì dồn dập hơn
  const MEL = [0, -1, 2, 4, -1, 3, 2, -1, 1, -1, 3, 5, -1, 4, 2, 1, 0, -1, 2, 4, 5, -1, 6, -1, 5, 4, -1, 2, 3, 1, -1, -1];
  const PENTA = [523, 587, 659, 784, 880, 1046, 1175], BASS = [131, 110, 147, 98];
  function schedule() {
    if (!on || ac.state !== 'running' || document.hidden) { next = Math.max(next, ac.currentTime + 0.1); return; }
    while (next < ac.currentTime + 0.35) {
      const at = Math.max(0, next - ac.currentTime), i = beat % 32, b = BASS[Math.floor(beat / 8) % 4];
      if (danger) {
        if (i % 2 === 0) tone(i % 8 < 4 ? 110 : 123, 100, 0.14, 0.5, 'sawtooth', at, music);
        if (i % 4 === 2) noise(0.06, 0.4, 3000, at, music);
        if (i % 8 === 0) tone(440, 466, 0.3, 0.2, 'square', at, music);
      } else {
        if (MEL[i] >= 0) tone(PENTA[MEL[i]], PENTA[MEL[i]], 0.42, 0.3, 'triangle', at, music);
        if (i % 4 === 0) tone(b, b, 0.55, 0.5, 'sine', at, music);
        if (i % 4 === 2) { tone(b * 2, b * 2, 0.2, 0.18, 'triangle', at, music); tone(b * 3, b * 3, 0.2, 0.14, 'triangle', at, music); }
      }
      next += danger ? 0.15 : 0.21; beat++;
    }
  }
  return {
    init,
    play(n) { if (ac && on && ac.state === 'running') FX[n](); },
    set danger(v) { danger = v; },
    get on() { return on; },
    set on(v) { on = v; if (master) master.gain.value = v ? 0.5 : 0; },
    suspend() { if (ac) ac.suspend(); },
    resume() { if (ac) ac.resume(); },
  };
})();
