/* Original character and scenery drawings. Every character is drawn with its
   feet at (0, 0), facing right. */
(function () {
  let c;
  const TAU = Math.PI * 2;

  function ell(x, y, rx, ry, fill, rot = 0) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill();
  }
  function box(x, y, w, h, r, fill) {
    c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
  }
  function poly(pts, fill) {
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function line(pts, colour, width) {
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function eyes(x, y, gap, r = 4) {
    for (const dx of [0, gap]) {
      ell(x + dx, y, r, r * 1.15, '#fff');
      ell(x + dx + 1.2, y + 0.5, r * 0.55, r * 0.65, '#20213a');
    }
  }
  function smile(x, y, r, colour = '#7a2f2a') {
    c.beginPath(); c.arc(x, y, r, 0.15 * Math.PI, 0.85 * Math.PI);
    c.strokeStyle = colour; c.lineWidth = 2.5; c.stroke();
  }
  function legs(step, colour, boot, spread = 9, height = 24) {
    const s = Math.sin(step) * 8;
    line([[-spread / 2, -height], [-spread / 2 + s, -5]], colour, 8);
    line([[spread / 2, -height], [spread / 2 - s, -5]], colour, 8);
    ell(-spread / 2 + s + 3, -4, 9, 5, boot);
    ell(spread / 2 - s + 3, -4, 9, 5, boot);
  }

  const CHARS = {
    lulu(t, step) {
      legs(step, '#3f6f8f', '#7a4a2a');
      box(-16, -56, 32, 36, 12, '#f4c531');
      line([[-13, -52], [13, -28]], '#a83c5c', 4);
      box(5, -36, 20, 18, 6, '#ff5d8f');
      ell(15, -28, 3, 3, '#fff3a8');
      ell(-12, -82, 12, 13, '#3a2418');
      ell(2, -74, 19, 19, '#3a2418');
      ell(5, -70, 15, 16, '#c69a64');
      ell(1, -86, 15, 8, '#3a2418');
      box(-14, -87, 28, 5, 2, '#ff5d8f');
      eyes(5, -72, 11);
      smile(10, -65, 5);
    },
    shado(t, step) {
      legs(step, '#2b2d3d', '#191a26', 10, 30);
      poly([[-6, -70], [-30 - Math.sin(t * 5) * 3, -14], [-4, -24]], '#23243a');
      box(-14, -68, 28, 44, 10, '#353750');
      line([[0, -64], [0, -30]], '#2ee6d6', 3);
      line([[-14, -38], [14, -38]], '#ff4fd8', 3);
      poly([[-20, -74], [-6, -108], [17, -90], [17, -70], [-8, -62]], '#2b2d45');
      ell(5, -80, 12, 13, '#8d6a58');
      box(-5, -87, 24, 9, 4, '#191a26');
      ell(5, -82, 3, 2.5, '#2ee6d6'); ell(14, -82, 3, 2.5, '#2ee6d6');
      smile(9, -76, 4, '#3a2418');
    },
    bonic(t, step) {
      // A teal otter-like runner: round ears, paddle tail, lightning scarf.
      ell(-22, -20, 20, 8, '#0b8f86', -0.5);
      legs(step, '#12b5a5', '#ffd23f', 12, 18);
      ell(0, -36, 18, 22, '#12b5a5');
      ell(5, -32, 10, 14, '#d8fff4');
      ell(-10, -84, 7, 13, '#12b5a5', -0.5);
      ell(14, -86, 7, 13, '#12b5a5', 0.4);
      ell(2, -68, 22, 19, '#12b5a5');
      ell(9, -62, 13, 10, '#d8fff4');
      eyes(2, -73, 13, 5);
      ell(14, -64, 4, 3, '#20213a');
      smile(11, -61, 5);
      box(-18, -54, 36, 8, 4, '#ffd23f');
      const w = Math.sin(t * 6) * 3;
      poly([[-14, -52], [-42, -58 + w], [-32, -49 + w], [-48, -42 + w], [-14, -46]], '#ffd23f');
    },
    shimmer(t, step) {
      poly([[-8, -76], [-40 - Math.sin(t * 3) * 4, -4], [2, -10]], '#7b3fb5');
      legs(step, '#b9b4d6', '#6f679c', 14, 26);
      box(-22, -72, 44, 48, 16, '#d9d6f2');
      poly([[0, -66], [10, -50], [0, -34], [-10, -50]], '#ff9be0');
      ell(-23, -66, 12, 10, '#f3f1ff'); ell(23, -66, 12, 10, '#f3f1ff');
      ell(2, -92, 21, 21, '#c8c3ea');
      box(-7, -97, 28, 17, 8, '#f0c9a8');
      eyes(2, -90, 12, 3.5);
      line([[-3, -97], [6, -94]], '#4a2a66', 2.5); line([[19, -97], [11, -94]], '#4a2a66', 2.5);
      smile(10, -86, 4);
      line([[2, -112], [2, -124]], '#c8c3ea', 4);
      star(2, -131, 10, '#fff27a', t);
      ell(-8, -101, 4, 7, 'rgba(255,255,255,.7)', 0.6);
    },
    edwin(t, step) {
      legs(step, '#5b3a6e', '#3b2748', 8, 34);
      poly([[-12, -76], [12, -76], [18, -30], [-18, -30]], '#9aac2a');
      line([[0, -72], [0, -34]], '#f4e27a', 3);
      ell(3, -90, 13, 16, '#eab98f');
      poly([[-14, -100], [16, -102], [4, -118], [-10, -112]], '#c2452d');
      line([[-8, -110], [-26, -126]], '#ffd23f', 5);
      eyes(2, -93, 10, 3.5);
      line([[9, -83], [-1, -80], [-4, -86]], '#4a2a18', 3);
      line([[9, -83], [19, -80], [22, -86]], '#4a2a18', 3);
    },
    striker(t, step) {
      legs(step, '#8a4a22', '#5d3116', 30, 34);
      box(-42, -116, 84, 86, 22, '#c87636');
      box(-26, -98, 52, 46, 12, '#e29a55');
      ell(0, -75, 11, 11, '#ffe27a');
      ell(-48, -104, 22, 19, '#a95f2b'); ell(48, -104, 22, 19, '#a95f2b');
      line([[-52, -96], [-58, -54]], '#a95f2b', 16); line([[52, -96], [58, -54]], '#a95f2b', 16);
      ell(-59, -48, 12, 12, '#e29a55'); ell(59, -48, 12, 12, '#e29a55');
      box(-27, -158, 54, 46, 20, '#a95f2b');
      box(-19, -143, 38, 22, 8, '#f3d3b0');
      eyes(-9, -134, 18, 4.5);
      line([[-16, -143], [-3, -140]], '#5d3116', 4); line([[16, -143], [3, -140]], '#5d3116', 4);
      line([[-7, -126], [7, -126]], '#7a2f2a', 3);
      box(-5, -170, 10, 16, 4, '#ffd23f');
    },
    clanker(t, step, kind = 0) {
      legs(step, '#6b7f8f', '#43535f', 14, 16);
      const body = ['#8fb3c9', '#b7a1c9'][kind % 2];
      box(-18, -46, 36, 32, 8, body);
      ell(-7, -30, 3, 3, '#ffd23f'); ell(6, -30, 3, 3, '#ff6b5e');
      line([[-18, -38], [-28, -26 + Math.sin(step) * 4]], '#6b7f8f', 6);
      line([[18, -38], [28, -26 - Math.sin(step) * 4]], '#6b7f8f', 6);
      box(-15, -68, 30, 22, 7, '#dfe7ec');
      eyes(-4, -58, 11, 4);
      smile(2, -54, 5, '#43535f');
      if (kind % 2 === 0) {            // upside-down bucket helmet
        poly([[-19, -65], [19, -65], [12, -86], [-12, -86]], '#e0703c');
        line([[-17, -67], [0, -52], [17, -67]], '#a8481f', 2);
      } else {                         // funnel helmet
        poly([[-20, -66], [20, -66], [4, -84], [4, -96], [-4, -96], [-4, -84]], '#68b36b');
      }
    }
  };

  function star(x, y, r, fill, t = 0) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + Math.sin(t * 2) * 0.15;
      const d = i % 2 ? r * 0.48 : r;
      pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    poly(pts, fill);
  }

  function draw(name, x, y, { t = 0, step = 0, face = 1, scale = 1, kind = 0, tilt = 0 } = {}) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(face * scale, scale);
    CHARS[name](t, step, kind);
    c.restore();
  }

  window.ART = { use: ctx => { c = ctx; }, draw, star, ell, box, poly, line };
})();
