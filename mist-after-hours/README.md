# MIST After Hours

A short SHAPE UP puzzle for **AI Browser Game Jam 6**. Locked on the MIST campus at night, you change a small robot's shape to open the way out, with Prof. Rafi guiding you over the campus radio.

Three nights, about 3–5 minutes in all. Free, single player, plays in any modern browser on phones and laptops. No downloads, no accounts, no network requests.

## Shapes

| Shape | What it does |
| --- | --- |
| Circle | Rolls through narrow vents. Too light for plates. |
| Square | Heavy: holds a pressure plate down and pushes crates. Too wide for vents. |
| Triangle | Its point turns mirrors a quarter turn, to bend the laser onto a sensor. |

You cannot change shape inside a vent. Crates and the robot itself block the laser, so a lit sensor only holds its door open while the path is clear.

## Nights

1. **Locked In** (Academic Tower Two, 11:40 PM): vent, crate and plate.
2. **After Hours Reading** (Central Library, 12:15 AM): three mirrors and a crate in the beam.
3. **The Way Out** (MIST Entrance, 1:00 AM): a plate and a laser lock; uses all three shapes.

## Controls

- Move: arrow keys or WASD; on phones, the on-screen pad, a swipe on the board, or a tap on the side you want to go.
- Shape: 1 Circle, 2 Square, 3 Triangle (Q and E cycle), or the shape buttons.
- Undo: Z or ↶. Restart the night: R or ⟲. Menu: Esc or ☰.

Best moves and time per night are saved on the device (local storage).

## Run and test

Serve the folder over HTTP (any static server) and open `index.html`; it uses ES modules, so `file://` will not load it.

```
node --test mist-after-hours/test/levels.test.mjs
```

The tests play each night's reference solution through the same rules engine the game uses (`engine.js`), and check the vent, plate and beam rules.

## itch.io upload

Zip the folder's game files with `index.html` at the archive root:

```
cd mist-after-hours && zip -r ../mist-after-hours-itch.zip index.html style.css game.js engine.js levels.js scenes.js CREDITS.txt
```

On itch.io: Kind of project **HTML**, tick "This file will be played in the browser", viewport 960 × 640, Mobile friendly, Fullscreen button.

## Credits and AI use

- Made by Swagata Mallick, Computer Science and Engineering, MIST, Dhaka.
- AI tools used: Claude (Anthropic) helped write the game code, design the levels, write the automated tests and playtests, draw the shapes, buildings and scenes in code on canvas, and synthesize the sound effects in code with the Web Audio API.
- No AI-generated image or audio files are used: every picture is drawn by the game code and every sound is made in the browser.
- Architecture inspired by public references of MIST, Dhaka. Puzzle layouts are fictional. Prof. Rafi is a fictional guide.
- The reference photos and their sources are listed in `CREDITS.txt`. They were studied for the drawings and are not part of the repository or the game.
