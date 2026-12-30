# Design Specification: Happy Birthday Khánh Ly — 3D Chibi Anime Lofi Beach Celebration

- **Date:** 2026-12-30
- **Status:** Updated with Candle-Blowing & Fireworks Feature (awaiting final go-ahead)
- **Workspace:** `d:\Downloads\chucmungsinhnhatkhanhly`
- **Reference Visuals:** Two user-uploaded Chibi Anime Lofi beach birthday illustrations — (1) daytime beach party baseline and (2) candle-celebration finale with colorful stage cold-spark fountains arranged in a curved arc around the plaza, confetti ribbons, and chibi girl clasping her hands in joy. Exact palette swatches, lighting, particle styles, and proportions are locked directly in Sections 5–9 below.

---

## 1. Intent & Why

Transform an existing monolithic 6,954-line twilight garden HTML page (`index.html`, *Enchanted Birthday Garden*) into a modern 2026, modular, ultra-smooth 3D web birthday gift for **Khánh Ly (31/12/2026)**.

The site is meant to be shared as a web link (opened on both desktop browsers and mobile/in-app browsers such as Safari iOS, Chrome Android, Zalo, and Messenger). Stepping into the page should immediately immerse the visitor in a bright, warm, relaxing **Chibi Anime Lofi coastal birthday party** where they can freely stroll, jump, and orbit the camera with **Steam-quality indie 3D responsiveness** while listening to the birthday song and gentle ocean waves.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Professional 2026 Modular Codebase:** Replace the single-file `index.html` with a clean, typed **Vite + TypeScript + React Three Fiber (R3F) + Drei + Tailwind CSS** directory architecture; archive the original garden page to `legacy/index-garden.html` (excluded from builds).
2. **100% Accurate Personalization:** Remove every leftover from the previous template (`Hong Nguyen`, `06-12-2026`, `Enchanted Birthday Garden`, cake age topper `"16"` & 16-candle age reference, seed `16052026`, unaccented `Khanh Ly`, broken root image paths). Standardize on:
   - HTML `<title>`: `Happy Birthday Khánh Ly`
   - Bamboo Arch Banner: `Happy Birthday`
   - Wooden Photo Easel Caption: `Happy Birthday` / `Khánh Ly` / `31/12/2026`
   - Birthday Cake: Cute pastel candles + golden star/heart topper (no age number `"16"`).
