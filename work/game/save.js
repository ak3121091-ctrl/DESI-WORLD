// Multi-slot persistent save system storing progress, money, outfits, vehicles, time, weather & character locations.
const STORAGE_PREFIX = 'maati_village_roads_v5_slot_';

export function getSlotMeta(slot = 0) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + slot);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return {
      slot,
      savedAt: data.savedAt || Date.now(),
      money: data.money ?? 0,
      storyIdx: data.storyIdx ?? 0,
      activeChar: data.activeChar ?? 0,
      day: data.day ?? 1,
      hour: data.hour ?? 8
    };
  } catch {
    return null;
  }
}

export function hasAnySave() {
  return [0, 1, 2].some(s => getSlotMeta(s) !== null);
}

export function captureGameState(ctx) {
  return {
    version: 5,
    savedAt: Date.now(),
    money: ctx.money,
    heat: ctx.heat,
    activeChar: ctx.active,
    storyIdx: ctx.missions.storyIdx,
    completedIds: Array.from(ctx.missions.completedIds),
    stats: { ...ctx.missions.stats },
    hour: ctx.daylight.hour,
    day: ctx.daylight.day,
    weatherMode: ctx.weather.mode,
    autoWeather: ctx.weather.autoWeather,
    wetness: ctx.weather.wetness,
    discovered: Array.from(ctx.discovered),
    activeInterior: ctx.activeInterior ? {
      id: ctx.activeInterior.id,
      exitX: ctx.interiorExit.x,
      exitZ: ctx.interiorExit.z,
      exitYaw: ctx.interiorExit.yaw
    } : null,
    players: ctx.players.map((p, idx) => ({
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      energy: p.energy,
      outfit: p.outfit,
      unlockedOutfits: Array.from(ctx.unlockedOutfits[idx]),
      carIdx: p.car ? ctx.cars.indexOf(p.car) : -1
    })),
    cars: ctx.cars.map(c => ({
      type: c.type,
      x: c.x,
      z: c.z,
      yaw: c.yaw,
      color: c.color,
      kit: c.kit,
      rideHeight: c.rideHeight,
      neon: c.neon,
      neonColor: c.neonColor,
      tuning: c.tuning,
      health: c.health
    })),
    settings: {
      lang: ctx.getLang(),
      preset: ctx.perf.preset,
      adaptive: ctx.perf.adaptive,
      blur: ctx.blurEnabled,
      envEnabled: ctx.daylight.envEnabled,
      volume: ctx.mixer.volume,
      muted: ctx.mixer.muted,
      cameraMode: ctx.cameraMode
    }
  };
}

export function writeSaveSlot(slot, state) {
  try {
    localStorage.setItem(STORAGE_PREFIX + slot, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function readSaveSlot(slot) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + slot);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function deleteSaveSlot(slot) {
  try {
    localStorage.removeItem(STORAGE_PREFIX + slot);
    return true;
  } catch {
    return false;
  }
}
