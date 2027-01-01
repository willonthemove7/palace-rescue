/* 3D trial: one palace room with Lulu. Separate from the main game.
   Units are roughly metres; the floor is y = 0 and Lulu walks along x. */
(function () {
  const T = THREE;
  const renderer = new T.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new T.Scene();
  scene.background = new T.Color('#2a1838');
  scene.fog = new T.Fog('#2a1838', 18, 34);
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 100);

  const mat = (color, roughness = 0.7, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  function mesh(geometry, material, x = 0, y = 0, z = 0, parent = scene) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const sphere = (r) => new T.SphereGeometry(r, 32, 24);
  const capsule = (r, len) => new T.CapsuleGeometry(r, len, 8, 20);

  function texture(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // ---------- light ----------
  scene.add(new T.HemisphereLight('#fff1dc', '#4a2a60', 1.1));
  const sun = new T.DirectionalLight('#ffe2b0', 2.2);
  sun.position.set(-5, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 10, bottom: -4 });
  scene.add(sun, sun.target);

  // ---------- room ----------
  const tiles = texture(256, 256, (c) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = (i + j) % 2 ? '#e9dcc8' : '#8d5a86';
      c.fillRect(i * 64, j * 64, 64, 64);
    }
  });
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping;
  tiles.repeat.set(12, 3);
  mesh(new T.BoxGeometry(30, 0.6, 7), mat('#ffffff', 0.25, 0.05, { map: tiles }), 0, -0.3, 0);
  mesh(new T.BoxGeometry(30, 0.04, 1.8), mat('#a8213f', 0.95), 0, 0.02, 0.3);
  for (const z of [-0.62, 1.22]) mesh(new T.BoxGeometry(30, 0.05, 0.09), mat('#f0b93a', 0.3, 0.8), 0, 0.03, z);

  mesh(new T.BoxGeometry(30, 10, 0.5), mat('#b9606a', 0.9), 0, 5, -3.4);
  mesh(new T.BoxGeometry(30, 1.1, 0.25), mat('#6d3550', 0.6), 0, 0.55, -3.05);
  mesh(new T.BoxGeometry(30, 0.12, 0.35), mat('#f0b93a', 0.3, 0.8), 0, 1.15, -3.02);

  const view = texture(256, 384, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#4d9cf0'); g.addColorStop(1, '#fde3c0');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff';
    for (const [x, y, r] of [[60, 80, 26], [92, 70, 34], [128, 84, 24], [190, 150, 22], [215, 142, 28]]) {
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    c.fillStyle = '#5fae6c';
    for (const [x, r] of [[40, 90], [170, 120], [260, 80]]) { c.beginPath(); c.arc(x, h + 20, r, 0, 7); c.fill(); }
  });

  function arch(w, h) {
    const s = new T.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    s.lineTo(-w / 2, 0);
    return s;
  }
  for (let x = -12; x <= 12; x += 4.8) {
    mesh(new T.ExtrudeGeometry(arch(2.3, 4), { depth: 0.2, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 }),
      mat('#f3d49a', 0.5, 0.2), x, 1.5, -3.25);
    const glass = new T.ShapeGeometry(arch(1.9, 3.6), 24);
    const uv = glass.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.9 + 0.5, uv.getY(i) / 3.6);
    mesh(glass, new T.MeshBasicMaterial({ map: view, toneMapped: false }), x, 1.7, -2.97);
    mesh(new T.BoxGeometry(0.07, 3.5, 0.06), mat('#fff3d8'), x, 3.4, -2.93);
    mesh(new T.BoxGeometry(1.9, 0.07, 0.06), mat('#fff3d8'), x, 3.2, -2.93);
    for (const side of [-1, 1]) {            // curtains as folds of cloth
      for (let f = 0; f < 3; f++) {
        mesh(capsule(0.13, 3.6), mat(f % 2 ? '#9c2140' : '#c93456', 0.95), x + side * (1.15 + f * 0.17), 3.5, -2.85 + (f % 2) * 0.08);
      }
      mesh(new T.TorusGeometry(0.3, 0.06, 10, 24), mat('#f0b93a', 0.3, 0.8), x + side * 1.32, 2.9, -2.81).rotation.x = Math.PI / 2;   // tie-back
    }
  }

  const flames = [];
  const gold = mat('#f0b93a', 0.28, 0.85);
  const marble = mat('#f4e4d2', 0.22, 0.05);
  for (let x = -9.6; x <= 9.6; x += 4.8) {
    mesh(new T.CylinderGeometry(0.3, 0.34, 6, 24), marble, x, 3, -2.4);
    for (const y of [0.2, 5.9]) mesh(new T.BoxGeometry(0.9, 0.4, 0.9), gold, x, y, -2.4);
    mesh(new T.CylinderGeometry(0.17, 0.09, 0.3, 16), gold, x, 2.6, -1.95);
    const flame = mesh(new T.ConeGeometry(0.13, 0.42, 16), new T.MeshBasicMaterial({ color: '#ffb12e' }), x, 2.98, -1.95);
    flame.castShadow = false;
    const light = new T.PointLight('#ff9a3c', 5, 6, 1.6);
    light.position.set(x, 3.1, -1.6);
    scene.add(light);
    flames.push({ flame, light });
  }

  // ---------- Lulu, an original character built from simple shapes ----------
  const skin = mat('#c98f5c', 0.6), hair = mat('#33190f', 0.85), jacket = mat('#ffc727', 0.55),
    jeans = mat('#3473a8', 0.8), shoe = mat('#e8475f', 0.4), white = mat('#ffffff', 0.3),
    iris = mat('#6b3a14', 0.2), black = mat('#160b1e', 0.15), pink = mat('#ff5d8f', 0.45);

  const lulu = new T.Group(), body = new T.Group();
  lulu.add(body); scene.add(lulu);

  function limb(x, y, length, radius, material, end, endMaterial) {
    const pivot = new T.Group();
    pivot.position.set(x, y, 0);
    body.add(pivot);
    mesh(capsule(radius, length), material, 0, -length / 2, 0, pivot);
    const tip = mesh(sphere(end), endMaterial, 0, -length - radius * 0.6, 0, pivot);
    return { pivot, tip };
  }
  // She is modelled facing +z, so legs swing around x and sit apart on x.
  const legs = [-1, 1].map((s) => {
    const leg = limb(s * 0.14, 0.62, 0.44, 0.11, jeans, 0.14, shoe);
    leg.tip.scale.set(1, 0.7, 1.45);
    leg.tip.position.z = 0.06;
    return leg.pivot;
  });
  mesh(new T.CylinderGeometry(0.22, 0.34, 0.62, 28), jacket, 0, 0.9, 0, body);
  mesh(sphere(0.23), jacket, 0, 1.18, 0, body).scale.set(1, 0.7, 0.9);
  const arms = [-1, 1].map((s) => {
    const arm = limb(s * 0.31, 1.18, 0.36, 0.08, jacket, 0.095, skin);
    arm.pivot.rotation.z = s * 0.22;
    return arm.pivot;
  });
  mesh(new T.TorusGeometry(0.31, 0.03, 8, 32), mat('#8f2f52'), 0, 0.98, 0, body).rotation.set(1.25, 0.65, 0);
  mesh(new T.BoxGeometry(0.16, 0.24, 0.28), pink, 0.38, 0.72, 0.03, body);

  const head = new T.Group();
  head.position.y = 1.66;
  body.add(head);
  mesh(sphere(0.43), skin, 0, 0, 0, head);
  // hair: a cap over the top and back, two puffs and a band
  const cap = mesh(new T.SphereGeometry(0.46, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, -0.03, head);
  cap.rotation.x = -0.45;
  for (const s of [-1, 1]) mesh(sphere(0.23), hair, s * 0.36, 0.36, -0.1, head);
  mesh(new T.TorusGeometry(0.4, 0.045, 10, 40, Math.PI), pink, 0, 0.1, 0.12, head).rotation.x = -0.35;
  const eyes = [-1, 1].map((s) => {
    const eye = new T.Group();
    eye.position.set(s * 0.155, 0, 0.37);
    head.add(eye);
    mesh(sphere(0.11), white, 0, 0, 0, eye).scale.set(1, 1.15, 0.6);
    mesh(sphere(0.065), iris, 0, -0.005, 0.055, eye).scale.z = 0.5;
    mesh(sphere(0.038), black, 0, -0.005, 0.085, eye).scale.z = 0.5;
    mesh(sphere(0.018), new T.MeshBasicMaterial({ color: '#fff' }), 0.025, 0.028, 0.105, eye);
    mesh(new T.TorusGeometry(0.09, 0.016, 8, 16, Math.PI * 0.7), hair, 0, 0.09, 0.04, eye).rotation.z = Math.PI * 0.15;
    return eye;
  });
  mesh(sphere(0.045), skin, 0, -0.1, 0.43, head);
  mesh(new T.TorusGeometry(0.1, 0.022, 8, 20, Math.PI), mat('#8a2a40'), 0, -0.17, 0.39, head).rotation.z = Math.PI;
  for (const s of [-1, 1]) mesh(sphere(0.07), mat('#e4736e', 0.7), s * 0.26, -0.13, 0.31, head).scale.z = 0.3;

  // ---------- stars and a wobbly jelly ----------
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.14 : 0.3;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new T.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04 });
  starGeo.center();
  const starMat = mat('#ffd23f', 0.2, 0.6, { emissive: '#a86a00', emissiveIntensity: 0.6 });
  const stars = [[-5, 1], [-2.6, 1], [0, 2.3], [3.2, 1], [6, 1.6]].map(([x, y]) => mesh(starGeo, starMat, x, y, 0.2));

  const jelly = mesh(new T.SphereGeometry(0.55, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    mat('#d455c8', 0.08, 0.1, { transparent: true, opacity: 0.85 }), 1.6, 0, 0.2);
  for (const s of [-1, 1]) mesh(sphere(0.06), black, s * 0.17, 0.3, 0.46, jelly);

  // ---------- play ----------
  const state = { x: -7, y: 0, vy: 0, face: 1, walk: 0, t: 0, count: 0, bounce: 0 };
  const keys = { left: false, right: false };
  const jump = () => { if (state.y === 0) state.vy = 6.6; };

  function update(dt) {
    state.t += dt;
    let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    state.bounce -= dt;
    if (state.bounce > 0) dir = 0;
    if (dir) state.face = dir;
    state.x += dir * 3.2 * dt + (state.bounce > 0 ? state.pushed * 3 * dt : 0);
    state.x = Math.max(-9, Math.min(9, state.x));
    state.vy -= 16 * dt;
    state.y = Math.max(0, state.y + state.vy * dt);
    if (state.y === 0) state.vy = 0;
    const toJelly = state.x - jelly.position.x;
    if (Math.abs(toJelly) < 0.6 && state.y < 0.45 && state.bounce <= 0) {
      state.bounce = 0.35; state.pushed = toJelly < 0 ? -1 : 1; state.vy = 3.5;
    }
    for (const s of stars) {
      if (s.visible && Math.abs(s.position.x - state.x) < 0.5 && Math.abs(s.position.y - (state.y + 1.1)) < 0.9) {
        s.visible = false;
        state.count++;
        document.getElementById('count').textContent = state.count;
        if (state.count === stars.length) document.getElementById('info').textContent = 'You got all the stars! ⭐';
      }
    }

    // pose
    const air = state.y > 0.02;
    if (dir && !air) state.walk += dt * 10;
    const swing = dir && !air ? Math.sin(state.walk) : 0;
    legs[0].rotation.x = air ? -0.7 : swing * 0.8;
    legs[1].rotation.x = air ? 0.35 : -swing * 0.8;
    arms[0].rotation.x = air ? -2.4 : -swing * 0.9;
    arms[1].rotation.x = air ? -2.4 : swing * 0.9;
    body.position.y = dir && !air ? Math.abs(Math.cos(state.walk)) * 0.07 : Math.sin(state.t * 2.4) * 0.012;
    head.rotation.z = Math.sin(state.t * 1.7) * 0.04;
    const blink = state.t % 3.5 < 0.12 ? 0.1 : 1;
    eyes.forEach((e) => { e.scale.y = blink; });
    lulu.position.set(state.x, state.y, 0.3);
    // turn towards the walking direction but keep her face visible
    const turn = (dir ? state.face * 1.15 : state.face * 0.5);
    lulu.rotation.y += (turn - lulu.rotation.y) * Math.min(1, dt * 10);

    stars.forEach((s, i) => { s.rotation.y = state.t * 2 + i; });
    const wobble = Math.sin(state.t * 5) * 0.08;
    jelly.scale.set(1 + wobble, 1 - wobble, 1 + wobble);
    flames.forEach(({ flame, light }, i) => {
      const f = 1 + Math.sin(state.t * 13 + i * 2) * 0.14;
      flame.scale.set(1, f, 1);
      light.intensity = 5 * f;
    });

    const camX = Math.max(-6, Math.min(6, state.x + state.face * 0.8));
    camera.position.x += (camX - camera.position.x) * Math.min(1, dt * 3);
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    // pull back on narrow screens so about the same width of room is visible
    camera.position.z = Math.max(7, 11.5 / camera.aspect);
    camera.position.y = 2.7;
    camera.rotation.x = -Math.atan(1.2 / camera.position.z);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  camera.position.x = -6;

  function hold(id, down, up) {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('down'); down(); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(type, () => { el.classList.remove('down'); if (up) up(); });
    }
  }
  hold('left', () => { keys.left = true; }, () => { keys.left = false; });
  hold('right', () => { keys.right = true; }, () => { keys.right = false; });
  hold('jump', jump);
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); if (!e.repeat) jump(); }
  });
  addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
  addEventListener('blur', () => { keys.left = keys.right = false; });

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    update(Math.min(0.033, (now - last) / 1000));
    last = now;
    renderer.render(scene, camera);
  });

  // For testing without waiting for animation frames.
  window.__trial = {
    state, keys, jump,
    advance(seconds) { for (let i = 0; i < seconds * 60; i++) update(1 / 60); renderer.render(scene, camera); }
  };
})();
