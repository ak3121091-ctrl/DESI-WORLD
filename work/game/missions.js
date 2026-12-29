import * as T from 'three';
import { terrainY } from './world.js';

export const STORY_MISSIONS = [
  {
    id: 'story-1', type: 'story', who: 0, reward: 350, heatAdd: 0,
    titleHi: '१. बाज़ार की चोरी', titleEn: '1. Bazaar Heist Clue',
    textHi: 'आशुतोष बनकर गाँव बाज़ार में चोरी हुई पेटी की जाँच करें।',
    textEn: 'As Ashutosh, inspect the stolen supply crate at Village Bazaar.',
    actionHi: 'सुराग जाँचें', actionEn: 'Inspect Clue',
    x: -14, z: 20
  },
  {
    id: 'story-2', type: 'story', who: 0, reward: 700, heatAdd: 1,
    titleHi: '२. पश्चिमी नाके तक दौड़', titleEn: '2. Run to West Checkpost',
    textHi: 'पेटी को पश्चिमी चौक पहुँचाएँ। गाड़ी में बैठने के लिए E दबाएँ।',
    textEn: 'Deliver the crate to the West Crossroad before smugglers return.',
    actionHi: 'पेटी पहुँचाएँ', actionEn: 'Deliver Crate',
    x: -78, z: -38
  },
  {
    id: 'story-3', type: 'story', who: 1, reward: 550, heatAdd: 0,
    titleHi: '३. मंडी का हिसाब', titleEn: '3. Mandi Ledger',
    textHi: 'अंकित बनकर अनाज मंडी से नकली रसीदों का बहीखाता उठाएँ।',
    textEn: 'As Ankit, retrieve the forged grain ledger from Anaj Mandi.',
    actionHi: 'बहीखाता लें', actionEn: 'Take Ledger',
    x: -14, z: -38
  },
  {
    id: 'story-4', type: 'story', who: 1, reward: 950, heatAdd: 1,
    titleHi: '४. नदी पार डेयरी संदेश', titleEn: '4. Across the River',
    textHi: 'सोन नदी पुल पार करके नदी पार गाँव की डेयरी तक रिपोर्ट पहुँचाएँ।',
    textEn: 'Cross the main river bridge to deliver the ledger to Nadipar Village.',
    actionHi: 'रिपोर्ट दें', actionEn: 'Hand Over Report',
    x: -6, z: -222
  },
  {
    id: 'story-5', type: 'story', who: 2, reward: 650, heatAdd: 0,
    titleHi: '५. मंदिर के पास संकेत', titleEn: '5. Temple Signal',
    textHi: 'नितीश बनकर मंदिर के पास छिपा रेडियो नक्शा हासिल करें।',
    textEn: 'As Nitesh, recover the hidden smuggling map near Rampur Temple.',
    actionHi: 'नक्शा लें', actionEn: 'Grab Map',
    x: 42, z: -13
  },
  {
    id: 'story-6', type: 'story', who: 2, reward: 1200, heatAdd: 2,
    titleHi: '६. राजमार्ग ढाबा छापा', titleEn: '6. Highway Dhaba Raid',
    textHi: 'पश्चिमी राजमार्ग मंडी के ढाबे पर जाकर गिरोह के सरगना को पकड़ें!',
    textEn: 'Head west to Highway Mandi Dhaba and corner the syndicate boss!',
    actionHi: 'छापा मारें', actionEn: 'Confront Boss',
    x: -224, z: -12
  },
  {
    id: 'story-7', type: 'story', who: 0, reward: 1500, heatAdd: 1,
    titleHi: '७. पहाड़ी गाँव की चढ़ाई', titleEn: '7. Highland Ascent',
    textHi: 'आशुतोष बनकर सबूतों को तेज़ी से पूर्वी पहाड़ी गाँव चौक तक पहुँचाएँ।',
    textEn: 'As Ashutosh, drive the seized evidence up to Pahadi Gaon summit.',
    actionHi: 'सबूत सौंपें', actionEn: 'Submit Evidence',
    x: 236, z: -4
  },
  {
    id: 'story-8', type: 'story', who: 0, reward: 3000, heatAdd: 0,
    titleHi: '८. रामपुर की जीत', titleEn: '8. Triumph of Rampur',
    textHi: 'रामपुर द्वार लौटकर पूरे गाँव के साथ जीत का जश्न मनाएँ!',
    textEn: 'Return to Rampur Welcome Gate to celebrate victory with the valley!',
    actionHi: 'जश्न मनाएँ', actionEn: 'Celebrate Victory',
    x: 0, z: -8
  }
];

