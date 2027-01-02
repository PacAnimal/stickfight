import { isGun, type Item } from './items.ts';
import { HIDEOUT_HALF_WIDTH, type Entrance, type Simulation } from './simulation.ts';
import { NO_INPUT, type Control, type Input, type Stickman } from './stickman.ts';

// what a stunt needs to know about the fight it is in
export interface Stage {
  readonly sim: Simulation;
  // the nearest one on his feet, and the nearest one on the floor who is still alive
  readonly opponent: Stickman | null;
  readonly downed: Stickman | null;
  // how many are left, with those who are still to come
  readonly left: number;
  sendIn(entrance: Entrance): Stickman;
}

// Keys pressed one step at a time, once the moment is right. It is over when it runs out, or somebody stops him.
export interface Stunt {
  name: string;
  // nobody comes in, and nothing else happens, until it is over
  opens?: true;
  // an opening for whatever weapon the act is about, which he fetches first
  armed?: true;
  // the ones he puts on the floor stay alive for it, and nobody comes in during it
  spares?: true;
  when(stage: Stage): boolean;
  play(stage: Stage): Generator<Input, void, void>;
}

type Side = 'left' | 'right';

const LONGEST_RUN = 2.6;
const SLIDING_RANGE = { nearest: 2.4, farthest: 5 };
const SLIDES_FROM = 1.7;
const SLIDING_SPEED = 3.2;
// nobody slides out of the door
const INDOORS = 4.5;
const DRAWN_RANGE = 4.4;
// he fires a second after he has taken aim
const AT_THE_LAST_MOMENT = 0.5;
const CUTS_FROM = 1.15;
// they run at each other, so it takes a lot of room
const DIVING_RANGE = { nearest: 5, farthest: 8.5 };
const DIVING_SPEED = 2.8;
const THROWING_RANGE = { nearest: 2, farthest: 3.6 };
const SURROUNDED = 1.15;
const ABOVE = 5.5;
const OVER_HIS_HEAD = 3.4;
const FLOORED_REACH = 0.4;
const WALKS_OVER = 6;
// nobody stands in the way
const ELBOW_ROOM = 1.9;
const SETTLED_SECONDS = 0.15;
const GUN_SLIDE = 1.5;
const RUN_UP_LIMIT = 5.4;
const ITEM_CLEARANCE = 0.8;
// a dive takes him this far
const DIVE_LIMIT = 4.5;
const DIVE_LENGTH = 3.2;
export const BELOW_THE_EDGE = 0.45;

export const press = (...controls: Control[]): Input => ({ ...NO_INPUT, ...Object.fromEntries(controls.map(control => [control, true])) });
const xOf = ({ ragdoll }: Stickman): number => ragdoll.centre().x;
const towards = (gap: number): Side => gap > 0 ? 'right' : 'left';
const between = (value: number, { nearest, farthest }: { nearest: number; farthest: number }): boolean => value > nearest && value < farthest;
const gapTo = ({ sim }: Stage, figure: Stickman | null): number => figure ? xOf(figure) - xOf(sim.stickman) : Infinity;
const free = ({ sim: { stickman } }: Stage): boolean => !stickman.attack && (stickman.action === 'idle' || stickman.action === 'walk');
const running = ({ sim: { stickman } }: Stage, side: Side): Input => press(side, ...(stickman.running ? [] : ['run' as const]));

// nothing lies in the way, or he would kick that up instead
const clear = (stage: Stage): boolean => {
  const gap = gapTo(stage, stage.opponent), x = xOf(stage.sim.stickman);
  return stage.sim.items.every(item => item.held || (item.position().x - x) * gap < 0 || Math.abs(item.position().x - x) > Math.abs(gap) + ITEM_CLEARANCE);
};

function* wait(until: () => boolean, seconds: number, { sim }: Stage, input: () => Input = () => NO_INPUT): Generator<Input, void, void> {
  for (const end = sim.time + seconds; !until() && sim.time < end;) yield input();
}

// at a run, down, and whatever he does with it on the way
function* slide(stage: Stage, side: Side, from: () => boolean, then?: () => Control | null): Generator<Input, void, void> {
  const { stickman } = stage.sim;
  yield* wait(() => from() && Math.abs(stickman.ragdoll.velocity().x) > SLIDING_SPEED, LONGEST_RUN, stage, () => running(stage, side));
  yield* wait(() => stickman.action === 'slide', 0.2, stage, () => press('down', side));
  let key = then?.() ?? null;
  while (stickman.action === 'slide') {
    yield key ? press('down', key) : press('down');
    key = key ? null : then?.() ?? null;
  }
}

