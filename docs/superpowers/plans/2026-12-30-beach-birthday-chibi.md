# Happy Birthday Khánh Ly (3D Chibi Anime Lofi Beach) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the monolithic garden `index.html` into a modern 2026 modular Vite + TypeScript + React Three Fiber + Tailwind 3D Chibi Anime Lofi beach birthday celebration for **Khánh Ly (31/12/2026)**, featuring Blender 5.3.1 Draco `.glb` hero models, Steam-smooth third-person movement/jump/camera, `/happybirthdaymusic.mp3` + lofi ocean audio, and a proximity `"Thổi nến"` candle-blowing finale with fast-fading wispy smoke, 8 colorful stage cold-spark fountains, and realistic multi-pattern aerial fireworks.

**Architecture:** Approach A from the approved design spec — a zero-WASM, zero-GC React Three Fiber (WebGL2 rock-solid) engine with analytical terrain/collisions/spring-camera in pure TypeScript (`src/systems/`), custom lightweight Soft Anime Cel-Lofi toon/ocean/sky/firework shaders (`src/shaders/`, `src/scene/`), locally vendored Draco decoders, and reproducible headless Blender 5.3.1 Python generators (`scripts/blender/`) producing compressed `.glb` hero assets (`chibi-khanhly.glb`, `teddy-bears.glb`, `party-props.glb`).

**Tech Stack:** Vite 6, TypeScript 5, React 19, Three.js (r17x+), `@react-three/fiber`, `@react-three/drei`, Tailwind CSS v4 (`@tailwindcss/vite`), Vitest + jsdom, Blender 5.3.1 (`bpy` + Draco glTF export), Web Audio API.

