/* Layered scenery: sky and gardens outside, palace hall and prison wing inside. */
(function () {
  const { LEVEL } = window.DATA;
  const A = window.ART;
  const W = 960, H = 540, FLOOR = LEVEL.floor;
  let c;

  function grad(x0, y0, x1, y1, ...stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  function glow(x, y, r, colour) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colour); g.addColorStop(1, 'rgba(255,220,120,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Screen positions of items repeating every `gap` pixels, scrolled by `shift`.
  function each(shift, gap, margin, fn) {
    for (let i = Math.floor((shift - margin) / gap); i * gap - shift < W + margin; i++) fn(i * gap - shift, i);
  }

  function outside(cam, t) {
    c.fillStyle = grad(0, 0, 0, FLOOR, '#3f8ff0', '#8fd3ff', '#ffdcb0');
    c.fillRect(0, 0, W, H);
    glow(120, 90, 150, 'rgba(255,245,180,.95)');
    A.ell(120, 90, 36, 36, '#fff6c0');
    each(cam * 0.08 - t * 8, 330, 120, (x, i) => {
      const y = 70 + (Math.abs(i) % 3) * 34;
      for (const [dx, dy, r] of [[0, 8, 24], [30, -4, 32], [64, 6, 26], [36, 14, 30]]) A.ell(x + dx, y + dy, r, r * 0.72, 'rgba(255,255,255,.92)');
    });
    each(cam * 0.2, 420, 300, x => A.ell(x, FLOOR + 40, 300, 170, '#8fc9a0'));
    each(cam * 0.45, 520, 260, x => {           // distant palace towers
      for (const [dx, h, w] of [[0, 230, 60], [66, 300, 76], [148, 200, 56]]) {
        A.shape(A.rect(x + dx, FLOOR - h, w, h, 4), grad(x + dx, 0, x + dx + w, 0, '#ffc9dd', '#d98bb8'), { ink: '#8a4d86' });
        A.shape(A.path([x + dx - 9, FLOOR - h], [x + dx + w / 2, FLOOR - h - 84], [x + dx + w + 9, FLOOR - h]),
          grad(x + dx, 0, x + dx + w, 0, '#a986f5', '#5a3fb0'), { ink: '#4a2f8a' });
        A.line([[x + dx + w / 2, FLOOR - h - 84], [x + dx + w / 2, FLOOR - h - 106]], '#6a4a8a', 3);
        const f = Math.sin(t * 4 + dx) * 4;
        A.poly([[x + dx + w / 2, FLOOR - h - 106], [x + dx + w / 2 + 26, FLOOR - h - 100 + f], [x + dx + w / 2, FLOOR - h - 92]], '#ff5d6c');
        A.box(x + dx + w / 2 - 9, FLOOR - h + 26, 18, 30, 9, '#6a4a9a');
      }
    });
    each(cam * 0.75, 210, 80, (x, i) => {        // hedges and flowers
      A.shape(A.oval(x, FLOOR - 4, 62, 34 + (Math.abs(i) % 2) * 12), '#3fa45a', { light: [A.oval(x + 18, FLOOR - 28, 30, 14), '#63c476'], ink: '#23683c' });
      for (const dx of [-28, 2, 30]) A.ell(x + dx, FLOOR - 14 - Math.abs(dx % 7), 5, 5, ['#ff7aa8', '#fff27a', '#fff'][(dx + 30) % 3]);
    });
  }

  function hall(cam, t, prison) {
    const wall = prison ? ['#2d2f66', '#56599c', '#6d6aa8'] : ['#8f3f6b', '#d9776f', '#f6c58f'];
    c.fillStyle = grad(0, 0, 0, FLOOR, ...wall);
    c.fillRect(0, 0, W, H);
    each(cam * 0.25, 120, 60, (x, i) => {        // wallpaper
      for (let y = 60; y < FLOOR - 120; y += 90) {
        const dx = x + ((y / 90) % 2) * 60;
        A.poly([[dx, y - 13], [dx + 9, y], [dx, y + 13], [dx - 9, y]], 'rgba(255,240,200,.13)');
      }
    });
    each(cam * 0.55, 340, 150, (x, i) => {       // arched windows with light shafts
      const arch = (w, top, bottom) => A.path([x - w, bottom], [x - w, top + w], [x - w, top, x, top], [x + w, top, x + w, top + w], [x + w, bottom]);
      A.shape(arch(66, 72, 330), prison ? '#3b3d74' : '#f7d79a', { ink: '#5a2d4a', w: 4 });
      A.shape(arch(52, 88, 318), grad(0, 88, 0, 318, ...(prison ? ['#141a45', '#3d4a8f'] : ['#5bb6ff', '#d8f3ff'])), { ink: '#5a2d4a' });
      if (prison) {
        A.ell(x + 16, 140, 17, 17, '#fff3c0'); A.ell(x + 24, 134, 15, 15, '#202858');
        for (const [dx, dy] of [[-28, 150], [-8, 220], [26, 250], [-30, 275]]) A.star(x + dx, dy, 4, '#fff3c0', t + dx);
      } else {
        A.ell(x - 14, 262, 40, 26, '#8fd08a'); A.ell(x + 28, 274, 36, 24, '#6fbb72');
      }
      A.line([[x, 90], [x, 316]], '#fff4d6', 4); A.line([[x - 50, 190], [x + 50, 190]], '#fff4d6', 4);
      A.poly([[x - 50, 300], [x + 50, 300], [x - 20, FLOOR], [x - 170, FLOOR]], 'rgba(255,245,200,.10)');
      for (let k = -1; k <= 1; k += 2) {         // curtains
        const e = x + k * 66;
        A.shape(A.path([e + k * 22, 62], [e - k * 20, 66], [e - k * 4, 160, e + k * 6, 200], [e - k * 18, 260, e - k * 6, 338], [e + k * 30, 338]),
          grad(e - 20, 0, e + 24, 0, ...(prison ? ['#4b3f8f', '#2c2564'] : ['#e0445f', '#93203f'])), { ink: '#3a1030' });
        A.ell(e + k * 8, 200, 12, 7, '#ffd23f');
      }
    });
    each(cam * 0.8, 340, 120, (x0, i) => {       // columns, banners and lamps
      const x = x0 + 170;
      A.shape(A.rect(x - 21, 30, 42, FLOOR - 30, 4), grad(x - 21, 0, x + 21, 0, ...(prison ? ['#8d8fc4', '#c9cbee', '#6a6ca3'] : ['#e9bd93', '#fff0d6', '#c98f72'])), { ink: '#5a3552' });
      for (const dx of [-8, 8]) A.line([[x + dx, 56], [x + dx, FLOOR - 40]], 'rgba(90,50,80,.18)', 4);
      for (const y of [30, FLOOR - 28]) A.shape(A.rect(x - 32, y, 64, 24, 6), grad(0, y, 0, y + 24, '#ffe38a', '#d59a2c'), { ink: '#7a4a10' });
      const flame = 1 + Math.sin(t * 11 + i) * 0.12;
      glow(x, 232, 70 * flame, 'rgba(255,200,90,.6)');
      A.shape(A.path([x - 14, 246], [x + 14, 246], [x + 6, 268], [x - 6, 268]), '#d59a2c', { ink: '#7a4a10' });
      A.shape(A.path([x, 244 - 30 * flame], [x + 16, 232, x, 246], [x - 16, 232, x, 244 - 30 * flame]), '#ffb12e', { ink: '#e0671c', w: 2 });
      A.ell(x, 236, 4, 8 * flame, '#fff3a8');
    });
    c.fillStyle = grad(0, 0, 0, 70, '#2a1238', 'rgba(42,18,56,0)');
    c.fillRect(0, 0, W, 70);
    each(cam * 0.65, 60, 40, x => A.shape(A.path([x - 30, 0], [x + 30, 0], [x + 28, 20], [x, 44, x - 28, 20]), prison ? '#3f3584' : '#b02a4c', { ink: '#ffd23f', w: 2 }));
  }

  function background(cam, t, prisonFrom) {
    const door = LEVEL.door - cam;
    if (door > 0) outside(cam, t);
    if (door >= W) return;
    c.save();
    c.beginPath(); c.rect(Math.max(0, door), 0, W, H); c.clip();
    hall(cam, t, cam > prisonFrom);
    c.restore();
  }

  function floor(cam) {
    const solid = [];
    let from = 0;
    for (const [a, b] of LEVEL.gaps) { solid.push([from, a]); from = b; }
    solid.push([from, LEVEL.width]);
    const [a0, b0] = solid.shift();
    solid.unshift([a0, LEVEL.door], [LEVEL.door, b0]);
    for (const [a, b] of LEVEL.gaps) {
      c.fillStyle = grad(0, FLOOR, 0, H, '#3a2058', '#0d0616');
      c.fillRect(a - cam, FLOOR, b - a, H - FLOOR);
    }
    for (const [a, b] of solid) {
      const x = a - cam, w = b - a;
      if (x > W || x + w < 0) continue;
      const out = a < LEVEL.door;
      c.fillStyle = grad(0, FLOOR, 0, H, ...(out ? ['#c98d55', '#7a4a2c'] : ['#8a5aa8', '#3f2560']));
      c.fillRect(x, FLOOR, w, H - FLOOR);
      for (let tx = Math.ceil(a / 64) * 64; tx < b - 8; tx += 64) {
        const sx = tx - cam;
        if (sx < -64 || sx > W) continue;
        for (let row = 0; row < 3; row++) {
          const bx = sx + (row % 2) * 32;
          A.box(bx + 2, FLOOR + 22 + row * 28, Math.min(58, b - cam - bx - 4), 24, 6, 'rgba(255,255,255,.09)');
        }
      }
      A.shape(A.rect(x, FLOOR, w, 17, 6), out ? grad(0, FLOOR, 0, FLOOR + 17, '#8fe36a', '#3e9a3c') : grad(0, FLOOR, 0, FLOOR + 17, '#ff6a80', '#a51f45'), { ink: A.INK });
      if (!out) A.line([[x + 5, FLOOR + 13], [x + w - 5, FLOOR + 13]], '#ffd23f', 3);
    }
    for (const [a, b] of LEVEL.gaps) {             // striped lips so holes are easy to spot
      for (const x of [a - 16, b + 2]) {
        A.shape(A.rect(x - cam, FLOOR - 2, 14, 20, 4), '#ffd23f', { shade: [A.rect(x - cam, FLOOR + 6, 14, 6, 0), '#e0364a'] });
      }
    }
  }

  // Soft shadow under a character's feet.
  const shadow = (x, w = 30, y = FLOOR + 5) => A.ell(x, y, w, w * 0.2, 'rgba(20,5,40,.28)');

  window.SCENE = { use: ctx => { c = ctx; }, background, floor, glow, shadow };
})();
