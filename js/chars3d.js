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

  const BUILD = {
    lulu: () => rig((r, b) => {
      const skin = mat('#c98f5c'), hair = mat('#33190f', 0.85), jacket = mat('#ffc727', 0.55), pink = mat('#ff5d8f', 0.45);
      standardLegs(r, b, { x: 0.14, hip: 0.62, len: 0.44, radius: 0.11, material: mat('#3473a8', 0.8), shoe: mat('#e8475f', 0.4), foot: 0.14 });
      add(b, cyl(0.22, 0.34, 0.62), jacket, 0, 0.9);
      add(b, sph(0.23), jacket, 0, 1.18).scale.set(1, 0.7, 0.9);
      standardArms(r, b, { x: 0.31, y: 1.18, len: 0.36, radius: 0.08, material: jacket, hand: skin, handR: 0.095 });
      add(b, torus(0.31, 0.03), mat('#8f2f52'), 0, 0.98).rotation.set(1.25, 0.65, 0);
      add(b, box(0.16, 0.24, 0.28), pink, 0.38, 0.72, 0.03);
      add(b, starGeo(0.07), mat('#fff3a8', 0.3, 0.4), 0.47, 0.72, 0.03).rotation.y = Math.PI / 2;
      const head = r.head = group(b, 0, 1.66);
      add(head, sph(0.43), skin);
      add(head, dome(0.46, 0.55), hair, 0, 0.02, -0.03).rotation.x = -0.45;
      for (const s of [-1, 1]) add(head, sph(0.23), hair, s * 0.36, 0.36, -0.1);
      add(head, torus(0.4, 0.045, Math.PI), pink, 0, 0.1, 0.12).rotation.x = -0.35;
      for (const s of [-1, 1]) {
        r.eyes.push(eye(head, s * 0.155, 0, 0.37, 0.11, '#6b3a14'));
        add(head, torus(0.09, 0.016, Math.PI * 0.7), hair, s * 0.16, 0.11, 0.42).rotation.z = Math.PI * 0.15;
        add(head, sph(0.07), mat('#e4736e', 0.7), s * 0.26, -0.13, 0.31).scale.z = 0.3;
      }
      add(head, sph(0.045), skin, 0, -0.1, 0.43);
      add(head, torus(0.1, 0.022, Math.PI), mat('#8a2a40'), 0, -0.17, 0.39).rotation.z = Math.PI;
    }),

    shado: () => rig((r, b) => {
      const coat = mat('#353a5c', 0.7), dark = mat('#1e2038', 0.8), cyan = glowMat('#2ee6d6'), magenta = glowMat('#ff4fd8');
      standardLegs(r, b, { x: 0.13, hip: 0.75, len: 0.56, radius: 0.1, material: dark, shoe: mat('#20d6c8', 0.35), foot: 0.14 });
      add(b, cyl(0.24, 0.3, 0.75), coat, 0, 1.08);
      add(b, sph(0.25), coat, 0, 1.44).scale.set(1.15, 0.7, 0.95);
      add(b, box(0.05, 0.7, 0.02), cyan, 0, 1.1, 0.28).rotation.x = -0.08;
      add(b, torus(0.285, 0.025), magenta, 0, 0.92).rotation.x = Math.PI / 2;
      standardArms(r, b, { x: 0.33, y: 1.42, len: 0.46, radius: 0.075, material: dark, hand: mat('#20d6c8', 0.4), handR: 0.095 });
      const cape = r.parts.cape = group(b, 0, 1.46, -0.24);
      add(cape, cyl(0.24, 0.52, 1.25), dark, 0, -0.62).scale.z = 0.22;
      const head = r.head = group(b, 0, 1.86);
      add(head, sph(0.33), mat('#8f604a'));
      add(head, dome(0.41, 0.62), coat, 0, 0.04, -0.07).rotation.x = -0.72;
      add(head, cone(0.2, 0.42), coat, 0, 0.38, -0.2).rotation.x = -0.65;
      add(head, box(0.5, 0.15, 0.1), mat('#120c1c', 0.2, 0.4), 0, 0.02, 0.28);
      for (const s of [-1, 1]) r.eyes.push(add(head, sph(0.05), glowMat('#8dfff3'), s * 0.11, 0.02, 0.34));
      add(head, torus(0.08, 0.018, Math.PI * 0.8), mat('#2a1420'), 0, -0.13, 0.31).rotation.z = Math.PI * 1.1;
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

    shimmer: () => rig((r, b) => {
      const armour = mat('#eeeaff', 0.16, 0.5), dim = mat('#bab2f0', 0.25, 0.45), purple = mat('#7a34b4', 0.8), skin = mat('#f4cba6');
      standardLegs(r, b, { x: 0.18, hip: 0.66, len: 0.44, radius: 0.13, material: dim, shoe: mat('#7a5bd0', 0.3, 0.5), foot: 0.17 });
      add(b, cyl(0.42, 0.28, 0.72), armour, 0, 1.02);
      add(b, sph(0.41), armour, 0, 1.34).scale.set(1, 0.55, 0.85);
      add(b, once('gem', () => new T.OctahedronGeometry(0.15)), mat('#ff4fc8', 0.1, 0.5), 0, 1.12, 0.38).scale.set(0.9, 1.3, 0.6);
      standardArms(r, b, { x: 0.5, y: 1.34, len: 0.38, radius: 0.1, material: dim, hand: mat('#7a5bd0', 0.3, 0.5), handR: 0.13 });
      r.parts.pads = [-1, 1].map((s) => add(b, sph(0.22), armour, s * 0.48, 1.42));
      add(b, cyl(0.28, 0.68, 1.35), purple, 0, 0.82, -0.36).scale.z = 0.2;
      const head = r.head = group(b, 0, 1.88);
      add(head, sph(0.34), skin);
      const helmet = r.parts.helmet = group(head);
      add(helmet, dome(0.4, 0.5), armour, 0, 0.04);
      add(helmet, sph(0.38), dim, 0, 0, -0.1);
      add(helmet, torus(0.37, 0.045), armour, 0, 0.06).rotation.x = Math.PI / 2;
      const crest = r.parts.crest = group(head, 0, 0.6, 0);
      add(crest, cyl(0.025, 0.025, 0.22), armour, 0, -0.12);
      add(crest, starGeo(0.17), mat('#fff27a', 0.2, 0.6, { emissive: '#8a7a10' }), 0, 0.08);
      const hair = r.parts.hair = group(head);
      for (const [x, y, z] of [[0, 0.33, 0], [-0.2, 0.28, 0.05], [0.2, 0.28, 0.05], [0, 0.25, -0.2], [-0.24, 0.16, -0.14], [0.24, 0.16, -0.14]]) {
        add(hair, sph(0.16), purple, x, y, z);
      }
      for (const s of [-1, 1]) {
        r.eyes.push(eye(head, s * 0.12, 0, 0.29, 0.085, '#8a2bd0', skin));
        const brow = add(head, box(0.15, 0.03, 0.03), mat('#3a1a55'), s * 0.13, 0.13, 0.33);
        brow.rotation.z = s * 0.35;
      }
      add(head, torus(0.09, 0.02, Math.PI * 0.8), mat('#6a2a50'), 0.02, -0.15, 0.31).rotation.z = 0.35;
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

    striker: () => rig((r, b) => {
      const copper = mat('#f0924a', 0.32, 0.4), dark = mat('#c06a2c', 0.4, 0.4), pale = mat('#ffc07a', 0.3, 0.35);
      standardLegs(r, b, { x: 0.38, hip: 0.72, len: 0.4, radius: 0.2, material: dark, shoe: mat('#6b3614', 0.5, 0.5), foot: 0.25 });
      add(b, cyl(0.82, 0.56, 1.25), copper, 0, 1.35);
      add(b, sph(0.8), copper, 0, 1.92).scale.set(1, 0.5, 0.75);
      add(b, box(0.85, 0.75, 0.2), pale, 0, 1.4, 0.62);
      add(b, sph(0.2), glowMat('#ffe27a'), 0, 1.45, 0.74).scale.z = 0.5;
      for (const s of [-1, 1]) add(b, sph(0.4), dark, s * 0.9, 1.88);
      standardArms(r, b, { x: 0.98, y: 1.8, len: 0.78, radius: 0.17, material: dark, hand: pale, handR: 0.28, spread: 0.14 });
      const head = r.head = group(b, 0, 2.55);
      add(head, sph(0.46), copper);
      add(head, box(0.62, 0.34, 0.14), mat('#f8dcb8'), 0, -0.02, 0.4);
      for (const s of [-1, 1]) {
        r.eyes.push(eye(head, s * 0.15, -0.01, 0.46, 0.085, '#b45a10', copper));
        add(head, box(0.2, 0.05, 0.05), dark, s * 0.16, 0.13, 0.5).rotation.z = s * 0.3;
      }
      add(head, torus(0.11, 0.025, Math.PI * 0.7), mat('#6a2a20'), 0, -0.27, 0.43).rotation.z = Math.PI * 0.15;
      add(head, cone(0.12, 0.42), mat('#ffd23f', 0.3, 0.6), 0, 0.6);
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
