# Stickfight

A browser game starring a stick figure. Phaser 4 draws, planck (Box2D) simulates, TypeScript throughout.

## Commands

- `npm run dev`: http://localhost:8091, reloads on every save, so save working code only
- `npm run test:all`: lint, typecheck, headless tests, browser tests. Must pass before a commit
- `npm run playtest -- "right 1, down+kick 0.1, wait 1" --name x --fps 12 [--no-props]`: plays a script without a browser and writes `playtest-output/x.{png,svg,json}`. Look at the PNG after changing any movement

## Layout

- `src/sim/`: the whole game, without browser, clock or randomness. Same inputs give the same result, 120 steps a second
  - `skeleton.ts` bones, `poses.ts` key poses and gait, `attacks.ts` attacks as data, `items.ts` weapons and doors
  - `ragdoll.ts` the physical body, `stickman.ts` what he does with it, `simulation.ts` the world, shooting and hits
  - `events.ts` what happened in a step; sounds and effects come only from these
  - `playtester.ts` plays by holding keys and records a `Frame` per step
- `src/render/`: `gameScene.ts` keys, camera and drawing; `shapes.ts` geometry shared with the filmstrips; `sounds.ts` event to sound, volume and pitch
- `tests/sim/` Vitest, `tests/browser/` Playwright with real keys against the production build
- `public/sounds/`: generated, trimmed to the attack and normalised

## Rules of the simulation

- Metres, y up. Pose angles are world degrees facing right: 0 hangs down, positive is forward, but a positive torso leans back. Facing left is a physical mirror
- Animation only sets target angles. Joint motors with limited torque chase them, so everything can be knocked about
- Assist forces on top of the muscles: balance and steering, `brace` (only pulls down), `lift` (only while running)
- Limbs caught inside something after a turn feel only the floor until they are clear (`Ragdoll.untangle`)
- Randomness belongs in the render layer
- Node runs the `.ts` files directly: imports need the `.ts` extension, and only erasable syntax works

## Browser tests

`?manual` stops the clock; `window.__game.advance(seconds)` moves it. Never wait for real time to pass.
