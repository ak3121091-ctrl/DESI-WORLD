import * as T from 'three';

// Sky gradients, HDR PMREM environment maps, weather-aware lighting, and motion blur.
const phases = [
  [0, 0x13203a, 0x404a64, 0x3b4860, 0x89a2e4, 0.52, 0.78],
  [5.3, 0x263452, 0x896b72, 0x68596a, 0xe1a08c, 0.75, 0.94],
  [6.8, 0x6699b9, 0xf3ca94, 0xe0c5a0, 0xffd6a0, 2.55, 1.72],
  [12, 0x5292c4, 0xe8d7b5, 0xd8c9ad, 0xfff1d2, 3.35, 1.95],
  [16.5, 0x6c95b4, 0xf2c487, 0xe3bd90, 0xffd093, 3.05, 1.74],
  [18.5, 0x6d4d75, 0xf59956, 0xd8936a, 0xffa350, 1.95, 1.24],
  [19.5, 0x24304c, 0x79566a, 0x68556a, 0x9caee5, 0.68, 0.88],
  [24, 0x13203a, 0x404a64, 0x3b4860, 0x89a2e4, 0.52, 0.78]
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const GRAPHICS_PRESETS = {
  low: {
    maxDpr: 0.95,
    shadowSize: 512,
    shadows: true,
    shadowInterval: 5.0,
    far: 540,
    blur: false,
    clearcoat: false,
    rainCount: 380,
    envRes: 128,
    envIntensity: 0.45
  },
  medium: {
    maxDpr: 1.25,
    shadowSize: 1024,
    shadows: true,
    shadowInterval: 3.0,
    far: 760,
    blur: false,
    clearcoat: true,
    rainCount: 750,
    envRes: 192,
    envIntensity: 0.65
  },
  high: {
    maxDpr: 1.55,
    shadowSize: 2048,
    shadows: true,
    shadowInterval: 2.0,
    far: 980,
    blur: true,
    clearcoat: true,
    rainCount: 1150,
    envRes: 256,
    envIntensity: 0.82
  },
  ultra: {
    maxDpr: 1.95,
    shadowSize: 2048,
    shadows: true,
    shadowInterval: 0.9,
    far: 1180,
    blur: true,
    clearcoat: true,
    rainCount: 1500,
    envRes: 256,
    envIntensity: 1.0
  }
};

export function sunlight(hour) {
  const a = ((hour - 5.5) * Math.PI) / 13.5;
  return new T.Vector3(Math.cos(a), Math.sin(a), -0.65).normalize();
}

function skyMap(hour, overcast = 0) {
  let i = 0;
  while (i < phases.length - 2 && hour > phases[i + 1][0]) i++;
  const a = phases[i], b = phases[i + 1];
  const f = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1);
  const top = new T.Color(a[1]).lerp(new T.Color(b[1]), f);
  const horizon = new T.Color(a[2]).lerp(new T.Color(b[2]), f);
  if (overcast > 0) {
    top.lerp(new T.Color(0x46555f), overcast * 0.8);
    horizon.lerp(new T.Color(0x889698), overcast * 0.78);
  }
  const sun = sunlight(hour);
  const data = new Float32Array(256 * 128 * 4);
  const c = new T.Color();
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const lat = ((y + 0.5) / 128 - 0.5) * Math.PI;
      const lon = ((x + 0.5) / 256 - 0.5) * Math.PI * 2;
      const dy = Math.sin(lat), dx = Math.cos(lat) * Math.cos(lon), dz = Math.cos(lat) * Math.sin(lon);
      c.copy(horizon).lerp(top, clamp(dy * 1.7, 0, 1));
      if (dy < 0) c.multiplyScalar(0.5);
      const dot = dx * sun.x + dy * sun.y + dz * sun.z;
      const sunFactor = 1 - overcast * 0.88;
      const glow = sun.y > 0 ? (Math.pow(Math.max(0, dot), 600) * 18 + Math.pow(Math.max(0, dot), 18) * 1.6) * sunFactor : 0;
      const k = (y * 256 + x) * 4;
      data[k] = c.r + glow;
      data[k + 1] = c.g + glow * 0.74;
      data[k + 2] = c.b + glow * 0.42;
      data[k + 3] = 1;
    }
  }
  const t = new T.DataTexture(data, 256, 128, T.RGBAFormat, T.FloatType);
  t.mapping = T.EquirectangularReflectionMapping;
  t.colorSpace = T.LinearSRGBColorSpace;
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export class Daylight {
  constructor(renderer, scene, sky, sun, hemi, disk) {
    Object.assign(this, { renderer, scene, sky, sun, hemi, disk });
    this.pmrem = new T.PMREMGenerator(renderer);
    this.maps = new Map();
    this.hour = 8;
    this.day = 1;
    this.lastShadow = -100;
    this.lastEnv = '';
    this.envEnabled = true;
    this.envIntensity = 0.82;
    this.shadowInterval = 2.0;
    this.interiorMode = false;
    this.lightningFlash = 0;
    this.moon = new T.Mesh(disk.geometry, new T.MeshBasicMaterial({ color: 0xc4d4fa, fog: false }));
    this.moon.scale.setScalar(0.52);
    scene.add(this.moon);
  }

  update(dt, time, paused = false, weatherState = null) {
    if (!paused) {
      const nextH = this.hour + dt / 34;
      if (nextH >= 24) this.day++;
      this.hour = nextH % 24;
    }
    const h = this.hour;
    let i = 0;
    while (i < phases.length - 2 && h > phases[i + 1][0]) i++;
    const a = phases[i], b = phases[i + 1];
    let f = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    f = f * f * (3 - 2 * f);
    const color = k => new T.Color(a[k]).lerp(new T.Color(b[k]), f);

    const overcast = weatherState ? weatherState.overcast : 0;
    const fogBoost = weatherState ? weatherState.fogDensity : 0;
    const flash = weatherState ? weatherState.lightningFlash : 0;
    this.lightningFlash = flash;

    this.sky.material.uniforms.top.value.copy(color(1));
    this.sky.material.uniforms.horizon.value.copy(color(2));
    this.scene.fog.color.copy(color(3));

    if (overcast > 0.01) {
      this.sky.material.uniforms.top.value.lerp(new T.Color(0x3f4e59), overcast * 0.78);
      this.sky.material.uniforms.horizon.value.lerp(new T.Color(0x8a9999), overcast * 0.75);
      this.scene.fog.color.lerp(new T.Color(0x7c8a8a), overcast * 0.72);
    }
    if (fogBoost > 0.002) {
      this.scene.fog.color.lerp(new T.Color(0xc2c8c4), clamp(fogBoost * 45, 0, 0.55));
    }

    this.scene.fog.density = this.interiorMode ? 0.0005 : 0.0018 + overcast * 0.0024 + fogBoost;

    const direction = sunlight(h);
    const night = clamp((0.09 - direction.y) / 0.25, 0, 1);
    const lightDir = direction.clone();
    if (lightDir.y < 0) {
      lightDir.y = Math.max(0.14, -lightDir.y);
      lightDir.x *= -1;
      lightDir.z *= -1;
      lightDir.normalize();
    }

    const focus = this.focusPosition || this.cameraPosition || new T.Vector3();
    this.sun.position.copy(focus).addScaledVector(lightDir, 155);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();

    this.sun.color.copy(color(4));
    const sunRainScale = 1 - overcast * 0.65;
    let sunInt = T.MathUtils.lerp(a[5], b[5], f) * clamp(Math.abs(direction.y) / 0.18, 0.25, 1) * sunRainScale;
    let hemiInt = T.MathUtils.lerp(a[6], b[6], f) * (1 - overcast * 0.25);

    if (flash > 0.02) {
      this.sky.material.uniforms.top.value.lerp(new T.Color(0xdbe8ff), flash * 0.75);
      this.sky.material.uniforms.horizon.value.lerp(new T.Color(0xeef4ff), flash * 0.65);
      sunInt += flash * 6.5;
      hemiInt += flash * 3.0;
      this.sun.color.lerp(new T.Color(0xd6e6ff), flash * 0.85);
    }

    this.sun.intensity = this.interiorMode ? 0.25 : sunInt;
    this.hemi.intensity = this.interiorMode ? 0.55 : hemiInt;
    this.hemi.color.copy(color(1)).lerp(new T.Color(0xffe8c5), 0.28);

    this.disk.visible = !this.interiorMode && direction.y > 0 && overcast < 0.75;
    this.disk.position.copy(this.cameraPosition || new T.Vector3()).addScaledVector(direction, 580);
    this.moon.visible = !this.interiorMode && direction.y < -0.08 && overcast < 0.65;
    this.moon.position.copy(this.cameraPosition || new T.Vector3()).addScaledVector(direction, -580);
    if (this.sky.material.uniforms.sunDir) this.sky.material.uniforms.sunDir.value.copy(direction);
    this.disk.material.color.setHex(0xffe0a0).lerp(new T.Color(0xffa356), clamp(1 - direction.y, 0, 1));
    if (this.sky.material.uniforms.night) this.sky.material.uniforms.night.value = night;
    if (this.sky.material.uniforms.overcast) this.sky.material.uniforms.overcast.value = overcast;

    const skyBucket = overcast > 0.45 ? 'storm' : 'clear';
    const preset = [
      ['night', 0],
      ['morning', 6.8],
      ['day', 12],
      ['evening', 16.5],
      ['sunset', 18.5]
    ].reduce(
      (best, v) => {
        const d = Math.min(Math.abs(h - v[1]), 24 - Math.abs(h - v[1]));
        return d < best[2] ? [v[0], v[1], d] : best;
      },
      ['night', 0, Math.min(h, 24 - h)]
    );
    const envKey = `${preset[0]}-${skyBucket}`;
    if (envKey !== this.lastEnv) {
      if (!this.maps.has(envKey)) {
        const tex = skyMap(preset[1], skyBucket === 'storm' ? 0.85 : 0);
        const rt = this.pmrem.fromEquirectangular(tex);
        tex.dispose();
        this.maps.set(envKey, rt);
      }
      this.scene.environment = this.maps.get(envKey).texture;
      this.lastEnv = envKey;
    }
    this.scene.environmentIntensity = this.envEnabled ? (this.interiorMode ? 0.3 : this.envIntensity * (1 + (weatherState ? weatherState.wetness * 0.45 : 0))) : 0;

    if (time - this.lastShadow > this.shadowInterval) {
      this.renderer.shadowMap.needsUpdate = true;
      this.lastShadow = time;
    }
  }
}

