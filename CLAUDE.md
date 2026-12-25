# Stickfight

A browser game starring a stick figure. Phaser 4 draws, planck (Box2D) simulates, TypeScript throughout.

## Commands

- `npm run dev`: http://localhost:8091, reloads on every save, so save working code only
- `npm run test:all`: lint, typecheck, headless tests, browser tests. Must pass before a commit
- `npm run playtest -- "right 1, down+lightKick 0.1, wait 1" --name x --fps 12 [--no-props] [--enemy 1] [--skeletons]`: plays a script without a browser and writes `playtest-output/x.{png,svg,json}`. Look at the PNG after changing any movement. `--skeletons` adds bones, joint angles and, dashed, the pose the muscles are after; red is a joint past its limit. Shift+W shows the same in the game

## Layout

- `src/sim/`: the whole game, without browser, clock or randomness. Same inputs give the same result, 120 steps a second
  - `skeleton.ts` bones, `poses.ts` key poses and gait, `attacks.ts` attacks as data (light and heavy punch and kick, each with several moves to pick from, and what the blow does), `combos.ts` which keys chain into a combo, `duels.ts` stabs and finishing moves, `flurry.ts` which blow of an exchange throws somebody, `getUps.ts` ways to get off the floor, by push direction, `items.ts` weapons, how many rounds they hold (`load`) and doors
  - `ragdoll.ts` the physical body, `reach.ts` bends a limb to end at a point, `stickman.ts` what he does with it, `fighter.ts` plays an enemy by pressing the same keys, `showdown.ts` directs the fight that shift+Q plays, by pressing keys and sending people in, `simulation.ts` the world, shooting, hits and who is in the fight
  - `events.ts` what happened in a step; sounds and effects come only from these
  - `playtester.ts` plays by holding keys and records a `Frame` per step
- `src/render/`: `gameScene.ts` keys, camera and drawing; `shapes.ts` geometry shared with the filmstrips; `sounds.ts` event to sound, volume and pitch
- `tools/jank.ts` watches a fight step by step for what looks broken: necks bent too far, blows that land before they arrive, shots that miss somebody he cannot miss, blades in the floor or behind him for nothing. `tests/sim/jank.test.ts` runs it on demo fights and every duel. When somebody spots a new kind of jank, teach it to see that first, then fix it
- `tests/sim/` Vitest, `tests/browser/` Playwright with real keys against the production build
- `public/sounds/`: generated, trimmed to the attack, layered and filtered. Blows to the body have the highs rolled off, or they ring like metal

## Rules of the simulation

