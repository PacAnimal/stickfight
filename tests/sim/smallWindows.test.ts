import { describe, expect, it } from 'vitest';
import { blank } from '../../src/sim/level.ts';
import { Playtester } from '../../src/sim/playtester.ts';

// him with it in his hands, a window that far ahead, and whoever else is there
function armed(weapon: 'bat' | 'sword' | 'extinguisher', off: number, enemy?: number): Playtester {
  const player = new Playtester({ props: false, ...(enemy !== undefined && { enemy: { x: enemy, fights: false } }) }), { sim } = player, { x } = sim.stickman.ragdoll.centre();
  sim.build({ ...blank(), things: [{ kind: weapon, x: x + 0.2, y: 0 }] });
  player.play('wait 0.3, down 0.5, down+interact 0.05, down 0.5, wait 0.6');
  expect(sim.stickman.holding?.kind).toBe(weapon);
  sim.build({ ...blank(), things: [{ kind: 'window', x: sim.stickman.ragdoll.centre().x + off, y: 0 }] });
  return player;
}
const glass = (player: Playtester): boolean => player.sim.props.some(({ kind }) => kind === 'pane');

describe('a small window', () => {
  it.each(['bat', 'sword', 'extinguisher'] as const)('breaks at any blow with a %s within its reach, with nobody about', weapon => {
    for (const key of ['lightPunch', 'heavyPunch'] as const) for (const off of [0.5, 0.75, 1, 1.25]) {
      const player = armed(weapon, off);
      player.play(`${key} 0.05, wait 1`);
      expect(glass(player), `${key} at ${off}`).toBe(false);
    }
  });

  it('stays whole out of reach', () => {
    const player = armed('bat', 2.4);
    player.play('lightPunch 0.05, wait 1');
    expect(glass(player)).toBe(true);
  });

  it('is left alone while there is somebody to hit', () => {
    const player = armed('bat', 0.9, -1.2);
    player.play('left 0.05, wait 0.4, lightPunch 0.05, wait 1');
    expect(glass(player)).toBe(true);
  });
});