export class MotionBlur {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new T.WebGLRenderTarget(1, 1, {
      type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
    });
    this.target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
    this.prev = new T.Matrix4();
    this.vp = new T.Matrix4();
    this.inv = new T.Matrix4();
    this.initial = true;
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mat = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.target.texture },
        tDepth: { value: this.target.depthTexture },
        inverseVP: { value: this.inv },
        previousVP: { value: this.prev },
        strength: { value: 0 }
      },
      vertexShader: 'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tColor; uniform sampler2D tDepth; uniform mat4 inverseVP; uniform mat4 previousVP;
      uniform float strength; varying vec2 uv0;
      void main(){
       float d=texture2D(tDepth,uv0).x;
       vec4 world=inverseVP*vec4(uv0*2.-1.,d*2.-1.,1.);world/=world.w;
       vec4 old=previousVP*world;vec2 velocity=(uv0-(old.xy/old.w*.5+.5))*strength;
       velocity=clamp(velocity,vec2(-.014),vec2(.014));
       vec4 sum=vec4(0.);float total=0.;
       for(int i=0;i<7;i++){float q=float(i)/6.-.5;float w=1.-abs(q)*.8;
        sum+=texture2D(tColor,clamp(uv0+velocity*q,vec2(0.),vec2(1.)))*w;total+=w;}
       gl_FragColor=sum/total;
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`
    });
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.mat));
  }

  render(scene, camera, enabled, strength) {
    const r = this.renderer;
    camera.updateMatrixWorld();
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.inv.copy(this.vp).invert();
    if (this.initial) {
      this.prev.copy(this.vp);
      this.initial = false;
    }
    if (enabled) {
      const size = r.getDrawingBufferSize(new T.Vector2());
      if (this.target.width !== size.x || this.target.height !== size.y) {
        this.target.setSize(size.x, size.y);
      }
      this.mat.uniforms.strength.value = strength;
      r.setRenderTarget(this.target);
      r.render(scene, camera);
      r.setRenderTarget(null);
      r.render(this.scene, this.camera);
    } else {
      r.render(scene, camera);
    }
    this.prev.copy(this.vp);
  }

  reset() {
    this.initial = true;
  }
}

// Adaptive FPS scaler with graphics presets.
export class PerformanceController {
  constructor(renderer, camera, daylight, sun) {
    this.renderer = renderer;
    this.camera = camera;
    this.daylight = daylight;
    this.sun = sun;
    this.preset = 'high';
    this.adaptive = true;
    this.qualityScale = 1.0;
    this.fps = 60;
    this.frameTime = 0;
    this.frameCount = 0;
    this.applyPreset('high');
  }

  applyPreset(name) {
    const cfg = GRAPHICS_PRESETS[name] || GRAPHICS_PRESETS.high;
    this.preset = name in GRAPHICS_PRESETS ? name : 'high';
    this.qualityScale = 1.0;
    this.renderer.shadowMap.enabled = cfg.shadows;
    if (this.sun.shadow.mapSize.width !== cfg.shadowSize) {
      this.sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    this.daylight.shadowInterval = cfg.shadowInterval;
    this.daylight.envIntensity = cfg.envIntensity;
    this.daylight.lastShadow = -100;
    this.camera.far = cfg.far;
    this.camera.updateProjectionMatrix();
    this.updatePixelRatio();
    return cfg;
  }

  getConfig() {
    return GRAPHICS_PRESETS[this.preset] || GRAPHICS_PRESETS.high;
  }

  updatePixelRatio() {
    const cfg = this.getConfig();
    const base = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
    this.renderer.setPixelRatio(Math.max(0.55, base * this.qualityScale));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  tick(elapsedSec) {
    this.frameTime += Math.min(elapsedSec, 0.5);
    this.frameCount++;
    if (this.frameCount >= 35) {
      const avg = this.frameTime / this.frameCount;
      this.fps = Math.round(1 / Math.max(0.004, avg));
      if (this.adaptive) {
        if (avg > 1 / 38 && this.qualityScale > 0.6) {
          this.qualityScale = Math.max(0.6, +(this.qualityScale - 0.1).toFixed(2));
          this.updatePixelRatio();
        } else if (avg < 1 / 54 && this.qualityScale < 1.0) {
          this.qualityScale = Math.min(1.0, +(this.qualityScale + 0.05).toFixed(2));
          this.updatePixelRatio();
        }
      }
      this.frameTime = 0;
      this.frameCount = 0;
    }
  }
}