const pastime = (name: string): Stunt => ({
  name, opens: true,
  when: free,
  *play(stage) {
    const { stickman } = stage.sim;
    stickman.amuse(name);
    yield* wait(() => !stickman.taunting, 6, stage);
  },
});

// something to do before they get here
export const LIGHT_UP = pastime('Light');

export const LAST_DRAG: Stunt = {
  name: 'last drag',
  when: stage => stage.left === 0 && free(stage) && !stage.sim.stickman.holding,
  *play(stage) {
    const { stickman } = stage.sim;
    yield* wait(() => false, 0.7, stage);
    stickman.amuse(stickman.cigarette ? 'Drag' : 'Light');
    yield* wait(() => !stickman.taunting, 5, stage);
  },
};

export const SLIDE_TACKLE: Stunt = {
  name: 'slide tackle',
  when: stage => free(stage) && !stage.sim.stickman.holding && between(Math.abs(gapTo(stage, stage.opponent)), SLIDING_RANGE) && Math.abs(xOf(stage.opponent!)) < INDOORS && clear(stage),
  *play(stage) {
    const foe = stage.opponent!;
    yield* slide(stage, towards(gapTo(stage, foe)), () => Math.abs(gapTo(stage, foe)) < SLIDES_FROM);
  },
};

export const SLIDING_CUT: Stunt = {
  name: 'sliding cut', opens: true, armed: true,
  when: stage => free(stage) && stage.sim.stickman.holding?.kind === 'sword',
  *play(stage) {
    // from the side with the most room
    const foe = stage.sendIn({ x: xOf(stage.sim.stickman) > 0 ? -INDOORS : INDOORS, y: ABOVE, health: 60 });
    let cut = false;
    yield* wait(() => foe.grounded && !foe.helpless, 2, stage);
    yield* slide(stage, towards(gapTo(stage, foe)), () => Math.abs(gapTo(stage, foe)) < SLIDES_FROM + 0.4, () => {
      if (cut || Math.abs(gapTo(stage, foe)) > CUTS_FROM + 0.3) return null;
      cut = true;
      return 'heavyPunch';
    });
  },
};

// up the wall and over the edge, somebody drops in behind him, and leaves the short way
export const BALCONY: Stunt = {
  name: 'balcony', opens: true,
  when: stage => stage.sim.balcony !== null && free(stage),
  *play(stage) {
    const { sim } = stage, { stickman } = sim, { from, to, y } = sim.balcony!, start = to + BELOW_THE_EDGE;
    const upThere = (): boolean => stickman.grounded && stickman.ragdoll.floor().height > y - 0.1;
    yield* wait(() => Math.abs(xOf(stickman) - start) < 0.12, 5, stage, () => {
      const gap = start - xOf(stickman), far = Math.abs(gap) > 1.6;
      return press(towards(gap), ...(stickman.running === far ? [] : ['run' as const]));
    });
    yield* wait(() => stickman.action === 'idle' && stickman.ragdoll.facing < 0, 0.8, stage, () => stickman.ragdoll.facing < 0 ? NO_INPUT : press('left'));
    yield press('up');
    yield* wait(() => stickman.action === 'hang', 1.2, stage);
    yield* wait(() => false, 0.35, stage);
    yield* wait(() => upThere() && stickman.action === 'idle', 4, stage, () => press('up'));
    if (!upThere()) return;
    const inside = from + 0.45;
    yield* wait(() => xOf(stickman) < inside, 1.5, stage, () => press('left'));
    const foe = stage.sendIn({ x: to - 0.55, y: y + 2.6, health: 50 });
    yield* wait(() => stickman.ragdoll.facing > 0, 0.8, stage, () => press('right'));
    yield* wait(() => foe.grounded && foe.action === 'idle', 1.6, stage);
    yield* wait(() => foe.helpless || Math.abs(gapTo(stage, foe)) < 0.85, 0.8, stage, () => press('right'));
    yield* wait(() => stickman.action === 'idle', 0.3, stage);
    if (!foe.helpless) yield press('heavyKick');
    yield* wait(() => !stickman.attack && stickman.action === 'idle', 1.2, stage);
    // and after him
    yield* wait(() => to - xOf(stickman) < 0.45 || !upThere(), 1.6, stage, () => press('right'));
    if (upThere()) yield press('right', 'up');
    yield* wait(() => !upThere() && stickman.grounded, 2, stage, () => press('right'));
  },
};

