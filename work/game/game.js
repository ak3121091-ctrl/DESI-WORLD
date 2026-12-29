import * as T from 'three';
import { RecordingMixer } from './audio.js';
import { Daylight, MotionBlur, PerformanceController } from './visual.js';
import { createTextureSet } from './textures.js';
import { WeatherSystem } from './weather.js';
import { buildWorld, terrainY, bridgeZ, ROAD_COORDS, WORLD_LIMIT, riverZ, streamX } from './world.js';
import { buildInteriors } from './interiors.js';
import { CHARACTER_DEFS, buildPersonMesh, applyCharacterOutfit } from './characters.js';
import { createCarModel, DriftFX, stepCarPhysics, syncCarVisuals } from './vehicles.js';
import { createNpcSystem } from './npcs.js';
import { STORY_MISSIONS, DELIVERY_MISSIONS, RACE_MISSIONS, EVENT_MISSIONS, MissionManager } from './missions.js';
import { hasAnySave, getSlotMeta, captureGameState, writeSaveSlot, readSaveSlot, deleteSaveSlot } from './save.js';
import { getLang, setLang, toggleLang, onLangChange, t, tr, applyStaticTranslations } from './i18n.js';

const $ = id => document.getElementById(id);
const canvas = $('world');
const mixer = new RecordingMixer(window.MAATI_AUDIO);

let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('start').innerHTML = '<div class="intro"><h2>3D ग्राफिक्स उपलब्ध नहीं हैं</h2><p>किसी आधुनिक ब्राउज़र में WebGL और हार्डवेयर एक्सेलेरेशन चालू करके खोलें।</p></div>';
  throw e;
}

renderer.setPixelRatio(Math.min(devicePixelRatio, 1.55));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(63, 1, 0.12, 980);
scene.fog = new T.FogExp2(0xe2c9a1, 0.002);

const sky = new T.Mesh(
  new T.SphereGeometry(840, 32, 18),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new T.Color(0x689ab5) },
      horizon: { value: new T.Color(0xf0d3a1) },
      night: { value: 0 },
      overcast: { value: 0 },
      sunDir: { value: new T.Vector3(0, 1, 0) }
    },
    vertexShader: 'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform float night; uniform float overcast; varying vec3 p;
    float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
    void main(){vec3 d=normalize(p);float h=d.y;
    vec3 c=mix(horizon,top,smoothstep(-0.08,0.38,h));
    vec2 uv=vec2(atan(d.z,d.x)/6.283185+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5)*vec2(1400.,700.);
    vec2 cell=floor(uv);float r=hash(cell);vec2 off=fract(uv)-.5;
    float star=(1.-smoothstep(.04,.21,length(off)))*step(.992,r)*smoothstep(.08,.35,h)*night*(1.-overcast);
    c+=star*vec3(.82,.87,1.);
    c+=pow(max(0.,dot(d,sunDir)),32.)*vec3(1.,.51,.18)*(1.-night)*(1.-overcast*.85)*.7;
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
  })
);
scene.add(sky);

const hemi = new T.HemisphereLight(0xffe8c5, 0xc2a88a, 1.95);
scene.add(hemi);
const sun = new T.DirectionalLight(0xffdf9f, 3.1);
sun.position.set(-65, 105, -48);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -145, right: 145, top: 145, bottom: -145, near: 1, far: 360 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.06;
scene.add(sun);
scene.add(sun.target);
sun.shadow.camera.updateProjectionMatrix();

const sunDisk = new T.Mesh(new T.SphereGeometry(13, 20, 12), new T.MeshBasicMaterial({ color: 0xffe7ac, fog: false }));
sunDisk.position.set(-180, 120, -480);
scene.add(sunDisk);

const textures = createTextureSet();
const weather = new WeatherSystem(scene, mixer, textures);
const world = buildWorld(scene, textures, weather);
const interiors = buildInteriors(scene, textures);
const daylight = new Daylight(renderer, scene, sky, sun, hemi, sunDisk);
daylight.cameraPosition = camera.position;
const blur = new MotionBlur(renderer);
const perf = new PerformanceController(renderer, camera, daylight, sun);
let blurEnabled = true;

// Characters & Outfits
const unlockedOutfits = CHARACTER_DEFS.map(d => new Set([d.outfits[0].id]));
const players = CHARACTER_DEFS.map((c, idx) => ({
  id: idx,
  ...buildPersonMesh(scene, textures.glowTexture, c.shirt, c.pants, c.skin),
  x: c.spawn[0],
  z: c.spawn[1],
  yaw: 0,
  vy: 0,
  jump: 0,
  car: null,
  energy: 100,
  outfit: c.outfits[0].id,
  cooldownUntil: 0,
  sprintUntil: 0
}));

// Vehicles across Rampur, Nadipar, Pahadi Gaon, and Highway Mandi
const cars = [];
const spawnFleet = [
  ['sedan', 2, 28, 0, 0xc4b395],
  ['jeep', -4, -24, Math.PI, 0x4c6e58],
  ['tempo', -20, 22, Math.PI / 2, 0xd4a442],
  ['coupe', 22, 56, 0, 0xb84634],
  ['sedan', 76, 15, 0, 0x668488],
  ['jeep', -76, 40, Math.PI, 0x8c7d5b],
  ['tempo', 2, -70, 0, 0x8d9275],
  ['coupe', 32, 2, Math.PI / 2, 0xc48b3b],
  ['jeep', 234, 8, -Math.PI / 2, 0x5c7c8a],     // Pahadi Gaon
  ['tempo', -234, -8, Math.PI / 2, 0xb8763e],   // Highway Mandi
  ['sedan', 6, -226, 0, 0x708b82]               // Nadipar
];
for (const [type, x, z, yaw, color] of spawnFleet) {
  const c = createCarModel(scene, textures.glowTexture, type, color);
  Object.assign(c, { x, z, yaw });
  cars.push(c);
}
// Ambient traffic vehicles
for (const [type, x, z, yaw, color, axis, lane] of [
  ['sedan', -2, 85, Math.PI, 0x9b5c40, 0, -2],
  ['tempo', 2, -120, 0, 0x687e79, 0, 2],
  ['jeep', 100, 76, Math.PI / 2, 0xaca17c, 1, 76],
  ['sedan', -140, -76, -Math.PI / 2, 0x7a8a78, 1, -76]
]) {
  const c = createCarModel(scene, textures.glowTexture, type, color);
  Object.assign(c, { x, z, yaw, traffic: { axis, lane } });
  cars.push(c);
}

// Rival racers (for Race Missions)
const rivalDrivers = [0x9e3a2e, 0x2f6a96, 0xc49c36].map((color, idx) => {
  const car = createCarModel(scene, textures.glowTexture, idx === 2 ? 'jeep' : 'coupe', color);
  car.root.visible = false;
  return { car, cpIndex: 1, pace: idx * 0.25 + 0.65, finished: false };
});

// Police interceptors
const police = [];
for (let i = 0; i < 3; i++) {
  const c = createCarModel(scene, textures.glowTexture, 'police', 0xddd9c8);
  const stripe = new T.Mesh(new T.BoxGeometry(1.83, 0.17, 3.45), new T.MeshStandardMaterial({ color: 0x333b4a }));
  stripe.position.set(0, 0.78, 0);
  c.body.add(stripe);
  const red = new T.Mesh(new T.BoxGeometry(0.39, 0.17, 0.25), new T.MeshStandardMaterial({ color: 0xc44d35, emissive: 0xa62913 }));
  red.position.set(-0.29, 1.38, 0.1);
  const blue = new T.Mesh(new T.BoxGeometry(0.39, 0.17, 0.25), new T.MeshStandardMaterial({ color: 0x2f7cb6, emissive: 0x185ea3 }));
  blue.position.set(0.29, 1.38, 0.1);
  c.body.add(red, blue);
  c.root.visible = false;
  police.push({ ...c, red, blue });
}

const driftFx = new DriftFX(scene);
const npcSystem = createNpcSystem(scene, textures.glowTexture, world);
const missionMgr = new MissionManager(scene);
missionMgr.bindRivals(rivalDrivers);

// Waypoint beacon
const waypointMark = new T.Group();
scene.add(waypointMark);
waypointMark.visible = false;
const wpRing = new T.Mesh(new T.RingGeometry(1, 1.3, 40), new T.MeshBasicMaterial({ color: 0x83d9e6, side: T.DoubleSide, transparent: true, opacity: 0.9 }));
wpRing.rotation.x = -Math.PI / 2;
wpRing.position.y = 0.16;
waypointMark.add(wpRing);
const wpBeam = new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 5, 20, 1, true), new T.MeshBasicMaterial({ color: 0x83d9e6, transparent: true, opacity: 0.17, side: T.DoubleSide, depthWrite: false }));
wpBeam.position.y = 2.5;
waypointMark.add(wpBeam);

// State
let active = 0, money = 250, heat = 0, quiet = 0, started = false, paused = false, toastUntil = 0;
let discovered = new Set();
let activeInterior = null;
let interiorExit = { x: 0, z: 0, yaw: 0 };
let activeSaveSlot = 0;
let lastAutoSave = 0;

const keys = new Set();
let camYaw = 0, camPitch = 0.14, drag = false, dragX = 0, dragY = 0;
let cameraMode = 'rear', modal = '', waypoint = null, alertUntil = 0, warningClock = 0, arrestTime = 0, driftBannerUntil = 0;
const modes = ['rear', 'first', 'hood', 'front'];
const camKeyMap = { rear: 'camRear', first: 'camFirst', hood: 'camHood', front: 'camFront' };

function toast(hiText, enText) {
  $('toast').textContent = tr(hiText, enText);
  $('toast').classList.remove('hidden');
  toastUntil = performance.now() + 3400;
}

function setCamera(mode) {
  cameraMode = modes.includes(mode) ? mode : 'rear';
  if (cameraMode !== 'first') camPitch = Math.max(0.04, camPitch);
  $('modeTag').textContent = t(camKeyMap[cameraMode]);
  document.querySelectorAll('[data-camera]').forEach(b => b.classList.toggle('selected', b.dataset.camera === cameraMode));
}
setCamera('rear');

