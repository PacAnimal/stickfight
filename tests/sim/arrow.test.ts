import { expect, it } from 'vitest';
import { Playtester } from '../../src/sim/playtester.ts';

const swordsman = (): Playtester => {
  const player = new Playtester({ props: false, level: true, seed: 1 }), { sim } = player;
  sim.build({ things: [{ kind: 'sword', x: sim.stickman.ragdoll.centre().x, y: 0 }] });
  sim.stickman.take(sim.items.at(-1)!);
  return player;
};
const swings = (player: Playtester): boolean => {
  const broken = [];
  for (let i = 0; i < 5; i++) broken.push(...[...player.tap('heavyPunch'), ...player.wait(0.8)].flatMap(({ events }) => events.filter(event => event.kind === 'shatter' && !event.sign)));
  return broken.length > 0;
};

it('the arrow breaks when he hits it', () => {
  const player = swordsman();
  player.wait(1);
  expect(player.sim.signpost!.arrow).not.toBeNull();
  expect(swings(player)).toBe(true);
  expect(player.sim.signpost!.arrow).toBeNull();
});

it('one that has faded away is not there to be hit', () => {
  const player = swordsman(), post = (player.sim.signpost as unknown as { post: { opacity: number } }).post, step = player.sim.step.bind(player.sim);
  player.sim.step = input => {
    post.opacity = 0.1;
    step(input);
  };
  player.wait(1);
  expect(swings(player)).toBe(false);
});
