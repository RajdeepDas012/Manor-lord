import * as THREE from 'three';
import { Season } from '../types';

// Coordinate mapping between simulation (0..1480, 0..900) and 3D world (meters)
export const SIM_SCALE = 0.082;
export const SIM_CENTER_X = 740;
export const SIM_CENTER_Y = 450;

export function simToWorld(sx: number, sy: number): { x: number; z: number } {
  return {
    x: (sx - SIM_CENTER_X) * SIM_SCALE,
    z: (sy - SIM_CENTER_Y) * SIM_SCALE,
  };
}

export function worldToSim(wx: number, wz: number): { x: number; y: number } {
  return {
    x: wx / SIM_SCALE + SIM_CENTER_X,
    y: wz / SIM_SCALE + SIM_CENTER_Y,
  };
}

// River center X (in 3D meters) as a smooth function of Z
export function riverCenterX(wz: number): number {
  return -18.5 + Math.sin(wz * 0.068) * 3.8 + Math.cos(wz * 0.032) * 1.8;
}

export const RIVER_HALF_WIDTH = 3.1;
export const BRIDGE_Z = 1.3; // aligns with main village lane (sim y ≈ 466)

// Undulating valley terrain heightfield (shared by terrain mesh, buildings, trees, and villagers!)
export function groundHeightAt(wx: number, wz: number): number {
  let h =
    Math.sin(wx * 0.032) * 0.25 +
    Math.cos(wz * 0.035) * 0.22 +
    Math.sin((wx + wz) * 0.018) * 0.2;

  // Manor & chapel rise (northeast quadrant)
  const dxM = wx - 28;
  const dzM = wz + 16;
  const manorDist = Math.hypot(dxM * 0.85, dzM);
  if (manorDist < 24) {
    const t = 1 - manorDist / 24;
    h += t * t * 3.6;
  }

  // Farmland gentle plateau (west side)
  const dxF = wx + 36;
  const dzF = wz - 2;
  const farmDist = Math.hypot(dxF * 0.85, dzF * 0.8);
  if (farmDist < 22) {
    const t = 1 - farmDist / 22;
    h = THREE.MathUtils.lerp(h, 0.35, t * 0.72);
  }

  // Flatten village square slightly for crisp buildings & well
  const sqDist = Math.hypot(wx - 8.5, wz - 2.0);
  if (sqDist < 12) {
    const t = 1 - sqDist / 12;
    h = THREE.MathUtils.lerp(h, 0.25, t * 0.82);
  }

  // Distant rolling hills framing the outer valley horizon naturally
  const edgeDist = Math.hypot(wx * 0.75, wz * 0.92);
  if (edgeDist > 52) {
    const t = Math.min(1, (edgeDist - 52) / 68);
    h += t * t * (16 + Math.sin(wx * 0.08 + wz * 0.06) * 5.5 + Math.cos(wx * 0.05 - wz * 0.07) * 4.5);
  }

  // Carve winding river creek bed
  const rx = riverCenterX(wz);
  const rDist = Math.abs(wx - rx);
  if (rDist < RIVER_HALF_WIDTH + 3.2) {
    const bankT = Math.max(0, Math.min(1, (rDist - RIVER_HALF_WIDTH) / 3.2));
    const smooth = bankT * bankT * (3 - 2 * bankT);
    const bedDepth = -1.65;
    h = THREE.MathUtils.lerp(bedDepth, h, smooth);
  }

  return h;
}

export const WATER_LEVEL = -0.78;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Deterministic fast PRNG for crisp reproducible procedural textures
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAniso: number,
  clamp = false
) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialLibrary {
  stone: THREE.MeshStandardMaterial;
  darkStone: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  tudorWall: THREE.MeshStandardMaterial;
  tudorOchre: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  mossyThatch: THREE.MeshStandardMaterial;
  woodShingle: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  apothecaryRoof: THREE.MeshStandardMaterial;
  weaverRoof: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  windowLit: THREE.MeshStandardMaterial;
  windowDay: THREE.MeshStandardMaterial;
  bannerRed: THREE.MeshStandardMaterial;
  clothCream: THREE.MeshStandardMaterial;
  clothSage: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  grassGround: THREE.MeshStandardMaterial;
  snowCap: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  hay: THREE.MeshStandardMaterial;
  rope: THREE.MeshStandardMaterial;
  leafCluster: THREE.MeshStandardMaterial;
  pineBough: THREE.MeshStandardMaterial;
  undergrowth: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  updateSeasonAndTime: (season: Season, isNight: boolean) => void;
  dispose: () => void;
}