export const DELIVERY_MISSIONS = [
  {
    id: 'del-milk', type: 'delivery',
    titleHi: 'ताज़ा दूध सप्लाई', titleEn: 'Fresh Milk Run',
    descHi: 'नदी पार डेयरी से गाँव बाज़ार तक दूध के डिब्बे समय पर पहुँचाएँ।',
    descEn: 'Haul fresh milk cans from Nadipar Dairy to Rampur Bazaar before warm-up.',
    start: { x: -12, z: -220 }, end: { x: -14, z: 22 },
    timeLimit: 75, reward: 650
  },
  {
    id: 'del-grain', type: 'delivery',
    titleHi: 'अनाज की बड़ी खेप', titleEn: 'Mandi Grain Cargo',
    descHi: 'रामपुर मंडी से राजमार्ग मंडी तक अनाज बिना टक्कर के पहुँचाएँ।',
    descEn: 'Deliver wheat sacks from Rampur Mandi to Highway Mandi smoothly.',
    start: { x: -10, z: -38 }, end: { x: -232, z: -12 },
    timeLimit: 85, reward: 850
  },
  {
    id: 'del-med', type: 'delivery',
    titleHi: 'पहाड़ी दवाई एक्सप्रेस', titleEn: 'Hill Medicine Express',
    descHi: 'किराना स्टोर से पहाड़ी गाँव तक ज़रूरी दवाइयाँ पहुँचाएँ।',
    descEn: 'Rush medical supplies from Rampur Store up the eastern hills to Pahadi Gaon.',
    start: { x: -14, z: 32 }, end: { x: 234, z: -6 },
    timeLimit: 90, reward: 1050
  },
  {
    id: 'del-dhaba', type: 'delivery',
    titleHi: 'ढाबा टिफ़िन डिलीवरी', titleEn: 'Dhaba Feast Delivery',
    descHi: 'माटी ढाबा से राजकीय विद्यालय तक गरम खाना लेकर जाएँ।',
    descEn: 'Bring hot lunch trays from Maati Dhaba to Rampur School courtyard.',
    start: { x: 14, z: -18 }, end: { x: 124, z: 18 },
    timeLimit: 55, reward: 550
  }
];

export const RACE_MISSIONS = [
  {
    id: 'race-circuit', type: 'race',
    titleHi: 'रामपुर सर्किट रेस', titleEn: 'Rampur Village Circuit',
    descHi: 'रामपुर की चार सड़कों का तेज़ चक्कर · 3 प्रतिद्वंद्वियों को हराएँ!',
    descEn: 'High-speed street loop around Rampur crossroads against rival drivers.',
    reward: 1200,
    checkpoints: [
      { x: 0, z: -40 }, { x: 0, z: -78 }, { x: 78, z: -78 },
      { x: 78, z: 0 }, { x: 78, z: 78 }, { x: 0, z: 78 },
      { x: -78, z: 78 }, { x: -78, z: 0 }, { x: -78, z: -78 }, { x: 0, z: -78 }
    ]
  },
  {
    id: 'race-rally', type: 'race',
    titleHi: 'नदी और खेत रैली', titleEn: 'River & Farm Dirt Rally',
    descHi: 'पुलों और कच्चे खेतों के बीच धमाकेदार ऑफ-रोड रैली!',
    descEn: 'Muddy bridges, riverside tracks, and southern farm dirt corners.',
    reward: 1650,
    checkpoints: [
      { x: 0, z: -115 }, { x: 0, z: -165 }, { x: 0, z: -235 },
      { x: 78, z: -235 }, { x: 78, z: -165 }, { x: 78, z: -78 },
      { x: 78, z: 78 }, { x: 0, z: 132 }, { x: -78, z: 132 }, { x: -78, z: 0 }
    ]
  },
  {
    id: 'race-hill', type: 'race',
    titleHi: 'पहाड़ी चढ़ाई चैंपियनशिप', titleEn: 'Pahadi Hill Climb',
    descHi: 'रामपुर द्वार से सीधे पूर्वी पहाड़ी गाँव के शिखर तक रेस!',
    descEn: 'Climb from Rampur central gate across the eastern stream up to Pahadi Gaon.',
    reward: 1900,
    checkpoints: [
      { x: 25, z: 0 }, { x: 78, z: 0 }, { x: 158, z: 0 },
      { x: 240, z: 0 }, { x: 240, z: 78 }, { x: 195, z: 78 },
      { x: 158, z: 78 }, { x: 240, z: -45 }
    ]
  }
];

