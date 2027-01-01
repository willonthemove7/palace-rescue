/* The 3D world. game.js keeps the rules in 2D "level pixels"; this file only
   shows them. One 3D unit is 60 level pixels and the floor is y = 0. */
(function () {
  const T = THREE;
  const { LEVEL } = window.DATA;
  const { mat, glowMat, sph, cap, cyl, cone, box, torus, dome, starGeo, add, group, once } = CAST.kit;
  const U = 60, FLOOR = LEVEL.floor;
  const X = (px) => px / U;
  const Y = (py) => (FLOOR - py) / U;

  const canvas = document.getElementById('world');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 16 / 9, 0.5, 120);

  const hemi = new T.HemisphereLight('#fff1dc', '#4a2a60', 1.15);
  const sun = new T.DirectionalLight('#ffe2b0', 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -6, far: 40 });
  sun.shadow.bias = -0.0005;
  scene.add(hemi, sun, sun.target);
  const lamps = [0, 1].map(() => { const l = new T.PointLight('#ff9a3c', 7, 8, 1.6); scene.add(l); return l; });

  function canvasTexture(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const gradient = (stops) => canvasTexture(4, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  const skies = { day: gradient(['#3f8ff0', '#9fdcff', '#ffe2bc']), hall: new T.Color('#2a1838'), prison: new T.Color('#12132e') };

  const halo = canvasTexture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,240,170,1)'); g.addColorStop(1, 'rgba(255,200,80,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  function glow(parent, x, y, z, size, opacity = 0.7) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: halo, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false }));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    parent.add(s);
    return s;
  }
  function sign(parent, text, x, y, z, w, bg, fg) {
    const map = canvasTexture(256, 80, (c) => {
      c.fillStyle = bg; c.beginPath(); c.roundRect(4, 4, 248, 72, 18); c.fill();
      c.strokeStyle = '#7a4a10'; c.lineWidth = 7; c.stroke();
      c.fillStyle = fg; c.font = 'bold 44px "Comic Sans MS", "Chalkboard SE", sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 43);
    });
    const m = new T.Mesh(new T.PlaneGeometry(w, w * 80 / 256), new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  // Scenery: receives shadows but does not cast them, to keep tablets smooth.
  function prop(geometry, material, x, y, z, parent = scene) {
    const m = add(parent, geometry, material, x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  }

  // ---------- the level ----------
  const DOOR = X(LEVEL.door), WIDTH = X(LEVEL.width), PRISON = X(LEVEL.gate + 110);
  const gold = mat('#ffcb45', 0.28, 0.5), marble = mat('#f4e4d2', 0.25, 0.05);
  const torches = [];

  const tiles = (a, b, repeat) => {
    const t = canvasTexture(128, 128, (c) => {
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        c.fillStyle = (i + j) % 2 ? a : b; c.fillRect(i * 64, j * 64, 64, 64);
      }
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.copy(repeat);
    return t;
  };

  function floorSegment(from, to, kind) {
    const w = to - from, mid = from + w / 2;
    if (kind === 'out') {
      prop(box(w, 0.4, 6), mat('#59b84a', 0.95), mid, -0.2, 0);
      prop(box(w, 3, 5.9), mat('#a86b3c', 0.95), mid, -1.9, 0);
      prop(box(w, 0.05, 1.8), mat('#e2c79a', 0.95), mid, 0.01, 0.3);
    } else {
      const colours = kind === 'hall' ? ['#e9dcc8', '#8d5a86'] : ['#9a9cc8', '#4a4c80'];
      const map = tiles(colours[0], colours[1], new T.Vector2(w / 2, 3));
      prop(new T.PlaneGeometry(w, 6), new T.MeshStandardMaterial({ map, roughness: 0.28, metalness: 0.05 }), mid, 0, 0).rotation.x = -Math.PI / 2;
      prop(box(w, 3.4, 5.98), mat('#3f2560', 0.9), mid, -1.71, 0);
      prop(box(w, 0.04, 1.8), mat('#a8213f', 0.95), mid, 0.02, 0.3);
      for (const z of [-0.62, 1.22]) prop(box(w, 0.05, 0.09), gold, mid, 0.03, z);
    }
  }

  (function floor() {
    const solid = [];
    let from = -14;
    for (const [a, b] of LEVEL.gaps) { solid.push([from, X(a)]); from = X(b); }
    solid.push([from, WIDTH + 6]);
    for (const [a, b] of solid) {
      for (const [lo, hi, kind] of [[-14, DOOR, 'out'], [DOOR, PRISON, 'hall'], [PRISON, WIDTH + 6, 'prison']]) {
        const l = Math.max(a, lo), h = Math.min(b, hi);
        if (h > l) floorSegment(l, h, kind);
      }
    }
    for (const [a, b] of LEVEL.gaps) {           // dark pit with bright lips
      prop(box(X(b - a), 0.2, 5.8), mat('#140a22', 1), X((a + b) / 2), -3.2, 0);
      for (const x of [X(a) - 0.14, X(b) + 0.14]) {
        for (let i = 0; i < 8; i++) prop(box(0.26, 0.1, 0.72), mat(i % 2 ? '#e0364a' : '#ffd23f', 0.5), x, 0.04, -2.5 + i * 0.72);
      }
    }
  })();

  (function outdoors() {
    for (let x = -12; x < DOOR - 1; x += 7) {
      const t = group(scene, x, 0, -9);
      for (const [dx, h, r] of [[0, 4.2, 0.9], [1.9, 5.6, 1.1], [4, 3.6, 0.85]]) {
        prop(cyl(r, r, h), mat('#f2b3cf', 0.7), dx, h / 2, 0, t);
        prop(cone(r * 1.35, 2.2), mat('#7d5fd6', 0.45), dx, h + 1.1, 0, t);
        prop(sph(0.14), gold, dx, h + 2.3, 0, t);
        prop(box(0.4, 0.7, 0.1), mat('#5a3a8a'), dx, h - 0.9, r, t);
      }
    }
    for (let i = 0, x = -12; x < DOOR - 1.5; i++, x += 2.3) {
      const z = -2.7 - (i % 3) * 0.5;
      prop(sph(0.75), mat(i % 2 ? '#3fa45a' : '#52b866', 0.95), x, 0.2, z).scale.set(1.2, 0.8, 1);
      for (const dx of [-0.4, 0.3]) prop(sph(0.1), mat(['#ff7aa8', '#fff27a', '#ffffff'][(i + (dx > 0)) % 3]), x + dx, 0.6, z + 0.68);
    }
    for (let x = -10; x < DOOR + 6; x += 6.5) {
      const cloud = group(scene, x, 7.5 + (Math.abs(x) % 2), -16);
      for (const [dx, dy, r] of [[0, 0, 0.9], [1, 0.4, 1.1], [2.1, 0, 0.8]]) prop(sph(r), glowMat('#ffffff'), dx, dy, 0, cloud);
    }
  })();

  function arch(w, h) {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    s.lineTo(-w / 2, 0);
    return s;
  }
  const windowView = (night) => canvasTexture(256, 384, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, night ? '#0e1440' : '#4d9cf0'); g.addColorStop(1, night ? '#3d4a8f' : '#fde3c0');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (night) {
      dot(170, 90, 34, '#fff3c0'); dot(186, 80, 30, '#141b4a');
      for (const [x, y] of [[40, 60], [90, 140], [210, 200], [60, 250], [130, 40]]) dot(x, y, 4, '#fff3c0');
    } else {
      for (const [x, y, r] of [[60, 80, 26], [92, 70, 34], [128, 84, 24], [190, 150, 22], [215, 142, 28]]) dot(x, y, r, '#fff');
      for (const [x, r] of [[40, 90], [170, 120], [260, 80]]) dot(x, h + 20, r, '#5fae6c');
    }
  });

  (function indoors() {
    const views = [windowView(false), windowView(true)].map((map) => new T.MeshBasicMaterial({ map, toneMapped: false }));
    const glass = new T.ShapeGeometry(arch(1.9, 3.6), 20);
    const uv = glass.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.9 + 0.5, uv.getY(i) / 3.6);
    const frame = new T.ExtrudeGeometry(arch(2.3, 4), { depth: 0.2, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 });

    for (const [from, to, night] of [[DOOR, PRISON, 0], [PRISON, WIDTH + 6, 1]]) {
      const mid = (from + to) / 2, w = to - from;
      prop(box(w, 12, 0.5), mat(night ? '#50539a' : '#b9606a', 0.9), mid, 6, -3.4);
      prop(box(w, 1.1, 0.25), mat(night ? '#2c2d62' : '#6d3550', 0.6), mid, 0.55, -3.05);
      prop(box(w, 0.12, 0.35), gold, mid, 1.15, -3.02);
      const cloth = [mat(night ? '#463a8c' : '#c93456', 0.95), mat(night ? '#2c2564' : '#9c2140', 0.95)];
      for (let x = from + 2.8; x < to - 1.4; x += 4.8) {
        prop(frame, mat(night ? '#8c86c0' : '#f3d49a', 0.5, 0.2), x, 1.5, -3.25);
        prop(glass, views[night], x, 1.7, -2.97);
        prop(box(0.07, 3.5, 0.06), marble, x, 3.4, -2.93);
        prop(box(1.9, 0.07, 0.06), marble, x, 3.2, -2.93);
        for (const side of [-1, 1]) {
          for (let f = 0; f < 3; f++) prop(cap(0.13, 3.6), cloth[f % 2], x + side * (1.15 + f * 0.17), 3.5, -2.85 + (f % 2) * 0.08);
          prop(torus(0.3, 0.06), gold, x + side * 1.32, 2.9, -2.81).rotation.x = Math.PI / 2;
        }
      }
      for (let x = from + 5.2; x < to - 0.5; x += 4.8) {     // columns and torches
        prop(cyl(0.3, 0.34, 7), marble, x, 3.5, -2.4);
        for (const y of [0.2, 6.6]) prop(box(0.9, 0.4, 0.9), gold, x, y, -2.4);
        prop(cyl(0.17, 0.09, 0.3), gold, x, 2.6, -1.95);
        const flame = prop(cone(0.13, 0.42), glowMat('#ffb12e'), x, 2.98, -1.95);
        torches.push({ x, flame, halo: glow(scene, x, 3.05, -1.75, 1.5, 0.55) });
      }
    }
  })();

  // ---------- things in the level ----------
  const doorway = group(scene, DOOR, 0, -0.9);
  (function () {
    for (const s of [-1, 1]) {
      prop(box(0.7, 5.2, 1), mat('#f7b8d2', 0.6), s * 1.55, 2.6, 0, doorway);
      prop(cone(0.62, 1.4), mat('#8f6fe0', 0.45), s * 1.55, 5.9, 0, doorway);
    }
    prop(box(3.8, 0.75, 1.1), gold, 0, 4.9, 0, doorway);
    prop(starGeo(0.35), mat('#fff27a', 0.2, 0.6, { emissive: '#8a7a10' }), 0, 4.9, 0.65, doorway);
  })();
  // two door leaves that swing inwards, away from the players
  const leaves = [-1, 1].map((s) => {
    const hinge = group(doorway, s * 1.2, 0, -0.35);
    prop(box(1.2, 4.5, 0.18), mat('#a85a2e', 0.75), -s * 0.6, 2.25, 0, hinge);
    for (const y of [1, 3.4]) prop(box(1.2, 0.18, 0.22), gold, -s * 0.6, y, 0, hinge);
    return hinge;
  });

  const cupboardDoor = group(scene, X(LEVEL.cupboard), 0, -2.2);
  prop(box(1.7, 2.8, 0.25), gold, 0, 1.4, -0.1, cupboardDoor);
  prop(box(1.45, 2.65, 0.3), mat('#a85a2e', 0.75), 0, 1.32, 0, cupboardDoor);
  prop(sph(0.11), gold, 0.48, 1.3, 0.2, cupboardDoor);
  sign(cupboardDoor, 'PRISON?', 0, 3.35, 0.2, 2, '#fff8e0', '#3b2a52');

  const starMat = mat('#ffd23f', 0.2, 0.6, { emissive: '#a86a00', emissiveIntensity: 0.6 });
  const stars = LEVEL.stars.map(() => {
    const g = group(scene);
    add(g, starGeo(0.34), starMat);
    glow(g, 0, 0, -0.1, 1.4, 0.45);
    return g;
  });

  const jellies = LEVEL.jellies.map((j) => {
    const m = add(scene, dome(0.62, 0.5), mat('#e058cc', 0.08, 0.1, { transparent: true, opacity: 0.86 }), X(j), 0, 0.3);
    for (const s of [-1, 1]) add(m, sph(0.07), mat('#150a1c', 0.15), s * 0.2, 0.33, 0.52);
    return m;
  });

  const gate = group(scene, X(LEVEL.gate), 0, 0);
  gate.rotation.y = 0.5;   // angled, so the bars can be seen
  const steel = mat('#8d86a8', 0.35, 0.8);
  for (let i = 0; i < 7; i++) {
    add(gate, cyl(0.09, 0.09, 4.6), steel, 0.35, 2.4, -2.1 + i * 0.7);
    add(gate, cone(0.13, 0.3), steel, 0.35, 0.12, -2.1 + i * 0.7).rotation.x = Math.PI;
  }
  for (const y of [1.7, 3.9]) add(gate, box(0.22, 0.2, 4.8), steel, 0.35, y, 0);
  for (const z of [-2.7, 2.5]) prop(box(0.8, 5.4, 0.6), mat('#c88a4a', 0.6), X(LEVEL.gate) + 0.35, 2.7, z === 2.5 ? -2.9 : z);

  const cell = group(scene, X(LEVEL.cell), 0, -0.4);
  const stone = mat('#8c86c0', 0.8);
  prop(box(3.4, 3.6, 0.3), mat('#2a2450', 0.9), 0.3, 1.8, -1.1, cell);
  for (const x of [-1.5, 2.1]) prop(box(0.45, 3.7, 1.6), stone, x, 1.85, -0.4, cell);
  prop(box(4.1, 0.5, 1.8), stone, 0.3, 3.9, -0.4, cell);
  sign(cell, 'PRISON', 0.3, 4.55, 0.4, 2.3, '#5a4fa0', '#ffffff');
  const bars = [];
  for (let i = 0; i < 9; i++) bars.push(add(cell, cyl(0.055, 0.055, 3.4), mat('#dfe3ee', 0.25, 0.85), -1.17 + i * 0.37, 1.7, 0.85));
  const lock = group(cell, -1.25, 1.5, 1);
  add(lock, box(0.38, 0.32, 0.14), gold);
  add(lock, torus(0.13, 0.04, Math.PI), gold, 0, 0.16);
  const lockGlow = glow(lock, 0, 0.05, 0.1, 1.3, 0.8);

  // ---------- the cast ----------
  function actor(name, kind, scale = 1) {
    const r = CAST.build(name, kind);
    r.root.scale.setScalar(scale);
    scene.add(r.root);
    return r;
  }
  const lulu = actor('lulu'), shado = actor('shado'), bonic = actor('bonic'), edwin = actor('edwin'),
    shimmer = actor('shimmer', 0, 1.05), striker = actor('striker');
  const clankers = LEVEL.clankers.map((_, i) => actor('clanker', i));
  const dizzy = (n) => Array.from({ length: n }, () => add(scene, starGeo(0.15), starMat));
  const strikerStars = dizzy(3), shimmerStars = dizzy(3);

  const shield = add(scene, sph(1.35), mat('#9fdcff', 0.05, 0.2, { transparent: true, opacity: 0.28, depthWrite: false }));
  shield.castShadow = false;
  const hp = Array.from({ length: LEVEL.boss.hits }, () => add(scene, starGeo(0.22), starMat));
  const hpLost = mat('#6d6890', 0.6);
  const pool = (n, make) => Array.from({ length: n }, () => { const m = make(); m.visible = false; return m; });
  const bubbles = pool(6, () => add(scene, sph(0.4), mat('#b98cff', 0.05, 0.3, { transparent: true, opacity: 0.8 })));
  const shots = pool(6, () => { const g = group(scene); add(g, starGeo(0.28), starMat); glow(g, 0, 0, 0, 1.3); return g; });
  const sparks = pool(80, () => { const m = add(scene, starGeo(0.13), new T.MeshBasicMaterial()); m.castShadow = false; return m; });
  const shadowBlob = add(scene, new T.CircleGeometry(1, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.18, depthWrite: false }));
  shadowBlob.rotation.x = -Math.PI / 2;
  shadowBlob.castShadow = false;

  // a broom cupboard, built far away from the level
  const CUPBOARD = -60;
  (function () {
    const g = group(scene, CUPBOARD, 0, 0);
    prop(box(20, 0.4, 7), mat('#8a6244', 0.9), 0, -0.2, 0, g);
    prop(box(20, 11, 0.4), mat('#5a4030', 0.95), 0, 5, -3, g);
    prop(box(13, 0.2, 0.9), mat('#a8815c', 0.8), 0, 3.4, -2.5, g);
    for (let i = 0; i < 6; i++) {
      const broom = group(g, -5.5 + i * 2.2, 0, -2.2);
      prop(cyl(0.07, 0.07, 3.6), mat('#d9a566', 0.8), 0, 2.4, 0, broom);
      prop(cone(0.5, 1.1), mat('#f0d36a', 0.95), 0, 0.55, 0, broom);
      broom.rotation.z = (i % 2 ? 1 : -1) * 0.08;
    }
  })();

  // ---------- drawing a frame ----------
  let lastT = 0;
  const heroZ = 0.35;

  function place(r, x, y, z, opts) {
    r.root.visible = true;
    r.root.position.set(x, y, z);
    CAST.pose(r, opts);
  }

  function orbit(list, x, y, z, t, on) {
    list.forEach((m, i) => {
      m.visible = on;
      m.position.set(x + Math.cos(t * 3 + i * 2.1) * 0.7, y + Math.sin(t * 3 + i * 2.1) * 0.12, z + Math.sin(t * 3 + i * 2.1) * 0.5);
      m.rotation.y = t * 4;
    });
  }

  function aim(cx, dist = 12.8, height = 4.4, look = 2.35) {
    camera.position.set(cx, height, dist);
    camera.lookAt(cx, look, 0);
    sun.position.set(cx - 5, 10, 8);
    sun.target.position.set(cx, 0, 0);
  }

  function render(s, view) {
    const t = s.t, dt = Math.max(0, Math.min(0.05, t - lastT));
    lastT = t;
    const p = s.p, playing = s.mode !== 'title' && s.mode !== 'intro';
    const inCupboard = playing && s.cupboard > 0;
    let camX = X(s.cam) + 8;

    for (const r of [lulu, shado, bonic, shimmer]) r.root.visible = false;
    shield.visible = false;
    for (const m of [...hp, ...bubbles, ...shots, ...sparks, ...strikerStars, ...shimmerStars]) m.visible = false;
    shadowBlob.visible = false;

    // level props
    const swing = (s.door || 0) * 1.9;
    leaves[0].rotation.y = swing;
    leaves[1].rotation.y = -swing;
    stars.forEach((m, i) => {
      const st = s.stars[i];
      m.visible = !st.got;
      m.position.set(X(st.x), Y(st.y) + 0.4 + Math.sin(t * 3 + st.x) * 0.08, heroZ);
      m.rotation.y = t * 2 + i;
    });
    jellies.forEach((m) => { const w = Math.sin(t * 5) * 0.1; m.scale.set(1 + w, 1 - w, 1 + w); });
    gate.position.y = s.gate * 4.3;
    bars.forEach((b, i) => {
      b.position.x = -1.17 + i * 0.37 + (i < 5 ? -1 : 1) * s.cellOpen * 1.5;
      b.visible = s.cellOpen < 0.95;
    });
    lock.visible = s.cellOpen === 0;
    lockGlow.scale.setScalar(1.2 + Math.sin(t * 4) * 0.25);

    place(edwin, X(LEVEL.edwin), 0, -1.7, { t, turn: 0.25 });
    s.clankers.forEach((k, i) => place(clankers[i], X(k.x), 0, 0.1, { t, walk: (t * k.speed) / 9, moving: true, turn: k.dir * 1.2, dt }));

    const down = s.striker === 'dizzy';
    const sx = X(LEVEL.gate) - (down ? 1.1 : 0.95);
    place(striker, sx, down ? -0.45 : 0, down ? -1.3 : -0.35, { t, turn: -0.75 });
    striker.root.rotation.z = down ? 0.14 : 0;
    orbit(strikerStars, sx, 3.5, -1.2, t, down);

    // Bonic in the cell, and Shimmer during the showdown
    const happy = s.cellOpen > 0.9;
    const hop = happy ? Math.abs(Math.sin(t * 7)) * 0.5 : 0;
    place(bonic, X(LEVEL.cell) + (happy ? -0.9 : 0.3), hop, happy ? heroZ : -0.4, { t, cheer: happy, turn: -0.35 });

    const b = s.boss, beaten = b.state === 'beaten';
    const bx = X(b.x);
    place(shimmer, bx + (b.flinch > 0 ? Math.sin(t * 50) * 0.09 : 0), beaten ? -0.25 : 0, beaten ? -0.5 : 0.2,
      { t, turn: beaten ? -0.4 : -0.85, cheer: false });
    shimmer.root.rotation.z = beaten ? 0.16 : 0;
    CAST.damage(shimmer, b.hits);
    orbit(shimmerStars, bx, 2.9, -0.4, t, beaten);
    if (b.state === 'fight') {
      shield.visible = !view.shieldDown;
      shield.position.set(bx, 1.35, 0.2);
      shield.scale.setScalar(1 + Math.sin(t * 6) * 0.02);
      hp.forEach((m, i) => {
        m.visible = true;
        m.material = i < LEVEL.boss.hits - b.hits ? starMat : hpLost;
        m.position.set(bx + (i - (hp.length - 1) / 2) * 0.55, 3.55, 0.3);
      });
    }
    b.bubbles.slice(0, bubbles.length).forEach((q, i) => {
      bubbles[i].visible = true;
      bubbles[i].position.set(X(q.x), 0.42, heroZ);
      bubbles[i].rotation.y = t * 3;
    });
    b.shots.slice(0, shots.length).forEach((q, i) => {
      shots[i].visible = true;
      shots[i].position.set(X(q.x), Y(q.y), heroZ);
      shots[i].rotation.z = t * 9;
    });
    s.sparks.slice(0, sparks.length).forEach((k, i) => {
      const m = sparks[i];
      m.visible = true;
      m.position.set(X(k.x), Y(k.y), heroZ + 0.3);
      m.scale.setScalar(0.4 + k.life * 1.6);
      m.material.color.set(k.col.startsWith('rgba') ? '#ffffff' : k.col);
    });

    // Lulu and Shado
    const moving = view.keys.left !== view.keys.right;
    const won = s.mode === 'rescue' || s.mode === 'won';
    if (s.mode === 'title') {
      camX = 8;
      place(lulu, camX - 5.2, 0, 1.2, { t, turn: 0.4 });
      place(shado, camX - 3.4, 0, 0.8, { t, turn: 0.45 });
      place(bonic, camX + 4.6, 0, 1.2, { t, turn: -0.45 });
    } else if (s.mode === 'intro') {
      camX = 8;
      const bix = Math.min(7, -0.7 + s.modeTime * 5.4);
      place(bonic, bix, 0, heroZ, { t, walk: t * 22, moving: bix < 7, turn: bix < 7 ? 1.2 : 0.5, dt });
      if (s.caught) {
        place(shimmer, 10.4, 0, 0.2, { t, turn: -0.8 });
        CAST.damage(shimmer, 0);
        shield.visible = true;
        shield.position.set(7, 1.1, heroZ);
        shield.scale.setScalar(0.95);
      }
      if (view.captionId === 'intro4' || view.captionId === 'intro5') {
        place(lulu, 2.8, 0, heroZ + 0.4, { t, turn: 0.8 });
        place(shado, 1.3, 0, heroZ, { t, turn: 0.8 });
      }
    } else if (inCupboard) {
      camX = CUPBOARD;
      place(lulu, CUPBOARD - 1.1, 0, 0.5, { t, turn: 0.35 });
      place(shado, CUPBOARD + 1.1, 0, 0.5, { t, turn: -0.35 });
    } else {
      let lx = X(p.x), ly = Math.max(-4, Y(p.y));
      const turn = moving ? p.face * 1.15 : p.face * 0.55;
      if (s.mode === 'team') {
        const k = Math.min(1, s.modeTime / 1.2), back = Math.max(0, Math.min(1, s.modeTime - 1.5));
        const dash = lx + (X(LEVEL.gate - 130) - lx) * k * (1 - back);
        place(shado, dash, 0, heroZ, { t, walk: t * 16, moving: s.modeTime < 2.5, turn: 1.2, dt });
        place(lulu, lx, 0, heroZ + 0.4, { t, cheer: true, turn: 0.6, dt });
        if (s.modeTime < 2.2) sparks.slice(40).forEach((m, i) => {
          const a = i * 0.9, r = s.modeTime * 2.2;
          m.visible = true;
          m.position.set(X(LEVEL.gate - 60) + Math.cos(a) * r, 1.7 + Math.sin(a) * r, 0.4);
          m.scale.setScalar(1.4);
          m.material.color.set(['#ff5d8f', '#ffd23f', '#2ee6d6'][i % 3]);
        });
      } else {
        const hopping = won && s.modeTime > 1.4 ? Math.abs(Math.sin(t * 6)) * 0.45 : 0;
        const air = !won && !p.ground;
        place(lulu, lx, won ? hopping : ly, heroZ, { t, walk: p.step, moving: moving && !air, air, cheer: won, turn: won ? 0.6 : turn, dt });
        lulu.root.visible = !(p.hurt > 0 && Math.floor(t * 12) % 2);
        const f = s.trail[0];
        const far = f && Math.abs(f.x - p.x) > 70;
        const px = far ? f.x : p.x - p.face * 80;
        const overGap = LEVEL.gaps.some(([a, c]) => px > a && px < c);
        const sy = won ? hopping * 0.7 : far ? Y(f.y) : overGap ? Y(p.y) + 0.5 : Y(p.y);
        place(shado, X(px), Math.max(-4, sy), heroZ - 0.35,
          { t, walk: f ? f.step : 0, moving, air: !won && sy > 0.1, cheer: won, turn: won ? 0.5 : turn, dt });
        if (!LEVEL.gaps.some(([a, c]) => p.x > a && p.x < c) && !p.ground) {
          shadowBlob.visible = true;
          shadowBlob.position.set(lx, 0.07, heroZ);
          shadowBlob.scale.setScalar(Math.max(0.15, 0.5 - ly * 0.1));
        }
      }
    }

    // mood: sky, light and lamps follow the camera
    const outdoors = camX < DOOR + 1, prison = camX > PRISON - 2 && !inCupboard;
    scene.background = outdoors && !inCupboard ? skies.day : prison ? skies.prison : skies.hall;
    hemi.intensity = prison ? 1.0 : 1.2;
    sun.color.set(prison ? '#c9d2ff' : '#ffe2b0');
    const near = torches.filter((q) => Math.abs(q.x - camX) < 12).sort((m, n) => Math.abs(m.x - camX) - Math.abs(n.x - camX));
    lamps.forEach((l, i) => {
      const q = near[i];
      l.visible = !!q && !inCupboard;
      if (q) l.position.set(q.x, 3.1, -1.4);
    });
    torches.forEach((q, i) => {
      const f = 1 + Math.sin(t * 13 + i * 2) * 0.14;
      q.flame.scale.set(1, f, 1);
      q.halo.scale.setScalar(1.5 * f);
    });

    if (inCupboard) aim(camX, 10.5, 3.4, 2);
    else aim(camX);
    renderer.render(scene, camera);
  }

  function resize() {
    const w = canvas.clientWidth || 960, h = canvas.clientHeight || 540;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  // Head-and-shoulders pictures for the speech captions, taken from the 3D models.
  function portraits(names) {
    const out = {};
    const studio = new T.Scene();
    studio.add(new T.HemisphereLight('#ffffff', '#6a4a80', 1.6));
    const key = new T.DirectionalLight('#ffffff', 1.6);
    key.position.set(2, 3, 4);
    studio.add(key);
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 30);
    const FRAME = { lulu: [1.72, 2.5], shado: [1.9, 2.5], bonic: [1.58, 2.9], shimmer: [1.95, 2.8], edwin: [2.12, 2.4], striker: [2.45, 3.6], clanker: [1.28, 2.6] };
    renderer.setPixelRatio(1);
    renderer.setSize(128, 128, false);
    renderer.setClearColor('#e8f4ff', 1);
    for (const name of names) {
      const r = CAST.build(name, 0);
      if (name === 'shimmer') CAST.damage(r, 0);
      r.root.rotation.y = 0.35;
      studio.add(r.root);
      const [y, d] = FRAME[name];
      cam.position.set(0, y, d);
      cam.lookAt(0, y, 0);
      renderer.render(studio, cam);
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      cv.getContext('2d').drawImage(canvas, 0, 0, 128, 128);
      out[name] = cv;
      studio.remove(r.root);
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    resize();
    return out;
  }

  addEventListener('resize', resize);
  window.WORLD = { render, resize, portraits, U };
})();
