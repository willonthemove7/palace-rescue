/* Builds an animated character from window.MODELS (see tools/make-models.py). */
(function () {
  const T = THREE;
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
  const floats = (b64) => new Float32Array(bytes(b64));
  const shorts = (b64) => new Uint16Array(bytes(b64));

  const clips = Object.fromEntries(Object.entries(MODELS.clips).map(([name, tracks]) => [name,
    new T.AnimationClip(name, -1, tracks.map(([bone, path, times, values]) => path === 'rotation'
      ? new T.QuaternionKeyframeTrack(`${bone}.quaternion`, floats(times), floats(values))
      : new T.VectorKeyframeTrack(`${bone}.position`, floats(times), floats(values))))]));

  const shared = {};   // geometry and texture, made once per character
  function assets(name) {
    if (shared[name]) return shared[name];
    const data = MODELS.characters[name];
    const { size, rgba } = data.texture;
    const map = new T.DataTexture(new Uint8Array(bytes(rgba)), size, size);
    map.colorSpace = T.SRGBColorSpace;
    map.magFilter = map.minFilter = T.LinearFilter;
    map.needsUpdate = true;
    const geometries = data.meshes.map((m) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(floats(m.position), 3));
      g.setAttribute('normal', new T.BufferAttribute(floats(m.normal), 3));
      g.setAttribute('uv', new T.BufferAttribute(floats(m.uv), 2));
      if (m.joints) {
        g.setAttribute('skinIndex', new T.BufferAttribute(shorts(m.joints), 4));
        g.setAttribute('skinWeight', new T.BufferAttribute(floats(m.weights), 4));
      }
      g.setIndex(new T.BufferAttribute(shorts(m.index), 1));
      return g;
    });
    const inv = floats(data.inverse);
    const inverses = data.joints.map((_, i) => new T.Matrix4().fromArray(inv, i * 16));
    return (shared[name] = { data, geometries, inverses, material: new T.MeshStandardMaterial({ map, roughness: 0.6 }) });
  }

  function build(name) {
    const { data, geometries, inverses, material } = assets(name);
    const model = new T.Group();
    const nodes = data.nodes.map((n, i) => {
      const o = data.joints.includes(i) ? new T.Bone() : new T.Group();
      o.name = n.name;
      o.position.fromArray(n.t);
      o.quaternion.fromArray(n.r);
      o.scale.fromArray(n.s);
      return o;
    });
    data.nodes.forEach((n, i) => (n.parent < 0 ? model : nodes[n.parent]).add(nodes[i]));
    model.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(data.joints.map((i) => nodes[i]), inverses);
    const meshes = {};
    data.meshes.forEach((m, k) => {
      const mesh = m.joints ? new T.SkinnedMesh(geometries[k], material) : new T.Mesh(geometries[k], material);
      mesh.castShadow = true;
      meshes[m.name.split('_').pop()] = mesh;
      mesh.frustumCulled = false;   // the bounds do not follow the animation
      if (m.joints) {
        model.add(mesh);
        mesh.bind(skeleton, new T.Matrix4());
      } else nodes[m.node].add(mesh);
    });

    const mixer = new T.AnimationMixer(model);
    const actions = Object.fromEntries(Object.entries(clips).map(([key, clip]) => {
      const a = mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(key === 'Idle_A' ? 1 : 0);
      return [key, a];
    }));
    let last = null;
    function animate(t, want) {
      // Blend towards the wanted clip. A large time jump (or the first call) snaps to it.
      const gap = last === null ? 1 : Math.max(0, t - last);
      last = t;
      const step = Math.min(1, gap * 9);
      for (const [key, a] of Object.entries(actions)) {
        const w = a.getEffectiveWeight();
        a.setEffectiveWeight(w + ((key === want ? 1 : 0) - w) * step);
      }
      mixer.update(Math.min(gap, 0.1));
    }
    // A group that follows a bone but is measured like the model standing still.
    // Call it before settle(), while the bones are still in their starting pose.
    function pin(bone) {
      const b = model.getObjectByName(bone), g = new T.Group();
      model.updateMatrixWorld(true);
      new T.Matrix4().copy(b.matrixWorld).invert().decompose(g.position, g.quaternion, g.scale);
      b.add(g);
      return g;
    }
    const settle = () => mixer.update(0);   // leave the T-pose even if never animated
    return { model, meshes, pin, settle, animate };
  }

  window.KIT = { build };
})();