// =========================================================================
// HIGH-DETAIL PROCEDURAL PBR TEXTURES (Manor Lords Natural Realism Palette)
// =========================================================================

function createStoneTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(101);
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  // Deep mortar bed
  ctx.fillStyle = '#4e483f';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 10;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -(r % 2) * 38;
    while (x < 540) {
      const w = 52 + Math.floor(rand() * 44);
      const tone = 128 + Math.floor(rand() * 42);
      const warm = Math.floor((rand() - 0.35) * 18);
      const moss = rand() > 0.82 ? 12 : 0;
      ctx.fillStyle = `rgb(${tone + warm}, ${tone + moss}, ${tone - warm - 4})`;
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, rowH - 6);
      // Chiseled edge highlight top / shadow bottom
      ctx.fillStyle = 'rgba(255,248,230,0.14)';
      ctx.fillRect(x + 3, r * rowH + 3, w - 6, 4);
      ctx.fillStyle = 'rgba(20,16,12,0.28)';
      ctx.fillRect(x + 3, r * rowH + rowH - 7, w - 6, 4);
      // Weathering pits & lichen
      for (let s = 0; s < 18; s++) {
        ctx.fillStyle = rand() > 0.45 ? 'rgba(30,24,18,0.14)' : 'rgba(235,228,210,0.09)';
        ctx.fillRect(x + 5 + rand() * Math.max(4, w - 12), r * rowH + 5 + rand() * (rowH - 12), 2 + rand() * 5, 2 + rand() * 4);
      }
      const bv = Math.floor(165 + rand() * 65);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 4, r * rowH + 4, w - 8, rowH - 8);
      x += w;
    }
  }
  return {
    map: finalizeTexture(c, 2, 2, true, maxAniso),
    bump: finalizeTexture(bc, 2, 2, false, maxAniso),
  };
}

function createTudorTexture(
  plasterBase: string,
  plasterWarm: string,
  beamColor: string,
  maxAniso: number,
  seedNum: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(seedNum);
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Authentic hand-troweled limewash / ochre clay daub plaster
  ctx.fillStyle = plasterBase;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? plasterWarm : 'rgba(84, 68, 48, 0.08)';
    ctx.globalAlpha = 0.25 + rand() * 0.45;
    ctx.fillRect(rand() * 512, rand() * 512, 8 + rand() * 20, 6 + rand() * 14);
  }
  ctx.globalAlpha = 1;
  // Subtle damp/dirt grime rising near the bottom plinth
  const grad = ctx.createLinearGradient(0, 390, 0, 512);
  grad.addColorStop(0, 'rgba(62,48,34,0)');
  grad.addColorStop(1, 'rgba(54,42,30,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 390, 512, 122);

  bctx.fillStyle = '#747474';
  bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) {
    const v = 105 + Math.floor(rand() * 35);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rand() * 512, rand() * 512, 10 + rand() * 14, 10 + rand() * 14);
  }

  // Heavy hand-hewn dark oak framing beams (authentic medieval fachwerk!)
  const drawBeam = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = beamColor;
    ctx.fillRect(x, y, w, h);
    // Subtle wood grain & bevel highlight
    ctx.fillStyle = 'rgba(255,220,165,0.08)';
    ctx.fillRect(x, y, w, Math.min(4, h));
    ctx.fillStyle = 'rgba(10,6,4,0.35)';
    ctx.fillRect(x, y + h - Math.min(4, h), w, Math.min(4, h));
    bctx.fillStyle = '#eaeaea';
    bctx.fillRect(x, y, w, h);
  };

  // Horizontal plates
  drawBeam(0, 0, 512, 26);
  drawBeam(0, 240, 512, 26);
  drawBeam(0, 486, 512, 26);
  // Vertical studs
  for (const vx of [0, 120, 244, 368, 488]) {
    drawBeam(vx, 0, 24, 512);
  }

  // Authentic St. Andrew / diagonal fachwerk braces
  const drawDiag = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = beamColor;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    bctx.strokeStyle = '#ececec';
    bctx.lineWidth = 20;
    bctx.beginPath();
    bctx.moveTo(x1, y1);
    bctx.lineTo(x2, y2);
    bctx.stroke();
  };
  drawDiag(16, 246, 126, 22);
  drawDiag(496, 246, 382, 22);
  drawDiag(132, 492, 250, 258);
  drawDiag(380, 492, 260, 258);

  return {
    map: finalizeTexture(c, 1, 1, true, maxAniso),
    bump: finalizeTexture(bc, 1, 1, false, maxAniso),
  };
}