function updateMissionHud() {
  const m = missionMgr.getActiveTarget();
  if (!m) {
    $('missionTitle').textContent = t('allMissionsDone');
    $('missionText').textContent = t('allMissionsDesc');
  } else {
    $('missionTitle').textContent = tr(m.titleHi, m.titleEn);
    $('missionText').textContent = tr(m.textHi, m.textEn);
  }
}

function updateTopUi() {
  const def = CHARACTER_DEFS[active];
  $('charName').textContent = tr(def.nameHi, def.nameEn);
  $('cash').textContent = '₹ ' + money.toLocaleString('en-IN');
  $('stars').textContent = '★'.repeat(heat) + '☆'.repeat(5 - heat);
  $('interiorTag').classList.toggle('hidden', !activeInterior);
  if (activeInterior) $('interiorTag').textContent = tr(activeInterior.titleHi, activeInterior.titleEn);
}

onLangChange(() => {
  setCamera(cameraMode);
  updateMissionHud();
  updateTopUi();
  drawMap();
  if (modal === 'missionsMenu') renderMissionsMenu();
  if (modal === 'charMenu') renderCharMenu();
  if (modal === 'saveMenu') renderSaveMenu();
  if (modal === 'bigMap') drawLargeMap();
});

applyStaticTranslations();
updateMissionHud();
updateTopUi();
if (hasAnySave()) $('continueBtn').classList.remove('hidden');

// Language toggles
$('hudLangBtn').onclick = () => { toggleLang(); };
$('startLangBtn').onclick = () => { toggleLang(); };
document.querySelectorAll('[data-lang]').forEach(b => {
  b.onclick = () => {
    setLang(b.dataset.lang);
    document.querySelectorAll('[data-lang]').forEach(v => v.classList.toggle('selected', v.dataset.lang === getLang()));
  };
});

// Audio & Settings UI
let muted = false;
$('volume').oninput = e => mixer.setVolume(Number(e.target.value) / 100, muted);
$('muteBtn').onclick = () => {
  muted = !muted;
  mixer.setVolume(Number($('volume').value) / 100, muted);
  $('muteBtn').textContent = muted ? tr('आवाज़ चालू करें', 'Unmute Audio') : tr('म्यूट करें', 'Mute Audio');
};
document.querySelectorAll('[data-camera]').forEach(b => (b.onclick = () => setCamera(b.dataset.camera)));
document.querySelectorAll('[data-sound]').forEach(input => {
  input.onchange = async () => {
    const file = input.files[0], kind = input.dataset.sound;
    if (!file) return;
    const ok = await mixer.importFile(kind, file);
    $('soundStatus').textContent = ok ? tr('फ़ाइल जोड़ी गई · ', 'Loaded · ') + file.name : tr('यह ऑडियो फ़ाइल नहीं खुल सकी।', 'Could not decode audio file.');
  };
});

// Graphics Presets & Adaptive Resolution
function applyPresetUI(name) {
  const cfg = perf.applyPreset(name);
  weather.setRainCount(cfg.rainCount);
  blurEnabled = cfg.blur;
  $('blurToggle').checked = cfg.blur;
  cars.forEach(c => {
    c.paint.forEach(m => {
      if ('clearcoat' in m) m.clearcoat = cfg.clearcoat ? 0.85 : 0;
    });
  });
  document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('selected', b.dataset.preset === name));
}
document.querySelectorAll('[data-preset]').forEach(b => (b.onclick = () => applyPresetUI(b.dataset.preset)));
$('adaptiveToggle').onchange = e => (perf.adaptive = e.target.checked);
$('blurToggle').onchange = e => { blurEnabled = e.target.checked; blur.reset(); };
$('envToggle').onchange = e => { daylight.envEnabled = e.target.checked; };
applyPresetUI('high');

// World Time & Weather Controls
document.querySelectorAll('[data-hour]').forEach(b => {
  b.onclick = () => {
    daylight.hour = Number(b.dataset.hour);
    daylight.lastShadow = -100;
    daylight.update(0, performance.now() / 1000, true, { overcast: weather.overcast, fogDensity: weather.fogIntensity, wetness: weather.wetness, lightningFlash: 0 });
    blur.reset();
    document.querySelectorAll('[data-hour]').forEach(v => v.classList.toggle('selected', v === b));
  };
});
document.querySelectorAll('[data-weather]').forEach(b => {
  b.onclick = () => {
    const w = b.dataset.weather;
    if (w === 'auto') weather.autoWeather = true;
    else weather.setMode(w, true);
    document.querySelectorAll('[data-weather]').forEach(v => v.classList.toggle('selected', v === b));
    toast(t('weather', weather.mode));
  };
});

// Police alerts & wanted
function policeWarning() {
  $('policeAlert').textContent = t('policeWarn');
  $('policeAlert').classList.remove('hidden');
  alertUntil = performance.now() + 6500;
  warningClock = 0;
  mixer.once('voice', null, 0.85);
}

// Collision check (world or interior!)
function collide(x, z, r) {
  if (activeInterior) return interiors.collideInterior(x, z, r);
  if (Math.abs(x) > WORLD_LIMIT || Math.abs(z) > WORLD_LIMIT) return true;
  if (Math.abs(z - riverZ(x)) < 8.5 + r && !ROAD_COORDS.some(v => Math.abs(x - v) < 4.1 - r)) return true;
  if (z > -155 && Math.abs(x - streamX(z)) < 5.2 + r && ![-78, 0, 78, 240].some(v => Math.abs(z - v) < 4.0 - r)) return true;
  return world.colliders.some(c => Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r);
}

function isNight() {
  return daylight.hour >= 19.2 || daylight.hour < 6;
}

function fadeTransition(fn) {
  const f = $('fadeScreen');
  f.style.opacity = '1';
  setTimeout(() => {
    fn();
    blur.reset();
    f.style.opacity = '0';
  }, 200);
}

function enterBuilding(door) {
  const p = players[active];
  if (p.car) {
    toast('अंदर जाने के लिए पहले गाड़ी से उतरें', 'Exit your vehicle before entering');
    return;
  }
  mixer.playCue('door');
  fadeTransition(() => {
    interiorExit = { x: door.exitX, z: door.exitZ + 1.4, yaw: door.exitYaw };
    activeInterior = interiors.enter(door.id);
    p.x = activeInterior.spawnX;
    p.z = activeInterior.spawnZ;
    p.yaw = 0;
    camYaw = 0;
    daylight.interiorMode = true;
    updateTopUi();
    toast(door.titleHi, door.titleEn);
  });
}

function exitBuilding() {
  const p = players[active];
  mixer.playCue('door');
  fadeTransition(() => {
    interiors.exit();
    activeInterior = null;
    p.x = interiorExit.x;
    p.z = interiorExit.z;
    p.yaw = interiorExit.yaw;
    camYaw = interiorExit.yaw;
    daylight.interiorMode = false;
    updateTopUi();
    autoSaveNow();
  });
}

function sleepAndSave(anytime = false) {
  if (!anytime && !isNight()) {
    toast('घर में रात को सो सकते हैं (या होटल में कमरा लें)', 'Sleep at home at night (or rent a Hotel room anytime)');
    return;
  }
  const p = players[active];
  openModal('sleepScreen');
  setTimeout(() => {
    daylight.hour = 6.5;
    daylight.day++;
    daylight.lastShadow = -100;
    p.energy = 100;
    openModal('');
    blur.reset();
    autoSaveNow();
    toast('सुबह हो गई · ऊर्जा 100% व खेल सेव हुआ', 'Good Morning · Energy 100% & Saved');
  }, 1600);
}

function openInteriorService(actionId) {
  if (actionId === 'exit') return exitBuilding();
  if (actionId === 'sleep') return sleepAndSave(false);
  if (actionId === 'wardrobe') { openModal('charMenu'); renderCharMenu('outfits'); return; }
  if (actionId === 'diary') { openModal('charMenu'); renderCharMenu('stories'); return; }
  if (actionId === 'garage') { openGarage(true); return; }

  const p = players[active];
  const discount = active === 1 ? 0.85 : 1.0; // Ankit passive discount!

  if (actionId === 'shop') {
    $('interiorMenuTitle').textContent = tr('किराना और सामान', 'General Store');
    const items = [
      { labelHi: 'चाय व समोसा (+50% ऊर्जा)', labelEn: 'Chai & Samosa (+50% Energy)', cost: Math.round(40 * discount), fn: () => { p.energy = Math.min(100, p.energy + 50); } },
      { labelHi: 'एनर्जी टॉनिक (100% ऊर्जा + तेज़ गति)', labelEn: 'Energy Tonic (100% Energy + Sprint)', cost: Math.round(110 * discount), fn: () => { p.energy = 100; p.sprintUntil = performance.now() / 1000 + 25; } }
    ];
    let html = '';
    items.forEach((it, idx) => {
      html += `<div class="card"><div class="cardHead"><span>${tr(it.labelHi, it.labelEn)}</span><button class="choice" data-shop-idx="${idx}">₹ ${it.cost}</button></div></div>`;
    });
    html += `<p class="switch">${tr('कपड़े खरीदने के लिए U (किरदार मेन्यू) खोलें।', 'Open U (Crew Menu) to browse and buy outfits!')}</p>`;
    $('interiorMenuBody').innerHTML = html;
    $('interiorMenuBody').querySelectorAll('[data-shop-idx]').forEach(btn => {
      btn.onclick = () => {
        const it = items[Number(btn.dataset.shopIdx)];
        if (money < it.cost) return toast('पर्याप्त पैसे नहीं हैं', 'Not enough ₹');
        money -= it.cost;
        it.fn();
        mixer.playCue('cash');
        updateTopUi();
        autoSaveNow();
        toast('खरीद पूरी हुई!', 'Purchased!');
      };
    });
    openModal('interiorMenu');
  } else if (actionId === 'hotel') {
    $('interiorMenuTitle').textContent = tr('माटी ढाबा व होटल', 'Maati Dhaba & Hotel');
    const thaliCost = Math.round(70 * discount);
    const roomCost = Math.round(120 * discount);
    $('interiorMenuBody').innerHTML = `
      <div class="card"><div class="cardHead"><span>${tr('गरमा-गरम थाली (+100% ऊर्जा)', 'Hot Village Thali (+100% Energy)')}</span><button class="choice" id="buyThali">₹ ${thaliCost}</button></div></div>
      <div class="card"><div class="cardHead"><span>${tr('कमरा लें व आराम करें (सुबह तक सोएँ)', 'Rent Room & Sleep till Morning')}</span><button class="choice" id="rentRoom">₹ ${roomCost}</button></div></div>
      <div class="card"><div class="cardHead"><span>${tr('ढाबे की गपशप (नया मिशन देखें)', 'Hear Village Rumors (Open Mission Board)')}</span><button class="choice" id="openRumor">${tr('सुनें', 'Listen')}</button></div></div>
    `;
    $('buyThali').onclick = () => {
      if (money < thaliCost) return toast('पर्याप्त पैसे नहीं हैं', 'Not enough ₹');
      money -= thaliCost;
      p.energy = 100;
      mixer.playCue('cash');
      updateTopUi();
      toast('स्वादिष्ट भोजन · ऊर्जा 100%', 'Delicious meal · Energy 100%');
    };
    $('rentRoom').onclick = () => {
      if (money < roomCost) return toast('पर्याप्त पैसे नहीं हैं', 'Not enough ₹');
      money -= roomCost;
      updateTopUi();
      sleepAndSave(true);
    };
    $('openRumor').onclick = () => { openModal('missionsMenu'); renderMissionsMenu(); };
    openModal('interiorMenu');
  }
}

