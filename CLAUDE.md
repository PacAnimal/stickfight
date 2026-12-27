# Stickfight

A browser game starring a stick figure. Phaser 4 draws, planck (Box2D) simulates, TypeScript throughout.

## Commands

- `npm run dev`: http://localhost:8091, reloads on every save, so save working code only
- `npm run test:all`: lint, typecheck, headless tests, browser tests. Must pass before a commit
- `npm run playtest -- "right 1, down+lightKick 0.1, wait 1" --name x --fps 12 [--no-props] [--enemy 1] [--skeletons]`: plays a script without a browser and writes `playtest-output/x.{png,svg,json}`. Look at the PNG after changing any movement. `--skeletons` adds bones, joint angles and, dashed, the pose the muscles are after; red is a joint past its limit. Shift+W shows the same in the game

## Layout

- `src/sim/`: the whole game, without browser, clock or randomness. Same inputs give the same result, 120 steps a second
  - `skeleton.ts` bones, `poses.ts` key poses and gait, `attacks.ts` attacks as data (light and heavy punch and kick, each with several moves to pick from, and what the blow does), `combos.ts` which keys chain into a combo, `duels.ts` stabs and finishing moves, `flurry.ts` which blow of an exchange throws somebody, `getUps.ts` ways to get off the floor, by push direction, `items.ts` weapons, how many rounds they hold (`load`) and doors, `climbs.ts` ways up a ledge and down from one, `rises.ts` ways up something no higher than his chest, `ascents.ts` ways up a wall higher than that, `descents.ts` what enemies do to him on their way down, `plunges.ts` how he comes down on a crowd, `crowded.ts` moves for when somebody is close on both sides, `idles.ts` what he does when nobody is playing, `level.ts` makes up the endless level, `complex.ts` what lies under the gate, floor by floor, `ladders.ts` where hands and feet go on a ladder, `scenery.ts` what stands about and the lamps, `rooms.ts` the kinds of room and what is in them, `canister.ts` a fire extinguisher with a hole in it, `healthKit.ts` first aid on the walls, `piping.ts` pipes and cables, `basketball.ts` the ball, `signpost.ts` the arrows that show the way, which break like glass when hit
  - `ragdoll.ts` the physical body, `reach.ts` bends a limb to end at a point, `stickman.ts` what he does with it, `fighter.ts` plays an enemy by pressing the same keys, `showdown.ts` directs the fight that shift+Q plays, by pressing keys and sending people in, `stunts.ts` the set pieces in it, `simulation.ts` the world, shooting, hits and who is in the fight
  - `events.ts` what happened in a step; sounds and effects come only from these
  - `playtester.ts` plays by holding keys and records a `Frame` per step
