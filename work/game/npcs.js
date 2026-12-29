import * as T from 'three';
import { buildPersonMesh } from './characters.js';
import { terrainY } from './world.js';

// Living NPC villager schedules: working on farms, tending shops, walking/shopping, and going home at night!
export function createNpcSystem(scene, glowTexture, world) {
  let seed = 44191;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = a => a[Math.floor(rand() * a.length)];
  const range = (a, b) => a + rand() * (b - a);

  const npcs = [];
  const homePool = [
    [-40, 20], [40, 20], [-40, -20], [40, -60], [-60, 40], [60, -40],
    [-20, -220], [20, -220], [220, -34], [-220, 36]
  ];
  const shopSpots = [
    [-14, 18], [14, -18], [-14, -38], [-16, 28], [16, -24],
    [-234, -18], [234, -14], [-16, -224]
  ];

  // 1. Farmers (work in farm fields morning-afternoon, go home at dusk)
  for (let i = 0; i < 12; i++) {
    const field = world.fieldRecords.length ? world.fieldRecords[i % world.fieldRecords.length] : { x: 185, z: 185 };
    const home = homePool[i % homePool.length];
    const p = buildPersonMesh(scene, glowTexture, pick([0xd9c28a, 0x9b6b42, 0x7d8652, 0xa87544]), 0x4b4639, 0xa26f4c);
    const prop = new T.Mesh(new T.BoxGeometry(0.06, 0.9, 0.06), new T.MeshStandardMaterial({ color: 0x6f4f32 }));
    prop.position.set(0, -0.45, -0.15);
    p.arms[1].add(prop); // farming tool
    npcs.push({
      ...p,
      role: 'farmer',
      x: field.x + range(-8, 8),
      z: field.z + range(-8, 8),
      yaw: rand() * 6.28,
      workX: field.x + range(-10, 10),
      workZ: field.z + range(-10, 10),
      homeX: home[0],
      homeZ: home[1],
      targetX: field.x,
      targetZ: field.z,
      speed: range(1.3, 1.85),
      phase: rand() * 6,
      pauseTimer: 0,
      atHome: false
    });
  }

  // 2. Shopkeepers & Market Vendors (tend market stalls during day, walk home after 21:00)
  for (let i = 0; i < shopSpots.length; i++) {
    const [sx, sz] = shopSpots[i];
    const home = homePool[(i + 3) % homePool.length];
    const p = buildPersonMesh(scene, glowTexture, pick([0xc9693d, 0x4e7b76, 0xb88b45, 0xd4b278]), 0x3b4244, 0xa4714c);
    npcs.push({
      ...p,
      role: 'shopkeeper',
      x: sx + range(-1.5, 1.5),
      z: sz + 2.2,
      yaw: 0,
      workX: sx + range(-1.5, 1.5),
      workZ: sz + 2.2,
      homeX: home[0],
      homeZ: home[1],
      targetX: sx,
      targetZ: sz + 2.2,
      speed: 1.45,
      phase: rand() * 6,
      pauseTimer: 0,
      atHome: false
    });
  }

  // 3. Shoppers & Village Walkers (stroll between plazas, shops, temple & pond, head home at night)
  const plazaSpots = [
    [0, -12], [-14, 21], [14, -15], [48, -10], [34, 41], [128, 22],
    [-9, -50], [-234, -14], [234, -10], [0, -225]
  ];
  for (let i = 0; i < 20; i++) {
    const start = plazaSpots[i % plazaSpots.length];
    const home = homePool[i % homePool.length];
    const p = buildPersonMesh(scene, glowTexture, pick([0x9d673e, 0x52716e, 0x9c594c, 0xc28a49, 0x6f7f94]), pick([0x4c493b, 0x3a4852]), 0xa4724e);
    npcs.push({
      ...p,
      role: 'shopper',
      x: start[0] + range(-5, 5),
      z: start[1] + range(-5, 5),
      yaw: rand() * 6.28,
      workX: start[0],
      workZ: start[1],
      homeX: home[0],
      homeZ: home[1],
      targetX: start[0] + range(-24, 24),
      targetZ: start[1] + range(-24, 24),
      speed: range(1.35, 1.95),
      phase: rand() * 6,
      pauseTimer: rand() * 3,
      atHome: false
    });
  }

  // 4. Night Watchmen (patrol main crossroads with glowing lantern at night!)
  for (let i = 0; i < 3; i++) {
    const [wx, wz] = [[0, 0], [0, -230], [238, 0]][i];
    const p = buildPersonMesh(scene, glowTexture, 0x455364, 0x2f3742, 0x9c6b47);
    const lantern = new T.Mesh(
      new T.BoxGeometry(0.16, 0.24, 0.16),
      new T.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffaa33, emissiveIntensity: 1.8 })
    );
    lantern.position.set(0, -0.52, -0.05);
    p.arms[0].add(lantern);
    npcs.push({
      ...p,
      role: 'watchman',
      lantern,
      x: wx + 4,
      z: wz + 4,
      yaw: 0,
      workX: wx,
      workZ: wz,
      homeX: wx,
      homeZ: wz,
      targetX: wx + 18,
      targetZ: wz,
      speed: 1.35,
      phase: rand() * 6,
      pauseTimer: 0,
      atHome: false
    });
  }

  function animateNpc(n, moveAmt, workAmt, t) {
    if (workAmt > 0) {
      const chop = Math.sin(t * 4.5 + n.phase) * 0.65;
      n.arms[0].rotation.x = -0.6 + chop * 0.5;
      n.arms[1].rotation.x = -0.8 + chop;
      n.legs[0].rotation.x = 0.15;
      n.legs[1].rotation.x = -0.15;
      n.body.position.y = Math.abs(chop) * 0.025;
      return;
    }
    const wave = Math.sin(t * 8.5 + n.phase) * moveAmt;
    n.legs[0].rotation.x = wave;
    n.legs[1].rotation.x = -wave;
    n.arms[0].rotation.x = -wave * 0.72;
    n.arms[1].rotation.x = wave * 0.72;
    n.body.position.y = moveAmt > 0.05 ? Math.abs(wave) * 0.032 : Math.sin(t * 2 + n.phase) * 0.008;
  }

  function update(dt, time, hour, rainIntensity, playerPos, playerCar, hornActive) {
    const isNight = hour >= 20.5 || hour < 5.5;
    const isDusk = hour >= 18.2 && hour < 20.5;

    for (const n of npcs) {
      if (n.role === 'watchman') {
        const activeWatch = hour >= 18.5 || hour < 6.2;
        n.root.visible = activeWatch;
        if (!activeWatch) continue;
        if (Math.hypot(n.x - n.targetX, n.z - n.targetZ) < 1.5) {
          const a = time * 0.4 + n.phase;
          n.targetX = n.workX + Math.cos(a) * 26;
          n.targetZ = n.workZ + Math.sin(a) * 26;
        }
      } else {
        const goHome = isNight || (n.role === 'farmer' && isDusk) || rainIntensity > 0.75;
        if (goHome) {
          n.targetX = n.homeX;
          n.targetZ = n.homeZ;
          const distHome = Math.hypot(n.x - n.homeX, n.z - n.homeZ);
          if (distHome < 2.5) {
            n.atHome = true;
            n.root.visible = false;
            continue;
          }
          n.atHome = false;
          n.root.visible = true;
        } else {
          if (n.atHome) {
            n.atHome = false;
            n.root.visible = true;
          }
          if (n.role === 'farmer') {
            n.targetX = n.workX;
            n.targetZ = n.workZ;
          } else if (n.role === 'shopkeeper') {
            n.targetX = n.workX;
            n.targetZ = n.workZ;
          } else if (n.role === 'shopper') {
            if (n.pauseTimer > 0) {
              n.pauseTimer -= dt;
            } else if (Math.hypot(n.x - n.targetX, n.z - n.targetZ) < 2.2) {
              n.pauseTimer = 1.5 + rand() * 3.5; // browsing / chatting at market
              const nextSpot = rand() < 0.45 ? pick(shopSpots) : pick(plazaSpots);
              n.targetX = nextSpot[0] + range(-9, 9);
              n.targetZ = nextSpot[1] + range(-9, 9);
            }
          }
        }
      }

      // React to player vehicle / horn!
      const dxP = n.x - playerPos.x;
      const dzP = n.z - playerPos.z;
      const dP = Math.hypot(dxP, dzP);
      let moveSpd = n.speed * (rainIntensity > 0.4 ? 1.38 : 1);
      let moveDx = n.targetX - n.x;
      let moveDz = n.targetZ - n.z;
      const distT = Math.hypot(moveDx, moveDz);

      if (playerCar && dP < 7.5 && (Math.abs(playerCar.speed) > 2 || hornActive)) {
        const inv = 1 / Math.max(0.5, dP);
        moveDx = dxP * inv;
        moveDz = dzP * inv;
        moveSpd = 2.9;
        n.pauseTimer = 0;
      } else if (distT > 0.6 && n.pauseTimer <= 0) {
        moveDx /= distT;
        moveDz /= distT;
      } else {
        moveDx = moveDz = 0;
      }

      if (moveDx !== 0 || moveDz !== 0) {
        n.x += moveDx * moveSpd * dt;
        n.z += moveDz * moveSpd * dt;
        n.yaw = Math.atan2(moveDx, -moveDz);
        animateNpc(n, moveSpd > 2.2 ? 0.95 : 0.6, 0, time);
      } else if (n.role === 'farmer' && !isDusk && !isNight) {
        animateNpc(n, 0, 1, time);
      } else {
        animateNpc(n, 0, 0, time);
      }

      n.root.position.set(n.x, terrainY(n.x, n.z), n.z);
      n.root.rotation.y = -n.yaw;
    }
  }

  return { npcs, update };
}
