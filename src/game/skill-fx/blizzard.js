// Blizzard in Dark fantasy, as it is cast: cold gathers between his hands, snow spirals up round him, and he hurls an
// orb of ice that bursts in the sky as the storm cloud forms. The storm itself is a zone
// (src/render/effects/ground-skills/blizzard.js).
import * as THREE from 'three';
import { game, isHere } from '../events/shared.js';
import { drawBow } from './arrows.js';
import { drawLater, shakeOwn } from './shared.js';

const SECOND_GATHERING = 250; // milliseconds
const THROW = 500;
const ORB_FLIGHT = 0.7; // seconds
const SKY_HEIGHT = 6.8; // metres
const UP = new THREE.Vector3(0, 1, 0);
const FLAKES = 16;
const FLAKE_COLOR = [0.9, 0.94, 0.97, 0.85];
const FLAKE_FADED = [0.85, 0.9, 0.95, 0];

export function castBlizzard(cast) {
  const { caster } = cast;
  const { frost } = game.fx;
  if (!caster.c.skill?.('blizzard')) drawBow(caster, 'rain');
  game.snd.play('icecast', caster, { gain: 0.8, rate: 0.8 });
  frost.charge(game.headPos(caster, 1.3), 0.5);
  drawLater(caster, SECOND_GATHERING, () => frost.charge(game.headPos(caster, 1.5), 0.25));
  spiralSnow(caster);
  drawLater(caster, THROW, () => throwOrb(cast));
}

function spiralSnow({ x, z }) {
  for (let index = 0; index < FLAKES; index++) {
    const angle = index * 0.4;
    const radius = 0.6 + index * 0.03;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const life = 0.5 + Math.random() * 0.2;
    const height = 0.1 + index * 0.1;
    game.fx.norm.spawn(
      x + cos * radius,
      height,
      z + sin * radius,
      -sin * 2.2,
      1.6,
      cos * 2.2,
      life,
      0.08,
      0.03,
      FLAKE_COLOR,
      FLAKE_FADED,
    );
  }
}

function throwOrb(cast) {
  const { caster, spot } = cast;
  const { frost } = game.fx;
  const sky = spot.clone().setY(SKY_HEIGHT);
  frost.coldRelease(game.headPos(caster, 1.5), UP, 10);
  frost.orb(game.headPos(caster, 1.3), sky, ORB_FLIGHT, () => {
    if (!isHere(caster)) return;
    frost.burst(sky, 10, 1.4, 1.1);
    game.snd.play('icecrack', spot, { gain: 0.9, far: 45 });
    game.snd.play('gale', spot, { gain: 0.9, far: 45 });
    shakeOwn(cast, 0.25);
  });
}
