/* Game rules, rendering and controls. */
(function () {
  const { LEVEL, SPEAKERS, NAMES } = window.DATA;
  const A = window.AUDIO, ART = window.ART;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ART.use(ctx);
  const W = 960, H = 540, FLOOR = LEVEL.floor;
  const SPEED = 230, GRAVITY = 1800, JUMP = 730;
  const $ = id => document.getElementById(id);

  const keys = { left: false, right: false };
  let jumpWanted = 0;
  let s;   // all state for one play-through

  function fresh() {
    return {
      mode: 'title', paused: false, t: 0, modeTime: 0, cam: 0,
      p: { x: 200, y: FLOOR, vy: 0, face: 1, step: 0, ground: true, coyote: 0, safe: 200, hurt: 0 },
      trail: [],
      stars: LEVEL.stars.map(([x, h]) => ({ x, y: FLOOR - h, got: false })),
      count: 0, door: 0, gate: 0, cellOpen: 0,
      clankers: LEVEL.clankers.map((k, i) => ({ ...k, x: k.max, dir: -1, kind: i })),
      striker: 'guard', cupboard: 0, usedCupboard: false, said: {}, confetti: []
    };
  }

  function once(key, fn) { if (!s.said[key]) { s.said[key] = true; fn(); } }
  const line = id => once(id, () => A.say(id));

  function setMode(mode) {
    s.mode = mode;
    s.modeTime = 0;
    document.body.dataset.mode = mode;
  }

  function start() {
    A.init();
    s = fresh();
    setPaused(false);
    A.stopVoice();
    setMode('intro');
    ['intro1', 'intro2', 'intro3', 'intro4', 'intro5'].forEach(id => A.say(id));
  }

  function beginPlay() {
    A.stopVoice();
    setMode('play');
    A.say('start');
  }

  // Restart goes straight back into play, so the goal is not lost.
  function restart() {
    A.init();
    s = fresh();
    setPaused(false);
    beginPlay();
  }

  function setPaused(p) {
    if (!s) return;
    s.paused = p;
    $('pause').hidden = !p;
    keys.left = keys.right = false;
    jumpWanted = 0;
    if (p) A.suspend(); else A.resume();
  }

  const teamReady = () => s.count >= LEVEL.starsNeeded;
  const atGate = () => s.striker === 'guard' && s.p.x > LEVEL.gate - 260;
  const atCell = () => s.mode === 'play' && Math.abs(s.p.x - (LEVEL.cell - 110)) < 120;
  const atCupboard = () => !s.usedCupboard && Math.abs(s.p.x - LEVEL.cupboard) < 70;

  function actionKind() {
    if (atCell()) return 'key';
    if (atGate()) return 'team';
    if (atCupboard()) return 'door';
    return 'team';
  }

  function action() {
    if (s.mode !== 'play' || s.paused || s.cupboard > 0) return;
    const kind = actionKind();
    if (kind === 'key') {
      A.play('keys'); A.play('cell');
      A.stopVoice();
      ['free', 'shimmerNo', 'cheer', 'proud'].forEach(id => A.say(id));
      setMode('rescue');
    } else if (kind === 'door') {
      s.usedCupboard = true;
      s.cupboard = 5;
      A.play('door');
      A.stopVoice();
      A.say('cupboard'); A.say('edwin3');
    } else if (!atGate()) {
      A.play('nope');
      if (!A.busy) A.say(teamReady() ? 'stay' : 'star1');
    } else if (!teamReady()) {
      A.play('nope');
      A.say('need', { now: true });
    } else {
      A.stopVoice();
      A.say('move1'); A.say('move2'); A.say('dizzy');
      A.play('whoosh');
      setMode('team');
    }
  }

  function moveActor(dt) {
    const p = s.p;
    let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) p.face = dir;
    const oldStep = p.step;
    p.x += dir * SPEED * dt;
    p.x = Math.max(40, Math.min(LEVEL.width - 120, p.x));
    if (s.striker === 'guard') p.x = Math.min(p.x, LEVEL.gate - 110);
    p.x = Math.min(p.x, LEVEL.cell - 80);
    if (dir && p.ground) {
      p.step += dt * 11;
      if (Math.floor(p.step / Math.PI) !== Math.floor(oldStep / Math.PI)) {
        A.play(p.x > LEVEL.door ? 'stone' : 'step');
      }
    }

    // A little extra floor at each edge makes gaps forgiving.
    const overGap = LEVEL.gaps.some(([a, b]) => p.x > a + 14 && p.x < b - 14);
    p.coyote = p.ground ? 0.14 : p.coyote - dt;
    jumpWanted -= dt;
    if (jumpWanted > 0 && p.coyote > 0) {
      p.vy = -JUMP; p.ground = false; p.coyote = 0; jumpWanted = 0;
      A.play('jump');
    }
    p.vy += GRAVITY * dt;
    const wasAbove = p.y <= FLOOR + 1;
    p.y += p.vy * dt;
    if (p.y >= FLOOR && wasAbove && !overGap) {
      p.y = FLOOR; p.vy = 0; p.ground = true;
    } else {
      p.ground = false;
    }
    if (p.ground) {
      const nearGap = LEVEL.gaps.find(([a, b]) => p.x > a - 90 && p.x < b + 90);
      if (!nearGap) p.safe = p.x;
      // which side of the hole we are on, even when standing right on its lip
      else p.safe = p.x < (nearGap[0] + nearGap[1]) / 2 ? nearGap[0] - 100 : nearGap[1] + 100;
    }
    if (p.y > H + 60) {
      p.x = p.safe; p.y = FLOOR; p.vy = 0; p.ground = true;
      s.trail = [];
      A.play('fall');
      A.say('fell', { now: true });
    }
  }

  function bump(fromX) {
    const p = s.p;
    p.hurt = 1.4;
    p.x += p.x < fromX ? -90 : 90;
    p.vy = -260; p.ground = false; p.coyote = 0;
  }

  function updatePlay(dt) {
    const p = s.p;
    if (s.cupboard > 0) { s.cupboard -= dt; return; }
    p.hurt -= dt;
    moveActor(dt);
    s.trail.push({ x: p.x, y: p.y, face: p.face, step: p.step });
    if (s.trail.length > 22) s.trail.shift();

    for (const st of s.stars) {
      if (st.got || Math.abs(st.x - p.x) > 34 || st.y < p.y - 105 || st.y > p.y + 10) continue;
      st.got = true;
      s.count++;
      A.play('star');
      if (s.count === 1) line('star1');
      else if (s.count === LEVEL.starsNeeded) line('ready');
      else if (!A.busy) A.say('star');
    }

    if (p.x > LEVEL.door - 260) once('door', () => { s.opening = true; A.play('door'); A.say('door'); });
    if (p.x > LEVEL.gaps[0][0] - 220) line('gap');
    if (p.x > LEVEL.jellies[0] - 220) line('jelly');
    for (const j of LEVEL.jellies) {
      if (p.hurt <= 0 && Math.abs(p.x - j) < 40 && p.y > FLOOR - 40) {
        bump(j); A.play('boing'); A.say('boing', { now: true });
      }
    }
    if (p.x > LEVEL.edwin - 260) once('edwin', () => { A.say('edwin1'); A.say('edwin2'); });
    if (p.x > LEVEL.cupboard + 150 && !s.usedCupboard) line('right');
    if (p.x > LEVEL.clankers[0].min - 330) once('clank', () => { A.play('alert'); A.say('hear'); A.say('clank1'); A.say('clank2'); });
    if (p.x > LEVEL.clankers[1].min - 150) line('bonic1');
    if (p.x > LEVEL.gate - 420) once('striker', () => {
      A.play('alert'); A.say('striker1', { now: true }); A.say(teamReady() ? 'team' : 'need');
    });

    for (const k of s.clankers) {
      k.x += k.dir * k.speed * dt;
      if (k.x < k.min) { k.x = k.min; k.dir = 1; A.play('clank'); }
      if (k.x > k.max) { k.x = k.max; k.dir = -1; }
      if (p.hurt <= 0 && Math.abs(p.x - k.x) < 38 && p.y > FLOOR - 62) {
        bump(k.x); A.play('clank'); A.say('bump', { now: true });
      }
    }
    if (atCell()) line('near');
  }

  function update(dt) {
    if (!s || s.paused) return;
    s.t += dt;
    s.modeTime += dt;
    A.update(dt);
    if (s.mode === 'intro' && s.modeTime > 2 && !A.busy) beginPlay();
    if (s.mode === 'play') updatePlay(dt);
    if (s.mode === 'team') {
      if (s.modeTime > 1.2) s.striker = 'dizzy';
      if (s.modeTime > 2.4) once('bells', () => A.play('bells'));
      if (s.striker === 'dizzy') s.gate = Math.min(1, s.gate + dt * 0.6);
      if (s.modeTime > 4) setMode('play');
    }
    if (s.mode === 'rescue') {
      if (s.modeTime > 0.6) s.cellOpen = Math.min(1, s.cellOpen + dt);
      if (s.modeTime > 1.4) once('victory', () => {
        A.play('victory');
        for (let i = 0; i < 90; i++) {
          s.confetti.push({ x: Math.random() * W, y: -Math.random() * H, v: 70 + Math.random() * 90,
            col: ['#ff5d8f', '#ffd23f', '#2ee6d6', '#7c6bff', '#7be06a'][i % 5] });
        }
      });
      for (const f of s.confetti) { f.y += f.v * dt; if (f.y > H) f.y = -10; }
      if (s.modeTime > 5 && !A.busy) setMode('won');
    }
    if (s.mode === 'won') for (const f of s.confetti) { f.y += f.v * dt; if (f.y > H) f.y = -10; }
    if (s.opening) s.door = Math.min(1, s.door + dt * 0.8);
    const target = Math.max(0, Math.min(LEVEL.width - W, s.p.x - W * 0.38));
    s.cam = s.mode === 'intro' ? 0 : s.cam + (target - s.cam) * Math.min(1, dt * 6);
  }

  // ---------- drawing ----------

  function background(cam) {
    const inside = LEVEL.door - cam;   // screen x where the palace begins
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR);
    sky.addColorStop(0, '#7fd0ff'); sky.addColorStop(1, '#ffe9c4');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const x = i * 300 + 80 - cam * 0.2;
      ART.ell(x, 90 + (i % 2) * 40, 60, 22, '#fff'); ART.ell(x + 40, 80 + (i % 2) * 40, 40, 26, '#fff');
    }
    for (let i = 0; i < 3; i++) {
      const x = 430 + i * 190 - cam * 0.5;
      ART.box(x, 150, 90, 300, 6, '#f7b8d2');
      ART.poly([[x - 10, 150], [x + 45, 70], [x + 100, 150]], '#8f6fe0');
    }
    if (inside >= W) return;
    const left = Math.max(0, inside);
    ctx.fillStyle = s.p.x > LEVEL.gate + 200 || cam > LEVEL.gate - 300 ? '#6f7fb8' : '#f2c9a0';
    ctx.fillRect(left, 0, W - left, H);
    ctx.save();
    ctx.beginPath(); ctx.rect(left, 0, W - left, FLOOR); ctx.clip();
    for (let x = LEVEL.door + 150; x < LEVEL.width; x += 330) {
      const sx = x - cam;
      if (sx < -150 || sx > W + 150) continue;
      ART.box(sx - 55, 110, 110, 190, 55, 'rgba(255,255,255,.35)');
      ART.box(sx - 42, 124, 84, 164, 42, '#a8defa');
      ART.line([[sx, 124], [sx, 288]], '#fff', 5);
      ART.box(sx + 120, 40, 34, 400, 8, 'rgba(255,255,255,.45)');
      ART.poly([[sx + 80, 0], [sx + 120, 0], [sx + 100, 90]], '#e0566f');
      ART.star(sx + 100, 30, 10, '#ffd23f');
    }
    ctx.restore();
  }

  function floor(cam) {
    const solid = [];
    let from = 0;
    for (const [a, b] of LEVEL.gaps) { solid.push([from, a]); from = b; }
    solid.push([from, LEVEL.width]);
    // split at the palace door so the ground changes from grass to carpet there
    const [a0, b0] = solid.shift();
    solid.unshift([a0, LEVEL.door], [LEVEL.door, b0]);
    for (const [a, b] of LEVEL.gaps) ART.box(a - cam, FLOOR + 30, b - a, H, 0, '#3b2a52');
    for (const [a, b] of solid) {
      const x = a - cam, w = b - a;
      if (x > W || x + w < 0) continue;
      const outside = a < LEVEL.door;
      ART.box(x, FLOOR, w, H - FLOOR, 0, outside ? '#b9804f' : '#8d5aa8');
      ART.box(x, FLOOR, w, 16, 6, outside ? '#6fcf5a' : '#f0d36a');
      for (let t = Math.ceil(a / 80) * 80; t < b; t += 80) {
        if (t - cam > -10 && t - cam < W) ART.line([[t - cam, FLOOR + 30], [t - cam, H]], 'rgba(0,0,0,.15)', 3);
      }
    }
    // stripes so a hole is easy to spot
    for (const [a, b] of LEVEL.gaps) {
      for (const x of [a - 14, b + 2]) ART.box(x - cam, FLOOR, 12, 16, 3, '#ff5d5d');
    }
  }

  function palaceDoor(cam) {
    const x = LEVEL.door - cam;
    if (x < -200 || x > W + 200) return;
    ART.box(x - 60, 150, 36, 290, 8, '#f7b8d2');
    const w = 60 * (1 - s.door);
    if (w > 1) {
      ART.box(x - 24, 180, w, 260, 4, '#b5673a');
      ART.box(x + 96 - w, 180, w, 260, 4, '#b5673a');
    }
    ART.box(x - 60, 140, 192, 44, 20, '#f7b8d2');
    ART.box(x + 96, 150, 36, 290, 8, '#f7b8d2');
    ART.star(x + 36, 162, 16, '#ffd23f');
  }

  function label(text, x, y, size = 26, fill = '#3b2a52') {
    ctx.font = `bold ${size}px "Comic Sans MS", "Chalkboard SE", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = fill; ctx.fillText(text, x, y);
  }

  function scenery(cam) {
    const t = s.t;
    // Edwin and the misleading door
    const cx = LEVEL.cupboard - cam;
    ART.box(cx - 45, 300, 90, 140, 40, '#b5673a');
    ART.ell(cx + 25, 375, 6, 6, '#ffd23f');
    ART.box(cx - 55, 255, 110, 36, 8, '#fff8e0');
    label('PRISON?', cx, 274, 20);
    ART.draw('edwin', LEVEL.edwin - cam, FLOOR, { t, face: 1 });

    for (const j of LEVEL.jellies) {
      const w = Math.sin(t * 5) * 4;
      ART.box(j - cam - 30 - w / 2, FLOOR - 40 + w, 60 + w, 40 - w, 18, '#ff7ac4');
      ART.ell(j - cam - 10, FLOOR - 24, 5, 6, '#3b2a52'); ART.ell(j - cam + 12, FLOOR - 24, 5, 6, '#3b2a52');
    }
    for (const st of s.stars) {
      if (st.got) continue;
      const y = st.y - 22 + Math.sin(t * 3 + st.x) * 4;
      ART.ell(st.x - cam, y, 24, 24, 'rgba(255,240,150,.45)');
      ART.star(st.x - cam, y, 18, '#ffb800', t);
    }
    for (const k of s.clankers) {
      ART.draw('clanker', k.x - cam, FLOOR, { t, step: t * k.speed / 9, face: k.dir, kind: k.kind });
    }

    // Striker and the gate
    const gx = LEVEL.gate - cam;
    const lift = s.gate * 250;
    for (let i = 0; i < 5; i++) ART.box(gx - 10 + i * 18, 170 - lift, 10, 270, 4, '#5a4a66');
    ART.box(gx - 20, 200 - lift, 100, 14, 6, '#5a4a66');
    ART.box(gx - 30, 130, 120, 44, 10, '#e0a95e');
    if (s.striker === 'guard') {
      ART.draw('striker', gx - 55, FLOOR, { t, face: -1 });
    } else {
      const sx = gx - 60;
      ART.draw('striker', sx, FLOOR + 22, { t, face: -1, scale: 0.85, tilt: 0.12 });
      for (let i = 0; i < 3; i++) {
        const a = t * 3 + i * 2.1;
        ART.star(sx + Math.cos(a) * 40, FLOOR - 140 + Math.sin(a) * 10, 9, '#ffd23f');
      }
    }

    // Prison cell
    const px = LEVEL.cell - cam;
    if (px < W + 250) {
      ART.box(px - 70, 240, 170, 200, 14, '#3f3a66');
      const happy = s.cellOpen > 0.9;
      const hop = happy ? Math.abs(Math.sin(t * 7)) * 30 : 0;
      ART.draw('bonic', px + 15 - (happy ? 70 : 0), FLOOR - hop, { t, face: -1 });
      const open = s.cellOpen * 80;
      for (let i = 0; i < 7; i++) {
        const bx = px - 62 + i * 25;
        const moved = i < 4 ? bx - open : bx + open;
        if (s.cellOpen < 0.95) ART.box(moved, 250, 8, 190, 4, '#c9ced8');
      }
      ART.box(px - 80, 222, 190, 30, 8, '#8c86c0');
      label('PRISON', px + 15, 238, 20, '#fff');
      if (s.cellOpen === 0) ART.ell(px - 55, 350, 13, 13, '#ffd23f');
      if (s.mode === 'rescue' || s.mode === 'won') {
        ART.draw('shimmer', px + 190, FLOOR + 14, { t, face: -1, scale: 0.85, tilt: -0.15 });
      }
    }
  }

  function heroes(cam) {
    const p = s.p;
    if (s.mode === 'team') {
      const k = Math.min(1, s.modeTime / 1.2), back = Math.max(0, Math.min(1, (s.modeTime - 1.5) / 1));
      const x = p.x - cam + (LEVEL.gate - 130 - p.x) * k * (1 - back);
      for (let i = 1; i < 6; i++) ART.ell(x - i * 22 * k * (1 - back), FLOOR - 50, 16, 30, `rgba(46,230,214,${0.35 / i})`);
      for (let i = 0; i < 26 && s.modeTime < 2.2; i++) {
        const a = i * 0.9, r = s.modeTime * 130;
        ART.star(LEVEL.gate - cam - 60 + Math.cos(a) * r, FLOOR - 100 + Math.sin(a) * r, 8,
          ['#ff5d8f', '#ffd23f', '#2ee6d6'][i % 3], s.t);
      }
      ART.draw('shado', x, FLOOR, { t: s.t, step: s.t * 14 });
      ART.draw('lulu', p.x - cam, FLOOR, { t: s.t });
      return;
    }
    const won = s.mode === 'rescue' || s.mode === 'won';
    const hop = won && s.modeTime > 1.4 ? Math.abs(Math.sin(s.t * 6)) * 26 : 0;
    const f = s.trail[0];
    const shadoX = f && Math.abs(f.x - p.x) > 45 ? f.x : p.x - p.face * 55;
    const inGap = LEVEL.gaps.some(([a, b]) => shadoX > a && shadoX < b);
    const shadoY = f && Math.abs(f.x - p.x) > 45 ? f.y : inGap ? p.y - 30 : p.y;
    ART.draw('shado', shadoX - cam, won ? FLOOR - hop * 0.7 : shadoY, { t: s.t, step: f ? f.step : 0, face: p.face });
    ctx.globalAlpha = p.hurt > 0 && Math.floor(s.t * 10) % 2 ? 0.6 : 1;
    ART.draw('lulu', p.x - cam, won ? FLOOR - hop : p.y, { t: s.t, step: p.ground ? p.step : 1.5, face: p.face });
    ctx.globalAlpha = 1;
  }

  function wrap(text, max) {
    const out = [''];
    for (const word of text.split(' ')) {
      const next = out[out.length - 1] ? out[out.length - 1] + ' ' + word : word;
      if (ctx.measureText(next).width > max && out[out.length - 1]) out.push(word);
      else out[out.length - 1] = next;
    }
    return out;
  }

  function captions() {
    const cap = A.caption;
    if (!cap) return;
    ctx.font = 'bold 24px "Comic Sans MS", "Chalkboard SE", sans-serif';
    const lines = wrap(cap.text, 520);
    const h = 30 + lines.length * 28;
    const y = 78;
    const colour = SPEAKERS[cap.speaker].colour;
    ART.box(170, y, 620, h + 8, 20, colour);
    ART.box(175, y + 5, 610, h - 2, 16, '#fffdf6');
    ART.ell(218, y + 40, 32, 32, colour);
    ctx.save();
    ctx.beginPath(); ctx.arc(218, y + 40, 29, 0, Math.PI * 2); ctx.clip();
    ART.ell(218, y + 40, 32, 32, '#e8f4ff');
    const head = { lulu: 70, shado: 82, bonic: 68, shimmer: 92, edwin: 94, striker: 135, clanker: 62 }[cap.speaker];
    const k = cap.speaker === 'striker' ? 0.7 : 0.85;
    ART.draw(cap.speaker, 215, y + 40 + head * k, { t: s.t, scale: k });
    ctx.restore();
    label(NAMES[cap.speaker], 500, y + 17, 17, colour);
    lines.forEach((l, i) => label(l, 500, y + 40 + i * 28, 24));
  }

  function hud() {
    if (s.mode !== 'play' && s.mode !== 'team') return;
    ART.box(14, 14, 232, 52, 26, 'rgba(255,255,255,.92)');
    for (let i = 0; i < LEVEL.starsNeeded; i++) {
      ART.star(46 + i * 42, 40, 18, i < s.count ? '#ffb800' : '#d9d4e4');
    }
    // progress map: the team on the left, Bonic at the end
    ART.box(300, 20, 360, 40, 20, 'rgba(255,255,255,.92)');
    ART.line([[320, 40], [610, 40]], '#d9d4e4', 8);
    const k = Math.min(1, s.p.x / (LEVEL.cell - 110));
    ART.line([[320, 40], [320 + 290 * k, 40]], '#7be06a', 8);
    ART.ell(320 + 290 * k, 40, 11, 11, '#e8734a');
    ctx.save(); ctx.beginPath(); ctx.arc(635, 40, 18, 0, Math.PI * 2); ctx.clip();
    ART.draw('bonic', 633, 83, { t: s.t, scale: 0.65 });
    ctx.restore();
    label('Find ' + NAMES.bonic + '!', 760, 40, 24, '#3b2a52');
  }

  function cupboardScene() {
    ctx.fillStyle = '#5a4030'; ctx.fillRect(0, 0, W, H);
    ART.box(120, 300, 720, 20, 6, '#8a6244');
    for (let i = 0; i < 6; i++) {
      const x = 180 + i * 120;
      ART.line([[x, 160], [x + 20, 400]], '#d9a566', 10);
      ART.poly([[x + 2, 395], [x + 40, 392], [x + 55, 450], [x - 5, 452]], '#f0d36a');
    }
    ART.draw('lulu', 420, 470, { t: s.t, scale: 1.4 });
    ART.draw('shado', 540, 470, { t: s.t, scale: 1.4, face: -1 });
  }

  function intro() {
    background(0); floor(0); palaceDoor(0);
    const t = s.modeTime, id = A.caption && A.caption.id;
    if (id === 'intro2') s.caught = true;
    const bx = Math.min(420, -40 + t * 320);
    ART.draw('bonic', bx, FLOOR, { t: s.t, step: bx < 420 ? s.t * 22 : 0 });
    if (s.caught) {
      ART.draw('shimmer', 620, FLOOR, { t: s.t, face: -1 });
      ART.ell(420, FLOOR - 52, 62, 66, 'rgba(190,140,255,.45)');
    }
    if (id === 'intro4' || id === 'intro5') {
      ART.draw('lulu', 150, FLOOR, { t: s.t });
      ART.draw('shado', 80, FLOOR, { t: s.t });
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    if (!s || s.mode === 'title') {
      const t = s ? s.t : 0;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#7fd0ff'); g.addColorStop(1, '#ffd9ec');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ART.box(0, 460, W, 80, 0, '#6fcf5a');
      label('The Great Palace Rescue', W / 2, 80, 58);
      label('Help ' + NAMES.lulu + ' and ' + NAMES.shado + ' rescue ' + NAMES.bonic + '!', W / 2, 140, 28);
      ART.draw('lulu', 160, 460, { t, scale: 1.7 });
      ART.draw('shado', 290, 460, { t, scale: 1.7 });
      ART.draw('bonic', 770, 460, { t, scale: 1.7, face: -1 });
      return;
    }
    if (s.mode === 'intro') intro();
    else if (s.cupboard > 0) cupboardScene();
    else {
      const cam = Math.round(s.cam);
      background(cam); floor(cam); palaceDoor(cam); scenery(cam); heroes(cam);
      for (const f of s.confetti) ART.box(f.x, f.y, 9, 14, 3, f.col);
      if (s.mode === 'won') label('You rescued ' + NAMES.bonic + '!', W / 2, 190, 52);
    }
    hud();
    captions();
    syncButtons();
  }

  // ---------- controls ----------

  const actBtn = $('act');
  let shown = '';
  function syncButtons() {
    const kind = actionKind();
    const glow = kind === 'key' || (kind === 'door') || (atGate() && teamReady());
    const key = kind + glow + teamReady();
    if (key === shown) return;
    shown = key;
    actBtn.querySelector('.icon').textContent = { key: '🔑', door: '🚪', team: '★' }[kind];
    actBtn.querySelector('.word').textContent = { key: 'OPEN', door: 'PEEK', team: 'TEAM' }[kind];
    actBtn.classList.toggle('glow', glow);
    actBtn.classList.toggle('dim', kind === 'team' && !teamReady());
  }

  function pressJump() { if (s && s.mode === 'play') jumpWanted = 0.18; }

  function hold(id, down, up) {
    const el = $(id);
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('down');
      down();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, () => { el.classList.remove('down'); if (up) up(); });
    }
  }
  hold('left', () => { keys.left = true; }, () => { keys.left = false; });
  hold('right', () => { keys.right = true; }, () => { keys.right = false; });
  hold('jump', pressJump);
  hold('act', action);

  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', e => {
    if (!s || e.target.tagName === 'INPUT') return;
    if ((e.code === 'KeyP' || e.code === 'Escape') && s.mode !== 'title') return setPaused(!s.paused);
    if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); if (!e.repeat) pressJump(); }
    if ((e.code === 'Enter' || e.code === 'KeyE') && e.target.tagName !== 'BUTTON' && !e.repeat) action();
  });
  addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { keys.left = keys.right = false; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && s && s.mode !== 'title' && s.mode !== 'won') setPaused(true);
  });

  const click = (id, fn) => $(id).addEventListener('click', e => { e.currentTarget.blur(); fn(); });
  click('play', start);
  click('skip', beginPlay);
  click('again', restart);
  click('menu', () => setPaused(true));
  click('resume', () => setPaused(false));
  click('restart', restart);
  click('mute', () => {
    A.mute(!A.mute());
    $('mute').textContent = A.mute() ? '🔇 Sound is off' : '🔊 Sound is on';
  });
  for (const name of ['voice', 'sfx', 'music']) {
    const el = $('vol-' + name);
    el.value = A.volume(name) * 100;
    el.addEventListener('input', () => A.volume(name, el.value / 100));
  }

  s = fresh();
  setMode('title');
  let last = performance.now();
  function frame(now) {
    update(Math.min(0.033, (now - last) / 1000));
    last = now;
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // For testing: step the game without waiting for animation frames.
  window.__game = {
    get state() { return s; }, keys, action, jump: pressJump,
    advance(seconds) { for (let i = 0; i < seconds * 60; i++) update(1 / 60); render(); }
  };
})();
