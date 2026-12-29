import * as T from 'three';

// Deterministic PRNG for reproducible procedural textures across runs.
function makeRng(seed = 14871) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeNormalFromHeight(h, n, strength = 1.6) {
  const data = new Uint8Array(n * n * 4);
  const v = new T.Vector3();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)];
      const dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
      v.set(-dx * strength, -dy * strength, 1).normalize();
      const k = (y * n + x) * 4;
      data[k] = (v.x * 0.5 + 0.5) * 255;
      data[k + 1] = (v.y * 0.5 + 0.5) * 255;
      data[k + 2] = (v.z * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, n, n, T.RGBAFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureSet() {
  const rng = makeRng(77331);
  const range = (a, b) => a + rng() * (b - a);
  const pick = a => a[Math.floor(rng() * a.length)];

  // 1. Noise / grain albedo + micro-grain normal
  const noiseCanvas = document.createElement('canvas');
  noiseCanvas.width = noiseCanvas.height = 512;
  const ng = noiseCanvas.getContext('2d');
  const nim = ng.createImageData(512, 512);
  for (let i = 0; i < nim.data.length; i += 4) {
    const v = 185 + rng() * 68;
    nim.data[i] = nim.data[i + 1] = nim.data[i + 2] = v;
    nim.data[i + 3] = 255;
  }
  ng.putImageData(nim, 0, 0);
  for (let i = 0; i < 11000; i++) {
    const v = Math.floor(range(95, 248));
    ng.fillStyle = `rgba(${v},${v},${v},.24)`;
    ng.fillRect(rng() * 512, rng() * 512, range(1, 10), range(1, 4));
  }
  const noise = new T.CanvasTexture(noiseCanvas);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.colorSpace = T.SRGBColorSpace;
  noise.anisotropy = 4;

  // 2. Brick + lime plaster texture & normal map
  const brickSize = 256;
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = brickCanvas.height = brickSize;
  const bg = brickCanvas.getContext('2d');
  bg.fillStyle = '#e2d7c5';
  bg.fillRect(0, 0, brickSize, brickSize);
  const brickH = new Float32Array(brickSize * brickSize);
  for (let y = 0; y < brickSize; y++) {
    for (let x = 0; x < brickSize; x++) {
      const row = Math.floor(y / 24);
      const mortarY = y % 24 < 3;
      const mortarX = (x + (row % 2) * 24) % 48 < 3;
      const exposed = ((x * 13 + y * 7) % 101) < 16 || y > 210;
      let hVal = rng() * 0.14;
      if (mortarY || mortarX) {
        hVal -= exposed ? 0.42 : 0.16;
        if (exposed) {
          bg.fillStyle = 'rgba(130,110,88,0.35)';
          bg.fillRect(x, y, 1, 1);
        }
      } else if (exposed) {
        bg.fillStyle = rng() > 0.5 ? 'rgba(166,94,64,0.38)' : 'rgba(182,115,78,0.32)';
        bg.fillRect(x, y, 1, 1);
        hVal += 0.12;
      } else {
        const shade = Math.floor(range(205, 245));
        bg.fillStyle = `rgba(${shade},${shade - 6},${shade - 18},0.16)`;
        bg.fillRect(x, y, 1, 1);
      }
      brickH[y * brickSize + x] = hVal;
    }
  }
  // Subtle damp base weathering gradient
  const dampGrad = bg.createLinearGradient(0, 175, 0, 256);
  dampGrad.addColorStop(0, 'rgba(65,55,40,0)');
  dampGrad.addColorStop(1, 'rgba(65,55,40,0.22)');
  bg.fillStyle = dampGrad;
  bg.fillRect(0, 175, 256, 81);
  const wallTex = new T.CanvasTexture(brickCanvas);
  wallTex.wrapS = wallTex.wrapT = T.RepeatWrapping;
  wallTex.colorSpace = T.SRGBColorSpace;
  wallTex.anisotropy = 4;
  const wallNormal = makeNormalFromHeight(brickH, brickSize, 1.8);

  // 3. Terracotta khaprel roof tiles texture & normal
  const tileN = 256;
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = tileCanvas.height = tileN;
  const tg = tileCanvas.getContext('2d');
  tg.fillStyle = '#d4c8bc';
  tg.fillRect(0, 0, tileN, tileN);
  const tileH = new Float32Array(tileN * tileN);
  for (let y = 0; y < tileN; y++) {
    for (let x = 0; x < tileN; x++) {
      const col = (x % 32) / 32;
      const row = (y % 24) / 24;
      const arch = Math.sin(col * Math.PI) * 0.45 + (1 - row) * 0.35;
      tileH[y * tileN + x] = arch + rng() * 0.08;
      const lum = Math.floor(175 + arch * 68 - (row > 0.85 ? 45 : 0));
      tg.fillStyle = `rgb(${lum},${Math.floor(lum * 0.92)},${Math.floor(lum * 0.86)})`;
      tg.fillRect(x, y, 1, 1);
    }
  }
  const roofTex = new T.CanvasTexture(tileCanvas);
  roofTex.wrapS = roofTex.wrapT = T.RepeatWrapping;
  roofTex.colorSpace = T.SRGBColorSpace;
  roofTex.repeat.set(3, 3);
  const roofNormal = makeNormalFromHeight(tileH, tileN, 2.2);
  roofNormal.repeat.set(3, 3);

  // 4. Bark texture & normal
  const barkN = 128;
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = barkCanvas.height = barkN;
  const bkg = barkCanvas.getContext('2d');
  const barkH = new Float32Array(barkN * barkN);
  for (let y = 0; y < barkN; y++) {
    for (let x = 0; x < barkN; x++) {
      const ridge = Math.sin(x * 0.32 + Math.sin(y * 0.14) * 2.1) * 0.38 + rng() * 0.2;
      barkH[y * barkN + x] = ridge;
      const c = Math.floor(165 + ridge * 75);
      bkg.fillStyle = `rgb(${c},${Math.floor(c * 0.92)},${Math.floor(c * 0.84)})`;
      bkg.fillRect(x, y, 1, 1);
    }
  }
  const barkTex = new T.CanvasTexture(barkCanvas);
  barkTex.wrapS = barkTex.wrapT = T.RepeatWrapping;
  barkTex.colorSpace = T.SRGBColorSpace;
  const barkNormal = makeNormalFromHeight(barkH, barkN, 2.1);

  // 5. Foliage rich dappled leaf texture
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = leafCanvas.height = 128;
  const lg = leafCanvas.getContext('2d');
  lg.fillStyle = '#c8d6a0';
  lg.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    lg.fillStyle = pick(['rgba(92,132,52,0.55)', 'rgba(138,166,70,0.55)', 'rgba(68,108,42,0.5)', 'rgba(162,184,82,0.45)']);
    lg.beginPath();
    lg.ellipse(rng() * 128, rng() * 128, range(3, 8), range(2, 5), rng() * 3.14, 0, 6.28);
    lg.fill();
  }
  const leafTex = new T.CanvasTexture(leafCanvas);
  leafTex.wrapS = leafTex.wrapT = T.RepeatWrapping;
  leafTex.colorSpace = T.SRGBColorSpace;

  // 6. Land / countryside soil-grass texture
  const landCanvas = document.createElement('canvas');
  landCanvas.width = landCanvas.height = 512;
  const ldg = landCanvas.getContext('2d');
  ldg.fillStyle = '#9b965b';
  ldg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    const x = rng() * 512, y = rng() * 512, r = range(6, 38);
    const col = pick(['112,134,62', '154,139,78', '179,154,90', '128,144,68', '96,118,54']);
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      const xx = x + ox, yy = y + oy;
      if (xx + r < 0 || xx - r > 512 || yy + r < 0 || yy - r > 512) continue;
      const grad = ldg.createRadialGradient(xx, yy, 0, xx, yy, r);
      grad.addColorStop(0, `rgba(${col},.6)`);
      grad.addColorStop(1, `rgba(${col},0)`);
      ldg.fillStyle = grad;
      ldg.fillRect(xx - r, yy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 42000; i++) {
    ldg.fillStyle = pick(['#a59b65', '#87904c', '#ae9e6a', '#7c8648']);
    ldg.globalAlpha = 0.34;
    ldg.fillRect(rng() * 512, rng() * 512, range(0.6, 2.5), range(0.6, 2.2));
  }
  const landTex = new T.CanvasTexture(landCanvas);
  landTex.colorSpace = T.SRGBColorSpace;
  landTex.wrapS = landTex.wrapT = T.RepeatWrapping;
  landTex.repeat.set(18, 18);
  landTex.anisotropy = 4;

  // 7. Grain normal (for roads, dirt, asphalt aggregate)
  const gN = 256;
  const gH = new Float32Array(gN * gN);
  for (let i = 0; i < gH.length; i++) gH[i] = rng() * 0.22;
  const grainNormal = makeNormalFromHeight(gH, gN, 1.8);

  // 8. Water ripple normal map (for animated river & pond reflections)
  const wN = 256;
  const wH = new Float32Array(wN * wN);
  for (let y = 0; y < wN; y++) {
    for (let x = 0; x < wN; x++) {
      const u = (x / wN) * Math.PI * 2;
      const v = (y / wN) * Math.PI * 2;
      wH[y * wN + x] =
        Math.sin(u * 3 + v * 2) * 0.14 +
        Math.cos(u * 5 - v * 4) * 0.09 +
        Math.sin(u * 9 + v * 7) * 0.05;
    }
  }
  const waterNormal = makeNormalFromHeight(wH, wN, 2.6);

  // 9. Puddle mask texture for wet roads
  const pudCanvas = document.createElement('canvas');
  pudCanvas.width = pudCanvas.height = 256;
  const pg = pudCanvas.getContext('2d');
  pg.fillStyle = '#000';
  pg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const x = rng() * 256, y = rng() * 256, r = range(10, 38);
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      const xx = x + ox, yy = y + oy;
      if (xx + r < 0 || xx - r > 256 || yy + r < 0 || yy - r > 256) continue;
      const gr = pg.createRadialGradient(xx, yy, r * 0.15, xx, yy, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.65, 'rgba(210,210,210,0.6)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      pg.fillStyle = gr;
      pg.fillRect(xx - r, yy - r, r * 2, r * 2);
    }
  }
  const puddleMask = new T.CanvasTexture(pudCanvas);
  puddleMask.wrapS = puddleMask.wrapT = T.RepeatWrapping;

  // 10. Interior patterned floor tile texture
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = floorCanvas.height = 256;
  const fg = floorCanvas.getContext('2d');
  fg.fillStyle = '#cbb99a';
  fg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      fg.fillStyle = (x + y) % 2 === 0 ? '#d8c7aa' : '#b8a280';
      fg.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      fg.strokeStyle = 'rgba(90,72,50,0.22)';
      fg.strokeRect(x * 64 + 8, y * 64 + 8, 48, 48);
    }
  }
  const tileFloorTex = new T.CanvasTexture(floorCanvas);
  tileFloorTex.wrapS = tileFloorTex.wrapT = T.RepeatWrapping;
  tileFloorTex.colorSpace = T.SRGBColorSpace;
  tileFloorTex.repeat.set(3, 3);

  // 11. Soft glow / radial shadow blob texture
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const glCtx = glowCanvas.getContext('2d');
  const grad = glCtx.createRadialGradient(64, 64, 3, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  glCtx.fillStyle = grad;
  glCtx.fillRect(0, 0, 128, 128);
  const glowTexture = new T.CanvasTexture(glowCanvas);

  return {
    noise,
    wallTex,
    wallNormal,
    roofTex,
    roofNormal,
    barkTex,
    barkNormal,
    leafTex,
    landTex,
    grainNormal,
    waterNormal,
    puddleMask,
    tileFloorTex,
    glowTexture
  };
}
