# Coin Collector Arena

A first-person 3D game written in plain **WebGL** (HTML + JavaScript). No libraries, no build step, no external assets.

You are trapped in a walled arena. Collect all 10 spinning gold coins before the 75-second timer runs out, while sliding red blocks and glowing floor traps try to send you back to the start. Blue cubes give you time back.

---

## How to run

1. Download or clone this repository.
2. Open `index.html` in a modern browser (Chrome, Edge or Firefox). Double-clicking the file is enough; no server is needed.
3. Click inside the game to start and capture the mouse.

Requirements: a browser with **WebGL 1** enabled (every current desktop browser).

## Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` or `Up` / `Down` arrows | Move (forward, left, back, right) |
| Mouse | Look around (the mouse is captured when you click the game) |
| `Left` / `Right` arrows | Turn the camera |
| `Space` | Jump |
| `R` | Restart the game |
| `Esc` | Release the mouse |

If the mouse can't be captured, hold the mouse button and drag to look around. The timer starts at your first key press or click.

## How to play

**Goal:** collect all 10 gold coins before the timer reaches zero.

| Object | What it does |
|---|---|
| **Gold coins** (10) | Walk into one to collect it. Collect all 10 to win. |
| **Red sliding blocks** (5) | Touch one and you are sent back to the start. Coins you already collected stay collected, and the timer keeps running. |
| **Glowing red floor traps** (6) | Permanent traps. Stepping on one has the same effect as a block. |
| **Blue cubes** (3) | Time bonus: each one gives 5 seconds back. |
| **Timer** | 75 seconds. It turns red in the last 10 seconds. At zero it is **Game Over** and the player is frozen. |

**Tip:** you can **jump over** both the blocks and the traps. A jump peaks at 1.6 units high, and the blocks are 1.0 high.

- **Win:** the screen shows `YOU WIN!` with your time.
- **Lose:** the screen shows `GAME OVER` with the number of coins you collected. Press `R` to try again.

## Project files

| File | Contents |
|---|---|
| `index.html` | Page layout and HUD, plus the **vertex shader** and **fragment shader** (Phong lighting) |
| `math.js` | 4x4 matrix helpers: translate, scale, rotate, look-at, perspective, model matrix |
| `textures.js` | The three procedural textures (floor, brick, crate) and the upload to the GPU |
| `input.js` | Keyboard, mouse look and pointer lock |
| `game.js` | WebGL setup, geometry, scene and game state, update logic, rendering, main loop |
| `README.md` | This file |

The scripts are plain `<script>` files loaded in the order `math.js`, `textures.js`, `input.js`, `game.js` (see `index.html`). They share global variables.

## Graphics techniques

### Transformations and camera (Model / View / Projection)

Every vertex goes through `Projection * View * Model * vertex`, computed in the vertex shader.

- **Model matrix** (`modelMatrix()` in `math.js`): `Translate * RotateY * Scale`, built per object, per frame.
- **View matrix** (`mat4LookAt()`): the camera sits at the player's head (1.6 units above the feet) and looks along a direction computed from the mouse-controlled `yaw` and `pitch`. Pitch is clamped to avoid flipping upside-down.
- **Projection matrix** (`mat4Perspective()`): 70 degree field of view, near plane 0.1, far plane 100.
- **Camera type:** first-person, controlled by keyboard (movement) and mouse (looking).

### Lighting and shading

- **Per-fragment Phong shading** in the fragment shader: ambient + diffuse + specular, with distance attenuation.
- One **point light** that orbits the arena (radius 6, height 6). A small glowing cube marks where it is.
- Each material sets its own shininess and specular strength:

| Object | Material |
|---|---|
| Floor, walls, crates | Textured, matte (low specular) |
| Coins | Gold colour, very shiny |
| Red blocks | Red colour, glossy |
| Time bonus cubes | Blue colour, glossy |
| Danger tiles and the lamp cube | **Emissive** (drawn flat bright, no lighting) |

### Textures

Three 256x256 textures are drawn at start-up with the canvas 2D API, then uploaded with `texImage2D`: a green checker **floor**, a red **brick** wall, and a wooden **crate**. They use mipmaps (`LINEAR_MIPMAP_LINEAR`) and `REPEAT` wrapping so they tile. No image files are needed.

### Geometry

One unit-cube mesh (36 vertices with normals and texture coordinates) is reused for the floor, walls, pillars, crates, blocks, traps, bonus cubes and the lamp. Only the model matrix changes. Coins use a separate 28-segment flat cylinder mesh.

### Animation and physics-like effects

- Coins and time bonus cubes **spin and bob** (sine wave).
- Red blocks **slide** back and forth: `position = amp * sin(time * speed + phase)`.
- The **light orbits** the arena, so highlights and shading move.
- Danger tiles **pulse** (glow only; they are always dangerous).
- The player has **jump physics**: gravity 20, jump speed 8.
- All animation and movement use the frame time `dt`, so speed does not depend on the computer's frame rate.

### Collision

- **Walls, pillars, crates:** the player is a circle (radius 0.3) tested against each object's top-down rectangle. X and Z are moved separately, so you slide along walls.
- **Blocks and traps:** rectangle overlap tests in `update()`. Your feet must be above the block's height (or 0.3 for traps) to be safe.
- **Coins and bonuses:** distance check (0.8).

## Requirements checklist

| Requirement | Where |
|---|---|
| Real-time 3D environment with geometric objects | Cube and cylinder meshes, `buildCube()` / `buildCoin()` in `game.js`; runs through `requestAnimationFrame` (typically 60 FPS) |
| Dynamic user-controlled camera | First-person camera, `mat4LookAt()`, driven by `input.js` |
| Model / view / projection, translate / scale / rotate | `modelMatrix()`, `mat4LookAt()`, `mat4Perspective()`, `mat4Translate()`, `mat4Scale()`, `mat4RotateY()` in `math.js` |
| At least one light with diffuse / specular / Phong | Phong point light in the fragment shader (`index.html`) |
| At least two textured objects or distinct materials | Three textures plus gold, red, blue and emissive materials |
| At least three input types and one animated element | Keyboard movement, mouse look, jump, collect on touch, restart; many animated elements (see above) |
| Clear game objective | Collect 10 coins before the 75 s timer ends; win and Game Over screens |

## Customising the game

All the numbers below are near the top of `game.js` (the scene section).

| What | Variable |
|---|---|
| Time limit (seconds) | `TIME_LIMIT` |
| Seconds a blue cube gives back | `BONUS_SECONDS` |
| Sliding blocks: lane, range, speed | `hazards` list (`axis`, `fixed`, `amp`, `speed`, `phase`) |
| Floor traps: position and size | `traps` list |
| Blue time cubes: position | `bonuses` list |
| Coin positions | `coinSpots` in `buildScene()` |
| Player speed / jump | `speed` and `player.vy` in `update()` |

Coordinates: the arena spans -12 to +12 on both X and Z, Y is up, and the player starts at (0, 10) facing the far wall.

## Known limitations

- The game is drawn at a fixed size of 960x540, so it does not grow with the browser window.
- Collision is 2D (top-down): you can jump over things, but not stand on top of crates.
- Textures are generated with a small random speckle, so they look slightly different on each load.