function createThatchTexture(
  baseHex: string,
  lumBase: number,
  mossTint: number,
  maxAniso: number,
  seedNum: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(seedNum);
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#505050';
  bctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 16; row++) {
    const y0 = row * (512 / 16);
    ctx.fillStyle = 'rgba(22, 16, 8, 0.42)';
    ctx.fillRect(0, y0, 512, 5);
    for (let i = 0; i < 320; i++) {
      const rx = rand() * 512;
      const len = 24 + rand() * 22;
      const lum = lumBase + rand() * 54;
      const r = THREE.MathUtils.clamp(Math.floor(lum + 14 - mossTint * 18), 28, 220);
      const g = THREE.MathUtils.clamp(Math.floor(lum + mossTint * 8), 28, 220);
      const b = THREE.MathUtils.clamp(Math.floor(lum * 0.56 - mossTint * 4), 18, 175);
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.lineWidth = 1.8 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, y0);
      ctx.lineTo(rx + (rand() - 0.5) * 6, y0 + len);
      ctx.stroke();

      const bv = Math.floor(140 + rand() * 100);
      bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.moveTo(rx, y0);
      bctx.lineTo(rx, y0 + len);
      bctx.stroke();
    }
  }
  return {
    map: finalizeTexture(c, 2, 2, true, maxAniso),
    bump: finalizeTexture(bc, 2, 2, false, maxAniso),
  };
}

function createShingleTexture(
  baseRgb: [number, number, number],
  maxAniso: number,
  seedNum: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(seedNum);
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = `rgb(${Math.max(10, baseRgb[0] - 28)}, ${Math.max(10, baseRgb[1] - 26)}, ${Math.max(10, baseRgb[2] - 24)})`;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#252525';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 14;
  const cols = 10;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const jitter = Math.floor((rand() - 0.5) * 32);
      const moss = rand() > 0.88 ? 14 : 0;
      ctx.fillStyle = `rgb(${THREE.MathUtils.clamp(baseRgb[0] + jitter - moss * 0.5, 18, 235)}, ${THREE.MathUtils.clamp(baseRgb[1] + jitter + moss, 18, 235)}, ${THREE.MathUtils.clamp(baseRgb[2] + jitter - moss * 0.4, 18, 235)})`;
      const sx = k * cw + off + 2;
      const sy = r * rh + 2;
      ctx.fillRect(sx, sy, cw - 4, rh - 3);
      // Wood shake vertical grain line
      ctx.fillStyle = 'rgba(20,12,6,0.18)';
      ctx.fillRect(sx + cw * 0.4, sy + 2, 2, rh - 6);
      // Deep overlap lip shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(sx, sy + rh - 7, cw - 4, 5);
      ctx.fillStyle = 'rgba(255,235,205,0.08)';
      ctx.fillRect(sx, sy, cw - 4, 3);

      const bv = Math.floor(175 + rand() * 55);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(sx + 1, sy + 1, cw - 6, rh - 7);
    }
  }
  return {
    map: finalizeTexture(c, 2, 2, true, maxAniso),
    bump: finalizeTexture(bc, 2, 2, false, maxAniso),
  };
}

