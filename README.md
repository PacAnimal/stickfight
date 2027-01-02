<div align="center">

[![Stickfight: a stick figure dives through a server room in slow motion, rifle first](https://raw.githubusercontent.com/PacAnimal/stickfight/assets/title.gif)](https://pacanimal.github.io/stickfight/)

# [▶ Play it in your browser](https://pacanimal.github.io/stickfight/)

One stick figure against everybody else. Nothing to install.

[![Test and deploy](https://github.com/PacAnimal/stickfight/actions/workflows/deploy.yml/badge.svg)](https://github.com/PacAnimal/stickfight/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/PacAnimal/stickfight)](https://github.com/PacAnimal/stickfight/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-e8813a)](LICENSE)

</div>

Everybody in Stickfight is a physical body with muscles. Blows land where they land, people fall the way
they were hit, and whoever stands behind them goes down too. No two fights end the same way.

<table>
<tr>
<td width="50%"><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/one-against-six.gif" alt="One against six"><br><b>Fists and feet.</b> Combos, throws, sweeps and flying kicks, against a whole crowd.</td>
<td width="50%"><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/boomstick-ballet.gif" alt="A shotgun dive through a library"><br><b>Bullet time.</b> Dive with a gun in your hand, and now and then the world slows down to watch.</td>
</tr>
<tr>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/blade-on-the-roof.gif" alt="A sword fight on a roof"><br><b>Cold steel.</b> The sword takes off whatever it hits.</td>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/home-run.gif" alt="A baseball bat knocks two people out of a window"><br><b>Home runs.</b> Two of them, one bat, and a window.</td>
</tr>
<tr>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/grenade.gif" alt="A grenade in the middle of a crowd"><br><b>Grenades.</b> Cook it, throw it, and get out of there.</td>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/fire-safety.gif" alt="A fire extinguisher used as no manual suggests"><br><b>Fire safety.</b> Read the instructions on the extinguisher. Then ignore them.</td>
</tr>
<tr>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/off-the-roof.gif" alt="Enemies are kicked off a roof"><br><b>Gravity.</b> The edge of a roof is a weapon too.</td>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/bullet-time.gif" alt="A pistol dive in slow motion"><br><b>Furniture.</b> Shelves, statues, lamps, doors: it all breaks.</td>
</tr>
</table>

## The way ahead

![The hero fights his way through the start of a level](https://raw.githubusercontent.com/PacAnimal/stickfight/assets/level.gif)

Every game makes up a new level. Fight along the street, through houses and a shopping mall, down into a
bunker, up again into a military base, and then down for good, into a research complex without a bottom.
It gets harder all the way. Enemies hear you coming, pick up weapons, kick doors in and throw grenades. When you die, any key brings you back.

## Controls

| Key | Does |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | Walk. <kbd>Shift</kbd> switches between walking and running |
| <kbd>↑</kbd> | Jump, climb, get up |
| <kbd>↓</kbd> | Crouch. While running: slide |
| <kbd>A</kbd> / <kbd>S</kbd> | Light / heavy punch, or use the weapon in your hand |
| <kbd>D</kbd> / <kbd>F</kbd> | Light / heavy kick |
| <kbd>Space</kbd> | Grab and throw somebody, open things |
| <kbd>↓</kbd> + <kbd>Space</kbd> | Pick up a weapon, or put it down |
| <kbd>G</kbd> | Grenade: hold to cook it, let go to throw |
| <kbd>B</kbd> | Painkillers |
| <kbd>T</kbd> | Show off |
| <kbd>M</kbd> / <kbd>N</kbd> | Large map / music |

Some combos to begin with, up close:

| Combo | Keys |
|---|---|
| Lights out | <kbd>A</kbd> <kbd>A</kbd> <kbd>S</kbd> |
| Demolition | <kbd>S</kbd> <kbd>S</kbd> <kbd>S</kbd> |
| Tornado | <kbd>F</kbd> <kbd>F</kbd> <kbd>F</kbd> |
| Glasgow handshake | <kbd>A</kbd> <kbd>S</kbd> <kbd>S</kbd> |
| Stairway to heaven | <kbd>D</kbd> <kbd>D</kbd> <kbd>D</kbd> <kbd>D</kbd> <kbd>D</kbd> |

The rest are for you to find. And if you would rather watch, press <kbd>Shift</kbd>+<kbd>Q</kbd> on the title
and the hero plays by himself.

## Run it yourself

```sh
npm ci
npm run dev        # http://localhost:8091
npm run test:all   # everything that has to pass
```

Or take the zip from the [latest release](https://github.com/PacAnimal/stickfight/releases/latest) and put it on
any web server.

[Phaser](https://phaser.io) draws it and [planck](https://piqnt.com/planck.js) does the physics, in TypeScript.
The simulation plays the same on every machine. `npm run gifs` films the pictures on this page.

## License

[AGPL-3.0-or-later](LICENSE)
