import * as T from 'three';

// Dedicated 3D furnished interiors placed at an isolated offset (x = 1200, z = 0)
// so cameras never clip outdoor walls and weather stays cleanly outside.
const ORIGIN_X = 1200;

export function buildInteriors(scene, textures) {
  const group = new T.Group();
  group.visible = false;
  scene.add(group);

  const floorMat = new T.MeshStandardMaterial({ map: textures.tileFloorTex, roughness: 0.65 });
  const wallMat = new T.MeshStandardMaterial({ map: textures.wallTex, normalMap: textures.wallNormal, roughness: 0.9, color: 0xe6d3b3 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6f4b2c, roughness: 0.78 });
  const metalMat = new T.MeshStandardMaterial({ color: 0x525d62, metalness: 0.5, roughness: 0.4 });
  const warmLight = new T.PointLight(0xffcf88, 28, 22, 1.4);
  group.add(warmLight);

  const cells = {};
  const exitPortalMat = new T.MeshBasicMaterial({ color: 0x7be082, transparent: true, opacity: 0.75, side: T.DoubleSide });
  const actionPortalMat = new T.MeshBasicMaterial({ color: 0xffcf5e, transparent: true, opacity: 0.75, side: T.DoubleSide });

  function addBox(parent, w, h, d, colorOrMat, x, y, z, ry = 0) {
    const mat = typeof colorOrMat === 'number' ? new T.MeshStandardMaterial({ color: colorOrMat, roughness: 0.8 }) : colorOrMat;
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function makeRoom(id, w, d, h, wallColor, offsetZ, titleHi, titleEn) {
    const root = new T.Group();
    const cx = ORIGIN_X, cz = offsetZ;
    root.position.set(cx, 0, cz);
    root.visible = false;
    group.add(root);

    addBox(root, w, 0.2, d, floorMat, 0, -0.1, 0);
    addBox(root, w, 0.2, d, 0xbfa785, 0, h, 0); // ceiling
    const rmWall = wallMat.clone();
    rmWall.color.setHex(wallColor);
    addBox(root, w, h, 0.25, rmWall, 0, h / 2, -d / 2);
    addBox(root, w, h, 0.25, rmWall, 0, h / 2, d / 2);
    addBox(root, 0.25, h, d, rmWall, -w / 2, h / 2, 0);
    addBox(root, 0.25, h, d, rmWall, w / 2, h / 2, 0);

    // Door frame + green exit ring at +z wall
    addBox(root, 1.5, 2.3, 0.28, 0x543822, 0, 1.15, d / 2 - 0.08);
    const exitRing = new T.Mesh(new T.RingGeometry(0.55, 0.78, 24), exitPortalMat);
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, 0.05, d / 2 - 1.25);
    root.add(exitRing);

    // Hanging ceiling fan / bulb
    addBox(root, 0.08, 0.5, 0.08, metalMat, 0, h - 0.25, 0);
    const bulb = new T.Mesh(
      new T.SphereGeometry(0.18, 12, 10),
      new T.MeshStandardMaterial({ color: 0xfff0be, emissive: 0xffc864, emissiveIntensity: 1.8 })
    );
    bulb.position.set(0, h - 0.52, 0);
    root.add(bulb);

    const cell = {
      id,
      titleHi,
      titleEn,
      root,
      cx,
      cz,
      halfW: w / 2 - 0.55,
      halfD: d / 2 - 0.55,
      spawnX: cx,
      spawnZ: cz + d / 2 - 1.8,
      exitX: cx,
      exitZ: cz + d / 2 - 1.25,
      interactables: [],
      colliders: [],
      fan: null,
      npc: null
    };

    // Ceiling fan blades
    const fan = new T.Group();
    fan.position.set(0, h - 0.45, 0);
    addBox(fan, 1.6, 0.04, 0.14, 0x5a4838, 0, 0, 0);
    addBox(fan, 0.14, 0.04, 1.6, 0x5a4838, 0, 0, 0);
    root.add(fan);
    cell.fan = fan;

    cells[id] = cell;
    return cell;
  }

  function addSpot(cell, actionId, lx, lz, labelHi, labelEn) {
    const ring = new T.Mesh(new T.RingGeometry(0.48, 0.68, 22), actionPortalMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lx, 0.05, lz);
    cell.root.add(ring);
    cell.interactables.push({
      actionId,
      x: cell.cx + lx,
      z: cell.cz + lz,
      labelHi,
      labelEn
    });
  }

  function addPropCollider(cell, lx, lz, w, d) {
    cell.colliders.push({ x: cell.cx + lx, z: cell.cz + lz, w, d });
  }

  function makeInteriorNpc(cell, lx, lz, shirt, pants = 0x3b4445) {
    const g = new T.Group();
    g.position.set(lx, 0, lz);
    addBox(g, 0.48, 0.65, 0.28, shirt, 0, 1.15, 0);
    const head = new T.Mesh(new T.SphereGeometry(0.19, 10, 8), new T.MeshStandardMaterial({ color: 0xa7704d, roughness: 0.75 }));
    head.position.set(0, 1.66, 0);
    g.add(head);
    addBox(g, 0.36, 0.75, 0.24, pants, 0, 0.45, 0);
    cell.root.add(g);
    cell.npc = g;
  }

  // 1. Three Personal Homes
  const homeConfigs = [
    ['home-0', 0, 'आशुतोष का घर', "Ashutosh's House", 0xdfcba6, 0x647f75, 0x456982],
    ['home-1', 1, 'अंकित का घर', "Ankit's House", 0xd8dfd0, 0x9a624e, 0xb87643],
    ['home-2', 2, 'नितीश का घर', "Nitesh's House", 0xe2c7a4, 0x8b7950, 0x5c774d]
  ];
  homeConfigs.forEach(([id, owner, hi, en, wCol, bedCol, rugCol], idx) => {
    const cell = makeRoom(id, 9.5, 9.5, 3.6, wCol, idx * 24, hi, en);
    addBox(cell.root, 3.4, 0.04, 2.4, rugCol, 0, 0.02, 0.3); // floor rug
    // Bed
    addBox(cell.root, 1.55, 0.42, 2.25, woodMat, -2.9, 0.26, -2.5);
    addBox(cell.root, 1.42, 0.16, 2.08, 0xe8d5b3, -2.9, 0.54, -2.5);
    addBox(cell.root, 1.45, 0.1, 1.45, bedCol, -2.9, 0.64, -2.15);
    addPropCollider(cell, -2.9, -2.5, 1.6, 2.3);
    addSpot(cell, 'sleep', -1.65, -2.2, 'E · बिस्तर पर आराम करें', 'E · Rest in Bed');

    // Almirah / Wardrobe for Outfits
    addBox(cell.root, 1.4, 2.2, 0.75, 0x4c6266, 2.9, 1.1, -3.2);
    addPropCollider(cell, 2.9, -3.2, 1.5, 0.85);
    addSpot(cell, 'wardrobe', 2.4, -2.1, 'E · अलमारी (कपड़े बदलें)', 'E · Wardrobe (Outfits)');

    // Study / Story Desk
    addBox(cell.root, 1.5, 0.78, 0.85, woodMat, 3.2, 0.39, 0.5);
    addBox(cell.root, 0.4, 0.12, 0.32, 0xf6eed6, 3.2, 0.84, 0.5); // diary
    addPropCollider(cell, 3.2, 0.5, 1.6, 0.9);
    addSpot(cell, 'diary', 2.1, 0.5, 'E · निजी डायरी (कहानी)', 'E · Personal Diary (Story)');
    cell.owner = owner;
  });

  // 2. Shops (Sharma Store & Nadipar Dairy)
  [
    ['shop-rampur', 'शर्मा किराना स्टोर', 'Sharma General Store', 72, 0xe7d6b5, 0xc76938],
    ['shop-nadipar', 'नदी पार डेयरी स्टोर', 'Nadipar Dairy & Shop', 96, 0xdfe4d2, 0x4a7b66]
  ].forEach(([id, hi, en, oz, wCol, shirt]) => {
    const cell = makeRoom(id, 10.5, 9.5, 3.7, wCol, oz, hi, en);
    // Shop counter
    addBox(cell.root, 4.8, 1.05, 0.95, woodMat, -1.2, 0.52, -2.1);
    addPropCollider(cell, -1.2, -2.1, 4.9, 1.05);
    // Stocked shelves along back & side walls
    for (const sx of [-3.6, -1.2, 1.2, 3.6]) {
      addBox(cell.root, 1.8, 2.3, 0.6, 0x7c5c3e, sx, 1.15, -4.1);
      addBox(cell.root, 1.5, 0.32, 0.42, 0xd49a3a, sx, 1.7, -4.05);
      addBox(cell.root, 1.5, 0.32, 0.42, 0xb85535, sx, 1.15, -4.05);
    }
    // Grain sacks
    addBox(cell.root, 0.7, 0.65, 0.7, 0xc8b282, 3.8, 0.33, 1.4);
    addBox(cell.root, 0.65, 0.6, 0.65, 0xbfa371, 3.8, 0.3, 2.2);
    makeInteriorNpc(cell, -1.2, -3.1, shirt);
    addSpot(cell, 'shop', -1.2, -1.0, 'E · दुकान का सामान खरीदें', 'E · Open Shop Menu');
  });

  // 3. Hotels / Dhabas (Maati Dhaba & Highway Motel)
  [
    ['hotel-rampur', 'माटी ढाबा व होटल', 'Maati Dhaba & Hotel', 120, 0xdfc49c, 0xc27739],
    ['hotel-highway', 'राजमार्ग ढाबा होटल', 'Highway Motel & Dhaba', 144, 0xd9bf9a, 0x5c7c8a]
  ].forEach(([id, hi, en, oz, wCol, shirt]) => {
    const cell = makeRoom(id, 12, 11, 3.8, wCol, oz, hi, en);
    // Reception & Kitchen counter
    addBox(cell.root, 4.4, 1.08, 1.0, woodMat, -2.5, 0.54, -3.2);
    addPropCollider(cell, -2.5, -3.2, 4.5, 1.05);
    // Tandoor glow
    addBox(cell.root, 1.1, 1.0, 1.1, 0x8b4a2e, -4.6, 0.5, -4.1);
    // Dining tables + chairs
    for (const [tx, tz] of [[2.8, -1.8], [2.8, 1.6], [-2.8, 1.4]]) {
      addBox(cell.root, 1.4, 0.74, 1.1, woodMat, tx, 0.37, tz);
      addBox(cell.root, 0.4, 0.2, 0.4, 0xe8e2d0, tx, 0.84, tz);
      addPropCollider(cell, tx, tz, 1.5, 1.2);
    }
    // Guest room bed corner
    addBox(cell.root, 1.5, 0.44, 2.2, 0x6f4d30, 4.5, 0.24, -3.8);
    addBox(cell.root, 1.4, 0.14, 1.9, 0xf2dfc0, 4.5, 0.52, -3.8);
    addPropCollider(cell, 4.5, -3.8, 1.6, 2.2);
    makeInteriorNpc(cell, -2.5, -4.2, shirt);
    addSpot(cell, 'hotel', -2.5, -2.0, 'E · खाना खाएँ / कमरा लें', 'E · Dine / Rent Room');
  });

  // 4. Garages (Vishwakarma Garage & Pahadi Auto Garage)
  [
    ['garage-rampur', 'विश्वकर्मा मोटर गैराज', 'Vishwakarma Motor Garage', 168, 0xa8b4b5, 0x3b6380],
    ['garage-pahadi', 'पहाड़ी ऑटो गैराज', 'Pahadi Auto Garage', 192, 0xb2b8ae, 0x685a3a]
  ].forEach(([id, hi, en, oz, wCol, shirt]) => {
    const cell = makeRoom(id, 12.5, 11.5, 4.2, wCol, oz, hi, en);
    // Concrete service bay floor pad
    addBox(cell.root, 4.5, 0.06, 6.4, 0x646b6c, 0.8, 0.03, -0.5);
    // Workbench + tools
    addBox(cell.root, 4.0, 0.95, 0.9, 0x8f3a2e, -3.5, 0.48, -4.6);
    addPropCollider(cell, -3.5, -4.6, 4.1, 1.0);
    // Spare tires & oil drums
    for (let k = 0; k < 3; k++) {
      const tire = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.25, 14), new T.MeshStandardMaterial({ color: 0x262825, roughness: 0.88 }));
      tire.position.set(-4.9, 0.14 + k * 0.26, 0.5);
      cell.root.add(tire);
    }
    const drum = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 1.0, 12), new T.MeshStandardMaterial({ color: 0x2e75a4, metalness: 0.35, roughness: 0.45 }));
    drum.position.set(4.8, 0.5, -4.2);
    cell.root.add(drum);
    makeInteriorNpc(cell, -3.5, -3.4, shirt);
    addSpot(cell, 'garage', -2.8, -2.2, 'E · गाड़ी मरम्मत व सजावट', 'E · Repair & Customize Car');
  });

  let activeCell = null;

  function enter(id) {
    const cell = cells[id];
    if (!cell) return null;
    if (activeCell) activeCell.root.visible = false;
    activeCell = cell;
    group.visible = true;
    cell.root.visible = true;
    warmLight.position.set(cell.cx, 3.1, cell.cz);
    return cell;
  }

  function exit() {
    if (activeCell) activeCell.root.visible = false;
    activeCell = null;
    group.visible = false;
  }

  function update(dt) {
    if (!activeCell) return;
    if (activeCell.fan) activeCell.fan.rotation.y += dt * 5.2;
  }

  function collideInterior(x, z, r) {
    if (!activeCell) return false;
    if (Math.abs(x - activeCell.cx) > activeCell.halfW - r) return true;
    if (Math.abs(z - activeCell.cz) > activeCell.halfD - r) return true;
    return activeCell.colliders.some(c => Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r);
  }

  function nearestPrompt(x, z) {
    if (!activeCell) return null;
    if (Math.hypot(x - activeCell.exitX, z - activeCell.exitZ) < 1.5) {
      return { actionId: 'exit', labelHi: 'E · बाहर निकलें', labelEn: 'E · Exit Building' };
    }
    return activeCell.interactables.find(sp => Math.hypot(x - sp.x, z - sp.z) < 1.85) || null;
  }

  return {
    cells,
    get active() { return activeCell; },
    enter,
    exit,
    update,
    collideInterior,
    nearestPrompt
  };
}