function createWoodTexture(baseHex: string, darkHex: string, maxAniso: number, seedNum: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(seedNum);
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Horizontal plank seams
  const planks = 6;
  for (let p = 0; p < planks; p++) {
    const py = (p / planks) * 512;
    ctx.fillStyle = 'rgba(18,10,6,0.42)';
    ctx.fillRect(0, py, 512, 3);
    bctx.fillStyle = '#262626';
    bctx.fillRect(0, py, 512, 4);
  }
  ctx.strokeStyle = darkHex;
  bctx.strokeStyle = '#525252';
  for (let i = 0; i < 150; i++) {
    const a = 0.14 + rand() * 0.24;
    ctx.globalAlpha = a;
    ctx.lineWidth = 1 + rand() * 3.5;
    const y = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + (rand() - 0.5) * 18, 340, y + (rand() - 0.5) * 18, 512, y);
    ctx.stroke();

    bctx.globalAlpha = 0.3;
    bctx.lineWidth = 1.5;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(512, y + (rand() - 0.5) * 6);
    bctx.stroke();
  }
  ctx.globalAlpha = 1;
  bctx.globalAlpha = 1;
  return {
    map: finalizeTexture(c, 1, 1, true, maxAniso),
    bump: finalizeTexture(bc, 1, 1, false, maxAniso),
  };
}

function createBarkTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(404);
  const [c, ctx] = makeCanvas(256, 512);
  const [bc, bctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#3d2e20';
  ctx.fillRect(0, 0, 256, 512);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 240; i++) {
    const x = rand() * 256;
    const w = 2 + rand() * 8;
    const tone = 42 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${tone + 14}, ${tone + 4}, ${tone - 6})`;
    ctx.fillRect(x, 0, w, 512);
    const bv = 100 + Math.floor(rand() * 120);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, 0, w, 512);
  }
  // Dark vertical fissures
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = 'rgba(18,12,8,0.6)';
    ctx.lineWidth = 1.5 + rand() * 2.5;
    const x = rand() * 256;
    const y0 = rand() * 420;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (rand() - 0.5) * 14, y0 + 60 + rand() * 90);
    ctx.stroke();
  }
  return {
    map: finalizeTexture(c, 1, 2, true, maxAniso),
    bump: finalizeTexture(bc, 1, 2, false, maxAniso),
  };
}

// Crisp alpha-tested broadleaf cluster card texture for realistic multi-layer Oak/Beech canopies
function createLeafClusterTexture(maxAniso: number): THREE.CanvasTexture {
  const rand = seeded(555);
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Dark inner occlusion twig core
  ctx.strokeStyle = '#332418';
  ctx.lineWidth = 5;
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + rand() * 0.4;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 72, 128 + Math.sin(a) * 72);
    ctx.stroke();
  }

  // Dense overlapping serrated leaf silhouettes (stays neutral-tinted so instanceColor controls season!)
  for (let i = 0; i < 190; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 98;
    const lx = 128 + Math.cos(ang) * rad;
    const ly = 128 + Math.sin(ang) * rad;
    const shade = 110 + Math.floor((1 - rad / 110) * 35 + rand() * 95);
    ctx.fillStyle = `rgb(${Math.floor(shade * 0.88)}, ${Math.min(255, shade + 10)}, ${Math.floor(shade * 0.72)})`;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 + rand() * 14, 8 + rand() * 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return finalizeTexture(c, 1, 1, true, maxAniso, true);
}

// Crisp alpha-tested conifer needle bough texture
function createPineBoughTexture(maxAniso: number): THREE.CanvasTexture {
  const rand = seeded(666);
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const len = 84 + rand() * 34;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(ang);
    // Needle sprigs radiating along branch
    for (let d = 14; d < len; d += 5) {
      const spread = (1 - d / (len + 18)) * 30 + 6;
      const lum = 105 + Math.floor((d / len) * 90 + rand() * 45);
      ctx.strokeStyle = `rgb(${Math.floor(lum * 0.78)}, ${Math.min(255, lum + 12)}, ${Math.floor(lum * 0.82)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + 10, spread);
      ctx.moveTo(d, 0);
      ctx.lineTo(d + 10, -spread);
      ctx.stroke();
    }
    ctx.restore();
  }
  return finalizeTexture(c, 1, 1, true, maxAniso, true);
}