function goHome() {
  const h = world.homes.find(v => v.owner === active);
  if (!h) return;
  waypoint = { x: h.x, z: h.z + 5 };
  openModal('');
  toast('घर का रास्ता नक्शे पर दिखाया गया', 'Route to home marked on map');
}

function switchPlayer(i) {
  if (i === active) return;
  if (activeInterior) {
    toast('पहले इमारत से बाहर निकलें', 'Exit building before switching character');
    return;
  }
  active = i;
  camYaw = players[i].yaw;
  updateTopUi();
  toast(tr(CHARACTER_DEFS[i].nameHi, CHARACTER_DEFS[i].nameEn) + tr(' चुने गए', ' selected'));
}

function activateAbility() {
  const p = players[active];
  const def = CHARACTER_DEFS[active];
  const nowSec = performance.now() / 1000;
  if (nowSec < p.cooldownUntil) {
    const rem = Math.ceil(p.cooldownUntil - nowSec);
    toast(tr(`क्षमता ${rem}s में तैयार होगी`, `Ability ready in ${rem}s`));
    return;
  }
  p.cooldownUntil = nowSec + def.cooldown;
  mixer.playCue('skill');

  if (active === 0) {
    // Ashutosh: Turbo + Car Repair
    const targetCar = p.car || cars.filter(c => !c.traffic).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (targetCar && Math.hypot(targetCar.x - p.x, targetCar.z - p.z) < 10) {
      targetCar.health = 100;
      targetCar.turboUntil = nowSec + 6.5;
      toast('आशुतोष टर्बो बूस्ट + गाड़ी मरम्मत!', 'Ashutosh Turbo Boost + Car Repaired!');
    } else {
      toast('गाड़ी के पास या अंदर प्रयोग करें!', 'Use near or inside a car for Turbo!');
    }
  } else if (active === 1) {
    // Ankit: Adrenaline Sprint + Energy
    p.energy = Math.min(100, p.energy + 25);
    p.sprintUntil = nowSec + 10;
    toast('अंकित चीता दौड़ सक्रिय (+25 ऊर्जा)!', 'Ankit Adrenaline Sprint active (+25 Energy)!');
  } else {
    // Nitesh: Scout Radar + Drop Heat
    if (heat > 0) {
      heat = Math.max(0, heat - 1);
      quiet = 0;
      updateTopUi();
    }
    const tgt = missionMgr.getActiveTarget();
    if (tgt) waypoint = { x: tgt.x, z: tgt.z };
    toast('नितीश रडार स्कैन · हीट कम हुई और मार्ग चिन्हित!', 'Nitesh Radar Scan · Heat lowered & route marked!');
  }
}

function awardCash(baseAmount) {
  const mult = active === 1 ? 1.2 : 1.0; // Ankit +20% cash passive
  const amt = Math.round(baseAmount * mult);
  money += amt;
  mixer.playCue('cash');
  updateTopUi();
  return amt;
}

function interact() {
  const p = players[active];

  // Inside building interaction
  if (activeInterior) {
    const spot = interiors.nearestPrompt(p.x, p.z);
    if (spot) openInteriorService(spot.actionId);
    return;
  }

  // Enterable door check
  if (!p.car) {
    const door = world.doors.find(d => Math.hypot(p.x - d.x, p.z - d.z) < 2.2);
    if (door) { enterBuilding(door); return; }
  }

  // Side mission pickup / dropoff
  if (missionMgr.activeSide && missionMgr.activeSide.kind !== 'race') {
    const tgt = missionMgr.getActiveTarget();
    if (tgt && Math.hypot(p.x - tgt.x, p.z - tgt.z) < 4.2) {
      const s = missionMgr.activeSide;
      if (s.stage === 0) {
        s.stage = 1;
        mixer.playCue('chime');
        updateMissionHud();
        toast('सामान उठाया · अब गंतव्य पर पहुँचाएँ!', 'Picked up! Deliver to destination!');
      } else {
        if (s.kind === 'delivery') missionMgr.stats.deliveries++;
        else missionMgr.stats.eventsDone++;
        missionMgr.completedIds.add(s.def.id);
        if (s.def.restoreEnergy) p.energy = 100;
        const paid = awardCash(s.def.reward);
        missionMgr.cancelSideMission();
        updateMissionHud();
        autoSaveNow();
        toast(`मिशन पूरा! +₹ ${paid}`, `Completed! +₹ ${paid}`);
      }
      return;
    }
  }

  // Story mission marker
  const st = !missionMgr.activeSide && STORY_MISSIONS[missionMgr.storyIdx];
  if (st && Math.hypot(p.x - st.x, p.z - st.z) < 4.2) {
    if (active !== st.who) {
      const whoDef = CHARACTER_DEFS[st.who];
      toast(tr(`इस मिशन के लिए ${whoDef.nameHi} (${st.who + 1}) चुनें`, `Switch to ${whoDef.nameEn} (Key ${st.who + 1})`));
      return;
    }
    const paid = awardCash(st.reward);
    if (st.heatAdd) {
      heat = Math.min(5, heat + st.heatAdd);
      quiet = 0;
      policeWarning();
    }
    missionMgr.storyIdx++;
    updateMissionHud();
    updateTopUi();
    autoSaveNow();
    toast(`कहानी अध्याय पूरा · +₹ ${paid}`, `Story Chapter Complete · +₹ ${paid}`);
    return;
  }

  // Exit or Enter Vehicle
  if (p.car) {
    const c = p.car;
    let x = c.x + Math.cos(c.yaw) * 2.1, z = c.z + Math.sin(c.yaw) * 2.1;
    if (collide(x, z, 0.45)) { x = c.x - Math.cos(c.yaw) * 2.1; z = c.z - Math.sin(c.yaw) * 2.1; }
    if (collide(x, z, 0.45)) { toast('यहाँ उतरने की जगह नहीं है', 'No room to exit here'); return; }
    p.x = x; p.z = z;
    p.car = null;
    c.driver = null;
    c.vx = c.vz = c.speed = 0;
    p.root.visible = true;
    mixer.setTireScreech(0);
    toast('गाड़ी से उतरे', 'Exited vehicle');
    return;
  }

  const nearCar = cars.filter(c => !c.driver).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (nearCar && Math.hypot(nearCar.x - p.x, nearCar.z - p.z) < 3.4) {
    p.car = nearCar;
    nearCar.driver = p;
    p.root.visible = false;
    p.x = nearCar.x;
    p.z = nearCar.z;
    p.yaw = nearCar.yaw;
    camYaw = nearCar.yaw;
    toast(tr(nearCar.spec.nameHi, nearCar.spec.nameEn) + tr(' में बैठे', ' entered'));
  } else {
    toast('पास में कोई गाड़ी, द्वार या मिशन नहीं है', 'Nothing nearby to interact');
  }
}

