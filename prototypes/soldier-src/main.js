// City Salvage: Soldier-only demo. Throwaway prototype, first person.
// Question: is the Ground Player fun on their own, without feeling like a bot?
// Build: node build.mjs  ->  prototypes/soldier-only.html
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';

const $ = id => document.getElementById(id);
const TEST = /[?&]test/.test(location.search);

// ---------------------------------------------------------------- tuning
const DIFF = {
  easy:   { dmg: 0.6, wave: 0.7, income: 0.8, redBots: 4, label: 'Easy' },
  normal: { dmg: 1.0, wave: 1.0, income: 1.0, redBots: 5, label: 'Normal' },
  hard:   { dmg: 1.3, wave: 1.35, income: 1.2, redBots: 6, label: 'Hard' },
};
let D = DIFF.normal;
// h: height of the body's hit sphere centre, r: its radius. range in metres, cool in seconds.
const KIND = {
  trooper: { name: 'Trooper', hp: 60, speed: 4.2, r: 0.45, h: 0.95, head: 1.62, range: 32, dmg: 6, cool: 0.75, bolt: 48, scrap: 8 },
  tank:    { name: 'Tank', hp: 420, speed: 2.6, r: 1.7, h: 1.1, range: 42, dmg: 30, cool: 3.2, bolt: 30, splash: 3.5, scrap: 40 },
  drone:   { name: 'Drone', hp: 35, speed: 7.5, r: 0.55, h: 5.5, fly: true, range: 26, dmg: 4, cool: 0.45, bolt: 55, scrap: 6 },
  robot:   { name: 'Robot', hp: 50, speed: 4.4, r: 0.6, h: 0.6, range: 0, scrap: 10 },
  crawler: { name: 'Crawler', hp: 45, speed: 5.8, r: 0.6, h: 0.55, range: 2.2, melee: true, dmg: 9, cool: 0.8, scrap: 6 },
};
const STAGES = [{ m: 250, c: 4 }, { m: 300, c: 5 }, { m: 350, c: 6 }, { m: 400, c: 7 }];
const PACK_M = 60, PACK_C = 2;
const SHOP = [
  { key: '1', id: 'rifle', name: () => P.rifle < 2 ? 'Rifle Mk2: hits 45% harder' : 'Rifle Mk3: hits harder again, 40 rounds', cost: () => P.rifle === 1 ? [80, 0] : P.rifle === 2 ? [160, 2] : null },
  { key: '2', id: 'rocket', name: () => P.rocket ? '4 more rockets' : 'Rocket launcher, with 4 rockets: for Tanks and the enemy Truck', cost: () => P.rocket ? [30, 0] : [120, 1] },
  { key: '3', id: 'nades', name: () => 'Refill grenades to 3', cost: () => P.nades < 3 ? [20, 0] : null },
  { key: '4', id: 'plate', name: () => `Suit plating ${P.plate + 1}: +35 health`, cost: () => [[60, 0], [120, 0], [200, 1]][P.plate] || null },
  { key: '5', id: 'jets', name: () => 'Jump jets: hold Space in the air to fly', cost: () => P.jets ? null : [100, 1] },
  { key: '6', id: 'servo', name: () => 'Leg servos: run 15% faster', cost: () => P.servo ? null : [90, 0] },
  { key: '7', id: 'escort', name: () => 'Escort: 2 Troopers follow you for 90 s', cost: () => [70, 0] },
];

// ---------------------------------------------------------------- city grid
const N = 50, CELL = 6, W = 150;
const solid = new Uint8Array(N * N), hgt = new Float32Array(N * N);
const ci = x => Math.floor((x + W) / CELL);
const cx = i => -W + (i + 0.5) * CELL;
const isSolid = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 1 : solid[j * N + i];
const solidAt = (x, z) => isSolid(ci(x), ci(z));
const heightAt = (x, z) => { const i = ci(x), j = ci(z); return (i < 0 || j < 0 || i >= N || j >= N) ? 99 : hgt[j * N + i]; };
let seed = 11; const srnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const blocks = []; // buildings: {i0,j0,i1,j1,h}
const props = []; // low cover boxes: {x0,z0,x1,z1,h}
function lot(i0, j0, w, d, h) { blocks.push({ i0, j0, i1: i0 + w - 1, j1: j0 + d - 1, h }); for (let j = j0; j < j0 + d; j++) for (let i = i0; i < i0 + w; i++) { solid[j * N + i] = 1; hgt[j * N + i] = h; } }
const BLUE_BLOCK = [3, 0], RED_BLOCK = [3, 6], MID = [3, 3];
for (let bj = 0; bj < 7; bj++) for (let bi = 0; bi < 7; bi++) {
  const i0 = 1 + bi * 7, j0 = 1 + bj * 7, H = () => 9 + srnd() * 22;
  const same = (b) => b[0] === bi && b[1] === bj;
  if (same(BLUE_BLOCK) || same(RED_BLOCK) || same(MID)) continue;
  const r = srnd();
  if (r < 0.2) lot(i0, j0, 5, 5, H());
  else if (r < 0.45) { const s = srnd() < 0.5; if (s) { lot(i0, j0, 2, 5, H()); lot(i0 + 3, j0, 2, 5, H()); } else { lot(i0, j0, 5, 2, H()); lot(i0, j0 + 3, 5, 2, H()); } }
  else if (r < 0.8) { lot(i0, j0, 2, 2, H()); lot(i0 + 3, j0, 2, 2, H()); lot(i0, j0 + 3, 2, 2, H()); if (srnd() < 0.7) lot(i0 + 3, j0 + 3, 2, 2, H()); }
  else { lot(i0 + 1 + (srnd() * 2 | 0), j0 + 1 + (srnd() * 2 | 0), 2, 2, H()); }
}
const blockCentre = b => ({ x: cx(1 + b[0] * 7 + 2), z: cx(1 + b[1] * 7 + 2) });
const BLUE_HOME = blockCentre(BLUE_BLOCK), RED_HOME = blockCentre(RED_BLOCK), MIDDLE = blockCentre(MID);
// wrecked cars and barriers along streets: cover you can hide behind
for (let k = 0; k < 90; k++) {
  const i = srnd() * N | 0, j = srnd() * N | 0;
  if (isSolid(i, j)) continue;
  const x = cx(i) + (srnd() - 0.5) * 3, z = cx(j) + (srnd() - 0.5) * 3;
  if (Math.hypot(x - BLUE_HOME.x, z - BLUE_HOME.z) < 16 || Math.hypot(x - RED_HOME.x, z - RED_HOME.z) < 16) continue;
  const long = srnd() < 0.5, a = long ? 2.0 : 1.1, b = long ? 1.1 : 2.0;
  props.push({ x0: x - a, z0: z - b, x1: x + a, z1: z + b, h: 1.45 });
}

// ---------------------------------------------------------------- engine and scene
const canvas = $('c');
const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: TEST }, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.78, 0.6, 0.45, 1);
scene.fogMode = Scene.FOGMODE_EXP2; scene.fogDensity = 0.0075; scene.fogColor = new Color3(0.78, 0.6, 0.45);
scene.ambientColor = new Color3(0.3, 0.3, 0.3);
const hemi = new HemisphericLight('h', new Vector3(0.2, 1, 0.1), scene); hemi.intensity = 0.75; hemi.groundColor = new Color3(0.35, 0.3, 0.3);
const sun = new DirectionalLight('s', new Vector3(-0.5, -0.8, 0.35), scene); sun.intensity = 0.75; sun.diffuse = new Color3(1, 0.9, 0.75);
const cam = new FreeCamera('cam', new Vector3(0, 1.7, 0), scene);
cam.minZ = 0.05; cam.maxZ = 600; cam.fov = 1.15; cam.inputs.clear();

const mats = {};
function mat(hex, glow = 0) {
  const k = hex + ':' + glow; if (mats[k]) return mats[k];
  const m = new StandardMaterial(k, scene), c = Color3.FromHexString(hex);
  m.diffuseColor = c; m.specularColor = new Color3(0.08, 0.08, 0.08);
  if (glow) { m.emissiveColor = c.scale(glow); if (glow >= 1) m.disableLighting = true; }
  return (mats[k] = m);
}
function box(name, w, h, d, hex, parent, x = 0, y = 0, z = 0, glow = 0) {
  const m = CreateBox(name, { width: w, height: h, depth: d }, scene); m.material = mat(hex, glow); m.position.set(x, y, z); if (parent) m.parent = parent; return m;
}
function ball(name, dia, hex, parent, x = 0, y = 0, z = 0, glow = 0, seg = 8) {
  const m = CreateSphere(name, { diameter: dia, segments: seg }, scene); m.material = mat(hex, glow); m.position.set(x, y, z); if (parent) m.parent = parent; return m;
}
function cyl(name, h, d, hex, parent, x = 0, y = 0, z = 0, glow = 0, t = 10) {
  const m = CreateCylinder(name, { height: h, diameter: d, tessellation: t }, scene); m.material = mat(hex, glow); m.position.set(x, y, z); if (parent) m.parent = parent; return m;
}

