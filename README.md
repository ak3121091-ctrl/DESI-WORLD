# DESI WORLD · माटी

A browser-based 3D open-world game set in an Indian village. Explore as Ashutosh, Ankit or Nitesh, drive and customize cars, complete missions, and visit their homes to sleep at night.

## Play

Open `outputs/Maati-Village-Roads-5.html` in a modern browser with WebGL enabled. The file includes the game and its audio, so it can run locally without a server. Click **नया खेल शुरू करें** (or **जारी रखें** to resume a saved game) to enable audio.

Use WASD or arrow keys to move, Shift to sprint/boost, Space to jump or drift (handbrake), F for character abilities, and E to interact (vehicles, enterable doors, shops, beds, and missions). Use 1–3 to switch characters, Tab for the Mission Board, U for Crew/Outfits/Stories, C for Settings & Graphics Presets, M for the valley map, P for time & monsoon weather, V for Garage tuning, K for Save/Load, and H for help.

## Build

Install Node.js, then run the following from the repository root.

```sh
cd work/game
npm ci
node build.cjs
```

The build writes `outputs/Maati-Village-Roads-5.html`. Earlier playable versions (`Maati-Village-Roads.html` through `Maati-Village-Roads-4.html`) are also preserved in `outputs/`.

## Project files

- `work/game/game.js` orchestrates the main loop, camera, HUD, and gameplay systems.
- `work/game/world.js` builds the expanded terrain, hills, rivers, bridges, villages, buildings, and trees.
- `work/game/interiors.js` provides enterable 3D interiors (homes, shops, hotels, and garages).
- `work/game/vehicles.js` implements vehicle models, surface grip, drifting, and suspension physics.
- `work/game/npcs.js` drives daily villager schedules (farming, shopping, walking, and night curfew).
- `work/game/weather.js` manages monsoon rain, fog, wet roads, puddles, wind, and thunderstorms.
- `work/game/visual.js` manages sky HDR reflections, lighting, motion blur, graphics presets, and adaptive FPS.
- `work/game/missions.js` handles story chapters, deliveries, races, and village events.
- `work/game/characters.js` defines character abilities, 3D outfits, and personal stories.
- `work/game/save.js` handles 3-slot persistent saves and auto-saving.
- `work/game/textures.js` generates procedural PBR textures and normal/roughness maps.
- `work/game/i18n.js` provides Hindi and English localization.
- `work/game/audio.js` contains the recording mixer and procedural SFX synthesizer.
- `work/game/index.template.html` contains the interface and menus.
- `work/game/sounds/` contains the sound effects used by the game.

See [third-party notices](THIRD_PARTY_NOTICES.md) for sound credits and licenses.