// Modal handling
function openModal(id) {
  if (modal) $(modal).classList.add('hidden');
  modal = id;
  paused = !!id;
  keys.clear();
  drag = false;
  if (id) {
    $(id).classList.remove('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }
}

function cycleCamera() {
  setCamera(modes[(modes.indexOf(cameraMode) + 1) % modes.length]);
  toast(t(camKeyMap[cameraMode]));
}

function showMap() { openModal('bigMap'); drawLargeMap(); }
$('mapBtn').onclick = showMap;
$('closeMap').onclick = () => openModal('');
$('settingsBtn').onclick = () => { openModal('settings'); };
$('closeSettings').onclick = () => openModal('');
$('worldBtn').onclick = () => openModal('worldMenu');
$('closeWorld').onclick = () => openModal('');
$('homeRoute').onclick = goHome;
$('helpBtn').onclick = () => openModal('help');
$('closeHelp').onclick = () => openModal('');
$('missionsBtn').onclick = () => { openModal('missionsMenu'); renderMissionsMenu(); };
$('closeMissions').onclick = () => openModal('');
$('charsBtn').onclick = () => { openModal('charMenu'); renderCharMenu(); };
$('closeChars').onclick = () => openModal('');
$('saveBtn').onclick = () => { openModal('saveMenu'); renderSaveMenu(); };
$('closeSave').onclick = () => openModal('');
$('closeInteriorMenu').onclick = () => openModal('');
$('fullBtn').onclick = () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.();
};

// Garage & Tuning
let garageCar = null;
function openGarage(insideWorkshop = false) {
  const p = players[active];
  garageCar = p.car || cars.filter(c => !c.driver && !c.traffic).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (!garageCar || (!insideWorkshop && !p.car && Math.hypot(garageCar.x - p.x, garageCar.z - p.z) > 6)) {
    toast('गाड़ी के पास जाएँ या गैराज के अंदर आएँ', 'Move near a vehicle or visit a Garage');
    return;
  }
  openModal('garageMenu');
  $('garageStatus').textContent = `${tr(garageCar.spec.nameHi, garageCar.spec.nameEn)} · ${tr('स्वास्थ्य', 'Condition')}: ${garageCar.health}%`;
  refreshGarage();
}
function refreshGarage() {
  if (!garageCar) return;
  document.querySelectorAll('[data-kit]').forEach(b => b.classList.toggle('selected', b.dataset.kit === garageCar.kit));
  document.querySelectorAll('[data-tuning]').forEach(b => b.classList.toggle('selected', b.dataset.tuning === garageCar.tuning));
  $('neonToggle').checked = garageCar.neon;
  $('neonColor').value = '#' + garageCar.neonColor.toString(16).padStart(6, '0');
  $('paintColor').value = '#' + garageCar.color.toString(16).padStart(6, '0');
  $('rideHeight').value = Math.round(garageCar.rideHeight * 100);
}
function applyCarVisualMods(c) {
  for (const [k, v] of Object.entries(c.kits)) v.visible = c.kit === k;
  c.glow.visible = c.neon;
  c.glow.material.color.setHex(c.neonColor);
  c.paint.forEach(m => m.color.setHex(c.color));
}
$('garageBtn').onclick = () => openGarage(false);
$('closeGarage').onclick = () => openModal('');
document.querySelectorAll('[data-kit]').forEach(b => (b.onclick = () => { if (garageCar) { garageCar.kit = b.dataset.kit; applyCarVisualMods(garageCar); refreshGarage(); } }));
document.querySelectorAll('[data-tuning]').forEach(b => (b.onclick = () => { if (garageCar) { garageCar.tuning = b.dataset.tuning; refreshGarage(); toast(tr('ट्यूनिंग लागू हुई', 'Tuning updated')); } }));
$('neonToggle').onchange = e => { if (garageCar) { garageCar.neon = e.target.checked; applyCarVisualMods(garageCar); } };
$('neonColor').oninput = e => { if (garageCar) { garageCar.neonColor = parseInt(e.target.value.slice(1), 16); applyCarVisualMods(garageCar); } };
$('paintColor').oninput = e => { if (garageCar) { garageCar.color = parseInt(e.target.value.slice(1), 16); applyCarVisualMods(garageCar); } };
$('rideHeight').oninput = e => { if (garageCar) garageCar.rideHeight = Number(e.target.value) / 100; };
$('repairCarBtn').onclick = () => {
  if (!garageCar) return;
  const cost = active === 0 ? 0 : 60;
  if (money < cost) return toast('पर्याप्त पैसे नहीं हैं', 'Not enough ₹');
  money -= cost;
  garageCar.health = 100;
  updateTopUi();
  refreshGarage();
  $('garageStatus').textContent = `${tr(garageCar.spec.nameHi, garageCar.spec.nameEn)} · 100%`;
  toast(active === 0 ? 'आशुतोष द्वारा मुफ्त मरम्मत!' : 'गाड़ी 100% ठीक हो गई!', 'Vehicle repaired to 100%!');
};

// Render Mission Board Menu
function renderMissionsMenu() {
  let html = '';
  if (missionMgr.activeSide) {
    const cur = missionMgr.getActiveTarget();
    html += `<div class="card" style="border-color:#7be082"><div class="cardHead"><span>${tr('सक्रिय: ', 'Active: ')}${tr(cur.titleHi, cur.titleEn)}</span><button class="choice" id="cancelSideBtn">${tr('रद्द करें', 'Cancel')}</button></div></div>`;
  }

  html += `<h3>${tr('कहानी मिशन (Story)', 'Story Chapters')} (${missionMgr.storyIdx}/${STORY_MISSIONS.length})</h3>`;
  const st = STORY_MISSIONS[missionMgr.storyIdx];
  if (st) {
    html += `<div class="card"><div class="cardHead"><span>${tr(st.titleHi, st.titleEn)}</span><span>₹ ${st.reward}</span></div><p>${tr(st.textHi, st.textEn)}</p><button class="choice" id="trackStoryBtn">${tr('नक्शे पर दिखाएँ', 'Set Waypoint')}</button></div>`;
  } else {
    html += `<div class="card"><p>${tr('बधाई हो! सभी 8 कहानी मिशन पूरे हो चुके हैं!', 'Congratulations! All 8 Story Chapters completed!')}</p></div>`;
  }

  const sections = [
    ['delivery', tr('डिलीवरी मिशन (Deliveries)', 'Deliveries'), DELIVERY_MISSIONS],
    ['race', tr('रेस प्रतियोगिता (Races)', 'Street & Rally Races'), RACE_MISSIONS],
    ['event', tr('गाँव के इवेंट (Village Events)', 'Village Events'), EVENT_MISSIONS]
  ];
  for (const [kind, heading, list] of sections) {
    html += `<h3>${heading}</h3>`;
    for (const m of list) {
      const done = missionMgr.completedIds.has(m.id);
      html += `<div class="card"><div class="cardHead"><span>${tr(m.titleHi, m.titleEn)} ${done ? '✓' : ''}</span><span>₹ ${m.reward}</span></div><p>${tr(m.descHi, m.descEn)}</p><button class="choice" data-start-kind="${kind}" data-start-id="${m.id}">${tr('शुरू करें', 'Start')}</button></div>`;
    }
  }
  $('missionsList').innerHTML = html;
  if ($('cancelSideBtn')) $('cancelSideBtn').onclick = () => { missionMgr.cancelSideMission(); updateMissionHud(); renderMissionsMenu(); };
  if ($('trackStoryBtn')) $('trackStoryBtn').onclick = () => { missionMgr.cancelSideMission(); waypoint = { x: st.x, z: st.z }; openModal(''); updateMissionHud(); toast('कहानी स्थान चिन्हित', 'Story marker set'); };
  $('missionsList').querySelectorAll('[data-start-id]').forEach(b => {
    b.onclick = () => {
      const ok = missionMgr.startSideMission(b.dataset.startKind, b.dataset.startId, players[active], cars);
      if (ok) {
        const tgt = missionMgr.getActiveTarget();
        if (tgt) waypoint = { x: tgt.x, z: tgt.z };
        openModal('');
        updateMissionHud();
        toast(tr(tgt.titleHi, tgt.titleEn));
      }
    };
  });
}

// Render Character, Outfits & Personal Stories Menu
function renderCharMenu(focusTab = 'all') {
  const def = CHARACTER_DEFS[active];
  const p = players[active];
  const unlocked = unlockedOutfits[active];
  const unlockedChapters = Math.min(4, 1 + Math.floor(missionMgr.storyIdx / 2));

  let html = `<div class="row">`;
  CHARACTER_DEFS.forEach((c, idx) => {
    html += `<button class="choice ${idx === active ? 'selected' : ''}" data-pick-char="${idx}">${idx + 1}. ${tr(c.nameHi, c.nameEn)}</button>`;
  });
  html += `</div>`;

  html += `<div class="card">
    <div class="cardHead"><span>${tr(def.nameHi, def.nameEn)} — ${tr(def.roleHi, def.roleEn)}</span></div>
    <p><b>${tr('विशेष क्षमता (F)', 'Active Skill (F)')}:</b> ${tr(def.abilityHi, def.abilityEn)}</p>
    <p><b>${tr('निजी गुण', 'Passive Perk')}:</b> ${tr(def.passiveHi, def.passiveEn)}</p>
  </div>`;

  html += `<h3>${tr('कपड़े व वेशभूषा (Outfits)', 'Outfits & Wardrobe')}</h3>`;
  for (const o of def.outfits) {
    const owned = unlocked.has(o.id);
    const equipped = p.outfit === o.id;
    html += `<div class="card"><div class="cardHead"><span>${tr(o.nameHi, o.nameEn)}</span>
      <button class="choice ${equipped ? 'selected' : ''}" data-outfit="${o.id}">${equipped ? tr('पहना हुआ', 'Equipped') : owned ? tr('पहनें', 'Equip') : `₹ ${o.price}`}</button>
    </div></div>`;
  }

  html += `<h3>${tr('निजी कहानी (Personal Stories)', 'Personal Stories')} (${unlockedChapters}/4)</h3>`;
  def.stories.forEach((s, idx) => {
    const open = idx < unlockedChapters;
    html += `<div class="card" style="opacity:${open ? 1 : 0.5}">
      <div class="cardHead"><span>${open ? tr(s.titleHi, s.titleEn) : '🔒 ' + tr('कहानी अध्याय ', 'Locked Chapter ') + (idx + 1)}</span></div>
      <p>${open ? tr(s.textHi, s.textEn) : tr('आगे के कहानी मिशन पूरे करके अनलॉक करें।', 'Advance story missions to unlock this memory.')}</p>
    </div>`;
  });

  $('charPanelBody').innerHTML = html;
  $('charPanelBody').querySelectorAll('[data-pick-char]').forEach(b => {
    b.onclick = () => {
      switchPlayer(Number(b.dataset.pickChar));
      renderCharMenu(focusTab);
    };
  });
  $('charPanelBody').querySelectorAll('[data-outfit]').forEach(b => {
    b.onclick = () => {
      const oid = b.dataset.outfit;
      const o = def.outfits.find(v => v.id === oid);
      if (!unlocked.has(oid)) {
        if (money < o.price) return toast('पर्याप्त पैसे नहीं हैं', 'Not enough ₹');
        money -= o.price;
        unlocked.add(oid);
        mixer.playCue('cash');
      }
      applyCharacterOutfit(p, oid);
      updateTopUi();
      autoSaveNow();
      renderCharMenu(focusTab);
      toast(tr('कपड़े बदल गए!', 'Outfit equipped!'));
    };
  });
}

// Save & Load System
function applySaveState(data) {
  if (!data) return false;
  if (activeInterior) { interiors.exit(); activeInterior = null; daylight.interiorMode = false; }
  money = data.money ?? 250;
  heat = data.heat ?? 0;
  quiet = 0;
  active = data.activeChar ?? 0;
  missionMgr.cancelSideMission();
  missionMgr.storyIdx = data.storyIdx ?? 0;
  missionMgr.completedIds = new Set(data.completedIds || []);
  missionMgr.stats = data.stats || { deliveries: 0, racesWon: 0, eventsDone: 0 };
  daylight.hour = data.hour ?? 8;
  daylight.day = data.day ?? 1;
  daylight.lastShadow = -100;
  weather.mode = data.weatherMode || 'clear';
  weather.autoWeather = data.autoWeather ?? true;
  weather.wetness = data.wetness ?? 0;
  discovered = new Set(data.discovered || []);

  if (Array.isArray(data.cars)) {
    data.cars.forEach((sc, idx) => {
      const c = cars[idx];
      if (!c) return;
      c.x = sc.x; c.z = sc.z; c.yaw = sc.yaw;
      c.vx = c.vz = c.speed = 0;
      c.color = sc.color ?? c.color;
      c.kit = sc.kit || 'stock';
      c.rideHeight = sc.rideHeight ?? c.spec.rideBase;
      c.neon = !!sc.neon;
      c.neonColor = sc.neonColor ?? 0x20aaff;
      c.tuning = sc.tuning || 'standard';
      c.health = sc.health ?? 100;
      c.driver = null;
      applyCarVisualMods(c);
    });
  }
  if (Array.isArray(data.players)) {
    data.players.forEach((sp, idx) => {
      const p = players[idx];
      if (!p) return;
      p.x = sp.x; p.z = sp.z; p.yaw = sp.yaw;
      p.energy = sp.energy ?? 100;
      p.car = null;
      if (Array.isArray(sp.unlockedOutfits)) unlockedOutfits[idx] = new Set(sp.unlockedOutfits);
      applyCharacterOutfit(p, sp.outfit || CHARACTER_DEFS[idx].outfits[0].id);
      if (sp.carIdx >= 0 && cars[sp.carIdx]) {
        p.car = cars[sp.carIdx];
        cars[sp.carIdx].driver = p;
      }
    });
  }
  if (data.activeInterior) {
    const cell = interiors.enter(data.activeInterior.id);
    if (cell) {
      activeInterior = cell;
      interiorExit = { x: data.activeInterior.exitX, z: data.activeInterior.exitZ, yaw: data.activeInterior.exitYaw };
      daylight.interiorMode = true;
    }
  }
  if (data.settings) {
    setLang(data.settings.lang || 'hi');
    applyPresetUI(data.settings.preset || 'high');
    perf.adaptive = data.settings.adaptive ?? true;
    $('adaptiveToggle').checked = perf.adaptive;
    blurEnabled = data.settings.blur ?? true;
    $('blurToggle').checked = blurEnabled;
    daylight.envEnabled = data.settings.envEnabled ?? true;
    $('envToggle').checked = daylight.envEnabled;
    muted = !!data.settings.muted;
    mixer.setVolume(data.settings.volume ?? 0.65, muted);
    $('volume').value = Math.round((data.settings.volume ?? 0.65) * 100);
    setCamera(data.settings.cameraMode || 'rear');
  }

  camYaw = players[active].yaw;
  updateMissionHud();
  updateTopUi();
  return true;
}

function autoSaveNow() {
  if (!started) return;
  writeSaveSlot(activeSaveSlot, captureGameState({
    money, heat, active, missions: missionMgr, daylight, weather, discovered,
    activeInterior, interiorExit, players, unlockedOutfits, cars, getLang, perf, blurEnabled, mixer, cameraMode
  }));
}

function renderSaveMenu() {
  let html = '';
  for (let slot = 0; slot < 3; slot++) {
    const meta = getSlotMeta(slot);
    const label = slot === 0 ? tr('स्लॉट 1 (ऑटो-सेव)', 'Slot 1 (Auto-Save)') : tr(`स्लॉट ${slot + 1}`, `Slot ${slot + 1}`);
    const desc = meta
      ? `₹ ${meta.money.toLocaleString('en-IN')} · ${tr('कहानी', 'Story')} ${meta.storyIdx}/${STORY_MISSIONS.length} · Day ${meta.day} · ${new Date(meta.savedAt).toLocaleTimeString()}`
      : tr('खाली स्लॉट', 'Empty Slot');
    html += `<div class="card"><div class="cardHead"><span>${label}</span></div><p>${desc}</p>
      <div class="row">
        <button class="choice" data-save="${slot}">${tr('सेव करें', 'Save')}</button>
        ${meta ? `<button class="choice" data-load="${slot}">${tr('लोड करें', 'Load')}</button><button class="choice" data-del="${slot}">${tr('हटाएँ', 'Delete')}</button>` : ''}
      </div>
    </div>`;
  }
  $('saveSlotsBody').innerHTML = html;
  $('saveSlotsBody').querySelectorAll('[data-save]').forEach(b => {
    b.onclick = () => {
      activeSaveSlot = Number(b.dataset.save);
      autoSaveNow();
      renderSaveMenu();
      toast(t('savedOk'));
    };
  });
  $('saveSlotsBody').querySelectorAll('[data-load]').forEach(b => {
    b.onclick = () => {
      const data = readSaveSlot(Number(b.dataset.load));
      if (applySaveState(data)) { openModal(''); toast(t('loadedOk')); }
    };
  });
  $('saveSlotsBody').querySelectorAll('[data-del]').forEach(b => {
    b.onclick = () => { deleteSaveSlot(Number(b.dataset.del)); renderSaveMenu(); };
  });
}

// Start & Continue buttons
function beginSession() {
  started = true;
  mixer.unlock();
  $('start').classList.add('hidden');
  $('hud').classList.remove('hidden');
  canvas.focus();
  drawMap();
}
$('startBtn').onclick = () => {
  beginSession();
  toast('बाज़ार की ओर जाएँ · H से मदद देखें', 'Head to Village Bazaar · Press H for controls');
};
$('continueBtn').onclick = () => {
  const slot = [0, 1, 2].find(s => getSlotMeta(s) !== null) ?? 0;
  const data = readSaveSlot(slot);
  if (data) applySaveState(data);
  beginSession();
  toast(t('loadedOk'));
};

// Keyboard & Pointer controls
window.addEventListener('keydown', e => {
  const k = e.code;
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(k)) e.preventDefault();
  keys.add(k);
  if (e.repeat) return;
  if (paused) {
    if (modal === 'sleepScreen') return;
    if (k === 'Escape' || (k === 'KeyH' && modal === 'help') || (k === 'KeyM' && modal === 'bigMap') || (k === 'KeyC' && modal === 'settings') || (k === 'Tab' && modal === 'missionsMenu') || (k === 'KeyU' && modal === 'charMenu') || (k === 'KeyK' && modal === 'saveMenu') || (k === 'KeyV' && modal === 'garageMenu') || (k === 'KeyP' && modal === 'worldMenu')) {
      openModal('');
    }
    return;
  }
  if (k === 'KeyH' && started) { openModal('help'); return; }
  if (!started || paused) return;
  if (k === 'KeyC') cycleCamera();
  if (k === 'KeyM') showMap();
  if (k === 'KeyP') openModal('worldMenu');
  if (k === 'KeyV') openGarage(false);
  if (k === 'Tab') { openModal('missionsMenu'); renderMissionsMenu(); }
  if (k === 'KeyU') { openModal('charMenu'); renderCharMenu(); }
  if (k === 'KeyK') { openModal('saveMenu'); renderSaveMenu(); }
  if (k === 'KeyJ') goHome();
  if (k === 'KeyF') activateAbility();
  if (k === 'KeyB' && players[active].car) mixer.once('horn', null, 0.65);
  if (k === 'Space' && !players[active].car && !(players[active].vy || 0) && !(players[active].jump || 0)) {
    players[active].vy = active === 2 ? 6.0 : 5.2;
  }
  if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') switchPlayer(Number(k.slice(-1)) - 1);
  if (k === 'KeyE') interact();
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); drag = false; });

