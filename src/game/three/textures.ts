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
  // Base gentle valley undulation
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

  // Carve winding river creek bed (except flatten under the stone bridge)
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

function finalizeTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor: boolean, maxAniso: number) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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
  timber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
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
  textures: THREE.Texture[];
  updateSeasonAndTime: (season: Season, isNight: boolean) => void;
  dispose: () => void;
}

function createStoneTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b8378';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let x = -32; x < 288; x += 64) {
      const w = 58 + ((r * 13 + x) % 10);
      const tone = 152 + Math.floor(Math.sin(r * 3.1 + x * 0.2) * 18) + (Math.random() - 0.5) * 20;
      const warm = Math.floor(tone * 0.06);
      ctx.fillStyle = `rgb(${tone + warm}, ${tone}, ${tone - warm})`;
      ctx.fillRect(x + offset + 2, r * rowH + 2, w - 4, rowH - 4);
      // Subtle speckle
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,240,0.08)' : 'rgba(30,24,20,0.12)';
        ctx.fillRect(x + offset + 4 + Math.random() * (w - 8), r * rowH + 4 + Math.random() * (rowH - 8), 3, 2);
      }
      bctx.fillStyle = `rgb(${180 + Math.random() * 40},${180 + Math.random() * 40},${180 + Math.random() * 40})`;
      bctx.fillRect(x + offset + 3, r * rowH + 3, w - 6, rowH - 6);
    }
  }
  return {
    map: finalizeTexture(c, 2, 2, true, maxAniso),
    bump: finalizeTexture(bc, 2, 2, false, maxAniso),
  };
}

function createTudorTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  // Warm wattle-and-daub plaster
  ctx.fillStyle = '#ddd0b7';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,232,0.12)' : 'rgba(130,110,82,0.10)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 8, 4 + Math.random() * 6);
  }
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);

  // Dark oak framing beams
  const beam = '#4a321f';
  ctx.fillStyle = beam;
  bctx.fillStyle = '#e5e5e5';
  const drawBeam = (x: number, y: number, w: number, h: number) => {
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,220,170,0.08)';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = beam;
    bctx.fillRect(x, y, w, h);
  };
  drawBeam(0, 0, 256, 16);
  drawBeam(0, 120, 256, 14);
  drawBeam(0, 240, 256, 16);
  drawBeam(0, 0, 16, 256);
  drawBeam(120, 0, 16, 256);
  drawBeam(240, 0, 16, 256);

  // Diagonal braces
  ctx.strokeStyle = beam;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(14, 120);
  ctx.lineTo(122, 14);
  ctx.moveTo(242, 120);
  ctx.lineTo(134, 14);
  ctx.moveTo(14, 240);
  ctx.lineTo(122, 134);
  ctx.moveTo(242, 240);
  ctx.lineTo(134, 134);
  ctx.stroke();

  bctx.strokeStyle = '#e5e5e5';
  bctx.lineWidth = 11;
  bctx.beginPath();
  bctx.moveTo(14, 120);
  bctx.lineTo(122, 14);
  bctx.moveTo(242, 120);
  bctx.lineTo(134, 14);
  bctx.moveTo(14, 240);
  bctx.lineTo(122, 134);
  bctx.moveTo(242, 240);
  bctx.lineTo(134, 134);
  bctx.stroke();

  return {
    map: finalizeTexture(c, 1, 1, true, maxAniso),
    bump: finalizeTexture(bc, 1, 1, false, maxAniso),
  };
}

