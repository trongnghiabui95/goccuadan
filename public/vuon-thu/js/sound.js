// Tiếng tự tổng hợp: chim ban ngày, dế ban đêm, tiếng xu, tiếng đặt đồ.
let ac, out, on = localStorage.getItem('vuonthu-tieng') !== '0', next = 0;
export const soundOn = () => on;
export function wake() { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(ac.destination); }
export function toggle() { on = !on; localStorage.setItem('vuonthu-tieng', on ? '1' : '0'); wake(); out?.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.05); return on; }
function tone(f0, f1, dur, vol, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02); }
export function play(k) {
  if (!ac || !on) return;
  if (k === 'coin') { tone(1180, 1190, 0.09, 0.05); tone(1570, 1580, 0.16, 0.05, 'sine', 0.06); }
  if (k === 'put') { tone(210, 90, 0.12, 0.22, 'triangle'); tone(620, 420, 0.05, 0.05, 'square'); }
  if (k === 'no') tone(220, 150, 0.18, 0.14, 'triangle');
  if (k === 'tap') tone(700, 560, 0.05, 0.07, 'triangle');
  if (k === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.005, 0.34, 0.1, 'triangle', i * 0.1));
}
export function ambient(night) {
  if (!ac || !on || ac.currentTime < next) return;
  if (night) { for (let i = 0; i < 5; i++) tone(4300, 4350, 0.035, 0.012, 'sine', i * 0.055); next = ac.currentTime + 0.7 + Math.random() * 1.6; } else { const f = 2100 + Math.random() * 1700, n = 1 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(f, f * (Math.random() < 0.5 ? 1.35 : 0.74), 0.09, 0.02, 'sine', i * 0.13); next = ac.currentTime + 1 + Math.random() * 3.500; }
}