// Crisp alpha-tested fern / bramble / jungle undergrowth tuft texture
function createUndergrowthTexture(maxAniso: number): THREE.CanvasTexture {
  const rand = seeded(777);
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Tall wild grass & arching fern fronds emerging from bottom center
  for (let i = 0; i < 42; i++) {
    const startX = 64 + rand() * 128;
    const curve = (startX - 128) * 1.45 + (rand() - 0.5) * 60;
    const h = 110 + rand() * 130;
    const lum = 110 + Math.floor(rand() * 100);
    ctx.strokeStyle = `rgb(${Math.floor(lum * 0.82)}, ${Math.min(255, lum + 16)}, ${Math.floor(lum * 0.62)})`;
    ctx.lineWidth = 5 + rand() * 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, 256);
    ctx.quadraticCurveTo(startX + curve * 0.4, 256 - h * 0.55, startX + curve, 256 - h);
    ctx.stroke();
  }
  // Tiny leaf dots for lush bramble feel
  for (let i = 0; i < 45; i++) {
    const lx = 38 + rand() * 180;
    const ly = 70 + rand() * 165;
    const lum = 135 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgb(${Math.floor(lum * 0.86)}, ${Math.min(255, lum + 14)}, ${Math.floor(lum * 0.58)})`;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 8 + rand() * 7, 5 + rand() * 5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, 1, 1, true, maxAniso, true);
}

function createGrassNoiseTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(808);
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c8cbb8';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle organic earth/moss blotches
  for (let i = 0; i < 240; i++) {
    const shade = 165 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade - 12}, 0.25)`;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 16 + rand() * 28, 12 + rand() * 24, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine meadow blade speckle
  for (let i = 0; i < 4200; i++) {
    const shade = 155 + Math.floor(rand() * 92);
    ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade - 10})`;
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillRect(x, y, 2 + rand() * 3, 4 + rand() * 7);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(x, y, 3, 4);
  }
  return {
    map: finalizeTexture(c, 26, 26, true, maxAniso),
    bump: finalizeTexture(bc, 26, 26, false, maxAniso),
  };
}

function createSoilTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rand = seeded(909);
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#473322';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#383838';
  bctx.fillRect(0, 0, 256, 256);

  for (let r = 0; r < 14; r++) {
    const y = (r / 14) * 256;
    ctx.fillStyle = '#2d1e12';
    ctx.fillRect(0, y, 256, 7);
    ctx.fillStyle = '#5c412b';
    ctx.fillRect(0, y + 7, 256, 8);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y, 256, 8);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y + 8, 256, 8);
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(20,12,6,0.28)' : 'rgba(130,104,76,0.22)';
    ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 4, 2 + rand() * 3);
  }
  return {
    map: finalizeTexture(c, 1, 1, true, maxAniso),
    bump: finalizeTexture(bc, 1, 1, false, maxAniso),
  };
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures: THREE.Texture[] = [];

  const stoneSet = createStoneTexture(maxAniso);
  const tudorSet = createTudorTexture('#d6cbb6', 'rgba(232,222,202,0.4)', '#382718', maxAniso, 201);
  const tudorOchreSet = createTudorTexture('#c8ad74', 'rgba(218,192,126,0.42)', '#3c2918', maxAniso, 202);
  const thatchSet = createThatchTexture('#7e6840', 102, 0.35, maxAniso, 301);
  const mossyThatchSet = createThatchTexture('#5a5842', 82, 0.9, maxAniso, 302);
  const woodShingleSet = createShingleTexture([122, 76, 46], maxAniso, 303);
  const slateSet = createShingleTexture([66, 75, 84], maxAniso, 304);
  const terraSet = createShingleTexture([132, 74, 48], maxAniso, 305);
  const apothSet = createShingleTexture([68, 94, 72], maxAniso, 306);
  const weaverSet = createShingleTexture([92, 74, 94], maxAniso, 307);
  const woodSet = createWoodTexture('#725236', '#332212', maxAniso, 401);
  const darkWoodSet = createWoodTexture('#42301f', '#1c120a', maxAniso, 402);
  const barkSet = createBarkTexture(maxAniso);
  const grassSet = createGrassNoiseTexture(maxAniso);
  const soilSet = createSoilTexture(maxAniso);
  const leafTex = createLeafClusterTexture(maxAniso);
  const pineTex = createPineBoughTexture(maxAniso);
  const undergrowthTex = createUndergrowthTexture(maxAniso);

  textures.push(
    stoneSet.map, stoneSet.bump,
    tudorSet.map, tudorSet.bump,
    tudorOchreSet.map, tudorOchreSet.bump,
    thatchSet.map, thatchSet.bump,
    mossyThatchSet.map, mossyThatchSet.bump,
    woodShingleSet.map, woodShingleSet.bump,
    slateSet.map, slateSet.bump,
    terraSet.map, terraSet.bump,
    apothSet.map, apothSet.bump,
    weaverSet.map, weaverSet.bump,
    woodSet.map, woodSet.bump,
    darkWoodSet.map, darkWoodSet.bump,
    barkSet.map, barkSet.bump,
    grassSet.map, grassSet.bump,
    soilSet.map, soilSet.bump,
    leafTex, pineTex, undergrowthTex
  );

  const stone = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bump,
    bumpScale: 0.14,
    roughness: 0.9,
    metalness: 0.03,
  });

  const darkStone = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bump,
    bumpScale: 0.15,
    color: 0xa29d93,
    roughness: 0.94,
    metalness: 0.04,
  });

  const plaster = new THREE.MeshStandardMaterial({
    color: 0xd8cbb2,
    roughness: 0.92,
    metalness: 0.0,
  });

  const tudorWall = new THREE.MeshStandardMaterial({
    map: tudorSet.map,
    bumpMap: tudorSet.bump,
    bumpScale: 0.1,
    roughness: 0.88,
    metalness: 0.02,
  });

  const tudorOchre = new THREE.MeshStandardMaterial({
    map: tudorOchreSet.map,
    bumpMap: tudorOchreSet.bump,
    bumpScale: 0.11,
    roughness: 0.88,
    metalness: 0.02,
  });

  const timber = new THREE.MeshStandardMaterial({
    map: woodSet.map,
    bumpMap: woodSet.bump,
    bumpScale: 0.07,
    roughness: 0.84,
    metalness: 0.03,
  });

  const darkTimber = new THREE.MeshStandardMaterial({
    map: darkWoodSet.map,
    bumpMap: darkWoodSet.bump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.04,
  });

  const bark = new THREE.MeshStandardMaterial({
    map: barkSet.map,
    bumpMap: barkSet.bump,
    bumpScale: 0.16,
    roughness: 0.96,
    metalness: 0.0,
  });

  const thatch = new THREE.MeshStandardMaterial({
    map: thatchSet.map,
    bumpMap: thatchSet.bump,
    bumpScale: 0.18,
    roughness: 0.96,
    metalness: 0.0,
  });

  const mossyThatch = new THREE.MeshStandardMaterial({
    map: mossyThatchSet.map,
    bumpMap: mossyThatchSet.bump,
    bumpScale: 0.18,
    roughness: 0.97,
    metalness: 0.0,
  });

  const woodShingle = new THREE.MeshStandardMaterial({
    map: woodShingleSet.map,
    bumpMap: woodShingleSet.bump,
    bumpScale: 0.14,
    roughness: 0.86,
    metalness: 0.03,
  });

  const slate = new THREE.MeshStandardMaterial({
    map: slateSet.map,
    bumpMap: slateSet.bump,
    bumpScale: 0.11,
    roughness: 0.65,
    metalness: 0.14,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    map: terraSet.map,
    bumpMap: terraSet.bump,
    bumpScale: 0.12,
    roughness: 0.8,
    metalness: 0.04,
  });

  const apothecaryRoof = new THREE.MeshStandardMaterial({
    map: apothSet.map,
    bumpMap: apothSet.bump,
    bumpScale: 0.11,
    roughness: 0.8,
    metalness: 0.04,
  });

  const weaverRoof = new THREE.MeshStandardMaterial({
    map: weaverSet.map,
    bumpMap: weaverSet.bump,
    bumpScale: 0.11,
    roughness: 0.8,
    metalness: 0.04,
  });

  const iron = new THREE.MeshStandardMaterial({
    color: 0x303338,
    roughness: 0.42,
    metalness: 0.84,
  });

  const steel = new THREE.MeshStandardMaterial({
    color: 0xbac2cb,
    roughness: 0.24,
    metalness: 0.92,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd1a24e,
    roughness: 0.28,
    metalness: 0.88,
  });

  const soil = new THREE.MeshStandardMaterial({
    map: soilSet.map,
    bumpMap: soilSet.bump,
    bumpScale: 0.16,
    roughness: 0.98,
    metalness: 0.0,
  });

  const windowLit = new THREE.MeshStandardMaterial({
    color: 0xffdf9a,
    emissive: 0xffa634,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.1,
  });

  const windowDay = new THREE.MeshStandardMaterial({
    color: 0x2a3138,
    emissive: 0xff9f32,
    emissiveIntensity: 0.06,
    roughness: 0.2,
    metalness: 0.55,
  });

  const bannerRed = new THREE.MeshStandardMaterial({
    color: 0x8a2c25,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });

  const clothCream = new THREE.MeshStandardMaterial({
    color: 0xe6dac2,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });

  const clothSage = new THREE.MeshStandardMaterial({
    color: 0x4f6b49,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });

  const water = new THREE.MeshStandardMaterial({
    color: 0x285f70,
    roughness: 0.1,
    metalness: 0.42,
    transparent: true,
    opacity: 0.84,
  });

  const grassGround = new THREE.MeshStandardMaterial({
    map: grassSet.map,
    bumpMap: grassSet.bump,
    bumpScale: 0.08,
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
  });

  const snowCap = new THREE.MeshStandardMaterial({
    color: 0xe3ecf2,
    roughness: 0.74,
    metalness: 0.02,
  });

  const cobble = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bump,
    bumpScale: 0.12,
    color: 0xb0a591,
    roughness: 0.9,
    metalness: 0.02,
  });

  const brick = new THREE.MeshStandardMaterial({
    color: 0x804433,
    roughness: 0.92,
    metalness: 0.02,
  });

  const hay = new THREE.MeshStandardMaterial({
    color: 0xb89c52,
    roughness: 0.96,
    metalness: 0.0,
  });

  const rope = new THREE.MeshStandardMaterial({
    color: 0x8c7550,
    roughness: 0.95,
    metalness: 0.0,
  });

  // Realistic double-sided alpha-tested foliage materials
  const leafCluster = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0.0,
  });

  const pineBough = new THREE.MeshStandardMaterial({
    map: pineTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
  });

  const undergrowth = new THREE.MeshStandardMaterial({
    map: undergrowthTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.94,
    metalness: 0.0,
  });

  const allMats = [
    stone, darkStone, plaster, tudorWall, tudorOchre, timber, darkTimber, bark,
    thatch, mossyThatch, woodShingle, slate, terracotta, apothecaryRoof, weaverRoof,
    iron, steel, brass, soil, windowLit, windowDay, bannerRed, clothCream, clothSage,
    water, grassGround, snowCap, cobble, brick, hay, rope, leafCluster, pineBough, undergrowth,
  ];

  const updateSeasonAndTime = (season: Season, isNight: boolean) => {
    windowDay.emissiveIntensity = isNight ? 1.85 : 0.06;
    windowDay.color.setHex(isNight ? 0xffcb70 : 0x262f38);
    if (season === 'Winter') {
      water.color.setHex(0x88adc2);
      water.roughness = 0.28;
    } else {
      water.color.setHex(0x285f70);
      water.roughness = 0.1;
    }
  };

  const dispose = () => {
    textures.forEach((t) => t.dispose());
    allMats.forEach((m) => m.dispose());
  };

  return {
    stone, darkStone, plaster, tudorWall, tudorOchre, timber, darkTimber, bark,
    thatch, mossyThatch, woodShingle, slate, terracotta, apothecaryRoof, weaverRoof,
    iron, steel, brass, soil, windowLit, windowDay, bannerRed, clothCream, clothSage,
    water, grassGround, snowCap, cobble, brick, hay, rope, leafCluster, pineBough, undergrowth,
    textures,
    updateSeasonAndTime,
    dispose,
  };
}