- Metres, y up. Pose angles are world degrees facing right: 0 hangs down, positive is forward, but a positive torso leans back. Facing left is a physical mirror
- Animation only sets target angles. Joint motors with limited torque chase them, so everything can be knocked about
- Assist forces on top of the muscles: balance and steering, `brace` (only pulls down), `lift` (only while running)
- A drawing may bend a joint past its limits (`Ragdoll.bend`)
- Each figure has its own negative collision group. Things on the floor and bodies are `LITTER_CATEGORY`, which nobody trips over and which pass through each other. People are not a floor: `Ragdoll.standing` ignores them
- `Simulation.crew` is everybody against him. They never hit each other, and one on each side fights at a time. A crowd is only affordable because of `Ragdoll.joinCrowd` and `freeze`
- `Stickman.breathed` adds breathing on top of any calm pose, deeper when winded and held during a blow. Keep it out of moving legs
- `DRILLS` in `attacks.ts` says where he puts his shots at one man, one entry per hit. A bullet in the head kills, whatever the health; one in a leg makes that leg `lame` for good
- `COMBOS` in `combos.ts` are keys that belong together at somebody close: every blow rocks him on the spot, the last always throws. A new one is a line there, but none may begin with all of another, unless both are one key over and over, where the first blow settles which. `Stickman.link` picks the next blow, `footwork` keeps him in range, `reached` says when it lands (by reach, not touch). Several with the same keys take turns
- A kick stands on the far foot: `Stickman.standFirm` keeps it planted, and the hips only go forward while the leg straightens (`extending`). `kneeFirst` in `attacks.ts` makes a kick that lifts the knee first
- Both feet stay planted during a blow, also with a direction held (`kicking`), and step after him one at a time. That is what keeps a long series of kicks from ending in the splits
- An elbow drawn on the wrong side is moved to the other by `pose()`, with the fist in the same place
- Flags on a `Move` say what is special about it: `round` hits both sides, `rapid` is the kicks that climb from chest to head in the air, `hurls` throws what he holds. `Blow.topples` is the one in the groin, `leaps` takes off from the ground, `joint` lands with the elbow or knee, `close` steps in nearer, `pulls` hauls him in past his guard, `grabs` is the throw
- Space at somebody close grabs and throws him (`Stickman.grab`, `heave`). `Ragdoll.spare` keeps him from snagging on the one who throws
- Somebody lying on the floor (`Stickman.floored`) can only be hurt by moves with `floored`: `STOMP` on heavy kick, `FLOOR_KICK` on light kick, picked by `fallenAt` when no enemy is standing in range. `trodden` does the damage. Enemies stomp once every time he falls (`Fighter.stomp`)
- The torso is two bodies, `bodies.torso` and below it `belly`, but one bone in the poses. `Pose.fold` bends it at the waist, and without that the joint is locked. Ask `Ragdoll.spine`, `waist`, `isTrunk` or `all()` rather than taking `bodies.torso` for the whole of it
- `Blow.buckles` (heavy punch and kick) folds him over a blow to the midsection and sends him backwards on his feet (`Stickman.buckled`)
- The dead go slippery once they stop tumbling, and tip over if they stick up (`Ragdoll.slump`), or they end up on their heads. They are only frozen when no part of them moves (`stirring`)
- `SWORD_CLEAVES` in `duels.ts` now and then ends a killing heavy blow with the sword by cutting him in half (`Ragdoll.halve`). The legs are `lost`, but stay together and stand for a moment (`buckle`)
- A heavy blow with the sword takes an arm or a leg off an enemy, or the head if it kills (`Stickman.sever`, `Ragdoll.sever`). He keeps his own. Whatever is in `Ragdoll.lost` is litter: loop over `own` or `parts`, not `BONE_NAMES`, for anything he does with his body. A hand cut off at the forearm keeps what it held (`Item.goWith`), and somebody with a pistol often loses that one (`GUN_HAND_CHANCE`). `legless` never gets up, `armless` only kicks, and both bleed out in `BLEEDING_SECONDS`. The dead and legless go slack (`collapse`), or stiff joints prop them up
- `duels.ts` holds everything two men do together, beat by beat: both poses, the distance between them, how deep the blade is, and what happens (`does`). `SKEWERS` is every stab (`thrusts`), by enemies too: `shallow` ones only use the point, in others the blade sticks. The rest are ways to kill, picked by `Stickman.duelWith` when a blow of the player's is the last. A new one is a few lines there. The victim is `held`, the others wait (`Simulation.turns`), and anything that interrupts the one doing it lets go of the other. Somebody close behind the victim gets the same blade (`DuelState.second`, only for the player)
- A beat with a `fist`, `cuts` or `points` ends as it gets there, `seconds` is only the longest it takes. `Duel.after` is him following through once the victim is let go. With a wall at his back it is the victim who moves (`makeRoom`)
- `GUN_KATA` turns him round (`KATA_TURNS`) only when somebody stands on the other side, is only for when nobody is close enough to hit, and saves the round when nobody is in sight. Arms that aim pass through people, or the gun rests on somebody's head and shoots over it
- `nodding` caps every neck, whatever is drawn or blended, and a head somebody leans on passes through him (`Ragdoll.cricked`)
- T shows off (`TAUNTS`), only while idle, and anything else he does comes first
- A door never shuts on somebody in the way, lying or flying (`Ragdoll.across`), and a weapon wedged in a frame lets go of it before the arm does
- `LOW_KICKS` are the kicks from the crouch (`low`), with timings after Street Fighter 2. The arm behind him goes to the floor (`leaning`), the hips stay low enough for it to reach (`leaningHips`), and `twice` hits once with each leg, throwing on the second
- A flying kick picks whom it is for as he takes off and lands with whichever foot gets there first (`reached`). One jump gives him one climb of `RAPID_KICKS`, however slowly he kicks (`climbs`)
- Whatever he holds passes through people, or it snags on them during the wind-up. `Simulation.cut` lands a blow with a sword or a gun (`melee`) when it meets somebody on its way towards him
- Heavy punch with any gun hits with the gun (`PISTOL_WHIPS`, `BUTT_STROKE`) and never fires it. The one exception is `GUN_KATA`, with a pistol
- `LOW_PUNCHES` are the punches from the crouch, all to the groin. He shuffles after whoever he is hitting, and `Move.finish` tips the man over in the end. Heavy punch and up from the crouch is `RISING_UPPERCUT`, whichever key comes first (`sprung`)
- Somebody who is `toppled` goes over, whatever smaller blows he takes on the way
- Light kick held keeps the knee up (`HANGING_KICKS`), and each new press kicks from there. Running and then down slides, turning on the run skids
- A tap fires one round, quick taps follow a drill, and holding fires a rifle with `auto`. The last round makes a gun `spent`: he drops it, or throws it if he was in a hurry, and it fades away
- `GameScene.ammoCounter` is on trial and may go
- The camera has slack (`SLACK`), so breathing and swaying never move it
- Limbs caught inside something after a turn feel only the floor until they are clear (`Ragdoll.untangle`)
- Drawings are best effort: a limb that has landed stays on what it hit (`reachFor`), and a throw with a wall behind him pins him there
- Variety comes from `Stickman.pick` and `roll`, seeded by `SimulationOptions.seed`. Real randomness belongs in the render layer, which picks the seed
- Node runs the `.ts` files directly: imports need the `.ts` extension, and only erasable syntax works

## Browser tests

`?manual` stops the clock; `window.__game.advance(seconds)` moves it. Never wait for real time to pass.
