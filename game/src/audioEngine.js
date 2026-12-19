// Procedural Web Audio engine for SUNCREST (zero external audio files).
// Safely stays muted when autoplay is blocked or audio is toggled off.

export function createAudioEngine() {
  let ctx = null;
  let enabled = true;
  let started = false;
  let engOsc = null;
  let engSub = null;
  let engGain = null;
  let windGain = null;
  let stallCooldown = 0;

  function init() {
    if (started || !enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      engOsc = ctx.createOscillator();
      engOsc.type = 'sawtooth';
      engSub = ctx.createOscillator();
      engSub.type = 'triangle';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      engGain = ctx.createGain();
      engGain.gain.value = 0.0;

      engOsc.connect(filter);
      engSub.connect(filter);
      filter.connect(engGain);
      engGain.connect(ctx.destination);
      engOsc.start();
      engSub.start();

      // Filtered white noise for canopy airflow rush
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const wFilter = ctx.createBiquadFilter();
      wFilter.type = 'bandpass';
      wFilter.frequency.value = 620;
      wFilter.Q.value = 0.7;
      windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      src.connect(wFilter);
      wFilter.connect(windGain);
      windGain.connect(ctx.destination);
      src.start();
      started = true;
    } catch {
      enabled = false;
    }
  }

  function resume() {
    if (!started) init();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function playTone(freq, dur, vol = 0.14, type = 'sine', slideTo = null) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function update(state, playing, dt) {
    if (!enabled || !started || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (!playing || state.exploded) {
      engGain.gain.setTargetAtTime(0, t, 0.12);
      windGain.gain.setTargetAtTime(0, t, 0.12);
      return;
    }
    const baseFreq = 58 + state.throttle * 68 + state.speed * 0.42;
    engOsc.frequency.setTargetAtTime(baseFreq, t, 0.06);
    engSub.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.06);
    engGain.gain.setTargetAtTime(0.045 + state.throttle * 0.06, t, 0.08);
    windGain.gain.setTargetAtTime(Math.min(0.07, state.speed / 1500), t, 0.1);

    if (state.isStalling) {
      stallCooldown -= dt;
      if (stallCooldown <= 0) {
        playTone(940, 0.11, 0.09, 'square');
        stallCooldown = 0.28;
      }
    } else {
      stallCooldown = 0;
    }
  }

  function toggle() {
    enabled = !enabled;
    if (!enabled && engGain && ctx) {
      engGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return enabled;
  }

  return {
    resume,
    toggle,
    isEnabled: () => enabled,
    update,
    playRing: (combo) => playTone(520 + combo * 90, 0.24, 0.13, 'triangle', 780 + combo * 110),
    playGear: () => playTone(165, 0.16, 0.12, 'sawtooth', 95),
    playTouchdown: () => playTone(220, 0.28, 0.14, 'sawtooth', 75),
    playCrash: () => playTone(120, 0.65, 0.26, 'sawtooth', 36),
  };
}
