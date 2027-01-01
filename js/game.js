/* Game rules, rendering and controls. */
(function () {
  const { LEVEL, SPEAKERS, NAMES } = window.DATA;
  const A = window.AUDIO, ART = window.ART, SCENE = window.SCENE;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ART.use(ctx);
  SCENE.use(ctx);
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
      sparks: [], count: 0, door: 0, gate: 0, cellOpen: 0,
      clankers: LEVEL.clankers.map((k, i) => ({ ...k, x: k.max, dir: -1, kind: i })),
      boss: { state: 'wait', hits: 0, x: LEVEL.boss.x, timer: 0, reload: 0, flinch: 0, bubbles: [], shots: [] },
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

  const fighting = () => s.boss.state === 'fight';
  // Shimmer's shield drops for a while after each bubble he rolls.
  const shieldDown = () => fighting() && s.boss.timer > 0.7 && s.boss.timer < 3;

  function actionKind() {
    if (fighting()) return 'zap';
    if (atCell()) return 'key';
    if (atGate()) return 'team';
    if (atCupboard()) return 'door';
    return 'team';
  }

  function action() {
    if (s.mode !== 'play' || s.paused || s.cupboard > 0) return;
    const kind = actionKind();
    if (kind === 'zap') {
      const b = s.boss;
      if (b.reload > 0) return;
      b.reload = 0.8;
      A.play('zap');
      b.shots.push({ x: s.p.x + 30, y: s.p.y - 60, open: shieldDown() });
    } else if (kind === 'key') {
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
    if (s.boss.state !== 'beaten') p.x = Math.min(p.x, LEVEL.boss.x - 170);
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
      burst(p.x, FLOOR - 4, 'rgba(255,255,255,.8)', 6, 90);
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

  function updateBoss(dt) {
    const b = s.boss, p = s.p;
    b.flinch -= dt;
    b.reload -= dt;
    if (b.state === 'wait' && s.striker === 'dizzy' && p.x > LEVEL.boss.start) {
      b.state = 'fight';
      b.timer = -3;                 // time to hear what to do
      A.play('alert');
      A.say('boss1', { now: true }); A.say('boss2'); A.say('boss3');
    }
    if (b.state === 'beaten') {     // Shimmer shuffles out of the way
      b.x = Math.min(LEVEL.cell + 190, b.x + 260 * dt);
      return;
    }
    if (b.state !== 'fight') return;

    const before = b.timer;
    b.timer += dt;
    if (b.timer > 3.4) b.timer = 0;
    if ((before < 0 && b.timer >= 0) || b.timer < before) {
      b.bubbles.push({ x: b.x - 60 });
      A.play('bubble');
    }
    for (const q of b.bubbles) {
      q.x -= 170 * dt;
      if (p.hurt <= 0 && Math.abs(p.x - q.x) < 34 && p.y > FLOOR - 46) {
        q.popped = true;
        bump(q.x + 1);
        A.play('boing'); A.say('boop', { now: true });
      }
    }
    b.bubbles = b.bubbles.filter(q => !q.popped && q.x > p.x - 500);

    for (const shot of b.shots) {
      shot.x += 620 * dt;
      const reach = shot.open ? b.x - 15 : b.x - 70;
      if (shot.x < reach) continue;
      shot.done = true;
      if (!shot.open) {
        A.play('clank');
        burst(reach, shot.y, '#bfe8ff', 8, 130);
        if (!A.busy) A.say('shield');
        continue;
      }
      b.hits++;
      b.flinch = 0.8;
      b.timer = -1.2;               // a short breather after each hit
      b.bubbles = [];
      A.play('whoosh');
      burst(b.x, FLOOR - 100, '#fff27a', 22, 260);
      A.say('hit' + Math.min(3, b.hits), { now: true });
      if (b.hits >= LEVEL.boss.hits) {
        b.state = 'beaten';
        b.shots = [];
        A.play('victory');
        A.say('beaten');
        return;
      }
    }
    b.shots = b.shots.filter(shot => !shot.done);
  }

  function updatePlay(dt) {
    const p = s.p;
    if (s.cupboard > 0) { s.cupboard -= dt; return; }
    p.hurt -= dt;
    moveActor(dt);
    s.trail.push({ x: p.x, y: p.y, face: p.face, step: p.step });
    if (s.trail.length > 30) s.trail.shift();

    for (const st of s.stars) {
      if (st.got || Math.abs(st.x - p.x) > 34 || st.y < p.y - 105 || st.y > p.y + 10) continue;
      st.got = true;
      burst(st.x, st.y - 22, '#fff27a', 14, 190);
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
    updateBoss(dt);
    if (atCell()) line('near');
  }

  function burst(x, y, col, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      s.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.7, life: 0.5, col });
    }
  }

  function update(dt) {
    if (!s || s.paused) return;
    s.t += dt;
    s.modeTime += dt;
    A.update(dt);
    for (const k of s.sparks) { k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 240 * dt; k.life -= dt; }
    s.sparks = s.sparks.filter(k => k.life > 0);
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

  const wood = (x, y, w, h, r) => {
    ART.shape(ART.rect(x, y, w, h, r), '#a85a2e', { shade: [ART.rect(x + w * 0.6, y, w, h, 0), '#86421f'], w: 4 });
    for (let k = 1; k < 3; k++) ART.line([[x + (w * k) / 3, y + 8], [x + (w * k) / 3, y + h - 6]], 'rgba(60,25,10,.35)', 3);
    for (const dy of [h * 0.28, h * 0.72]) ART.shape(ART.rect(x + 2, y + dy, w - 4, 10, 3), '#ffcf3f', { w: 2 });
  };

  function palaceDoor(cam) {
    const x = LEVEL.door - cam;
    if (x < -200 || x > W + 200) return;
    ART.shape(ART.rect(x - 30, 170, 132, 270, [66, 66, 0, 0]), '#3a1838', { w: 4 });
    const w = 66 * (1 - s.door);
    if (w > 2) {
      wood(x - 30, 176, w, 264, [w, 0, 0, 0]);
      wood(x + 102 - w, 176, w, 264, [0, w, 0, 0]);
    }
    for (const px of [x - 66, x + 100]) {
      ART.shape(ART.rect(px, 150, 38, 290, 6), '#f7b8d2', { shade: [ART.rect(px + 24, 150, 20, 290, 0), '#d587b0'] });
      ART.shape(ART.rect(px - 6, 426, 50, 16, 4), '#ffd23f');
      ART.shape(ART.path([px - 8, 150], [px + 19, 92], [px + 46, 150]), '#8f6fe0', { shade: [ART.rect(px + 20, 80, 40, 80, 0), '#6a4cc0'] });
    }
    ART.shape(ART.rect(x - 46, 140, 164, 40, 18), '#ffd23f', { shade: [ART.rect(x - 46, 164, 164, 20, 0), '#e0a020'] });
    ART.star(x + 36, 160, 22, '#fff27a', s.t);
  }

  function label(text, x, y, size = 26, fill = '#3b2a52') {
    ctx.font = `bold ${size}px "Comic Sans MS", "Chalkboard SE", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = fill; ctx.fillText(text, x, y);
  }

  function title(text, x, y, size, fill) {
    label(text, x, y, size, fill);                    // sets the font
    ctx.lineJoin = 'round'; ctx.lineWidth = size / 5; ctx.strokeStyle = '#241536';
    ctx.strokeText(text, x, y); ctx.fillText(text, x, y);
  }

  function shimmer(cam) {
    const b = s.boss, t = s.t, x = b.x - cam;
    if (x < -100 || x > W + 100) return;
    const beaten = b.state === 'beaten';
    SCENE.shadow(x, 40);
    ART.draw('shimmer', x + (b.flinch > 0 ? Math.sin(t * 50) * 5 : 0), FLOOR + (beaten ? 12 : 0),
      { t, face: -1, scale: 1.1, damage: b.hits, tilt: beaten ? -0.15 : 0 });
    if (beaten) {
      for (let i = 0; i < 3; i++) ART.star(x + Math.cos(t * 3 + i * 2.1) * 36, FLOOR - 160 + Math.sin(t * 3 + i * 2.1) * 9, 8, '#ffd23f');
      return;
    }
    for (const q of b.bubbles) {
      SCENE.shadow(q.x - cam, 24);
      ART.shape(ART.oval(q.x - cam, FLOOR - 24, 24, 24), 'rgba(190,140,255,.75)', { light: [ART.oval(q.x - cam + 8, FLOOR - 34, 8, 6)], w: 3 });
    }
    for (const shot of b.shots) {
      SCENE.glow(shot.x - cam, shot.y, 34, 'rgba(255,240,130,.9)');
      ART.star(shot.x - cam, shot.y, 17, '#ffc61a', t * 8);
    }
    if (b.state !== 'fight') return;
    if (!shieldDown()) {
      ctx.beginPath(); ctx.ellipse(x, FLOOR - 78, 68, 92, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(140,220,255,.28)'; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(200,245,255,.9)'; ctx.stroke();
    }
    // how many more hits are needed
    ART.box(x - 58, FLOOR - 218, 116, 34, 17, 'rgba(255,255,255,.92)');
    for (let i = 0; i < LEVEL.boss.hits; i++) ART.star(x - 32 + i * 32, FLOOR - 201, 13, i < LEVEL.boss.hits - b.hits ? '#c77dff' : '#e4e0ee');
  }

  function scenery(cam) {
    const t = s.t;
    // Edwin and the misleading door
    const cx = LEVEL.cupboard - cam;
    ART.shape(ART.rect(cx - 56, 296, 112, 144, [56, 56, 0, 0]), '#ffd23f');
    wood(cx - 46, 306, 92, 134, [46, 46, 0, 0]);
    ART.shape(ART.oval(cx + 27, 378, 7, 7), '#ffe27a', { w: 2 });
    ART.shape(ART.rect(cx - 57, 250, 114, 40, 8), '#fff8e0', { ink: '#7a4a10', w: 4 });
    label('PRISON?', cx, 274, 20);
    SCENE.shadow(LEVEL.edwin - cam);
    ART.draw('edwin', LEVEL.edwin - cam, FLOOR, { t, face: 1 });

    for (const j of LEVEL.jellies) {
      const w = Math.sin(t * 5) * 4;
      const jx = j - cam;
      SCENE.shadow(jx, 38);
      ART.shape(ART.path([jx - 34 - w, FLOOR], [jx - 34 - w, FLOOR - 56 + w * 2, jx + 34 + w, FLOOR - 56 + w * 2, jx + 34 + w, FLOOR]),
        '#ff6cbd', { shade: [ART.oval(jx - 24, FLOOR - 4, 30, 22), '#d93a95'], light: [ART.oval(jx + 13, FLOOR - 31, 11, 6)] });
      for (const dx of [-10, 12]) { ART.ell(jx + dx, FLOOR - 20, 5, 7, '#241536'); ART.ell(jx + dx + 1, FLOOR - 23, 2, 2, '#fff'); }
    }
    for (const st of s.stars) {
      if (st.got) continue;
      const y = st.y - 22 + Math.sin(t * 3 + st.x) * 4;
      SCENE.glow(st.x - cam, y, 40, 'rgba(255,240,130,.85)');
      ART.star(st.x - cam, y, 20, '#ffc61a', t);
    }
    for (const k of s.clankers) {
      SCENE.shadow(k.x - cam);
      ART.draw('clanker', k.x - cam, FLOOR, { t, step: t * k.speed / 9, face: k.dir, kind: k.kind });
    }

    // Striker and the gate
    const gx = LEVEL.gate - cam;
    const lift = s.gate * 250;
    for (let i = 0; i < 5; i++) {
      const bx = gx - 10 + i * 20;
      ART.shape(ART.rect(bx, 170 - lift, 11, 262, 4), '#8d86a8', { shade: [ART.rect(bx + 6, 170 - lift, 8, 262, 0), '#5d5678'], w: 2.5 });
      ART.shape(ART.path([bx - 2, 428 - lift], [bx + 13, 428 - lift], [bx + 5.5, 443 - lift]), '#c9c4dd', { w: 2 });
    }
    for (const y of [210, 340]) ART.shape(ART.rect(gx - 18, y - lift, 108, 15, 6), '#a39cc0', { w: 2.5 });
    ART.shape(ART.rect(gx - 38, 122, 148, 52, 12), '#e9b866', { shade: [ART.rect(gx - 38, 154, 148, 30, 0), '#c08838'], ink: '#6a4010', w: 4 });
    ART.star(gx + 36, 146, 17, '#ffd23f');
    SCENE.shadow(gx - 58, 62);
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
      ART.shape(ART.rect(px - 78, 236, 186, 204, [40, 40, 0, 0]), '#8c86c0', { shade: [ART.rect(px + 60, 236, 60, 204, 0), '#6b65a0'], w: 4 });
      ART.shape(ART.rect(px - 64, 252, 158, 188, [30, 30, 0, 0]), '#2a2450', { shade: [ART.oval(px + 15, 450, 100, 70), '#453d7a'], w: 3 });
      const happy = s.cellOpen > 0.9;
      const hop = happy ? Math.abs(Math.sin(t * 7)) * 30 : 0;
      ART.draw('bonic', px + 15 - (happy ? 70 : 0), FLOOR - hop, { t, face: -1, cheer: happy });
      const open = s.cellOpen * 80;
      for (let i = 0; i < 7; i++) {
        const bx = px - 62 + i * 25;
        const moved = i < 4 ? bx - open : bx + open;
        if (s.cellOpen < 0.95) ART.shape(ART.rect(moved, 252, 10, 188, 5), '#dfe3ee', { shade: [ART.rect(moved + 5, 252, 8, 188, 0), '#9aa0b8'], w: 2.5 });
      }
      ART.shape(ART.rect(px - 60, 214, 150, 36, 10), '#5a4fa0', { ink: '#ffd23f', w: 4 });
      label('PRISON', px + 15, 233, 22, '#fff');
      if (s.cellOpen === 0) {
        SCENE.glow(px - 55, 350, 34, 'rgba(255,230,120,.9)');
        ART.shape(ART.rect(px - 69, 346, 28, 24, 6), '#ffd23f');
        ART.shape(ART.oval(px - 55, 356, 4, 6), '#7a4a10', { ink: null });
      }
    }
    shimmer(cam);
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
    const shadoX = f && Math.abs(f.x - p.x) > 70 ? f.x : p.x - p.face * 80;
    const inGap = LEVEL.gaps.some(([a, b]) => shadoX > a && shadoX < b);
    const shadoY = f && Math.abs(f.x - p.x) > 70 ? f.y : inGap ? p.y - 30 : p.y;
    const moving = keys.left !== keys.right;
    if (!inGap) SCENE.shadow(shadoX - cam);
    if (!LEVEL.gaps.some(([a, b]) => p.x > a && p.x < b)) SCENE.shadow(p.x - cam);
    ART.draw('shado', shadoX - cam, won ? FLOOR - hop * 0.7 : shadoY,
      { t: s.t, step: moving && f ? f.step : 0, face: p.face, air: !won && shadoY < FLOOR - 5, cheer: won });
    ctx.globalAlpha = p.hurt > 0 && Math.floor(s.t * 10) % 2 ? 0.6 : 1;
    ART.draw('lulu', p.x - cam, won ? FLOOR - hop : p.y,
      { t: s.t, step: moving && p.ground ? p.step : 0, face: p.face, air: !won && !p.ground, cheer: won });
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
    const head = ART.HEAD[cap.speaker];
    const k = cap.speaker === 'striker' ? 0.62 : 0.72;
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
    ART.draw('bonic', 634, 40 + ART.HEAD.bonic * 0.5, { t: s.t, scale: 0.5 });
    ctx.restore();
    ART.box(676, 20, 170, 40, 20, 'rgba(255,255,255,.92)');
    label('Find ' + NAMES.bonic + '!', 761, 41, 23, '#3b2a52');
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
    SCENE.background(0, s.t, Infinity); SCENE.floor(0); palaceDoor(0);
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
      SCENE.background(0, t, Infinity); SCENE.floor(0);
      title('The Great Palace Rescue', W / 2, 78, 60, '#ffd23f');
      title('Help ' + NAMES.lulu + ' and ' + NAMES.shado + ' rescue ' + NAMES.bonic + '!', W / 2, 140, 30, '#fff');
      for (const [who, x, face] of [['lulu', 160, 1], ['shado', 300, 1], ['bonic', 790, -1]]) {
        SCENE.shadow(x, 55);
        ART.draw(who, x, FLOOR, { t, face, scale: 1.8 });
      }
      return;
    }
    if (s.mode === 'intro') intro();
    else if (s.cupboard > 0) cupboardScene();
    else {
      const cam = Math.round(s.cam);
      SCENE.background(cam, s.t, LEVEL.gate - 300); SCENE.floor(cam); palaceDoor(cam); scenery(cam); heroes(cam);
      for (const k of s.sparks) ART.star(k.x - cam, k.y, 3 + k.life * 10, k.col);
      for (const f of s.confetti) ART.box(f.x, f.y, 9, 14, 3, f.col);
      if (s.mode === 'won') title('You rescued ' + NAMES.bonic + '!', W / 2, 190, 56, '#ffd23f');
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
    const glow = kind === 'key' || kind === 'door' || (kind === 'zap' && shieldDown()) || (kind === 'team' && atGate() && teamReady());
    const key = kind + glow + teamReady();
    if (key === shown) return;
    shown = key;
    actBtn.querySelector('.icon').textContent = { key: '🔑', door: '🚪', team: '★', zap: '★' }[kind];
    actBtn.querySelector('.word').textContent = { key: 'OPEN', door: 'PEEK', team: 'TEAM', zap: 'ZAP' }[kind];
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
