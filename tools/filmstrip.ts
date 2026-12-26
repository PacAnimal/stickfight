import { ladderShape } from '../src/render/world.ts';
import type { Box } from 'planck';
import { belongings, boneColour, buriedShape, casingShapes, doorShape, effectLines, enemies, faded, figureShape, hitStar, itemColour, itemShapes, swooshes, LABEL_OFFSET, muzzleFlash, propShape, skeletonShape, STRAINED_COLOUR, unburiedShape, WANTED_COLOUR, type Capsule } from '../src/render/shapes.ts';
import type { Point } from '../src/sim/ragdoll.ts';
import type { Simulation } from '../src/sim/simulation.ts';
import type { Stickman } from '../src/sim/stickman.ts';

const SCALE = 110;
const CELL = { width: 260, height: 260 };

const css = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`;

// Collects moments of a playtest and lays them out as one SVG contact sheet.
export class Filmstrip {
  private readonly cells: string[] = [];
  private readonly skeletons: boolean;

  // with skeletons it also draws the bones, the pose they are after and the angle of every joint
  constructor({ skeletons = false } = {}) {
    this.skeletons = skeletons;
  }

  add(sim: Simulation, label: string): void {
    const cx = sim.stickman.ragdoll.centre().x, hips = sim.stickman.ragdoll.end('torso', 'end').y;
    // goes up and down with him once he is on another floor
    const cy = Math.max(0, hips - 1.3) + Math.min(0, hips - 0.4);
    const X = (x: number): string => ((x - cx) * SCALE + CELL.width / 2).toFixed(1);
    const Y = (y: number): string => (CELL.height - 20 - (y - cy) * SCALE).toFixed(1);
    const line = ({ from, to, radius }: Capsule, colour: string): string =>
      `<path d="M${X(from.x)} ${Y(from.y)}L${X(to.x)} ${Y(to.y)}" stroke="${colour}" stroke-width="${(radius * 2 * SCALE).toFixed(1)}"/>`;
    const skin = (colour: number): string => css(this.skeletons ? faded(colour) : colour);
    const thin = ([from, to]: [Point, Point], colour: number, width: number, dash = ''): string =>
      `<path d="M${X(from.x)} ${Y(from.y)}L${X(to.x)} ${Y(to.y)}" stroke="${css(colour)}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
    const skeleton = (figure: Stickman): string => {
      const { bones, wanted, joints } = skeletonShape(figure);
      return [
        ...wanted.map(line => thin(line, WANTED_COLOUR, 1, '3 3')), ...bones.map(({ name, line }) => thin(line, boneColour(name), 1.6)),
        ...joints.map(({ name, at, degrees, strained }) => `<circle cx="${X(at.x)}" cy="${Y(at.y)}" r="2.2" fill="${css(strained ? STRAINED_COLOUR : boneColour(name))}"/>
          <text x="${X(at.x + LABEL_OFFSET[name].x)}" y="${Y(at.y + LABEL_OFFSET[name].y)}" text-anchor="middle" font-family="sans-serif" font-size="9" font-weight="${strained ? 'bold' : 'normal'}" fill="${css(strained ? STRAINED_COLOUR : boneColour(name))}">${degrees.toFixed(0)}</text>`),
      ].join('');
    };
    const figure = unburiedShape(sim.stickman);
    const polygon = (points: Point[], fill: string): string =>
      `<path d="M${points.map(p => `${X(p.x)} ${Y(p.y)}`).join('L')}Z" fill="${fill}" stroke="#000"/>`;
    const props = sim.props.map(propShape).map(({ outline, centre, radius }) => outline ? polygon(outline, '#fff')
      : `<circle cx="${X(centre.x)}" cy="${Y(centre.y)}" r="${radius * SCALE}" fill="#fff" stroke="#000"/>`);
    const scenery = [...terrain(sim).map(p => polygon(p, '#eee')), ...sim.ladders.flatMap(ladderShape).map(({ points, fill = 0xffffff }) => polygon(points, css(fill))), ...sim.doors.map(d => polygon(doorShape(d), '#fff')), ...props, ...itemShapes(sim).flatMap(({ item, parts }) => parts.map((part, i) => polygon(part, css(itemColour(item, i))))), ...casingShapes(sim).map(p => polygon(p, '#000'))];
    this.cells.push(`<g stroke-linecap="round">${scenery.join('')}
      ${buriedShape(sim.stickman).map(c => line(c, skin(0))).join('')}
      ${enemies(sim).flatMap(({ figure: f, colour }) => figureShape(f).map(c => line(c, skin(colour)))).join('')}
      ${figure.map(c => line(c, skin(0))).join('')}
      ${sim.figures().flatMap(belongings).map(({ shape, colour }) => line(shape, css(colour))).join('')}
      ${sim.figures().flatMap(swooshes).map(({ outline, opacity }) => `<path d="M${outline.map(p => `${X(p.x)} ${Y(p.y)}`).join('L')}Z" fill="#808080" fill-opacity="${opacity.toFixed(2)}"/>`).join('')}
      ${this.skeletons ? [sim.stickman, ...sim.crew.map(({ figure: f }) => f)].map(skeleton).join('') : ''}
      ${sim.events.flatMap(e => [...hitStar(e, 0.3), ...muzzleFlash(e, 0.1)]).map(p => polygon(p, '#fe0')).join('')}
      ${sim.events.flatMap(e => effectLines(e, 0.3)).map(([from, to]) => line({ from, to, radius: 0.01 }, '#000')).join('')}</g><path d="M0 ${Y(0)}H${CELL.width}" stroke="#000" stroke-width="2"/>
      ${[-1, 0, 1].map(d => `<path d="M${X(Math.round(cx) + d)} ${Y(0)}v8" stroke="#c00"/>`).join('')}
      <text x="6" y="16" font-family="monospace" font-size="12" fill="#c00">${label}</text>`);
  }

  toSvg(columns = 6): string {
    const rows = Math.ceil(this.cells.length / columns);
    const [w, h] = [columns * CELL.width, rows * CELL.height];
    const placed = this.cells.map((cell, i) =>
      `<svg x="${(i % columns) * CELL.width}" y="${Math.floor(i / columns) * CELL.height}" width="${CELL.width}" height="${CELL.height}">
        <rect width="100%" height="100%" fill="#fff" stroke="#ccc"/>${cell}</svg>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${placed.join('')}</svg>`;
  }
}

// everything he can stand on or run into, as the world has it
function terrain({ ground }: Simulation): Point[][] {
  const outlines: Point[][] = [];
  for (let fixture = ground.getFixtureList(); fixture; fixture = fixture.getNext()) if (fixture.getType() === 'polygon') outlines.push((fixture.getShape() as Box).m_vertices.map(({ x, y }) => ({ x, y })));
  return outlines;
}