- `src/render/`: `gameScene.ts` keys, camera and drawing; `shapes.ts` geometry shared with the filmstrips; `world.ts` doors, ladders, lamps and the dark, `furniture.ts` what stands about, whole and broken, and the pieces, `walls.ts` wallpaper and what is far away, `shedding.ts` paper, water, sparks and steam, `fire.ts` flames, `pieces.ts` what has come off things, `piping.ts` pipes, all drawn with `brush.ts`; `minimap.ts` the map and what has been in the picture; `pictures.ts` the paintings, where a new one is one more function; `healthBars.ts` which side each enemy's bar is on, with a delay before it moves (tested in `tests/sim/`); `sounds.ts` event to sound, volume and pitch, several at once with `layered` and `after`
- `tools/jank.ts` watches a fight step by step for what looks broken: necks bent too far, blows that land before they arrive, shots that miss somebody he cannot miss, blades in the floor or behind him for nothing. `tests/sim/jank.test.ts` runs it on demo fights, every duel, and levels with every key at random. When somebody spots a new kind of jank, teach it to see that first, then fix it
- `tools/hero.ts` plays a level by itself, to measure how hard it is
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
- A heavy blow with the sword takes an arm or a leg off an enemy, or the head if it kills (`Stickman.sever`, `Ragdoll.sever`). The player only loses his head, and only when it kills. Whatever is in `Ragdoll.lost` is litter: loop over `own` or `parts`, not `BONE_NAMES`, for anything he does with his body. A hand cut off at the forearm keeps what it held (`Item.goWith`), and somebody with a pistol often loses that one (`GUN_HAND_CHANCE`). `legless` never gets up, `armless` only kicks, and both bleed out in `BLEEDING_SECONDS`. The dead and legless go slack (`collapse`), or stiff joints prop them up
- `duels.ts` holds everything two men do together, beat by beat: both poses, the distance between them, how deep the blade is, and what happens (`does`). `SKEWERS` is every stab (`thrusts`), by enemies too: `shallow` ones only use the point, in others the blade sticks. The rest are ways to kill, picked by `Stickman.duelWith` when a blow is the last, whoever's it is: enemies do all of it to the player too. `Simulation.bringBack` gets him up again, or drops a new one in if he was cut up. A new one is a few lines there. The victim is `held`, the others wait (`Simulation.turns`), and anything that interrupts the one doing it lets go of the other. Somebody close behind the victim gets the same blade (`DuelState.second`, only for the player)
- A beat with a `fist`, `cuts` or `points` ends as it gets there, `seconds` is only the longest it takes. `Duel.after` is him following through once the victim is let go. With a wall at his back it is the victim who moves (`makeRoom`)
- `GUN_KATA` turns him round (`KATA_TURNS`) only when somebody stands on the other side, is only for when nobody is close enough to hit, and saves the round when nobody is in sight. Arms that aim pass through people, or the gun rests on somebody's head and shoots over it
- `Beat.up` carries the victim, with his hips that high, and `theirs` may turn him upside down
- `OVER_THE_TOP` in `duels.ts` are the ones with a `gory` flag, together with one in `SWORD_CLEAVES` and `EXTINGUISHER_KILLS`: bodies pass through each other (`Simulation.entangled`), and all of the victim has to be there. `impales` puts a fist or a foot through his chest, drawn behind him (`buriedShape`), `heart` is the one in the hand, `rips` takes an arm or a leg off and `limb` says how it is held (`Ragdoll.wield`), `swells` is drawing only (`Stickman.headache`), `gore` is the sound and the blood (`SPILLS`, `GORE` in `sounds.ts`). `unarmed` ones need a victim with empty hands
- A blade in somebody keeps its direction (`Item.settle`), and is level or upright before it goes in
- Crouching with a sword at somebody on the floor: light punch is one of `FLOOR_STABS`, heavy punch one of `COUPS_DE_GRACE` (`Duel.floored`, `Beat.tip` for the upright blade). Enemies do it to him when he has little left (`Fighter.stomp`)
- With nobody standing in sight he shoots at whoever is on the floor, or knocked off his feet and still in the air (`Surroundings.downed`, `DRILLS.floored`)
- Now and then the next enemy has a pistol or a sword (`GUNMAN_CHANCE`, `SWORDSMAN_CHANCE`). `Fighter.gunplay` aims for a while before he fires, at the neck, so ducking dodges it
- Sliding into a gun kicks it up into his hand (`flipped`), and he can fire it in the same slide
- `VAULT` (space in the air near somebody), `MULE_KICK` (heavy kick from the crouch with somebody only behind him, `stalked`), the hanging crane in `JUMP_KICKS` (`hangs`), `CRESCENT_KICK` and `WHIRLWIND_KICK` in a Tornado combo, and two throws in `FIST_KILLS`
- `nodding` caps every neck, whatever is drawn or blended, and a head somebody leans on passes through him (`Ragdoll.cricked`)
- T shows off (`TAUNTS`), only while idle, and anything else he does comes first
- A door never shuts on somebody in the way, lying or flying (`Ragdoll.across`), and a weapon wedged in a frame lets go of it before the arm does
- `LOW_KICKS` are the kicks from the crouch (`low`), with timings after Street Fighter 2. The arm behind him goes to the floor (`leaning`), the hips stay low enough for it to reach (`leaningHips`), and `twice` hits once with each leg, throwing on the second
- A flying kick picks whom it is for as he takes off and lands with whichever foot gets there first (`reached`). One jump gives him one climb of `RAPID_KICKS`, however slowly he kicks (`climbs`)
- Whatever he holds passes through people, or it snags on them during the wind-up. `Move.late` hurts nobody until that far into the strike. `Simulation.cut` lands a blow with a sword or a gun (`melee`) when it meets somebody on its way towards him
- Heavy punch with any gun hits with the gun (`PISTOL_WHIPS`, `BUTT_STROKE`) and never fires it. The one exception is `GUN_KATA`, with a pistol
- `LOW_PUNCHES` are the punches from the crouch, all to the groin. He shuffles after whoever he is hitting, and `Move.finish` tips the man over in the end. Heavy punch and up from the crouch is `RISING_UPPERCUT`, whichever key comes first (`sprung`)
- Somebody who is `toppled` goes over, whatever smaller blows he takes on the way
- Light kick held keeps the knee up (`HANGING_KICKS`), and each new press kicks from there. Running and then down slides, turning on the run skids
- A tap fires one round, quick taps follow a drill, and holding fires a rifle with `auto`. The last round makes a gun `spent`: he drops it, or throws it if he was in a hurry, and it fades away. Enemies have as many rounds as he does, and only ever drop theirs
- `GameScene.ammoCounter` is on trial and may go
- The camera has slack (`SLACK`), so breathing and swaying never move it
- Limbs caught inside something after a turn feel only the floor until they are clear (`Ragdoll.untangle`)
- Drawings are best effort: a limb that has landed stays on what it hit (`reachFor`), and a throw with a wall behind him pins him there
- Variety comes from `Stickman.pick` and `roll`, seeded by `SimulationOptions.seed`. Real randomness belongs in the render layer, which picks the seed
- Node runs the `.ts` files directly: imports need the `.ts` extension, and only erasable syntax works

