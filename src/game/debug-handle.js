// window.__rh: the game's insides, for the browser's console and the test tools (tools/perf.mjs and others).
import * as THREE from 'three';
import { ACT1, questState } from '../../shared/quests.js';
import { VENDORS } from '../../shared/world.js';
import { cachedItemModels } from '../render/item-models.js';
import { MODELS } from '../render/models.js';
import { createModelFigure } from '../render/models/figures/figure.js';
import { sharpState } from '../render/sharp-textures.js';
import { setWantedZoom } from './input/camera-control.js';
import { lootViews } from './loot.js';
import { camera, cameraDirection } from './picture/camera.js';
import { getPost } from './picture/draw.js';
import { getAutoQuality, getLevelName, getMode } from './picture/quality.js';
import { getGpuScale } from './picture/resolution.js';
import { takeDown } from './places/dungeon-scenes.js';

export function addDebugHandle(game) {
  const { ents, fx, renderer, scene, snd, ui, world } = game;
  window.__rh = {
    THREE,
    CAM_DIR: cameraDirection,
    MODELS,
    VENDORS,
    autoQ: getAutoQuality(),
    cachedItemModels,
    camera,
    ents,
    fx,
    gpuScale: getGpuScale(),
    lootViews,
    createModelFigure,
    post: getPost(),
    renderer,
    scene,
    setZoom: setWantedZoom,
    sharpState,
    snd,
    ui,
    unloadDungeon: takeDown,
    world,
    get gfxLevel() {
      return getLevelName();
    },
    get gfxMode() {
      return getMode();
    },
    get me() {
      return game.me;
    },
    get net() {
      return game.net;
    },
    get quests() {
      const player = game.meQ();
      return Object.fromEntries(ACT1.map(id => [id, questState(player, id)]));
    },
  };
}