canvas.addEventListener('mousedown', e => { if (!started || paused) return; drag = true; dragX = e.clientX; dragY = e.clientY; });
window.addEventListener('mouseup', () => (drag = false));
window.addEventListener('mousemove', e => {
  if (!started || paused) return;
  const minPitch = cameraMode === 'first' ? -0.75 : 0.04;
  if (document.pointerLockElement === canvas) {
    camYaw += e.movementX * 0.003;
    camPitch = Math.max(minPitch, Math.min(0.85, camPitch + e.movementY * 0.002));
  } else if (drag) {
    camYaw += (e.clientX - dragX) * 0.005;
    camPitch = Math.max(minPitch, Math.min(0.85, camPitch + (e.clientY - dragY) * 0.004));
    dragX = e.clientX;
    dragY = e.clientY;
  }
});
canvas.addEventListener('dblclick', () => { if (started && !paused) canvas.requestPointerLock?.()?.catch?.(() => {}); });

function angleLerp(a, b, t) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t; }

function animatePerson(p, amount, t) {
  const wave = Math.sin(t * (amount > 1 ? 13 : 9)) * amount;
  p.legs[0].rotation.x = wave;
  p.legs[1].rotation.x = -wave;
  p.arms[0].rotation.x = -wave * 0.75;
  p.arms[1].rotation.x = wave * 0.75;
  p.body.position.y = amount ? Math.abs(wave) * 0.035 : Math.sin(t * 2) * 0.008;
}

