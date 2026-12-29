import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { terrainY, surfaceType } from './world.js';

export const VEHICLE_SPECS = {
  sedan: {
    nameHi: 'गाँव सेडान', nameEn: 'Village Sedan',
    maxSpeed: 24, accel: 12.5, grip: 7.4, driftGrip: 2.3, offroadGrip: 0.72,
    steerRate: 2.15, bodyW: 1.75, bodyH: 0.47, bodyL: 3.65, wheelR: 0.34, rideBase: 0, suspFreq: 90
  },
  jeep: {
    nameHi: 'पहाड़ी 4x4 जीप', nameEn: 'Highland 4x4 Jeep',
    maxSpeed: 23, accel: 13.5, grip: 8.6, driftGrip: 3.4, offroadGrip: 0.96,
    steerRate: 2.25, bodyW: 1.85, bodyH: 0.54, bodyL: 3.55, wheelR: 0.42, rideBase: 0.12, suspFreq: 72
  },
  tempo: {
    nameHi: 'डिलीवरी टेम्पो', nameEn: 'Delivery Tempo',
    maxSpeed: 19.5, accel: 10.5, grip: 7.2, driftGrip: 2.8, offroadGrip: 0.84,
    steerRate: 1.9, bodyW: 1.78, bodyH: 0.52, bodyL: 3.85, wheelR: 0.35, rideBase: 0.05, suspFreq: 78
  },
  coupe: {
    nameHi: 'स्पोर्ट्स कूपे', nameEn: 'Sports Coupe',
    maxSpeed: 30, accel: 16.2, grip: 7.9, driftGrip: 1.95, offroadGrip: 0.62,
    steerRate: 2.45, bodyW: 1.82, bodyH: 0.41, bodyL: 3.72, wheelR: 0.33, rideBase: -0.04, suspFreq: 108
  },
  police: {
    nameHi: 'पुलिस जीप', nameEn: 'Police Interceptor',
    maxSpeed: 27, accel: 14.8, grip: 8.4, driftGrip: 2.8, offroadGrip: 0.88,
    steerRate: 2.35, bodyW: 1.82, bodyH: 0.48, bodyL: 3.7, wheelR: 0.36, rideBase: 0.04, suspFreq: 95
  }
};

const unitBox = new T.BoxGeometry(1, 1, 1);

function solid(geo, color, parent, x = 0, y = 0, z = 0, opts = {}) {
  const { physical, ...matOpts } = opts;
  const mat = physical
    ? new T.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.35, clearcoat: 0.85, clearcoatRoughness: 0.14, envMapIntensity: 1.35, ...matOpts })
    : new T.MeshStandardMaterial({ color, roughness: 0.72, ...matOpts });
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = false;
  parent.add(m);
  return m;
}

function part(parent, color, x, y, z, a, b, c, opts = {}) {
  const m = solid(unitBox, color, parent, x, y, z, opts);
  m.scale.set(a, b, c);
  return m;
}