export const LEAN_BACK: Stunt = {
  name: 'lean back',
  when: stage => free(stage) && stage.opponent?.holding?.kind === 'gun' && Math.abs(gapTo(stage, stage.opponent)) < DRAWN_RANGE,
  *play(stage) {
    const { stickman } = stage.sim, foe = stage.opponent!;
    yield* wait(() => foe.sights !== null && stickman.action === 'idle', 2.5, stage, () => stickman.running ? press('run') : stickman.ragdoll.facing * gapTo(stage, foe) < 0 ? press(towards(gapTo(stage, foe))) : NO_INPUT);
    yield* wait(() => foe.sights === null, AT_THE_LAST_MOMENT, stage);
    yield press('taunt');
    yield* wait(() => !stickman.taunting, 3, stage);
    // under the next one
    yield* SLIDE_TACKLE.play(stage);
  },
};

export const RAISE_THE_BLADE: Stunt = {
  name: 'raise the blade',
  when: stage => free(stage) && stage.sim.stickman.holding?.kind === 'sword' && Math.abs(gapTo(stage, stage.opponent)) > SLIDING_RANGE.nearest,
  *play(stage) {
    const { stickman } = stage.sim;
    yield* wait(() => stickman.action === 'idle', 0.6, stage);
    const foe = stage.sendIn({ x: xOf(stickman) + stickman.ragdoll.facing * 0.3, y: ABOVE, health: 60 });
    yield* wait(() => foe.ragdoll.centre().y < OVER_HIS_HEAD, 1.5, stage);
    yield press('heavyPunch');
    yield* wait(() => !stickman.attack, 4, stage);
  },
};

export const BOTH_WAYS: Stunt = {
  name: 'both ways',
  when: stage => {
    const { stickman, crew } = stage.sim;
    const gaps = crew.filter(({ figure }) => !figure.dead && !figure.helpless).map(({ figure }) => gapTo(stage, figure)).filter(gap => Math.abs(gap) < SURROUNDED);
    return free(stage) && stickman.holding?.kind === 'sword' && gaps.some(gap => gap > 0) && gaps.some(gap => gap < 0);
  },
  *play(stage) {
    yield press('heavyPunch');
    yield* wait(() => !stage.sim.stickman.attack, 3, stage);
  },
};

export const THROW_THE_SWORD: Stunt = {
  name: 'throw the sword',
  when: stage => {
    const { stickman } = stage.sim, gap = gapTo(stage, stage.opponent);
    return free(stage) && stickman.holding?.kind === 'sword' && between(Math.abs(gap), THROWING_RANGE) && gap * stickman.ragdoll.facing > 0 && stage.left === 1;
  },
  *play(stage) {
    yield press('interact');
    yield* wait(() => !stage.sim.stickman.attack, 1.5, stage);
  },
};

// for somebody at his feet, with a blade or a barrel
export const COUP_DE_GRACE: Stunt = {
  name: 'coup de grace', spares: true,
  when: stage => {
    const { stickman, crew } = stage.sim, kind = stickman.holding?.kind, foe = stage.downed;
    if (!free(stage) || (kind !== 'sword' && kind !== 'shotgun') || !foe?.floored || Math.abs(gapTo(stage, foe)) > WALKS_OVER || Math.abs(xOf(foe)) > HIDEOUT_HALF_WIDTH) return false;
    return crew.every(({ figure }) => figure.dead || figure.floored || Math.min(Math.abs(gapTo(stage, figure)), Math.abs(xOf(figure) - xOf(foe))) > ELBOW_ROOM);
  },
  *play(stage) {
    const foe = stage.downed!, crew = [...stage.sim.crew], minds = crew.map(({ mind }) => mind);
    // the others hang back and watch, or stay on the floor
    for (const one of crew) {
      one.mind = null;
      one.figure.beaten = true;
    }
    try {
      yield* finishOff(stage, foe);
    } finally {
      crew.forEach((one, i) => {
        one.mind = minds[i]!;
        one.figure.beaten = false;
      });
    }
  },
};