function movePlayer(p, dt, time) {
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
  const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  if (keys.has('KeyQ')) camYaw -= dt * 1.7;
  if (keys.has('KeyR')) camYaw += dt * 1.7;

  if (p.car) {
    const c = p.car;
    const raceFreeze = missionMgr.activeSide?.kind === 'race' && missionMgr.activeSide.countdown > 0;
    stepCarPhysics(
      c,
      {
        forward: raceFreeze ? 0 : f,
        steer: raceFreeze ? 0 : s,
        brake: raceFreeze ? true : keys.has('Space'),
        boost: !raceFreeze && keys.has('ShiftLeft') && p.energy > 12,
        lowEnergy: p.energy < 15,
        driverId: active
      },
      dt,
      weather.wetness,
      collide,
      driftFx,
      mixer,
      (cash, score) => {
        const paid = awardCash(cash);
        $('driftBanner').textContent = `${tr('ड्रिफ़्ट बोनस!', 'DRIFT BONUS!')} +₹ ${paid} (${score} pts)`;
        $('driftBanner').classList.remove('hidden');
        driftBannerUntil = performance.now() + 2200;
      },
      spd => {
        if (spd > 12) mixer.playCue('crash');
      },
      time
    );
    p.x = c.x;
    p.z = c.z;
    p.yaw = c.yaw;
    camYaw = angleLerp(camYaw, c.yaw, Math.min(1, dt * 2.4));
  } else {
    if (p.vy || p.jump) {
      p.vy = (p.vy || 0) - 14 * dt;
      p.jump = Math.max(0, (p.jump || 0) + p.vy * dt);
      if (p.jump === 0) p.vy = 0;
    }
    let dx = Math.sin(camYaw) * f + Math.cos(camYaw) * s;
    let dz = -Math.cos(camYaw) * f + Math.sin(camYaw) * s;
    const mag = Math.hypot(dx, dz);
    if (mag) {
      dx /= mag;
      dz /= mag;
      const sprintBoost = time < p.sprintUntil ? 1.45 : 1.0;
      const speed = (p.energy < 10 ? 2.4 : keys.has('ShiftLeft') && p.energy > 16 ? 7.4 : 3.9) * sprintBoost;
      const nx = p.x + dx * speed * dt;
      const nz = p.z + dz * speed * dt;
      if (!collide(nx, p.z, 0.35)) p.x = nx;
      if (!collide(p.x, nz, 0.35)) p.z = nz;
      p.yaw = angleLerp(p.yaw, Math.atan2(dx, -dz), Math.min(1, dt * 12));
    }
    animatePerson(p, mag ? (keys.has('ShiftLeft') || time < p.sprintUntil ? 1.15 : 0.78) : 0, time);
  }
}

function updatePolice(dt, t) {
  const p = players[active];
  if (heat && !activeInterior) {
    quiet += dt * (active === 2 ? 2.0 : 1.0); // Nitesh cools heat 2x faster
    warningClock += dt;
    let nearest = Infinity;
    police.forEach((c, i) => {
      if (!c.root.visible) {
        const a = i * 2.1 + 1.1;
        c.x = p.x + Math.sin(a) * 35;
        c.z = p.z + Math.cos(a) * 35;
        c.yaw = 0;
        c.root.visible = true;
      }
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      nearest = Math.min(nearest, d);
      if (d > 5) {
        const target = Math.atan2(dx, -dz);
        c.yaw = angleLerp(c.yaw, target, Math.min(1, dt * 1.9));
        const speed = Math.min(d - 4, 6 + heat * 2.2) * dt;
        const nx = c.x + Math.sin(c.yaw) * speed, nz = c.z - Math.cos(c.yaw) * speed;
        if (!collide(nx, nz, 0.9)) { c.x = nx; c.z = nz; }
        else c.yaw += dt * 2.5;
      }
      c.red.material.emissiveIntensity = Math.sin(t * 12 + i) > 0 ? 2 : 0.15;
      c.blue.material.emissiveIntensity = Math.sin(t * 12 + i) > 0 ? 0.15 : 2;
      syncCarVisuals(c, dt, daylight.sky.material.uniforms.night.value);
    });
    if (nearest < 28 && warningClock > 18) policeWarning();
    if (!p.car && nearest < 6.5) {
      arrestTime += dt;
      if (arrestTime > 4) {
        const fine = Math.min(money, 150);
        money -= fine;
        heat = 0;
        quiet = 0;
        arrestTime = 0;
        p.x = 8;
        p.z = -5;
        p.jump = 0;
        p.vy = 0;
        updateTopUi();
        toast(t('arrested') + fine);
      }
    } else arrestTime = 0;
    if (nearest < 24) quiet = 0;
    if (quiet > 12) {
      heat--;
      quiet = 0;
      updateTopUi();
      toast(heat ? tr('पुलिस पीछे छूटी', 'Lost a police tail') : t('escaped'));
    }
  } else {
    arrestTime = 0;
    for (const c of police) c.root.visible = false;
  }
}

// 5x5 Road grid pathfinding
function routeTo(start, end) {
  const pts = [start, end], projections = [];
  for (const v of ROAD_COORDS) for (const w of ROAD_COORDS) pts.push({ x: v, z: w });
  for (const p of [start, end]) {
    const ids = [];
    for (const v of ROAD_COORDS) {
      ids.push(pts.length);
      pts.push({ x: v, z: p.z });
      ids.push(pts.length);
      pts.push({ x: p.x, z: v });
    }
    projections.push(ids);
  }
  const n = pts.length, dist = Array(n).fill(Infinity), prev = Array(n).fill(-1), used = Array(n).fill(false);
  dist[0] = 0;
  function linked(i, j) {
    if (i === 0 || j === 0) return projections[0].includes(i === 0 ? j : i);
    if (i === 1 || j === 1) return projections[1].includes(i === 1 ? j : i);
    const a = pts[i], b = pts[j];
    return (a.x === b.x && ROAD_COORDS.includes(a.x)) || (a.z === b.z && ROAD_COORDS.includes(a.z));
  }
  for (let k = 0; k < n; k++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!used[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || !isFinite(dist[u]) || u === 1) break;
    used[u] = true;
    for (let j = 0; j < n; j++) {
      if (!used[j] && linked(u, j)) {
        const cost = Math.hypot(pts[u].x - pts[j].x, pts[u].z - pts[j].z);
        if (dist[u] + cost < dist[j]) { dist[j] = dist[u] + cost; prev[j] = u; }
      }
    }
  }
  if (prev[1] < 0) return [start, end];
  const path = [];
  for (let i = 1; i !== -1; i = prev[i]) path.unshift(pts[i]);
  return path;
}

