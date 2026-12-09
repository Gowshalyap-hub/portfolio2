import * as THREE from 'three';

/**
 * Interactive 3D Children's Playground
 * Placed in the empty square plot at (152, y, 186) in the East/Civic district.
 */
export class ChildrensPlayground {
  constructor(centerX = 152, centerY = 0, centerZ = 186) {
    this.center = new THREE.Vector3(centerX, centerY, centerZ);
    this.group = new THREE.Group();
    this.group.name = 'ChildrensPlayground';
    this.group.position.set(centerX, centerY, centerZ);

    this.equipment = [];
    this.colliders = [];
    this.activeInteraction = null;
    this.elapsed = 0;

    // Animated parts references
    this.swings = [];
    this.merryGoRound = null;
    this.seesaws = [];
    this.demoCharacter = null;

    this._buildEnvironment();
    this._buildMultiLevelPlayStructureAndSlides();
    this._buildSwingSet();
    this._buildMerryGoRound();
    this._buildMonkeyBarsAndClimbingFrame();
    this._buildPlayBridgeAndSteppingPlatforms();
    this._buildSeesaw();
    this._buildSandbox();
    this._buildDemoCharacter();
  }

  _mat(color, roughness = 0.55, metalness = 0.1) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  }

  _buildEnvironment() {
    const grassMat = this._mat('#3f7d3a', 0.9, 0.0);
    const rubberMat = this._mat('#8c3b36', 0.85, 0.02);
    const pathMat = this._mat('#cbd5e1', 0.8, 0.05);
    const woodMat = this._mat('#b48a5a', 0.75, 0.05);
    const darkMetal = this._mat('#1e293b', 0.4, 0.6);
    const pillarMat = this._mat('#e2e8f0', 0.6, 0.1);
    const treeLeafMat = this._mat('#2d6a32', 0.85, 0.0);
    const trunkMat = this._mat('#6b4423', 0.9, 0.0);

    // Base 50x50 grass plot
    const base = new THREE.Mesh(new THREE.BoxGeometry(50, 0.18, 50), grassMat);
    base.position.y = 0.09;
    base.receiveShadow = true;
    this.group.add(base);

    // Cobblestone main cross & ring pathways
    const pathH = new THREE.Mesh(new THREE.BoxGeometry(46, 0.22, 3.2), pathMat);
    pathH.position.set(0, 0.11, 0);
    pathH.receiveShadow = true;
    const pathV = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 46), pathMat);
    pathV.position.set(0, 0.11, 0);
    pathV.receiveShadow = true;
    this.group.add(pathH, pathV);

    // 4 Rubberized safety pads (circular)
    const pads = [
      { x: 12, z: -11, r: 9.5 },   // Multi-level structure + slides
      { x: -12, z: -11, r: 9.0 },  // Monkey bars & climbing frame
      { x: -12, z: 12, r: 8.0 },   // Merry-go-round
      { x: 12, z: 12, r: 8.5 },    // Bridge & stepping platforms
    ];
    pads.forEach((p) => {
      const border = new THREE.Mesh(new THREE.CylinderGeometry(p.r + 0.8, p.r + 0.8, 0.21, 32), pathMat);
      border.position.set(p.x, 0.105, p.z);
      border.receiveShadow = true;
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 0.24, 32), rubberMat);
      pad.position.set(p.x, 0.12, p.z);
      pad.receiveShadow = true;
      this.group.add(border, pad);
    });

    // Central rubber pad for Swing Set & Sandbox
    const centerPad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.23, 14), rubberMat);
    centerPad.position.set(0, 0.115, 0);
    centerPad.receiveShadow = true;
    this.group.add(centerPad);

    // Perimeter fence with entrance/exit gaps on South (z=+24.5) and West (x=-24.5)
    const addFenceSegment = (x, z, w, d) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), darkMetal);
      rail.position.set(x, 0.65, z);
      rail.castShadow = true;
      this.group.add(rail);
    };
    // North fence
    addFenceSegment(0, -24.5, 49, 0.18);
    // East fence
    addFenceSegment(24.5, 0, 0.18, 49);
    // South fence (with 6m entrance gap in center)
    addFenceSegment(-13.5, 24.5, 22, 0.18);
    addFenceSegment(13.5, 24.5, 22, 0.18);
    // West fence (with 6m entrance gap in center)
    addFenceSegment(-24.5, -13.5, 0.18, 22);
    addFenceSegment(-24.5, 13.5, 0.18, 22);

    // Corner & entrance pillars
    [
      [-24.5, -24.5], [24.5, -24.5], [24.5, 24.5], [-24.5, 24.5],
      [-2.5, 24.5], [2.5, 24.5], [-24.5, -2.5], [-24.5, 2.5],
    ].forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 0.65), pillarMat);
      pillar.position.set(px, 0.75, pz);
      pillar.castShadow = true;
      this.group.add(pillar);
    });

    // 4 Park Benches for parents + 3 Dustbins
    const benchCoords = [
      [0, -21.5, 0],
      [0, 20.5, Math.PI],
      [-21.5, 0, Math.PI / 2],
      [21.5, 0, -Math.PI / 2],
    ];
    benchCoords.forEach(([bx, bz, ry]) => {
      const bench = new THREE.Group();
      bench.position.set(bx, 0.2, bz);
      bench.rotation.y = ry;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.7), woodMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.1), woodMat);
      back.position.set(0, 0.82, -0.3);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.65), darkMetal);
      legL.position.set(-1.1, 0.24, 0);
      const legR = legL.clone();
      legR.position.x = 1.1;
      bench.add(seat, back, legL, legR);
      this.group.add(bench);
    });

    [
      [2.2, 20.5],
      [-2.2, -21.5],
      [21.5, 2.2],
    ].forEach(([dx, dz]) => {
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.85, 12), darkMetal);
      bin.position.set(dx, 0.6, dz);
      bin.castShadow = true;
      this.group.add(bin);
    });

    // Decorative perimeter trees
    [
      [-21, -21], [21, -21], [21, 21], [-21, 21],
      [-21, -8], [21, -8], [21, 8], [-8, -21], [8, -21],
    ].forEach(([tx, tz]) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0.18, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 8), trunkMat);
      trunk.position.y = 1.1;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 1), treeLeafMat);
      crown.position.y = 2.9;
      crown.castShadow = true;
      tree.add(trunk, crown);
      this.group.add(tree);
    });
  }

  _registerEquipment(id, name, prompt, mesh, localCenter, radius, onTrigger) {
    mesh.userData.playgroundEquipmentId = id;
    mesh.traverse((child) => {
      if (child.isMesh) child.userData.playgroundEquipmentId = id;
    });
    this.equipment.push({
      id,
      name,
      prompt,
      mesh,
      localCenter: new THREE.Vector3(...localCenter),
      radius,
      onTrigger,
    });
    this.colliders.push({
      x: this.center.x + localCenter[0],
      z: this.center.z + localCenter[2],
      radius: radius * 0.65,
    });
  }

  _buildMultiLevelPlayStructureAndSlides() {
    const g = new THREE.Group();
    g.position.set(12, 0.24, -11);

    const woodMat = this._mat('#d4a373', 0.75);
    const blueRoofMat = this._mat('#0284c7', 0.45);
    const yellowMat = this._mat('#facc15', 0.45);
    const redSlideMat = this._mat('#e11d48', 0.35, 0.15);
    const blueSlideMat = this._mat('#2563eb', 0.35, 0.15);

    // Two connected elevated towers
    const buildTower = (ox, oz, h) => {
      [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, h + 1.8, 0.22), woodMat);
        post.position.set(ox + px, (h + 1.8) / 2, oz + pz);
        post.castShadow = true;
        g.add(post);
      });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 2.6), woodMat);
      deck.position.set(ox, h, oz);
      deck.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.4, 4), blueRoofMat);
      roof.position.set(ox, h + 2.4, oz);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(deck, roof);
    };

    buildTower(-1.8, 0, 2.4);
    buildTower(1.8, 0, 2.8);

    // Connecting bridge
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 1.6), yellowMat);
    bridge.position.set(0, 2.5, 0);
    g.add(bridge);

    // Red Slide (front-left)
    const slide1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 4.2), redSlideMat);
    slide1.position.set(-1.8, 1.2, 2.8);
    slide1.rotation.x = 0.56;
    slide1.castShadow = true;
    g.add(slide1);

    // Blue Slide (front-right)
    const slide2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 4.6), blueSlideMat);
    slide2.position.set(1.8, 1.4, 3.0);
    slide2.rotation.x = 0.58;
    slide2.castShadow = true;
    g.add(slide2);

    // Climbing ramp/ladder on back
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 3.2), yellowMat);
    ladder.position.set(-1.8, 1.2, -2.5);
    ladder.rotation.x = -0.7;
    g.add(ladder);

    this.group.add(g);
    this._registerEquipment(
      'slides',
      'Multi-Level Tower & Slides',
      'Press E or Click to slide down',
      g,
      [12, 0, -11],
      4.5,
      () => {
        this.activeInteraction = { type: 'slides', t: 0, duration: 3.5 };
      }
    );
  }

  _buildSwingSet() {
    const g = new THREE.Group();
    g.position.set(-3.5, 0.24, -2.5);

    const frameMat = this._mat('#dc2626', 0.45, 0.3);
    const chainMat = this._mat('#94a3b8', 0.3, 0.8);
    const seatMat = this._mat('#f59e0b', 0.5);

    // Top bar
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.2, 12), frameMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.y = 3.4;
    topBar.castShadow = true;
    g.add(topBar);

    // A-frame legs
    [-2.5, 2.5].forEach((lx) => {
      [-0.9, 0.9].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 10), frameMat);
        leg.position.set(lx, 1.7, lz * 0.55);
        leg.rotation.x = lz > 0 ? -0.28 : 0.28;
        leg.castShadow = true;
        g.add(leg);
      });
    });

    // 2 Swings
    [-1.1, 1.1].forEach((sx, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 3.4, 0);
      const chainL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.5, 6), chainMat);
      chainL.position.set(-0.35, -1.25, 0);
      const chainR = chainL.clone();
      chainR.position.x = 0.35;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.42), seatMat);
      seat.position.set(0, -2.5, 0);
      seat.castShadow = true;
      pivot.add(chainL, chainR, seat);
      g.add(pivot);
      this.swings.push({ pivot, phase: idx * 1.4 });
    });

    this.group.add(g);
    this._registerEquipment(
      'swings',
      'Swing Set',
      'Press E or Click to use swing',
      g,
      [-3.5, 0, -2.5],
      3.5,
      () => {
        this.activeInteraction = { type: 'swings', t: 0, duration: 4.5 };
      }
    );
  }

  _buildMerryGoRound() {
    const g = new THREE.Group();
    g.position.set(-12, 0.24, 12);

    const baseMat = this._mat('#ef4444', 0.4, 0.2);
    const railMat = this._mat('#2563eb', 0.35, 0.5);
    const seatMat = this._mat('#facc15', 0.5);

    const spinner = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.22, 28), baseMat);
    disc.position.y = 0.25;
    disc.castShadow = true;
    spinner.add(disc);

    const centerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 12), railMat);
    centerPole.position.y = 1.05;
    spinner.add(centerPole);

    for (let i = 0; i < 4; i += 1) {
      const angle = (i * Math.PI) / 2;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), railMat);
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = angle;
      arm.position.set(Math.cos(angle) * 1.3, 1.35, -Math.sin(angle) * 1.3);
      spinner.add(arm);

      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.6), seatMat);
      seat.position.set(Math.cos(angle) * 2.2, 0.55, -Math.sin(angle) * 2.2);
      seat.rotation.y = angle;
      spinner.add(seat);
    }

    g.add(spinner);
    this.merryGoRound = spinner;

    this.group.add(g);
    this._registerEquipment(
      'merry-go-round',
      'Merry-Go-Round',
      'Press E or Click to rotate merry-go-round',
      g,
      [-12, 0, 12],
      4.0,
      () => {
        this.activeInteraction = { type: 'merry-go-round', t: 0, duration: 4.5 };
      }
    );
  }

  _buildMonkeyBarsAndClimbingFrame() {
    const g = new THREE.Group();
    g.position.set(-12, 0.24, -11);

    const woodMat = this._mat('#d4a373', 0.75);
    const barMat = this._mat('#f97316', 0.4, 0.4);
    const gripMat = this._mat('#22c55e', 0.5);
    const ropeMat = this._mat('#eab308', 0.8);

    // 4 Corner posts
    [[-2.2, -1.6], [2.2, -1.6], [-2.2, 1.6], [2.2, 1.6]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.24), woodMat);
      post.position.set(px, 1.5, pz);
      post.castShadow = true;
      g.add(post);
    });

    // Top side beams
    [-1.6, 1.6].forEach((pz) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 0.22), woodMat);
      beam.position.set(0, 2.9, pz);
      g.add(beam);
    });

    // Overhead Monkey Bars
    for (let i = -3; i <= 3; i += 1) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), barMat);
      rung.rotation.x = Math.PI / 2;
      rung.position.set(i * 0.6, 2.9, 0);
      g.add(rung);
    }

    // Climbing wall on left side
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.7, 3.2), woodMat);
    wall.position.set(-2.2, 1.35, 0);
    g.add(wall);
    for (let r = 0; r < 6; r += 1) {
      const grip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), gripMat);
      grip.position.set(-2.32, 0.5 + (r % 3) * 0.75, -1.0 + r * 0.4);
      g.add(grip);
    }

    // Rope climbing net on right side
    for (let r = 0; r < 4; r += 1) {
      const ropeV = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.7, 6), ropeMat);
      ropeV.position.set(2.2, 1.35, -1.1 + r * 0.72);
      g.add(ropeV);
    }
    for (let h = 0; h < 4; h += 1) {
      const ropeH = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.9, 6), ropeMat);
      ropeH.rotation.x = Math.PI / 2;
      ropeH.position.set(2.2, 0.5 + h * 0.65, 0);
      g.add(ropeH);
    }

    this.group.add(g);
    this._registerEquipment(
      'monkey-bars',
      'Monkey Bars & Climbing Frame',
      'Press E or Click to climb monkey bars',
      g,
      [-12, 0, -11],
      4.0,
      () => {
        this.activeInteraction = { type: 'monkey-bars', t: 0, duration: 4.0 };
      }
    );
  }

  _buildPlayBridgeAndSteppingPlatforms() {
    const g = new THREE.Group();
    g.position.set(12, 0.24, 12);

    const woodMat = this._mat('#b48a5a', 0.75);
    const railMat = this._mat('#10b981', 0.5);
    const podMat = this._mat('#f97316', 0.45);

    // Arched Play Bridge
    for (let i = -3; i <= 3; i += 1) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 1.6), woodMat);
      const arcY = 0.55 + Math.cos((i / 3) * (Math.PI / 2)) * 0.45;
      plank.position.set(i * 0.72, arcY, -1.5);
      plank.castShadow = true;
      g.add(plank);
    }
    [-2.2, 2.2].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8), railMat);
      post.position.set(px, 0.75, -1.5);
      g.add(post);
    });

    // Stepping Platforms (5 colourful pods)
    for (let i = 0; i < 5; i += 1) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.35 + (i % 2) * 0.15, 16), podMat);
      pod.position.set(-2.2 + i * 1.1, 0.2, 2.0 + (i % 2 === 0 ? -0.4 : 0.4));
      pod.castShadow = true;
      g.add(pod);
    }

    this.group.add(g);
    this._registerEquipment(
      'bridge',
      'Play Bridge & Stepping Platforms',
      'Press E or Click to cross bridge',
      g,
      [12, 0, 12],
      4.0,
      () => {
        this.activeInteraction = { type: 'bridge', t: 0, duration: 4.0 };
      }
    );
  }

  _buildSeesaw() {
    const g = new THREE.Group();
    g.position.set(3.5, 0.24, -2.5);

    const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.65, 4), this._mat('#475569'));
    fulcrum.position.y = 0.32;
    fulcrum.rotation.y = Math.PI / 4;
    g.add(fulcrum);

    const plankPivot = new THREE.Group();
    plankPivot.position.y = 0.65;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.55), this._mat('#eab308'));
    plank.castShadow = true;
    const seatL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.55), this._mat('#ef4444'));
    seatL.position.set(-1.6, 0.1, 0);
    const seatR = seatL.clone();
    seatR.position.x = 1.6;
    plankPivot.add(plank, seatL, seatR);
    g.add(plankPivot);

    this.seesaws.push(plankPivot);
    this.group.add(g);

    this._registerEquipment(
      'seesaw',
      'Seesaw',
      'Press E or Click to rock seesaw',
      g,
      [3.5, 0, -2.5],
      2.5,
      () => {
        this.activeInteraction = { type: 'seesaw', t: 0, duration: 3.5 };
      }
    );
  }

  _buildSandbox() {
    const g = new THREE.Group();
    g.position.set(0, 0.24, 3.8);

    const frameMat = this._mat('#b48a5a', 0.8);
    const sandMat = this._mat('#fde68a', 0.95);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 4.4), frameMat);
    frame.position.y = 0.22;
    const sand = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.48, 3.9), sandMat);
    sand.position.y = 0.24;
    g.add(frame, sand);
    this.group.add(g);
  }

  _buildDemoCharacter() {
    const char = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.5, 6, 12), this._mat('#38bdf8'));
    body.position.y = 0.65;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), this._mat('#fed7aa'));
    head.position.y = 1.25;
    char.add(body, head);
    char.visible = false;
    this.demoCharacter = char;
    this.group.add(char);
  }

  triggerById(id) {
    const item = this.equipment.find((e) => e.id === id);
    if (!item) return null;
    item.onTrigger();
    return item;
  }

  getNearestEquipment(worldPos, maxDist = 7.5) {
    let best = null;
    let bestDist = maxDist;
    for (const eq of this.equipment) {
      const wx = this.center.x + eq.localCenter.x;
      const wz = this.center.z + eq.localCenter.z;
      const d = Math.hypot(worldPos.x - wx, worldPos.z - wz);
      if (d < bestDist) {
        bestDist = d;
        best = eq;
      }
    }
    return best;
  }

  update(dt) {
    this.elapsed += dt;

    // Continuous gentle ambient animations
    const swingBoost = this.activeInteraction?.type === 'swings' ? 1.8 : 1.0;
    this.swings.forEach((s) => {
      s.pivot.rotation.x = Math.sin(this.elapsed * 2.2 * swingBoost + s.phase) * (0.35 * swingBoost);
    });

    if (this.merryGoRound) {
      const spinSpeed = this.activeInteraction?.type === 'merry-go-round' ? 2.6 : 0.65;
      this.merryGoRound.rotation.y += dt * spinSpeed;
    }

    this.seesaws.forEach((s) => {
      const seesawBoost = this.activeInteraction?.type === 'seesaw' ? 1.8 : 1.0;
      s.rotation.z = Math.sin(this.elapsed * 2.0 * seesawBoost) * 0.22;
    });

    // Active demo character animation
    if (this.activeInteraction && this.demoCharacter) {
      this.activeInteraction.t += dt;
      const p = Math.min(1, this.activeInteraction.t / this.activeInteraction.duration);
      this.demoCharacter.visible = true;

      if (this.activeInteraction.type === 'slides') {
        this.demoCharacter.position.set(10.2, 2.8 - p * 2.2, -11 + p * 4.8);
      } else if (this.activeInteraction.type === 'monkey-bars') {
        this.demoCharacter.position.set(-14 + p * 4.0, 2.2 + Math.sin(p * Math.PI * 6) * 0.12, -11);
      } else if (this.activeInteraction.type === 'bridge') {
        this.demoCharacter.position.set(9.8 + p * 4.4, 0.9 + Math.sin(p * Math.PI) * 0.45, 10.5);
      } else if (this.activeInteraction.type === 'merry-go-round') {
        const a = this.merryGoRound.rotation.y;
        this.demoCharacter.position.set(-12 + Math.cos(a) * 2.2, 0.85, 12 - Math.sin(a) * 2.2);
      } else if (this.activeInteraction.type === 'swings') {
        const rx = this.swings[0].pivot.rotation.x;
        this.demoCharacter.position.set(-4.6, 1.1 + Math.abs(rx) * 0.8, -2.5 + Math.sin(rx) * 2.4);
      } else if (this.activeInteraction.type === 'seesaw') {
        const rz = this.seesaws[0].rotation.z;
        this.demoCharacter.position.set(1.9, 1.0 - Math.sin(rz) * 1.5, -2.5);
      }

      if (p >= 1) {
        this.activeInteraction = null;
        this.demoCharacter.visible = false;
      }
    }
  }
}