**Spec:** [docs/superpowers/specs/2026-12-30-beach-birthday-chibi-design.md](file:///d:/Downloads/chucmungsinhnhatkhanhly/docs/superpowers/specs/2026-12-30-beach-birthday-chibi-design.md)

## Global Constraints

- **Personalization exact strings:** HTML `<title>` = `Happy Birthday Khánh Ly`; bamboo arch banner = `Happy Birthday`; wooden photo easel caption = `Happy Birthday` / `Khánh Ly` / `31/12/2026`; birthday cake has pastel candles + star/heart topper with **zero `"16"`** age topper and **zero** leftover `"Hong Nguyen"`, `"06-12-2026"`, or `"Enchanted Birthday Garden"` strings anywhere in `src/` or `index.html`.
- **Archive original file:** Move old `index.html` to `legacy/index-garden.html` (excluded from Vite build & tsconfig).
- **Zero runtime external CDN for 3D engine or Draco:** Bundle Three.js via Vite and serve Draco decoders locally from `public/draco/`.
- **Public assets used directly:** Load `/khanhly.png` at true portrait aspect ratio (no stretching) on the wooden easel; play `/happybirthdaymusic.mp3` looped with gentle fade-in plus ~15% procedural ocean waves and procedural Web Audio celebration SFX under one top-right `MusicToggle`.
- **Rendering & Performance:** WebGL2 rock-solid (no experimental WebGPU-only APIs, no WASM Rapier, no multi-pass Bloom post-processing); target `< 75` draw calls at peak fireworks, `< 120k` triangles, `< 1.5 MB` combined `.glb` payload, zero per-frame allocations inside `useFrame`, DPR capped at `min(dpr, 2)` desktop / `min(dpr, 1.5)` mobile.
- **UI minimalism:** Enter 3D scene directly (no welcome modal); persistent HUD has only `VirtualJoystick` (bottom-left, desktop & mobile), `JumpButton` (bottom-right, desktop & mobile), `MusicToggle` (top-right), contextual bottom-center `CandleActionButton` (`Thổi nến` / `Thắp lại nến` within `<= 2.6 m` of cake, desktop key `E`), and opt-in `?debug` `PerfDebugHud`.
- **Blender binary:** `"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"` (headless `--background --python`, using only Blender built-in Python stdlib + `bpy`/`bmesh`/`mathutils`/`numpy`).

## Review Focus

1. **Airborne perimeter & prop escape:** Jumping toward the shoreline (`r = 13.8 m`) or cake table must remain horizontally bounded and smoothly wall-slidable regardless of altitude `y` — pinned by unit test in Task 3 (`collision.test.ts`).
2. **Rapid/duplicate `"Thổi nến"` taps & walking away mid-celebration:** Pressing `"Thổi nến"` / `E` repeatedly during `blowing`/`celebrating` must be a strict no-op (no stacked fireworks), and moving/jumping must immediately exit the `Celebrate` pose into `Walk`/`Jump` — pinned by unit tests in Task 3 (`celebration.test.ts`, `movement.test.ts`).
3. **Camera firework assist fighting user orbit input:** Any user pointer drag, touch swipe, or scroll/pinch during the celebration must immediately cancel the automatic tilt-up assist so the user never feels tug-of-war — pinned by unit test in Task 3 (`camera.test.ts`).
4. **Portrait mobile frame-1 easel cropping (`390×844`):** On portrait phones, the aspect-adaptive camera must keep Khánh Ly's easel at `(2.35, 0.9, -1.15)` inside the visible horizontal NDC bounds (`|ndcX| <= 0.92`) on frame 1 — pinned by unit test in Task 3 (`camera.test.ts`) and live viewport verification in Task 7.
5. **Mobile browser autoplay rejection & hidden-tab audio leak:** When `HTMLAudioElement.play()` rejects on load, `AudioManager` must fail silently, arm one-shot unlock listeners for the first user gesture, preserve explicit user mute across tab visibility toggles, and pause cleanly on `document.hidden === true` — pinned by unit test in Task 7 (`audioManager.test.ts`).

---

## File Responsibility Map

- `legacy/index-garden.html` — Archived original monolithic HTML.
- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/main.tsx` — Build, TypeScript, Tailwind v4, font preloads, Vitest harness.
- `public/draco/*` — Locally vendored Draco glTF decoders.
- `scripts/blender/{common.py,build_chibi_character.py,build_teddy_bears.py,build_party_props.py,build_all.py}` + `scripts/verify_glb.mjs` — Deterministic Blender 5.3.1 asset pipeline & GLB contract validator.
- `src/config/{birthday.ts,performance.ts}` — Single source of truth for names/dates/palette/coordinates and device tier/DPR budgets.
- `src/systems/{terrain.ts,collision.ts,input.ts,movement.ts,camera.ts,celebration.ts}` — Pure TypeScript, zero-GC simulation, physics, collision, camera, and celebration choreography systems (fully unit-tested).
- `src/shaders/{toonMaterial.ts,skyShader.ts,oceanShader.ts,foliageWind.ts}` — Soft Anime Cel-Lofi toon ramp/rim/outline helpers and custom GLSL environment shaders.
- `src/scene/{SkyAndOcean.tsx,CoastalPlaza.tsx,TropicalFlora.tsx,PartyStage.tsx,PhotoEaselDisplay.tsx,ChibiPlayer.tsx,CandleSmoke.tsx,ColdSparkFountains.tsx,FireworksShow.tsx,AmbientParticles.tsx,BeachBirthdayScene.tsx}` — Modular R3F 3D scene components.
- `src/audio/AudioManager.ts` — `/happybirthdaymusic.mp3` playback + procedural ocean surf + procedural candle/spark/firework SFX.
- `src/ui/{HudOverlay.tsx,VirtualJoystick.tsx,JumpButton.tsx,CandleActionButton.tsx,MusicToggle.tsx,PerfDebugHud.tsx}` + `src/App.tsx` — Minimal pastel lofi HUD & root application shell.

---

### Task 1: Project Scaffolding, Legacy Archive, Draco Vendoring & Config Foundation

**Files:**
- Move: `index.html` → `legacy/index-garden.html`
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`
- Create: `src/config/birthday.ts`, `src/config/performance.ts`
- Create: `public/draco/*` (copied from `node_modules/three/examples/jsm/libs/draco/gltf/`)
- Test: `src/config/__tests__/birthday.test.ts`

**Interfaces:**
- Produces in `src/config/birthday.ts`:
  - `BIRTHDAY_INFO`: `{ honoree: 'Khánh Ly', dateText: '31/12/2026', title: 'Happy Birthday Khánh Ly', bannerText: 'Happy Birthday', easelGreeting: 'Happy Birthday', photoUrl: '/khanhly.png', musicUrl: '/happybirthdaymusic.mp3' }`
  - `PALETTE`: frozen hex/string palette object matching Section 5 of the spec (sky, sun, ocean, sand, cobble, wood, banner, bears, flora, chibi, outline, 8 cold-spark hex colors)
  - `WORLD_LAYOUT`: `{ plazaRadius: 6.8, beachSlopeEndRadius: 14.5, playableRadius: 13.8, oceanY: -0.48, sandBottomY: -0.52, spawnPos: [0, 0, 2.8], spawnYaw: 0, tablePos: [0, 0, -1.35], cakePos: [0, 0.72, -1.35], archPos: [0, 0, -3.2], archWidth: 4.6, archHeight: 3.2, easelPos: [2.35, 0, -1.15], easelRotY: -0.45, bearPositions: [[-1.35, 0, -2.55], [0, 0, -2.55], [1.35, 0, -2.55]], sparkMachinePositions: Array<{ pos: [number, number, number]; color: string; name: string }>, candleTriggerRadius: 2.6, candleExitRadius: 2.8 }`
- Produces in `src/config/performance.ts`:
  - `export type QualityTier = 'low' | 'medium' | 'high'`
  - `export interface DeviceProfile { isMobile: boolean; isCoarsePointer: boolean; tier: QualityTier; maxDpr: number; minDpr: number; shadowMapSize: number; particleScale: number; debug: boolean }`
  - `export function detectDeviceProfile(win?: Window): DeviceProfile`

- [ ] **Step 1: Archive original garden page and scaffold Vite + TS + R3F + Tailwind v4 configuration**
  Move `index.html` to `legacy/index-garden.html`. Create `package.json` with scripts `dev`, `build`, `preview`, `typecheck`, `test`, `build:models`, and install `react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `@types/react`, `@types/react-dom`, `@types/three`, `vitest`, `jsdom`. Create `tsconfig.json` (strict, `exclude: ["legacy", "scripts"]`), `vite.config.ts` (React + Tailwind v4 + manual chunk splitting for `three` & `react` + Vitest jsdom config), clean `index.html` (`lang="vi"`, `<title>Happy Birthday Khánh Ly</title>`, Google Fonts preconnect + stylesheet for `Quicksand` & `Playfair Display` with Vietnamese subset), and `src/index.css`.

- [ ] **Step 2: Vendor Draco decoders locally into `public/draco/`**
  Copy `draco_decoder.js`, `draco_decoder.wasm`, and `draco_wasm_wrapper.js` from `node_modules/three/examples/jsm/libs/draco/gltf/` into `public/draco/`.

- [ ] **Step 3: Write failing unit test `src/config/__tests__/birthday.test.ts`**
  ```ts
  import { existsSync, readFileSync } from 'node:fs';
  import { resolve } from 'node:path';
  import { describe, expect, it } from 'vitest';
  import { BIRTHDAY_INFO, PALETTE, WORLD_LAYOUT } from '../birthday';
  import { detectDeviceProfile } from '../performance';

  describe('birthday config & project invariants', () => {
    it('uses Khánh Ly 31/12/2026 with zero legacy template strings', () => {
      expect(BIRTHDAY_INFO.honoree).toBe('Khánh Ly');
      expect(BIRTHDAY_INFO.dateText).toBe('31/12/2026');
      expect(BIRTHDAY_INFO.title).toBe('Happy Birthday Khánh Ly');
      const rootHtml = readFileSync(resolve('index.html'), 'utf8');
      expect(rootHtml).toContain('Happy Birthday Khánh Ly');
      expect(rootHtml).not.toMatch(/Hong Nguyen|06-12-2026|Enchanted Birthday Garden/i);
    });

    it('defines 8 curved cold-spark fountain machines matching the rainbow palette', () => {
      expect(WORLD_LAYOUT.sparkMachinePositions).toHaveLength(8);
      expect(WORLD_LAYOUT.plazaRadius).toBe(6.8);
      expect(WORLD_LAYOUT.playableRadius).toBe(13.8);
      expect(WORLD_LAYOUT.easelPos[0]).toBeCloseTo(2.35, 2);
      expect(PALETTE.outline).toBe('#4a2c2a');
    });

    it('vendors local Draco decoders and preserves legacy archive', () => {
      expect(existsSync(resolve('public/draco/draco_decoder.wasm'))).toBe(true);
      expect(existsSync(resolve('legacy/index-garden.html'))).toBe(true);
    });

    it('caps DPR safely for desktop vs mobile profiles', () => {
      const profile = detectDeviceProfile();
      expect(profile.maxDpr).toBeLessThanOrEqual(2);
      expect(profile.minDpr).toBeGreaterThanOrEqual(0.75);
    });
  });
  ```

- [ ] **Step 4: Run test to confirm it fails before config modules exist**
  Run: `npx vitest run src/config/__tests__/birthday.test.ts`
  Expected: FAIL (`Cannot find module '../birthday'`).

- [ ] **Step 5: Implement `src/config/birthday.ts` and `src/config/performance.ts` (plus minimal placeholder `src/main.tsx`)**
  Implement exact constants, color swatches, 8 spark machine arc coordinates from Spec Section 5 & 9.3, and device-profile detection honoring `?quality=low|medium|high` and `?debug`.

- [ ] **Step 6: Verify tests & typecheck pass**
  Run: `npx vitest run src/config/__tests__/birthday.test.ts && npm run typecheck`
  Expected: PASS (4/4 tests, 0 TS errors).

---

### Task 2: Blender 5.3.1 Headless Hero Asset Pipeline (`chibi-khanhly.glb`, `teddy-bears.glb`, `party-props.glb`)

**Files:**
- Create: `scripts/blender/common.py`
- Create: `scripts/blender/build_chibi_character.py`
- Create: `scripts/blender/build_teddy_bears.py`
- Create: `scripts/blender/build_party_props.py`
- Create: `scripts/blender/build_all.py`
- Create: `scripts/verify_glb.mjs`
- Output: `public/models/chibi-khanhly.glb`, `public/models/teddy-bears.glb`, `public/models/party-props.glb`

**Interfaces:**
- Produces `public/models/chibi-khanhly.glb`:
  - Total height `~1.18 m` (~2.5-head chibi anime ratio), feet resting at `y = 0`, facing `+Z`.
  - Embedded 1024×1024 crisp anime chibi face PNG texture (large warm dark-brown glossy eyes, dual catchlights, curved lashes/brows, rosy cheeks, happy open chibi smile), shoulder-length `#3a2522` hair with wispy bangs + crimson `#a8283a` hair ribbon bow, crimson collared A-line dress with white collar/trim, white socks, dark Mary Jane shoes.
  - Rigged Armature with 4 exact glTF animation clips: `Idle`, `Walk`, `Jump`, `Celebrate` (hands clasped happily at chest with gentle joyful bounce).
- Produces `public/models/teddy-bears.glb`:
  - 3 named child groups: `BearPink` (`x = -1.35`, height `~1.25 m`), `BearCream` (`x = 0`, height `~1.50 m`), `BearBlue` (`x = +1.35`, height `~1.25 m`), each seated cleanly with `y = 0` base, rounded ears/muzzle/button eyes/stitched smile/paws/neck ribbon bow, facing `+Z`.
- Produces `public/models/party-props.glb`:
  - Named root nodes so R3F can position/anchor cleanly:
    - `BirthdayTable` (base `y = 0`, top `y = 0.72`, draped ivory tablecloth + wood legs)
    - `BirthdayCake` (2-tier pastel cream cake with pink drips, golden star topper — **NO `"16"`** — 9 pastel candles + empty anchor nodes `CandleTip_0`..`CandleTip_8` marking exact wick tips for flames & smoke!)
    - `TableTreats` (cupcake stand, macaron plates, pastel glasses arranged on table top)
    - `WoodenEasel` (A-frame tripod easel with ledge + empty anchor `EaselPhotoAnchor` giving exact center/normal/size for `PhotoEaselDisplay.tsx`)
    - `GiftClusterLeft`, `GiftClusterRight`, `GiftClusterEasel` (colorful pastel wrapped gift boxes with ribbons & bows).

- [ ] **Step 1: Write `scripts/verify_glb.mjs` first (verification gate)**
  Parse the glTF JSON chunk directly from each binary `.glb` in `public/models/` and assert:
  - All 3 files exist and start with `glTF` v2 magic header.
  - Combined size of the 3 `.glb` files is `< 1.5 * 1024 * 1024` bytes (`< 1.5 MB`).
  - Each uses `KHR_draco_mesh_compression`.
  - `chibi-khanhly.glb` contains animations `['Idle', 'Walk', 'Jump', 'Celebrate']` (all 4 present) and embedded face image texture.
  - `teddy-bears.glb` contains nodes `BearPink`, `BearCream`, `BearBlue`.
  - `party-props.glb` contains `BirthdayTable`, `BirthdayCake`, `WoodenEasel`, `EaselPhotoAnchor`, and at least 8 `CandleTip_*` anchors, and zero node/mesh names containing `16` or `Topper16`.

- [ ] **Step 2: Run `node scripts/verify_glb.mjs` to verify it fails before models exist**
  Run: `node scripts/verify_glb.mjs`
  Expected: Non-zero exit (`Missing public/models/chibi-khanhly.glb`).

- [ ] **Step 3: Implement `scripts/blender/common.py`**
  Shared Blender 5.3.1 utilities: `clear_scene()`, `make_material(name, hex_color, roughness=0.75, metallic=0.0)`, `set_smooth(obj)`, `hex_to_linear_rgba(hex_str)`, `export_glb(filepath, export_animations=True)` with `export_draco_mesh_compression_enable=True`, `export_draco_mesh_compression_level=6`, `export_yup=True`, `export_apply=False` (for rigged meshes) / `True` (for static props).

- [ ] **Step 4: Implement `scripts/blender/build_chibi_character.py`**
  Build the sculpted ~2.5-head chibi girl mesh (head with clean front spherical/planar UV projection + procedural 1024×1024 numpy-painted crisp anime face PNG packed into Blender image material; sculpted layered shoulder-length hair + wispy bangs + cute crimson ribbon bow; collared burgundy A-line dress with white collar & buttons; chibi arms/legs/white socks/Mary Jane shoes), bind cleanly to a 16-bone Armature via vertex groups/weights, author smooth keyframed NLA tracks for `Idle`, `Walk`, `Jump`, and `Celebrate` (hands clasped at chest + gentle hop), and export `public/models/chibi-khanhly.glb`.

- [ ] **Step 5: Implement `scripts/blender/build_teddy_bears.py` and `scripts/blender/build_party_props.py` and `scripts/blender/build_all.py`**
  - `build_teddy_bears.py`: Sculpt 3 adorable seated chibi bears (`BearPink`, `BearCream`, `BearBlue`) with smooth Subdivision/beveled organic shapes, cream inner ears/muzzle/paw pads, glossy button eyes/nose, cute curved smile, and plump neck ribbon bows; export `public/models/teddy-bears.glb`.
  - `build_party_props.py`: Sculpt `BirthdayTable` (wood legs + softly pleated ivory cloth), `BirthdayCake` (2 tiers, wavy pastel pink frosting drips, sprinkles, golden star topper, 9 pastel candles + `CandleTip_0`..`CandleTip_8` empties), `TableTreats`, `WoodenEasel` (+ `EaselPhotoAnchor` empty oriented forward at easel tilt angle), and 3 pastel gift clusters (`GiftClusterLeft`, `GiftClusterRight`, `GiftClusterEasel`); export `public/models/party-props.glb`.
  - `build_all.py`: Orchestrate all three builders sequentially in headless Blender 5.3.1.

- [ ] **Step 6: Run Blender 5.3.1 build and validate all GLBs**
  Run: `"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python scripts/blender/build_all.py && node scripts/verify_glb.mjs`
  Expected: Exit 0, prints sizes of all 3 `.glb` files (combined `< 1.5 MB`), confirms Draco compression, 4 chibi clips, 3 bears, easel anchor, and candle tips.

---

### Task 3: Pure TypeScript Core Gameplay, Terrain, Collision, Camera & Celebration Systems (TDD)

**Files:**
- Create: `src/systems/terrain.ts`
- Create: `src/systems/collision.ts`
- Create: `src/systems/input.ts`
- Create: `src/systems/movement.ts`
- Create: `src/systems/camera.ts`
- Create: `src/systems/celebration.ts`
- Test: `src/systems/__tests__/terrain.test.ts`
- Test: `src/systems/__tests__/collision.test.ts`
- Test: `src/systems/__tests__/movement.test.ts`
- Test: `src/systems/__tests__/camera.test.ts`
- Test: `src/systems/__tests__/celebration.test.ts`

**Interfaces:**
- `src/systems/terrain.ts`:
  - `export type SurfaceType = 'plaza' | 'sand' | 'water_edge'`
  - `export function getGroundHeight(x: number, z: number): number`
  - `export function getSurfaceType(x: number, z: number): SurfaceType`
- `src/systems/collision.ts`:
  - `export interface CircleCollider { kind: 'circle'; x: number; z: number; radius: number }`
  - `export interface BoxCollider { kind: 'box'; x: number; z: number; halfW: number; halfD: number; rotY?: number }`
  - `export type WorldCollider = CircleCollider | BoxCollider`
  - `export const WORLD_COLLIDERS: readonly WorldCollider[]`
  - `export function resolvePlayerCollisions(pos: { x: number; y: number; z: number }, playerRadius?: number): void`
  - `export function computeCameraObstructionDist(target: { x: number; y: number; z: number }, camPos: { x: number; y: number; z: number }, desiredDist: number): number`
- `src/systems/input.ts`:
  - `export const inputState`: zero-GC singleton (`joyX`, `joyY`, `keys`, `jumpQueued`, `actionQueued`, `orbitDragging`, `pendingYawDelta`, `pendingPitchDelta`, `pendingZoomDelta`, `swipeVelYaw`, `swipeVelPitch`, `lastSwipeTs`, `userTouchedCamera`) + `queueJump()`, `consumeJump()`, `queueCandleAction()`, `consumeCandleAction()`, `getBlendedMoveInput(out: { x: number; y: number })`.
- `src/systems/movement.ts`:
  - `export type CharacterAnimState = 'Idle' | 'Walk' | 'Jump' | 'Celebrate'`
  - `export interface PlayerMotionState { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; bankRoll: number; isGrounded: boolean; coyoteTimer: number; jumpBufferTimer: number; squashX: number; squashY: number; squashZ: number; animState: CharacterAnimState; walkSpeedScale: number; justLanded: boolean; stepDustEvent: boolean; stepAccum: number; celebratingPoseTimer: number }`
  - `export function createInitialPlayerState(): PlayerMotionState`
  - `export function stepPlayerMotion(state: PlayerMotionState, dt: number, camYaw: number, moveX: number, moveY: number, jumpPressed: boolean, celebrationPhase: CelebrationPhase): void`
- `src/systems/camera.ts`:
  - `export interface AspectCameraDefaults { fov: number; dist: number; pitch: number; targetOffsetY: number; targetOffsetZ: number }`
  - `export function computeAspectCameraDefaults(aspect: number): AspectCameraDefaults`
  - `export interface CameraRigState { yaw: number; pitch: number; dist: number; targetYaw: number; targetPitch: number; targetDist: number; followX: number; followY: number; followZ: number; assistActive: boolean; assistCancelledByUser: boolean }`
  - `export function createCameraRigState(aspect: number, spawnX: number, spawnY: number, spawnZ: number): CameraRigState`
  - `export function triggerCelebrationCameraAssist(rig: CameraRigState, aspect: number): void`
  - `export function stepCameraRig(rig: CameraRigState, dt: number, playerX: number, playerY: number, playerZ: number, aspect: number, outPos: { x: number; y: number; z: number }, outLook: { x: number; y: number; z: number }): void`
- `src/systems/celebration.ts`:
  - `export type CelebrationPhase = 'lit' | 'blowing' | 'celebrating' | 'extinguished'`
  - `export interface FireworkCue { id: number; time: number; x: number; z: number; burstY: number; pattern: 'chrysanthemum' | 'willow' | 'peony' | 'heart' | 'crackle'; primaryColor: string; secondaryColor: string; scale: number }`
  - `export interface CelebrationSnapshot { phase: CelebrationPhase; elapsed: number; nearCake: boolean; actionLabel: 'Thổi nến' | 'Thắp lại nến' | null; flameScale: number; smokeProgress: number; fountainIntensities: readonly number[]; confettiActive: boolean }`
  - `export class CelebrationController` with `subscribe`, `getSnapshot`, `updateProximity(px, pz)`, `triggerAction(): 'blow' | 'relight' | null`, `step(dt, onFireworkCue?: (cue: FireworkCue) => void): void`, `reset()`.

- [ ] **Step 1: Write all 5 failing unit test suites (including Review Focus #1–#4 tests)**
  - `terrain.test.ts`: asserts `getGroundHeight(0, 0) === 0`, `getGroundHeight(6.8, 0) === 0`, smooth monotonic descent from `r = 6.8` to `r = 14.5` reaching `-0.52`, and surface types `'plaza'`, `'sand'`, `'water_edge'`.
  - `collision.test.ts`: asserts wall-sliding around table/easel/spark machines AND **Review Focus #1** — airborne player (`y = 0.85`) pushed to `(0, 0.85, -16)` clamps cleanly to `r <= 13.8`, and airborne player inside table AABB is pushed cleanly outside.
  - `movement.test.ts`: asserts smooth acceleration/deceleration (not instant teleport velocity), coyote time (`0.08 s` after leaving ground allows jump), jump buffer (`0.10 s` before landing triggers jump on touchdown), faster descent gravity, AND **Review Focus #2** — moving immediately interrupts `'Celebrate'` back into `'Walk'`.
  - `camera.test.ts`: asserts swipe inertia decay, ground-height clearance (`outPos.y >= getGroundHeight(...) + 0.45`), **Review Focus #3** — manual drag/zoom input sets `assistCancelledByUser = true` and stops assist from modifying `targetPitch`, AND **Review Focus #4** — at portrait aspect `390/844`, projecting easel `(2.35, 0.9, -1.15)` through the default frame-1 camera matrix yields `Math.abs(ndcX) <= 0.92`.
  - `celebration.test.ts`: asserts `lit → blowing → celebrating → extinguished → lit` full cycle, proximity hysteresis (`<= 2.6` enters, `2.7` stays true, `> 2.8` exits), smoke finishes within `1.6s`, 8 fountain intensities peak & taper by `13.8s`, all 5 firework patterns fire across the 14s schedule, AND **Review Focus #2** — calling `triggerAction()` repeatedly during `blowing` or `celebrating` returns `null` without resetting timers or duplicating cues.

- [ ] **Step 2: Run Vitest to confirm all 5 suites fail**
  Run: `npx vitest run src/systems/__tests__`
  Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `terrain.ts`, `collision.ts`, `input.ts`, `movement.ts`, `camera.ts`, `celebration.ts`**
  Ensure zero object allocations inside step functions, clean TypeScript strict types, and exact constants imported from `src/config/birthday.ts`.

- [ ] **Step 4: Run Vitest and typecheck to confirm all tests pass**
  Run: `npx vitest run src/systems/__tests__ && npm run typecheck`
  Expected: PASS (all system tests green, 0 TS errors).

---

### Task 4: Soft Anime Cel-Lofi Shaders & Coastal Environment (`SkyAndOcean`, `CoastalPlaza`, `TropicalFlora`)

**Files:**
- Create: `src/shaders/toonMaterial.ts`
- Create: `src/shaders/skyShader.ts`
- Create: `src/shaders/oceanShader.ts`
- Create: `src/shaders/foliageWind.ts`
- Create: `src/scene/SkyAndOcean.tsx`
- Create: `src/scene/CoastalPlaza.tsx`
- Create: `src/scene/TropicalFlora.tsx`

**Interfaces:**
- Produces in `src/shaders/toonMaterial.ts`:
  - `export function getToonGradientMap(): THREE.DataTexture` (3-step pastel `[150, 218, 255]`, `NearestFilter`)
  - `export function createAnimeToonMaterial(params: THREE.MeshToonMaterialParameters & { rimColor?: string; rimStrength?: number }): THREE.MeshToonMaterial`
  - `export function convertHierarchyToAnimeToon(root: THREE.Object3D, options?: { addOutline?: boolean; outlineThickness?: number; outlineColor?: string }): void` (upgrades imported GLB meshes to unified pastel toon shading preserving `map`/base colors, and adds optional thin `#4a2c2a` `BackSide` inverted-hull outline on hero models only).
- Produces in `src/shaders/foliageWind.ts`:
  - `export const windUniforms: { uTime: { value: number } }`
  - `export function applyFoliageWind(mat: THREE.Material, amplitude?: number): void`
- Produces scene components: `<SkyAndOcean />`, `<CoastalPlaza />`, `<TropicalFlora />`.

- [ ] **Step 1: Implement toon & environment shaders (`toonMaterial.ts`, `skyShader.ts`, `oceanShader.ts`, `foliageWind.ts`)**
  - `skyShader.ts`: Smooth sunlit pastel daytime dome (`#4aa3e8` zenith → `#bce9ff` → `#fff5df` horizon haze) with glowing warm sun disc in upper-right sky (`azimuth ~+28°`, `elevation ~38°`).
  - `oceanShader.ts`: 360° turquoise anime sea plane (`r = 160 m`, `y = -0.48`) with radial shallow-to-deep color gradient around the `r = 14 m` island cove, animated stylized white shoreline foam wave rings pulsing inward toward `r = 13.8–15.5 m`, horizontal anime sun-glitter ribbons, and seamless horizon fog blend.
  - `foliageWind.ts`: Lightweight `onBeforeCompile` vertex sway driven by shared `windUniforms.uTime`.

- [ ] **Step 2: Implement `SkyAndOcean.tsx`, `CoastalPlaza.tsx`, `TropicalFlora.tsx`**
  - `SkyAndOcean.tsx`: Sky dome, ocean shader plane, drifting stylized fluffy cumulus cloud clusters, distant soft-green coastal headlands on left/right horizon, and 3 tiny white triangular sailboats gently bobbing.
  - `CoastalPlaza.tsx`: Radial hand-painted cobblestone canvas texture on `r = 6.8 m` plaza disc, flush decorative beveled edging, 360° radial sandy beach mesh whose vertices strictly evaluate `getGroundHeight(x, z)` so visual ground matches physics to the millimeter, and 2 warm golden foreground lanterns at `(±2.45, 0, 5.6)`.
  - `TropicalFlora.tsx`: 8 lush curved palm trees framing left/right/rear beach arcs (keeping central `-Z` ocean vista and `+Z` spawn camera zone clear!) with coconuts & instanced wind-swaying palm fronds, plus instanced coastal pink hibiscus flowers, pink/coral pampas grass plumes, and tropical green leaves around the outer plaza rim.

- [ ] **Step 3: Verify TypeScript compilation**
  Run: `npm run typecheck`
  Expected: PASS (0 errors).

---

### Task 5: Party Stage, Hero GLBs, Photo Easel Display & Playable Chibi Character

**Files:**
- Create: `src/scene/PartyStage.tsx`
- Create: `src/scene/PhotoEaselDisplay.tsx`
- Create: `src/scene/ChibiPlayer.tsx`

**Interfaces:**
- Consumes: `public/models/{chibi-khanhly,teddy-bears,party-props}.glb` via `useGLTF(path, '/draco/')`, `public/khanhly.png`, `convertHierarchyToAnimeToon`, `CelebrationController`, `WORLD_LAYOUT`, `BIRTHDAY_INFO`, `movement.ts`, `collision.ts`, `camera.ts`, `input.ts`.
- Produces:
  - `export interface PartyStageProps { celebration: CelebrationController; onCandleTipsReady?: (tips: THREE.Vector3[]) => void }`
  - `export function PartyStage(props: PartyStageProps): JSX.Element`
  - `export function PhotoEaselDisplay(props: { anchor: THREE.Object3D | null }): JSX.Element`
  - `export function ChibiPlayer(props: { celebration: CelebrationController; onStepDust?: (x: number, y: number, z: number, count: number) => void }): JSX.Element`

- [ ] **Step 1: Implement `PhotoEaselDisplay.tsx`**
  Load `/khanhly.png` via `TextureLoader` / `Image`, compute natural portrait aspect ratio cleanly so Khánh Ly's face & paper fan are framed sharply without stretching, compose a high-res (`1024×1360`) cream archival mat & crisp Vietnamese typography canvas (`Happy Birthday`, bold `Khánh Ly`, `31/12/2026`), wait for `document.fonts.ready` to redraw crisp diacritics once, and mount onto the `EaselPhotoAnchor` plane with `toneMapped: false` so colors stay luminous and faithful.

- [ ] **Step 2: Implement `PartyStage.tsx`**
  - Load `teddy-bears.glb` and `party-props.glb` (with `'/draco/'`), apply `convertHierarchyToAnimeToon` (`addOutline: true` for the 3 teddy bears, `addOutline: false` for table/easel/gifts).
  - Build rustic bamboo wooden arch (`width = 4.6 m, height = 3.2 m` at `z = -3.2`) with rope lashings, instanced warm glowing fairy bulbs, and gently swaying pink fabric `"Happy Birthday"` banner (high-res canvas texture with pastel bunting triangles & sparkles).
  - Add 2 clusters of gently swaying pastel balloons + strings (`InstancedMesh`) flanking the stage.
  - Extract world positions of `CandleTip_0`..`CandleTip_8` from `party-props.glb`, forward them via `onCandleTipsReady`, and animate flickering instanced candle flames scaled live by `celebration.getSnapshot().flameScale` (plus a subtle warm cake glow light that fades as candles go out).

- [ ] **Step 3: Implement `ChibiPlayer.tsx`**
  - Load `chibi-khanhly.glb` with `useGLTF('/models/chibi-khanhly.glb', '/draco/')` and apply `convertHierarchyToAnimeToon(scene, { addOutline: true, outlineThickness: 0.014 })`.
  - Wire `useAnimations(animations, groupRef)` to smoothly cross-fade (`0.16 s`) between `Idle`, `Walk` (speed scaled proportionally to ground speed), `Jump`, and `Celebrate`.
  - In zero-GC `useFrame`: read `inputState`, update `celebration.updateProximity(x, z)`, step `stepPlayerMotion`, `resolvePlayerCollisions`, `stepCameraRig`, update Three.js `camera.position`, `camera.fov` (if aspect changed), `camera.lookAt`, drive squash-and-stretch + subtle banking roll + soft height-reactive blob shadow mesh right under the chibi's feet, and emit dust callbacks on steps/landing.

- [ ] **Step 4: Verify TypeScript compilation**
  Run: `npm run typecheck`
  Expected: PASS (0 errors).

---

### Task 6: Celebration FX (`CandleSmoke`, `ColdSparkFountains`, `FireworksShow`, `AmbientParticles`)

**Files:**
- Create: `src/scene/CandleSmoke.tsx`
- Create: `src/scene/ColdSparkFountains.tsx`
- Create: `src/scene/FireworksShow.tsx`
- Create: `src/scene/AmbientParticles.tsx`

**Interfaces:**
- Consumes: `CelebrationController`, `FireworkCue`, `WORLD_LAYOUT.sparkMachinePositions`, candle wick world tips (`THREE.Vector3[]`), dust emitter ref.
- Produces:
  - `<CandleSmoke candleTips={...} celebration={...} />`
  - `<ColdSparkFountains celebration={...} />`
  - `<FireworksShow celebration={...} onFireworkBurst?: (pattern: FireworkCue['pattern']) => void; onFireworkLaunch?: () => void />`
  - `<AmbientParticles dustEmitterRef={...} />`

- [ ] **Step 1: Implement `CandleSmoke.tsx`**
  Pre-allocated pooled instanced/points wispy soft smoke sprites (`~32` puffs across all candle tips). When `celebration` transitions into `blowing`, seed tiny translucent soft-blur cream-white smoke puffs at each wick tip; animate slow upward curl + sinusoidal beach breeze sway + gentle expansion + clean alpha fade-out completing in `1.4–1.6 s`.

- [ ] **Step 2: Implement `ColdSparkFountains.tsx`**
  - Render 8 sleek miniature dark-charcoal stage spark machines (instanced boxes + metallic nozzles) at `WORLD_LAYOUT.sparkMachinePositions`.
  - Per machine: one tapered glowing core plume mesh (custom additive daytime-readable GLSL shader with white-hot core + vivid machine hue rim) + one shared pooled `InstancedMesh` of ~480 sparkling upward streaks across all 8 machines shooting `3.2–4.4 m` skyward with subtle outward spray, gravity arc, and glitter flicker driven by `celebration.getSnapshot().fountainIntensities[i]`.

- [ ] **Step 3: Implement `FireworksShow.tsx`**
  - Pre-allocated zero-GC particle pool (`~2,200` desktop / `~1,400` mobile particles in a single custom GLSL `Points` + rising rocket trail `InstancedMesh`, `toneMapped: false`, incandescent white core + vivid saturated halo so bursts read brilliantly in bright coastal daylight!) plus brief soft burst flash sprites.
  - Implement all **5 realistic burst patterns** (`chrysanthemum`, `willow`, `peony`, `heart`, `crackle` with secondary twinkling sub-sparks) triggered by `celebration.step(dt, onCue)` + a pooled ~60-piece fluttering pastel confetti ribbon `InstancedMesh` drifting through the upper plaza sky while `confettiActive` is true.

- [ ] **Step 4: Implement `AmbientParticles.tsx`**
  - Gently drifting pastel flower petals (`~45` instances) over the coastal plaza + a pooled ~40-particle soft sand/cobble dust puff `InstancedMesh` triggered by `ChibiPlayer` footsteps and jump landings.

- [ ] **Step 5: Verify TypeScript compilation**
  Run: `npm run typecheck`
  Expected: PASS (0 errors).

---

### Task 7: Audio Manager, Minimal Pastel Lofi HUD, Root App Wiring & End-to-End Verification

**Files:**
- Create: `src/audio/AudioManager.ts`
- Create: `src/ui/VirtualJoystick.tsx`
- Create: `src/ui/JumpButton.tsx`
- Create: `src/ui/CandleActionButton.tsx`
- Create: `src/ui/MusicToggle.tsx`
- Create: `src/ui/PerfDebugHud.tsx`
- Create: `src/ui/HudOverlay.tsx`
- Create: `src/scene/BeachBirthdayScene.tsx`
- Create: `src/App.tsx`
- Modify: `src/main.tsx`
- Test: `src/audio/__tests__/audioManager.test.ts`

**Interfaces:**
- Produces in `src/audio/AudioManager.ts`:
  - `export interface AudioStatus { isMuted: boolean; isPlaying: boolean; needsUnlock: boolean }`
  - `export class AudioManager`: `subscribe`, `getStatus`, `init()`, `unlock()`, `toggleMute()`, `playCandleBlow()`, `playRelightChime()`, `setColdSparkIntensity(level: number)`, `playFireworkLaunch()`, `playFireworkBurst(pattern: 'chrysanthemum' | 'willow' | 'peony' | 'heart' | 'crackle')`, `handleVisibilityChange(hidden: boolean)`, `dispose()`.

- [ ] **Step 1: Write failing unit test `src/audio/__tests__/audioManager.test.ts` (Review Focus #5)**
  Test with mocked `HTMLAudioElement` & `AudioContext`:
  - When `audio.play()` rejects (mobile autoplay block), `init()` does not throw, sets `needsUnlock = true`, and subsequent `unlock()` retries cleanly and sets `isPlaying = true`.
  - `toggleMute()` mutes both music element and Web Audio master gain; calling `handleVisibilityChange(true)` then `handleVisibilityChange(false)` pauses while hidden and **stays muted** if the user had muted manually, or resumes cleanly if unmuted.
  - Procedural SFX methods (`playCandleBlow`, `setColdSparkIntensity`, `playFireworkBurst`, `playRelightChime`) safely no-op when muted or AudioContext unavailable.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/audio/__tests__/audioManager.test.ts`
  Expected: FAIL (`Cannot find module '../AudioManager'`).

- [ ] **Step 3: Implement `src/audio/AudioManager.ts`**
  Implement `/happybirthdaymusic.mp3` playback (looped, 1.5s fade-in to `~0.65` gain), procedural pink-noise LFO ocean surf (~15% relative gain), and procedural celebration SFX (band-passed candle breath puff, cold-spark hiss envelope, firework launch whistle + warm boom + stereo crackle, relight sparkle chime) all gated by one master gain + clean `visibilitychange`/`pagehide` lifecycle.

- [ ] **Step 4: Run audio unit test to confirm pass**
  Run: `npx vitest run src/audio/__tests__/audioManager.test.ts`
  Expected: PASS.

- [ ] **Step 5: Implement minimal pastel lofi HUD (`src/ui/*`), `BeachBirthdayScene.tsx`, `App.tsx`, and `main.tsx`**
  - `VirtualJoystick.tsx`: Pastel translucent cream-peach glassmorphic joystick (visible desktop & mobile, compact on desktop, zero-reflow cached bounds, multi-touch pointer capture).
  - `JumpButton.tsx`: Pastel circular jump button (desktop & mobile, tactile scale press).
  - `CandleActionButton.tsx`: Refined bottom-center glass pill fading/sliding in smoothly ONLY when `nearCake && actionLabel !== null` (`Thổi nến` with tiny candle icon, or `Thắp lại nến` with tiny sparkle icon; tiny `E` hint badge on non-touch desktop).
  - `MusicToggle.tsx`: Single sleek top-right round glass button with live wave bars / muted slash icon.
  - `PerfDebugHud.tsx`: Opt-in `?debug` HUD showing live FPS, frame ms, DPR, draw calls, triangles.
  - `BeachBirthdayScene.tsx` & `App.tsx`: Full-bleed R3F `<Canvas shadows dpr={[profile.minDpr, profile.maxDpr]} gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }} />` with `<Suspense>` fallback, adaptive DPR scaling, canvas pointer/pinch/wheel listeners feeding `inputState` (with `getCoalescedEvents()`), and global keyboard listeners (`WASD`/Arrows/`Space`/`E`).

- [ ] **Step 6: Run full automated suite (`typecheck`, `test`, `verify_glb`, production `build`)**
  Run: `npm run typecheck && npm test && node scripts/verify_glb.mjs && npm run build`
  Expected: All unit tests pass, GLB verification passes, zero TypeScript errors, clean Vite production build in `dist/`.

- [ ] **Step 7: Live End-to-End Browser Verification (Desktop 1440×900 + Mobile Portrait 390×844)**
  Start `npm run preview` (or `npm run dev`) as a daemon and visually inspect with the browser subagent:
  1. **Desktop (1440×900) & Mobile Portrait (390×844) Frame 1:** Verify bright sunny chibi anime lofi beach scene, zero console/page errors, chibi character with crimson dress & red hair ribbon facing camera, 3 pastel teddy bears, cake with pastel candles (no `"16"`), crisp portrait photo of Khánh Ly with Vietnamese `"Khánh Ly"` & `"31/12/2026"` visible in frame 1 on BOTH viewports, pink `"Happy Birthday"` banner, minimal HUD.
  2. **Movement, Jump & `?debug` Performance:** Verify walking forward (`W`), jumping (`Space`), orbiting camera, and check `?debug` overlay shows `< 75` draw calls and smooth frame pacing.
  3. **Candle-Blowing Finale:** Walk near the birthday cake, verify `"Thổi nến"` pill fades in cleanly at bottom-center, click it, verify flames go out + delicate wispy smoke rises and fades quickly + chibi clasps hands joyfully + 8 colorful stage cold-spark fountains erupt around the plaza arc + multi-color aerial fireworks burst over the ocean + after ~14s `"Thắp lại nến"` appears and re-lights cleanly.
  4. Stop preview server cleanly and confirm zero leftover untracked junk files.
