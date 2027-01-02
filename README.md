<div align="center">

[![StickFight](https://raw.githubusercontent.com/PacAnimal/stickfight/assets/title.gif)](https://pacanimal.github.io/stickfight/)

### [▶ Play in the browser](https://pacanimal.github.io/stickfight/)

[![Test and deploy](https://github.com/PacAnimal/stickfight/actions/workflows/deploy.yml/badge.svg)](https://github.com/PacAnimal/stickfight/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/PacAnimal/stickfight)](https://github.com/PacAnimal/stickfight/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-e8813a)](LICENSE)

</div>

A stick figure beat-'em-up with ragdoll physics. You fight your way through an endless level: streets, houses, a mall, a bunker, a military base and a research complex that keeps going down.

<table>
<tr>
<td width="50%"><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/one-against-six.gif" alt="One against six"></td>
<td width="50%"><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/boomstick-ballet.gif" alt="A shotgun dive through a library"></td>
</tr>
<tr>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/blade-on-the-roof.gif" alt="A sword fight on a roof"></td>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/home-run.gif" alt="A baseball bat and a window"></td>
</tr>
<tr>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/grenade.gif" alt="A grenade in a crowd"></td>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/fire-safety.gif" alt="A fire extinguisher"></td>
</tr>
<tr>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/off-the-roof.gif" alt="Kicked off a roof"></td>
<td><img src="https://raw.githubusercontent.com/PacAnimal/stickfight/assets/bullet-time.gif" alt="A pistol dive in slow motion"></td>
</tr>
</table>

## Gameplay

The start of a level, played by the built-in bot.

![The start of a level](https://raw.githubusercontent.com/PacAnimal/stickfight/assets/level.gif)

## Controls

| Key | |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | Move (<kbd>Shift</kbd> toggles running) |
| <kbd>↑</kbd> | Jump, climb |
| <kbd>↓</kbd> | Crouch, slide when running |
| <kbd>A</kbd> | Quick punch |
| <kbd>S</kbd> | Heavy punch |
| <kbd>D</kbd> | Fast kick |
| <kbd>F</kbd> | Heavy kick |
| <kbd>Space</kbd> | Grab, throw, open |
| <kbd>↓</kbd> + <kbd>Space</kbd> | Pick up / drop |
| <kbd>G</kbd> | Grenade (hold, let go to throw) |
| <kbd>B</kbd> | Painkillers |
| <kbd>T</kbd> | Taunt |
| <kbd>M</kbd> / <kbd>N</kbd> | Map / music |

Try <kbd>A</kbd> <kbd>A</kbd> <kbd>S</kbd>, <kbd>F</kbd> <kbd>F</kbd> <kbd>F</kbd> or <kbd>D</kbd> <kbd>D</kbd> <kbd>D</kbd> <kbd>D</kbd> <kbd>D</kbd> up close. <kbd>Shift</kbd>+<kbd>Q</kbd> on the title screen lets it play itself.

## Running it

```sh
npm ci
npm run dev        # http://localhost:8091
npm run test:all
```

Built with [Phaser](https://phaser.io) and [planck.js](https://piqnt.com/planck.js). Or grab the zip from the [latest release](https://github.com/PacAnimal/stickfight/releases/latest).

## License

[AGPL-3.0-or-later](LICENSE)