- A crate is a `Prop` with `strength`: `Simulation.damage` wears it down, `breakCrates` turns it into a `smash` event, drawn as boards by `shards`. A blade goes through (`chop`, `Stickman.sweeping`)
- A big crate (`addCargo`) stands still, counts as floor and brings its own `ledges`, which go when it breaks. `crateArt` draws any crate as one of `CRATE_DESIGNS`, by its `serial`: a new look is one line there
- Whatever can be destroyed is never the only way on. Walls and slabs must be within reach without crates (tested in `level.test.ts`)
- Enemies fetch weapons off the floor (`Fighter.fetch`), from `Simulation.loot`, which is empty in the demo. Some swap what they hold for one that suits the distance better (`WORTH`): each `Fighter` has his own luck, and makes up his mind once about each weapon
- The sword never cuts upwards, that is the blunt edge. Moves that turn or reach behind him are only picked when somebody is there to hit (`shadowed`, `stalked`): `SWORD_SPINS`, `CROUCHED_SPIN`, `BACK_KICK`, and `BLIND_THRUST`, which stabs behind him without turning
- He is flat but turns in three dimensions: `yaw` is about his own axis, `twist` is his shoulders, and `shapes.ts` draws both foreshortened. `Move.spins` and `whirls` say when a blow goes round, `crosses` when it cuts from one shoulder to the other hip. Walking the other way turns him the same way
- `RAISED_BLADE` and `RAISED_BLADE_KILLS`: a heavy blow with the sword while somebody is about to land on him (`diver`)
- A gun is always aimed at whoever he would shoot (`watched`). A head over an edge is enough to be seen (`Simulation.sees`), he aims at what nothing covers (`uncovered`), and a long gun only fires once the barrel is there (`onTarget`). A pistol is pulled in close and fires point blank. Long guns are at the shoulder at a distance and at the hip up close (`levelled`), and with the muzzle past him a press is one of `GUN_SHOVES` instead (`tooClose`)
- `Firearm.recoil` kicks the gun up and back through the arms (`jolted`), never the body. Gun whips come from the side, with `spins`
- Spinning kicks: `spins` is when he goes round and `turns` how many times. `late` must keep the leg from hurting anybody while it is behind him, and moves with `late` are not picked with somebody running at him (`charged`). `hurried` fits one into a combo. They are a solid part of the fight, not most of it. `HURRICANE_KICK` is the one in a running jump
- `BLACK_WIDOW` is a rare flying heavy kick that latches on (`LATCHING_CHANCE`) and rolls him over backwards (`Duel.rolls`)
- On the floor he gets up sooner than enemies do (`DOWN_FOR`, `HERO_RISES`). A direction and a kick gets up feet first (`GetUp.kicks`): `KICK_OVER` at somebody by his head, `KIP_KICK` the other way. `GetUp.lifts` takes him off the ground
- Somebody alive who lands propped up on something is slippery only for `TIPPING_SECONDS`, and gets up after `LIES_AT_MOST` whatever he is lying on. Hanging still in the air with nothing to hold on to, he lets go of whatever it is (`unhook`)
- `SHOTGUN_COUPS` for somebody on the floor. `Beat.barrel` holds a gun against somebody
- Arms and legs of two people never collide, and nobody on his feet lifts another (`Simulation.lifts`). `keepApart` holds them apart instead
- He steps onto small boxes with whichever foot is nearest (`survey`, `footing`, `treadAt`)
- `idles.ts` is what he gets up to when left alone (`fidget`), by what he holds. `does` are errands at a time (hat, cigarette, sounds), `prop` a toy, `wrists` turns what he holds, `sinks` lets him sit. `belongings` in `shapes.ts` draws it all. The hat stays on until somebody hits him, the cigarette for `CIGARETTE_SECONDS`
- He may blow the smoke off the gun after the last one on screen (`coolOff`, `SMOKE_BLOWN`), and so may an enemy. The muzzle is always ahead of him and never points at him (tested in `smoke.test.ts`)
- `vary` is for looks only and has its own sequence (`mood`), so it changes nothing else. `pick` and `roll` decide what happens
- `DIVE_SHOT` is a pistol fired in a running jump. Space with a sword throws it at somebody out of reach. T with a gun pointed at him is `BULLET_LEAN`. Heavy kick while hanging kicks off the wall, and at somebody by an edge kicks him over it (`PUSHED_OFF`)
- Move bodies with `place`, never `setTransform`: planck forgets whole turns, and the joints do not
- After being a `ghost`, turning, or lying down, whatever of him is in the ground (`deep`) feels nothing and he slides out the shortest way (`digOut`). Never make a limb solid inside a wall, or it is shot out of it
- `Level.grow` keeps things and enemies back until the floor under them is there
- A `Stunt` is a generator that presses keys one step at a time, once `when` says the moment is right. Each act lists its own (`Act.stunts`), and does each at most once. `opens` holds everybody else back until it is over, `armed` lets him fetch the weapon first, `spares` keeps the beaten alive for it and nobody comes in during it. A new move belongs in the fight as one of these
- The hideout has a `balcony`, with a ledge. Whatever lifts somebody, `vault` too, needs `headroom`, or he goes through the ceiling (`headroomFor`)
- The last man in the fight scene gets a title card (`Showdown.bossSeconds`, `GameScene.titleCard`)
- The game is an endless level, first to the right and then down. `?arena` opens the old room, which the browser tests and the demo use
- `Level.grow` makes up the way ahead from the seed, `Simulation.explore` builds it and forgets what is far behind. No wall is higher than he can climb, and the floor has no holes. A new kind of place is one method in `level.ts` and one line in `PARTS`
- The floor is not at 0 in a level: ask `Ragdoll.floor` or `Simulation.floorAt`. Call `floorAt` on its object, it needs `this`
- Ground up to chest high (`RISES`) he gets up on without jumping for it, at a run without losing speed (`Stickman.pickRise`). A `Rise` is drawings with the corner at 0, 0: hands and feet stay put while the next drawing has them in the same place, `runs` ones start from whichever foot comes down next, `bare` ones need both hands, `shy` ones are only for when nobody is up there and never for enemies. A new one is one entry. `loose` ledges, those of crates, only on up
- Jumping at a `Ledge` grabs it (`Stickman.hold`), up climbs, down lets go, any blow knocks him off. `CLIMBS` are weighted, `HANDSTAND` is the rare one, never for enemies or with one of them up there. He is a `ghost` on the way there, or his arms push him off the wall, but only until he strikes, misses or passes the edge, or he ends up inside the platform. `Hold.stands` says which feet are down: they stay put and his hips go over them. `overEdge` lifts the others clear
- A `Ledge` with `wall` from `LEDGE.chest` up never uses `CLIMBS`, only free-hanging edges do. `reachUp` in `ascents.ts` takes him from wherever he is, however fast, up the wall in one to three steps, and then one of `TOPS` over the edge. Without up held he stops at the edge, braced (`bracing`)
- An `Ascent` is a list of `Moment`s in metres from the edge: where his hips are, and for every limb either angles or what it holds (`{ wall }`, `{ top }`, `{ floor }`, `{ elbow }`). The joints are worked out from that, and again every step, so what holds on stays put. A new way over is one function and a line in `TOPS`: `fast` and `still` say when, `showy` is only with nobody up there, `plain` is for enemies too, `over` and `lands` are the room it needs. `fullHeights.test.ts` tries it at every height
- `Ragdoll.roundCorner` keeps arms and legs out of the corner while he is a `ghost` on his way up, and what holds on up there only from sinking in. `upInFront` sends a hand up in front of the wall before it goes over
- With both hands on a wall what he holds weighs next to nothing (`Item.weigh`), or turning it throws his arm about
- Jumping at a high edge is one of `LEAPS`, for enemies too, and running off one sometimes tumbles (`TUMBLES`)
- `Fighter.travel` takes enemies up and down after him, `unblock` gets them past whatever they are stuck on
- `DESCENTS` are for enemies coming down on him (`Stickman.descending`), by what they hold. `Fighter.plans` picks the key at the edge, `hunting` keeps him from somersaulting past, `lands` is how far in front of him he means to land (`homeIn`), and `halves` cuts him in two if it kills. A new one is one entry, tried in `descents.test.ts`
- `PLUNGES` are superhero drops, for him only (`Stickman.plunges`): down, freshly pressed in any jump, is a knee in the floor, and a blow is one of the others once he has left a ledge at least `PLUNGING.drop` high. Nothing touches him until he is on his feet (`untouchable`). He steers for where most of them are (`landingSpots`), turns are tied to how far he has left to fall, and `lands` starts as he meets the floor or anything loose on it. A `Shock` says who gets what, and the first in a beat that suits somebody is his. `quake` is what it does to the room. A new one is one entry, tried in `plunges.test.ts`
- Somebody with a gun and a clear view from another floor gets a turn too (`overlooks`), fires a few rounds (`Fighter.snipe`) and then comes himself. Enemies `asleep` wake up once they can see him (`ASLEEP.seen`)
- Down and space, however quick, drops what he holds, or reaches for what lies next to him (`handle`, `towardsItem`, `POSES.stoop`), what he put down last coming last (`putDown`), so he gets to all of them in turn. Dropping a weapon ends the blow it was in
- `SWORD_SLIDES` are the sword attacks from a slide, light and heavy, `whole` ones with their own legs. `Move.mows` only cuts legs
- No body is a `bullet`: the continuous pass ignores joints, and once threw something on a rope across the room
- In a beat, `sits` is how high his own hips are, and `moves` how far he takes the other man along
- The last blow of a combo steps in after a head that was knocked back (`REELING`)
- The way goes right past `BUILDINGS` ordinary buildings, the seed says how many, then through the `gate` and down for good. `Level.site` is the complex: `dig` makes one floor at a time, under whatever ladders lead there, in the order of `ZONES` and then `DEEPER` for ever. Every number in it is a range or a chance. `?buildings=0` starts at the gate
- Buildings stand up to three in a row (`Lot`), with a `tunnel` under the street or a `bridge` between upper floors, and the street is always open too. `raise` builds one, also the barracks
- Under the gate there is no ground, only slabs (`platforms`) and rock (`solids`), which must never stick into a room (tested in `complex.test.ts`)
- `Level` never forgets what it made, and the map draws from that: only what the camera has shown (`Seen`), however little of a room that was. No people and no things on it. M makes it large
- A level has buildings with several floors, cellars, stairs and ladders. The arrows (`Level.turns`) show the main way, side paths are free. Anything 3 m or higher needs a ladder, or nobody gets up there
- Space in the air catches a ladder he rushes past, also a little early or late and out of a kick or a drop (`Stickman.snatches`, `SNATCHING`), and what speed he had swings him (`rung.off`)
- Space takes hold of a ladder and lets go of it, up and down climb (`Stickman.scale`). He is a `ghost` on it, so he goes through the thin floor, and after letting go inside one until nothing of him is `embedded` (`sinks`). He is drawn from behind, `CLIMBING_DEPTHS` puts a hand and a foot on either side. When he stops he finishes the step (`restingHips`)
- Feet land inside a step of the stairs, near its middle, never on its edge (`squared`, `stepAt`)
- A long gun is turned onto its target before the first shot (`bringToBear`), and never fires on its way there
- Swords clash (`Simulation.clash`): always when both are striking, otherwise when the other one `fends`. Whoever parries answers quickly (`RIPOSTE_REST`). `Stickman.higher` is how much higher he stands than whoever is in front of him, which picks `UPHILL` or `DOWNHILL` moves, and from above a blade does more and gets parried less often
- `Decor` stands behind everybody and is never in the way. Blows, bodies and bullets near it break it (`wreck`), bullets go on through. A fire extinguisher only rattles, until a blade or a bullet makes a `Canister` of it: it flies about the room and knocks people over
- A new kind of thing is a line in `DECOR` and one each in `WHOLE`, `REMAINS`, `DEBRIS` (`furniture.ts`) and `WRECKS` (`sounds.ts`), then in a room in `ROOMS`. `sheds` is what comes out of it at every blow, also the last
- `STRUCK` in `sounds.ts` is what a sword, a bat and an extinguisher sound like against each kind of `Stuff`, `woundCue` against people. `MADE_OF` says what a thing is made of, steel unless it is in there, and `by` on `chip` and `wreck` which weapon it was
- A level starts simple: white rooms on one floor with the light on. `Level.toughness` brings in new `PARTS` and kinds of room (`after`), more floors, less light and less space between things (`ramp`, `decorate`)
- `KNEES` replace a kick at somebody closer than `KNEEING_DISTANCE`, also as the first blow of a combo. Later blows of a combo find their own distance
- A bat (`BAT_MOVES`) and a fire extinguisher (`EXTINGUISHER_MOVES`) are weapons like the sword, but `melee`. He backs off until there is room to swing (`SWINGING_ROOM`). `scoops` only hits between the legs, `homers` may take the head along. `Item.prop` hangs one on a wall or leans it there until somebody takes it with space (`takeDown`). A heavy punch with the extinguisher throws it, enemies throw it back (`LOBBING`), and a bullet makes a `Canister` of it wherever it is (`puncture`). Another thing off the wall goes in `Simulation.unhook` and `ITEMS`
- Floors have a see-through piece round every ladder (`holes` in `terrainShapes`), drawn over whoever climbs. `doorArt` draws doors, `LAMPS` in `world.ts` the kinds of lamp, one per room (`Interior.style`)
- `Lamp` swings when a weapon or a limb hits it (`knockLamps`), and the third knock breaks it. A bullet does at once. In a `dark` room lamps come on as he gets near, and `darkness` is drawn over everybody but him
- Doors open both ways, a kick always away from him (`kickIn`), into whoever is behind. A shotgun close by blasts one in (`BLASTING_REACH`): it flies off with a `hole` in it, turning, and takes people along. `Simulation.runway` says how far it can go, and a wall that is too close it leans on. A bat or an extinguisher batters one open (`Simulation.batter`), the glass first if it is `glazed`. Rifle rounds go through a shut door (`Firearm.pierces`), and from further off a shotgun only takes the glass. Once the glass is gone every round goes through there, and he aims at whatever shows. A `loose` one falls off its hinges
- Enemies on another floor are `asleep` until he is on it or fires a gun, at most `MOST_AWAKE` at a time. Only those near his own floor have a health bar
- `CROWDED_MOVES` replace any blow while somebody is close on each side (`Stickman.flanks`). `touches` says who is hit when and with what, `heads` where the heads are that he has hold of. They have to hit both, and `varied` keeps the last few from coming back
- `HEADBUTTS` come instead of a quick punch nose to nose with one man and nobody else near (`BUTTING`). `GRAPPLES` and, against a wall, `WALL_GRAPPLES` now and then come instead of a throw. `BAT_KILLS` finish with the bat, where `Beat.club` turns it
- Moves with `wants` are only for somebody within reach, never at thin air. `twice` hits again in the second half, and only the last one takes a limb off
- A blow with a `joint` goes past the guard, and so does everything that `touches` (`Ragdoll.swinging`). Nobody stays standing on whoever he has kicked in the air (`dropping`)
- Every move in every list is tried in `repertoire.test.ts`: a new one has to land, and look right to `JankWatch`
- He sees nobody behind a shut door (`shutOff`), or he would kick at the man and not the door
- With something low overhead or in a doorway, weapons get `CRAMPED` moves (`Simulation.ceiling`)
- Whoever goes up or down a ladder with somebody at the end of it, or on it, gets there with a boot or a fist first (`fightOn`, `LADDER_BLOWS`). Enemies do the same, but wait at the end of one he is already on
- Nothing big to climb stands under something without `STANDING_ROOM` above it (`clearUnder`, tested in `complex.test.ts`), and a crate that does has no ledges
- Things lose `PIECES` as they are worn down, before they break. Some are `FLAMMABLE`, which hurts nobody. A fuse box has `POWERS`: hitting it darkens the room. `LEAKS` spray water once broken
- A `HealthKit` is taken down with space, and he sits down with it (`patient`). It heals only once it is open and he has rustled about in it (`MENDING`). Anything else he does interrupts it, and he can go on later
- Bathrooms are the themes `washroom` and `showers`. A room with `repeats` has several of the same thing side by side
- `OTHER_FLOOR` is how far up or down somebody counts as being on another floor, for blows, grabs and whom he aims at
- Tests build a place with `Simulation.build`, and hang up something heavy to hit with `hangDummy`

## Browser tests

`?manual` stops the clock; `window.__game.advance(seconds)` moves it. `?seed=5` plays that fight, or that level. Never wait for real time to pass.
