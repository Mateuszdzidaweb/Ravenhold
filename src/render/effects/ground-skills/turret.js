// A Ballista gem's turret: three iron legs, and a wooden stock across the top with a steel bow at its head and a bolt
// in the groove. It drops in, swings onto each target, and at each shot kicks back and reloads.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { createGlowBall, glowMaterial } from '../arrow-parts.js';
import { GroundSkill } from './ground-skill.js';

const LANDING = 0.35; // seconds until it drops in
const GROW_TIME = 0.25; // seconds
const TURN_SPEED = 9; // the higher, the quicker it swings round
const RECOIL_SPEED = 4; // a kick lasts 1 / this, in seconds
const RELOAD_TIME = 0.32; // seconds
const LEGS = 3;
const STOCK_Z = 0.1; // metres
const BOW_Z = 0.5; // metres

export class Turret extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    this.build();
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = Math.random() * Math.PI * 2;
    this.mesh.scale.setScalar(0.01);
    this.mesh.visible = THEME.id !== 'dark';
    this.aim = this.mesh.rotation.y;
    this.recoil = 0; // 1 as it fires, back to 0
    this.reload = 0; // seconds left
    this.addToScene(this.mesh);
  }

  aimAt(angle) {
    this.aim = angle;
  }

  // `color`: the skill's, which the next bolt's head glows in
  shoot(color) {
    this.recoil = 1;
    this.reload = RELOAD_TIME;
    this.glow.material = glowMaterial(color);
  }

  update(dt) {
    if (this.age >= LANDING) this.mesh.visible = true;
    this.grow();
    this.swing(dt);
    this.kickBack(dt);
    this.reload = Math.max(0, this.reload - dt);
    this.bolt.visible = this.reload <= 0;
    this.glow.scale.setScalar(0.8 + 0.25 * Math.sin(this.age * 8));
  }

  grow() {
    const progress = Math.min(1, Math.max(0, this.age - LANDING) / GROW_TIME);
    this.mesh.scale.setScalar(0.01 + 0.99 * (1 - (1 - progress) ** 3));
  }

  // The short way round.
  swing(dt) {
    const turn = this.aim - this.mesh.rotation.y;
    const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.mesh.rotation.y += shortest * Math.min(1, dt * TURN_SPEED);
  }

  kickBack(dt) {
    this.recoil = Math.max(0, this.recoil - dt * RECOIL_SPEED);
    const kick = Math.sin(this.recoil * Math.PI);
    this.stock.position.z = STOCK_Z - 0.14 * kick;
    this.bow.position.z = BOW_Z - 0.1 * kick;
  }

  build() {
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.85 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.5, metalness: 0.7 });
    const legs = createLegs(iron);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8), iron);
    head.position.y = 0.98;
    this.stock = createStock(wood);
    this.bow = createBow(iron);
    this.bolt = createBolt(wood);
    this.glow = createGlowBall(0xffd060);
    this.glow.position.set(0, 0.36, 0); // along the bolt
    this.bolt.add(this.glow);
    this.mesh = new THREE.Group();
    this.mesh.add(...legs, head, this.stock, this.bow, this.bolt);
    this.mesh.userData.dispose = () => {
      for (const part of [legs[0], head, this.stock, this.bow, this.bolt]) part.geometry.dispose();
      wood.dispose();
      iron.dispose();
    };
  }
}

function createLegs(iron) {
  const shape = new THREE.CylinderGeometry(0.025, 0.035, 1.05, 6);
  return Array.from({ length: LEGS }, (_, index) => {
    const angle = (index * Math.PI * 2) / LEGS + 0.5;
    const leg = new THREE.Mesh(shape, iron);
    leg.position.set(Math.cos(angle) * 0.3, 0.5, Math.sin(angle) * 0.3);
    leg.rotation.set(Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5);
    leg.castShadow = true;
    return leg;
  });
}

function createStock(wood) {
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.9), wood);
  stock.position.set(0, 1.06, STOCK_Z);
  stock.castShadow = true;
  return stock;
}

function createBow(iron) {
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.022, 6, 14, Math.PI), iron);
  bow.position.set(0, 1.06, BOW_Z);
  bow.rotation.set(Math.PI / 2, 0, 0);
  return bow;
}

function createBolt(wood) {
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5), wood);
  bolt.position.set(0, 1.12, 0.2);
  bolt.rotation.x = Math.PI / 2;
  return bolt;
}
