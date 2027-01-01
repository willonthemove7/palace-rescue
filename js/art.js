/* Original character drawings in an outlined, cel-shaded cartoon style.
   Every character is drawn with its feet at (0, 0), facing right. */
(function () {
  let c;
  const TAU = Math.PI * 2;
  const INK = '#241536';

  // Fill a path, shade it with a second path clipped inside it, then outline it.
  function shape(path, fill, { shade, light, ink = INK, w = 3 } = {}) {
    c.beginPath(); path(); c.fillStyle = fill; c.fill();
    if (shade || light) {
      c.save(); c.clip();
      if (shade) { c.beginPath(); shade[0](); c.fillStyle = shade[1]; c.fill(); }
      if (light) { c.beginPath(); light[0](); c.fillStyle = light[1] || 'rgba(255,255,255,.35)'; c.fill(); }
      c.restore();
      c.beginPath(); path();
    }
    if (ink) { c.strokeStyle = ink; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); }
  }
  const oval = (x, y, rx, ry, rot = 0) => () => c.ellipse(x, y, rx, ry, rot, 0, TAU);
  const rect = (x, y, w, h, r) => () => c.roundRect(x, y, w, h, r);
  const path = (start, ...segs) => () => {
    c.moveTo(...start);
    for (const s of segs) {
      if (s.length === 2) c.lineTo(...s);
      else if (s.length === 4) c.quadraticCurveTo(...s);
      else c.bezierCurveTo(...s);
    }
    c.closePath();
  };
  const ball = (x, y, rx, ry, fill, dark, rot = 0) => shape(oval(x, y, rx, ry, rot), fill, {
    shade: dark && [oval(x - rx * 0.45, y + ry * 0.35, rx, ry, rot), dark],
    light: [oval(x + rx * 0.35, y - ry * 0.45, rx * 0.35, ry * 0.25, rot)]
  });

  // A thick outlined arm or leg that bends through an elbow or knee.
  function limb(x0, y0, mx, my, x1, y1, colour, width) {
    c.lineCap = 'round';
    for (const [col, w] of [[INK, width + 5], [colour, width]]) {
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1);
      c.strokeStyle = col; c.lineWidth = w; c.stroke();
    }
  }

  function stroke(points, colour, width) {
    c.beginPath(); c.moveTo(points[0], points[1]);
    if (points.length === 6) c.quadraticCurveTo(points[2], points[3], points[4], points[5]);
    else c.lineTo(points[2], points[3]);
    c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round'; c.stroke();
  }

  // Big glossy eyes that blink. lid: 0 = wide open, above 0 = determined or sly.
  function eyes(t, x, y, gap, rx, ry, iris, { lid = 0, skin, brow } = {}) {
    const blink = (t + x * 0.13) % 3.6 < 0.13;
    [0, gap].forEach((dx, i) => {
      const ex = x + dx;
      if (blink) { stroke([ex - rx, y, ex, y + 4, ex + rx, y], INK, 3); return; }
      shape(oval(ex, y, rx, ry), '#fff', { w: 2.5 });
      c.save(); c.beginPath(); c.ellipse(ex, y, rx, ry, 0, 0, TAU); c.clip();
      shape(oval(ex + rx * 0.22, y + ry * 0.12, rx * 0.68, ry * 0.72), iris, { ink: null });
      shape(oval(ex + rx * 0.3, y + ry * 0.15, rx * 0.38, ry * 0.45), INK, { ink: null });
      shape(oval(ex + rx * 0.05, y - ry * 0.22, rx * 0.25, ry * 0.22), '#fff', { ink: null });
      if (lid) {
        const inner = i ? 1 : -1;   // tilt the lids towards the nose
        shape(path([ex - rx - 2, y - ry - 2], [ex + rx + 2, y - ry - 2],
          [ex + rx + 2, y - ry + lid * ry * (inner < 0 ? 2.2 : 1)],
          [ex - rx - 2, y - ry + lid * ry * (inner < 0 ? 1 : 2.2)]), skin, { w: 2.5 });
      }
      c.restore();
      if (brow) {
        const d = i ? -1 : 1;
        stroke([ex - rx, y - ry - 6 - (d < 0 ? -brow : 0), ex, y - ry - 9, ex + rx, y - ry - 6 - (d > 0 ? -brow : 0)], INK, 3.5);
      }
    });
  }

  function grin(x, y, w, open = 5) {
    shape(path([x - w, y], [x, y + 3, x + w, y - 1], [x + w * 0.6, y + open * 1.8, x - w * 0.7, y + open, x - w, y]),
      '#7a1f3d', { shade: [oval(x, y + open + 2, w * 0.6, open * 0.6), '#ff7a8a'], w: 2.5 });
  }

  // Leg swing: phase runs while walking; `air` tucks the legs up.
  function legs(step, air, hip, spread, colour, dark, shoe, width = 10) {
    for (const [side, col, phase] of [[-1, dark, 0], [1, colour, Math.PI]]) {
      const x0 = side * spread, s = Math.sin(step + phase);
      const fx = air ? x0 + side * 12 : x0 + s * 15;
      const fy = air ? (side < 0 ? -16 : -8) : -7 - Math.max(0, Math.cos(step + phase)) * (step ? 9 : 0);
      limb(x0, -hip, (x0 + fx) / 2 + 7, (fy - hip) / 2, fx, fy, col, width);
      shape(path([fx - 9, fy - 5], [fx + 4, fy - 10, fx + 15, fy - 2], [fx + 18, fy + 7, fx + 6, fy + 7], [fx - 9, fy + 7]),
        shoe, { light: [oval(fx + 7, fy - 3, 6, 3)] });
      stroke([fx - 8, fy + 5, fx + 14, fy + 5], '#fff', 3);
    }
  }

  function arm(x, y, swing, colour, hand, up, width = 9) {
    const hx = up ? x * 2.1 : x * 1.3 + swing * 15;
    const hy = up ? y - 24 : y + 24 - Math.abs(swing) * 6;
    limb(x, y, x * 1.6 + swing * 4, up ? y - 2 : y + 17, hx, hy, colour, width);
    ball(hx, hy, width * 0.75, width * 0.75, hand);
  }

  const CHARS = {
    lulu({ t, step, air, cheer }) {
      const swing = Math.sin(step), skin = '#cf9b63', hair = '#3b2016';
      legs(step, air, 30, 7, '#3d7fb5', '#2f6391', '#e8475f');
      arm(-13, -55, -swing, '#e0a820', skin, air || cheer);
      ball(-28, -96 + swing, 15, 17, hair, '#24130d');
      ball(-7, -112, 13, 12, hair, '#24130d');
      shape(path([-15, -62], [0, -70, 15, -62], [21, -30], [0, -24, -20, -30]), '#ffd23f',
        { shade: [oval(-16, -34, 17, 34), '#e8a81e'] });
      stroke([0, -62, 1, -29], '#fff6c2', 3);
      stroke([-12, -63, 16, -34], '#8f2f52', 5);
      shape(rect(9, -44, 22, 20, 7), '#ff5d8f', { shade: [rect(9, -30, 22, 8, 0), '#d93a70'] });
      ART.star(20, -34, 6, '#fff3a8');
      ball(1, -88, 27, 26, hair, '#24130d');
      ball(6, -84, 21, 21, skin, '#b07c48');
      shape(path([-18, -92], [-14, -116, 14, -116, 30, -98], [16, -102, 8, -97], [2, -106, -6, -94, -18, -86]), hair, { w: 2.5 });
      shape(rect(-17, -110, 36, 7, 3), '#ff5d8f', { w: 2 });
      eyes(t, 3, -87, 16, 7, 9, '#7a4a1e', { brow: 2 });
      shape(oval(-4, -75, 5, 3), 'rgba(255,90,110,.45)', { ink: null });
      grin(14, -74, 8);
      arm(13, -55, swing, '#ffd23f', skin, air || cheer);
    },

    shado({ t, step, air, cheer }) {
      const swing = Math.sin(step), flap = Math.sin(t * 5) * 5 + (step ? 14 : 0);
      const skin = '#8f604a', coat = '#353a5c';
      shape(path([-6, -82], [-30, -72, -50 - flap, -46, -44 - flap, -8], [-30 - flap, -20], [-26, -6], [-14, -24], [4, -40]),
        '#1d1f38', { shade: [oval(-34 - flap, -18, 20, 40), '#121327'] });
      stroke([-9, -76, -34 - flap, -46, -41 - flap, -13], '#ff4fd8', 3);
      legs(step, air, 36, 7, '#3a3f63', '#23263f', '#20d6c8', 10);
      arm(-13, -68, -swing, '#23263f', '#20d6c8', air || cheer);
      shape(path([-16, -78], [0, -84, 16, -76], [15, -34], [0, -28, -15, -34]), coat,
        { shade: [oval(-15, -50, 14, 40), '#23263f'] });
      stroke([1, -74, 2, -34], '#2ee6d6', 4);
      stroke([-14, -45, 14, -45], '#ff4fd8', 4);
      shape(path([-24, -88], [-26, -128, 0, -124, -14, -146], [14, -134, 30, -116, 28, -96], [26, -78, 8, -74], [-14, -76, -24, -88]),
        '#2b2f52', { shade: [oval(-22, -96, 18, 36), '#1a1c34'] });
      ball(8, -95, 17, 18, skin, '#6c4433');
      shape(path([-9, -104], [8, -112, 27, -103], [27, -90], [12, -86, -8, -92]), INK, { w: 2 });
      for (const ex of [6, 19]) {
        shape(oval(ex, -98, 4.5, (t % 4 < 0.12) ? 0.8 : 3.5, -0.12), '#7dfff1', { ink: null });
      }
      stroke([9, -83, 15, -80, 22, -85], INK, 3);
      arm(13, -68, swing, coat, '#20d6c8', air || cheer);
    },

    bonic({ t, step, air, cheer }) {
      // A teal otter-like sprinter: round ears, paddle tail, flying goggles, lightning scarf.
      const swing = Math.sin(step), teal = '#17c3b0', dark = '#0e948a', cream = '#e2fff6';
      shape(path([-10, -28], [-34, -20, -54, -32, -52, -54], [-40, -50, -30, -36, -8, -44]), dark,
        { light: [oval(-44, -46, 6, 10)] });
      legs(step, air, 24, 8, teal, dark, '#ffd23f', 11);
      arm(-13, -50, -swing, dark, cream, air || cheer);
      shape(path([-14, -58], [-30, -30, -14, -14, 2, -16], [20, -16, 26, -34, 14, -58]), teal,
        { shade: [oval(-18, -28, 14, 30), dark] });
      shape(oval(5, -34, 10, 16), cream, { ink: null });
      for (const [x, y, r] of [[-17, -110, -0.55], [22, -113, 0.45]]) {
        ball(x, y, 10, 17, teal, dark, r);
        shape(oval(x, y + 2, 5, 10, r), '#ffb3c6', { ink: null });
      }
      ball(3, -87, 29, 26, teal, dark);
      shape(path([-8, -82], [4, -70, 15, -84], [28, -74, 38, -78], [34, -58, 10, -60], [-8, -62, -8, -82]), cream, { w: 2.5 });
      stroke([-24, -104, 2, -119, 30, -103], '#6a3d2a', 6);
      for (const x of [-2, 17]) ball(x, -110, 8, 7, '#ffd23f', '#e09a10');
      eyes(t, 2, -90, 18, 8, 10, '#2f7de0', { brow: -2 });
      ball(21, -76, 5, 4, INK);
      grin(15, -70, 9, 4);
      const w = Math.sin(t * 7) * 5;
      shape(path([-16, -60], [-36, -66 + w], [-30, -56 + w], [-58, -60 - w], [-40, -46 + w], [-46, -36 - w], [-14, -50]), '#ffd23f', { w: 2.5 });
      shape(rect(-19, -63, 38, 12, 6), '#ffd23f', { shade: [rect(-19, -55, 38, 5, 0), '#f0a818'] });
      arm(13, -50, swing, teal, cream, air || cheer);
    },

    shimmer({ t, step, damage }) {
      const flap = Math.sin(t * 3) * 6, armour = '#dcd8fb', dark = '#a59edb';
      shape(path([-10, -80], [-40, -60, -50 - flap, -30, -52 - flap, -2], [-30, -14], [-12, -2], [10, -20]),
        '#8238c4', { shade: [oval(-40, -20, 18, 44), '#5b1f96'] });
      legs(step, false, 28, 10, '#b9b4e6', '#928cc8', '#7a5bd0', 12);
      arm(-22, -66, -0.3, dark, '#7a5bd0', false, 11);
      shape(path([-26, -72], [0, -86, 26, -72], [19, -28], [0, -20, -19, -28]), armour,
        { shade: [oval(-24, -38, 22, 40), dark], light: [oval(12, -64, 9, 16)] });
      shape(path([0, -68], [13, -52], [0, -34], [-13, -52]), '#ff7ad6', { light: [oval(4, -58, 4, 7)] });
      if (damage < 2) for (const x of [-27, 27]) ball(x, -70, 15, 13, armour, dark);
      if (damage < 3) {
        ball(3, -100, 25, 25, '#c3bdf0', '#918ac9');
        shape(rect(-9, -108, 34, 24, 11), '#f4cba6', { w: 2.5 });
        eyes(t, 1, -99, 16, 5.5, 6, '#8a2bd0', { lid: 0.55, skin: '#c3bdf0', brow: 0 });
        stroke([4, -89, 14, -86, 22, -93], INK, 3);
      } else {                       // helmet gone: messy hair and a sheepish face
        ball(3, -100, 22, 22, '#f4cba6', '#d9a57f');
        shape(path([-20, -104], [-26, -134, -6, -122], [0, -142, 8, -122], [26, -136, 25, -108], [10, -118, -20, -104]), '#8238c4');
        eyes(t, 2, -101, 15, 5.5, 7, '#8a2bd0', { brow: -3 });
        stroke([7, -87, 13, -91, 20, -87], INK, 3);
      }
      if (damage < 1) {
        stroke([2, -124, 0, -133, 4, -138], '#c3bdf0', 5);
        ART.star(5, -147, 14, '#fff27a', t);
      }
      arm(22, -66, 0.3, armour, '#7a5bd0', false, 11);
    },

    edwin({ t, step }) {
      const skin = '#f0bd90', coat = '#a8bd2e';
      legs(step, false, 38, 6, '#6d4586', '#523267', '#3b2748', 8);
      arm(-11, -72, -0.2, '#86981f', skin, false, 7);
      shape(path([-13, -80], [0, -86, 13, -80], [21, -32], [0, -26, -21, -32]), coat,
        { shade: [oval(-19, -46, 14, 40), '#7f901c'] });
      stroke([1, -78, 2, -33], '#ffe97a', 4);
      for (const y of [-68, -55, -42]) shape(oval(7, y, 2.5, 2.5), '#ffd23f', { w: 1.5 });
      ball(5, -101, 17, 21, skin, '#d29a70');
      shape(path([-16, -112], [-18, -130, 6, -136, 24, -116], [6, -122, -16, -112]), '#d6492f',
        { shade: [oval(-12, -116, 12, 10), '#a32f1c'] });
      stroke([-8, -124, -28, -132, -34, -152], '#ffd23f', 6);
      eyes(t, 2, -104, 13, 5, 6.5, '#3d7a3d', { lid: 0.4, skin, brow: 3 });
      ball(21, -96, 6, 5, skin, '#d29a70');
      for (const d of [-1, 1]) stroke([15, -91, 15 + d * 14, -86, 15 + d * 17, -97], '#4a2a18', 4);
      stroke([9, -85, 16, -81, 22, -85], INK, 2.5);
      arm(11, -72, 0.9, coat, skin, false, 7);
    },

    striker({ t }) {
      const copper = '#dd8238', dark = '#a8561f', pale = '#f0a85a', breathe = Math.sin(t * 2) * 1.5;
      legs(0, false, 40, 20, dark, '#85431a', '#6b3614', 20);
      shape(path([-46, -118], [0, -132, 46, -118], [34, -34], [0, -24, -34, -34]), copper,
        { shade: [oval(-46, -56, 40, 70), dark], light: [oval(26, -104, 14, 20)] });
      shape(rect(-28, -104 + breathe, 56, 50, 14), pale, { shade: [rect(-28, -68, 56, 20, 0), copper] });
      ball(0, -80 + breathe, 13, 13, '#ffe27a', '#f5b820');
      for (const [x, y] of [[-34, -110], [34, -110], [-26, -40], [26, -40]]) shape(oval(x, y, 3.5, 3.5), '#ffd9a0', { w: 2 });
      for (const d of [-1, 1]) {
        limb(d * 46, -104, d * 74, -86, d * 66, -52, dark, 18);
        ball(d * 52, -112 + breathe, 25, 22, copper, dark);
        ball(d * 66, -46, 16, 15, pale, copper);
      }
      shape(rect(-31, -172, 62, 54, 22), copper, { shade: [oval(-28, -130, 26, 44), dark], light: [oval(16, -160, 10, 8)] });
      shape(rect(-22, -153, 46, 28, 10), '#f8dcb8', { w: 2.5 });
      eyes(t, -8, -142, 19, 6, 7, '#b45a10', { lid: 0.4, skin: copper, brow: 0 });
      stroke([-7, -129, 3, -134, 13, -129], INK, 3.5);
      shape(path([-7, -172], [-10, -194, 6, -196, 16, -188], [6, -184, 7, -172]), '#ffd23f', { w: 2.5 });
    },

    clanker({ t, step, kind }) {
      const body = ['#8cc4e0', '#c4a8e0'][kind % 2], dark = ['#5b93b3', '#9273b5'][kind % 2];
      legs(step, false, 20, 10, '#7d93a5', '#5f7385', '#43535f', 8);
      arm(-18, -40, Math.sin(step), '#6b7f8f', '#dfe7ec', false, 7);
      shape(rect(-21, -52, 42, 36, 11), body, { shade: [oval(-22, -24, 20, 34), dark], light: [oval(11, -44, 7, 7)] });
      for (const [x, col] of [[-6, '#ffd23f'], [8, '#ff6b5e']]) ball(x, -30, 4.5, 4.5, col);
      shape(rect(-19, -80, 40, 30, 10), '#e8f0f5', { shade: [oval(-18, -56, 14, 24), '#b8c8d4'] });
      eyes(t, -3, -66, 15, 6, 7, '#3a8a5a');
      stroke([0, -56, 6, -52, 12, -56], INK, 2.5);
      if (kind % 2 === 0) {            // upside-down bucket helmet
        shape(path([-25, -76], [27, -76], [17, -103], [-15, -103]), '#f07c3c', { shade: [oval(-20, -86, 12, 24), '#c05520'] });
        stroke([-23, -78, 1, -60, 25, -78], '#8a3c14', 2.5);
      } else {                         // funnel helmet
        shape(path([-27, -76], [29, -76], [8, -98], [7, -114], [-5, -114], [-6, -98]), '#6cc474', { shade: [oval(-20, -82, 14, 22), '#45984f'] });
      }
      arm(18, -40, -Math.sin(step), '#6b7f8f', '#dfe7ec', false, 7);
    }
  };

  // How high each face sits, for the caption portraits.
  const HEAD = { lulu: 88, shado: 97, bonic: 88, shimmer: 100, edwin: 103, striker: 145, clanker: 70 };

  function star(x, y, r, fill, t = 0) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + Math.sin(t * 2) * 0.15;
      const d = i % 2 ? r * 0.52 : r;
      pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    shape(path(...pts), fill, { w: r > 12 ? 2.5 : 1.5, ink: '#8a4b00' });
    if (r > 12) shape(oval(x - r * 0.2, y - r * 0.28, r * 0.16, r * 0.26, 0.6), 'rgba(255,255,255,.75)', { ink: null });
  }

  function draw(name, x, y, { t = 0, step = 0, face = 1, scale = 1, kind = 0, tilt = 0, air = false, cheer = false, damage = 0 } = {}) {
    const bob = air ? 0 : step ? Math.abs(Math.cos(step)) * -3 : Math.sin(t * 2.5 + x * 0.01) * 0.8;
    c.save();
    c.translate(x, y + bob * scale);
    c.rotate(tilt + (step && !air && name !== 'striker' ? face * 0.06 : 0));
    c.scale(face * scale, scale);
    CHARS[name]({ t, step, kind, air, cheer, damage });
    c.restore();
  }

  const ell = (x, y, rx, ry, fill, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); };
  const box = (x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const poly = (pts, fill) => { c.beginPath(); path(...pts)(); c.fillStyle = fill; c.fill(); };
  const line = (pts, colour, width) => {
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round'; c.stroke();
  };

  const ART = window.ART = { use: ctx => { c = ctx; }, draw, star, ell, box, poly, line, shape, oval, rect, path, HEAD, INK };
})();
