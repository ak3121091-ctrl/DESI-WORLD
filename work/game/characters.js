import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const CHARACTER_DEFS = [
  {
    id: 0,
    nameHi: 'आशुतोष',
    nameEn: 'Ashutosh',
    roleHi: 'मैकेनिक व ड्राइवर',
    roleEn: 'Mechanic & Driver',
    shirt: 0xb86236,
    pants: 0x384a51,
    skin: 0x9f6946,
    spawn: [0, 43],
    abilityHi: 'टर्बो बूस्ट + तुरंत मरम्मत',
    abilityEn: 'Turbo Boost + Quick Repair',
    passiveHi: 'गैराज में 25% छूट और गाड़ियों पर बेहतर ग्रिप',
    passiveEn: '25% Garage discount & superior vehicle traction',
    cooldown: 18,
    outfits: [
      { id: 'classic', nameHi: 'देसी कुर्ता', nameEn: 'Village Shirt', price: 0, shirt: 0xb86236, pants: 0x384a51, accent: 0xd9b26a, hat: 'none', coat: false },
      { id: 'mechanic', nameHi: 'मिस्त्री डंगरी', nameEn: 'Mechanic Overalls', price: 300, shirt: 0x375f78, pants: 0x2a3b47, accent: 0xe69f38, hat: 'cap', coat: true },
      { id: 'champion', nameHi: 'रैली जैकेट', nameEn: 'Rally Jacket', price: 850, shirt: 0xb5392c, pants: 0x24262b, accent: 0xf4c852, hat: 'cap', coat: true }
    ],
    stories: [
      { titleHi: 'बचपन का गैराज', titleEn: 'The Old Garage', textHi: 'आशुतोष ने अपने पिता के पुराने गैराज में ट्रैक्टर और जीप सुधारते हुए ड्राइविंग सीखी।', textEn: 'Ashutosh learned mechanics and driving beside his father, fixing village tractors and jeeps.' },
      { titleHi: 'टूटी सड़क की चुनौती', titleEn: 'Broken Roads', textHi: 'जब गाँव में चोरी के माल से भरे ट्रक गुजरने लगे, तो आशुतोष ने रास्तों की रक्षा करने की ठानी।', textEn: 'When smuggling trucks began rolling through Rampur, Ashutosh swore to protect his home roads.' },
      { titleHi: 'पहाड़ी चढ़ाई का रिकॉर्ड', titleEn: 'Highland Climb', textHi: 'मानसून में भी पहाड़ी गाँव तक बिना फिसले गाड़ी ले जाने वाले एकमात्र ड्राइवर।', textEn: 'Known across the valley as the only driver who climbs Pahadi Gaon in monsoon rain.' },
      { titleHi: 'रामपुर का रक्षक', titleEn: 'Guardian of Rampur', textHi: 'कहानी पूरी होने पर पूरा गाँव आशुतोष की रफ़्तार और हुनर का सम्मान करता है।', textEn: 'With the syndicate defeated, the entire valley honors Ashutosh’s speed and craftsmanship.' }
    ]
  },
  {
    id: 1,
    nameHi: 'अंकित',
    nameEn: 'Ankit',
    roleHi: 'तेज़ धावक व व्यापारी',
    roleEn: 'Runner & Negotiator',
    shirt: 0x476b72,
    pants: 0x454139,
    skin: 0xad7651,
    spawn: [-8, 56],
    abilityHi: 'चीता दौड़ (बिना थके तेज़ रफ़्तार)',
    abilityEn: 'Adrenaline Sprint (+Stamina & Speed)',
    passiveHi: 'डिलीवरी व मिशन में +20% अतिरिक्त कमाई',
    passiveEn: '+20% extra cash on deliveries & events',
    cooldown: 16,
    outfits: [
      { id: 'classic', nameHi: 'नीला कुर्ता', nameEn: 'Indigo Kurta', price: 0, shirt: 0x476b72, pants: 0x454139, accent: 0xe6d2a4, hat: 'none', coat: false },
      { id: 'trader', nameHi: 'मंडी व्यापारी', nameEn: 'Mandi Vest', price: 320, shirt: 0xe3d6bd, pants: 0x4a3d2e, accent: 0x9b5432, hat: 'turban', coat: true },
      { id: 'runner', nameHi: 'स्पोर्ट ट्रैकसूट', nameEn: 'Tracksuit', price: 750, shirt: 0x2f7d57, pants: 0x24302b, accent: 0xf0c954, hat: 'none', coat: true }
    ],
    stories: [
      { titleHi: 'मंडी की गिनती', titleEn: 'Mandi Accounts', textHi: 'अंकित गाँव के किसानों का हिसाब रखता है और हर ग्राहक की बात तुरंत समझ लेता है।', textEn: 'Ankit keeps ledgers for Rampur farmers and knows every trader between Rampur and Highway Mandi.' },
      { titleHi: 'गायब अनाज की खोज', titleEn: 'Missing Grain', textHi: 'मंडी से गेहूँ की बोरियाँ गायब होने पर अंकित ने असली सौदागरों का पता लगाया।', textEn: 'When sacks vanished from Anaj Mandi, Ankit tracked down the counterfeit receipts.' },
      { titleHi: 'मानसून डिलीवरी', titleEn: 'Monsoon Express', textHi: 'बाढ़ के दिनों में भी अंकित ने समय पर गाँव तक दूध और दवाइयाँ पहुँचाईं।', textEn: 'Even through flooded lanes, Ankit delivered fresh milk and medicine on time.' },
      { titleHi: 'गाँव का भरोसेमंद साथी', titleEn: 'Trusted Partner', textHi: 'आज हर बाज़ार और ढाबे में अंकित का नाम ईमानदारी और फुर्ती के लिए लिया जाता है।', textEn: 'Every shopkeeper from Nadipar to Rampur trusts Ankit with their toughest deliveries.' }
    ]
  },
  {
    id: 2,
    nameHi: 'नितीश',
    nameEn: 'Nitesh',
    roleHi: 'खोजी व रणनीतिकार',
    roleEn: 'Scout & Tactician',
    shirt: 0x8d8052,
    pants: 0x343e45,
    skin: 0x986341,
    spawn: [8, -34],
    abilityHi: 'रडार स्कैन + पुलिस हीट कम करें',
    abilityEn: 'Scout Radar + Drop Police Heat',
    passiveHi: 'पुलिस का पीछा 2x तेज़ी से शांत होता है',
    passiveEn: 'Wanted stars decay 2x faster & extra jump agility',
    cooldown: 22,
    outfits: [
      { id: 'classic', nameHi: 'खाकी शर्ट', nameEn: 'Khaki Field Shirt', price: 0, shirt: 0x8d8052, pants: 0x343e45, accent: 0xc2b07e, hat: 'none', coat: false },
      { id: 'monsoon', nameHi: 'मानसून रेनकोट', nameEn: 'Monsoon Raincoat', price: 350, shirt: 0xd99e26, pants: 0x2c353d, accent: 0x2d4854, hat: 'cap', coat: true },
      { id: 'festival', nameHi: 'उत्सव कुर्ता-साफ़ा', nameEn: 'Festive Kurta & Turban', price: 900, shirt: 0x9e3b2e, pants: 0xefe3c8, accent: 0xf4c756, hat: 'turban', coat: true }
    ],
    stories: [
      { titleHi: 'पहाड़ी पगडंडियाँ', titleEn: 'Highland Trails', textHi: 'नितीश बचपन से नदी पार और पहाड़ी जंगल के हर गुप्त रास्ते को जानता है।', textEn: 'Since childhood, Nitesh has mapped every shortcut across the riverbanks and eastern hills.' },
      { titleHi: 'कोहरे की रात', titleEn: 'Night in the Fog', textHi: 'घने कोहरे में पुलिस की नाकाबंदी से बचकर उसने दोस्तों को सुरक्षित निकाला।', textEn: 'During a thick monsoon fog, Nitesh guided his friends cleanly past roadblocks.' },
      { titleHi: 'ढाबे का सुराग', titleEn: 'Dhaba Secrets', textHi: 'राजमार्ग ढाबे पर बैठकर नितीश ने तस्करों के पूरे नेटवर्क का नक्शा बना लिया।', textEn: 'From a quiet table at Highway Dhaba, Nitesh pieced together the whole smuggling map.' },
      { titleHi: 'घाटी का नायक', titleEn: 'Hero of the Valley', textHi: 'अंतिम अभियान के बाद नितीश को पूरे क्षेत्र में सम्मान और शांति मिली।', textEn: 'After the final showdown, peace returned to Rampur thanks to Nitesh’s sharp instincts.' }
    ]
  }
];