export const EVENT_MISSIONS = [
  {
    id: 'evt-haat', type: 'event',
    titleHi: 'साप्ताहिक हाट मेला', titleEn: 'Weekly Haat Bazaar Event',
    descHi: 'बाज़ार मेले के लिए दक्षिण खेतों से ताज़ी सब्ज़ी व सजावट लाएँ।',
    descEn: 'Help set up the bustling Haat fair by bringing produce from South Farms.',
    start: { x: 0, z: 132 }, end: { x: -14, z: 18 },
    reward: 700
  },
  {
    id: 'evt-flood', type: 'event',
    titleHi: 'मानसून राहत अभियान', titleEn: 'Monsoon Flood Relief',
    descHi: 'नदी किनारे के किसानों तक सूखा राशन और तिरपाल पहुँचाएँ।',
    descEn: 'Deliver emergency dry rations across the river bridge to Nadipar farmers.',
    start: { x: -14, z: 26 }, end: { x: 42, z: -215 },
    reward: 950
  },
  {
    id: 'evt-tractor', type: 'event',
    titleHi: 'खेत वाहन मरम्मत मदद', titleEn: 'Farm Breakdown Rescue',
    descHi: 'गैराज से औज़ार लेकर खेत के पास फंसी गाड़ी ठीक करें।',
    descEn: 'Bring repair tools from Vishwakarma Garage to help a stranded villager.',
    start: { x: 24, z: 68 }, end: { x: 118, z: 132 },
    reward: 800
  },
  {
    id: 'evt-aarti', type: 'event',
    titleHi: 'मंदिर संध्या उत्सव', titleEn: 'Temple Evening Festival',
    descHi: 'मंदिर प्रांगण में दीप जलाएँ (+100% ऊर्जा और गाँव का इनाम)।',
    descEn: 'Attend the village temple ceremony to light festival lamps and restore energy.',
    start: { x: 48, z: -8 }, end: { x: 48, z: -8 },
    reward: 500, restoreEnergy: true
  }
];

