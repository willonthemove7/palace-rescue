/* The original cast, built in 3D from simple shapes. Every character stands on
   y = 0 and faces +z. build(name) returns a rig that pose() can animate. */
(function () {
  const T = THREE;
  const cache = new Map();
  const once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

  const mat = (color, roughness = 0.65, metalness = 0, extra) =>
    once(`m${color}|${roughness}|${metalness}|${JSON.stringify(extra || '')}`,
      () => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
  const glowMat = (color) => once('g' + color, () => new T.MeshBasicMaterial({ color }));
  const sph = (r) => once('s' + r, () => new T.SphereGeometry(r, 24, 18));
  const cap = (r, l) => once(`c${r}|${l}`, () => new T.CapsuleGeometry(r, l, 6, 16));
  const cyl = (a, b, h) => once(`y${a}|${b}|${h}`, () => new T.CylinderGeometry(a, b, h, 24));
  const cone = (r, h, s = 24) => once(`n${r}|${h}|${s}`, () => new T.ConeGeometry(r, h, s));
  const box = (w, h, d) => once(`b${w}|${h}|${d}`, () => new T.BoxGeometry(w, h, d));
  const torus = (r, t, arc = Math.PI * 2) => once(`t${r}|${t}|${arc}`, () => new T.TorusGeometry(r, t, 10, 32, arc));
  const dome = (r, part) => once(`d${r}|${part}`, () => new T.SphereGeometry(r, 24, 18, 0, Math.PI * 2, 0, Math.PI * part));
  const starGeo = (r) => once('star' + r, () => {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.48 : r;
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    }
    const g = new T.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelSize: r * 0.1, bevelThickness: r * 0.12, bevelSegments: 2 });
    g.center();
    return g;
  });

  function add(parent, geometry, material, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  // A swinging arm or leg hanging from a pivot.
  function limb(parent, x, y, len, r, material, endR, endMat) {
    const pivot = group(parent, x, y, 0);
    add(pivot, cap(r, len), material, 0, -len / 2, 0);
    const tip = add(pivot, sph(endR), endMat, 0, -len - r * 0.6, 0);
    return { pivot, tip };
  }

  function eye(head, x, y, z, r, irisColour, lid) {
    const e = group(head, x, y, z);
    add(e, sph(r), mat('#ffffff', 0.3)).scale.set(1, 1.15, 0.6);
    add(e, sph(r * 0.6), mat(irisColour, 0.2), 0, 0, r * 0.45).scale.z = 0.5;
    add(e, sph(r * 0.34), mat('#150a1c', 0.15), 0, 0, r * 0.72).scale.z = 0.5;
    add(e, sph(r * 0.16), glowMat('#ffffff'), r * 0.22, r * 0.25, r * 0.95);
    if (lid) add(e, dome(r * 1.12, 0.36), lid, 0, r * 0.12, 0).scale.set(1, 1.15, 0.75);
    return e;
  }

  function rig(build) {
    const root = new T.Group(), body = group(root);
    const r = { root, body, legs: [], arms: [], eyes: [], head: null, parts: {} };
    build(r, body);
    return r;
  }

  function standardLegs(r, body, { x, hip, len, radius, material, shoe, foot }) {
    for (const s of [-1, 1]) {
      const leg = limb(body, s * x, hip, len, radius, material, foot, shoe);
      leg.tip.scale.set(1, 0.7, 1.45);
      leg.tip.position.z = foot * 0.4;
      r.legs.push(leg.pivot);
    }
  }
  function standardArms(r, body, { x, y, len, radius, material, hand, handR, spread = 0.22 }) {
    for (const s of [-1, 1]) {
      const arm = limb(body, s * x, y, len, radius, material, handR, hand);
      arm.pivot.rotation.z = s * spread;
      r.arms.push(arm.pivot);
    }
  }

  function animated(name, dress) {
    return rig((r, body) => {
      const kit = r.kit = KIT.build(name);
      body.add(kit.model);
      dress(r, kit);
      kit.settle();
    });
  }

  const BUILD = {
    // Lulu, Shado, Shimmer and Striker are animated KayKit models with our own details added.
    lulu: () => animated('lulu', (r, kit) => {
      const head = kit.pin('head');
      const hair = mat('#33190f', 0.85), pink = mat('#ff5d8f', 0.45);
      for (const s of [-1, 1]) {
        const bun = group(head, s * 0.46, 2.06, -0.08);
        add(bun, sph(0.23), hair);
        add(bun, torus(0.15, 0.045), pink, -s * 0.14, -0.1, 0).rotation.set(Math.PI / 2, s * 0.6, 0);
      }
      // A friendlier face than the model's own: raised brows, a smile, rosy cheeks and eye shine.
      for (const s of [-1, 1]) {
        add(head, torus(0.09, 0.018, Math.PI * 0.6), hair, s * 0.19, 1.67, 0.455).rotation.z = Math.PI * 0.2;
        add(head, sph(0.07), mat('#d9685f', 0.7), s * 0.27, 1.45, 0.385).scale.set(1, 0.75, 0.3);
        add(head, sph(0.022), glowMat('#ffffff'), s * 0.195 + 0.025, 1.635, 0.452);
      }
      add(head, sph(0.085), mat('#b97a4c', 0.6), 0, 1.37, 0.4).scale.set(1.25, 0.75, 0.55);   // covers the frown
      add(head, torus(0.095, 0.022, Math.PI), mat('#8a2a40'), 0, 1.4, 0.455).rotation.z = Math.PI;
    }),

    shado: () => animated('shado', (r, kit) => {
      const head = kit.pin('head'), chest = kit.pin('chest');
      for (const s of [-1, 1]) add(head, sph(0.035), glowMat('#8dfff3'), s * 0.195, 1.6, 0.47);
      add(chest, box(0.05, 0.4, 0.03), glowMat('#2ee6d6'), 0, 0.95, 0.38);
    }),

    bonic: () => rig((r, b) => {
      const teal = mat('#17c3b0', 0.55), dark = mat('#0e948a', 0.6), cream = mat('#e8fff8', 0.6), yellow = mat('#ffd23f', 0.4);
      standardLegs(r, b, { x: 0.16, hip: 0.46, len: 0.26, radius: 0.12, material: teal, shoe: yellow, foot: 0.18 });
      add(b, sph(0.36), teal, 0, 0.72).scale.set(0.95, 1.1, 0.85);
      add(b, sph(0.26), cream, 0, 0.68, 0.14).scale.set(0.9, 1.15, 0.7);
      standardArms(r, b, { x: 0.34, y: 0.95, len: 0.28, radius: 0.085, material: dark, hand: cream, handR: 0.11, spread: 0.4 });
      const tail = add(b, cap(0.13, 0.55), dark, 0, 0.5, -0.48);
      tail.rotation.x = -1.05;
      tail.scale.set(1.4, 1, 0.55);
      add(b, torus(0.28, 0.08), yellow, 0, 1.08).rotation.x = Math.PI / 2;
      const scarf = r.parts.scarf = group(b, 0.08, 1.08, -0.28);
      add(scarf, box(0.2, 0.06, 0.4), yellow, 0, 0, -0.18);
      add(scarf, box(0.16, 0.06, 0.34), yellow, 0.08, 0.03, -0.5).rotation.y = -0.5;
      const head = r.head = group(b, 0, 1.52);
      add(head, sph(0.46), teal).scale.set(1.08, 0.98, 1);
      add(head, sph(0.25), cream, 0, -0.17, 0.27).scale.set(1.25, 0.85, 1);
      for (const s of [-1, 1]) {
        const ear = group(head, s * 0.34, 0.38, 0);
        ear.rotation.z = -s * 0.5;
        add(ear, cap(0.13, 0.2), teal, 0, 0.08).scale.z = 0.6;
        add(ear, cap(0.065, 0.14), mat('#ffb3c6'), 0, 0.08, 0.07).scale.z = 0.4;
        r.eyes.push(eye(head, s * 0.17, 0.04, 0.4, 0.13, '#2f7de0'));
        add(head, torus(0.13, 0.035), yellow, s * 0.15, 0.31, 0.34).rotation.x = -0.55;
        add(head, sph(0.11), mat('#aee6ff', 0.1, 0.3), s * 0.15, 0.31, 0.33).scale.set(1, 1, 0.4);
      }
      add(head, torus(0.45, 0.03, Math.PI), mat('#6a3d2a'), 0, 0.12, 0.08).rotation.x = -0.4;
      add(head, sph(0.075), mat('#150a1c', 0.15), 0, -0.07, 0.53).scale.set(1.2, 0.85, 1);
      add(head, torus(0.1, 0.022, Math.PI), mat('#7a1f3d'), 0, -0.2, 0.5).rotation.z = Math.PI;
    }),

    shimmer: () => animated('shimmer', (r, kit) => {
      const armour = mat('#eeeaff', 0.16, 0.5), purple = mat('#7a34b4', 0.8);
      const head = kit.pin('head'), chest = kit.pin('chest');
      add(chest, once('gem', () => new T.OctahedronGeometry(0.15)), mat('#ff4fc8', 0.1, 0.5), 0, 0.95, 0.38).scale.set(0.9, 1.3, 0.6);
      r.parts.pads = [['upperarm_l', 1], ['upperarm_r', -1]].map(([bone, s]) => {
        const pad = kit.pin(bone);
        add(pad, sph(0.2), armour, s * 0.43, 1.18).scale.set(1, 0.85, 1);
        return pad;
      });
      r.parts.helmet = kit.meshes.Helmet;
      const crest = r.parts.crest = group(head, 0, 2.6, 0);
      add(crest, cyl(0.025, 0.025, 0.22), armour, 0, -0.12);
      add(crest, starGeo(0.17), mat('#fff27a', 0.2, 0.6, { emissive: '#8a7a10' }), 0, 0.08);
      const hair = r.parts.hair = group(head);
      for (const [x, y, z] of [[0, 2.2, 0.05], [-0.27, 2.13, 0.08], [0.27, 2.13, 0.08], [0, 2.1, -0.22]]) {
        add(hair, sph(0.18), purple, x, y, z);
      }
      r.parts.damage = -1;
    }),

    edwin: () => rig((r, b) => {
      const coat = mat('#a8bd2e', 0.6), skin = mat('#f0bd90'), gold = mat('#ffd23f', 0.3, 0.7);
      standardLegs(r, b, { x: 0.11, hip: 0.92, len: 0.74, radius: 0.07, material: mat('#6d4586'), shoe: mat('#3b2748', 0.4), foot: 0.12 });
      add(b, cyl(0.16, 0.34, 0.8), coat, 0, 1.28);
      for (const y of [1.5, 1.3, 1.1]) add(b, sph(0.035), gold, 0, y, 0.16 + (1.5 - y) * 0.2);
      standardArms(r, b, { x: 0.24, y: 1.62, len: 0.48, radius: 0.06, material: coat, hand: skin, handR: 0.08 });
      const head = r.head = group(b, 0, 2.02);
      add(head, sph(0.28), skin).scale.set(0.95, 1.18, 0.95);
      add(head, cone(0.36, 0.34), mat('#d6492f'), 0, 0.36).rotation.z = 0.18;
      add(head, cap(0.04, 0.46), gold, -0.22, 0.56, -0.05).rotation.z = 0.7;
      for (const s of [-1, 1]) {
        r.eyes.push(eye(head, s * 0.1, 0.05, 0.25, 0.065, '#3d7a3d', skin));
        add(head, torus(0.09, 0.022, Math.PI * 1.1), mat('#4a2a18'), s * 0.09, -0.1, 0.28).rotation.z = s > 0 ? Math.PI : -0.3;
      }
      add(head, sph(0.08), mat('#d99a70'), 0, -0.04, 0.3).scale.set(0.8, 1, 1.3);
    }),

    striker: () => animated('striker', (r, kit) => {
      const head = kit.pin('head'), copper = mat('#f0924a', 0.32, 0.4);
      add(head, dome(0.53, 0.42), copper, 0, 1.72, -0.02);
      add(head, torus(0.51, 0.045), mat('#c06a2c', 0.4, 0.4), 0, 1.84, -0.02).rotation.x = Math.PI / 2;
      add(head, cone(0.12, 0.42), mat('#ffd23f', 0.3, 0.6), 0, 2.42, -0.02);
      add(kit.pin('chest'), sph(0.13), glowMat('#ffe27a'), 0, 0.95, 0.36).scale.z = 0.5;
      r.root.children[0].scale.setScalar(1.35);   // the biggest guard
    }),

    clanker: (kind = 0) => rig((r, b) => {
      const body = mat(['#8cc4e0', '#c4a8e0'][kind % 2], 0.35, 0.65), steel = mat('#dfe7ec', 0.3, 0.75), joint = mat('#6b7f8f', 0.4, 0.7);
      standardLegs(r, b, { x: 0.17, hip: 0.38, len: 0.18, radius: 0.08, material: joint, shoe: mat('#43535f', 0.5, 0.5), foot: 0.14 });
      add(b, box(0.68, 0.56, 0.5), body, 0, 0.68);
      add(b, sph(0.07), glowMat('#ffd23f'), -0.12, 0.68, 0.27);
      add(b, sph(0.07), glowMat('#ff6b5e'), 0.12, 0.68, 0.27);
      standardArms(r, b, { x: 0.42, y: 0.84, len: 0.26, radius: 0.06, material: joint, hand: steel, handR: 0.1, spread: 0.6 });
      const head = r.head = group(b, 0, 1.18);
      add(head, box(0.6, 0.42, 0.46), steel);
      for (const s of [-1, 1]) r.eyes.push(eye(head, s * 0.13, 0.03, 0.23, 0.1, '#3a8a5a'));
      add(head, box(0.2, 0.035, 0.02), joint, 0, -0.14, 0.24);
      if (kind % 2 === 0) add(head, cyl(0.25, 0.4, 0.42), mat('#f07c3c', 0.35, 0.6), 0, 0.4);
      else {
        add(head, cone(0.42, 0.34), mat('#6cc474', 0.35, 0.6), 0, 0.36);
        add(head, cyl(0.07, 0.07, 0.3), mat('#6cc474', 0.35, 0.6), 0, 0.62);
      }
    })
  };

  // walk: running phase. moving/air/cheer: which pose. turn: which way to face.
  function pose(r, { t, walk = 0, moving = false, air = false, cheer = false, turn = 0, dt = 0 }) {
    if (r.kit) {
      r.kit.animate(t, cheer ? 'Cheering' : air ? 'Jump_Idle' : moving ? 'Running_A' : 'Idle_A');
      r.root.rotation.y += (turn - r.root.rotation.y) * (dt ? Math.min(1, dt * 10) : 1);
      return;
    }
    const swing = moving && !air ? Math.sin(walk) : 0;
    if (r.legs.length) {
      r.legs[0].rotation.x = air ? -0.7 : swing * 0.85;
      r.legs[1].rotation.x = air ? 0.35 : -swing * 0.85;
    }
    const up = air || cheer;
    r.arms.forEach((a, i) => { a.rotation.x = up ? -2.5 : (i ? 1 : -1) * swing * 0.9; });
    r.body.position.y = moving && !air ? Math.abs(Math.cos(walk)) * 0.08 : Math.sin(t * 2.4 + r.root.id) * 0.012;
    if (r.head) r.head.rotation.z = Math.sin(t * 1.7 + r.root.id) * 0.04;
    const blink = (t + r.root.id * 0.37) % 3.5 < 0.12 ? 0.12 : 1;
    r.eyes.forEach((e) => { e.scale.y = blink; });
    if (r.parts.cape) r.parts.cape.rotation.x = (moving ? 0.55 : 0.08) + Math.sin(t * 5) * 0.06;
    if (r.parts.scarf) r.parts.scarf.rotation.set(Math.sin(t * 7) * 0.14, Math.sin(t * 5) * 0.25, 0);
    r.root.rotation.y += (turn - r.root.rotation.y) * (dt ? Math.min(1, dt * 10) : 1);
  }

  // Shimmer loses a piece of armour with every hit.
  function damage(r, n) {
    if (r.parts.damage === n) return;
    r.parts.damage = n;
    r.parts.crest.visible = n < 1;
    r.parts.pads.forEach((p) => { p.visible = n < 2; });
    r.parts.helmet.visible = n < 3;
    r.parts.hair.visible = n >= 3;
  }

  window.CAST = { build: (name, kind) => BUILD[name](kind), pose, damage, kit: { mat, glowMat, sph, cap, cyl, cone, box, torus, dome, starGeo, add, group, once } };
})();