// ground with a faint grid so you can feel your speed
{
  const g = CreateGround('ground', { width: W * 2 + 200, height: W * 2 + 200 }, scene);
  const t = new DynamicTexture('gt', { width: 256, height: 256 }, scene, true), x = t.getContext();
  x.fillStyle = '#4b4743'; x.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${k % 2 ? 255 : 0},${k % 2 ? 240 : 0},${k % 2 ? 220 : 0},0.05)`; x.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); }
  x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
  t.update(); t.wrapU = t.wrapV = 1; t.uScale = t.vScale = (W * 2 + 200) / CELL;
  const m = new StandardMaterial('gm', scene); m.diffuseTexture = t; m.specularColor = new Color3(0, 0, 0); g.material = m;
}
// buildings, merged into one mesh
{
  const parts = [], tones = ['#8a8178', '#7b746e', '#958a7c', '#6f6a66', '#a09080', '#857a70'];
  for (const b of blocks) {
    const w = (b.i1 - b.i0 + 1) * CELL, d = (b.j1 - b.j0 + 1) * CELL;
    const c = Color3.FromHexString(tones[(srnd() * tones.length) | 0]), c4 = new Color4(c.r, c.g, c.b, 1), top = new Color4(c.r * 0.8, c.g * 0.8, c.b * 0.8, 1);
    const m = CreateBox('b', { width: w - 0.4, height: b.h, depth: d - 0.4, faceColors: [c4, c4, c4, c4, top, top] }, scene);
    m.position.set(-W + b.i0 * CELL + w / 2, b.h / 2, -W + b.j0 * CELL + d / 2); parts.push(m);
    // dark window bands
    for (let y = 3; y < b.h - 2; y += 3.5) {
      const band = CreateBox('w', { width: w - 0.32, height: 1.2, depth: d - 0.32, faceColors: Array(6).fill(new Color4(0.22, 0.26, 0.32, 1)) }, scene);
      band.position.set(m.position.x, y, m.position.z); parts.push(band);
    }
  }
  for (const p of props) {
    const c = new Color4(0.36, 0.33, 0.3, 1), r = new Color4(0.55, 0.28, 0.18, 1);
    const m = CreateBox('p', { width: p.x1 - p.x0, height: p.h, depth: p.z1 - p.z0, faceColors: [c, c, c, c, r, c] }, scene);
    m.position.set((p.x0 + p.x1) / 2, p.h / 2, (p.z0 + p.z1) / 2); parts.push(m);
  }
  const city = Mesh.MergeMeshes(parts, true, true);
  const cm = new StandardMaterial('city', scene); cm.specularColor = new Color3(0.05, 0.05, 0.05); city.material = cm; city.freezeWorldMatrix();
  // map edge walls
  for (const [x, z, w, d] of [[0, -W - 1, W * 2 + 4, 2], [0, W + 1, W * 2 + 4, 2], [-W - 1, 0, 2, W * 2 + 4], [W + 1, 0, 2, W * 2 + 4]]) box('edge', w, 14, d, '#5a524c', null, x, 7, z);
}

// ---------------------------------------------------------------- helpers
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
// line of sight across the ground (buildings only; cars don't block sight)
function los(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.2);
  for (let k = 1; k < n; k++) { const t = k / n; if (solidAt(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
  return true;
}
function pushOut(o, r) {
  const i0 = ci(o.x - r), i1 = ci(o.x + r), j0 = ci(o.z - r), j1 = ci(o.z + r);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (isSolid(i, j)) {
    const x0 = -W + i * CELL, z0 = -W + j * CELL; circleBox(o, r, x0, z0, x0 + CELL, z0 + CELL);
  }
  if (!o.flying) for (const p of props) if (o.x + r > p.x0 && o.x - r < p.x1 && o.z + r > p.z0 && o.z - r < p.z1 && (o.y === undefined || o.y < p.h - 0.2)) circleBox(o, r, p.x0, p.z0, p.x1, p.z1);
  for (const t of [blueTruck, redTruck]) if (t && t.hp > 0) circleBox(o, r, t.x - 2.3, t.z - 5, t.x + 2.3, t.z + 5);
  for (const w of wrecks) { const d = dist(o, w); if (d < w.r + r && d > 0.01) { o.x = w.x + (o.x - w.x) / d * (w.r + r); o.z = w.z + (o.z - w.z) / d * (w.r + r); } }
  o.x = clamp(o.x, -W + r, W - r); o.z = clamp(o.z, -W + r, W - r);
}
function circleBox(o, r, x0, z0, x1, z1) {
  const nx = clamp(o.x, x0, x1), nz = clamp(o.z, z0, z1), dx = o.x - nx, dz = o.z - nz, d = Math.hypot(dx, dz);
  if (d >= r) return;
  if (d > 0.0001) { o.x = nx + dx / d * r; o.z = nz + dz / d * r; return; }
  const l = o.x - x0, rr = x1 - o.x, b = o.z - z0, t = z1 - o.z, m = Math.min(l, rr, b, t);
  if (m === l) o.x = x0 - r; else if (m === rr) o.x = x1 + r; else if (m === b) o.z = z0 - r; else o.z = z1 + r;
}
// A* over the grid, 8 directions, no corner cutting
const gS = new Float32Array(N * N), came = new Int32Array(N * N), seen = new Int32Array(N * N); let stamp = 1;
function findPath(ax, az, bx, bz) {
  let s = ci(az) * N + ci(ax), g = ci(bz) * N + ci(bx);
  const fix = k => { if (!solid[k]) return k; const i = k % N, j = k / N | 0; for (let rr = 1; rr < 6; rr++) for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) if (!isSolid(i + di, j + dj)) return (j + dj) * N + i + di; return k; };
  s = fix(clamp(s, 0, N * N - 1)); g = fix(clamp(g, 0, N * N - 1)); stamp++;
  const heap = [], gi = g % N, gj = g / N | 0, hh = k => Math.hypot(k % N - gi, (k / N | 0) - gj);
  const push = (f, k) => { heap.push([f, k]); let n = heap.length - 1; while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = 2 * n + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
  seen[s] = stamp; gS[s] = 0; came[s] = -1; push(hh(s), s);
  let found = false, it = 0;
  while (heap.length && it++ < 4000) {
    const [, k] = pop(); if (k === g) { found = true; break; }
    const i = k % N, j = k / N | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (isSolid(ni, nj)) continue;
      if (di && dj && (isSolid(i + di, j) || isSolid(i, j + dj))) continue;
      const n = nj * N + ni, c = gS[k] + (di && dj ? 1.414 : 1);
      if (seen[n] !== stamp || c < gS[n]) { seen[n] = stamp; gS[n] = c; came[n] = k; push(c + hh(n), n); }
    }
  }
  if (!found) return [{ x: bx, z: bz }];
  const pts = []; for (let k = g; k !== -1 && k !== s; k = came[k]) pts.push({ x: cx(k % N), z: cx(k / N | 0) });
  pts.reverse(); pts.push({ x: bx, z: bz }); return pts;
}

// ---------------------------------------------------------------- sound (made in code, no files)
let AC = null;
function sfx(kind, at) {
  if (!AC) return; let vol = 1;
  if (at) { const d = Math.hypot(at.x - P.x, at.z - P.z); vol = clamp(1 - d / 90, 0, 1); if (vol <= 0.02) return; }
  const t = AC.currentTime, g = AC.createGain(); g.connect(AC.destination);
  const noise = (dur, f, q = 1) => { const b = AC.createBuffer(1, AC.sampleRate * dur, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = AC.createBufferSource(); s.buffer = b; const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(g); s.start(t); };
  const tone = (f0, f1, dur, type = 'square') => { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(g); o.start(t); o.stop(t + dur); };
  const S = {
    shot: () => { g.gain.setValueAtTime(0.22 * vol, t); noise(0.09, 2600); tone(180, 60, 0.06); },
    enemy: () => { g.gain.setValueAtTime(0.1 * vol, t); tone(900, 300, 0.08, 'sawtooth'); },
    hit: () => { g.gain.setValueAtTime(0.15, t); tone(1400, 1200, 0.04, 'sine'); },
    head: () => { g.gain.setValueAtTime(0.2, t); tone(2200, 1800, 0.07, 'sine'); },
    kill: () => { g.gain.setValueAtTime(0.18, t); tone(700, 1500, 0.12, 'triangle'); },
    boom: () => { g.gain.setValueAtTime(0.5 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9); noise(0.9, 500, 0.7); },
    hurt: () => { g.gain.setValueAtTime(0.22, t); tone(200, 90, 0.15, 'sawtooth'); },
    pick: () => { g.gain.setValueAtTime(0.12, t); tone(600, 1200, 0.08, 'triangle'); },
    buy: () => { g.gain.setValueAtTime(0.15, t); tone(500, 1000, 0.15, 'triangle'); },
    reload: () => { g.gain.setValueAtTime(0.1, t); noise(0.05, 4000, 4); },
    alarm: () => { g.gain.setValueAtTime(0.12, t); tone(500, 500, 0.25, 'triangle'); },
    rocket: () => { g.gain.setValueAtTime(0.25 * vol, t); noise(0.35, 900); },
  };
  (S[kind] || S.hit)();
}

// ---------------------------------------------------------------- game state
let P, units, bolts, wrecks, pickups, fx, blueTruck, redTruck, game, stats;
const TEAM_HEX = { blue: '#3f7ff0', red: '#e0453a', city: '#8a7a55' };
const hostile = (a, b) => a !== b;

function makeTruck(team, home) {
  const root = new TransformNode('truck' + team, scene); root.position.set(home.x, 0, home.z);
  const c = team === 'blue' ? '#5a6f8f' : '#8f5a55';
  box('t', 4.4, 2.2, 9.6, c, root, 0, 1.6, 0); box('cab', 4.2, 1.6, 2.6, c, root, 0, 3.4, team === 'blue' ? 3.4 : -3.4);
  box('glass', 4.0, 0.7, 0.1, '#99ddff', root, 0, 3.6, team === 'blue' ? 4.72 : -4.72, 0.6);
  for (const s of [-1, 1]) for (const z of [-3.2, 0, 3.2]) cyl('wh', 0.7, 1.4, '#222222', root, s * 2.3, 0.7, z).rotation.z = Math.PI / 2;
  box('stripe', 4.5, 0.3, 9.7, TEAM_HEX[team], root, 0, 2.75, 0, 0.5);
  const turret = new TransformNode('tur', scene); turret.parent = root; turret.position.set(0, 3.2, team === 'blue' ? -2.6 : 2.6);
  box('tb', 1.4, 0.8, 1.4, '#444444', turret, 0, 0.4, 0); box('tg', 0.25, 0.25, 2.2, '#222222', turret, 0, 0.5, 1.2);
  const rocket = new TransformNode('rk', scene); rocket.parent = root; rocket.position.set(0, 2.7, 0);
  return { team, x: home.x, z: home.z, hp: 2500, max: 2500, root, turret, rocket, cool: 0, stage: 0, metal: 0, cores: 0, built: 0, robotsAt: 0 };
}
function rocketLooks(t) {
  t.rocket.getChildMeshes().forEach(m => m.dispose());
  for (let k = 0; k < t.stage; k++) cyl('seg', 1.6, 1.5 - k * 0.15, k === 3 ? '#dddddd' : '#c8c0b0', t.rocket, 0, 0.8 + k * 1.6, 0, 0, 12);
  if (t.stage >= 4) ball('nose', 0.9, TEAM_HEX[t.team], t.rocket, 0, 6.7, 0, 0.4);
}

function makeUnit(kind, team, x, z) {
  const K = KIND[kind], root = new TransformNode(kind, scene), c = TEAM_HEX[team];
  const body = new StandardMaterial('u', scene); body.diffuseColor = Color3.FromHexString(c); body.specularColor = new Color3(0.1, 0.1, 0.1);
  const part = (m) => { m.material = body; return m; };
  let cargo = null, spin = null;
  if (kind === 'trooper') {
    box('legs', 0.55, 0.75, 0.35, '#2a2a2a', root, 0, 0.38, 0); part(box('b', 0.72, 0.85, 0.45, c, root, 0, 1.15, 0));
    box('head', 0.42, 0.4, 0.42, '#333333', root, 0, 1.62, 0); box('visor', 0.36, 0.1, 0.05, team === 'red' ? '#ff5533' : '#66ccff', root, 0, 1.65, 0.22, 1);
    box('gun', 0.12, 0.14, 0.8, '#1a1a1a', root, 0.32, 1.15, 0.35);
  } else if (kind === 'tank') {
    for (const s of [-1, 1]) box('trk', 0.8, 0.9, 4.4, '#252525', root, s * 1.3, 0.45, 0);
    part(box('hull', 2.4, 1.0, 4.0, c, root, 0, 1.0, 0)); part(box('tur', 1.7, 0.75, 1.9, c, root, 0, 1.85, -0.2));
    cyl('barrel', 2.6, 0.28, '#222222', root, 0, 1.9, 1.8).rotation.x = Math.PI / 2;
  } else if (kind === 'drone') {
    part(ball('b', 0.9, c, root, 0, K.h, 0)); box('eye', 0.3, 0.12, 0.1, team === 'red' ? '#ff4422' : '#66ccff', root, 0, K.h, 0.43, 1);
    spin = new TransformNode('sp', scene); spin.parent = root; spin.position.y = K.h + 0.35;
    box('r1', 1.8, 0.04, 0.16, '#333333', spin); box('r2', 0.16, 0.04, 1.8, '#333333', spin);
  } else if (kind === 'robot') {
    part(box('b', 0.95, 0.65, 1.1, c, root, 0, 0.62, 0)); box('top', 0.6, 0.12, 0.6, '#dddddd', root, 0, 1.0, 0);
    for (const s of [-1, 1]) for (const zz of [-0.35, 0.35]) cyl('w', 0.18, 0.45, '#222222', root, s * 0.52, 0.25, zz).rotation.z = Math.PI / 2;
    cargo = box('cargo', 0.6, 0.45, 0.6, '#ffaa33', root, 0, 1.3, 0, 0.6); cargo.isVisible = false;
  } else if (kind === 'crawler') {
    part(ball('b', 1.25, c, root, 0, 0.55, 0)).scaling.y = 0.6;
    for (const s of [-1, 1]) box('eye', 0.14, 0.14, 0.05, '#ffbb22', root, s * 0.2, 0.62, 0.58, 1);
    for (const s of [-1, 1]) for (const zz of [-0.35, 0, 0.35]) box('leg', 0.9, 0.08, 0.08, '#222222', root, s * 0.6, 0.3, zz).rotation.z = s * 0.6;
  }
  root.position.set(x, 0, z);
  const u = { kind, team, x, z, y: K.fly ? K.h : 0, hp: K.hp * (team === 'red' && kind !== 'robot' ? 1 : 1), max: K.hp, root, body, cargo, spin, dead: false, cool: rnd(0, 1), look: 0, path: null, pi: 0, repath: 0, target: null, think: rnd(0, 0.3), goal: null, carry: null, job: null, flash: 0, die: 0, strafe: rnd(-1, 1), flying: !!K.fly };
  units.push(u); return u;
}
function makeWreck(x, z, metal, cores, falling) {
  const root = new TransformNode('wreck', scene); root.position.set(x, 0, z);
  const pieces = [];
  for (let k = 0; k < 7; k++) { const m = box('wp', rnd(1.2, 2.6), rnd(0.8, 2.2), rnd(1.2, 2.6), k % 3 ? '#4a4440' : '#5c5048', root, rnd(-1.4, 1.4), rnd(0.4, 1.2), rnd(-1.4, 1.4)); m.rotation.set(rnd(-0.5, 0.5), rnd(0, 3), rnd(-0.5, 0.5)); pieces.push(m); }
  const weak = [];
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI * 2 + rnd(-0.3, 0.3), wx = Math.cos(a) * 2.1, wz = Math.sin(a) * 2.1, wy = rnd(0.9, 2.0);
    const m = ball('weak', 0.7, '#ffd23a', root, wx, wy, wz, 1, 10);
    weak.push({ x: x + wx, y: wy, z: z + wz, hp: 40, m });
  }
  const glow = cyl('core', 0.1, 0.1, '#55e6ff', root, 0, 2.3, 0, 1); glow.isVisible = false;
  const w = { x, z, r: 2.6, metal, cores, weak, open: false, cut: 0, root, glow, by: null };
  wrecks.push(w); return w;
}

// ---------------------------------------------------------------- the player's gun (drawn in front of the camera)
const gun = new TransformNode('gun', scene); gun.parent = cam; gun.scaling.setAll(0.85);
const gunParts = {
  rifle: [box('g1', 0.06, 0.08, 0.5, '#2b2f36', gun, 0.2, -0.2, 0.5), box('g2', 0.05, 0.12, 0.08, '#1d2025', gun, 0.2, -0.27, 0.36), box('g3', 0.03, 0.05, 0.05, '#3f7ff0', gun, 0.2, -0.14, 0.42, 0.5), box('g4', 0.05, 0.07, 0.16, '#1d2025', gun, 0.2, -0.21, 0.2)],
  rocket: [cyl('r1', 0.75, 0.15, '#4a5a3a', gun, 0.22, -0.19, 0.45), box('r2', 0.05, 0.13, 0.09, '#1d2025', gun, 0.22, -0.29, 0.33)],
};
gunParts.rocket[0].rotation.x = Math.PI / 2;
const flash = box('flash', 0.12, 0.12, 0.04, '#ffe08a', gun, 0.2, -0.2, 0.78, 1); flash.isVisible = false;
gun.getChildMeshes().forEach(m => { m.renderingGroupId = 1; });
scene.setRenderingAutoClearDepthStencil(1, true);

// effect pools
function pool(make, n) { const a = []; for (let i = 0; i < n; i++) { const m = make(i); m.isVisible = false; a.push({ m, life: 0 }); } let k = 0; return () => { const o = a[k = (k + 1) % n]; return o; }; }
const tracer = pool(i => box('tr', 0.04, 0.04, 1, '#ffe9a8', null, 0, 0, 0, 1), 24);
const boltMesh = { red: [], blue: [], city: [] };
function newBoltMesh(team) { const m = boltMesh[team].pop(); if (m) { m.isVisible = true; return m; } const b = box('bolt', 0.12, 0.12, 0.9, team === 'red' ? '#ff4a30' : '#4ad8ff', null, 0, 0, 0, 1); return b; }
function freeBoltMesh(team, m) { m.isVisible = false; boltMesh[team].push(m); }
const boom = pool(i => { const m = ball('boom', 1, '#ffb040', null, 0, 0, 0, 1, 10); m.material = new StandardMaterial('bm' + i, scene); m.material.emissiveColor = new Color3(1, 0.6, 0.2); m.material.disableLighting = true; return m; }, 12);
const sparks = pool(i => box('sp', 0.18, 0.18, 0.18, '#ffd070', null, 0, 0, 0, 1), 30);

// ---------------------------------------------------------------- start a match
function newGame(diff) {
  D = DIFF[diff];
  for (const list of [units, wrecks, pickups]) if (list) list.forEach(o => { o.root.dispose(); if (o.body) o.body.dispose(); });
  if (game && game.fallWarn) { game.fallWarn.ring.dispose(); game.fallWarn.streak.dispose(); }
  if (bolts) bolts.forEach(b => { if (b.mteam) freeBoltMesh(b.mteam, b.m); else b.m.dispose(); });
  if (blueTruck) { blueTruck.root.dispose(); redTruck.root.dispose(); }
  units = []; bolts = []; wrecks = []; pickups = []; fx = [];
  blueTruck = makeTruck('blue', BLUE_HOME); redTruck = makeTruck('red', RED_HOME);
  redTruck.root.rotation.y = 0;
  P = { x: BLUE_HOME.x, z: BLUE_HOME.z + 9, y: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, max: 100, plate: 0, rifle: 1, rocket: false, rockets: 0, nades: 3, jets: false, fuel: 1, servo: false, weapon: 'rifle', mag: 30, reload: 0, fire: 0, hurtAt: -99, dead: false, respawn: 0, onGround: true, kick: 0, packM: 0, packC: 0, mine: 0 };
  game = { t: 0, over: false, wave: 50, redRobotAt: 45, blueRobotAt: 40, squadAt: 30, fall: 40, fallWarn: null, escortUntil: 0, msg: [], banner: '', bannerT: 0, shop: false, spent: 0 };
  stats = { kills: 0, opened: 0, wrecksRed: 0, heads: 0, damage: 0 };
  for (let k = 0; k < 4; k++) makeUnit('robot', 'blue', BLUE_HOME.x + (k - 1.5) * 2.5, BLUE_HOME.z - 7);
  for (let k = 0; k < D.redBots; k++) makeUnit('robot', 'red', RED_HOME.x + (k - 2) * 2.5, RED_HOME.z + 7);
  for (let k = 0; k < 2; k++) makeUnit('trooper', 'blue', BLUE_HOME.x + (k ? 4 : -4), BLUE_HOME.z + 4).guard = true;
  for (let k = 0; k < 3; k++) makeUnit('trooper', 'red', RED_HOME.x + (k - 1) * 4, RED_HOME.z - 6).guard = true;
  // starting Wreckage: two near each side, a rich one in the middle, two out on the flanks
  const spots = [[-50, -95, 160, 3], [45, -88, 160, 3], [-50, 95, 160, 3], [45, 88, 160, 3], [MIDDLE.x, MIDDLE.z, 260, 6], [-110, 0, 200, 4], [110, 5, 200, 4]];
  for (const [x, z, m, c] of spots) { const p = freeSpot(x, z); makeWreck(p.x, p.z, m, c); }
  for (const w of wrecks.slice(5)) for (let k = 0; k < 2; k++) makeUnit('crawler', 'city', w.x + rnd(-6, 6), w.z + rnd(-6, 6)).home = { x: w.x, z: w.z };
  rocketLooks(blueTruck); rocketLooks(redTruck);
  say('Open Wreckage by shooting its yellow weak points. Your Robots then haul it home.');
}
function freeSpot(x, z) {
  for (let r = 0; r < 40; r += 2) for (let a = 0; a < 8; a++) {
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, ok = !solidAt(px, pz) && [[-4, 0], [4, 0], [0, -4], [0, 4]].every(([dx, dz]) => !solidAt(px + dx, pz + dz)) && !props.some(p => px > p.x0 - 3 && px < p.x1 + 3 && pz > p.z0 - 3 && pz < p.z1 + 3);
    if (ok) return { x: px, z: pz };
  }
  return { x, z };
}
function say(text, cls = '') { game.msg.unshift({ text, cls, t: game.t }); game.msg.length = Math.min(game.msg.length, 6); }
function banner(text) { game.banner = text; game.bannerT = 3.5; }

// ---------------------------------------------------------------- input
const keys = {}; let mouseDown = false, aim = false, locked = false, playing = false, paused = false;
addEventListener('keydown', e => {
  if (!playing) return; const k = e.key.toLowerCase(); keys[k] = true;
  if (e.code === 'Tab') e.preventDefault();
  if (game.over) return;
  if (game.shop && /^[1-7]$/.test(k)) { buy(SHOP[+k - 1]); return; }
  if (k === 'e') { if (dist(P, blueTruck) < 10 && !P.dead) game.shop = !game.shop; else say('Walk up to your Truck to use the Fabricator.'); }
  if (k === '1') swap('rifle'); if (k === '2') { if (P.rocket) swap('rocket'); else say('No rocket launcher yet. Fabricate one at the Truck (E).'); }
  if (k === 'r') startReload(); if (k === 'q') throwNade();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousedown', e => { if (!playing) return; if (!locked && !TEST) grab(); if (e.button === 0) mouseDown = true; if (e.button === 2) aim = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; if (e.button === 2) aim = false; });
addEventListener('contextmenu', e => e.preventDefault());
let lastMX = null, lastMY = null;
addEventListener('mousemove', e => {
  if (!playing || paused || !P) return;
  let dx = e.movementX, dy = e.movementY;
  if (!locked) { if (lastMX === null) { lastMX = e.clientX; lastMY = e.clientY; return; } dx = e.clientX - lastMX; dy = e.clientY - lastMY; lastMX = e.clientX; lastMY = e.clientY; }
  const sens = (aim ? 0.0011 : 0.0022) * sensMul;
  P.yaw += dx * sens; P.pitch = clamp(P.pitch + dy * sens, -1.45, 1.45);
});
let sensMul = 1, lockFails = 0;
function grab() { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { lockFails++; }); } catch { lockFails++; } }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && playing && !game.over) { paused = true; $('pause').hidden = false; mouseDown = false; aim = false; for (const k in keys) keys[k] = false; }
  if (locked) { paused = false; $('pause').hidden = true; }
});
$('pause').addEventListener('click', () => { grab(); setTimeout(() => { if (!locked) { paused = false; $('pause').hidden = true; } }, 400); });
for (const b of document.querySelectorAll('[data-diff]')) b.addEventListener('click', () => start(b.dataset.diff));
$('sens').addEventListener('input', e => { sensMul = +e.target.value; });
$('again').addEventListener('click', () => { $('end').hidden = true; start(game.diff || 'normal'); });
function start(diff) {
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  newGame(diff); game.diff = diff; $('menu').hidden = true; $('hud').hidden = false; playing = true; paused = false;
  if (!TEST) grab();
}
function swap(w) { if (P.weapon === w || P.dead) return; P.weapon = w; P.reload = 0; P.mag = w === 'rifle' ? magSize() : Math.min(1, P.rockets); P.fire = 0.35; }
const magSize = () => P.rifle >= 3 ? 40 : 30;
const rifleDmg = () => [0, 15, 22, 30][P.rifle];
function startReload() {
  if (P.reload > 0 || P.dead) return;
  if (P.weapon === 'rifle' && P.mag < magSize()) { P.reload = 1.5; sfx('reload'); }
  if (P.weapon === 'rocket' && P.mag < 1 && P.rockets > 0) { P.reload = 1.6; sfx('reload'); }
}
function buy(item) {
  const c = item.cost(); if (!c) { say('Already have the best one.'); return; }
  const [m, co] = c, T = blueTruck;
  if (T.metal < m || T.cores < co) { say(`Not enough: needs ${m} Metal${co ? ` and ${co} Core${co > 1 ? 's' : ''}` : ''}.`, 'bad'); return; }
  T.metal -= m; T.cores -= co; game.spent += m; sfx('buy');
  if (item.id === 'rifle') { P.rifle++; P.mag = magSize(); }
  if (item.id === 'rocket') { if (!P.rocket) { P.rocket = true; P.rockets = 4; swap('rocket'); } else P.rockets += 4; }
  if (item.id === 'nades') P.nades = 3;
  if (item.id === 'plate') { P.plate++; P.max = 100 + 35 * P.plate; P.hp = P.max; }
  if (item.id === 'jets') P.jets = true;
  if (item.id === 'servo') P.servo = true;
  if (item.id === 'escort') { game.escortUntil = game.t + 90; for (let k = 0; k < 2; k++) makeUnit('trooper', 'blue', blueTruck.x + (k ? 3 : -3), blueTruck.z + 7).escort = true; }
  say(`Fabricated: ${({ rifle: 'Rifle Mk' + P.rifle, rocket: 'rockets', nades: 'grenades', plate: 'Suit plating ' + P.plate, jets: 'jump jets', servo: 'leg servos', escort: 'an escort of 2 Troopers' })[item.id]}.`, 'good');
}

// ---------------------------------------------------------------- shooting
function eye() { return { x: P.x, y: P.y + 1.65, z: P.z }; }
function lookDir(spread = 0) {
  const yaw = P.yaw + rnd(-spread, spread), pitch = P.pitch + rnd(-spread, spread);
  return { x: Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
}
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, h = b * b - cc;
  if (h < 0) return Infinity; const t = -b - Math.sqrt(h); return t > 0 ? t : Infinity;
}
function rayBox(o, d, x0, y0, z0, x1, y1, z1) {
  let tmin = 0, tmax = Infinity;
  for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < a || oo > b) return Infinity; continue; }
    let t1 = (a - oo) / dd, t2 = (b - oo) / dd; if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity;
  }
  return tmin;
}
function rayWorld(o, d, max = 220) {
  let best = max;
  if (d.y < 0) best = Math.min(best, -o.y / d.y);
  for (let t = 0.3; t < best; t += 0.3) { const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t; if (y < heightAt(x, z) && solidAt(x, z)) { best = t; break; } }
  for (const p of props) { const t = rayBox(o, d, p.x0, 0, p.z0, p.x1, p.h, p.z1); if (t < best) best = t; }
  for (const w of wrecks) { const t = raySphere(o, d, { x: w.x, y: 0.7, z: w.z }, 1.5); if (t < best) best = t; }
  return best;
}
// what a shot from o along d hits first
function trace(o, d, team) {
  let best = rayWorld(o, d), hit = null;
  for (const u of units) {
    if (u.dead || !hostile(team, u.team)) continue; const K = KIND[u.kind];
    const t = raySphere(o, d, { x: u.x, y: u.y > 0 && K.fly ? u.y : K.h, z: u.z }, K.r + 0.1); if (t < best) { best = t; hit = { u, head: false }; }
    if (K.head) { const th = raySphere(o, d, { x: u.x, y: K.head, z: u.z }, 0.26); if (th < best) { best = th; hit = { u, head: true }; } }
  }
  for (const w of wrecks) for (const p of w.weak) if (p.hp > 0) { const t = raySphere(o, d, p, 0.45); if (t < best) { best = t; hit = { weak: p, w }; } }
  const T = team === 'blue' ? redTruck : blueTruck;
  if (T.hp > 0) { const t = rayBox(o, d, T.x - 2.3, 0, T.z - 5, T.x + 2.3, 4.2, T.z + 5); if (t < best) { best = t; hit = { truck: T }; } }
  return { t: best, hit };
}
function fireRifle() {
  const o = eye(), d = lookDir(aim ? 0.003 : 0.012 + (keys.shift ? 0.02 : 0) + (P.onGround ? 0 : 0.02)), r = trace(o, d, 'blue');
  const end = { x: o.x + d.x * r.t, y: o.y + d.y * r.t, z: o.z + d.z * r.t };
  const tr = tracer(); const from = gunTip(); placeLine(tr.m, from, end); tr.life = 0.05; tr.m.isVisible = true;
  if (r.hit) {
    if (r.hit.u) { const dmg = rifleDmg() * (r.hit.head ? 2 : 1); hurt(r.hit.u, dmg, 'you'); hitMark(r.hit.head); if (r.hit.head) stats.heads++; }
    else if (r.hit.weak) breakWeak(r.hit.w, r.hit.weak, rifleDmg());
    else if (r.hit.truck) { hurtTruck(r.hit.truck, rifleDmg() * 0.6); hitMark(false); }
  }
  spark(end); sfx('shot'); P.kick = Math.min(P.kick + 0.025, 0.09); P.pitch -= aim ? 0.004 : 0.008;
}
function gunTip() { const f = lookDir(), right = { x: Math.cos(P.yaw), z: -Math.sin(P.yaw) }, e = eye(), side = aim ? 0 : 0.2; return { x: e.x + f.x * 0.8 + right.x * side, y: e.y - (aim ? 0.08 : 0.2) + f.y * 0.8, z: e.z + f.z * 0.8 + right.z * side }; }
function placeLine(m, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.scaling.z = l;
  m.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
}
function spark(p) { const s = sparks(); s.m.position.set(p.x, p.y, p.z); s.m.isVisible = true; s.life = 0.12; s.m.scaling.setAll(1); }
function breakWeak(w, p, dmg) {
  p.hp -= dmg; hitMark(false); p.m.scaling.setAll(0.7 + 0.3 * Math.max(0, p.hp) / 40);
  if (p.hp <= 0) { p.m.dispose(); sfx('kill');
    if (w.weak.every(q => q.hp <= 0) && !w.open) openWreck(w, 'blue'); else say('Weak point broken.'); }
}
function openWreck(w, team) {
  w.open = true; w.by = team; w.glow.isVisible = true; w.glow.scaling.set(6, 30, 6);
  for (const q of w.weak) if (q.m && !q.m.isDisposed()) q.m.dispose(); w.weak.forEach(q => { q.hp = 0; });
  if (team === 'blue') { stats.opened++; say(`Wreckage open: ${w.metal} Metal, ${w.cores} Cores. Your Robots are on the way, or hold F next to it to mine it yourself.`, 'good'); sfx('pick'); }
  else { stats.wrecksRed++; if (dist(w, P) < 90) say('Enemy Robots cut a Wreckage open.', 'bad'); }
}
function fireRocket() {
  const o = gunTip(), d = lookDir(0.002);
  const m = cyl('rkt', 0.7, 0.16, '#d0d0d0', null, o.x, o.y, o.z, 0); m.rotation.set(-Math.atan2(d.y, Math.hypot(d.x, d.z)) + Math.PI / 2, Math.atan2(d.x, d.z), 0);
  bolts.push({ x: o.x, y: o.y, z: o.z, vx: d.x * 38, vy: d.y * 38, vz: d.z * 38, team: 'blue', dmg: 150, splash: 4.5, life: 4, m, rocket: true, own: true });
  sfx('rocket'); P.kick = 0.2; P.pitch -= 0.03;
}
function throwNade() {
  if (P.dead || P.nades <= 0) { if (P.nades <= 0) say('No grenades left. Refill at the Fabricator.'); return; }
  P.nades--; const o = eye(), d = lookDir();
  const m = ball('nade', 0.3, '#3a4a2a', null, o.x, o.y, o.z, 0, 6);
  bolts.push({ x: o.x + d.x, y: o.y + d.y, z: o.z + d.z, vx: d.x * 20, vy: d.y * 20 + 5, vz: d.z * 20, team: 'blue', dmg: 120, splash: 5.5, life: 1.8, m, nade: true, own: true });
}
function hitMark(head) { const h = $('hitm'); h.className = head ? 'show head' : 'show'; clearTimeout(hitMark.t); hitMark.t = setTimeout(() => { h.className = ''; }, 120); sfx(head ? 'head' : 'hit'); }
function explode(p, r, dmg, team) {
  const b = boom(); b.m.position.set(p.x, Math.max(0.5, p.y), p.z); b.m.isVisible = true; b.life = 0.45; b.r = r; b.m.scaling.setAll(0.5); b.m.material.alpha = 0.9;
  sfx('boom', p);
  for (const u of units) if (!u.dead && hostile(team, u.team)) { const d = Math.hypot(u.x - p.x, (u.y + KIND[u.kind].h) - p.y, u.z - p.z); if (d < r) hurt(u, dmg * (1 - d / r * 0.6), team === 'blue' ? 'you' : team); }
  if (team !== 'blue' && !P.dead) { const d = Math.hypot(P.x - p.x, P.y + 1 - p.y, P.z - p.z); if (d < r) hurtPlayer(dmg * (1 - d / r * 0.6), p); }
  for (const T of [blueTruck, redTruck]) if (T.team !== team && T.hp > 0 && Math.hypot(T.x - p.x, T.z - p.z) < r + 4) hurtTruck(T, dmg * 0.8);
  for (const w of wrecks) for (const q of w.weak) if (q.hp > 0 && team === 'blue' && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < r) breakWeak(w, q, dmg);
}
function hurt(u, dmg, by) {
  if (u.dead) return; u.hp -= dmg; u.flash = 0.08; if (by === 'you') stats.damage += dmg;
  if (by === 'you' && u.team !== 'blue') u.mad = P; // they turn on you
  if (u.hp <= 0) {
    u.dead = true; u.die = 0.7;
    if (by === 'you') { stats.kills++; sfx('kill'); }
    const K = KIND[u.kind];
    if (u.team !== 'blue') dropScrap(u.x, u.z, K.scrap);
    if (u.carry) { pickups.push(makePickup(u.x + 0.5, u.z, u.carry.what, u.carry.n)); u.carry = null; }
  }
}
function hurtTruck(T, dmg) {
  if (T.hp <= 0) return; T.hp -= dmg;
  if (T.team === 'blue' && game.t - (T.warned || -99) > 12) { T.warned = game.t; banner('Your Truck is under attack!'); sfx('alarm'); }
  if (T.hp <= 0) { T.hp = 0; T.root.getChildMeshes().forEach(m => { if (m.material && m.material.diffuseColor) m.material = mat('#2a2522'); }); explode({ x: T.x, y: 2, z: T.z }, 9, 0, 'none'); end(T.team === 'red' ? 'win' : 'lose', T.team === 'red' ? 'You blew up the enemy Truck.' : 'Your Truck was destroyed.'); }
}
function hurtPlayer(dmg, from) {
  if (P.dead || game.over) return; dmg *= D.dmg; P.hp -= dmg; P.hurtAt = game.t; sfx('hurt');
  if (from) { const a = Math.atan2(from.x - P.x, from.z - P.z) - P.yaw; const el = $('dmg'); el.style.transform = `rotate(${a}rad)`; el.style.opacity = 1; clearTimeout(hurtPlayer.t); hurtPlayer.t = setTimeout(() => { el.style.opacity = 0; }, 450); }
  $('vig').style.opacity = clamp(1 - P.hp / P.max, 0, 0.85);
  if (P.hp <= 0) { P.dead = true; P.respawn = 7; game.shop = false; if (P.packM) pickups.push(makePickup(P.x, P.z, 'metal', P.packM)); if (P.packC) pickups.push(makePickup(P.x + 0.6, P.z, 'core', P.packC)); const lost = P.packM || P.packC; P.packM = P.packC = 0; say('You went down. Back at the Truck in 7 s.' + (lost ? ' Your pack dropped where you fell.' : ''), 'bad'); }
}
function makePickup(x, z, what, n) {
  const root = new TransformNode('pk', scene); root.position.set(x, 0.5, z);
  if (what === 'core') ball('c', 0.5, '#55e6ff', root, 0, 0, 0, 1); else box('m', 0.4, 0.4, 0.4, '#ff9a3a', root, 0, 0, 0, 0.8);
  return { x, z, what, n, root, t: 0 };
}
function dropScrap(x, z, n) { pickups.push(makePickup(x + rnd(-0.5, 0.5), z + rnd(-0.5, 0.5), 'metal', n)); }

// ---------------------------------------------------------------- the player
function updatePlayer(dt) {
  if (P.dead) { P.respawn -= dt; if (P.respawn <= 0) { P.dead = false; P.hp = P.max; P.x = blueTruck.x; P.z = blueTruck.z + 8; P.y = 0; P.vy = 0; P.mag = P.weapon === 'rifle' ? magSize() : Math.min(1, P.rockets); $('vig').style.opacity = 0; } return; }
  const fwd = (keys.w ? 1 : 0) - (keys.s ? 1 : 0), side = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
  const sprint = keys.shift && fwd > 0 && !aim, sp = 6.2 * (P.servo ? 1.15 : 1) * (sprint ? 1.45 : 1) * (aim ? 0.6 : 1) * (P.packM + P.packC * 10 > 30 ? 0.85 : 1);
  let mx = Math.sin(P.yaw) * fwd + Math.cos(P.yaw) * side, mz = Math.cos(P.yaw) * fwd - Math.sin(P.yaw) * side; const ml = Math.hypot(mx, mz);
  if (ml > 0) { mx /= ml; mz /= ml; }
  const ctrl = P.onGround ? 1 : 0.35; P.vx = (P.vx || 0) + (mx * sp - (P.vx || 0)) * Math.min(1, dt * 12 * ctrl); P.vz = (P.vz || 0) + (mz * sp - (P.vz || 0)) * Math.min(1, dt * 12 * ctrl);
  P.x += P.vx * dt; P.z += P.vz * dt;
  if (keys[' '] && P.onGround) { P.vy = 6.8; P.onGround = false; }
  else if (keys[' '] && P.jets && P.fuel > 0 && P.vy < 4) { P.vy += 30 * dt; P.fuel -= dt / 1.6; }
  if (P.onGround) P.fuel = Math.min(1, P.fuel + dt / 2.5);
  P.vy -= 20 * dt; P.y += P.vy * dt;
  let floor = 0; for (const p of props) if (P.x > p.x0 - 0.3 && P.x < p.x1 + 0.3 && P.z > p.z0 - 0.3 && P.z < p.z1 + 0.3 && P.y >= p.h - 0.35) floor = p.h; // stand on cars
  if (P.y <= floor) { P.y = floor; P.vy = 0; P.onGround = true; } else P.onGround = P.y - floor < 0.02;
  if (P.y > 7) { P.y = 7; P.vy = Math.min(P.vy, 0); }
  pushOut(P, 0.45);
  // shooting
  P.fire = Math.max(P.fire - dt, mouseDown ? -0.2 : 0); P.kick = Math.max(0, P.kick - dt * 0.6);
  if (P.reload > 0) { P.reload -= dt; if (P.reload <= 0) { if (P.weapon === 'rifle') P.mag = magSize(); else { P.mag = 1; P.rockets--; } } }
  // mining: hold F next to open Wreckage. Your pack holds 60 Metal and 2 Cores; drop it off at the Truck.
  const mw = keys.f && !game.shop ? wrecks.find(w => w.open && w.metal + w.cores > 0 && Math.hypot(w.x - P.x, w.z - P.z) < 4.5) : null;
  P.mining = !!mw; const full = P.packM >= PACK_M && (P.packC >= PACK_C || !mw || mw.cores <= 0);
  if (mw && !full) { P.mine += dt; if (P.mine >= 1) { P.mine = 0;
    if (mw.cores > 0 && P.packC < PACK_C && Math.random() < 0.3) { mw.cores--; P.packC++; popup('+1 Core in your pack'); }
    else if (mw.metal > 0 && P.packM < PACK_M) { const n = Math.min(10, mw.metal, PACK_M - P.packM); mw.metal -= n; P.packM += n; popup(`+${n} Metal in your pack`); }
    else if (mw.cores > 0 && P.packC < PACK_C) { mw.cores--; P.packC++; popup('+1 Core in your pack'); }
    sfx('pick'); } } else P.mine = 0;
  if (mw && full && !P.fullSaid) { P.fullSaid = true; say('Pack full. Take it to your Truck.'); } if (!full) P.fullSaid = false;
  if ((P.packM || P.packC) && dist(P, blueTruck) < 10) { blueTruck.metal += P.packM; blueTruck.cores += P.packC; stats.hauled = (stats.hauled || 0) + P.packM; popup(`Delivered ${P.packM} Metal${P.packC ? `, ${P.packC} Core${P.packC > 1 ? 's' : ''}` : ''}`); sfx('buy'); P.packM = P.packC = 0; }
  if (mouseDown && P.fire <= 0 && P.reload <= 0 && !game.shop && !sprint && !P.mining) {
    if (P.mag <= 0) startReload();
    else if (P.weapon === 'rifle') { do { fireRifle(); P.mag--; P.fire += 0.095; } while (P.fire <= 0 && P.mag > 0); P.fire = Math.max(P.fire, 0); flash.isVisible = true; setTimeout(() => { flash.isVisible = false; }, 40); }
    else { fireRocket(); P.mag--; P.fire = 0.8; }
  }
  // healing: slowly after 5 s without damage, fast at the Truck
  const atTruck = dist(P, blueTruck) < 12;
  if (game.t - P.hurtAt > (atTruck ? 1 : 5)) P.hp = Math.min(P.max, P.hp + dt * (atTruck ? 30 : 7));
  $('vig').style.opacity = clamp(0.9 - P.hp / P.max, 0, 0.85);
  if (game.shop && !atTruck) game.shop = false;
  // pickups come to you
  for (const k of pickups) {
    const d = Math.hypot(k.x - P.x, k.z - P.z);
    if (d < 4) { k.x += (P.x - k.x) * dt * 6; k.z += (P.z - k.z) * dt * 6; }
    if (d < 1.2 && !k.gone) { k.gone = true; if (k.what === 'core') blueTruck.cores += k.n; else blueTruck.metal += k.n; popup(`+${k.n} ${k.what === 'core' ? (k.n > 1 ? 'Cores' : 'Core') : 'Metal'}`); sfx('pick'); }
  }
  // camera
  cam.position.set(P.x, P.y + 1.65, P.z);
  cam.rotation.set(P.pitch - P.kick, P.yaw, 0);
  const bob = P.onGround && ml > 0 ? Math.sin(game.t * (sprint ? 14 : 10)) * (sprint ? 0.03 : 0.015) : 0;
  gun.position.set(0, bob - P.kick * 0.3, -P.kick * 0.6);
  cam.fov += ((aim ? (P.weapon === 'rifle' ? 0.62 : 0.85) : 1.15) - cam.fov) * Math.min(1, dt * 14);
  for (const [w, list] of Object.entries(gunParts)) for (const m of list) m.isVisible = w === P.weapon && !P.dead;
  gun.position.x = aim && P.weapon === 'rifle' ? -0.2 : 0; gun.position.y += aim ? 0.07 : 0;
}
function popup(text) { const el = document.createElement('div'); el.className = 'pop'; el.textContent = text; $('pops').appendChild(el); setTimeout(() => el.remove(), 1100); }

// ---------------------------------------------------------------- units
const enemyOf = u => (t) => hostile(u.team, t.team);
function targetsFor(u) {
  const K = KIND[u.kind], list = [], reach = K.range + 12;
  for (const o of units) if (!o.dead && o.team !== u.team && (u.team === 'city' || o.team !== 'city' || dist(u, o) < 14) && dist(u, o) < reach) list.push(o);
  if (u.team !== 'blue' && !P.dead && dist(u, P) < reach) list.push(P);
  for (const T of [blueTruck, redTruck]) if (T.team !== u.team && u.team !== 'city' && T.hp > 0 && dist(u, T) < reach + 4) list.push(T);
  let best = null, bs = Infinity;
  for (const o of list) {
    let s = dist(u, o);
    if (o === P) s -= u.mad === P ? 18 : 6; if (o.kind === 'robot') s -= 4; if (o === blueTruck || o === redTruck) s += 10;
    if (s < bs && los(u.x, u.z, o.x, o.z)) { bs = s; best = o; }
  }
  return best;
}
function aimPoint(o) { if (o === P) return { x: P.x, y: P.y + 1.15, z: P.z }; if (o === blueTruck || o === redTruck) return { x: o.x, y: 1.8, z: o.z }; const K = KIND[o.kind]; return { x: o.x, y: K.fly ? o.y : K.h, z: o.z }; }
function shoot(u, o) {
  const K = KIND[u.kind], a = aimPoint(o), from = { x: u.x, y: (K.fly ? u.y : K.h) + 0.35, z: u.z };
  const d0 = Math.hypot(a.x - from.x, a.y - from.y, a.z - from.z), lead = o === P ? d0 / K.bolt : 0, miss = 0.04 + d0 * 0.0016;
  const tx = a.x + (o === P ? (P.vx || 0) * lead * 0.6 : 0), tz = a.z + (o === P ? (P.vz || 0) * lead * 0.6 : 0);
  let dx = tx - from.x + rnd(-1, 1) * miss * d0, dy = a.y - from.y + rnd(-0.5, 0.5) * miss * d0, dz = tz - from.z + rnd(-1, 1) * miss * d0; const l = Math.hypot(dx, dy, dz);
  dx /= l; dy /= l; dz /= l;
  const m = newBoltMesh(u.team === 'blue' ? 'blue' : 'red'); if (K.splash) m.scaling.set(2.5, 2.5, 1.2); else m.scaling.set(1, 1, 1);
  bolts.push({ x: from.x, y: from.y, z: from.z, vx: dx * K.bolt, vy: dy * K.bolt, vz: dz * K.bolt, team: u.team, dmg: K.dmg, splash: K.splash || 0, life: 2.5, m, mteam: u.team === 'blue' ? 'blue' : 'red' });
  sfx('enemy', u);
}
function move(u, tx, tz, dt, speedMul = 1) {
  const K = KIND[u.kind];
  if (K.fly || los(u.x, u.z, tx, tz)) { u.path = null; return stepTo(u, tx, tz, dt, K.speed * speedMul); }
  u.repath -= dt;
  if (!u.path || u.repath <= 0 || Math.hypot((u.gx || 0) - tx, (u.gz || 0) - tz) > 5) { u.path = findPath(u.x, u.z, tx, tz); u.pi = 0; u.repath = 1.5 + Math.random(); u.gx = tx; u.gz = tz; }
  while (u.pi < u.path.length - 1 && los(u.x, u.z, u.path[u.pi + 1].x, u.path[u.pi + 1].z)) u.pi++;
  const wp = u.path[u.pi]; if (!wp) return 0; return stepTo(u, wp.x, wp.z, dt, K.speed * speedMul);
}
function stepTo(u, tx, tz, dt, sp) {
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz); if (d < 0.05) return 0;
  const s = Math.min(d, sp * dt); u.x += dx / d * s; u.z += dz / d * s; u.look = Math.atan2(dx, dz); return d;
}
function nearestWreck(from, test) { let b = null, bd = Infinity; for (const w of wrecks) if (test(w)) { const d = dist(from, w); if (d < bd) { bd = d; b = w; } } return b; }
const dangerNear = (p, team, r) => units.some(o => !o.dead && o.team !== team && o.kind !== 'robot' && dist(o, p) < r) || (team === 'red' && !P.dead && dist(P, p) < r * 0.8);
function updateRobot(u, dt) {
  const T = u.team === 'blue' ? blueTruck : redTruck;
  if (u.carry) { if (move(u, T.x, T.z, dt) < 6.5) { if (u.carry.what === 'core') T.cores += u.carry.n; else T.metal += Math.round(u.carry.n * (u.team === 'red' ? D.income : 1)); u.carry = null; u.job = null; } return; }
  // choose a Wreckage: blue Robots only take open ones; red Robots also cut closed ones open (slowly)
  if (!u.job || u.job.metal + u.job.cores <= 0 || (u.team === 'blue' && !u.job.open) || (u.think -= dt) < 0) {
    u.think = 4 + Math.random() * 2;
    const ok = w => w.metal + w.cores > 0 && (u.team === 'red' || w.open) && !dangerNear(w, u.team, u.team === 'blue' ? 22 : 16);
    u.job = nearestWreck(T, ok) || (u.team === 'red' ? nearestWreck(T, w => w.metal + w.cores > 0) : null);
  }
  const w = u.job;
  if (!w) { move(u, T.x + (u.x > T.x ? 5 : -5), T.z + (u.team === 'blue' ? -8 : 8), dt); return; }
  if (move(u, w.x, w.z, dt) < w.r + 2) {
    if (!w.open) { w.cut += dt / 30; if (w.cut >= 1) openWreck(w, 'red'); return; }
    u.load = (u.load || 0) + dt;
    if (u.load > 1.6) { u.load = 0; if (w.cores > 0 && Math.random() < 0.45) { w.cores--; u.carry = { what: 'core', n: 1 }; } else if (w.metal > 0) { const n = Math.min(20, w.metal); w.metal -= n; u.carry = { what: 'metal', n }; } else if (w.cores > 0) { w.cores--; u.carry = { what: 'core', n: 1 }; } }
  }
}
function updateFighter(u, dt) {
  const K = KIND[u.kind];
  if ((u.think -= dt) < 0) { u.think = 0.3 + Math.random() * 0.2; u.target = targetsFor(u); }
  const t = u.target;
  if (t && (t.dead || t.hp <= 0 || (t === P && P.dead))) u.target = null;
  u.cool -= dt;
  if (u.target) {
    const d = dist(u, u.target);
    if (d <= K.range) {
      u.look = Math.atan2(u.target.x - u.x, u.target.z - u.z);
      if (K.melee) { stepTo(u, u.target.x, u.target.z, dt, K.speed); if (u.cool <= 0 && d < K.range) { u.cool = K.cool; if (u.target === P) hurtPlayer(K.dmg, u); else if (u.target.root && u.target.kind) hurt(u.target, K.dmg, u.team); else hurtTruck(u.target, K.dmg); } }
      else {
        if (u.cool <= 0) { u.cool = K.cool * rnd(0.85, 1.2); shoot(u, u.target); }
        if (u.kind === 'trooper' || u.kind === 'drone') { u.strafeT = (u.strafeT || 0) - dt; if (u.strafeT < 0) { u.strafeT = rnd(1, 2.5); u.strafe = rnd(-1, 1); } const a = u.look + Math.PI / 2; stepTo(u, u.x + Math.sin(a) * u.strafe * 3, u.z + Math.cos(a) * u.strafe * 3, dt, K.speed * 0.4); }
      }
      return;
    }
    move(u, u.target.x, u.target.z, dt); return;
  }
  // no one to shoot: go where the squad wants
  const g = goalFor(u);
  if (g) { if (dist(u, g) > (g.r || 4) + 2) { move(u, g.x, g.z, dt); u.idle = 0; } else if (u.goal && !u.guard && (u.idle = (u.idle || 0) + dt) > 15) { u.goal = u.team === 'red' ? { x: blueTruck.x, z: blueTruck.z, r: 3 } : u.goal; u.idle = 0; } }
}
function goalFor(u) {
  if (u.team === 'city') return u.home;
  if (u.escort) { if (game.t > game.escortUntil) { u.escort = false; u.guard = true; } else return { x: P.x - Math.sin(P.yaw) * 4 + (u.strafe > 0 ? 2 : -2), z: P.z - Math.cos(P.yaw) * 4, r: 3 }; }
  const T = u.team === 'blue' ? blueTruck : redTruck;
  if (u.guard) {
    // guards watch the Wreckage where most of their Robots work, else the Truck
    const busy = {}; for (const r of units) if (!r.dead && r.kind === 'robot' && r.team === u.team && r.job) busy[wrecks.indexOf(r.job)] = (busy[wrecks.indexOf(r.job)] || 0) + 1;
    let best = -1, bn = 1; for (const k in busy) if (busy[k] > bn) { bn = busy[k]; best = +k; }
    if (u.team === 'blue' && best >= 0 && wrecks[best]) return { x: wrecks[best].x + u.strafe * 5, z: wrecks[best].z + 6, r: 4 };
    return { x: T.x + u.strafe * 6, z: T.z + (u.team === 'blue' ? 8 : -8), r: 4 };
  }
  return u.goal;
}
function updateUnits(dt) {
  for (const u of units) {
    if (u.dead) { u.die -= dt; u.root.position.y -= dt * 1.2; u.root.rotation.z += dt * 2; if (u.die <= 0) { u.root.dispose(); u.body.dispose(); } continue; }
    if (u.kind === 'robot') updateRobot(u, dt); else updateFighter(u, dt);
  }
  units = units.filter(u => !u.dead || u.die > 0);
  // solid: keep Units apart
  const live = units.filter(u => !u.dead);
  for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
    const A = live[a], B = live[b]; if (A.flying !== B.flying) continue; const r = KIND[A.kind].r + KIND[B.kind].r, dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
    if (d < r && d > 0.001) { const push = (r - d) / 2; A.x -= dx / d * push; A.z -= dz / d * push; B.x += dx / d * push; B.z += dz / d * push; }
  }
  for (const u of live) {
    const r = KIND[u.kind].r; pushOut(u, r);
    if (!u.flying) { const d = Math.hypot(P.x - u.x, P.z - u.z); if (d < r + 0.45 && d > 0.001 && !P.dead) { u.x = P.x - (P.x - u.x) / d * (r + 0.45); u.z = P.z - (P.z - u.z) / d * (r + 0.45); } }
    u.root.position.x = u.x; u.root.position.z = u.z; u.root.rotation.y += ((u.look - u.root.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 0.2;
    if (u.flying) u.root.position.y = Math.sin(game.t * 2 + u.strafe * 5) * 0.3;
    if (u.spin) u.spin.rotation.y += 0.6;
    if (u.cargo) u.cargo.isVisible = !!u.carry, u.cargo.material = u.carry && u.carry.what === 'core' ? mat('#55e6ff', 1) : mat('#ffaa33', 0.6);
    if (u.flash > 0) { u.flash -= dt; u.body.emissiveColor = new Color3(0.8, 0.8, 0.8); } else u.body.emissiveColor = new Color3(0, 0, 0);
  }
}
function updateBolts(dt) {
  for (const b of bolts) {
    if (b.nade) b.vy -= 18 * dt;
    if (b.rocket || b.nade) { /* no gravity on rockets */ }
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt; b.life -= dt;
    let hit = null;
    if (ny <= 0) { if (b.nade) { b.vy = Math.abs(b.vy) * 0.35; b.vx *= 0.6; b.vz *= 0.6; } else hit = 'ground'; }
    if (!hit && solidAt(nx, nz) && ny < heightAt(nx, nz)) { if (b.nade) { b.vx *= -0.4; b.vz *= -0.4; } else hit = 'wall'; }
    if (!hit && !b.nade) for (const p of props) if (nx > p.x0 && nx < p.x1 && nz > p.z0 && nz < p.z1 && ny < p.h) { hit = 'prop'; break; }
    if (!hit && !b.nade) {
      if (b.team !== 'blue' && !P.dead && Math.hypot(nx - P.x, nz - P.z) < 0.55 && ny > P.y && ny < P.y + 1.9) hit = P;
      if (!hit) for (const u of units) { if (u.dead || !hostile(b.team, u.team)) continue; const K = KIND[u.kind]; if (Math.hypot(nx - u.x, ny - (K.fly ? u.y : K.h), nz - u.z) < K.r + 0.25) { hit = u; break; } }
      if (!hit) for (const T of [blueTruck, redTruck]) if (T.team !== b.team && T.hp > 0 && Math.abs(nx - T.x) < 2.3 && Math.abs(nz - T.z) < 5 && ny < 4.2) { hit = T; break; }
      if (!hit && b.own) for (const w of wrecks) for (const q of w.weak) if (q.hp > 0 && Math.hypot(nx - q.x, ny - q.y, nz - q.z) < 0.6) hit = 'weak';
    }
    if (!b.nade) { if (b.team === 'blue' && b.rocket && Math.random() < 0.5) { const s = sparks(); s.m.position.set(b.x, b.y, b.z); s.m.isVisible = true; s.life = 0.25; } }
    b.x = nx; b.y = Math.max(ny, 0.05); b.z = nz;
    if (hit || b.life <= 0) {
      b.done = true;
      if (b.splash) explode(b, b.splash, b.dmg, b.team);
      else if (hit === P) hurtPlayer(b.dmg, b);
      else if (hit && hit.kind) hurt(hit, b.dmg, b.team);
      else if (hit && hit.max) hurtTruck(hit, b.dmg);
      else if (hit) spark(b);
    }
    b.m.position.set(b.x, b.y, b.z);
    if (!b.nade && !b.rocket) b.m.rotation.set(-Math.atan2(b.vy, Math.hypot(b.vx, b.vz)), Math.atan2(b.vx, b.vz), 0);
  }
  for (const b of bolts) if (b.done) { if (b.mteam) freeBoltMesh(b.mteam, b.m); else b.m.dispose(); }
  bolts = bolts.filter(b => !b.done);
}
function updateTrucks(dt) {
  for (const T of [blueTruck, redTruck]) {
    if (T.hp <= 0) continue;
    // the Truck's own gun
    T.cool -= dt;
    if (T.cool <= 0) {
      T.cool = 0.9; const fake = { x: T.x, z: T.z, team: T.team, kind: 'trooper' };
      let best = null, bd = 40;
      for (const u of units) if (!u.dead && u.team !== T.team && u.kind !== 'robot' && dist(u, T) < bd && los(T.x, T.z, u.x, u.z)) { bd = dist(u, T); best = u; }
      if (T.team === 'red' && !P.dead && dist(P, T) < 40 && los(T.x, T.z, P.x, P.z) && (!best || dist(P, T) < bd + 6)) best = P;
      if (best) { T.turret.rotation.y = Math.atan2(best.x - T.x, best.z - T.z) - T.root.rotation.y; const K = KIND.trooper, save = K.dmg; K.dmg = 11; shoot({ ...fake, kind: 'trooper', x: T.x, z: T.z }, best); K.dmg = save; }
    }
    // the Operator builds the Rocket whenever a stage is paid for
    const s = STAGES[T.stage];
    if (s && T.metal >= s.m && T.cores >= s.c) {
      T.metal -= s.m; T.cores -= s.c; T.stage++; rocketLooks(T);
      if (T.team === 'blue') { banner(`Rocket stage ${T.stage} of 4 built!`); sfx('buy'); } else { banner(`Enemy Rocket: stage ${T.stage} of 4`); sfx('alarm'); }
      if (T.stage >= 4) end(T.team === 'blue' ? 'win' : 'lose', T.team === 'blue' ? 'Your Rocket launched.' : 'The enemy Rocket launched first.');
    }
  }
  // the two Operators (computer) build Robots and Troopers
  const count = (team, kind) => units.filter(u => !u.dead && u.team === team && u.kind === kind).length;
  if (game.t > game.blueRobotAt) { game.blueRobotAt = game.t + 45; if (count('blue', 'robot') < 7 && blueTruck.metal >= 40) { blueTruck.metal -= 40; makeUnit('robot', 'blue', blueTruck.x + 3, blueTruck.z - 6); } }
  if (game.t > game.redRobotAt) { game.redRobotAt = game.t + 45 / D.income; if (count('red', 'robot') < D.redBots + 3) makeUnit('robot', 'red', redTruck.x - 3, redTruck.z + 6); }
  if (game.t > game.squadAt) { game.squadAt = game.t + 75; if (count('blue', 'trooper') < 5) for (let k = 0; k < 2; k++) makeUnit('trooper', 'blue', blueTruck.x + (k ? 3 : -3), blueTruck.z + 7).guard = true; }
  if (game.t > game.wave) spawnWave();
}
function spawnWave() {
  const t = game.t, size = Math.round((2 + t / 110) * D.wave);
  game.wave = t + Math.max(32, 48 - t / 40);
  // where they go: raid your Robots, contest Wreckage, or push your Truck
  const myBots = units.filter(u => !u.dead && u.team === 'blue' && u.kind === 'robot' && u.job);
  const r = Math.random(); let goal, why;
  if (t > 260 && r < 0.25) { goal = { x: blueTruck.x, z: blueTruck.z, r: 3 }; why = 'An enemy squad is heading for your Truck.'; }
  else if (myBots.length && r < 0.7) { const b = myBots[Math.random() * myBots.length | 0].job; goal = { x: b.x, z: b.z, r: 4 }; why = 'An enemy squad is going after your Robots.'; }
  else { const w = nearestWreck(MIDDLE, w => w.metal + w.cores > 0) || MIDDLE; goal = { x: w.x, z: w.z, r: 4 }; why = 'An enemy squad is moving on the Wreckage.'; }
  const sq = [], out = units.filter(u => !u.dead && u.team === 'red' && u.kind !== 'robot' && !u.guard).length;
  for (let k = 0; k < Math.min(size, 22 - out); k++) sq.push('trooper');
  if (t > 170 && Math.random() < 0.6 * D.wave) sq.push('tank');
  if (t > 300) sq.push('drone', 'drone');
  sq.forEach((kind, k) => { const u = makeUnit(kind, 'red', redTruck.x + (k % 4 - 1.5) * 3, redTruck.z - 8 - (k / 4 | 0) * 3); u.goal = goal; });
  if (count2('red', 'trooper', true) < 3) for (let k = 0; k < 2; k++) makeUnit('trooper', 'red', redTruck.x + (k ? 4 : -4), redTruck.z - 6).guard = true;
  say(why, 'bad'); sfx('alarm');
}
const count2 = (team, kind, guard) => units.filter(u => !u.dead && u.team === team && u.kind === kind && !!u.guard === guard).length;
function updateFalls(dt) {
  if (!game.fallWarn && game.t > game.fall) {
    let p; for (let k = 0; k < 20; k++) { p = freeSpot(rnd(-120, 120), rnd(-70, 70)); if (dist(p, blueTruck) > 50 && dist(p, redTruck) > 50 && !wrecks.some(w => dist(w, p) < 20)) break; }
    const ring = cyl('ring', 0.05, 9, '#ff7a30', null, p.x, 0.05, p.z, 1, 24); ring.material = mat('#ff7a30', 1);
    const streak = box('streak', 0.6, 60, 0.6, '#ffd090', null, p.x, 200, p.z, 1);
    game.fallWarn = { x: p.x, z: p.z, at: game.t + 9, ring, streak };
    banner('Wreckage is falling! Marked on your screen.'); sfx('alarm');
  }
  const f = game.fallWarn;
  if (f) {
    const left = f.at - game.t; f.streak.position.y = 30 + left * 22; f.ring.scaling.x = f.ring.scaling.z = 0.6 + 0.4 * Math.abs(Math.sin(game.t * 5));
    if (left <= 0) {
      f.ring.dispose(); f.streak.dispose(); explode({ x: f.x, y: 1, z: f.z }, 9, 70, 'none');
      if (!P.dead && dist(P, f) < 9) hurtPlayer(50, f);
      const w = makeWreck(f.x, f.z, Math.round(rnd(140, 200)), 3 + (Math.random() * 3 | 0));
      for (let k = 0; k < 3; k++) { const c = makeUnit('crawler', 'city', f.x + rnd(-5, 5), f.z + rnd(-5, 5)); c.home = { x: w.x, z: w.z, r: 8 }; }
      game.fallWarn = null; game.fall = game.t + rnd(42, 55);
    }
  }
}
function end(result, why) {
  if (game.over) return; game.over = true; playing = true; mouseDown = false;
  setTimeout(() => { if (document.pointerLockElement) document.exitPointerLock(); }, 50);
  $('endTitle').textContent = result === 'win' ? 'You won' : 'You lost'; $('endWhy').textContent = why;
  const m = Math.floor(game.t / 60), s = Math.floor(game.t % 60);
  $('endStats').innerHTML = `<div>Time <b>${m}:${String(s).padStart(2, '0')}</b></div><div>Kills <b>${stats.kills}</b> (${stats.heads} head shots)</div><div>Wreckage you opened <b>${stats.opened}</b></div><div>Metal you spent on gear <b>${game.spent}</b></div><div>Your Rocket <b>${blueTruck.stage}/4</b> · Theirs <b>${redTruck.stage}/4</b></div>`;
  $('end').hidden = false; $('pause').hidden = true;
}

// ---------------------------------------------------------------- HUD
const mini = $('mini'), mctx = mini.getContext('2d'), MS = mini.width / (W * 2);
const base = document.createElement('canvas'); base.width = base.height = mini.width;
{ const x = base.getContext('2d'); x.fillStyle = 'rgba(20,24,30,0.85)'; x.fillRect(0, 0, base.width, base.height); x.fillStyle = '#5d6670';
  for (const b of blocks) x.fillRect(b.i0 * CELL * MS, (N - 1 - b.j1) * CELL * MS, (b.i1 - b.i0 + 1) * CELL * MS, (b.j1 - b.j0 + 1) * CELL * MS); }
const mp = (x, z) => [(x + W) * MS, (W - z) * MS];
const markEls = new Map();
function marker(key, p, y, text, cls) {
  let el = markEls.get(key); if (!el) { el = document.createElement('div'); el.className = 'mk'; $('marks').appendChild(el); markEls.set(key, el); }
  el.used = true;
  const v = Vector3.Project(new Vector3(p.x, y, p.z), Matrix.Identity(), scene.getTransformMatrix(), cam.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()));
  const f = lookDir(), front = (p.x - P.x) * f.x + (y - P.y - 1.6) * f.y + (p.z - P.z) * f.z > 0;
  const sx = v.x / engine.getRenderWidth() * innerWidth, sy = v.y / engine.getRenderHeight() * innerHeight;
  if (!front) { el.style.display = 'none'; return; }
  el.style.display = ''; el.className = 'mk ' + cls; el.style.left = clamp(sx, 40, innerWidth - 40) + 'px'; el.style.top = clamp(sy, 60, innerHeight - 60) + 'px';
  const d = Math.round(Math.hypot(p.x - P.x, p.z - P.z)), html = `${text}<i>${d} m</i>`; if (el.html !== html) { el.innerHTML = html; el.html = html; }
}
let hudT = 0;
function updateHud(dt) {
  markEls.forEach(el => { el.used = false; });
  marker('bt', blueTruck, 6, game.shop ? 'Fabricator open' : 'Your Truck' + (dist(P, blueTruck) < 10 ? ' · E: Fabricator' : ''), 'blue' + (dist(P, blueTruck) > 80 ? ' far' : ''));
  marker('rt', redTruck, 6, dist(P, redTruck) > 80 ? 'Enemy Truck' : `Enemy Truck ${Math.ceil(redTruck.hp / redTruck.max * 100)}%`, 'red' + (dist(P, redTruck) > 80 ? ' far' : ''));
  const near3 = wrecks.filter(w => w.metal + w.cores > 0).sort((a, b) => dist(a, P) - dist(b, P)).slice(0, 3);
  wrecks.forEach((w, k) => { if (w.metal + w.cores <= 0) return; const d = dist(w, P);
    if (d > 60 && !near3.includes(w)) return;
    if (d > 60) { marker('w' + k, w, 4, w.open ? '◆' : '◇', (w.open ? 'open' : 'wreck') + ' far'); return; }
    marker('w' + k, w, 4, w.open ? `${w.by === 'red' ? 'Opened by them' : 'Open'} · ${w.metal} Metal · ${w.cores} Cores${d < 8 ? ' · hold F to mine' : ''}` : (w.cut > 0 ? `Wreckage · enemy Robots cutting it ${Math.round(w.cut * 100)}%` : 'Wreckage · shoot the yellow spots'), w.open ? 'open' : 'wreck'); });
  if (game.fallWarn) marker('fall', game.fallWarn, 1, `Wreckage lands in ${Math.ceil(game.fallWarn.at - game.t)} s`, 'fall');
  markEls.forEach((el, k) => { if (!el.used) { el.remove(); markEls.delete(k); } });
  if ((hudT -= dt) > 0) return; hudT = 0.1;
  const T = blueTruck, R = redTruck;
  $('hp').style.width = Math.max(0, P.hp / P.max * 100) + '%'; $('hpt').textContent = `${Math.max(0, Math.ceil(P.hp))} / ${P.max}`;
  $('fuel').style.display = P.jets ? '' : 'none'; $('fuelb').style.width = P.fuel * 100 + '%';
  $('ammo').innerHTML = P.weapon === 'rifle' ? `<b>${P.reload > 0 ? '…' : P.mag}</b> / ${magSize()}<span>Rifle Mk${P.rifle}</span>` : `<b>${P.reload > 0 ? '…' : P.mag}</b> + ${P.rockets}<span>Rocket launcher</span>`;
  $('nades').textContent = `Grenades ${P.nades} (Q)` + (P.rocket ? ' · 1 Rifle · 2 Rockets' : '') + (P.packM || P.packC ? ` · Pack ${P.packM}/${PACK_M} Metal${P.packC ? `, ${P.packC} C` : ''}` : '');
  $('team').innerHTML = `<b>${T.metal}</b> Metal · <b>${T.cores}</b> Cores<span>Shared with your Operator</span>`;
  const st = STAGES[T.stage], rs = STAGES[R.stage];
  $('rk').innerHTML = `<div class="row"><span class="who b">Your Rocket</span>${bar(T)}<span class="need">${st ? `next: ${st.m} M, ${st.c} C` : 'ready'}</span></div><div class="row"><span class="who r">Their Rocket</span>${bar(R)}<span class="need">${rs ? `Truck ${Math.ceil(R.hp / R.max * 100)}%` : ''}</span></div>`;
  $('truckhp').textContent = `Your Truck ${Math.ceil(T.hp / T.max * 100)}%`;
  const m = Math.floor(game.t / 60), s = Math.floor(game.t % 60); $('clock').textContent = `${m}:${String(s).padStart(2, '0')}`;
  $('log').innerHTML = game.msg.filter(x => game.t - x.t < 9).map(x => `<div class="${x.cls}">${x.text}</div>`).join('');
  $('banner').textContent = game.bannerT > 0 ? game.banner : ''; $('banner').style.opacity = game.bannerT > 0 ? 1 : 0;
  $('dead').hidden = !P.dead; if (P.dead) $('deadT').textContent = Math.ceil(P.respawn);
  $('reload').style.display = P.reload > 0 ? '' : 'none';
  $('shop').hidden = !game.shop;
  if (game.shop) $('shopList').innerHTML = SHOP.map(it => { const c = it.cost(); const can = c && T.metal >= c[0] && T.cores >= c[1]; return `<div class="it ${c ? (can ? '' : 'no') : 'done'}"><kbd>${it.key}</kbd><span>${it.name()}</span><em>${c ? `${c[0]} Metal${c[1] ? ` + ${c[1]} C` : ''}` : 'done'}</em></div>`; }).join('') + `<p>Everything you buy comes out of the Metal and Cores your Rocket needs.</p>`;
  // minimap
  mctx.drawImage(base, 0, 0);
  const dot = (x, z, c, r = 2.5) => { const [a, b] = mp(x, z); mctx.fillStyle = c; mctx.beginPath(); mctx.arc(a, b, r, 0, 7); mctx.fill(); };
  for (const w of wrecks) if (w.metal + w.cores > 0) dot(w.x, w.z, w.open ? '#55e6ff' : '#ffd23a', 3.5);
  if (game.fallWarn) dot(game.fallWarn.x, game.fallWarn.z, '#ff7a30', 5);
  const watchers = [P, blueTruck, ...units.filter(u => u.team === 'blue' && !u.dead)];
  for (const u of units) { if (u.dead) continue; if (u.team === 'blue') dot(u.x, u.z, u.kind === 'robot' ? '#9ec4ff' : '#3f7ff0', u.kind === 'robot' ? 1.8 : 2.2); else if (watchers.some(o => dist(o, u) < 40)) dot(u.x, u.z, u.team === 'red' ? '#ff4a30' : '#d0b070', u.kind === 'tank' ? 3.5 : 2.2); }
  dot(blueTruck.x, blueTruck.z, '#3f7ff0', 5); dot(redTruck.x, redTruck.z, '#ff4a30', 5);
  const [px, pz] = mp(P.x, P.z); mctx.save(); mctx.translate(px, pz); mctx.rotate(P.yaw); mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.moveTo(0, -6); mctx.lineTo(4, 4); mctx.lineTo(-4, 4); mctx.fill(); mctx.restore();
}
const bar = T => `<span class="bar">${[0, 1, 2, 3].map(k => `<i class="${k < T.stage ? 'on ' + T.team : ''}"></i>`).join('')}</span>`;

// ---------------------------------------------------------------- loop
function step(dt) {
  game.t += dt; game.bannerT -= dt;
  updatePlayer(dt); updateUnits(dt); updateBolts(dt); updateTrucks(dt); updateFalls(dt);
  for (const k of pickups) { k.t += dt; k.root.position.set(k.x, 0.5 + Math.sin(k.t * 3) * 0.15, k.z); k.root.rotation.y += dt * 2; if (k.gone || k.t > 60) k.root.dispose(); }
  pickups = pickups.filter(k => !k.gone && k.t <= 60);
  for (const w of wrecks) if (w.open && w.metal + w.cores <= 0 && !w.empty) { w.empty = true; w.glow.isVisible = false; w.root.getChildMeshes().forEach(m => { if (m.material && !m.material.disableLighting) m.material = mat('#2e2a27'); }); }
}
engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  if (playing && !paused && !game.over) { step(dt); updateHud(dt); }
  // effects fade
  for (const o of fxPools) for (const e of o) if (e.life > 0) { e.life -= dt; if (e.r) { const k = 1 - e.life / 0.45; e.m.scaling.setAll(0.5 + k * e.r * 2); e.m.material.alpha = 0.9 * (1 - k); } if (e.life <= 0) e.m.isVisible = false; }
  scene.render();
});
const fxPools = [];
// expose pool arrays for fading (pools keep their objects in closures; re-create views here)
function poolArr(fn, n) { const seenSet = new Set(); for (let i = 0; i < n; i++) seenSet.add(fn()); return [...seenSet]; }
fxPools.push(poolArr(tracer, 24), poolArr(sparks, 30), poolArr(boom, 12));
addEventListener('resize', () => engine.resize());

// test hooks
window.__g = { keys,  get P() { return P; }, get units() { return units; }, get wrecks() { return wrecks; }, get game() { return game; }, get trucks() { return [blueTruck, redTruck]; }, start, step, trace, eye, lookDir, fireRifle, openWreck, buy, SHOP, stats: () => stats, findPath, engine, scene, end };