3. **Cozy Chibi Anime Lofi Beach Scene:** Match the charm, warmth, and composition of the attached reference illustration while simplifying complex dark-garden clutter so the frame stays readable, bright, and blazing fast on mobile.
4. **Hybrid Blender 5.3.1 + Lightweight R3F Pipeline:** Use reproducible Python scripts running headless **Blender 5.3.1** to model, texture, rig, animate, and Draco-compress Hero `.glb` assets (`chibi-khanhly.glb`, `teddy-bears.glb`, `party-props.glb`), paired with lightweight custom Three.js/GLSL shaders and instancing for the ocean, sky, palms, flowers, balloons, and particles.
5. **Steam-Grade Smooth Third-Person Gameplay:** Pure, minimal controls (Move, Jump, Orbit/Zoom) engineered underneath with acceleration/deceleration curves, coyote time, jump buffering, squash-and-stretch, animation cross-fading, analytical wall-sliding collisions, and critically-damped spring camera with high-Hz coalesced touch swipe inertia.
6. **Public Asset Utilization:** Load `public/khanhly.png` crisply on the 3D wooden photo easel (respecting its real portrait aspect ratio) and play `public/happybirthdaymusic.mp3` seamlessly alongside soft lofi ocean waves (~15% volume).
7. **Signature Candle-Blowing & Celebration Finale:** Walking close to the birthday cake (`<= 2.6 m`) reveals a refined `"Thổi nến"` pill button (also bound to `E` on desktop). Pressing it lets the chibi turn toward the cake, extinguish the flickering candles into delicate fast-fading smoke wisps, clasp her hands in joy, and trigger a ~14-second celebration combining **8 colorful stage cold-spark fountains around the plaza arc** (matching reference image #2), **realistic multi-color multi-pattern aerial fireworks** over the ocean, falling confetti ribbons, subtle camera tilt-up assist, and synthesized Web Audio celebration SFX — with replayability via `"Thắp lại nến"`.

### Non-Goals
- No welcome splash screen or blocking modal gate before entering the 3D world.
- No extra gameplay bloat (no sprint/dash buttons, no emote wheels, no pop-up wish modals, no manual day/night toggle). The only contextual action is the proximity `"Thổi nến"` / `"Thắp lại nến"` pill near the cake.
- No heavy WASM physics engines (`@react-three/rapier`) or multi-pass GPU post-processing pipelines (Bloom/SSAO/DOF) that hurt mobile load times and battery/FPS.
- No backend, user accounts, or external runtime CDN dependencies for Three.js or Draco decoders (bundle/vendor locally inside the Vite build).

### Anti-Goals (What Would Make This a Failure)
- Dropping below ~50–60 FPS or overheating mid-range mobile devices due to overdraw, unbatched meshes, or heavy post-processing.
- Breaking or showing a blank canvas inside mobile in-app webviews (Zalo/Messenger/iOS Safari) due to experimental WebGPU-only APIs.
- Clunky, floaty, or stiff third-person movement, camera clipping through the ground/table, or getting snagged on corners.
- Visual clutter or muddy/dark lighting reminiscent of the old twilight garden.
- Distorted/stretched portrait photo of Khánh Ly or missing Vietnamese diacritics (`Khánh Ly`).

---

## 3. Architectural Approaches Considered

Three modern 2026 architectures were evaluated within the `Vite + TS + R3F + Drei + Tailwind + Blender 5.3.1` stack:

| Approach | Summary | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **A. Custom Zero-GC R3F + Lightweight Cel-Lofi GLSL + Blender Draco `.glb`** | Three.js (WebGL2 rock-solid) + R3F + Drei; 3-step pastel `MeshToonMaterial` + warm rim light + selective thin inverted-hull outlines on hero models; custom GLSL ocean & sky; zero-allocation analytical physics/collision & spring camera in `useFrame`; Blender 5.3.1 headless Draco `.glb` hero assets. | Requires hand-tuned analytical colliders & spring camera, but delivers smallest bundle, instant mobile startup, 60–120 FPS stability, and universal mobile webview compatibility. | **Selected by user** |
| **B. R3F + Rapier Physics (WASM) + Post-Processing (Bloom/Outline)** | Adds `@react-three/rapier` rigid-body controller and `@react-three/postprocessing` Bloom + Selective Outline. | Slightly richer desktop bloom, but adds ~2–3 MB WASM load overhead and multi-pass GPU cost that drops mid-range phones to ~30 FPS. | Rejected |
| **C. R3F + Three.js `WebGPURenderer` & TSL Node Shaders** | Uses experimental `WebGPURenderer` and Three Shading Language node graphs. | Cutting-edge, but higher compatibility risk across R3F/Drei + iOS Safari and Zalo/Messenger in-app browsers. | Rejected |

---

## 4. Directory & Project Structure

```text
chucmungsinhnhatkhanhly/
├── docs/
│   └── superpowers/
│       └── specs/
│           └── 2026-12-30-beach-birthday-chibi-design.md
├── legacy/
│   └── index-garden.html                 # Archived original 6,954-line garden HTML (excluded from build)
├── public/
│   ├── khanhly.png                       # Real portrait photo of Khánh Ly (JPEG bytes with .png extension)
│   ├── happybirthdaymusic.mp3            # Background birthday music track (2.2 MB)
│   ├── draco/                            # Locally vendored Draco decoders (copied from three/examples/jsm/libs/draco/gltf/)
│   └── models/                           # Generated by Blender 5.3.1 scripts (Draco-compressed .glb)
│       ├── chibi-khanhly.glb             # Rigged & animated chibi character (Idle, Walk, Jump)
│       ├── teddy-bears.glb               # 3 seated pastel chibi teddy bears (Pink, Cream, Blue)
│       └── party-props.glb               # Table + cake (no "16") + treats + easel + gift boxes
├── scripts/
│   └── blender/
│       ├── common.py                     # Shared Blender 5.3.1 helpers (smooth shading, palette, Draco glTF export)
│       ├── build_chibi_character.py      # Generates & rigs chibi-khanhly.glb + anime face texture + Idle/Walk/Jump
│       ├── build_teddy_bears.py          # Generates teddy-bears.glb
│       ├── build_party_props.py          # Generates party-props.glb
│       └── build_all.py                  # Runs all Blender generators sequentially
├── src/
│   ├── main.tsx                          # React entry point
│   ├── App.tsx                           # Root layout: full-bleed <Canvas> + minimal lofi HUD
│   ├── index.css                         # Tailwind v4 imports + touch/viewport locks + lofi glass styles
│   ├── config/
│   │   ├── birthday.ts                   # Single source of truth: "Khánh Ly", "31/12/2026", palette, layout constants
│   │   └── performance.ts                # Device tier detection (mobile/desktop), DPR bounds, shadow map sizing
│   ├── audio/
│   │   └── AudioManager.ts               # Plays /happybirthdaymusic.mp3 + soft ocean surf (~15%) + procedural blow/spark/firework SFX
│   ├── shaders/
│   │   ├── toonMaterial.ts               # 3-step lofi pastel MeshToonMaterial + rim light + selective outline helper
│   │   ├── oceanShader.ts                # Stylized anime ocean waves, turquoise gradient, shoreline foam & sparkles
│   │   ├── skyShader.ts                  # Bright coastal anime daytime sky dome + warm sun glow
│   │   └── foliageWind.ts                # Lightweight vertex-wind material patch for palms & coastal flora
│   ├── systems/
│   │   ├── input.ts                      # Unified zero-GC input store (Keyboard + Virtual Joystick + Jump + E key + Camera Drag/Pinch)
│   │   ├── celebration.ts                # Celebration state store ('lit' | 'blowing' | 'celebrating' | 'extinguished'), proximity & timeline
│   │   ├── terrain.ts                    # Analytical heightfield getGroundHeight(x, z) + surface type ('plaza' | 'sand' | 'water_edge')
│   │   ├── collision.ts                  # Analytical circle/AABB colliders + playable beach boundary + smooth wall sliding
│   │   ├── movement.ts                   # Steam-smooth locomotion (accel/decel, coyote time, jump buffer, squash/stretch)
│   │   └── camera.ts                     # Critically-damped spring follow, coalesced orbit inertia, obstacle pull-in & firework tilt assist
│   ├── scene/
│   │   ├── BeachBirthdayScene.tsx        # Main 3D scene root (lighting, fog, world groups, player, celebration & camera rig)
│   │   ├── SkyAndOcean.tsx               # Sky dome, fluffy stylized clouds, distant green hills, sailboats, animated ocean
│   │   ├── CoastalPlaza.tsx              # Circular cobblestone plaza, walkable sandy beach slope, perimeter stones & lanterns
│   │   ├── TropicalFlora.tsx             # Swaying instanced/grouped palm trees, pink hibiscus bushes & pink pampas plumes
│   │   ├── PartyStage.tsx                # Bamboo wooden arch, warm fairy lights, pink "Happy Birthday" banner, balloons, hero GLBs & candles
│   │   ├── CandleSmoke.tsx               # Delicate wispy fast-fading smoke curls rising from extinguished candle wicks
│   │   ├── ColdSparkFountains.tsx        # 8 stage cold-spark machines in curved plaza arc shooting colorful glitter spark plumes
│   │   ├── FireworksShow.tsx             # Realistic multi-color, multi-pattern aerial fireworks (Chrysanthemum, Willow, Peony, Heart, Crackle) + confetti
│   │   ├── PhotoEaselDisplay.tsx         # High-res framed khanhly.png photo + crisp Vietnamese canvas caption on the easel
│   │   ├── AmbientParticles.tsx          # Gentle drifting flower petals + subtle footstep/landing sand & dust puffs
│   │   └── ChibiPlayer.tsx               # Loads chibi-khanhly.glb, drives Idle/Walk/Jump/Celebrate cross-fades + movement + blob shadow
│   └── ui/
│       ├── HudOverlay.tsx                # Minimal pastel lofi HUD wrapper
│       ├── VirtualJoystick.tsx           # Pastel glassmorphic joystick (visible on desktop & mobile, zero-reflow)
│       ├── JumpButton.tsx                # Pastel circular jump button (visible on desktop & mobile)
│       ├── CandleActionButton.tsx        # Refined bottom-center contextual "Thổi nến" / "Thắp lại nến" glass pill (fade/slide on proximity)
│       ├── MusicToggle.tsx               # Single unobtrusive top-right audio toggle icon (controls music + ocean + celebration SFX)
│       └── PerfDebugHud.tsx              # Opt-in ?debug overlay (FPS, frame ms, draw calls, triangles, DPR)
├── index.html                            # Clean Vite root HTML (<title>Happy Birthday Khánh Ly</title>)
├── package.json                          # Scripts: dev, build, preview, build:models, typecheck
├── tsconfig.json                         # Strict TypeScript config
└── vite.config.ts                        # Vite + React + Tailwind v4 config
```

---

## 5. World Design & Spatial Layout

### Coordinate System, Art-Direction Swatches & Composition
- **Units:** 1 Three.js unit = 1 meter. `+Y` up, `-Z` faces directly out toward the ocean horizon (matching the reference image camera composition).
- **Locked Lofi Coastal Pastel Palette (extracted from reference visual):**
  - Sky Zenith / Horizon: `#4aa3e8` → `#bce9ff` → warm sunlit mist `#fff5df`
  - Sun Disc & Warm Key Light: `#fff8dc` (upper-right sky azimuth `~+28°`, elevation `~38°`)
  - Ocean Deep / Shallow Turquoise / Wave Foam: `#218bc9` → `#4fd0d3` → `#f5feff`
  - Beach Sand (Dry / Wet Shoreline): `#f5dfb6` → `#dcb888`
  - Cobblestone Plaza Warm Stones / Grout: `#d9c5ae`, `#c9b098`, `#e7d7c2` / `#9c8572`
  - Bamboo Arch & Easel Warm Wood: `#a97449` / `#7d5232`
  - Pink Banner & Ribbons: `#eb8aa2` with cream-white text `#fffdf8` & pastel bunting `#fbd5dc`, `#fde7b2`, `#cde8fb`
  - Giant Teddy Bears: Pastel Pink `#f4a8bc`, Warm Cream `#f2d7b4`, Pastel Sky-Blue `#9ecdf0` (cream snouts/paws `#fff3e2`)
  - Coastal Hibiscus & Pampas Plumes: `#f07c98`, `#f5a6b8`, `#f7c582`, foliage `#4f9458` / `#6eb464`
  - Chibi Character: Hair `#3a2522`, Hair Ribbon & Dress `#a8283a`, Collar/Socks `#fffaf5`, Skin `#ffe3d0`, Mary Janes `#2b2124`, Thin Toon Outline `#4a2c2a`
- **Initial Spawn & Sightline *(Builder/Author Proposal — marked for confirmation)*:**
  - Player spawns at `(0, 0, 2.8)`, initially facing **`+Z` (`yaw = 0`, smiling joyfully toward the camera like the reference illustration)** so Khánh Ly immediately sees the chibi character's cute face and red hair ribbon on frame 1; the moment the player gives any movement input, the character smoothly turns toward the camera-relative travel direction.
  - Camera starts behind `+Z` looking toward `-Z` past the chibi character straight at the birthday table, 3 teddy bears, pink banner, wooden photo easel, and sparkling ocean.
  - **Aspect-Adaptive Mobile Portrait Framing *(Builder/Author Proposal — marked for confirmation)*:** To ensure Khánh Ly's photo easel is never cropped off-screen on portrait smartphones (iOS Safari, Chrome, Zalo, Messenger), the stage cluster is composed compactly (`easel at x = +2.35`) AND `camera.ts` gently adapts default distance/FOV by viewport aspect ratio:
    - Landscape (`aspect >= 1.2`): `fov = 46°`, `defaultDist = 5.2 m`, `pitch = 0.24 rad`, look target `(0, 1.05, 0)`.
    - Portrait (`aspect < 0.85`): `fov = 54°`, `defaultDist = 6.8 m`, `pitch = 0.24 rad`, look target `(0, 1.15, -0.4)` — keeping the chibi clearly above the bottom touch controls while fitting the cake, all 3 bears, pink banner, AND the photo easel on frame 1!
    - Intermediate aspects linearly interpolate smoothly between these values.

### Zones, 360° World Continuity & Dimensions
1. **Circular Cobblestone Plaza (`center = (0, 0, 0)`, `radius = 6.8 m`, `y = 0`):**
   - Warm sandy-beige hand-painted radial cobblestone canvas texture (`MeshToonMaterial`, crisp painted grout lines, zero harsh dark noise).
   - Low flush beveled stone edging (`height = 0.04 m`, purely visual — **not** a collision wall) so the player can seamlessly stroll or jump off the cobblestone onto the surrounding sandy beach in any open direction.
   - Two warm golden low lanterns flanking the front foreground edges of the plaza (`x = ±2.45, z = +5.6`) mirroring the reference illustration.
2. **360° Tropical Beach Peninsula / Island Cove *(Builder/Author Proposal — marked for confirmation)*:**
   - So rotating the camera a full 360° never reveals a void or hard cutoff, the plaza sits atop a cozy **sunny circular coastal sandbar / cove** surrounded 360° by the anime ocean (`r = 160 m`, `y = -0.48`):
     - **Analytical Heightfield (`terrain.ts`):** Flat `y = 0` inside `r <= 6.8 m` (cobblestone plaza). Outside `r > 6.8 m`, smoothly slopes downward via a gentle cosine ramp (`smoothstep` from `r = 6.8` to `r = 14.5`) down to `y = -0.52` at the shallow turquoise water edge.
     - **Ocean-Facing Arc (`-Z`, open vista):** Wide open sandy beach stretching down to the lapping animated white shoreline foam (`z ≈ -13.5`) with unobstructed views of the turquoise sea, distant soft-green curved coastal headlands on the far left/right (`r ≈ 75–95 m`), and 2–3 tiny white sailboats bobbing on the horizon.
     - **Side & Rear Arcs (`±X` and `+Z` behind spawn):** Gentle warm sandy beach rim (`r = 6.8–14.5 m`) framed gracefully by spaced palm trees and low coastal hibiscus/pampas flower beds outside `r = 9.5–13.0 m` (leaving the spawn camera zone around `(0, 2.4, 8–10)` completely unobstructed with zero hedge clipping!).
     - **Playable Perimeter (`collision.ts`):** Smooth radial clamp at `r <= 13.8 m` (just at ankle-deep shallow water foam around the cove, valid both on ground and mid-jump), so the visitor can walk all the way down onto the wet sand along the water's edge without ever falling off the world.
3. **Animated Anime Ocean (`y = -0.48`, extending 360° to `r = 160 m`):**
   - Custom GLSL shader (`oceanShader.ts`): pastel turquoise shallows (`#4fd0d3`) near `r = 13–24 m` blending into vibrant cerulean azure (`#218bc9`) and soft horizon sky haze (`#bce9ff`); stylized horizontal anime sun-glitter ribbons; soft animated white foam rings washing rhythmically onto the wet sand around the cove perimeter.
   - Distant soft-green curved coastal headlands/hills on the far left and right horizon + 2–3 tiny white triangular sailboats gently bobbing on the water.
4. **Focal Party Stage (Compact Tableau centered around `z = -1.2` to `-3.3`):**
   - **Bamboo / Rustic Timber Arch** (`width = 4.6 m` from `x = -2.3` to `+2.3`, `height = 3.2 m`, at `z = -3.2`): Crossed wooden posts lashed with warm rope, strung with glowing pastel-gold fairy light bulbs, holding the gently swaying **pink fabric banner** (`Happy Birthday` in clean joyful script/serif with pastel bunting triangles & sparkles).
   - **Three Giant Seated Chibi Teddy Bears (`teddy-bears.glb`, at `z = -2.55`):**
     - Left (`x = -1.35`): Pastel Pink bear (`~1.25 m` seated height) with pink neck bow.
     - Center (`x = 0`, larger centerpiece `~1.50 m` seated height): Warm Cream bear with cream-gold neck bow.
     - Right (`x = +1.35`): Pastel Sky-Blue bear (`~1.25 m` seated height) with blue neck bow.
   - **Birthday Table & Cake (`party-props.glb`, at `(0, 0, -1.35)`):**
     - Wooden table (`width ≈ 2.0 m, depth ≈ 0.95 m, height ≈ 0.72 m`) draped with a soft ivory/white cloth.
     - Centerpiece 2-tier pastel birthday cake with creamy frosting drips, 8–10 colorful pastel candles (gently flickering instanced flames), and cute golden star/heart topper (**NO `"16"`**).
     - Surrounded by neatly arranged cupcakes, fruit tarts, and pastel drinks.
   - **Pastel Balloons & Wrapped Gift Boxes:**
     - Two cheerful clusters of floating pastel balloons (pink, peach, butter-yellow, lavender, sky-blue, cream) tied with gentle swaying strings on both sides of the stage (`x ≈ -2.1, z ≈ -1.6` and `x ≈ +1.9, z ≈ -2.5`).
     - Stacks of pastel wrapped gift boxes with bows nestled around the left and right edges of the table and beneath the easel.
   - **Wooden Artist Easel (`x = +2.35, z = -1.15`, angled `~26°` inward toward `(0, 0, 3.5)`):**
     - Sturdy rustic wooden A-frame easel from `party-props.glb` (`height ≈ 1.85 m`).
     - Displays `public/khanhly.png` at full sharp aspect-ratio-correct fidelity inside a warm cream mat frame (zero stretching/cropping of her face or fan) with crisp Vietnamese typography underneath:
       - `Happy Birthday`
       - **`Khánh Ly`**
       - `31/12/2026`
       - Uses Google Fonts (`Nunito` / `Quicksand` / `Playfair Display` with full `vietnamese` subset) preloaded cleanly before finalizing canvas text so diacritics render sharply without fallback flicker.
5. **Coastal Framing Foliage (`TropicalFlora.tsx`):**
   - **Palm Trees (6–8 trees framing left & right arcs, keeping center ocean view completely open):** Curved segmented trunks, coconuts tucked under the crown, lush arching palm fronds animated gently with a lightweight vertex wind shader.
   - **Coastal Flower Borders:** Instanced clusters of soft pink hibiscus blossoms, fluffy pink/coral pampas grass plumes, and fresh tropical green leaves hugging the outer cobblestone rim (referencing the foreground corners of the illustration while staying low-draw-call via `InstancedMesh`).
6. **Sky & Lighting (`Soft Anime Cel-Lofi`):**
   - Bright sunny coastal sky dome (`skyShader.ts`) transitioning from sky blue (`#56a9ec`) at zenith to pastel sunlit cyan-cream (`#d8f3ff` / `#fff6e3`) near the horizon, with a soft warm glowing sun disc in the upper right sky (matching the reference image).
   - Fluffy stylized low-poly/billboard cumulus clouds drifting slowly across the horizon.
   - **Lighting setup:**
     - 1 warm key `DirectionalLight` from upper-right sun position (`#fff6e3`, intensity ~1.8) casting a clean single-cascade soft shadow map (`1024x1024` mobile / `2048x2048` desktop) covering the plaza (`[-14, 14]`).
     - 1 bright `HemisphereLight` (sky `#b8e8ff`, warm sand bounce `#f7d8b5`, intensity ~1.1) so shadows stay soft, luminous, and anime-pastel — never harsh black.
     - Subtle distance fog matching the horizon (`Fog` starting at `55 m` to `155 m`, `#cbeeff`) to melt the distant ocean horizon seamlessly into the sky.

---

## 6. Hero Assets & Blender 5.3.1 Pipeline

### Pipeline Principles
- Every `.glb` asset is generated deterministically from clean Python scripts in `scripts/blender/` invoked via:
  `"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python scripts/blender/build_all.py`
- Exported as `.glb` with **Draco mesh compression** (`export_draco_mesh_compression_enable=True`) into `public/models/`.
- Draco WASM/JS decoders are vendored into `public/draco/` from `node_modules/three/examples/jsm/libs/draco/gltf/` during setup/build so `useGLTF(..., '/draco/')` works offline and on restricted networks with zero CDN dependency.
- Total compressed `.glb` payload target: **< 1.5 MB combined** across all 3 files.

### Asset 1: `public/models/chibi-khanhly.glb` (Playable Chibi Character)
- **Proportions:** Classic adorable **~2.5-head chibi anime ratio**, total height `~1.18 m` (big expressive head ~0.46 m, cute petite torso/A-line dress, rounded chibi limbs).
- **Design Details (per user choice):**
  - **Head & Face:** Soft rounded chibi head with clean front UV patch textured with a high-res (1024×1024) hand-crafted anime chibi face: large glossy warm dark-brown eyes with dual star/circle catchlights, curved soft lashes & eyebrows, warm rosy cheek blush, tiny cute nose dot, joyful open chibi smile.
  - **Hair:** Shoulder-length dark-brown hair (`#3a2522`) with voluminous rounded crown, airy wispy forehead bangs clearing the eyes, face-framing side locks, gentle outward flip at the tips, AND a **cute crimson-red ribbon bow pinned on the side/back of her hair** (subtle personal nod to `khanhly.png`).
  - **Outfit:** Crimson/burgundy collared A-line dress (`#a8283a`) with neat white Peter-Pan collar & tiny white center buttons/trim, puffed short sleeves, white ankle/crew socks, and cute glossy dark Mary Jane shoes with strap.
- **Armature & Animations (glTF NLA Tracks):**
  - Clean lightweight bone hierarchy (~14–18 bones: `Root`, `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `HairRibbon`, `HairBack`, `ArmL/R`, `ForearmL/R`, `LegL/R`, `FootL/R`).
  - **4 exported looping/action clips:**
    1. `Idle`: Gentle breathing bob, subtle cheerful sway, soft hair/ribbon flutter.
    2. `Walk`: Bouncy, upbeat chibi stride with lively opposite arm swing, cute hip bounce, and trailing hair/ribbon sway.
    3. `Jump`: Expressive cheerful mid-air pose (knees lightly tucked/staggered, arms raised joyfully, hair & ribbon lifted upward).
    4. `Celebrate`: Joyful hands-clasped-at-chest pose with excited gentle bounce & happy head tilt (mirroring reference image #2 when candles are blown out and fireworks erupt!).
- **In-Engine Styling:** On load in `ChibiPlayer.tsx`, meshes receive the unified 3-step `MeshToonMaterial` (preserving base colors & the high-res anime face texture) plus a crisp thin warm-brown (`#4a2c2a`) inverted-hull outline (`BackSide`, subtle extrusion) so the character pops off the sunny beach like an anime cel illustration!

### Asset 2: `public/models/teddy-bears.glb`
- Three plump, huggable chibi teddy bears (`Pink`, `Cream` centerpiece, `Pastel Blue`) seated cleanly with rounded heads, inner ear pads, soft oval cream muzzles, button eyes & noses, stitched smiles, stubby arms, outstretched feet with paw pads, and sculpted ribbon bows at their necks.
- Rendered with soft pastel `MeshToonMaterial` + thin warm-brown inverted-hull outline.

### Asset 3: `public/models/party-props.glb`
- **Banquet Table:** Rustic light-wood legs + softly draped white tablecloth mesh.
- **Birthday Cake:** 2-tier cream cake with pastel pink icing drips, berry/pearl sprinkles, golden star topper (**no `"16"`**), and 8–10 pastel candle stubs (separate flame anchors so R3F renders animated instanced glowing flames cleanly).
- **Table Treats:** Cute chibi cupcakes, macaron plates, and pastel drink glasses.
- **Wooden Artist Easel:** A-frame tripod easel with ledge and wooden picture frame backing (matching the exact UV/anchor spot where `PhotoEaselDisplay.tsx` mounts the crisp photo + Vietnamese text plane).
- **Wrapped Gift Boxes:** 3–4 modular gift box shapes with criss-cross ribbons and top bows (reused/tinted cleanly around the plaza).

---

## 7. Soft Anime Cel-Lofi Shader & Visual Strategy

- **3-Step Pastel Toon Gradient (`toonMaterial.ts`):** A `NearestFilter` 3-texel `DataTexture` (`[145, 215, 255]` luminance steps) applied to `MeshToonMaterial` so shadows stay luminous pastel rather than dark muddy gray, plus a lightweight `onBeforeCompile` warm sunlit fresnel rim highlight (`#fff4cc` subtle edge glow).
- **Selective Thin Anime Outlines:** Applied **only** to Hero characters/bears (via cloned `BackSide` geometry extruded slightly along smoothed normals in dark warm espresso `#4a2c2a`), avoiding outline clutter on sand, grass, palms, or distant props.
- **Color Management:** `THREE.SRGBColorSpace` + `THREE.ACESFilmicToneMapping` (tuned exposure `~1.05`) or `THREE.AgXToneMapping` with canvas textures (`khanhly.png`, banner, easel text) configured appropriately so colors stay vibrant and faithful to the original photo without washout.
- **Soft Character Grounding:** Dedicated soft circular blob shadow mesh right below the chibi character's feet (scaling & fading smoothly with jump height `player.y`) so jump height is immediately readable even on low-end mobile devices with reduced shadow resolution.

---

## 8. Steam-Smooth Third-Person Gameplay & Controls

### Controls (Desktop & Mobile — Pure & Minimal)
- **Move:** `WASD` / `Arrow Keys` (desktop) + **Pastel Lofi Virtual Joystick** (bottom-left, visible on **both desktop and mobile** for continuity with the original app, slightly more compact & translucent on desktop).
- **Jump:** `Space` (desktop) + **Pastel Circular Jump Button** (bottom-right, visible on **both desktop and mobile**, multi-touch independent from joystick & camera swipe).
- **Orbit Camera:** Left/Right mouse drag (desktop) or single-finger drag anywhere on the canvas (mobile), using `getCoalescedEvents()` when available for ultra-silky 90Hz/120Hz touch precision.
- **Zoom:** Mouse wheel (desktop) or two-finger pinch (mobile), smoothly clamped between `2.8 m` and `9.5 m`.

### Feel Engineering (Zero-GC in `useFrame`)
1. **Smooth Locomotion (`movement.ts`):**
   - Camera-relative 2D movement vector with analog joystick magnitude support (gentle stroll at low deflection, joyful trot at full deflection; max speed `~4.4 m/s`).
   - Exponential acceleration (`accel ~14`) and snappy deceleration (`decel ~16`) so starting and stopping feel weighted and fluid rather than instant/robotic.
   - Smooth shortest-angle yaw interpolation (`1 - exp(-dt * 14)`) with subtle visual turn banking (`±6°` roll into turns).
   - Automatic animation state machine (`Idle` ↔ `Walk` ↔ `Jump`) using `AnimationAction.crossFadeTo(..., 0.16)` with walk animation speed scaled proportionally to ground velocity (zero foot sliding!).
2. **Crisp Platformer Jump (`movement.ts`):**
   - **Coyote time:** `100 ms` grace window after stepping off any slope/ledge.
   - **Jump buffering:** `120 ms` pre-landing buffer so pressing Jump slightly before touching the ground immediately triggers the next hop smoothly.
   - **Asymmetric gravity curve:** Snappy ascent (`jumpVel ≈ 5.6 m/s`, `gravity ≈ -18.5 m/s²`), slightly brisker descent (`fallMultiplier = 1.32`) for tight, non-floaty feel.
   - **Squash & Stretch:** Spring-damped scale pulse on takeoff (`(0.90, 1.14, 0.90)`) and landing (`(1.12, 0.86, 1.12)`), plus tiny pastel sand/dust puffs spawned from a pooled `InstancedMesh` at the character's feet.
3. **Analytical Terrain & Sliding Collisions (`terrain.ts`, `collision.ts`):**
   - `getGroundHeight(x, z)` returns exact smooth elevation: flat `0.0` on cobblestone plaza (`r <= 6.8 m`), gentle cosine ramp down to `-0.52` across the surrounding sandy beach (`r = 6.8–14.5 m`).
   - Circle-vs-circle (palm trunks, lanterns, arch posts, beach outer perimeter) and circle-vs-OBB/AABB (table, bears, easel, gift clusters) resolved iteratively (2 passes) so the character slides smoothly along edges with zero jitter or corner snagging.
4. **Spring-Arm Third-Person Camera (`camera.ts`):**
   - Independent critically-damped follow target (`playerPos + (0, 0.95, 0)`) and direct responsive orbit damping (`isDragging ? 32 : 16`) so swipes have zero double-lag.
   - Touch/mouse flick inertia with smooth exponential decay (`exp(-dt * 7.5)`), immediately cancelled if the user holds still before releasing.
   - **Collision & Ground Avoidance:** Camera pitch clamped (`0.08` to `1.05 rad`), minimum ground clearance `getGroundHeight(camX, camZ) + 0.45`, and gentle distance pull-in if a collider blocks the sightline between camera and player.

---

## 9. Signature Feature: Candle-Blowing, Cold-Spark Fountains & Realistic Fireworks

### 9.1 State Machine & Replay Lifecycle (`src/systems/celebration.ts`)
- States: `lit` → `blowing` (`0.0–0.60 s`) → `celebrating` (`0.60–14.5 s`) → `extinguished`.
- **Proximity Trigger:** Checks planar distance between `playerPos` and the birthday cake `(0, -1.35)`. When `dist <= 2.6 m`:
  - In `lit` state: displays the refined bottom-center glass pill **`Thổi nến`** (candle icon + label, plus subtle `E` shortcut badge on non-touch desktop).
  - In `extinguished` state: displays the same refined pill as **`Thắp lại nến`** (sparkle icon) so Khánh Ly can seamlessly re-light the candles and replay the entire show as many times as she wishes.
  - Hidden smoothly during `blowing` and `celebrating`, or whenever the player walks beyond `2.8 m` (slight hysteresis prevents flicker at the boundary).

### 9.2 Candle Extinguish & Delicate Wispy Smoke (`CandleSmoke.tsx`)
- Pressing `"Thổi nến"` (or `E`):
  1. The chibi character smoothly turns toward the birthday cake (unless the player immediately walks away), plays a brief gentle lean-in puff, then smoothly transitions into the joyful **`Celebrate`** animation (hands clasped happily at chest, matching reference image #2) while the player remains free to move/jump at any time.
  2. All candle flames shrink & fade out gracefully over `0.22 s`.
  3. **Delicate Candle Smoke:** From each candle wick tip, 3–4 soft translucent cream-white wispy smoke puffs (`Additive`/`NormalBlending` radial soft-blur sprite, tiny radius `0.035–0.085 m`) curl gently upward with subtle sinusoidal breeze drift and **dissolve completely within `1.3–1.6 s`** so the effect feels ethereal, light, and clean.

### 9.3 Stage Cold-Spark Fountains (`ColdSparkFountains.tsx`)
- Mirrors reference image #2: **8 sleek dark-charcoal miniature stage spark machines** (`~0.24 × 0.30 × 0.24 m` with brushed metallic top nozzle) positioned neatly in a symmetrical curved arc along the cobblestone rim and behind the bamboo arch (non-blocking at the edges, included as tiny circle colliders):
  1. Far-left plaza rim (`x = -4.5, z = +1.0`): **Violet-Purple** (`#c26bff`)
  2. Mid-left plaza rim (`x = -3.7, z = -0.7`): **Magenta Pink** (`#ff5ec4`)
  3. Rear-left plaza rim (`x = -2.9, z = -2.3`): **Ice Cyan** (`#4de6ff`)
  4. Left-center behind arch (`x = -1.1, z = -3.7`): **Warm Gold** (`#ffd452`)
  5. Right-center behind arch (`x = +1.1, z = -3.7`): **Coral Peach-Orange** (`#ff8458`)
  6. Rear-right behind easel (`x = +2.9, z = -2.3`): **Golden Yellow** (`#ffe066`)
  7. Mid-right plaza rim (`x = +3.7, z = -0.7`): **Emerald Mint** (`#4ef289`)
  8. Far-right plaza rim (`x = +4.5, z = +1.0`): **Flame Red-Orange** (`#ff5e3a`)
- **Daytime-Visible Visual Architecture:** Because the sunny pastel sky stays bright (matching reference image #2), each fountain combines:
  - A soft luminous tapered core column (custom additive vertical gradient shader with bright white core + vivid color rim so it reads crisply against bright blue sky).
  - A pooled GPU-lightweight stream of bright upward glittering spark streaks (`InstancedMesh` stretched slivers + point glints) shooting `~3.2–4.4 m` skyward with subtle gravity curve and sparkling flickers.
- **Choreography:** Ignites at `t = 0.55 s` in a fast center-outward/wave ripple, sustains vibrant plumes through `t = 12.5 s`, pulses higher during the grand finale (`t = 11.0–13.0 s`), then tapers cleanly down to zero by `t = 13.8 s`.

### 9.4 Realistic Multi-Color, Multi-Pattern Aerial Fireworks & Confetti (`FireworksShow.tsx`)
- Launches realistic firework shells over the ocean vista (`x ∈ [-13, +13]`, `z ∈ [-18, -32]`, burst altitude `y ∈ [8.5, 19.5]`) across the ~14-second show (single dramatic opening shells → rhythmic multi-color volleys → 4-shell synchronized grand finale at `t = 11.2–13.2 s`).
- **5 Distinct Realistic Burst Patterns** (all zero-GC pre-allocated typed arrays in a single pooled custom-shader `Points` + glowing streak `InstancedMesh` system so draw calls stay `<= 4` even during the grand finale!):
  1. **Chrysanthemum (Hoa cúc):** Dense radial spherical burst with incandescent white cores, vivid saturated trails, drag deceleration, and subtle downward arc.
  2. **Willow (Liễu rủ vàng kim):** Graceful slower-falling golden/champagne cascading trails with twinkling glitter tail decay.
  3. **Double Peony (Mẫu đơn 2 tầng):** Dual concentric spheres in complementary colors (e.g., magenta core + cyan-gold outer ring).
  4. **Birthday Heart / Star Shell (Trái tim / Ngôi sao):** Parametric 3D heart & 5-point star bursts oriented gently toward the plaza!
  5. **Crackle / Palm Finale (Pháo hoa bung tia nổ lách tách):** Bold bright streaks splitting into twinkling secondary crackle micro-sparks near the end of their arc.
- **Daytime Readability Technique:** Each firework particle renders a crisp **incandescent white-hot center + vivid saturated outer bloom halo** in custom GLSL (`toneMapped: false`), paired with a very subtle brief radial flash sprite at burst origin so every color (ruby red, gold, cyan, violet, coral pink, emerald, pearl white) shines realistically even against the sunny coastal blue sky.
- **Celebratory Confetti Ribbons:** A light burst of ~55 colorful pastel curling ribbons & sparkles flutters gently through the upper plaza air during the show (mirroring the upper border of reference image #2).

### 9.5 Gentle Camera Tilt-Up Assist (`camera.ts`)
- At `t = 0.55 s` (when cold sparks ignite and first shells rise), the camera smoothly eases toward a celebratory framing (`pitch` gently lowering slightly toward `0.10 rad` to look higher into the sky + `dist` easing out by `+1.1 m` to take in both the 8 cold-spark columns and aerial bursts).
- **Non-intrusive Override:** The moment the player touches/drags the canvas or scrolls/pinches, the camera assist cancels cleanly so the user ALWAYS retains effortless Steam-grade camera authority.

---

## 10. Audio & Minimal Lofi HUD

### Audio (`src/audio/AudioManager.ts`)
- **Primary Track:** Plays `/happybirthdaymusic.mp3` via HTML5 `<audio>` / Web Audio `MediaElementAudioSourceNode` (seamless loop, gentle 1.5s fade-in, master music volume `~0.65`).
- **Lofi Ocean Ambience:** Lightweight procedural Web Audio pink-noise generator routed through a slow LFO-modulated low-pass filter (`~0.14 Hz` gentle wave swell cycle, subtle volume `~15%` relative to music) to evoke a relaxing coastal breeze without adding extra audio files.
- **Procedural Celebration SFX (0 KB extra assets, balanced under music):**
  - *Candle Blow:* Soft band-passed white-noise breath puff (`~0.35 s`) triggered on `"Thổi nến"`.
  - *Cold-Spark Fountains:* Gentle high-frequency sparkling fizzle/hiss envelope matching fountain intensity (`~12 s`).
  - *Aerial Fireworks:* Subtle rising launch whistle + warm low-passed boom + crispy randomized stereo crackle pops timed directly to shell launches and bursts.
  - *Re-light Sparkle:* Tiny warm chime arpeggio when pressing `"Thắp lại nến"`.
- **Autoplay Policy Handling:**
  - Attempts immediate start on mount; if blocked by browser autoplay policy, silently arms one-shot unlock listeners on the very first `pointerdown` / `touchstart` / `keydown` anywhere (including joystick/jump/camera drag) so music starts seamlessly with zero error popups.
  - Cleanly pauses both music & ocean waves on `document.hidden` (`visibilitychange` / `pagehide`) and resumes when returning to the tab (respecting explicit user mute state).
- **Single Control:** One minimalist pastel glassmorphic circular icon button in the **top-right corner** toggles music + ocean ambience + celebration SFX together (with clear subtle visual state: animated mini wave bars when playing, muted slash icon when paused/muted).

### Minimal Lofi HUD (`src/ui/`)
- **Palette:** Warm translucent frosted cream-peach glass (`rgba(255, 248, 238, 0.35)` with soft coral-cream border and subtle drop shadow; light backdrop-blur on mobile to keep GPU compositing fast).
- **Elements:** Only 3 persistent controls + 1 refined proximity button:
  1. `VirtualJoystick` (bottom-left) — desktop & mobile, zero-reflow cached bounds, multi-touch pointer capture.
  2. `JumpButton` (bottom-right) — desktop & mobile, crisp upward arrow icon, tactile active press scale.
  3. `MusicToggle` (top-right) — single compact round toggle button.
  4. `CandleActionButton` (bottom-center, contextual) — appears with gentle fade/slide ONLY when within `<= 2.6 m` of the cake (`"Thổi nến"` when lit, `"Thắp lại nến"` after show ends; supports desktop `E` key).
- **Diagnostics:** Opt-in `?debug` query parameter mounts `PerfDebugHud` (FPS, frame time, DPR, draw calls, triangle count) without affecting normal users.

---

## 11. Performance & Compatibility Targets

- **Target Frame Rate:** Steady **60 FPS** on modern smartphones (iOS Safari, Chrome Android, in-app webviews) and **60–120 FPS** on desktop browsers — including during peak fireworks + 8 cold-spark fountains!
- **Draw Calls Target:** **< 75 draw calls** total even during peak celebration (achieved via pooled `Points` / `InstancedMesh` for sparks, fireworks, smoke, confetti, palms, flowers, balloons, candles, and consolidated Blender hero meshes).
- **Triangle Budget:** **< 80k–120k triangles** total on screen.
- **Adaptive Resolution:** Initial DPR capped smartly (`min(dpr, 2)` on desktop, `min(dpr, 1.5)` on mobile), with lightweight runtime DPR scaling if sustained frame times exceed target budget.
- **Zero Per-Frame Garbage Collection:** All `Vector3`, `Quaternion`, `Matrix4`, `Object3D` scratch instances and firework/spark particle typed buffers pre-allocated outside `useFrame`.

---

## 12. Decisions Left to the Builder

The implementation engineer has full discretion over:
- Exact polygon counts and vertex placement within the `< 120k` triangle and `< 1.5 MB` `.glb` budgets.
- Exact Tailwind CSS spacing/blur/shadow utility values and responsive `clamp()` sizes matching the pastel lofi aesthetic.
- Exact Vite manual chunk splitting configuration (`three`, `react`, `drei`).
- Exact procedural canvas texture brush strokes for cobblestones, banner bunting, and sand micro-grain.
- Exact camera default distance (`~4.8–5.4 m` desktop landscape, `~6.4–7.0 m` mobile portrait) and initial pitch (`~0.22–0.28 rad`) tuned visually during verification to frame the character, cake, 3 teddy bears, easel, and ocean horizon just like the reference image.
