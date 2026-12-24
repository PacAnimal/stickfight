import { castShadow, casingShapes, doorShape, effectLines, figureShape, itemShape, propShape, type Capsule } from '../src/render/shapes.ts';
import type { Point } from '../src/sim/ragdoll.ts';
import type { Simulation } from '../src/sim/simulation.ts';

const SCALE = 110;
const CELL = { width: 260, height: 260 };

// Collects moments of a playtest and lays them out as one SVG contact sheet.
export class Filmstrip {
  private readonly cells: string[] = [];

  add(sim: Simulation, label: string): void {
    const cx = sim.stickman.ragdoll.centre().x;
    const X = (x: number): string => ((x - cx) * SCALE + CELL.width / 2).toFixed(1);
    const Y = (y: number): string => (CELL.height - 20 - y * SCALE).toFixed(1);
    const line = ({ from, to, radius }: Capsule, colour: string): string =>
      `<path d="M${X(from.x)} ${Y(from.y)}L${X(to.x)} ${Y(to.y)}" stroke="${colour}" stroke-width="${(radius * 2 * SCALE).toFixed(1)}"/>`;
    const figure = figureShape(sim.stickman.ragdoll);
    const polygon = (points: Point[], fill: string): string =>
      `<path d="M${points.map(p => `${X(p.x)} ${Y(p.y)}`).join('L')}Z" fill="${fill}" stroke="#000"/>`;
    const props = sim.props.map(propShape).map(({ outline, centre, radius }) => outline ? polygon(outline, '#fff')
      : `<circle cx="${X(centre.x)}" cy="${Y(centre.y)}" r="${radius * SCALE}" fill="#fff" stroke="#000"/>`);
    const scenery = [...sim.doors.map(d => polygon(doorShape(d), '#fff')), ...props, ...[...sim.items.flatMap(itemShape), ...casingShapes(sim)].map(p => polygon(p, '#000'))];
    this.cells.push(`<g stroke-linecap="round">${figure.map(c => line(castShadow(c), '#bbb')).join('')}${scenery.join('')}
      ${figure.map(c => line(c, '#000')).join('')}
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
