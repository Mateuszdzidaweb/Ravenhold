// Making what stands for a player or creature on screen (its "view"): the figure, the shape you can click, and the name
// label. And freeing it all again: each dungeon run brings new creatures.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { createDrawnFigure } from '../../render/drawn-figure.js';
import { createModelFigure } from '../../render/models/figures/figure.js';
import { createCrystalPillar } from '../../render/stones/crystal-pillar.js';
import { createRiftStone } from '../../render/stones/rift-stone.js';
import { getRiftColour } from '../../render/stones/rift-stone/rift-colours.js';
import { bodyOf } from './bodies.js';
import { stopEmbers } from './embers.js';

const HIT_SHAPE_SIDES = 8;

let game; // src/main.js's shared state

export function initCreateView(sharedState) {
  game = sharedState;
}

// `details`: what the server sent (d). The view's fields:
//   d: the latest details     c: the figure                hit: the shape you can click
//   el, nm, hpb, hpw: the label, its name, its health bar and the bar's frame
//   x, z, rot, zone: where it is drawn                     tx, tz, trot: where it should be
//   bubble: what it is saying                              stepT: seconds until its next puff of dust
export function createView(details) {
  const { x, z, r: rotation, zn: zone } = details;
  const figure = createFigure(details);
  const hit = createHitShape(details.k);
  figure.root.add(hit);
  figure.root.position.set(x, 0, z);
  game.actors.add(figure.root);
  const label = createLabel(details);
  if (figure.rift) colorRiftLabel(label, zone);
  game.labels.appendChild(label);

  const view = {
    d: details,
    c: figure,
    hit,
    el: label,
    nm: label.querySelector('.nm'),
    hpb: label.querySelector('.hp i'),
    hpw: label.querySelector('.hp'),
    x,
    z,
    rot: rotation,
    tx: x,
    tz: z,
    trot: rotation,
    bubble: null,
    zone,
    stepT: 0,
  };
  hit.userData.view = view;
  return view;
}

export function removeView(view) {
  stopEmbers(view);
  view.c.root.removeFromParent();
  view.ice?.userData.dispose?.();
  view.el.remove();
  view.bubble?.el.remove();
  view.hit.geometry.dispose();
  view.hit.material.dispose();
  view.c.dispose?.();
}

function createFigure(details) {
  return createModel(details) || createDrawnFigure(lookOf(details));
}

function createModel({ k: kind, zn: zone }) {
  if (kind === 'crystal_pillar') return createCrystalPillar();
  if (kind === 'rift_stone') return createRiftStone(zone, game.fx);
  if (THEME.useModels === false || kind === 'player' || kind === 'escort') return null;
  return createModelFigure(kind);
}

function lookOf({ k: kind, cls, lk: look }) {
  if (kind === 'player') return (game.FAN ? 'hero' : cls || 'warrior') + (look || 0);
  return kind === 'escort' ? look : kind;
}

function createHitShape(kind) {
  const [, radius, height] = bodyOf(kind);
  const shape = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, HIT_SHAPE_SIDES),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  shape.position.y = height / 2;
  return shape;
}

function createLabel(details) {
  const label = document.createElement('div');
  label.className = `lbl ${labelClass(details)}`;
  label.innerHTML = '<div class="nm"></div><div class="hp"><i></i></div>';
  return label;
}

function labelClass({ k: kind, id }) {
  if (kind === 'escort') return 'friend escort';
  if (kind !== 'player') return 'enemy';
  return id === game.myId ? 'me friend' : 'friend';
}

function colorRiftLabel(label, zone) {
  const color = getRiftColour(zone);
  label.classList.add('rift');
  label.style.setProperty('--rift', '#' + color.toString(16).padStart(6, '0'));
}