function solidPart(geo, color, parent, x = 0, y = 0, z = 0, opts = {}) {
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.78, ...opts });
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildPersonMesh(scene, glowTexture, shirt, pants, skin) {
  const root = new T.Group();
  scene.add(root);

  const sh = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({ map: glowTexture, color: 0x171710, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(0.43, 0.32, 1);
  sh.position.y = 0.08;
  root.add(sh);

  const body = new T.Group();
  root.add(body);

  const torso = solidPart(new T.CylinderGeometry(0.29, 0.23, 0.62, 10), shirt, body, 0, 1.14, 0);
  torso.scale.z = 0.63;
  const collar = solidPart(new T.BoxGeometry(0.29, 0.1, 0.22), shirt, body, 0, 1.42, -0.01);
  const vest = solidPart(new T.CylinderGeometry(0.31, 0.25, 0.52, 10), 0xd9b26a, body, 0, 1.13, 0);
  vest.scale.z = 0.68;
  vest.visible = false;

  solidPart(new T.SphereGeometry(0.2, 12, 10), skin, body, 0, 1.67, -0.015);
  solidPart(new T.SphereGeometry(0.204, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.53), 0x28251e, body, 0, 1.73, -0.005);
  for (const s of [-1, 1]) solidPart(new T.SphereGeometry(0.061, 8, 6), skin, body, s * 0.194, 1.66, 0);
  solidPart(new T.SphereGeometry(0.063, 8, 6), skin, body, 0, 1.65, -0.19);
  solidPart(new T.BoxGeometry(0.19, 0.18, 0.18), skin, body, 0, 1.44, 0);

  // Accessories: cap & turban
  const cap = new T.Group();
  solidPart(new T.SphereGeometry(0.215, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 0x2b4e68, cap, 0, 1.75, 0);
  solidPart(new T.BoxGeometry(0.28, 0.035, 0.18), 0x2b4e68, cap, 0, 1.76, -0.2);
  cap.visible = false;
  body.add(cap);

  const turban = solidPart(new T.TorusGeometry(0.2, 0.075, 8, 16), 0xe6a73d, body, 0, 1.8, 0);
  turban.rotation.x = Math.PI / 2;
  turban.visible = false;

  const arms = [], legs = [], sleeves = [], trousers = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group();
    body.add(arm);
    arm.position.set(s * 0.33, 1.4, 0);
    const sleeve = solidPart(new T.CylinderGeometry(0.102, 0.086, 0.36, 8), shirt, arm, 0, -0.17, 0);
    solidPart(new T.CylinderGeometry(0.072, 0.059, 0.26, 8), skin, arm, 0, -0.43, 0);
    arms.push(arm);
    sleeves.push(sleeve);

    const leg = new T.Group();
    body.add(leg);
    leg.position.set(s * 0.14, 0.85, 0);
    const legMesh = solidPart(new T.CylinderGeometry(0.12, 0.094, 0.72, 8), pants, leg, 0, -0.36, 0);
    const shoe = solidPart(new RoundedBoxGeometry(1, 1, 1, 2, 0.14), 0x332c22, leg, 0, -0.78, -0.07);
    shoe.scale.set(0.23, 0.15, 0.41);
    legs.push(leg);
    trousers.push(legMesh);
  }

  return { root, body, arms, legs, torso, collar, vest, cap, turban, sleeves, trousers };
}

export function applyCharacterOutfit(player, outfitId) {
  const def = CHARACTER_DEFS[player.id];
  const outfit = def.outfits.find(o => o.id === outfitId) || def.outfits[0];
  player.outfit = outfit.id;
  player.torso.material.color.setHex(outfit.shirt);
  player.collar.material.color.setHex(outfit.shirt);
  player.sleeves.forEach(m => m.material.color.setHex(outfit.shirt));
  player.trousers.forEach(m => m.material.color.setHex(outfit.pants));
  player.vest.material.color.setHex(outfit.accent);
  player.vest.visible = !!outfit.coat;
  player.cap.visible = outfit.hat === 'cap';
  player.turban.visible = outfit.hat === 'turban';
  if (player.turban.visible) player.turban.material.color.setHex(outfit.accent);
}
