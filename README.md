# DESI WORLD · माटी

A browser-based 3D open-world game set in an Indian village. Explore as Ashutosh, Ankit or Nitesh, drive and customize cars, complete missions, and visit their homes to sleep at night.

## Play

Open `outputs/Maati-Village-Roads-4.html` in a modern browser with WebGL enabled. The file includes the game and its audio, so it can run locally without a server. Click **खेल शुरू करें** to enable audio.

Use WASD or arrow keys to move, Shift to go faster, Space to jump or use the handbrake, and E to interact. Use 1–3 to switch characters, C for the camera, M for the map, P for time and lighting, J for home directions, V for car customization, and H for help.

## Build

Install Node.js, then run the following from the repository root.

```sh
cd work/game
npm ci
node build.cjs
```

The build writes `outputs/Maati-Village-Roads-4.html`. Earlier playable versions are also preserved in `outputs/`.

## Project files

- `work/game/game.js` contains the game world, interactions and vehicle mechanics.
- `work/game/visual.js` contains lighting, normal maps and motion blur.
- `work/game/audio.js` contains the audio mixer.
- `work/game/index.template.html` contains the interface.
- `work/game/sounds/` contains the sound effects used by the game.

See [third-party notices](THIRD_PARTY_NOTICES.md) for sound credits and licenses.
