import * as T from 'three';

// Dynamic monsoon rain, fog banks, wet road puddles, wind, and thunderstorms.
export const WEATHER_MODES = ['clear', 'cloudy', 'fog', 'rain', 'storm'];

export class WeatherSystem {
  constructor(scene, mixer, textures) {
    this.scene = scene;
    this.mixer = mixer;
    this.mode = 'clear';
    this.autoWeather = true;
    this.nextSwitchHour = 13.5;

    this.rainIntensity = 0;
    this.fogIntensity = 0;
    this.overcast = 0;
    this.wetness = 0;
    this.windStrength = 0.25;
    this.lightningFlash = 0;
    this.thunderTimer = 0;
    this.nextLightningIn = 6;
    this.inside = false;

    // 1. Multi-layer monsoon rain streaks
    this.maxRain = 1500;
    this.activeRainCount = 1100;
    this.rainPos = new Float32Array(this.maxRain * 6);
    this.drops = [];
    for (let i = 0; i < this.maxRain; i++) {
      this.drops.push({
        x: (Math.random() - 0.5) * 52,
        y: Math.random() * 26,
        z: (Math.random() - 0.5) * 52,
        v: 17 + Math.random() * 9
      });
    }
    this.rainGeo = new T.BufferGeometry();
    this.rainGeo.setAttribute('position', new T.BufferAttribute(this.rainPos, 3));
    this.rainLines = new T.LineSegments(
      this.rainGeo,
      new T.LineBasicMaterial({ color: 0xc5dae4, transparent: true, opacity: 0.45, depthWrite: false })
    );
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    scene.add(this.rainLines);

    // 2. Raindrop ground/puddle splash rings
    this.splashCount = 44;
    this.splashes = [];
    const splashGeo = new T.RingGeometry(0.1, 0.22, 16);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new T.MeshBasicMaterial({
      color: 0xd8ecf4,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.splashMesh = new T.InstancedMesh(splashGeo, splashMat, this.splashCount);
    this.splashMesh.frustumCulled = false;
    this.splashMesh.visible = false;
    for (let i = 0; i < this.splashCount; i++) {
      this.splashes.push({
        x: 0, z: 0, age: Math.random(), life: 0.35 + Math.random() * 0.25
      });
    }
    scene.add(this.splashMesh);

    // 3. Drifting low-altitude valley fog banks
    this.mistGroup = new T.Group();
    const mistMat = new T.MeshBasicMaterial({
      map: textures.glowTexture,
      color: 0xd4dedd,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.mistMat = mistMat;
    for (let i = 0; i < 16; i++) {
      const m = new T.Mesh(new T.PlaneGeometry(54, 54), mistMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((Math.random() - 0.5) * 440, 1.4 + Math.random() * 2.5, (Math.random() - 0.5) * 440);
      this.mistGroup.add(m);
    }
    scene.add(this.mistGroup);

    // 4. Lightning bolt visual mesh
    const boltGeo = new T.BufferGeometry();
    boltGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(24), 3));
    this.boltLine = new T.Line(
      boltGeo,
      new T.MeshBasicMaterial({ color: 0xecf4ff, transparent: true, opacity: 0.95, fog: false })
    );
    this.boltLine.visible = false;
    this.boltLine.frustumCulled = false;
    scene.add(this.boltLine);

    this.dummy = new T.Object3D();
    this.wetMaterials = [];
  }

  registerWetMaterial(mat, baseRoughness = 0.92, isRoad = false, puddleTex = null) {
    this.wetMaterials.push({ mat, baseRoughness, isRoad });
    if (isRoad && puddleTex) {
      mat.userData.wetnessUniform = { value: 0 };
      mat.customProgramCacheKey = () => 'maati-road-wet';
      mat.onBeforeCompile = shader => {
        shader.uniforms.uWetness = mat.userData.wetnessUniform;
        shader.uniforms.uPuddle = { value: puddleTex };
        shader.fragmentShader =
          'uniform float uWetness; uniform sampler2D uPuddle;\n' +
          shader.fragmentShader
            .replace(
              '#include <map_fragment>',
              `#include <map_fragment>
               float pud = texture2D(uPuddle, vMapUv * vec2(1.0, 0.35)).r;
               float wetMask = clamp(uWetness * (0.45 + pud * 0.9), 0.0, 1.0);
               diffuseColor.rgb *= mix(1.0, 0.52, wetMask);`
            )
            .replace(
              '#include <roughnessmap_fragment>',
              `#include <roughnessmap_fragment>
               float pudR = texture2D(uPuddle, vMapUv * vec2(1.0, 0.35)).r;
               float puddlePool = smoothstep(0.32, 0.72, pudR * uWetness);
               roughnessFactor = mix(roughnessFactor, 0.08, puddlePool * 0.92);`
            );
      };
      mat.needsUpdate = true;
    }
  }

  setMode(mode, manual = false) {
    if (!WEATHER_MODES.includes(mode)) return;
    this.mode = mode;
    if (manual) this.autoWeather = false;
  }

  setRainCount(n) {
    this.activeRainCount = Math.max(200, Math.min(this.maxRain, n));
    this.rainGeo.setDrawRange(0, this.activeRainCount * 2);
  }

  triggerLightning(camPos) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 180;
    const bx = camPos.x + Math.cos(angle) * dist;
    const bz = camPos.z + Math.sin(angle) * dist;
    const pos = this.boltLine.geometry.attributes.position.array;
    let cx = bx, cz = bz;
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      pos[i * 3] = cx;
      pos[i * 3 + 1] = 115 * (1 - t);
      pos[i * 3 + 2] = cz;
      cx += (Math.random() - 0.5) * 16;
      cz += (Math.random() - 0.5) * 16;
    }
    this.boltLine.geometry.attributes.position.needsUpdate = true;
    this.boltLine.visible = true;
    this.lightningFlash = 1.0;
    this.thunderTimer = 0.28 + Math.random() * 0.85;
  }

  update(dt, time, hour, camPos, terrainYFn, paused, inside) {
    this.inside = inside;
    if (!paused && this.autoWeather) {
      // Natural monsoon morning fog & occasional afternoon storms
      if (hour > 4.8 && hour < 7.2 && this.mode === 'clear' && Math.random() < dt * 0.04) {
        this.mode = 'fog';
      } else if (Math.abs(hour - this.nextSwitchHour) < 0.05) {
        this.nextSwitchHour = (hour + 4 + Math.random() * 5) % 24;
        const r = Math.random();
        this.mode = r < 0.42 ? 'clear' : r < 0.62 ? 'cloudy' : r < 0.78 ? 'fog' : r < 0.92 ? 'rain' : 'storm';
      }
    }

    const targets = {
      clear: { rain: 0, fog: 0, over: 0, wind: 0.22 },
      cloudy: { rain: 0, fog: 0.0008, over: 0.55, wind: 0.45 },
      fog: { rain: 0.08, fog: 0.011, over: 0.38, wind: 0.18 },
      rain: { rain: 0.82, fog: 0.0042, over: 0.82, wind: 0.78 },
      storm: { rain: 1.0, fog: 0.0058, over: 1.0, wind: 1.25 }
    }[this.mode];

    const lerpRate = Math.min(1, dt * 0.45);
    this.rainIntensity += (targets.rain - this.rainIntensity) * lerpRate;
    this.fogIntensity += (targets.fog - this.fogIntensity) * lerpRate;
    this.overcast += (targets.over - this.overcast) * lerpRate;
    this.windStrength += (targets.wind - this.windStrength) * lerpRate;

    if (this.rainIntensity > 0.2) {
      this.wetness = Math.min(1, this.wetness + dt * 0.16 * this.rainIntensity);
    } else {
      this.wetness = Math.max(0, this.wetness - dt * 0.032);
    }

    // Update road & surface wetness / reflections
    for (const entry of this.wetMaterials) {
      if (entry.mat.userData.wetnessUniform) {
        entry.mat.userData.wetnessUniform.value = this.wetness;
      }
      entry.mat.roughness = T.MathUtils.lerp(entry.baseRoughness, entry.isRoad ? 0.22 : 0.45, this.wetness);
      entry.mat.envMapIntensity = (entry.isRoad ? 0.65 : 0.45) + this.wetness * 1.15;
    }

    // Fog mist banks
    this.mistMat.opacity = inside ? 0 : Math.min(0.28, this.fogIntensity * 24 + this.rainIntensity * 0.07);
    this.mistGroup.visible = this.mistMat.opacity > 0.01;
    if (this.mistGroup.visible && !paused) {
      this.mistGroup.children.forEach((m, idx) => {
        m.position.x += Math.sin(time * 0.12 + idx) * dt * 1.8;
        m.position.z += Math.cos(time * 0.09 + idx) * dt * 1.2;
      });
    }

    // Lightning & Thunder
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
    if (this.lightningFlash < 0.35) this.boltLine.visible = false;
    if (!paused && !inside && this.mode === 'storm') {
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.triggerLightning(camPos);
        this.nextLightningIn = 4.5 + Math.random() * 8.5;
      }
    }
    if (this.thunderTimer > 0) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.mixer?.playThunder(0.75 + Math.random() * 0.25);
      }
    }

    // Rain streaks
    const showRain = !inside && this.rainIntensity > 0.08;
    this.rainLines.visible = showRain;
    this.splashMesh.visible = showRain;
    if (showRain) {
      this.rainLines.material.opacity = 0.2 + this.rainIntensity * 0.36;
      this.rainLines.position.set(camPos.x, camPos.y - 8, camPos.z);
      const streakLen = 0.38 + this.rainIntensity * 0.38;
      const windX = this.windStrength * 3.8;
      if (!paused) {
        for (let i = 0; i < this.activeRainCount; i++) {
          const d = this.drops[i];
          d.y -= d.v * dt * (0.85 + this.rainIntensity * 0.3);
          d.x -= windX * dt;
          if (d.y < 0) {
            d.y += 26;
            d.x = (Math.random() - 0.5) * 52;
            d.z = (Math.random() - 0.5) * 52;
          }
          const j = i * 6;
          this.rainPos[j] = d.x;
          this.rainPos[j + 1] = d.y;
          this.rainPos[j + 2] = d.z;
          this.rainPos[j + 3] = d.x + windX * 0.025;
          this.rainPos[j + 4] = d.y + streakLen;
          this.rainPos[j + 5] = d.z;
        }
        this.rainGeo.attributes.position.needsUpdate = true;
      }

      // Ground splashes near camera
      for (let i = 0; i < this.splashCount; i++) {
        const s = this.splashes[i];
        if (!paused) s.age += dt;
        if (s.age >= s.life) {
          s.age = 0;
          s.x = camPos.x + (Math.random() - 0.5) * 32;
          s.z = camPos.z + (Math.random() - 0.5) * 32;
        }
        const q = s.age / s.life;
        const sc = 0.5 + q * 2.2;
        this.dummy.position.set(s.x, terrainYFn(s.x, s.z) + 0.07, s.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(sc, 1, sc);
        this.dummy.updateMatrix();
        this.splashMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.splashMesh.instanceMatrix.needsUpdate = true;
    }

    return {
      overcast: this.overcast,
      fogDensity: this.fogIntensity,
      wetness: this.wetness,
      lightningFlash: inside ? 0 : this.lightningFlash
    };
  }
}
