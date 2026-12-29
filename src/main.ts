import './sim/maths.ts';
import Phaser from 'phaser';
import { GameScene } from './render/gameScene.ts';
import { IntroScene } from './render/introScene.ts';

const viewport = (): [number, number, number] => {
  const dpr = window.devicePixelRatio || 1;
  return [Math.round(window.innerWidth * dpr), Math.round(window.innerHeight * dpr), 1 / dpr];
};

const [width, height, zoom] = viewport();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  backgroundColor: '#ffffff',
  antialias: true,
  banner: false,
  // physical pixels, so vectors stay sharp on any screen
  scale: { mode: Phaser.Scale.NONE, width, height, zoom },
  scene: [GameScene, IntroScene],
});

window.addEventListener('resize', () => {
  const [w, h, z] = viewport();
  // in this order, only setting the zoom restyles the canvas
  game.scale.resize(w, h);
  game.scale.setZoom(z);
});