export function createCarModel(scene, glowTexture, type = 'sedan', color = 0xc4b395) {
  const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.sedan;
  const root = new T.Group();
  scene.add(root);

  const sh = new T.Mesh(
    new T.CircleGeometry(1, 28),
    new T.MeshBasicMaterial({ map: glowTexture, color: 0x171710, transparent: true, opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(1.08, 2.1, 1);
  sh.position.y = 0.085;
  root.add(sh);

  const body = new T.Group();
  root.add(body);

  // Chassis undertray
  part(body, 0x2d2e29, 0, 0.43, 0, spec.bodyW - 0.12, 0.22, spec.bodyL - 0.12);

  // Main painted body
  const shell = solid(new RoundedBoxGeometry(1, 1, 1, 3, 0.12), color, body, 0, 0.71, 0, { physical: true });
  shell.scale.set(spec.bodyW, spec.bodyH, spec.bodyL);

  if (type === 'tempo') {
    // Open pickup cab + wooden cargo bed
    const cab = solid(new RoundedBoxGeometry(1, 1, 1, 2, 0.08), color, body, 0, 1.15, -0.78, { physical: true });
    cab.scale.set(1.56, 0.62, 1.25);
    part(body, 0x35494e, 0, 1.18, -1.42, 1.38, 0.42, 0.05, { metalness: 0.3, roughness: 0.2 }).rotation.x = -0.15;
    // Wooden pickup bed rails
    part(body, 0x6f4f32, 0, 0.96, 0.85, 1.62, 0.38, 1.85);
    part(body, 0x523a23, 0, 1.16, 0.85, 1.5, 0.1, 1.72);
  } else if (type === 'jeep') {
    // Rugged tall SUV / Jeep cabin + spare wheel on back
    const cab = solid(new RoundedBoxGeometry(1, 1, 1, 2, 0.08), color, body, 0, 1.12, 0.15, { physical: true });
    cab.scale.set(1.62, 0.64, 2.05);
    part(body, 0x33474b, 0, 1.22, -0.88, 1.4, 0.46, 0.055, { metalness: 0.3, roughness: 0.18 }).rotation.x = -0.18;
    part(body, 0x33474b, 0, 1.22, 1.18, 1.38, 0.42, 0.05).rotation.x = 0.14;
    const spare = solid(new T.CylinderGeometry(0.32, 0.32, 0.18, 12), 0x242624, body, 0, 0.92, spec.bodyL / 2 + 0.1);
    spare.rotation.x = Math.PI / 2;
  } else {
    // Sedan / Coupe / Police cab
    const cabLen = type === 'coupe' ? 1.55 : 1.85;
    const cabH = type === 'coupe' ? 0.44 : 0.53;
    const cab = solid(new RoundedBoxGeometry(1, 1, 1, 2, 0.1), color, body, 0, 1.01, 0.14, { physical: true });
    cab.scale.set(1.52, cabH, cabLen);
    part(body, 0x374c50, 0, 1.18, -0.76, 1.34, 0.42, 0.055, { metalness: 0.35, roughness: 0.18, envMapIntensity: 1.5 }).rotation.x = -0.26;
    part(body, 0x374c50, 0, 1.18, 1.02, 1.32, 0.38, 0.05, { metalness: 0.35, roughness: 0.18 }).rotation.x = 0.28;
    for (const s of [-1, 1]) {
      part(body, 0x3d5051, s * 0.766, 1.18, 0.12, 0.035, 0.33, cabLen * 0.8);
    }
  }

  // Side mirrors, headlights, brake lights
  const headLights = [];
  const tailLights = [];
  for (const s of [-1, 1]) {
    part(body, color, s * (spec.bodyW * 0.53), 0.98, -0.65, 0.22, 0.13, 0.22, { physical: true });
    const hl = part(body, 0xffe5ae, s * 0.56, 0.75, -spec.bodyL / 2 - 0.02, 0.4, 0.18, 0.05, { emissive: 0xffddaa, emissiveIntensity: 0.15 });
    const tl = part(body, 0x9e2b1d, s * 0.58, 0.74, spec.bodyL / 2 + 0.02, 0.36, 0.17, 0.05, { emissive: 0xb51b0c, emissiveIntensity: 0.15 });
    headLights.push(hl);
    tailLights.push(tl);
  }

  // Sport & Rally body kits
  const kits = { stock: new T.Group(), sport: new T.Group(), rally: new T.Group() };
  body.add(kits.sport, kits.rally);
  for (const s of [-1, 1]) {
    part(kits.sport, color, s * 0.89, 0.48, 0, 0.15, 0.18, 3.3, { physical: true });
    part(kits.sport, 0x303536, s * 0.56, 1.05, 1.55, 0.09, 0.36, 0.12);
    part(kits.rally, 0x404841, s * 0.91, 0.54, 0, 0.18, 0.22, 3.2);
    part(kits.rally, 0x555c4c, s * 0.87, 0.8, -1.15, 0.22, 0.18, 0.95);
    part(kits.rally, 0x555c4c, s * 0.87, 0.8, 1.15, 0.22, 0.18, 0.95);
  }
  part(kits.sport, 0x343a39, 0, 1.24, 1.58, 1.9, 0.1, 0.38);
  part(kits.sport, color, 0, 0.49, -1.87, 1.92, 0.18, 0.27, { physical: true });
  part(kits.rally, 0x4b5047, 0, 0.55, -1.89, 1.9, 0.25, 0.24);
  kits.sport.visible = kits.rally.visible = false;

  const paint = [];
  body.traverse(o => {
    if (o.isMesh && o.material.color.getHex() === color) paint.push(o.material);
  });

  const glow = new T.Mesh(
    new T.PlaneGeometry(2.7, 4.8),
    new T.MeshBasicMaterial({ map: glowTexture, transparent: true, opacity: 0.78, depthWrite: false, blending: T.AdditiveBlending, color: 0x20aaff })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.11;
  glow.visible = false;
  root.add(glow);

  // Wheels mounted in steering pivots (front wheels pivot on Y for visual steering!)
  const wheels = [];
  const steerPivots = [];
  for (const z of [-1.18, 1.18]) {
    for (const x of [-0.88, 0.88]) {
      const pivot = new T.Group();
      pivot.position.set(x, spec.wheelR + 0.04, z);
      root.add(pivot);
      const wh = new T.Group();
      pivot.add(wh);
      const tire = solid(new T.CylinderGeometry(spec.wheelR, spec.wheelR, 0.24, 14), 0x232522, wh);
      tire.rotation.z = Math.PI / 2;
      const hub = solid(new T.CylinderGeometry(spec.wheelR * 0.52, spec.wheelR * 0.52, 0.255, 10), 0x9fa098, wh, 0, 0, 0, { metalness: 0.6, roughness: 0.35 });
      hub.rotation.z = Math.PI / 2;
      wheels.push(wh);
      if (z < 0) steerPivots.push(pivot);
    }
  }

  return {
    type,
    spec,
    root,
    body,
    wheels,
    steerPivots,
    kits,
    glow,
    paint,
    headLights,
    tailLights,
    color,
    rideHeight: spec.rideBase,
    kit: 'stock',
    neon: false,
    neonColor: 0x20aaff,
    tuning: 'standard', // standard | drift | offroad | turbo
    health: 100,
    bounce: 0,
    bounceV: 0,
    roll: 0,
    pitch: 0,
    slopePitch: 0,
    slopeRoll: 0,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    steerAngle: 0,
    speed: 0,
    lateralSpeed: 0,
    drifting: false,
    driftScore: 0,
    turboUntil: 0,
    driver: null
  };
}

// Skid mark & drift smoke pool for satisfying driving feedback!
export class DriftFX {
  constructor(scene) {
    this.skidMax = 140;
    this.skidIdx = 0;
    const skidGeo = new T.PlaneGeometry(0.24, 0.85);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new T.MeshBasicMaterial({ color: 0x1a1a18, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    this.skids = new T.InstancedMesh(skidGeo, skidMat, this.skidMax);
    this.skids.frustumCulled = false;
    this.dummy = new T.Object3D();
    for (let i = 0; i < this.skidMax; i++) {
      this.dummy.position.set(0, -100, 0);
      this.dummy.updateMatrix();
      this.skids.setMatrixAt(i, this.dummy.matrix);
    }
    scene.add(this.skids);

    this.smokeMax = 64;
    this.smokeIdx = 0;
    this.smokeState = Array.from({ length: this.smokeMax }, () => ({ x: 0, y: -100, z: 0, vy: 0, life: 0, maxLife: 0.6 }));
    const smokeGeo = new T.IcosahedronGeometry(0.32, 0);
    const smokeMat = new T.MeshBasicMaterial({ color: 0xd9d6cb, transparent: true, opacity: 0.35, depthWrite: false });
    this.smoke = new T.InstancedMesh(smokeGeo, smokeMat, this.smokeMax);
    this.smoke.frustumCulled = false;
    scene.add(this.smoke);
  }

  emitSkid(x, y, z, yaw) {
    this.dummy.position.set(x, y + 0.075, z);
    this.dummy.rotation.set(0, -yaw, 0);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();
    this.skids.setMatrixAt(this.skidIdx, this.dummy.matrix);
    this.skids.instanceMatrix.needsUpdate = true;
    this.skidIdx = (this.skidIdx + 1) % this.skidMax;
  }

  emitSmoke(x, y, z, colorHex = 0xdad7cc) {
    const s = this.smokeState[this.smokeIdx];
    s.x = x + (Math.random() - 0.5) * 0.25;
    s.y = y + 0.25;
    s.z = z + (Math.random() - 0.5) * 0.25;
    s.vy = 0.7 + Math.random() * 0.6;
    s.life = 0.55;
    s.maxLife = 0.55;
    this.smokeIdx = (this.smokeIdx + 1) % this.smokeMax;
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.smokeMax; i++) {
      const s = this.smokeState[i];
      if (s.life > 0) {
        s.life -= dt;
        s.y += s.vy * dt;
        const sc = 0.5 + (1 - s.life / s.maxLife) * 1.4;
        this.dummy.position.set(s.x, s.y, s.z);
        this.dummy.rotation.set(0, s.life * 2, 0);
        this.dummy.scale.setScalar(s.life > 0 ? sc : 0);
        this.dummy.updateMatrix();
        this.smoke.setMatrixAt(i, this.dummy.matrix);
        dirty = true;
      }
    }
    if (dirty) this.smoke.instanceMatrix.needsUpdate = true;
  }
}

// Upgraded 2D lateral-slip + steering + surface grip + suspension physics
export function stepCarPhysics(c, input, dt, wetness, collideFn, driftFx, mixer, onDriftCash, onCrash, nowSec) {
  const spec = c.spec;
  const f = input.forward; // -1..1
  const s = input.steer;   // -1..1
  const handbrake = input.brake;
  const turboActive = nowSec < c.turboUntil;
  const isAshutosh = input.driverId === 0;

  // Tuning modifiers
  const tuneSpeed = c.tuning === 'turbo' ? 1.18 : 1.0;
  const tuneGrip = c.tuning === 'offroad' ? 1.18 : c.tuning === 'drift' ? 0.78 : 1.0;
  const tuneOffroad = c.tuning === 'offroad' ? 1.0 : spec.offroadGrip;

  // Surface grip & rolling drag
  const surf = surfaceType(c.x, c.z);
  let surfGrip = surf === 'asphalt' || surf === 'bridge' ? 1.0 : surf === 'dirt' ? 0.84 * tuneOffroad / 0.8 : surf === 'water' ? 0.55 : 0.76 * tuneOffroad / 0.8;
  // Rain wetness lowers tire traction cleanly
  surfGrip *= (1 - wetness * (c.tuning === 'offroad' ? 0.16 : 0.34));
  if (isAshutosh) surfGrip *= 1.08;

  // Steering angle smoothly responds and self-centers
  const speedMag = Math.hypot(c.vx, c.vz);
  const maxSteer = 0.54 * (1 - Math.min(0.45, speedMag / 48));
  const targetSteer = s * maxSteer;
  c.steerAngle += (targetSteer - c.steerAngle) * Math.min(1, dt * (s !== 0 ? 7.5 : 10));

  // Car forward & right unit vectors in world XZ
  const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw);
  const rx = Math.cos(c.yaw), rz = Math.sin(c.yaw);

  let vForward = c.vx * fx + c.vz * fz;
  let vLateral = c.vx * rx + c.vz * rz;

  // Engine drive & braking force + hill slope gravity!
  const yFront = terrainY(c.x + fx * 1.4, c.z + fz * 1.4);
  const yBack = terrainY(c.x - fx * 1.4, c.z - fz * 1.4);
  const slopeSin = Math.max(-0.45, Math.min(0.45, (yFront - yBack) / 2.8));

  const maxSpd = spec.maxSpeed * tuneSpeed * (input.lowEnergy ? 0.62 : 1) * (input.boost ? 1.2 : 1) * (turboActive ? 1.34 : 1);
  const accelForce = spec.accel * (input.boost ? 1.28 : 1) * (turboActive ? 1.55 : 1);

  if (f !== 0) {
    vForward += f * accelForce * dt;
  } else {
    vForward *= Math.exp(-1.45 * dt);
  }
  // Gravity slope pull along car axis
  vForward -= slopeSin * 9.5 * dt;
  if (handbrake) {
    vForward *= Math.exp(-2.8 * dt);
  }
  vForward = Math.max(-8.5, Math.min(maxSpd, vForward));

  // Lateral tire friction (low lateral grip when handbraking = smooth controlled drift!)
  const baseLatGrip = (handbrake ? spec.driftGrip : spec.grip) * surfGrip * tuneGrip;
  vLateral *= Math.exp(-baseLatGrip * dt);

  // Reconstruct world velocity BEFORE rotating heading so inertia creates real drift slip angle!
  c.vx = fx * vForward + rx * vLateral;
  c.vz = fz * vForward + rz * vLateral;

  // Steering yaw rate scales with forward velocity and steer angle
  if (Math.abs(vForward) > 0.35) {
    const dir = Math.sign(vForward);
    const turnBoost = handbrake ? 1.48 : 1.0;
    const yawRate = c.steerAngle * spec.steerRate * Math.min(1, Math.abs(vForward) / 4.2) * dir * turnBoost;
    c.yaw += yawRate * dt;
  }

  const nfx = Math.sin(c.yaw), nfz = -Math.cos(c.yaw);
  const nrx = Math.cos(c.yaw), nrz = Math.sin(c.yaw);

  const nx = c.x + c.vx * dt;
  const nz = c.z + c.vz * dt;

  if (!collideFn(nx, nz, 1.12)) {
    c.x = nx;
    c.z = nz;
  } else {
    // Bounce & damage check on heavy impact
    if (speedMag > 9) {
      c.health = Math.max(15, c.health - Math.round((speedMag - 8) * 1.4));
      onCrash?.(speedMag);
    }
    if (!collideFn(nx, c.z, 1.12)) {
      c.x = nx;
      c.vz *= -0.35;
      c.vx *= 0.65;
    } else if (!collideFn(c.x, nz, 1.12)) {
      c.z = nz;
      c.vx *= -0.35;
      c.vz *= 0.65;
    } else {
      c.vx *= -0.3;
      c.vz *= -0.3;
    }
  }

  c.speed = vForward;
  c.lateralSpeed = vLateral;
  c.braking = handbrake || f < 0;

  // Drift detection, skid marks, smoke & cash reward!
  const isDrift = Math.abs(vLateral) > 1.75 && speedMag > 4.5;
  if (isDrift) {
    c.drifting = true;
    c.driftScore += Math.abs(vLateral) * dt * 12;
    const cy = terrainY(c.x, c.z);
    if (Math.random() < dt * 36) {
      for (const side of [-0.85, 0.85]) {
        const wx = c.x - nfx * 1.15 + nrx * side;
        const wz = c.z - nfz * 1.15 + nrz * side;
        driftFx.emitSkid(wx, cy, wz, c.yaw);
        if (Math.random() < 0.45) driftFx.emitSmoke(wx, cy, wz);
      }
    }
    mixer?.setTireScreech(Math.min(1, (Math.abs(vLateral) - 2) / 6), Math.min(1, speedMag / 24));
  } else {
    if (c.drifting && c.driftScore >= 25) {
      const cash = Math.min(250, Math.round(c.driftScore * 0.45));
      onDriftCash?.(cash, Math.round(c.driftScore));
    }
    c.drifting = false;
    c.driftScore = 0;
    mixer?.setTireScreech(0);
  }
  if (turboActive && Math.random() < dt * 28) {
    const cy = terrainY(c.x, c.z);
    driftFx.emitSmoke(c.x - nfx * 1.85, cy + 0.25, c.z - nfz * 1.85);
  }
}

export function syncCarVisuals(c, dt = 1 / 60, nightFactor = 0) {
  const fx = Math.sin(c.yaw), fz = -Math.cos(c.yaw);
  const rx = Math.cos(c.yaw), rz = Math.sin(c.yaw);

  // 4-point terrain height sampling for realistic hill pitch & roll
  const hF = terrainY(c.x + fx * 1.25, c.z + fz * 1.25);
  const hB = terrainY(c.x - fx * 1.25, c.z - fz * 1.25);
  const hL = terrainY(c.x - rx * 0.88, c.z - rz * 0.88);
  const hR = terrainY(c.x + rx * 0.88, c.z + rz * 0.88);
  const baseCenterY = (hF + hB + hL + hR) * 0.25;

  c.root.position.set(c.x, baseCenterY, c.z);
  c.root.rotation.y = -c.yaw;

  const targetSlopePitch = Math.atan2(hF - hB, 2.5);
  const targetSlopeRoll = Math.atan2(hL - hR, 1.76);
  c.slopePitch = T.MathUtils.lerp(c.slopePitch || 0, targetSlopePitch, 1 - Math.exp(-dt * 12));
  c.slopeRoll = T.MathUtils.lerp(c.slopeRoll || 0, targetSlopeRoll, 1 - Math.exp(-dt * 12));

  const speed = Math.abs(c.speed);
  const surf = surfaceType(c.x, c.z);
  const roughMult = surf === 'asphalt' || surf === 'bridge' ? 0.55 : 1.55;
  const rough = Math.min(1.4, (speed / 12) * roughMult);
  const bump = (Math.sin(c.x * 1.8 + c.z * 2.4) + Math.sin(c.z * 4.1 - c.x)) * 0.015 * rough;

  const step = Math.min(dt, 0.1);
  const n = Math.max(1, Math.ceil(step / 0.02));
  for (let i = 0; i < n; i++) {
    const d = step / n;
    c.bounceV += (bump - c.bounce) * c.spec.suspFreq * d - c.bounceV * 12.5 * d;
    c.bounce += c.bounceV * d;
  }

  const accel = Math.max(-1, Math.min(1, (c.speed - (c.lastSpeed || 0)) / Math.max(0.02, dt)));
  c.lastSpeed = c.speed;
  c.pitch = T.MathUtils.lerp(c.pitch, accel * 0.055 + c.slopePitch, 1 - Math.exp(-dt * 8));
  c.roll = T.MathUtils.lerp(c.roll, -c.steerAngle * Math.min(1, speed / 9) * 0.14 + c.slopeRoll, 1 - Math.exp(-dt * 8));

  c.body.position.y = c.bounce + (c.rideHeight || 0);
  c.body.rotation.x = c.pitch;
  c.body.rotation.z = c.roll;

  // Spin wheels & steer front wheel pivots
  const rWheel = c.spec.wheelR;
  for (let i = 0; i < c.wheels.length; i++) {
    const w = c.wheels[i];
    w.rotation.x -= (c.speed * dt) / rWheel;
    w.position.y = Math.sin(c.x * 2 + c.z * 2.5 + i * 1.8) * 0.014 * rough;
  }
  c.steerPivots.forEach(p => {
    p.rotation.y = -c.steerAngle * 0.85;
  });

  // Dynamic headlight / brake light emissive glow
  const headOn = c.driver ? (0.35 + nightFactor * 2.4) : nightFactor * 0.25;
  const tailOn = c.driver ? (c.braking ? 2.8 : 0.4 + nightFactor * 0.9) : nightFactor * 0.15;
  c.headLights.forEach(m => (m.material.emissiveIntensity = headOn));
  c.tailLights.forEach(m => (m.material.emissiveIntensity = tailOn));
}
