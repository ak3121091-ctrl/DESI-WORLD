import * as T from 'three';

export const WORLD_LIMIT = 455;
export const ROAD_COORDS = [-240, -78, 0, 78, 240];

export function riverZ(x) {
  return -165 + Math.sin(x / 65) * 11 + Math.sin(x / 28) * 3.2;
}

export function streamX(z) {
  return 158 + Math.sin(z / 48) * 9;
}

export function bridgeZ(x) {
  return riverZ(x);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Continuous world terrain heightfield: flat Rampur core, gentle rolling hills, elevated Pahadi Gaon, riverbeds, and bridges.
export function terrainY(x, z) {
  // Base natural hills outside central valley
  const rCenter = Math.hypot(x, z);
  let y = 0;

  // Eastern Pahadi hills & village plateau around (240, 0)
  const eastHill = smoothstep(172, 238, x) * (1 - smoothstep(-110, -145, z));
  const pahadiSlope = Math.sin(x * 0.022) * Math.cos(z * 0.021) * 2.2 + Math.sin((x + z) * 0.015) * 1.4;
  y += eastHill * (5.6 + Math.max(-1.2, pahadiSlope));

  // Flatten Pahadi Gaon village hub smoothly at 5.8m
  const dPahadi = Math.hypot(x - 240, z);
  if (dPahadi < 74) {
    const flatF = 1 - smoothstep(46, 74, dPahadi);
    y = y * (1 - flatF) + 5.8 * flatF;
  }

  // Western & Northern outer ridge hills beyond main villages
  if (x < -280) y += smoothstep(-280, -395, x) * (6.5 + Math.sin(z * 0.03) * 3.2);
  if (z < -285) y += smoothstep(-285, -405, z) * (7.2 + Math.cos(x * 0.025) * 3.5);
  if (z > 305) y += smoothstep(305, 420, z) * (6.2 + Math.sin(x * 0.028) * 2.8);

  // Keep Highway Mandi (-240, 0) & Nadipar (0, -240) pads level
  const dMandi = Math.hypot(x + 240, z);
  if (dMandi < 70) y *= smoothstep(46, 70, dMandi);
  const dNadipar = Math.hypot(x, z + 240);
  if (dNadipar < 72) y *= smoothstep(48, 72, dNadipar);

  // Smooth E-W road ramp up to Pahadi Gaon (z = 0, x from 165 to 215)
  if (Math.abs(z) < 8 && x > 165 && x < 215) {
    const ramp = smoothstep(168, 212, x) * 5.8;
    const blend = 1 - smoothstep(4.5, 8, Math.abs(z));
    y = y * (1 - blend) + ramp * blend;
  }

  // Main River channel depression vs bridge deck height
  const rz = riverZ(x);
  const dRiver = Math.abs(z - rz);
  const onMainBridge = ROAD_COORDS.some(rx => Math.abs(x - rx) < 5.2);
  if (onMainBridge && dRiver < 24) {
    const deck = 1.65 * (1 - smoothstep(10, 24, dRiver));
    y = Math.max(y, deck);
  } else if (dRiver < 13) {
    const carve = 1 - smoothstep(6.5, 13, dRiver);
    y = y * (1 - carve) - 1.35 * carve;
  }

  // Eastern Tributary stream channel vs bridges
  if (z > -155) {
    const sx = streamX(z);
    const dStream = Math.abs(x - sx);
    const onStreamBridge = [-78, 0, 78, 240].some(rz2 => Math.abs(z - rz2) < 4.8);
    if (onStreamBridge && dStream < 16) {
      const deck = 1.15 * (1 - smoothstep(6, 16, dStream));
      y = Math.max(y, deck);
    } else if (dStream < 9) {
      const carve = 1 - smoothstep(4, 9, dStream);
      y = y * (1 - carve) - 1.05 * carve;
    }
  }

  // Rampur central valley stays smoothly near 0
  if (rCenter < 115 && dRiver > 15) {
    const centerKeep = 1 - smoothstep(95, 115, rCenter);
    y *= (1 - centerKeep);
  }
  return y;
}

export function terrainNormal(x, z, out = new T.Vector3()) {
  const e = 0.8;
  const hL = terrainY(x - e, z);
  const hR = terrainY(x + e, z);
  const hD = terrainY(x, z - e);
  const hU = terrainY(x, z + e);
  return out.set(hL - hR, 2 * e, hD - hU).normalize();
}

export function surfaceType(x, z) {
  const dRiver = Math.abs(z - riverZ(x));
  if (dRiver < 22 && ROAD_COORDS.some(rx => Math.abs(x - rx) < 4.6)) return 'bridge';
  if (z > -155 && Math.abs(x - streamX(z)) < 15 && [-78, 0, 78, 240].some(rz => Math.abs(z - rz) < 4.4)) return 'bridge';
  if (dRiver < 8.5 || (z > -155 && Math.abs(x - streamX(z)) < 5.5)) return 'water';
  if (ROAD_COORDS.some(v => Math.abs(x - v) < 4.2 || Math.abs(z - v) < 4.2)) return 'asphalt';
  if (Math.abs(z - (132 + Math.sin(x / 48) * 4)) < 2.6) return 'dirt';
  if (Math.abs(z - (-235 + Math.sin(x / 55) * 3)) < 2.4 && Math.abs(x) < 250) return 'dirt';
  return 'grass';
}

export function nearRoad(x, z, margin) {
  return ROAD_COORDS.some(v => Math.abs(x - v) < margin || Math.abs(z - v) < margin);
}

export function buildWorld(scene, textures, weather) {
  let seed = 88241;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = a => a[Math.floor(rand() * a.length)];
  const range = (a, b) => a + rand() * (b - a);

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const cyl = new T.CylinderGeometry(1, 1, 1, 10);
  const cone = new T.CylinderGeometry(0.55, 1, 1, 9);
  const ico = new T.IcosahedronGeometry(1, 1);
  const lowIco = new T.IcosahedronGeometry(1, 0);

  const matte = new T.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.45 });
  const plasterMat = new T.MeshStandardMaterial({
    map: textures.wallTex,
    normalMap: textures.wallNormal,
    normalScale: new T.Vector2(0.55, 0.55),
    roughness: 0.92,
    envMapIntensity: 0.4
  });
  const roofMat = new T.MeshStandardMaterial({
    map: textures.roofTex,
    normalMap: textures.roofNormal,
    normalScale: new T.Vector2(0.65, 0.65),
    roughness: 0.84,
    envMapIntensity: 0.48
  });
  const barkMat = new T.MeshStandardMaterial({
    map: textures.barkTex,
    normalMap: textures.barkNormal,
    normalScale: new T.Vector2(0.7, 0.7),
    roughness: 0.95
  });

  // Foliage shader with GPU wind sway (0 CPU cost per frame!)
  const windUniforms = {
    uWindTime: { value: 0 },
    uWindAmp: { value: 0.25 }
  };
  const leafMat = new T.MeshStandardMaterial({
    map: textures.leafTex,
    roughness: 0.86,
    envMapIntensity: 0.52
  });
  leafMat.customProgramCacheKey = () => 'maati-leaf-wind';
  leafMat.onBeforeCompile = shader => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.uniforms.uWindAmp = windUniforms.uWindAmp;
    shader.vertexShader =
      'uniform float uWindTime; uniform float uWindAmp;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
           vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
           float wPhase = instPos.x * 0.13 + instPos.z * 0.17 + uWindTime * 2.1;
           float gust = sin(wPhase) * 0.09 + sin(wPhase * 1.9 + 1.1) * 0.04;
           transformed.x += gust * uWindAmp * (0.4 + max(0.0, position.y + 0.5));
           transformed.z += cos(wPhase * 0.8) * 0.05 * uWindAmp;
         #endif`
      );
  };

  const windowMat = new T.MeshStandardMaterial({
    color: 0x3b4d4c,
    roughness: 0.18,
    metalness: 0.35,
    envMapIntensity: 1.25,
    emissive: 0xffb96c,
    emissiveIntensity: 0
  });
  const lampMat = new T.MeshStandardMaterial({
    color: 0xf6deab,
    emissive: 0xffb65e,
    emissiveIntensity: 0
  });
  const portalMat = new T.MeshBasicMaterial({
    color: 0xffd268,
    transparent: true,
    opacity: 0.72,
    side: T.DoubleSide,
    depthWrite: false
  });

  const batches = new Map();
  const dummy = new T.Object3D();
  const col = new T.Color();

  function inst(geo, mat, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
    const key = geo.uuid + mat.uuid;
    if (!batches.has(key)) batches.set(key, { geo, mat, items: [] });
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    batches.get(key).items.push([dummy.matrix.clone(), color]);
  }
  const box = (x, y, z, a, b, c, color, rx = 0, ry = 0, rz = 0, mat = matte) =>
    inst(unitBox, mat, x, y, z, a, b, c, color, rx, ry, rz);

  function mesh(geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }

  // 1. Continuous displaced 1020x1020 terrain mesh with slope/river vertex tinting
  const terrainGeo = new T.PlaneGeometry(1020, 1020, 160, 160);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const tmpC = new T.Color();
  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vz = tPos.getZ(i);
    const vy = terrainY(vx, vz);
    tPos.setY(i, vy);
    if (vy < -0.25) {
      tmpC.setHex(0x9a895d); // sandy riverbed
    } else if (vy > 6.4) {
      tmpC.setHex(0x7c8e51).lerp(new T.Color(0x8a7d5c), Math.min(1, (vy - 6.4) / 7));
    } else {
      tmpC.setHex(0xb4b898);
    }
    tColors[i * 3] = tmpC.r;
    tColors[i * 3 + 1] = tmpC.g;
    tColors[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new T.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();
  const groundMat = new T.MeshStandardMaterial({
    map: textures.landTex,
    normalMap: textures.grainNormal,
    normalScale: new T.Vector2(0.32, 0.32),
    vertexColors: true,
    roughness: 0.96
  });
  weather.registerWetMaterial(groundMat, 0.96, false);
  const ground = mesh(terrainGeo, groundMat);
  ground.receiveShadow = true;

  // 2. Road ribbons hugging terrainY(x, z) + wet road shader!
  const roadTex = textures.noise.clone();
  roadTex.needsUpdate = true;
  roadTex.repeat.set(1, 55);
  const roadNorm = textures.grainNormal.clone();
  roadNorm.needsUpdate = true;
  roadNorm.repeat.set(2, 65);
  const roadMat = new T.MeshStandardMaterial({
    color: 0x5c5c55,
    map: roadTex,
    normalMap: roadNorm,
    normalScale: new T.Vector2(0.45, 0.45),
    roughness: 0.95,
    metalness: 0.08
  });
  weather.registerWetMaterial(roadMat, 0.95, true, textures.puddleMask);

  const shoulderMat = new T.MeshStandardMaterial({
    color: 0xb0986a,
    map: textures.noise,
    roughness: 0.98
  });
  weather.registerWetMaterial(shoulderMat, 0.98, false);

  function terrainRibbon(points, width, yOff, material, skipFn = null) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i];
      const next = points[Math.min(points.length - 1, i + 1)];
      const prev = points[Math.max(0, i - 1)];
      const tx = next[0] - prev[0], tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      const x1 = x - nx * (width / 2), z1 = z - nz * (width / 2);
      const x2 = x + nx * (width / 2), z2 = z + nz * (width / 2);
      pos.push(x1, terrainY(x1, z1) + yOff, z1, x2, terrainY(x2, z2) + yOff, z2);
      uv.push(0, i * 0.25, 1, i * 0.25);
      if (i < points.length - 1 && (!skipFn || !skipFn(x, z))) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = mesh(g, material);
    m.receiveShadow = true;
    return m;
  }

  for (const x of ROAD_COORDS) {
    const pts = [];
    for (let z = -455; z <= 455; z += 5) pts.push([x, z]);
    terrainRibbon(pts, 10.6, 0.032, shoulderMat);
    terrainRibbon(pts, 7.8, 0.058, roadMat);
    for (let z = -440; z < 445; z += 8) {
      if (ROAD_COORDS.some(v => Math.abs(z - v) < 6.5)) continue;
      box(x, terrainY(x, z) + 0.072, z, 0.11, 0.015, 2.9, Math.abs(x) < 90 ? 0xd9c27c : 0xc0ae7a);
    }
  }
  for (const z of ROAD_COORDS) {
    const pts = [];
    for (let x = -455; x <= 455; x += 5) pts.push([x, z]);
    terrainRibbon(pts, 10.6, 0.034, shoulderMat);
    terrainRibbon(pts, 7.8, 0.062, roadMat);
    for (let x = -440; x < 445; x += 8) {
      if (ROAD_COORDS.some(v => Math.abs(x - v) < 6.5)) continue;
      box(x, terrainY(x, z) + 0.076, z, 2.9, 0.015, 0.11, Math.abs(z) < 90 ? 0xd9c27c : 0xc0ae7a);
    }
  }

  // Farm dirt tracks (south fields & north Nadipar lane)
  const dirtMat = new T.MeshStandardMaterial({ color: 0xb19968, map: textures.noise, roughness: 0.98 });
  weather.registerWetMaterial(dirtMat, 0.98, false);
  const southTrack = [];
  for (let x = -420; x <= 420; x += 6) southTrack.push([x, 132 + Math.sin(x / 48) * 4]);
  terrainRibbon(southTrack, 3.8, 0.038, dirtMat);
  const northTrack = [];
  for (let x = -255; x <= 255; x += 6) northTrack.push([x, -235 + Math.sin(x / 55) * 3]);
  terrainRibbon(northTrack, 3.5, 0.038, dirtMat);

  // Inner village paved alleys
  for (const [a, b, z] of [[-68, -8, 40], [-68, -8, -40], [18, 68, -40], [50, 68, 40]]) {
    const pts = [];
    for (let x = a; x <= b; x += 2) pts.push([x, z + Math.sin(x * 0.22) * 0.45]);
    terrainRibbon(pts, 2.7, 0.04, dirtMat);
  }

  // 3. Reflective Animated Rivers, Tributary, Pond & Lake
  const waterN1 = textures.waterNormal.clone();
  waterN1.needsUpdate = true;
  waterN1.repeat.set(8, 2);
  const waterMat = new T.MeshStandardMaterial({
    color: 0x3b706d,
    normalMap: waterN1,
    normalScale: new T.Vector2(0.75, 0.75),
    metalness: 0.42,
    roughness: 0.11,
    envMapIntensity: 1.65,
    side: T.DoubleSide
  });

  const waterLine = [];
  for (let x = -465; x <= 465; x += 4) waterLine.push([x, riverZ(x)]);
  function waterStrip(points, width, y, mat) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i];
      const next = points[Math.min(points.length - 1, i + 1)];
      const prev = points[Math.max(0, i - 1)];
      const tx = next[0] - prev[0], tz = next[1] - prev[1];
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      pos.push(x - nx * width * 0.5, y, z - nz * width * 0.5, x + nx * width * 0.5, y, z + nz * width * 0.5);
      uv.push(i / 10, 0, i / 10, 1);
      if (i < points.length - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = mesh(g, mat);
    m.receiveShadow = true;
    return m;
  }
  waterStrip(waterLine, 16.5, -0.18, waterMat);

  const streamLine = [];
  for (let z = -160; z <= 460; z += 5) streamLine.push([streamX(z), z]);
  waterStrip(streamLine, 10.5, -0.16, waterMat);

  // Rampur Pond & Pahadi Lake
  inst(cyl, matte, 41, 0.04, 41, 9.4, 0.12, 6.8, 0x998050);
  const pond = mesh(new T.CircleGeometry(1, 48), waterMat, 41, 0.13, 41);
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(8.6, 6.1, 1);
  pond.receiveShadow = true;

  const lakeBaseY = terrainY(295, -245);
  const lake = mesh(new T.CircleGeometry(1, 48), waterMat, 295, Math.max(-0.1, lakeBaseY - 0.1), -245);
  lake.rotation.x = -Math.PI / 2;
  lake.scale.set(22, 16, 1);
  lake.receiveShadow = true;

  // 4. Bridges with stone arches, railings & lights!
  const colliders = [];
  const streetLights = [];
  for (const x of ROAD_COORDS) {
    const z = bridgeZ(x);
    const yDeck = 1.65;
    box(x, yDeck - 0.14, z, 9.4, 0.28, 30, 0xa89b7e, 0, 0, 0, plasterMat);
    for (const pz of [-9.5, 0, 9.5]) {
      for (const px of [-3.6, 3.6]) {
        box(x + px, 0.25, z + pz, 1.35, 2.7, 1.8, 0x897d63, 0, 0, 0, plasterMat);
      }
    }
    for (const s of [-1, 1]) {
      box(x + s * 4.35, yDeck + 0.72, z, 0.22, 0.18, 29, 0xb5aa92);
      for (let k = -13; k <= 13; k += 3.25) {
        box(x + s * 4.35, yDeck + 0.42, z + k, 0.26, 0.75, 0.26, 0xa4977b);
      }
      // Bridge lamps
      box(x + s * 4.4, yDeck + 1.45, z - 8, 0.14, 1.4, 0.14, 0x4b5049);
      box(x + s * 4.15, yDeck + 2.15, z - 8, 0.42, 0.16, 0.24, 0xf2d99d, 0, 0, 0, lampMat);
      streetLights.push({ x: x + s * 4.15, y: yDeck + 2.1, z: z - 8 });
    }
  }
  for (const z of [-78, 0, 78, 240]) {
    const x = streamX(z);
    const yDeck = 1.15;
    box(x, yDeck - 0.12, z, 18, 0.24, 8.8, 0xa4987d, 0, 0, 0, plasterMat);
    for (const s of [-1, 1]) {
      box(x, yDeck + 0.62, z + s * 4.1, 17.5, 0.16, 0.2, 0x998869);
      for (let k = -7; k <= 7; k += 3.5) box(x + k, yDeck + 0.35, z + s * 4.1, 0.22, 0.65, 0.22, 0x89765a);
    }
  }

  // Nadipar River Ghat (stone steps + moored wooden boat!)
  const ghatY = terrainY(18, riverZ(18) - 9);
  for (let s = 0; s < 5; s++) {
    box(18, ghatY + 0.3 - s * 0.16, riverZ(18) - 10 + s * 1.1, 8, 0.2, 1.2, 0xa89471, 0, 0, 0, plasterMat);
  }
  // Wooden boat bobbing near ghat
  const boatGroup = new T.Group();
  const boatMat = new T.MeshStandardMaterial({ color: 0x6f4b2d, roughness: 0.85 });
  const hull = new T.Mesh(new T.BoxGeometry(1.7, 0.52, 4.6), boatMat);
  boatGroup.add(hull);
  const bench = new T.Mesh(new T.BoxGeometry(1.4, 0.1, 0.45), new T.MeshStandardMaterial({ color: 0x8d653f }));
  bench.position.y = 0.24;
  boatGroup.add(bench);
  boatGroup.position.set(22, -0.05, riverZ(22) - 4.2);
  boatGroup.rotation.y = 0.25;
  scene.add(boatGroup);

  // Distant mountain silhouette rings around horizon
  for (let i = 0; i < 58; i++) {
    const a = (i / 58) * Math.PI * 2;
    const r = range(470, 560);
    inst(ico, plasterMat, Math.sin(a) * r, range(-10, 6), Math.cos(a) * r, range(35, 85), range(24, 68), range(35, 78), pick([0x7b7d58, 0x6c744c, 0x857d5a, 0x6a6e4a]), 0, rand() * 6, 0);
  }

  // 5. Farms, bunds, irrigation channels & crops across expanded valleys
  const fieldColors = [0x829d39, 0x9aab46, 0xb19a44, 0x71933a, 0x8e9946, 0xc4a438];
  const fieldRecords = [];
  for (let gx = -8; gx <= 8; gx++) {
    for (let gz = -8; gz <= 8; gz++) {
      const x = gx * 48 + 24;
      const z = gz * 48 + 24;
      if (Math.abs(x) > 410 || Math.abs(z) > 410) continue;
      if (Math.abs(x) < 130 && Math.abs(z) < 130) continue; // Rampur town
      if (Math.hypot(x - 240, z) < 76 || Math.hypot(x + 240, z) < 76 || Math.hypot(x, z + 240) < 76) continue;
      if (Math.abs(z - riverZ(x)) < 32 || Math.abs(x - streamX(z)) < 26 || Math.abs(z - 132) < 25) continue;
      if (Math.abs(x - 128) < 28 && Math.abs(z - 23) < 28) continue;
      if (Math.hypot(x - 295, z + 245) < 42) continue;
      if (ROAD_COORDS.some(v => Math.abs(x - v) < 25 || Math.abs(z - v) < 25)) continue;
      const fy = terrainY(x, z);
      if (fy > 7.5) continue; // Skip steep hilltops
      const color = pick(fieldColors);
      box(x, fy + 0.035, z, 42, 0.07, 42, color, 0, 0, 0, matte);
      fieldRecords.push({ x, z, y: fy, color });
      box(x - 21.5, fy + 0.11, z, 0.55, 0.22, 44, 0x8f7641);
      box(x, fy + 0.11, z - 21.5, 44, 0.22, 0.55, 0x8f7641);
      const lush = rand() > 0.28;
      for (let j = -18; j <= 18; j += 3) {
        box(x + j, fy + 0.11, z, 0.2, 0.08, 40, lush ? 0x5d7a29 : 0x816837);
        if (lush) {
          for (let k = -17; k <= 17; k += 6.5) {
            inst(lowIco, leafMat, x + j, fy + 0.29 + rand() * 0.14, z + k, 0.44, range(0.28, 0.54), 1.5, pick([color, 0x789132, 0x9ba848]));
          }
        }
      }
      // Occasional haystack on farm edge
      if (rand() < 0.24) {
        inst(cone, matte, x + 16, fy + 1.1, z + 16, 1.5, 2.2, 1.5, 0xc3a252);
        colliders.push({ x: x + 16, z: z + 16, w: 2.6, d: 2.6 });
      }
    }
  }

  // 6. Detailed Indian Village Buildings (plaster + brick normal maps, chajjas, porches, roof tanks)
  const walls = [0xd8b176, 0xd9ba92, 0xc08d5e, 0xe2c79d, 0xc88b61, 0xccb28b, 0xc2b994];
  const roofs = [0x9c5338, 0xa85838, 0x7c5038, 0xb45f3e, 0x916140];

  function sign(text, x, y, z, bg, rotY = 0, w = 3.8, h = 0.95) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#ecd198';
    g.lineWidth = 6;
    g.strokeRect(7, 7, 498, 114);
    g.fillStyle = '#fff2ce';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = "bold 48px 'Nirmala UI', system-ui, sans-serif";
    g.fillText(text, 256, 66, 475);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const m = mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: 0.85, side: T.DoubleSide }), x, y, z);
    m.rotation.y = rotY;
    m.castShadow = true;
    return m;
  }

  function house(x, z, w, d, h, flat = false, customWall = null, customRoof = null) {
    const by = terrainY(x, z);
    const wall = customWall || pick(walls);
    const roof = customRoof || pick(roofs);
    colliders.push({ x, z, w: w + 0.6, d: d + 0.6 });
    // Stone plinth / chabutra
    box(x, by + 0.2, z, w + 0.9, 0.42, d + 0.9, 0x866e4e, 0, 0, 0, plasterMat);
    // Main plastered brick walls
    box(x, by + h / 2 + 0.35, z, w, h, d, wall, 0, 0, 0, plasterMat);
    // Lower damp-resistant plinth skirting
    box(x, by + 0.66, z, w + 0.08, 0.44, d + 0.08, 0x947350);

    if (flat) {
      box(x, by + h + 0.44, z, w + 0.55, 0.26, d + 0.55, 0x9e8667);
      for (const s of [-1, 1]) {
        box(x + s * (w / 2), by + h + 0.78, z, 0.18, 0.62, d + 0.26, wall, 0, 0, 0, plasterMat);
        box(x, by + h + 0.78, z + s * (d / 2), w, 0.62, 0.18, wall, 0, 0, 0, plasterMat);
      }
      // Roof Syntex water tank + charpai
      if (rand() > 0.38) {
        inst(cyl, matte, x + w * 0.26, by + h + 1.08, z - d * 0.2, 0.54, 1.15, 0.54, 0x2d3f44);
        inst(cyl, matte, x + w * 0.26, by + h + 1.68, z - d * 0.2, 0.45, 0.1, 0.45, 0x1e2c30);
        box(x - w * 0.2, by + h + 0.64, z, 1.35, 0.22, 1.25, 0x9f825a);
      }
    } else {
      const rise = 1.45;
      const angle = Math.atan2(rise, d / 2 + 0.42);
      const len = Math.hypot(d / 2 + 0.42, rise);
      for (const s of [-1, 1]) {
        box(x + s * (w / 2 - 0.04), by + h + 0.52, z, 0.14, 0.46, d, wall, 0, 0, 0, plasterMat);
        for (let k = 0; k < 5; k++) {
          const width = d * (1 - k / 5);
          box(x + s * (w / 2 - 0.04), by + h + 0.68 + k * 0.27, z, 0.15, 0.29, width, wall);
        }
        box(x, by + h + 0.5 + rise / 2, z + s * (d / 4 + 0.19), w + 0.9, 0.18, len, roof, s * angle, 0, 0, roofMat);
      }
      box(x, by + h + 0.58 + rise, z, w + 0.96, 0.22, 0.28, roof, 0, 0, 0, roofMat);
    }

    // Windows with wooden shutters, iron bars, & chajjas
    for (const s of [-1, 1]) {
      const zz = z + s * (d / 2 + 0.05);
      for (const a of [-0.29, 0.29]) {
        box(x + w * a, by + 1.98, zz, 1.06, 1.08, 0.14, 0x5c4632);
        box(x + w * a, by + 2.0, zz + s * 0.075, 0.8, 0.8, 0.06, 0x3b4d4c, 0, 0, 0, windowMat);
        box(x + w * a, by + 2.0, zz + s * 0.12, 0.055, 0.84, 0.04, 0xb8925b);
        box(x + w * a, by + 2.58, zz + s * 0.18, 1.24, 0.1, 0.38, 0x9b7952, s * 0.18); // chajja sunshade
        box(x + w * a, by + 1.44, zz + s * 0.12, 1.16, 0.12, 0.26, 0x9d7950);
      }
    }
    // Front door, porch overhang & pillars
    box(x, by + 1.3, z + d / 2 + 0.07, 1.08, 2.08, 0.15, 0x62482f);
    box(x, by + 2.42, z + d / 2 + 0.12, 1.38, 0.15, 0.26, 0x76573d);
    box(x + 0.32, by + 1.32, z + d / 2 + 0.17, 0.09, 0.09, 0.08, 0xd8b464);
    box(x, by + 0.26, z + d / 2 + 0.72, 2.1, 0.28, 1.4, 0x9b8466);
    box(x, by + 2.66, z + d / 2 + 0.72, 2.25, 0.13, 1.45, roof, 0.12, 0, 0, roofMat);
    for (const ps of [-0.9, 0.9]) {
      box(x + ps, by + 1.48, z + d / 2 + 1.28, 0.14, 2.25, 0.14, 0x7a5738);
    }

    // Side windows & boundary courtyard wall
    for (const s of [-1, 1]) {
      const xx = x + s * (w / 2 + 0.045);
      for (const dz of [-d * 0.25, d * 0.25]) {
        box(xx, by + 1.98, z + dz, 0.14, 1.05, 1.05, 0x5c4632);
        box(xx + s * 0.075, by + 2.0, z + dz, 0.06, 0.78, 0.8, 0x3b4d4c, 0, 0, 0, windowMat);
        box(xx + s * 0.12, by + 2.0, z + dz, 0.04, 0.8, 0.055, 0xb8925b);
      }
      box(x, by + h + 0.18, z + s * (d / 2 + 0.04), w + 0.1, 0.16, 0.14, 0xb69062);
    }
    if (rand() < 0.62) {
      const bx = w / 2 + 1.1, bz = d / 2 + 1.35;
      for (const s of [-1, 1]) {
        box(x + s * bx, by + 0.36, z, 0.18, 0.72, bz * 2, 0xa48157, 0, 0, 0, plasterMat);
        box(x + s * bx, by + 0.74, z, 0.24, 0.1, bz * 2 + 0.12, 0xc19c6a);
      }
      box(x, by + 0.36, z - bz, bx * 2, 0.72, 0.18, 0xa48157, 0, 0, 0, plasterMat);
      box(x, by + 0.74, z - bz, bx * 2 + 0.15, 0.1, 0.24, 0xc19c6a);
    }
  }

  // Build Rampur houses
  for (let x = -110; x <= 110; x += 20) {
    for (let z = -110; z <= 110; z += 20) {
      if (ROAD_COORDS.some(v => Math.abs(x - v) < 11 || Math.abs(z - v) < 11)) continue;
      if (Math.abs(x - 8) < 10 && Math.abs(z - 36) < 14) continue;
      if (Math.hypot(x - 41, z - 41) < 14) continue;
      if (Math.hypot(x - 48, z + 15) < 14) continue;
      if (Math.hypot(x + 59, z + 15) < 11) continue;
      if (Math.hypot(x - 24, z - 62) < 15) continue;
      if (Math.hypot(x + 16, z - 26) < 12) continue;
      if (Math.hypot(x - 16, z + 26) < 12) continue;
      house(x + range(-1, 1), z + range(-1, 1), range(6.2, 9.2), range(5.6, 8.4), range(2.8, 4.1), rand() < 0.42);
    }
  }
  for (const x of [-14, 14]) {
    for (const z of [-58, -38, -18, 18, 58]) {
      if (x === 14 && (z === 18 || z === -18)) continue;
      if (x === -14 && (z === 18 || z === -38)) continue;
      house(x, z, range(6, 7.8), range(5.5, 6.8), range(2.8, 3.8), rand() < 0.4);
    }
  }

  // Nearby Village Clusters: Nadipar, Pahadi Gaon, Highway Mandi!
  const nearbyHouses = [
    // Nadipar (north of river around x:-50..50, z:-270..-210)
    [-42, -220], [-22, -220], [22, -220], [42, -220], [-42, -260], [20, -260], [42, -260], [-18, -262],
    // Pahadi Gaon (east around x:215..275, z:-50..50)
    [220, -34], [258, -34], [222, 34], [260, 34], [262, -14], [218, -14], [262, 16],
    // Highway Mandi (west around x:-275..-215, z:-50..50)
    [-220, -36], [-260, -36], [-220, 36], [-260, 36], [-262, 16], [-262, -16]
  ];
  for (const [hx, hz] of nearbyHouses) {
    house(hx + range(-1, 1), hz + range(-1, 1), range(6.0, 8.5), range(5.4, 7.8), range(2.8, 3.9), rand() < 0.45);
  }

  // Rampur Temple (with shikhara, kalash, mandap pillars & flag)
  box(48, 0.38, -15, 13.5, 0.76, 11.5, 0xa88f67, 0, 0, 0, plasterMat);
  box(48, 2.25, -15, 8.2, 3.8, 7.2, 0xd4a66e, 0, 0, 0, plasterMat);
  box(48, 1.95, -11.35, 1.9, 2.75, 0.14, 0x60442b);
  for (let i = 0; i < 6; i++) {
    const w = 7.2 - i * 0.9;
    box(48, 4.35 + i * 0.74, -15, w, 0.75, w, i % 2 ? 0xbd7d42 : 0xdb9e55);
  }
  inst(cone, matte, 48, 9.2, -15, 0.34, 1.1, 0.34, 0xe0b65e);
  box(48.35, 10.1, -15, 0.7, 0.4, 0.05, 0xe87b28); // saffron flag
  colliders.push({ x: 48, z: -15, w: 13.5, d: 11.5 });

  // Water Tower
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(-59 + a * 1.6, 3.5, -15 + b * 1.6, 0.28, 7, 0.28, 0x62675e);
  for (const h of [2, 4, 6]) for (const s of [-1, 1]) {
    box(-59, h, -15 + s * 1.6, 3.5, 0.14, 0.14, 0x62675e);
    box(-59 + s * 1.6, h, -15, 0.14, 0.14, 3.5, 0x62675e);
  }
  inst(cyl, matte, -59, 8.1, -15, 2.6, 2.7, 2.6, 0x879386);
  inst(cone, matte, -59, 9.6, -15, 2.6, 0.5, 2.6, 0x69776e);
  colliders.push({ x: -59, z: -15, w: 6, d: 6 });

  // Rampur Welcome Gateway
  for (const x of [-5.5, 5.5]) {
    box(x, 0.35, -12, 1.5, 0.7, 1.5, 0xa1845d, 0, 0, 0, plasterMat);
    box(x, 2.9, -12, 0.8, 5.4, 0.8, 0xc39b64, 0, 0, 0, plasterMat);
    for (const y of [1.05, 4.85, 5.45]) box(x, y, -12, 1.05, 0.22, 1.05, 0xad7847);
    colliders.push({ x, z: -12, w: 1.2, d: 1.2 });
  }
  box(0, 5.8, -12, 12.2, 0.82, 0.96, 0xb78148);
  box(0, 6.28, -12, 12.8, 0.24, 1.28, 0x95613e);
  sign('रामपुर  •  स्वागत है', 0, 5.78, -11.48, '#775135', 0, 7.6, 0.62);
  sign('रामपुर  •  स्वागत है', 0, 5.78, -12.52, '#775135', Math.PI, 7.6, 0.62);

  // School Courtyard
  const sy = terrainY(128, 26);
  box(128, sy + 0.08, 26, 25, 0.16, 20, 0xa99872, 0, 0, 0, plasterMat);
  box(128, sy + 2.2, 31, 22, 4.2, 6.4, 0xd0a471, 0, 0, 0, plasterMat);
  box(128, sy + 4.44, 31, 23, 0.28, 7.2, 0xa36642, 0, 0, 0, roofMat);
  box(128, sy + 3.76, 27.2, 22.5, 0.19, 1.6, 0xa96c43);
  for (let x = 118; x <= 138; x += 4) {
    box(x, sy + 1.92, 26.55, 0.21, 3.7, 0.21, 0xb58553);
    box(x, sy + 2.12, 27.74, 1.7, 1.45, 0.12, 0x5f513b);
    box(x, sy + 2.15, 27.65, 1.39, 1.17, 0.07, 0x405351, 0, 0, 0, windowMat);
  }
  box(128, sy + 1.4, 27.65, 1.4, 2.5, 0.13, 0x765434);
  for (const x of [115.6, 140.4]) {
    box(x, sy + 0.54, 26, 0.22, 1.08, 20, 0x9d8259);
    colliders.push({ x, z: 26, w: 0.3, d: 20 });
  }
  colliders.push({ x: 128, z: 31, w: 22, d: 6.4 });
  sign('राजकीय विद्यालय', 128, sy + 4.05, 26.36, '#765438', Math.PI);
  inst(cyl, matte, 128, sy + 2.8, 20, 0.045, 5.4, 0.045, 0x8d8b76);
  for (const [j, color] of [0xe58c3e, 0xe8ddc1, 0x548343].entries()) {
    box(128.62, sy + 5.07 - j * 0.16, 20, 1.2, 0.16, 0.035, color);
  }

  // Bus shelters across villages
  for (const [bx, bz, label] of [
    [-9.1, -52.2, 'रामपुर बस स्टॉप'],
    [231, -52, 'पहाड़ी बस अड्डा'],
    [-231, 48, 'मंडी चौक'],
    [-9.1, -212, 'नदी पार स्टॉप']
  ]) {
    const by = terrainY(bx, bz);
    for (const x of [bx - 1.5, bx + 1.5]) for (const z of [bz - 1, bz + 1]) box(x, by + 1.38, z, 0.12, 2.76, 0.12, 0x686e61);
    box(bx, by + 2.8, bz, 3.6, 0.18, 2.6, 0x667e73);
    box(bx, by + 0.66, bz - 0.4, 2.6, 0.16, 0.55, 0x886747);
    sign(label, bx, by + 2.45, bz + 1.32, '#476457');
  }

  // Market stalls (Bazaar, Chai Ghar, Mandi)
  for (const [x, z, txt] of [
    [-14, 18, 'गाँव बाज़ार'],
    [14, -18, 'चाय घर'],
    [-14, -38, 'अनाज मंडी'],
    [-234, -18, 'राजमार्ग मंडी'],
    [234, -14, 'पहाड़ी हाट']
  ]) {
    const by = terrainY(x, z);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * 1.8, by + 1.5, z + b * 1.1, 0.11, 3, 0.11, 0x785638);
    for (let j = 0; j < 10; j++) box(x - 1.8 + j * 0.4, by + 3.02, z, 0.405, 0.13, 2.7, j % 2 ? 0xe3c593 : 0xb45636);
    box(x, by + 0.9, z, 3.4, 0.18, 1.8, 0x88623c);
    for (let j = 0; j < 12; j++) {
      inst(lowIco, matte, x + range(-1.45, 1.45), by + 1.1 + rand() * 0.12, z + range(-0.6, 0.6), 0.19, 0.17, 0.19, pick([0xb9a13b, 0xb05a31, 0x71953a]));
    }
    sign(txt, x, by + 2.55, z + 1.37, '#774128');
    colliders.push({ x, z, w: 3.6, d: 2.2 });
  }

  // 7. Special Enterable Buildings (3 Homes + Shops + Hotels + Garages!)
  const doors = [];
  const homes = [];

  function registerDoor(id, type, titleHi, titleEn, dx, dz, exitYaw) {
    const dy = terrainY(dx, dz);
    doors.push({ id, type, titleHi, titleEn, x: dx, y: dy, z: dz, exitX: dx, exitZ: dz, exitYaw });
    // Glowing golden entrance ring & doorway sign marker
    const ring = new T.Mesh(new T.RingGeometry(0.62, 0.85, 28), portalMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(dx, dy + 0.08, dz);
    scene.add(ring);
  }

  // 3 Character Homes (enterable into furnished interiors!)
  const homeOrigins = [[0, 43], [-8, 56], [8, -34]];
  const homeLabels = [
    ['आशुतोष का घर', "Ashutosh's House"],
    ['अंकित का घर', "Ankit's House"],
    ['नितीश का घर', "Nitesh's House"]
  ];
  for (let owner = 0; owner < 3; owner++) {
    const origin = homeOrigins[owner];
    let spot = null;
    for (let radius = 12; radius <= 74 && !spot; radius += 4) {
      for (let k = 0; k < 24 && !spot; k++) {
        const a = (k * Math.PI) / 12;
        const x = Math.round(origin[0] + Math.cos(a) * radius);
        const z = Math.round(origin[1] + Math.sin(a) * radius);
        if (nearRoad(x, z, 10)) continue;
        if (colliders.some(c => Math.abs(x - c.x) < 4.2 + c.w / 2 && Math.abs(z - c.z) < 4.8 + c.d / 2)) continue;
        if (homes.some(h => Math.abs(x - h.x) < 10 && Math.abs(z - h.z) < 11)) continue;
        if ([[-14, 18], [14, -18], [-14, -38], [19, 10], [41, 41], [-16, 26], [16, -26], [24, 62]].some(([u, v]) => Math.hypot(x - u, z - v) < 10)) continue;
        spot = { x, z, owner };
      }
    }
    if (!spot) continue;
    const { x, z } = spot;
    homes.push(spot);
    house(x, z, 6.6, 7.2, 3.1, owner === 1, [0xdcb880, 0xc8d2be, 0xd8a87e][owner], [0xa25537, 0x745842, 0x8e4c36][owner]);
    sign(homeLabels[owner][0], x, terrainY(x, z) + 2.95, z + 3.72, '#694b32', 0, 2.7, 0.65);
    registerDoor(`home-${owner}`, 'home', homeLabels[owner][0], homeLabels[owner][1], x, z + 4.9, 0);
  }

  // Enterable Shop, Hotel, and Garages
  function specialBuilding(id, type, titleHi, titleEn, x, z, w, d, h, wallColor, roofColor, signBg) {
    house(x, z, w, d, h, type === 'garage', wallColor, roofColor);
    const by = terrainY(x, z);
    // Extra striped awning or garage bay trim
    if (type === 'shop' || type === 'hotel') {
      for (let j = 0; j < 8; j++) {
        box(x - 2.2 + j * 0.63, by + 2.65, z + d / 2 + 0.9, 0.62, 0.14, 1.8, j % 2 ? 0xf2d9a0 : 0xc05232, 0.18);
      }
    } else if (type === 'garage') {
      box(x, by + 1.5, z + d / 2 + 0.08, 3.4, 2.7, 0.18, 0x3b484f); // wide shutter door
      box(x, by + 2.95, z + d / 2 + 0.15, 3.6, 0.18, 0.25, 0xe8b548);
    }
    sign(titleHi, x, by + 3.45, z + d / 2 + 0.2, signBg, 0, 4.2, 0.85);
    registerDoor(id, type, titleHi, titleEn, x, z + d / 2 + 1.65, 0);
  }

  specialBuilding('shop-rampur', 'shop', 'शर्मा किराना स्टोर', 'Sharma General Store', -16, 26, 7.6, 6.4, 3.3, 0xe5ca98, 0x994c34, '#6b3e24');
  specialBuilding('hotel-rampur', 'hotel', 'माटी ढाबा व होटल', 'Maati Dhaba & Hotel', 16, -26, 8.8, 7.0, 3.5, 0xdca96e, 0x8d4a31, '#7a3420');
  specialBuilding('garage-rampur', 'garage', 'विश्वकर्मा मोटर गैराज', 'Vishwakarma Motor Garage', 24, 62, 9.2, 7.6, 3.8, 0x9cb2b4, 0x566466, '#2e4752');
  specialBuilding('shop-nadipar', 'shop', 'नदी पार डेयरी स्टोर', 'Nadipar Dairy & Shop', -16, -226, 7.4, 6.2, 3.2, 0xdfd3b4, 0x7e543a, '#3d5e4f');
  specialBuilding('hotel-highway', 'hotel', 'राजमार्ग ढाबा होटल', 'Highway Motel & Dhaba', -222, -20, 8.8, 7.0, 3.5, 0xd4a472, 0x934a31, '#6f3220');
  specialBuilding('garage-pahadi', 'garage', 'पहाड़ी ऑटो गैराज', 'Pahadi Auto Garage', 222, 20, 8.8, 7.2, 3.7, 0xaab7b0, 0x54625e, '#32484e');

  // 8. Realistic Multi-branch Trees, Palms & Banyan Groves
  function tree(x, z, scale = 1, kind = 'neem') {
    const by = terrainY(x, z);
    if (by < -0.15) return;
    const h = (kind === 'banyan' ? 4.3 : kind === 'palm' ? range(5.2, 7.4) : range(3.1, 4.7)) * scale;
    if (kind === 'palm') {
      // Curved segmented coconut/date palm trunk
      let cx = x, cz = z;
      const leanX = range(-0.18, 0.18), leanZ = range(-0.18, 0.18);
      for (let s = 0; s < 6; s++) {
        const segH = h / 6;
        inst(cone, barkMat, cx, by + s * segH + segH * 0.5, cz, (0.24 - s * 0.02) * scale, segH * 1.08, (0.24 - s * 0.02) * scale, 0x6f533b, leanZ * 0.35, 0, -leanX * 0.35);
        cx += leanX * scale;
        cz += leanZ * scale;
      }
      // Radiating palm fronds
      for (let f = 0; f < 8; f++) {
        const a = (f / 8) * Math.PI * 2 + rand() * 0.25;
        inst(lowIco, leafMat, cx + Math.cos(a) * 1.2 * scale, by + h - 0.1, cz + Math.sin(a) * 1.2 * scale, 0.55 * scale, 0.16 * scale, 1.85 * scale, pick([0x4d7b33, 0x608b39, 0x6c9640]), 0.35, -a + Math.PI / 2, 0);
      }
      return;
    }

    // Tapered trunk with root flare + limbs
    inst(cone, barkMat, x, by + h * 0.5, z, 0.34 * scale, h, 0.34 * scale, 0x6a4932);
    inst(cone, barkMat, x, by + 0.35 * scale, z, 0.55 * scale, 0.7 * scale, 0.55 * scale, 0x5c3f2b);

    const radius = (kind === 'banyan' ? 4.4 : kind === 'pine' ? 1.8 : range(1.85, 2.65)) * scale;
    const leafColors = kind === 'pine'
      ? [0x3d6235, 0x486e3b, 0x32552d, 0x527841]
      : [0x4c7333, 0x5f8238, 0x6e8d3d, 0x416830, 0x769442];

    if (kind === 'pine') {
      for (let tier = 0; tier < 4; tier++) {
        const r = radius * (1 - tier * 0.2);
        inst(cone, leafMat, x, by + h * 0.45 + tier * 0.9 * scale, z, r, 1.45 * scale, r, pick(leafColors));
      }
      return;
    }

    // Primary angled branches
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57 + rand() * 0.5;
      inst(cone, barkMat, x + Math.sin(a) * 0.55 * scale, by + h * 0.78, z + Math.cos(a) * 0.55 * scale, 0.14 * scale, h * 0.58, 0.14 * scale, 0x6a4932, 0.58 * Math.cos(a), 0, -0.58 * Math.sin(a));
    }

    // Rich multi-tier canopy clusters
    for (let j = 0; j < 7; j++) {
      const a = j * 0.9 + rand() * 0.4;
      const dx = Math.sin(a) * radius * 0.56;
      const dz = Math.cos(a) * radius * 0.56;
      inst(ico, leafMat, x + dx, by + h + range(-0.15, 0.7) * scale, z + dz, radius * 0.74, radius * range(0.45, 0.66), radius * 0.74, pick(leafColors), 0, rand() * 6);
    }
    inst(ico, leafMat, x, by + h + radius * 0.44, z, radius * 0.84, radius * 0.62, radius * 0.84, pick(leafColors));
    for (let j = 0; j < 18; j++) {
      const a = rand() * 6.283, r = range(0.5, 1.15) * radius;
      inst(lowIco, leafMat, x + Math.sin(a) * r, by + h + range(-0.28, 0.62) * radius, z + Math.cos(a) * r, radius * 0.3, radius * range(0.18, 0.3), radius * 0.3, pick(leafColors));
    }
    if (kind === 'banyan') {
      for (let j = 0; j < 9; j++) {
        const a = (j * 6.28) / 9;
        inst(cone, barkMat, x + Math.cos(a) * radius * 0.62, by + h * 0.5, z + Math.sin(a) * radius * 0.62, 0.075, h * 0.98, 0.075, 0x7c6340);
      }
    }
  }

  // Iconic Rampur Banyan tree
  tree(19, 10, 1.25, 'banyan');
  // Nadipar riverside banyan
  tree(-28, -198, 1.18, 'banyan');

  // Scatter realistic trees across expanded 920m world
  for (let i = 0; i < 950; i++) {
    const x = range(-435, 435), z = range(-435, 435);
    if (Math.abs(z - riverZ(x)) < 14) continue;
    if (Math.abs(x - streamX(z)) < 10) continue;
    if (Math.abs(x - 128) < 17 && Math.abs(z - 23) < 17) continue;
    if (Math.hypot(x - 295, z + 245) < 26) continue;
    if (homes.some(h => Math.abs(x - h.x) < 8 && Math.abs(z - h.z) < 9)) continue;
    if (nearRoad(x, z, 7.2) || colliders.some(c => Math.abs(x - c.x) < c.w / 2 + 2.4 && Math.abs(z - c.z) < c.d / 2 + 2.4)) continue;
    if (Math.abs(x) < 26 && Math.abs(z) < 68) continue;
    const nearWater = Math.abs(z - riverZ(x)) < 26 || Math.hypot(x - 41, z - 41) < 16 || Math.hypot(x - 295, z + 245) < 36;
    const kind = nearWater && rand() < 0.55 ? 'palm' : terrainY(x, z) > 4.5 && rand() < 0.5 ? 'pine' : 'neem';
    tree(x, z, range(0.7, 1.32), kind);
  }

  // 9. Low clouds & storm cloud layer
  const cloudMat = new T.MeshStandardMaterial({ color: 0xf6e6c8, roughness: 1 });
  for (let i = 0; i < 28; i++) {
    const a = i * 0.224, r = range(220, 440);
    const cx = Math.sin(a) * r, cz = Math.cos(a) * r, cy = range(48, 82);
    for (let j = 0; j < 4; j++) {
      const cloud = mesh(ico, cloudMat, cx + j * 8, cy + range(-1.5, 2.5), cz + range(-4, 4));
      cloud.scale.set(range(10, 20), range(1.6, 3.8), range(6, 12));
    }
  }

  // Benches & handpumps
  for (const [x, z] of [[11, 8], [-11, -8], [11, -55], [-11, 55], [230, 8], [-230, -8]]) {
    const by = terrainY(x, z);
    box(x, by + 0.66, z, 1.65, 0.14, 0.52, 0x866140);
    for (const s of [-1, 1]) box(x + s * 0.58, by + 0.31, z, 0.13, 0.62, 0.42, 0x685742);
    box(x, by + 0.98, z + 0.22, 1.65, 0.35, 0.1, 0x866140);
  }
  for (const [x, z] of [[-9, 32], [9, -42], [-10, -234], [228, -24]]) {
    const by = terrainY(x, z);
    box(x, by + 0.1, z, 1.15, 0.2, 1.1, 0x8d8063);
    inst(cyl, matte, x, by + 0.75, z, 0.12, 1.3, 0.12, 0x587366);
    box(x + 0.21, by + 1.27, z, 0.5, 0.13, 0.15, 0x587366);
    box(x - 0.15, by + 1.45, z, 0.1, 0.52, 0.1, 0x465b50, 0, 0, -0.5);
  }

  // Pond rocks & reeds
  for (let i = 0; i < 45; i++) {
    const a = rand() * Math.PI * 2;
    const x = 41 + Math.cos(a) * range(8.7, 9.8);
    const z = 41 + Math.sin(a) * range(6.2, 7.2);
    inst(lowIco, matte, x, 0.13, z, range(0.14, 0.38), range(0.1, 0.25), range(0.14, 0.38), pick([0x8c805d, 0xa3936b, 0x73704b]));
    if (i % 3 === 0) for (let j = 0; j < 3; j++) inst(cone, leafMat, x + rand() * 0.3, 0.38, z + rand() * 0.3, 0.045, range(0.5, 1.1), 0.045, 0x78853d);
  }

  // Grass tufts & wild roadside flowers (distance-chunked for smooth FPS)
  const tuftGeo = new T.BufferGeometry();
  const tuftPos = [];
  for (let j = 0; j < 5; j++) {
    const a = j * 1.2566, dx = Math.cos(a), dz = Math.sin(a);
    tuftPos.push(-dz * 0.07, 0, dx * 0.07, dz * 0.07, 0, -dx * 0.07, dx * 0.28, 0.36 + (j % 3) * 0.08, dz * 0.28);
  }
  tuftGeo.setAttribute('position', new T.Float32BufferAttribute(tuftPos, 3));
  tuftGeo.computeVertexNormals();
  const grassMat = new T.MeshStandardMaterial({ roughness: 1, side: T.DoubleSide });
  for (let i = 0; i < 14000; i++) {
    const x = range(-260, 260), z = range(-260, 260);
    if (Math.abs(z - riverZ(x)) < 13 || Math.abs(x - streamX(z)) < 9) continue;
    if (nearRoad(x, z, 5.5) || colliders.some(c => Math.abs(x - c.x) < c.w / 2 + 0.4 && Math.abs(z - c.z) < c.d / 2 + 0.4)) continue;
    if (rand() > 0.58) continue;
    const s = range(0.38, 1.15);
    const by = terrainY(x, z);
    inst(tuftGeo, grassMat, x, by + 0.03, z, s, s, s, pick([0x88934d, 0x899c4d, 0x9f9e55, 0x718341]), 0, rand() * 6);
    if (rand() < 0.05 && Math.abs(x) < 110 && Math.abs(z) < 110) {
      inst(lowIco, matte, x, by + 0.19 * s, z, 0.09 * s, 0.09 * s, 0.09 * s, pick([0xd49d39, 0xc2703e, 0xe3bd67]));
    }
  }

  // Street lamps & power poles
  const wirePoints = [];
  function pole(x, z) {
    const by = terrainY(x, z);
    inst(cone, matte, x, by + 3.4, z, 0.13, 6.8, 0.13, 0x705b43);
    box(x, by + 6.2, z, 1.45, 0.12, 0.14, 0x63543e);
    for (const s of [-1, 1]) inst(cyl, matte, x + s * 0.55, by + 6.4, z, 0.09, 0.27, 0.09, 0xa3a38b);
    const side = x > 0 ? -1 : 1;
    box(x + side * 0.6, by + 5.65, z, 1.3, 0.1, 0.12, 0x686c60);
    box(x + side * 1.12, by + 5.59, z, 0.55, 0.13, 0.27, 0xe8c994, 0, 0, 0, lampMat);
    streetLights.push({ x: x + side * 1.12, y: by + 5.45, z });
  }
  for (const x of [-5.8, 5.8]) {
    for (let z = -125; z <= 125; z += 25) {
      pole(x, z);
      if (z < 125) {
        const y0 = terrainY(x, z), y1 = terrainY(x, z + 25);
        for (const s of [-0.55, 0.55]) {
          for (let k = 0; k < 8; k++) {
            const u = k / 8, v = (k + 1) / 8;
            wirePoints.push(
              x + s, T.MathUtils.lerp(y0, y1, u) + 6.48 - Math.sin(u * Math.PI) * 0.65, z + 25 * u,
              x + s, T.MathUtils.lerp(y0, y1, v) + 6.48 - Math.sin(v * Math.PI) * 0.65, z + 25 * v
            );
          }
        }
      }
    }
  }
  // Street lamps in satellite villages too
  for (const [px, pz] of [[-234, -20], [-234, 20], [234, -20], [234, 20], [-6, -225], [6, -225]]) {
    pole(px, pz);
  }
  const wg = new T.BufferGeometry();
  wg.setAttribute('position', new T.Float32BufferAttribute(wirePoints, 3));
  scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: 0x51483b })));

  // Chunked instanced meshes (90m spatial chunks for fast GPU frustum culling!)
  for (const { geo, mat, items } of batches.values()) {
    const chunks = new Map();
    for (const item of items) {
      const e = item[0].elements;
      const k = Math.floor(e[12] / 90) + ',' + Math.floor(e[14] / 90);
      if (!chunks.has(k)) chunks.set(k, []);
      chunks.get(k).push(item);
    }
    for (const group of chunks.values()) {
      const im = new T.InstancedMesh(geo, mat, group.length);
      group.forEach(([m, c], i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, col.setHex(c));
      });
      im.castShadow = mat !== grassMat;
      im.receiveShadow = true;
      scene.add(im);
    }
  }

  const landmarks = [
    [0, -12, 'रामपुर द्वार', 'Rampur Gate'],
    [-14, 18, 'गाँव बाज़ार', 'Village Bazaar'],
    [48, -15, 'मंदिर', 'Village Temple'],
    [-59, -15, 'जल टंकी', 'Water Tower'],
    [41, 41, 'तालाब', 'Village Pond'],
    [0, -165, 'सोन नदी पुल', 'Main River Bridge'],
    [0, 132, 'दक्षिण खेत', 'South Farms'],
    [128, 23, 'विद्यालय', 'Rampur School'],
    [-9, -52, 'बस स्टॉप', 'Bus Stop'],
    [-16, 26, 'किराना स्टोर', 'General Store'],
    [16, -26, 'माटी ढाबा', 'Maati Dhaba'],
    [24, 62, 'मोटर गैराज', 'Motor Garage'],
    [0, -240, 'नदी पार गाँव', 'Nadipar Village'],
    [240, 0, 'पहाड़ी गाँव', 'Pahadi Gaon'],
    [-240, 0, 'राजमार्ग मंडी', 'Highway Mandi'],
    [295, -245, 'पहाड़ी झील', 'Highland Lake'],
    ...homes.map(h => [h.x, h.z, homeLabels[h.owner][0], homeLabels[h.owner][1]])
  ];

  return {
    colliders,
    homes,
    doors,
    fieldRecords,
    streetLights,
    waterLine,
    streamLine,
    landmarks,
    windowMat,
    lampMat,
    waterMat,
    waterN1,
    cloudMat,
    boatGroup,
    windUniforms
  };
}
