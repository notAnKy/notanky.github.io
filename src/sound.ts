/** Small sounds made on the spot, so there is nothing to download. Off until asked for. */
let ctx: AudioContext | null = null, out: GainNode, hum: OscillatorNode, humGain: GainNode, noise: AudioBuffer;

export function setSound(on: boolean) {
  if (on && !ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 50; humGain = ctx.createGain(); humGain.gain.value = 0;
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 320; hum.connect(soft).connect(humGain).connect(out); hum.start();
  }
  if (!ctx) return;
  void ctx.resume(); out.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.05);
}
export function engine(speed: number, air: boolean) {
  if (!ctx) return; const s = Math.min(1, Math.abs(speed) / 27);
  hum.frequency.setTargetAtTime(46 + s * 95 + (air ? 30 : 0), ctx.currentTime, 0.08); humGain.gain.setTargetAtTime(0.05 + s * 0.1, ctx.currentTime, 0.1);
}
function tone(f: number, to: number, time: number, vol: number, type: OscillatorType = 'sine', wait = 0) {
  if (!ctx) return; const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + time); o.connect(g).connect(out); o.start(t); o.stop(t + time);
}
let last = 0;
export function knock(power: number, what: 'hit' | 'land' | 'splash' | 'thing') {
  if (!ctx || ctx.currentTime - last < 0.035) return; last = ctx.currentTime;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), long = what === 'splash' ? 0.4 : 0.09; s.buffer = noise;
  f.type = 'bandpass'; f.frequency.value = what === 'splash' ? 900 : 420 + Math.random() * 400; g.gain.setValueAtTime(0.35 * Math.min(1, power + 0.2), last); g.gain.exponentialRampToValueAtTime(0.0001, last + long);
  s.connect(f).connect(g).connect(out); s.start(); s.stop(last + long);
  if (what !== 'splash') tone(what === 'thing' ? 260 + Math.random() * 220 : 120, 55, 0.14, 0.35 * power, 'triangle');
}
export function chime() { [523, 659, 784].forEach((f, i) => tone(f, f, 0.35, 0.16, 'triangle', i * 0.08)); }
export function horn() { for (const f of [392, 494]) tone(f, f * 0.995, 0.38, 0.14, 'square'); }