export class MissionManager {
  constructor(scene) {
    this.scene = scene;
    this.storyIdx = 0;
    this.activeSide = null; // { kind: 'delivery'|'race'|'event', def, stage, timer, startCrashCount, cpIndex }
    this.completedIds = new Set();
    this.stats = { deliveries: 0, racesWon: 0, eventsDone: 0 };

    // Primary mission beacon
    this.marker = new T.Group();
    scene.add(this.marker);
    const ring = new T.Mesh(
      new T.RingGeometry(1.25, 1.65, 48),
      new T.MeshBasicMaterial({ color: 0xffce60, side: T.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.16;
    this.marker.add(ring);
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.8, 0.8, 5.2, 24, 1, true),
      new T.MeshBasicMaterial({ color: 0xffca56, transparent: true, opacity: 0.14, side: T.DoubleSide, depthWrite: false })
    );
    beam.position.y = 2.6;
    this.marker.add(beam);
    this.diamond = new T.Mesh(
      new T.OctahedronGeometry(0.42),
      new T.MeshStandardMaterial({ color: 0xffcf57, emissive: 0x805214, roughness: 0.3 })
    );
    this.diamond.position.y = 5.2;
    this.marker.add(this.diamond);
    this.beamMat = beam.material;
    this.ringMat = ring.material;

    // Rival race cars (hidden unless race active)
    this.rivals = [];
  }

  bindRivals(rivals) {
    this.rivals = rivals;
    this.rivals.forEach(r => (r.car.root.visible = false));
  }

  getActiveTarget() {
    if (this.activeSide) {
      const s = this.activeSide;
      if (s.kind === 'race') {
        const cp = s.def.checkpoints[s.cpIndex];
        const cdTxtHi = s.countdown > 0 ? `तैयार रहें: ${Math.ceil(s.countdown)}...` : `समय: ${s.timer.toFixed(1)}s · अगला चेकपॉइंट पकड़ें!`;
        const cdTxtEn = s.countdown > 0 ? `Get Ready: ${Math.ceil(s.countdown)}...` : `Time: ${s.timer.toFixed(1)}s · Hit the glowing checkpoint!`;
        return {
          x: cp.x,
          z: cp.z,
          who: null,
          titleHi: `${s.def.titleHi} (${s.cpIndex + 1}/${s.def.checkpoints.length})`,
          titleEn: `${s.def.titleEn} (${s.cpIndex + 1}/${s.def.checkpoints.length})`,
          textHi: cdTxtHi,
          textEn: cdTxtEn,
          actionHi: '',
          actionEn: '',
          color: 0x5be38c,
          isRaceCp: true
        };
      }
      const pt = s.stage === 0 ? s.def.start : s.def.end;
      return {
        x: pt.x,
        z: pt.z,
        who: null,
        titleHi: s.def.titleHi,
        titleEn: s.def.titleEn,
        textHi: s.stage === 0 ? `${s.def.descHi} (पिकअप पर E दबाएँ)` : `${s.def.descHi}${s.timeLeft ? ` · शेष ${Math.ceil(s.timeLeft)}s` : ''}`,
        textEn: s.stage === 0 ? `${s.def.descEn} (Press E at pickup)` : `${s.def.descEn}${s.timeLeft ? ` · ${Math.ceil(s.timeLeft)}s left` : ''}`,
        actionHi: s.stage === 0 ? 'सामान उठाएँ' : 'सौंपें / पूरा करें',
        actionEn: s.stage === 0 ? 'Pick Up' : 'Complete',
        color: s.kind === 'delivery' ? 0x59c5ff : 0xf4885a
      };
    }

    const st = STORY_MISSIONS[this.storyIdx];
    if (!st) return null;
    return { ...st, color: 0xffce60 };
  }

  startSideMission(kind, id, player, cars) {
    const list = kind === 'delivery' ? DELIVERY_MISSIONS : kind === 'race' ? RACE_MISSIONS : EVENT_MISSIONS;
    const def = list.find(m => m.id === id);
    if (!def) return false;
    this.cancelSideMission();

    if (kind === 'race') {
      const cp0 = def.checkpoints[0];
      const cp1 = def.checkpoints[1];
      const startYaw = Math.atan2(cp1.x - cp0.x, -(cp1.z - cp0.z));
      // Place player's car (or assign nearest car) at start grid!
      const raceCar = player.car || cars.find(c => !c.driver && !c.traffic) || cars[0];
      if (!player.car) {
        player.car = raceCar;
        raceCar.driver = player;
        player.root.visible = false;
      }
      raceCar.x = cp0.x;
      raceCar.z = cp0.z;
      raceCar.yaw = startYaw;
      raceCar.vx = raceCar.vz = raceCar.speed = 0;
      player.x = raceCar.x;
      player.z = raceCar.z;
      player.yaw = startYaw;

      this.rivals.forEach((rv, i) => {
        rv.car.x = cp0.x + (i % 2 === 0 ? -3.2 : 3.2);
        rv.car.z = cp0.z + Math.floor(i / 2 + 1) * 4.2;
        rv.car.yaw = startYaw;
        rv.car.speed = 0;
        rv.cpIndex = 1;
        rv.finished = false;
        rv.car.root.visible = true;
      });
      this.activeSide = { kind: 'race', def, cpIndex: 1, timer: 0, countdown: 2.8 };
    } else {
      const skipStart = def.start.x === def.end.x && def.start.z === def.end.z;
      this.activeSide = {
        kind,
        def,
        stage: skipStart ? 1 : 0,
        timeLeft: def.timeLimit || 0,
        timer: 0
      };
    }
    return true;
  }

  cancelSideMission() {
    this.activeSide = null;
    this.rivals.forEach(rv => (rv.car.root.visible = false));
  }

  update(dt, t, player, onResult) {
    const tgt = this.getActiveTarget();
    this.marker.visible = !!tgt;
    if (tgt) {
      this.marker.position.set(tgt.x, terrainY(tgt.x, tgt.z), tgt.z);
      this.diamond.rotation.y = t * 1.5;
      this.diamond.position.y = 5.0 + Math.sin(t * 2.4) * 0.25;
      this.ringMat.color.setHex(tgt.color || 0xffce60);
      this.beamMat.color.setHex(tgt.color || 0xffce60);
    }

    const s = this.activeSide;
    if (!s) return;

    if (s.kind === 'delivery' && s.stage === 1 && s.timeLeft > 0) {
      s.timeLeft -= dt;
      if (s.timeLeft <= 0) {
        this.cancelSideMission();
        onResult('fail', 'डिलीवरी का समय समाप्त हो गया!', 'Delivery time expired!');
        return;
      }
    }

    if (s.kind === 'race') {
      if (s.countdown > 0) {
        s.countdown -= dt;
        return;
      }
      s.timer += dt;

      // Update AI rivals along checkpoints
      for (const rv of this.rivals) {
        if (rv.finished) continue;
        const cp = s.def.checkpoints[rv.cpIndex];
        const dx = cp.x - rv.car.x;
        const dz = cp.z - rv.car.z;
        const dist = Math.hypot(dx, dz);
        const wantYaw = Math.atan2(dx, -dz);
        const diff = Math.atan2(Math.sin(wantYaw - rv.car.yaw), Math.cos(wantYaw - rv.car.yaw));
        rv.car.yaw += Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.6);
        rv.car.steerAngle = Math.max(-0.4, Math.min(0.4, diff));
        const turnSlow = Math.abs(diff) > 0.6 ? 0.72 : 1.0;
        const top = (17.5 + rv.pace * 2.6) * turnSlow;
        rv.car.speed += (top - rv.car.speed) * Math.min(1, dt * 2.2);
        rv.car.x += Math.sin(rv.car.yaw) * rv.car.speed * dt;
        rv.car.z -= Math.cos(rv.car.yaw) * rv.car.speed * dt;
        if (dist < 6.5) {
          rv.cpIndex++;
          if (rv.cpIndex >= s.def.checkpoints.length) rv.finished = true;
        }
      }

      // Check player checkpoint pass
      const cp = s.def.checkpoints[s.cpIndex];
      if (Math.hypot(player.x - cp.x, player.z - cp.z) < 6.8) {
        s.cpIndex++;
        if (s.cpIndex >= s.def.checkpoints.length) {
          const rivalsAhead = this.rivals.filter(r => r.finished).length;
          const place = rivalsAhead + 1;
          const prize = place === 1 ? s.def.reward : place === 2 ? Math.round(s.def.reward * 0.55) : Math.round(s.def.reward * 0.25);
          if (place === 1) this.stats.racesWon++;
          this.completedIds.add(s.def.id);
          const timeStr = s.timer.toFixed(1);
          this.cancelSideMission();
          onResult('race', `रेस पूरी! स्थान #${place} (${timeStr}s) · ₹ ${prize}`, `Race Finished! Place #${place} (${timeStr}s) · ₹ ${prize}`, prize);
        } else {
          onResult('cp', `चेकपॉइंट ${s.cpIndex}/${s.def.checkpoints.length}`, `Checkpoint ${s.cpIndex}/${s.def.checkpoints.length}`);
        }
      }
    }
  }
}