function createThatchTexture(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9a7a42';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 12; row++) {
    const y0 = row * (256 / 12);
    ctx.fillStyle = 'rgba(42, 30, 12, 0.28)';
    ctx.fillRect(0, y0, 256, 3);
    for (let i = 0; i < 160; i++) {
      const rx = Math.random() * 256;
      const len = 14 + Math.random() * 14;
      const lum = 132 + Math.random() * 58;
      ctx.strokeStyle = `rgb(${lum + 22}, ${lum}, ${Math.floor(lum * 0.45)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx, y0);
      ctx.lineTo(rx + (Math.random() - 0.5) * 4, y0 + len);
      ctx.stroke();

      bctx.strokeStyle = `rgb(${150 + Math.random() * 80},${150 + Math.random() * 80},${150 + Math.random() * 80})`;
      bctx.lineWidth = 1.6;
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
  maxAniso: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = `rgb(${baseRgb[0] - 20}, ${baseRgb[1] - 20}, ${baseRgb[2] - 20})`;
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, 256, 256);

  const rows = 10;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const jitter = Math.floor((Math.random() - 0.5) * 24);
      ctx.fillStyle = `rgb(${THREE.MathUtils.clamp(baseRgb[0] + jitter, 20, 240)}, ${THREE.MathUtils.clamp(baseRgb[1] + jitter, 20, 240)}, ${THREE.MathUtils.clamp(baseRgb[2] + jitter, 20, 240)})`;
      ctx.fillRect(k * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(k * cw + off + 1, r * rh + rh - 3, cw - 2, 3);
      bctx.fillStyle = '#cfcfcf';
      bctx.fillRect(k * cw + off + 2, r * rh + 2, cw - 4, rh - 5);
    }
  }
  return {
    map: finalizeTexture(c, 2, 2, true, maxAniso),
    bump: finalizeTexture(bc, 2, 2, false, maxAniso),
  };
}

function createWoodTexture(baseHex: string, darkHex: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = darkHex;
  for (let i = 0; i < 65; i++) {
    ctx.globalAlpha = 0.16 + Math.random() * 0.22;
    ctx.lineWidth = 1 + Math.random() * 3;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (Math.random() - 0.5) * 14, 170, y + (Math.random() - 0.5) * 14, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(c, 1, 1, true, maxAniso);
}

function createGrassNoiseTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d4d8cf';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const shade = 180 + Math.floor(Math.random() * 70);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade - 4})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 5);
  }
  return finalizeTexture(c, 22, 22, true, maxAniso);
}

function createSoilTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5a3f28';
  ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 14; r++) {
    const y = (r / 14) * 256;
    ctx.fillStyle = '#3f2b1a';
    ctx.fillRect(0, y, 256, 6);
    ctx.fillStyle = '#6e4e33';
    ctx.fillRect(0, y + 6, 256, 6);
  }
  return finalizeTexture(c, 1, 1, true, maxAniso);
}

export function createMaterialLibrary(renderer: THREE.WebGLRenderer): MaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures: THREE.Texture[] = [];

  const stoneSet = createStoneTexture(maxAniso);
  const tudorSet = createTudorTexture(maxAniso);
  const thatchSet = createThatchTexture(maxAniso);
  const slateSet = createShingleTexture([78, 92, 106], maxAniso);
  const terraSet = createShingleTexture([148, 78, 56], maxAniso);
  const apothSet = createShingleTexture([72, 108, 82], maxAniso);
  const weaverSet = createShingleTexture([114, 82, 108], maxAniso);
  const woodMap = createWoodTexture('#7c5636', '#422b18', maxAniso);
  const darkWoodMap = createWoodTexture('#4c3420', '#24160b', maxAniso);
  const grassNoise = createGrassNoiseTexture(maxAniso);
  const soilMap = createSoilTexture(maxAniso);

  textures.push(
    stoneSet.map, stoneSet.bump, tudorSet.map, tudorSet.bump, thatchSet.map, thatchSet.bump,
    slateSet.map, slateSet.bump, terraSet.map, terraSet.bump, apothSet.map, apothSet.bump,
    weaverSet.map, weaverSet.bump, woodMap, darkWoodMap, grassNoise, soilMap
  );

  const stone = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.04,
  });

  const darkStone = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    bumpMap: stoneSet.bump,
    bumpScale: 0.09,
    color: 0xbcb6ac,
    roughness: 0.92,
    metalness: 0.05,
  });

  const plaster = new THREE.MeshStandardMaterial({
    color: 0xe0d3ba,
    roughness: 0.9,
    metalness: 0.0,
  });

  const tudorWall = new THREE.MeshStandardMaterial({
    map: tudorSet.map,
    bumpMap: tudorSet.bump,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.02,
  });

  const timber = new THREE.MeshStandardMaterial({
    map: woodMap,
    roughness: 0.82,
    metalness: 0.04,
  });

  const darkTimber = new THREE.MeshStandardMaterial({
    map: darkWoodMap,
    roughness: 0.88,
    metalness: 0.05,
  });

  const thatch = new THREE.MeshStandardMaterial({
    map: thatchSet.map,
    bumpMap: thatchSet.bump,
    bumpScale: 0.14,
    roughness: 0.95,
    metalness: 0.0,
  });

  const slate = new THREE.MeshStandardMaterial({
    map: slateSet.map,
    bumpMap: slateSet.bump,
    bumpScale: 0.09,
    roughness: 0.62,
    metalness: 0.14,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    map: terraSet.map,
    bumpMap: terraSet.bump,
    bumpScale: 0.1,
    roughness: 0.78,
    metalness: 0.05,
  });

  const apothecaryRoof = new THREE.MeshStandardMaterial({
    map: apothSet.map,
    bumpMap: apothSet.bump,
    bumpScale: 0.09,
    roughness: 0.76,
    metalness: 0.05,
  });

  const weaverRoof = new THREE.MeshStandardMaterial({
    map: weaverSet.map,
    bumpMap: weaverSet.bump,
    bumpScale: 0.09,
    roughness: 0.78,
    metalness: 0.05,
  });

  const iron = new THREE.MeshStandardMaterial({
    color: 0x383b40,
    roughness: 0.42,
    metalness: 0.82,
  });

  const steel = new THREE.MeshStandardMaterial({
    color: 0xc2c9d1,
    roughness: 0.24,
    metalness: 0.92,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd4a24c,
    roughness: 0.28,
    metalness: 0.88,
  });

  const soil = new THREE.MeshStandardMaterial({
    map: soilMap,
    roughness: 0.96,
    metalness: 0.0,
  });

  const windowLit = new THREE.MeshStandardMaterial({
    color: 0xffe09c,
    emissive: 0xffa838,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.1,
  });

  const windowDay = new THREE.MeshStandardMaterial({
    color: 0x45505c,
    emissive: 0xffa236,
    emissiveIntensity: 0.08,
    roughness: 0.18,
    metalness: 0.55,
  });

  const bannerRed = new THREE.MeshStandardMaterial({
    color: 0x9b2d26,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  const clothCream = new THREE.MeshStandardMaterial({
    color: 0xeee2ca,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  const clothSage = new THREE.MeshStandardMaterial({
    color: 0x5d7e58,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  const water = new THREE.MeshStandardMaterial({
    color: 0x2e6f84,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.86,
  });

  const grassGround = new THREE.MeshStandardMaterial({
    map: grassNoise,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
  });

  const snowCap = new THREE.MeshStandardMaterial({
    color: 0xe6eef4,
    roughness: 0.72,
    metalness: 0.02,
  });

  const cobble = new THREE.MeshStandardMaterial({
    map: stoneSet.map,
    color: 0xc2b8a3,
    roughness: 0.86,
    metalness: 0.02,
  });

  const brick = new THREE.MeshStandardMaterial({
    color: 0x8f4a37,
    roughness: 0.9,
    metalness: 0.02,
  });

  const hay = new THREE.MeshStandardMaterial({
    color: 0xc8a956,
    roughness: 0.95,
    metalness: 0.0,
  });

  const rope = new THREE.MeshStandardMaterial({
    color: 0x9e845c,
    roughness: 0.95,
    metalness: 0.0,
  });

  const allMats = [
    stone, darkStone, plaster, tudorWall, timber, darkTimber, thatch, slate, terracotta,
    apothecaryRoof, weaverRoof, iron, steel, brass, soil, windowLit, windowDay, bannerRed,
    clothCream, clothSage, water, grassGround, snowCap, cobble, brick, hay, rope,
  ];

  const updateSeasonAndTime = (season: Season, isNight: boolean) => {
    windowDay.emissiveIntensity = isNight ? 1.85 : 0.1;
    windowDay.color.setHex(isNight ? 0xffcb70 : 0x3b4856);
    if (season === 'Winter') {
      water.color.setHex(0x88b0c4);
      water.roughness = 0.28;
    } else {
      water.color.setHex(0x2e6f84);
      water.roughness = 0.12;
    }
  };

  const dispose = () => {
    textures.forEach((t) => t.dispose());
    allMats.forEach((m) => m.dispose());
  };

  return {
    stone, darkStone, plaster, tudorWall, timber, darkTimber, thatch, slate, terracotta,
    apothecaryRoof, weaverRoof, iron, steel, brass, soil, windowLit, windowDay, bannerRed,
    clothCream, clothSage, water, grassGround, snowCap, cobble, brick, hay, rope,
    textures,
    updateSeasonAndTime,
    dispose,
  };
}