// Cartography for Minimap & Full Valley Map
function cartography(g, w, h, cx, cz, scale, large) {
  g.fillStyle = '#5c6945';
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2 - cx * scale, h / 2 - cz * scale);
  g.scale(scale, scale);
  g.fillStyle = '#758253';
  g.fillRect(-460, -460, 920, 920);

  for (const f of world.fieldRecords) {
    g.fillStyle = '#' + f.color.toString(16).padStart(6, '0');
    g.fillRect(f.x - 21, f.z - 21, 42, 42);
  }

  function lines(width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (const v of ROAD_COORDS) {
      g.moveTo(v, -455); g.lineTo(v, 455);
      g.moveTo(-455, v); g.lineTo(455, v);
    }
    g.stroke();
  }
  lines(10.6, '#aa9871');
  lines(7.8, '#6e6f64');

  // Rivers & Lake
  function drawWater(pts, width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
  }
  drawWater(world.waterLine, 19, '#b5a47b');
  drawWater(world.waterLine, 14.5, '#4b868e');
  drawWater(world.streamLine, 12, '#b5a47b');
  drawWater(world.streamLine, 9, '#4b868e');

  g.fillStyle = '#4b868e';
  g.beginPath();
  g.ellipse(41, 41, 8.6, 6.1, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.ellipse(295, -245, 22, 16, 0, 0, 7);
  g.fill();

  for (const x of ROAD_COORDS) {
    g.fillStyle = '#b4a78d';
    g.fillRect(x - 4.7, bridgeZ(x) - 15, 9.4, 30);
    g.fillStyle = '#6e6f64';
    g.fillRect(x - 3.9, bridgeZ(x) - 15, 7.8, 30);
  }

  g.fillStyle = '#c5aa80';
  for (const c of world.colliders) g.fillRect(c.x - c.w / 2, c.z - c.d / 2, c.w, c.d);

  // Enterable door markers
  g.fillStyle = '#ffd569';
  for (const d of world.doors) g.fillRect(d.x - 1.5, d.z - 1.5, 3, 3);

  const p = activeInterior ? { x: interiorExit.x, z: interiorExit.z, yaw: interiorExit.yaw } : players[active];
  const mTarget = missionMgr.getActiveTarget();
  const target = waypoint || mTarget;
  if (target) {
    const path = routeTo({ x: p.x, z: p.z }, target);
    g.strokeStyle = waypoint ? '#8edbe9' : '#f5cf67';
    g.lineWidth = Math.max(2, 3 / scale);
    g.setLineDash([6 / scale, 4 / scale]);
    g.beginPath();
    path.forEach((v, i) => (i ? g.lineTo(v.x, v.z) : g.moveTo(v.x, v.z)));
    g.stroke();
    g.setLineDash([]);
  }

  if (large) {
    g.font = `bold ${Math.max(8, 12 / scale)}px system-ui, Nirmala UI, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const occupied = [];
    for (const [x, z, hi, en] of world.landmarks) {
      const name = tr(hi, en);
      g.fillStyle = '#f3d38b';
      g.beginPath();
      g.arc(x, z, 2.5 / scale, 0, 7);
      g.fill();
      const tw = g.measureText(name).width + 4 / scale, th = 15 / scale;
      const spots = [[x, z - 9 / scale], [x, z + 10 / scale], [x + tw / 2 + 5 / scale, z], [x - tw / 2 - 5 / scale, z]];
      const spot = spots.find(([a, b]) => !occupied.some(r => Math.abs(a - r.x) < (tw + r.w) / 2 && Math.abs(b - r.z) < (th + r.h) / 2));
      if (!spot) continue;
      const [a, b] = spot;
      occupied.push({ x: a, z: b, w: tw, h: th });
      g.lineWidth = 3 / scale;
      g.strokeStyle = '#2d3726';
      g.strokeText(name, a, b);
      g.fillStyle = '#f6e9c4';
      g.fillText(name, a, b);
    }
  }

  function dot(x, z, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, z, r / scale, 0, 7); g.fill(); }
  if (mTarget) dot(mTarget.x, mTarget.z, 6, '#ffd35d');
  if (waypoint) dot(waypoint.x, waypoint.z, 6, '#8edbe9');
  for (const c of police) if (c.root.visible) dot(c.x, c.z, 5, '#ef6954');

  g.save();
  g.translate(p.x, p.z);
  g.rotate(p.yaw);
  g.scale(1 / scale, 1 / scale);
  g.fillStyle = '#fff6da';
  g.strokeStyle = '#354032';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -10); g.lineTo(-7, 7); g.lineTo(0, 4); g.lineTo(7, 7);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  g.restore();
}

function drawMap() {
  const p = activeInterior ? { x: interiorExit.x, z: interiorExit.z } : players[active];
  cartography($('map').getContext('2d'), 320, 320, p.x, p.z, 1.35, false);
}

let mapView = { x: 0, z: 0, scale: 0.72 }, mapDrag = null;
for (const [x, z, hi, en] of world.landmarks) {
  const b = document.createElement('button');
  b.className = 'choice';
  b.textContent = tr(hi, en);
  onLangChange(() => (b.textContent = tr(hi, en)));
  b.onclick = () => { mapView = { x, z, scale: 2.5 }; drawLargeMap(); };
  $('places').appendChild(b);
}
function drawLargeMap() {
  const c = $('largeMap');
  cartography(c.getContext('2d'), c.width, c.height, mapView.x, mapView.z, mapView.scale, true);
}
function zoomMap(f) { mapView.scale = Math.max(0.55, Math.min(6, mapView.scale * f)); drawLargeMap(); }
$('zoomIn').onclick = () => zoomMap(1.4);
$('zoomOut').onclick = () => zoomMap(1 / 1.4);
$('mapReset').onclick = () => { mapView = { x: 0, z: 0, scale: 0.72 }; drawLargeMap(); };
$('clearWaypoint').onclick = () => { waypoint = null; drawLargeMap(); drawMap(); };
function mapPoint(e) {
  const r = $('largeMap').getBoundingClientRect();
  return { x: ((e.clientX - r.left) * 1000) / r.width, y: ((e.clientY - r.top) * 650) / r.height };
}
$('largeMap').addEventListener('pointerdown', e => {
  const p = mapPoint(e);
  mapDrag = { ...p, ox: mapView.x, oz: mapView.z, moved: false };
  e.currentTarget.setPointerCapture(e.pointerId);
});
$('largeMap').addEventListener('pointermove', e => {
  if (!mapDrag) return;
  const p = mapPoint(e), dx = p.x - mapDrag.x, dy = p.y - mapDrag.y;
  if (Math.hypot(dx, dy) > 5) mapDrag.moved = true;
  if (mapDrag.moved) {
    mapView.x = Math.max(-440, Math.min(440, mapDrag.ox - dx / mapView.scale));
    mapView.z = Math.max(-440, Math.min(440, mapDrag.oz - dy / mapView.scale));
    drawLargeMap();
  }
});
$('largeMap').addEventListener('pointerup', e => {
  if (!mapDrag) return;
  if (!mapDrag.moved) {
    const p = mapPoint(e);
    const x = mapView.x + (p.x - 500) / mapView.scale;
    const z = mapView.z + (p.y - 325) / mapView.scale;
    if (Math.abs(x) < WORLD_LIMIT && Math.abs(z) < WORLD_LIMIT) {
      waypoint = { x, z };
      toast('नक्शे पर निशान लगाया', 'Waypoint placed on map');
      drawLargeMap();
      drawMap();
    }
  }
  mapDrag = null;
});
$('largeMap').addEventListener('pointercancel', () => (mapDrag = null));
$('largeMap').addEventListener('wheel', e => { e.preventDefault(); zoomMap(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });

// Resize
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  perf.updatePixelRatio();
}
window.addEventListener('resize', resize);
resize();

// 1st-person car cockpit attached to camera
scene.add(camera);
const cockpit = new T.Group();
camera.add(cockpit);
cockpit.visible = false;
function cockpitPart(color, x, y, z, w, h, d) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color, roughness: 0.7 }));
  m.position.set(x, y, z);
  cockpit.add(m);
  return m;
}
cockpitPart(0x34352e, 0, -0.56, -0.78, 1.9, 0.34, 0.56);
cockpitPart(0x49473a, 0, -0.4, -0.89, 1.85, 0.1, 0.47);
cockpitPart(0x292b26, -0.48, -0.31, -0.65, 0.48, 0.18, 0.13);
for (const x of [-0.61, -0.39]) {
  const dial = new T.Mesh(new T.CircleGeometry(0.075, 24), new T.MeshStandardMaterial({ color: 0x89958a, emissive: 0x3b4d42 }));
  dial.position.set(x, -0.3, -0.573);
  dial.rotation.y = Math.PI;
  cockpit.add(dial);
}
const steeringWheel = new T.Mesh(new T.TorusGeometry(0.2, 0.025, 8, 30), new T.MeshStandardMaterial({ color: 0x252821 }));
steeringWheel.position.set(-0.47, -0.49, -0.48);
steeringWheel.rotation.x = -0.32;
cockpit.add(steeringWheel);

// Dynamic scene lights (streets, vehicle neon, vehicle headlights)
const localLights = Array.from({ length: 3 }, () => {
  const l = new T.PointLight(0xffbc72, 0, 17, 1.9);
  scene.add(l);
  return l;
});
const neonLight = new T.PointLight(0x20aaff, 0, 6, 2);
scene.add(neonLight);
const headlight = new T.SpotLight(0xffe4b5, 0, 34, 0.34, 0.65, 1.4);
scene.add(headlight, headlight.target);
const lightSites = [...world.streetLights, ...world.homes.map(h => ({ x: h.x, z: h.z, y: terrainY(h.x, h.z) + 2.8 }))];
let lastLightUpdate = -100;

let nextAudio = 0, trafficChannels = new Set();
function updateSound(now) {
  if (now < nextAudio) return;
  nextAudio = now + 55;
  if (!started || paused) { mixer.quiet(); trafficChannels.clear(); return; }
  mixer.listen(camera);
  const p = players[active];
  const birdVol = activeInterior ? 0.02 : weather.rainIntensity > 0.3 ? 0.05 : 0.22;
  mixer.channel('birds', 'birds', birdVol);
  if (weather.rainIntensity > 0.08) {
    mixer.channel('rain', 'rain', (activeInterior ? 0.14 : 0.45) * weather.rainIntensity);
  } else {
    mixer.stop('rain');
  }
  if (p.car) {
    const turboBoost = performance.now() / 1000 < p.car.turboUntil ? 0.25 : 0;
    mixer.channel('playerEngine', 'engine', 0.36, null, Math.max(0.8, Math.min(1.65, 0.84 + Math.abs(p.car.speed) / 30 + turboBoost)));
    mixer.stop('steps');
  } else {
    mixer.stop('playerEngine');
    const walking = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some(k => keys.has(k)) && !(p.jump > 0);
    if (walking) mixer.channel('steps', 'steps', 0.36, null, keys.has('ShiftLeft') ? 1.35 : 1);
    else mixer.stop('steps');
  }

  const nearestTraffic = activeInterior ? [] : cars
    .map((c, i) => ({ c, i, d: Math.hypot(c.x - p.x, c.z - p.z) }))
    .filter(v => v.c.traffic && !v.c.driver && v.d < 65)
    .sort((a, b) => a.d - b.d)
    .slice(0, 2);
  const current = new Set();
  for (const { c, i } of nearestTraffic) {
    const id = 'traffic' + i;
    current.add(id);
    mixer.channel(id, 'engine', 0.26, { x: c.x, z: c.z, y: terrainY(c.x, c.z) + 1 }, 1.03);
  }
  for (const id of trafficChannels) if (!current.has(id)) mixer.stop(id);
  trafficChannels = current;

  const nearestPol = !activeInterior && police.filter(c => c.root.visible).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (heat && nearestPol) mixer.channel('policeSiren', 'siren', 0.65, { x: nearestPol.x, z: nearestPol.z, y: 1.5 });
  else mixer.stop('policeSiren');
}

function updateWorldAndHud(dt, nowSec) {
  const p = players[active];
  daylight.focusPosition = activeInterior ? null : new T.Vector3(p.x, terrainY(p.x, p.z), p.z);
  const wState = weather.update(dt, nowSec, daylight.hour, camera.position, terrainY, paused || !started, !!activeInterior);
  daylight.update(started ? dt : 0, nowSec, paused || !started, wState);

  // Wind & Water animation
  world.windUniforms.uWindTime.value = nowSec;
  world.windUniforms.uWindAmp.value = weather.windStrength;
  world.waterN1.offset.x = (nowSec * 0.025) % 1;
  world.waterN1.offset.y = (nowSec * 0.015) % 1;
  world.boatGroup.position.y = -0.05 + Math.sin(nowSec * 1.8) * 0.05;
  world.boatGroup.rotation.z = Math.sin(nowSec * 1.3) * 0.04;

  const h = daylight.hour;
  const night = daylight.sky.material.uniforms.night.value;
  world.windowMat.emissiveIntensity = night * 0.85;
  world.lampMat.emissiveIntensity = night * 2.8;

  if (!activeInterior && nowSec - lastLightUpdate > 0.35) {
    const nearest = lightSites.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    localLights.forEach((l, i) => {
      const v = nearest[i];
      if (v) { l.position.set(v.x, v.y, v.z); l.intensity = night * 18; }
    });
    lastLightUpdate = nowSec;
  } else if (activeInterior) {
    localLights.forEach(l => (l.intensity = 0));
  }

  const nearNeon = !activeInterior && cars.filter(c => c.neon && Math.hypot(c.x - p.x, c.z - p.z) < 16).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (nearNeon) {
    neonLight.position.set(nearNeon.x, terrainY(nearNeon.x, nearNeon.z) + 0.25, nearNeon.z);
    neonLight.color.setHex(nearNeon.neonColor);
    neonLight.intensity = 2.5 + night * 9;
  } else neonLight.intensity = 0;

  if (p.car && !activeInterior) {
    const c = p.car, dx = Math.sin(c.yaw), dz = -Math.cos(c.yaw), y = terrainY(c.x, c.z);
    headlight.position.set(c.x + dx * 1.9, y + 0.85, c.z + dz * 1.9);
    headlight.target.position.set(c.x + dx * 18, y + 0.1, c.z + dz * 18);
    headlight.intensity = (night * 65) + (weather.rainIntensity * 25);
  } else headlight.intensity = 0;

  if (started && !paused) {
    const old = p.energy;
    if (isNight() && !activeInterior) p.energy = Math.max(0, p.energy - dt * 0.35);
    if (old > 20 && p.energy <= 20) toast('ऊर्जा कम है · घर या ढाबे पर आराम करें', 'Low energy · Visit Home or Dhaba to rest');

    // Landmark discovery
    if (!activeInterior) {
      for (const [lx, lz, hi, en] of world.landmarks) {
        if (!discovered.has(hi) && Math.hypot(p.x - lx, p.z - lz) < 16) {
          discovered.add(hi);
          toast(`नई जगह खोजी: ${tr(hi, en)}`, `Discovered: ${en}`);
        }
      }
    }
  }

  $('clock').textContent = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  $('dayLabel').textContent = 'D' + daylight.day;
  const phaseKey = h < 5.5 || h >= 19.5 ? 'night' : h < 9 ? 'morning' : h < 15 ? 'day' : h < 18 ? 'evening' : 'sunset';
  $('phase').textContent = t('phases', phaseKey);
  $('weatherHud').textContent = t('weather', weather.mode);
  $('energy').textContent = Math.round(p.energy) + '%';

  const cdRem = Math.ceil(Math.max(0, p.cooldownUntil - nowSec));
  $('skillTag').textContent = cdRem > 0 ? `F · ${cdRem}s` : tr('F · शक्ति तैयार', 'F · Skill Ready');
}

let last = performance.now(), mapTick = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.15, elapsed);
  last = now;
  const tSec = now / 1000;

  perf.tick(elapsed);
  if (mapTick % 20 === 0) {
    $('fpsBadge').textContent = `${perf.fps} FPS`;
    $('perfStats').textContent = `FPS: ${perf.fps} · Scale: ${Math.round(perf.qualityScale * 100)}%`;
  }

  if (started && !paused) {
    const steps = Math.max(1, Math.ceil(dt / 0.032));
    for (let j = 0; j < steps; j++) movePlayer(players[active], dt / steps, tSec);
    updatePolice(dt, tSec);
    interiors.update(dt);
    driftFx.update(dt);

    missionMgr.update(dt, tSec, players[active], (kind, hi, en, prize) => {
      if (kind === 'race') {
        const paid = awardCash(prize);
        updateMissionHud();
        autoSaveNow();
        toast(hi, en);
      } else if (kind === 'cp') {
        mixer.playCue('chime');
        updateMissionHud();
      } else if (kind === 'fail') {
        updateMissionHud();
        toast(hi, en);
      }
    });

    if (now - lastAutoSave > 45000) {
      lastAutoSave = now;
      autoSaveNow();
    }
  }

  const p = players[active];
  for (const pl of players) {
    const py = activeInterior ? 0 : terrainY(pl.x, pl.z);
    pl.root.position.set(pl.x, py + (pl.jump || 0), pl.z);
    pl.root.rotation.y = -pl.yaw;
    pl.root.visible = !pl.car && (!activeInterior || pl === p);
    if (pl !== p || !started) animatePerson(pl, 0, tSec);
  }

  const nightFactor = daylight.sky.material.uniforms.night.value;
  for (const c of cars) {
    if (c.traffic && !c.driver && started && !paused && !activeInterior) {
      const v = 7.0;
      if (c.traffic.axis === 1) {
        c.x += Math.sin(c.yaw) * v * dt;
        if (c.x > 340) c.x = -340;
        if (c.x < -340) c.x = 340;
      } else {
        c.z -= Math.cos(c.yaw) * v * dt;
        if (c.z < -340) c.z = 340;
        if (c.z > 340) c.z = -340;
      }
      c.speed = v;
    }
    syncCarVisuals(c, dt, nightFactor);
    c.root.visible = !activeInterior && !(cameraMode === 'first' && p.car === c);
  }
  rivalDrivers.forEach(rv => {
    if (rv.car.root.visible) syncCarVisuals(rv.car, dt, nightFactor);
  });

  if (started && !paused && !activeInterior) {
    npcSystem.update(dt, tSec, daylight.hour, weather.rainIntensity, p, p.car, keys.has('KeyB'));
  }

  // Camera tracking
  const base = activeInterior ? 0 : terrainY(p.x, p.z) + (p.jump || 0);
  if (!started) { camYaw = 0; camPitch = 0.14; }
  cockpit.visible = !activeInterior && cameraMode === 'first' && !!p.car;
  if (cockpit.visible && p.car) {
    steeringWheel.rotation.z = -p.car.steerAngle * 1.45;
  }

  if (cameraMode === 'first') {
    p.root.visible = false;
    const eye = p.car ? 1.35 : 1.65;
    const dirX = Math.sin(camYaw), dirZ = -Math.cos(camYaw);
    camera.position.set(p.x + dirX * 0.12, base + eye, p.z + dirZ * 0.12);
    camera.lookAt(p.x + dirX * 10, base + eye + Math.sin(0.13 - camPitch) * 10, p.z + dirZ * 10);
  } else if (cameraMode === 'hood' && p.car) {
    const dirX = Math.sin(p.car.yaw), dirZ = -Math.cos(p.car.yaw);
    camera.position.set(p.x + dirX * 0.4, base + 1.45, p.z + dirZ * 0.4);
    camera.lookAt(p.x + dirX * 14, base + 1.15, p.z + dirZ * 14);
  } else {
    const dist = activeInterior ? 3.8 : p.car ? 8.6 : 6.2;
    const height = activeInterior ? 1.85 : p.car ? 3.3 : 2.05;
    const front = cameraMode === 'front', sign = front ? -1 : 1;
    let cx = p.x - Math.sin(camYaw) * dist * sign;
    let cz = p.z + Math.cos(camYaw) * dist * sign;
    for (let j = 1; j <= 10; j++) {
      const f = j / 10;
      if (collide(p.x + (cx - p.x) * f, p.z + (cz - p.z) * f, 0.25)) {
        const q = Math.max(0.22, (j - 1) / 10);
        cx = p.x + (cx - p.x) * q;
        cz = p.z + (cz - p.z) * q;
        break;
      }
    }
    const camY = activeInterior ? Math.min(3.15, base + height + Math.sin(camPitch) * 1.2) : Math.max(terrainY(cx, cz) + 0.8, base + height + Math.sin(camPitch) * dist);
    camera.position.set(cx, camY, cz);
    if (front) camera.lookAt(p.x, base + 1.2, p.z);
    else camera.lookAt(p.x + Math.sin(camYaw) * 2.5, base + 1.55 + (0.13 - camPitch) * 4, p.z - Math.cos(camYaw) * 2.5);
  }
  sky.position.copy(camera.position);

  waypointMark.visible = !activeInterior && !!waypoint;
  if (waypoint && !activeInterior) {
    waypointMark.position.set(waypoint.x, terrainY(waypoint.x, waypoint.z), waypoint.z);
    if (started && Math.hypot(p.x - waypoint.x, p.z - waypoint.z) < 4.5) {
      waypoint = null;
      toast('निशान तक पहुँच गए', 'Arrived at waypoint');
    }
  }

  // Context prompt & Mission distance
  if (started && !paused) {
    const m = missionMgr.getActiveTarget();
    if (mapTick % 8 === 0) {
      if (m && !activeInterior) {
        const whoStr = m.who !== null && m.who !== undefined ? ' · ' + tr(CHARACTER_DEFS[m.who].nameHi, CHARACTER_DEFS[m.who].nameEn) : '';
        $('distance').textContent = `◎ ${Math.round(Math.hypot(p.x - m.x, p.z - m.z))} m${whoStr}`;
      } else {
        $('distance').textContent = '';
      }
    }

    let promptTxt = '';
    if (activeInterior) {
      const sp = interiors.nearestPrompt(p.x, p.z);
      if (sp) promptTxt = tr(sp.labelHi, sp.labelEn);
    } else {
      const door = !p.car && world.doors.find(d => Math.hypot(p.x - d.x, p.z - d.z) < 2.2);
      const nearMission = m && !m.isRaceCp && Math.hypot(p.x - m.x, p.z - m.z) < 4.2;
      const nearCar = cars.some(c => !c.driver && Math.hypot(c.x - p.x, c.z - p.z) < 3.4);
      if (door) promptTxt = `E · ${tr(door.titleHi + ' के अंदर जाएँ', 'Enter ' + door.titleEn)}`;
      else if (nearMission) promptTxt = `E · ${tr(m.actionHi, m.actionEn)}`;
      else if (p.car) promptTxt = tr('E · गाड़ी से उतरें · Space ड्रिफ़्ट', 'E · Exit Car · Space Drift');
      else if (nearCar) promptTxt = tr('E · गाड़ी में बैठें', 'E · Enter Vehicle');
    }
    $('prompt').textContent = promptTxt;
    $('prompt').classList.toggle('hidden', !promptTxt);

    $('speed').classList.toggle('hidden', !p.car);
    if (p.car) {
      const kmh = Math.round(Math.hypot(p.car.vx, p.car.vz) * 3.6);
      $('speed').textContent = `${kmh} km/h · ♥${p.car.health}%`;
    }
  }

  if (now > toastUntil) $('toast').classList.add('hidden');
  if (now > alertUntil) $('policeAlert').classList.add('hidden');
  if (now > driftBannerUntil) $('driftBanner').classList.add('hidden');

  updateWorldAndHud(dt, tSec);
  updateSound(now);
  if (++mapTick % 8 === 0) {
    drawMap();
    if (missionMgr.activeSide) updateMissionHud();
  }

  const blurStrength = !activeInterior && p.car ? Math.min(0.85, Math.max(0, (Math.abs(p.car.speed) - 5) / 22)) : 0;
  blur.render(scene, camera, blurEnabled && started && !paused && blurStrength > 0.04, blurStrength);
  renderer.shadowMap.autoUpdate = false;
}

requestAnimationFrame(frame);
