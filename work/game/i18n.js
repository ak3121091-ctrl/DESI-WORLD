// Bilingual Hindi (default) & English localization for Maati: Village Roads.
export const LANG = { hi: 'hi', en: 'en' };

let currentLang = 'hi';
const listeners = new Set();

const dict = {
  brand: { hi: 'माटी', en: 'MAATI' },
  sub: { hi: 'VILLAGE ROADS', en: 'VILLAGE ROADS · RAMPUR' },
  startTag: { hi: '◆ OPEN WORLD · 3D · v5', en: '◆ OPEN WORLD · 3D · v5' },
  startDesc: {
    hi: 'एक विशाल भारतीय गाँव और आस-पास की घाटियों की खुली दुनिया। तीन दोस्तों के बीच बदलें, दुकानों व घरों के अंदर जाएँ, मानसून में ड्रिफ़्ट करें और कहानियाँ, डिलीवरी व रेस जीतें।',
    en: 'An expansive Indian countryside open world. Switch between three friends, enter shops and homes, drift through monsoon storms, and conquer story missions, deliveries, and races.'
  },
  btnContinue: { hi: 'जारी रखें (सेव) →', en: 'Continue Saved Game →' },
  btnStart: { hi: 'नया खेल शुरू करें →', en: 'Start New Game →' },
  startHint: { hi: 'WASD और माउस से खेलें · H से नियंत्रण · F से विशेष क्षमता', en: 'Play with WASD & Mouse · H for Help · F for Ability' },
  btnMap: { hi: 'M नक्शा', en: 'M Map' },
  btnMissions: { hi: 'Tab मिशन', en: 'Tab Missions' },
  btnChars: { hi: 'U किरदार', en: 'U Crew' },
  btnGarage: { hi: 'V गैराज', en: 'V Garage' },
  btnWorld: { hi: 'P मौसम/समय', en: 'P World' },
  btnSettings: { hi: 'C सेटिंग्स', en: 'C Settings' },
  btnSave: { hi: 'K सेव', en: 'K Save' },
  btnHelp: { hi: '? मदद', en: '? Help' },
  energyLabel: { hi: 'ऊर्जा', en: 'Energy' },
  playerLabel: { hi: 'खिलाड़ी', en: 'PLAYER' },
  switchHint: { hi: '1 / 2 / 3 बदलें · F क्षमता', en: '1 / 2 / 3 Switch · F Skill' },
  currentMission: { hi: '● वर्तमान मिशन', en: '● ACTIVE MISSION' },
  mapMiniLabel: { hi: 'गाँव का नक्शा · N ↑', en: 'VILLAGE MAP · N ↑' },
  controlsLine1: { hi: '<span class="key">W A S D</span> चलें · <span class="key">Shift</span> तेज़', en: '<span class="key">W A S D</span> Move · <span class="key">Shift</span> Boost' },
  controlsLine2: { hi: '<span class="key">Space</span> जंप / ड्रिफ़्ट · <span class="key">E</span> अंदर / गाड़ी', en: '<span class="key">Space</span> Jump / Drift · <span class="key">E</span> Interact' },
  controlsLine3: { hi: '<span class="key">1 2 3</span> किरदार · <span class="key">F</span> शक्ति · <span class="key">Tab</span> मिशन', en: '<span class="key">1 2 3</span> Crew · <span class="key">F</span> Skill · <span class="key">Tab</span> Missions' },
  controlsLine4: { hi: '<span class="key">B</span> हॉर्न · <span class="key">M</span> नक्शा · <span class="key">K</span> सेव', en: '<span class="key">B</span> Horn · <span class="key">M</span> Map · <span class="key">K</span> Save' },
  camRear: { hi: 'रियर कैमरा', en: 'Rear Cam' },
  camFirst: { hi: 'फर्स्ट पर्सन', en: 'First Person' },
  camFront: { hi: 'फ्रंट कैमरा', en: 'Front Cam' },
  camHood: { hi: 'बोनट कैमरा', en: 'Hood Cam' },
  phases: {
    night: { hi: 'रात', en: 'Night' },
    morning: { hi: 'सुबह', en: 'Morning' },
    day: { hi: 'दिन', en: 'Day' },
    evening: { hi: 'शाम', en: 'Evening' },
    sunset: { hi: 'सूर्यास्त', en: 'Sunset' }
  },
  weather: {
    clear: { hi: 'साफ़ मौसम', en: 'Clear Sky' },
    cloudy: { hi: 'घने बादल', en: 'Overcast' },
    fog: { hi: 'घना कोहरा', en: 'Dense Fog' },
    rain: { hi: 'मानसून बारिश', en: 'Monsoon Rain' },
    storm: { hi: 'आंधी-तूफ़ान', en: 'Thunderstorm' }
  },
  presets: {
    low: { hi: 'लो (तेज़ FPS)', en: 'Low (Max FPS)' },
    medium: { hi: 'मीडियम', en: 'Medium' },
    high: { hi: 'हाई', en: 'High' },
    ultra: { hi: 'अल्ट्रा (रियलिस्टिक)', en: 'Ultra (Realistic)' }
  },
  helpTitle: { hi: 'खेल के नियंत्रण', en: 'Game Controls' },
  helpClose: { hi: 'वापस खेलें', en: 'Back to Game' },
  settingsTitle: { hi: 'सेटिंग्स, ग्राफ़िक्स और आवाज़', en: 'Settings, Graphics & Audio' },
  mapTitle: { hi: 'रामपुर और आस-पास का नक्शा', en: 'Greater Rampur Valley Map' },
  worldTitle: { hi: 'समय और मानसून मौसम', en: 'Time & Monsoon Weather' },
  garageTitle: { hi: 'गाड़ी सजावट व ट्यूनिंग', en: 'Vehicle Customization & Tuning' },
  missionsTitle: { hi: 'मिशन बोर्ड · कहानियाँ, डिलीवरी, रेस', en: 'Mission Board · Story, Deliveries & Races' },
  charsTitle: { hi: 'किरदार · शक्तियाँ, कपड़े और कहानियाँ', en: 'Characters · Skills, Outfits & Stories' },
  saveTitle: { hi: 'सेव और लोड (प्रोग्रेस)', en: 'Save & Load Progress' },
  interiorTitle: { hi: 'इमारत के अंदर', en: 'Inside Building' },
  allMissionsDone: { hi: 'कहानी पूरी! फ्री रोम या साइड मिशन चुनें', en: 'Story Complete! Try Deliveries, Races & Events' },
  allMissionsDesc: { hi: 'Tab दबाकर नई डिलीवरी, रेस या गाँव के इवेंट शुरू करें।', en: 'Press Tab to launch deliveries, street races, or village events.' },
  noActiveMission: { hi: 'कोई मिशन सक्रिय नहीं', en: 'Free Roam' },
  sleepTitle: { hi: 'आराम कर रहे हैं', en: 'Resting...' },
  sleepSub: { hi: 'सुबह होने तक… खेल सेव हो रहा है', en: 'Until sunrise… saving progress' },
  policeWarn: { hi: '⚠ पुलिस पीछा कर रही है! तेज़ निकलें या छिपें!', en: '⚠ Police Alert! Speed away or break line of sight!' },
  arrested: { hi: 'गिरफ्तार हुए · जुर्माना ₹ ', en: 'Busted · Fine ₹ ' },
  escaped: { hi: 'पुलिस से बच निकले!', en: 'Escaped the police!' },
  savedOk: { hi: 'खेल सफलतापूर्वक सेव हुआ', en: 'Game progress saved' },
  loadedOk: { hi: 'सेव किया हुआ खेल लोड हुआ', en: 'Saved game loaded' }
};

export function getLang() { return currentLang; }

export function setLang(lang) {
  currentLang = lang === 'en' ? 'en' : 'hi';
  document.documentElement.lang = currentLang;
  applyStaticTranslations();
  listeners.forEach(fn => fn(currentLang));
}

export function toggleLang() {
  setLang(currentLang === 'hi' ? 'en' : 'hi');
  return currentLang;
}

export function onLangChange(fn) {
  listeners.add(fn);
}

export function tr(hiText, enText) {
  if (hiText && typeof hiText === 'object') return hiText[currentLang] ?? hiText.hi ?? '';
  return currentLang === 'en' && enText ? enText : hiText;
}

export function t(key, subkey) {
  let entry = dict[key];
  if (!entry) return key;
  if (subkey !== undefined) entry = entry[subkey];
  if (!entry) return subkey || key;
  return entry[currentLang] ?? entry.hi ?? key;
}

export function applyStaticTranslations() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    const val = t(k);
    if (el.dataset.i18nHtml === '1') el.innerHTML = val;
    else el.textContent = val;
  });
}
