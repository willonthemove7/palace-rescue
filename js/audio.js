/* All sound. Music and effects are synthesised here; voices come from voices.js.
   Three buses (voice, effects, music) feed a master bus and a soft limiter. */
(function () {
  const vol = { voice: 0.9, sfx: 0.6, music: 0.4 };
  let ctx, master, bus = {}, duck, muted = false;
  const buffers = {};
  let queue = [], current = null, caption = null, captionUntil = 0, clock = 0;
  let musicTimer = null, nextNote = 0, step = 0;
  let sfxOut = null;                       // where the next effect is sent (left/right)

  function panned(pan, dest) {
    if (!ctx.createStereoPanner || !pan) return dest;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(dest);
    return p;
  }

  function init() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(limiter);
    duck = ctx.createGain();
    duck.connect(master);
    for (const name of ['voice', 'sfx', 'music']) {
      bus[name] = ctx.createGain();
      bus[name].gain.value = vol[name];
      bus[name].connect(name === 'music' ? duck : master);
    }
    for (const [id, b64] of Object.entries(window.VOICES || {})) {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      ctx.decodeAudioData(bytes.buffer, buf => { buffers[id] = buf; }, () => {});
    }
    ambience();
    nextNote = ctx.currentTime + 0.1;
    musicTimer = setInterval(scheduleMusic, 100);
  }

  function tone(freq, dur, { type = 'sine', gain = 0.2, to, at = 0, dest = 'sfx' } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest === 'sfx' && sfxOut ? sfxOut : bus[dest]);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  let noiseBuffer;
  function noiseSource() {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer;
    s.loop = true;
    return s;
  }

  function noise(dur, { freq = 800, to, gain = 0.2, at = 0, type = 'lowpass' } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + at;
    const s = noiseSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.08, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfxOut || bus.sfx);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  function ambience() {
    const s = noiseSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass';
    f.frequency.value = 260;
    g.gain.value = 0.05;
    s.connect(f).connect(g).connect(bus.music);
    s.start();
  }

  // A short original loop in C pentatonic.
  const MELODY = [523, 0, 659, 587, 784, 0, 659, 0, 587, 659, 523, 0, 440, 523, 587, 0,
                  659, 0, 784, 880, 784, 0, 659, 0, 587, 523, 440, 587, 523, 0, 0, 0];
  const BASS = [131, 165, 147, 196, 131, 220, 147, 131];
  function scheduleMusic() {
    if (!ctx || ctx.state !== 'running') return;
    if (nextNote < ctx.currentTime) nextNote = ctx.currentTime;
    while (nextNote < ctx.currentTime + 0.3) {
      const at = nextNote - ctx.currentTime;
      const m = MELODY[step % MELODY.length];
      if (m) tone(m, 0.3, { type: 'triangle', gain: 0.12, at, dest: 'music' });
      if (step % 4 === 0) tone(BASS[(step / 4) % BASS.length], 0.8, { gain: 0.18, at, dest: 'music' });
      step++;
      nextNote += 0.27;
    }
  }

  const SFX = {
    step:    () => noise(0.09, { freq: 500, gain: 0.07 }),
    stone:   () => { noise(0.08, { freq: 1300, gain: 0.07 }); noise(0.07, { freq: 900, gain: 0.025, at: 0.13 }); },
    jump:    () => tone(280, 0.22, { to: 620, gain: 0.14 }),
    star:    () => { tone(880, 0.16, { gain: 0.16 }); tone(1320, 0.28, { gain: 0.14, at: 0.09 }); },
    door:    () => { noise(1.6, { freq: 90, to: 260, gain: 0.3 }); tone(55, 1.4, { type: 'triangle', gain: 0.12 }); },
    fall:    () => tone(520, 0.5, { to: 160, gain: 0.14 }),
    boing:   () => { tone(180, 0.15, { to: 420, gain: 0.18 }); tone(420, 0.25, { to: 200, gain: 0.12, at: 0.14 }); },
    clank:   () => { tone(640, 0.14, { type: 'square', gain: 0.05 }); tone(910, 0.2, { type: 'triangle', gain: 0.08, at: 0.02 }); },
    alert:   () => { tone(494, 0.18, { type: 'triangle', gain: 0.14 }); tone(659, 0.22, { type: 'triangle', gain: 0.14, at: 0.2 }); },
    bells:   () => [0, 0.28, 0.56, 0.84].forEach((at, i) => tone(i % 2 ? 784 : 988, 0.35, { gain: 0.1, at })),
    whoosh:  () => { noise(0.7, { freq: 300, to: 4000, gain: 0.22, type: 'bandpass' });
                     [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.12, at: 0.45 + i * 0.05 })); },
    keys:    () => [0, 0.09, 0.17, 0.31, 0.38].forEach((at, i) => tone(1500 + i * 170, 0.09, { type: 'triangle', gain: 0.07, at })),
    cell:    () => { noise(0.9, { freq: 1800, to: 300, gain: 0.14, at: 0.5 }); [0.5, 0.65, 0.8].forEach(at => tone(260, 0.12, { type: 'square', gain: 0.04, at })); },
    victory: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i === 6 ? 1.2 : 0.3, { type: 'triangle', gain: 0.18, at: i * 0.18 })),
    zap:     () => { tone(500, 0.3, { type: 'triangle', to: 1500, gain: 0.14 }); noise(0.25, { freq: 2500, gain: 0.06, type: 'bandpass' }); },
    bubble:  () => tone(220, 0.25, { to: 520, gain: 0.09 }),
    nope:    () => tone(330, 0.2, { to: 262, gain: 0.1 })
  };

  // Dialogue: one line at a time. `now` drops anything waiting.
  function say(id, { now = false } = {}) {
    if (!window.DATA.LINES[id]) return;
    if (now) stopVoice();
    if (queue.length > 3) queue.shift();
    queue.push(id);
  }

  function stopVoice() {
    queue = [];
    if (current) { try { current.stop(); } catch (e) { /* already stopped */ } current = null; }
    caption = null;
    captionUntil = 0;
  }

  // Called from the game loop, so captions pause when the game pauses.
  function update(dt) {
    clock += dt;
    if (caption && clock >= captionUntil) { caption = null; current = null; }
    if (!caption && queue.length) {
      const id = queue.shift();
      const speaker = window.DATA.LINES[id][0];
      const text = window.DATA.text(id);
      let dur = 1 + text.length * 0.065;
      if (ctx && buffers[id]) {
        current = ctx.createBufferSource();
        current.buffer = buffers[id];
        current.connect(panned(window.AUDIO.locate(speaker), bus.voice));
        current.start();
        dur = buffers[id].duration + 0.35;
      }
      caption = { id, speaker, text };
      captionUntil = clock + dur;
    }
    if (ctx) duck.gain.setTargetAtTime(caption ? 0.35 : 1, ctx.currentTime, 0.15);
  }

  window.AUDIO = {
    init, say, stopVoice, update,
    play(name, pan) {
      if (!ctx || !SFX[name]) return;
      sfxOut = panned(pan, bus.sfx);
      SFX[name]();
      sfxOut = null;
    },
    locate: () => 0,
    get caption() { return caption; },
    get busy() { return !!caption || queue.length > 0; },
    volume(name, v) {
      if (v === undefined) return vol[name];
      vol[name] = v;
      if (bus[name]) bus[name].gain.value = v;
    },
    mute(m) {
      if (m === undefined) return muted;
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.8;
    },
    suspend: () => ctx && ctx.suspend(),
    resume: () => ctx && ctx.resume()
  };
})();
