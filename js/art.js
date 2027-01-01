/* Flat shapes for the on-screen status bar and captions drawn over the 3D world. */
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

  const ell = (x, y, rx, ry, fill, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); };
  const box = (x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const poly = (pts, fill) => { c.beginPath(); path(...pts)(); c.fillStyle = fill; c.fill(); };
  const line = (pts, colour, width) => {
    c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'round'; c.stroke();
  };

  const ART = window.ART = { use: ctx => { c = ctx; }, star, ell, box, poly, line };
})();
