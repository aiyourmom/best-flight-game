// Kestrel Ridge — sound, synthesised, no audio files. A WebAudio engine hum
// that follows the throttle, wind noise that grows with speed, and small
// chimes for rings, landings and warnings. Nothing is loaded; it all starts
// on the first user gesture, as browsers require.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSrc = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
      return;
    }
    // Engine: two detuned sawtooths through a low-pass, quiet at idle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 52;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 54.5;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();
    // Wind: looped noise through a band-pass, louder and higher with speed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 600;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSrc.start();
  }

  function update(throttle, speed, airborne) {
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    engineGain.gain.setTargetAtTime(airborne || throttle > 0.05 ? 0.028 + throttle * 0.05 : 0, t, 0.15);
    engineOsc.frequency.setTargetAtTime(46 + throttle * 70, t, 0.2);
    const windLevel = Math.min(1, speed / 90) * 0.06;
    windGain.gain.setTargetAtTime(windLevel, t, 0.2);
    windFilter.frequency.setTargetAtTime(400 + speed * 9, t, 0.2);
  }

  function blip(freq, dur, type, vol) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    ensure,
    update,
    ring: () => { blip(880, 0.18, 'sine', 0.14); setTimeout(() => blip(1318, 0.22, 'sine', 0.12), 70); },
    landing: () => { blip(523, 0.2, 'triangle', 0.14); setTimeout(() => blip(784, 0.3, 'triangle', 0.12), 90); },
    warning: () => { blip(220, 0.16, 'square', 0.06); },
    crash: () => { blip(110, 0.5, 'sawtooth', 0.16); setTimeout(() => blip(55, 0.7, 'sawtooth', 0.14), 120); },
    toggleMute: () => {
      muted = !muted;
      if (ctx) {
        if (muted) { engineGain.gain.value = 0; windGain.gain.value = 0; }
      }
      return muted;
    },
  };
}