function* finishOff(stage: Stage, foe: Stickman): Generator<Input, void, void> {
  const { stickman } = stage.sim, off = (): number => gapTo(stage, foe);
  // he runs over if it is far, but not all the way, or going down would be a slide
  yield* wait(() => !foe.floored || Math.abs(off()) < SLIDES_FROM, 3, stage, () => running(stage, towards(off())));
  yield* wait(() => !foe.floored || (Math.abs(off()) < FLOORED_REACH && off() * stickman.ragdoll.facing > -0.1 && !stickman.running), 1.6, stage, () => press(towards(off()), ...(stickman.running ? ['run' as const] : [])));
  if (!foe.floored) return;
  yield* wait(() => false, SETTLED_SECONDS, stage, () => press('down'));
  yield press('down', 'heavyPunch');
  yield* wait(() => !stickman.attack, 4, stage);
}

// kicks it up into his hand on the way past
export const SCOOP_UP: Stunt = {
  name: 'scoop up', opens: true,
  when: stage => free(stage) && runAt(stage) !== null,
  *play(stage) {
    const { stickman } = stage.sim;
    if (stickman.holding) {
      yield* wait(() => false, SETTLED_SECONDS * 2, stage, () => press('down'));
      yield press('down', 'interact');
      yield* wait(() => false, SETTLED_SECONDS, stage);
    }
    const run = runAt(stage);
    if (!run) return;
    const { item, side } = run, way = side === 'right' ? 1 : -1, ahead = (): number => way * (item.position().x - xOf(stickman));
    yield* wait(() => ahead() > SLIDING_RANGE.nearest, 2, stage, () => running(stage, side === 'left' ? 'right' : 'left'));
    yield* slide(stage, side, () => ahead() < GUN_SLIDE);
  },
};

// the pistol, and the way to come at it with no other gun in between
function runAt({ sim: { stickman, items } }: Stage): { item: Item; side: Side } | null {
  const guns = items.filter(({ kind, spent, held }) => isGun(kind) && !spent && !held), x = xOf(stickman);
  const runs = guns.filter(({ kind }) => kind === 'gun').flatMap(item => ([-1, 1] as const).map(way => ({ item, way, start: item.position().x - way * SLIDING_RANGE.nearest })));
  const possible = runs.filter(({ item, way, start }) => Math.abs(start) < RUN_UP_LIMIT && guns.every(gun => gun === item || way * (gun.position().x - start) < 0 || way * (gun.position().x - item.position().x) > 0));
  const best = possible.sort((a, b) => Math.abs(a.start - x) - Math.abs(b.start - x))[0];
  return best ? { item: best.item, side: best.way > 0 ? 'right' : 'left' } : null;
}

export const DIVE_AND_SHOOT: Stunt = {
  name: 'dive and shoot',
  when: stage => free(stage) && stage.sim.stickman.holding?.kind === 'gun' && !stage.sim.stickman.holding.spent && between(Math.abs(gapTo(stage, stage.opponent)), DIVING_RANGE) && Math.abs(xOf(stage.sim.stickman) + Math.sign(gapTo(stage, stage.opponent)) * DIVE_LENGTH) < DIVE_LIMIT,
  *play(stage) {
    const { stickman } = stage.sim, foe = stage.opponent!, side = towards(gapTo(stage, foe));
    yield* wait(() => Math.abs(stickman.ragdoll.velocity().x) > DIVING_SPEED, 0.7, stage, () => running(stage, side));
    yield press(side, 'up');
    yield* wait(() => stickman.action === 'air', 0.4, stage, () => press(side));
    yield press(side, 'lightPunch');
    yield* wait(() => stickman.grounded && stickman.action !== 'air' && stickman.action !== 'rise', 2, stage);
  },
};

// lets the gun cool off, and himself
export const SAVOUR: Stunt = {
  name: 'savour',
  when: ({ left, sim: { stickman } }) => left === 0 && stickman.holding !== null,
  *play(stage) {
    const { stickman } = stage.sim;
    yield* wait(() => stickman.taunting, 1.4, stage);
    if (!stickman.taunting) stickman.amuse('Rack');
    yield* wait(() => !stickman.taunting, 2, stage);
  },
};
