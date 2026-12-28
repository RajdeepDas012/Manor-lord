import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { constructBuilding, tickSimulation } from '../simulation';
import { soundEngine } from '../audio';
import { Season, WorldState } from '../types';
import {
  buildBuildingMesh,
  buildCaravanWagon,
  BuildingRig,
  buildOxMesh,
  buildRaiderRig,
  buildSheepMesh,
  buildVillagerRig,
  RaiderRig,
  VillagerRig,
} from './models';
import {
  BRIDGE_Z,
  createMaterialLibrary,
  groundHeightAt,
  MaterialLibrary,
  RIVER_HALF_WIDTH,
  riverCenterX,
  simToWorld,
  WATER_LEVEL,
} from './textures';

export interface SpeechOverlayItem {
  id: string;
  text: string;
  x: number;
  y: number;
}

export interface EngineCallbacks {
  onSelectVillager: (id: string | null) => void;
  onBuildResult: (ok: boolean, reason?: string) => void;
  onUiTick: () => void;
  onSpeechUpdate: (items: SpeechOverlayItem[]) => void;
}

// Pre-allocated scratch math helpers (zero GC in render loop)
const _v3 = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _ndc = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class VillageEngine3D {
  private container: HTMLElement;
  private worldRef: { current: WorldState };
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private mats: MaterialLibrary;
  private raycaster = new THREE.Raycaster();

  // Lights & sky
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private lampLights: THREE.PointLight[] = [];
  private fog: THREE.FogExp2;

  // Dynamic world groups
  private terrainMesh!: THREE.Mesh;
  private terrainSeason: Season | null = null;
  private waterMesh!: THREE.Mesh;
  private pineCanopy!: THREE.InstancedMesh;
  private oakCanopy!: THREE.InstancedMesh;
  private undergrowthMesh!: THREE.InstancedMesh;
  private oakCardMeta: { treeIdx: number; shade: number }[] = [];
  private pineCardMeta: { treeIdx: number; shade: number }[] = [];
  private undergrowthSeeds: number[] = [];

  private villagerRigs = new Map<string, VillagerRig>();
  private raiderRigs = new Map<string, RaiderRig>();
  private buildingRigs = new Map<string, BuildingRig>();
  private plotMarkers = new Map<string, THREE.Mesh>();
  private gravesGroup = new THREE.Group();
  private renderedGraveCount = 0;
  private livestockGroup = new THREE.Group();
  private oxMeshes: THREE.Group[] = [];
  private sheepMeshes: THREE.Group[] = [];

  // Smoke & weather particles
  private smokeGroup = new THREE.Group();
  private smokePuffs: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; age: number; maxAge: number }[] = [];
  private smokeGeo = new THREE.SphereGeometry(0.28, 7, 7);
  private smokeMat = new THREE.MeshBasicMaterial({ color: 0xe6ddd0, transparent: true, opacity: 0.36, depthWrite: false });
  private weatherPoints!: THREE.Points;
  private weatherGeo!: THREE.BufferGeometry;
  private weatherPositions!: Float32Array;
  private weatherMat!: THREE.PointsMaterial;
  private currentWeatherMode: 'none' | 'rain' | 'snow' = 'none';

  // Rich town ambiance: fluttering market flags, soaring birds & bouncing physics debris
  private townFlags: THREE.Mesh[] = [];
  private birds: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; radius: number; height: number; speed: number; angle: number; centerX: number; centerZ: number }[] = [];
  private debrisGroup = new THREE.Group();
  private debrisChips: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; rx: number; rz: number; age: number; maxAge: number }[] = [];
  private chipGeo = new THREE.BoxGeometry(0.18, 0.08, 0.14);
  private chipMat = new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.9 });
  private caravanGroup!: THREE.Group;

  // Camera smooth focus transition
  private cameraGoalTarget: THREE.Vector3 | null = null;
  private cameraGoalPos: THREE.Vector3 | null = null;
  private keysHeld = new Set<string>();
  private pointerDownPos = { x: 0, y: 0 };

  // Timing & pacing
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private uiAccum = 0;
  private speechAccum = 0;
  private lastSeasonApplied: Season | null = null;
  private hoverPlotId: string | null = null;

  constructor(container: HTMLElement, worldRef: { current: WorldState }, callbacks: EngineCallbacks) {
    this.container = container;
    this.worldRef = worldRef;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbad0e0);
    this.fog = new THREE.FogExp2(0xbad0e0, 0.0044);
    this.scene.fog = this.fog;

    // Mandatory Studio RoomEnvironment for crisp PBR metallic sheen
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.mats = createMaterialLibrary(this.renderer);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.4, 340);
    this.camera.position.set(16, 36, 56);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(6, 0.6, 1);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 95;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.addEventListener('start', () => {
      this.cameraGoalTarget = null;
      this.cameraGoalPos = null;
    });

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xaad0ee, 0x5c533c, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 2.35);
    this.sunLight.position.set(42, 62, 34);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 175;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x88b4e0, 0.55);
    this.rimLight.position.set(-45, 28, -42);
    this.scene.add(this.rimLight);

    // Build static & semi-static 3D world scenery
    this.buildTerrain();
    this.buildRiverAndBridge();
    this.buildVillageProps();
    this.buildForests();
    this.buildBirds();
    this.buildPlotMarkers();
    this.buildWeatherSystem();
    this.scene.add(this.gravesGroup);
    this.scene.add(this.smokeGroup);
    this.scene.add(this.debrisGroup);
    for (let i = 0; i < 4; i++) {
      const ox = buildOxMesh(this.mats);
      ox.visible = false;
      this.livestockGroup.add(ox);
      this.oxMeshes.push(ox);
    }
    for (let i = 0; i < 8; i++) {
      const sheep = buildSheepMesh();
      sheep.visible = false;
      this.livestockGroup.add(sheep);
      this.sheepMeshes.push(sheep);
    }
    this.scene.add(this.livestockGroup);

    // Travelling Merchant covered caravan wagon parked beside the square road
    this.caravanGroup = buildCaravanWagon(this.mats);
    const cvx = 1.6;
    const cvz = 4.6;
    this.caravanGroup.position.set(cvx, groundHeightAt(cvx, cvz), cvz);
    this.caravanGroup.rotation.y = -0.18;
    this.caravanGroup.visible = Boolean(this.worldRef.current.travellingMerchant?.active);
    this.scene.add(this.caravanGroup);

    // Sync initial entities
    this.syncWorldEntities(this.worldRef.current, 0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.scheduleNext();
  }

  private buildTerrain() {
    const geo = new THREE.PlaneGeometry(290, 290, 128, 128);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));
    }
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.terrainMesh = new THREE.Mesh(geo, this.mats.grassGround);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);
    this.paintTerrainForSeason(this.worldRef.current.season);
  }

  private paintTerrainForSeason(season: Season) {
    const pos = this.terrainMesh.geometry.attributes.position;
    const colAttr = this.terrainMesh.geometry.attributes.color as THREE.BufferAttribute;

    // Natural grounded European meadow palette (Manor Lords reference tones)
    const grassA = new THREE.Color(season === 'Winter' ? 0xd8e0e6 : season === 'Autumn' ? 0x7a703e : season === 'Summer' ? 0x617539 : 0x657b3c);
    const grassB = new THREE.Color(season === 'Winter' ? 0xc0cad2 : season === 'Autumn' ? 0x60582f : season === 'Summer' ? 0x4b5c2d : 0x4d612e);
    const roadCol = new THREE.Color(season === 'Winter' ? 0x8b867e : 0x8e795e);
    const cobbleCol = new THREE.Color(season === 'Winter' ? 0xaab0b3 : 0x998e7a);
    const sandCol = new THREE.Color(season === 'Winter' ? 0xcbd4db : 0x73674e);
    const hillRock = new THREE.Color(season === 'Winter' ? 0xc0cbd2 : 0x566148);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const mix = 0.5 + 0.5 * Math.sin(x * 0.14 + z * 0.11);
      _color.copy(grassA).lerp(grassB, mix * 0.65);

      // Rocky hilltops on distant horizon
      if (y > 6.5) {
        const ht = Math.min(1, (y - 6.5) / 10);
        _color.lerp(hillRock, ht * 0.65);
      }

      // Riverbank sand/gravel
      const rDist = Math.abs(x - riverCenterX(z));
      if (rDist < RIVER_HALF_WIDTH + 1.8) {
        const t = 1 - Math.max(0, rDist - (RIVER_HALF_WIDTH - 0.5)) / 2.3;
        _color.lerp(sandCol, Math.min(1, t));
      }

      // Main road cutting east-west across bridge
      const roadZ = BRIDGE_Z + Math.sin(x * 0.045) * 0.85;
      if (Math.abs(z - roadZ) < 1.9 && Math.abs(x) < 58) {
        _color.lerp(roadCol, 0.78);
      }

      // Branch lane climbing to manor & chapel
      const manorLine = Math.abs((x - 10) * 0.62 + (z - 1) * 0.78);
      if (x > 6 && x < 34 && z < 2 && z > -22 && manorLine < 1.7) {
        _color.lerp(roadCol, 0.72);
      }

      // Cobbled village green square
      const sqDist = Math.hypot(x - 8.5, z - 2.0);
      if (sqDist < 6.4) {
        _color.lerp(cobbleCol, Math.min(1, (6.4 - sqDist) / 1.8) * 0.88);
      }

      colAttr.setXYZ(i, _color.r, _color.g, _color.b);
    }
    colAttr.needsUpdate = true;
    this.terrainSeason = season;
  }

  private buildRiverAndBridge() {
    // Ribbon water mesh following the river curve
    const segs = 90;
    const width = RIVER_HALF_WIDTH * 2 + 1.2;
    const geo = new THREE.PlaneGeometry(width, 280, 8, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const z = pos.getZ(i);
      pos.setX(i, riverCenterX(z) + localX);
      pos.setY(i, WATER_LEVEL);
    }
    geo.computeVertexNormals();
    this.waterMesh = new THREE.Mesh(geo, this.mats.water);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Carved Stone Arch Bridge spanning the creek
    const bx = riverCenterX(BRIDGE_Z);
    const bridge = new THREE.Group();
    bridge.position.set(bx, WATER_LEVEL + 0.12, BRIDGE_Z);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.75, 4.6), this.mats.cobble);
    deck.position.y = 1.45;
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridge.add(deck);

    // Stone arch piers & abutments
    for (const px of [-4.5, 4.5]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.8, 4.7), this.mats.darkStone);
      pier.position.set(px, 0.2, 0);
      pier.castShadow = true;
      bridge.add(pier);
    }
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(3.45, 0.55, 8, 20, Math.PI),
      this.mats.stone
    );
    arch.position.set(0, -0.35, 1.9);
    bridge.add(arch);
    const archBack = arch.clone();
    archBack.position.z = -1.9;
    bridge.add(archBack);

    // Parapet walls & bollard posts
    for (const pz of [-2.1, 2.1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.85, 0.45), this.mats.stone);
      wall.position.set(0, 2.18, pz);
      wall.castShadow = true;
      bridge.add(wall);
      for (const px of [-5.1, 5.1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 0.75), this.mats.darkStone);
        cap.position.set(px, 2.32, pz);
        bridge.add(cap);
      }
    }
    this.scene.add(bridge);
  }

  private buildVillageProps() {
    // 1. Village stone well in the cobbled square center
    const wx = 8.5;
    const wz = 2.0;
    const wy = groundHeightAt(wx, wz);
    const well = new THREE.Group();
    well.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 1.0, 12), this.mats.stone);
    rim.position.y = 0.5;
    rim.castShadow = true;
    rim.receiveShadow = true;
    const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(0.92, 12), this.mats.water);
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 0.75;
    for (const px of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.5, 7), this.mats.darkTimber);
      post.position.set(px, 1.6, 0);
      post.castShadow = true;
      well.add(post);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.25, 4), this.mats.thatch);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.25;
    roof.castShadow = true;
    const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), this.mats.timber);
    winch.rotation.z = Math.PI / 2;
    winch.position.y = 2.1;
    well.add(rim, waterDisc, roof, winch);
    this.scene.add(well);

    // 2. Village wooden street lanterns with warm glow at night
    const lampCoords = [
      [13.5, 0.2], [3.2, 4.5], [14.5, 5.2], [23.0, -7.8], [-9.0, 1.5],
    ];
    for (const [lx, lz] of lampCoords) {
      const ly = groundHeightAt(lx, lz);
      const lamp = new THREE.Group();
      lamp.position.set(lx, ly, lz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 7), this.mats.darkTimber);
      post.position.y = 1.6;
      post.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), this.mats.iron);
      arm.position.set(0.32, 3.1, 0);
      const globe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), this.mats.windowLit);
      globe.position.set(0.58, 2.86, 0);
      const pl = new THREE.PointLight(0xffb454, 0, 11);
      pl.position.set(0.58, 2.8, 0);
      this.lampLights.push(pl);
      lamp.add(post, arm, globe, pl);
      this.scene.add(lamp);
    }

    // 3. Wooden farm cart parked beside the square
    const cx = 3.6;
    const cz = -1.6;
    const cy = groundHeightAt(cx, cz);
    const cart = new THREE.Group();
    cart.position.set(cx, cy, cz);
    cart.rotation.y = 0.4;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 1.4), this.mats.timber);
    bed.position.y = 0.72;
    bed.castShadow = true;
    for (const sz of [-0.68, 0.68]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.1), this.mats.timber);
      rail.position.set(0, 1.0, sz);
      cart.add(rail);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.08, 6, 14), this.mats.darkTimber);
      wheel.position.set(0, 0.52, sz * 1.15);
      wheel.castShadow = true;
      cart.add(wheel);
    }
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), this.mats.hay);
    sack.scale.set(1.2, 0.72, 1.0);
    sack.position.set(-0.35, 1.02, 0);
    cart.add(bed, sack);
    this.scene.add(cart);

    // 4. Town Decree Noticeboard near the square
    const nx = 11.4;
    const nz = 1.6;
    const ny = groundHeightAt(nx, nz);
    const board = new THREE.Group();
    board.position.set(nx, ny, nz);
    board.rotation.y = -0.35;
    for (const px of [-0.75, 0.75]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 6), this.mats.darkTimber);
      p.position.set(px, 1.1, 0);
      p.castShadow = true;
      board.add(p);
    }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 0.14), this.mats.timber);
    panel.position.y = 1.55;
    panel.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.18, 0.42), this.mats.darkTimber);
    cap.position.y = 2.2;
    const parchment1 = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.56), this.mats.clothCream);
    parchment1.position.set(-0.35, 1.55, 0.08);
    const parchment2 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.44), this.mats.clothCream);
    parchment2.position.set(0.32, 1.58, 0.08);
    board.add(panel, cap, parchment1, parchment2);
    this.scene.add(board);

    // 5. Timber benches around the village well
    const benchPositions: [number, number, number][] = [
      [wx, wz + 2.8, 0],
      [wx - 2.9, wz, Math.PI / 2],
      [wx + 2.9, wz + 0.1, -Math.PI / 2],
    ];
    for (const [bx, bz, rot] of benchPositions) {
      const by = groundHeightAt(bx, bz);
      const bench = new THREE.Group();
      bench.position.set(bx, by, bz);
      bench.rotation.y = rot;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.48), this.mats.timber);
      seat.position.y = 0.52;
      seat.castShadow = true;
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.44), this.mats.darkTimber);
      l1.position.set(-0.72, 0.26, 0);
      const l2 = l1.clone();
      l2.position.x = 0.72;
      bench.add(seat, l1, l2);
      this.scene.add(bench);
    }

    // 6. Fluttering Town Square Banner Poles & stacked supply crates
    const flagCoords: [number, number, THREE.Material][] = [
      [5.5, 4.8, this.mats.bannerRed],
      [12.2, 4.6, this.mats.clothSage],
      [-5.6, 2.2, this.mats.bannerRed],
      [18.8, -5.2, this.mats.bannerRed],
    ];
    for (const [fx, fz, fMat] of flagCoords) {
      const fy = groundHeightAt(fx, fz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 4.3, 6), this.mats.darkTimber);
      pole.position.set(fx, fy + 2.15, fz);
      pole.castShadow = true;
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.04), fMat);
      flag.position.set(fx + 0.5, fy + 3.85, fz);
      flag.castShadow = true;
      this.townFlags.push(flag);
      this.scene.add(pole, flag);
    }

    const crateSpots: [number, number][] = [
      [10.2, 4.2], [10.9, 4.35], [4.6, -2.5], [14.1, 2.6],
    ];
    for (const [kx, kz] of crateSpots) {
      const ky = groundHeightAt(kx, kz);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.68, 0.75), this.mats.timber);
      crate.position.set(kx, ky + 0.34, kz);
      crate.rotation.y = (kx + kz) * 0.4;
      crate.castShadow = true;
      crate.receiveShadow = true;
      this.scene.add(crate);
    }
  }

  private buildBirds() {
    const wingGeo = new THREE.BoxGeometry(0.82, 0.06, 0.28);
    const bodyGeo = new THREE.ConeGeometry(0.11, 0.52, 5);
    bodyGeo.rotateX(Math.PI / 2);
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x3a322d, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, birdMat);
      const wingL = new THREE.Mesh(wingGeo, birdMat);
      wingL.position.x = -0.36;
      const wingR = new THREE.Mesh(wingGeo, birdMat);
      wingR.position.x = 0.36;
      group.add(body, wingL, wingR);
      this.scene.add(group);
      this.birds.push({
        group,
        wingL,
        wingR,
        radius: 14 + (i % 3) * 11,
        height: 15 + (i % 4) * 3.5,
        speed: 0.26 + (i % 3) * 0.08,
        angle: (i / 6) * Math.PI * 2,
        centerX: i % 2 === 0 ? 6 : -8,
        centerZ: i % 2 === 0 ? -4 : 5,
      });
    }
  }

  private buildForests() {
    // Seeded deterministic natural woodland, dense jungle undergrowth & unbroken horizon forest ridge
    const oakTrunkMatrices: THREE.Matrix4[] = [];
    const branchMatrices: THREE.Matrix4[] = [];
    const pineTrunkMatrices: THREE.Matrix4[] = [];
    const oakCardMatrices: THREE.Matrix4[] = [];
    const pineCardMatrices: THREE.Matrix4[] = [];
    const logMatrices: THREE.Matrix4[] = [];
    this.oakCardMeta = [];
    this.pineCardMeta = [];
    this.undergrowthSeeds = [];

    const rand = (seed: number) => {
      const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const st = this.worldRef.current;
    const isClearOfVillage = (wx: number, wz: number, extraPad = 0): boolean => {
      if (Math.abs(wx - riverCenterX(wz)) < RIVER_HALF_WIDTH + 2.8 + extraPad) return false;
      if (Math.abs(wz - (BRIDGE_Z + Math.sin(wx * 0.045) * 0.85)) < 4.5 + extraPad && Math.abs(wx) < 58) return false;
      if (Math.hypot(wx - 8.5, wz - 2.0) < 12.2 + extraPad) return false;
      for (const b of st.buildings) {
        const bp = simToWorld(b.x, b.y);
        if (Math.hypot(wx - bp.x, wz - bp.z) < 9.8 + extraPad) return false;
      }
      for (const p of st.plots) {
        const pp = simToWorld(p.x, p.y);
        if (Math.hypot(wx - pp.x, wz - pp.z) < 7.2 + extraPad) return false;
      }
      return true;
    };

    // Helper: add 1 broadleaf oak/beech (tapered bark trunk + angled limb forks + 5 overlapping leaf cards)
    const oakSpots: { x: number; z: number; sc: number }[] = [];
    const pineSpots: { x: number; z: number; sc: number }[] = [];

    const placeTree = (wx: number, wz: number, scale: number, seed: number, forcePine?: boolean) => {
      const wy = groundHeightAt(wx, wz);
      const yaw = rand(seed * 5.2) * Math.PI * 2;
      const tiltX = (rand(seed * 1.9) - 0.5) * 0.08;
      const tiltZ = (rand(seed * 2.7) - 0.5) * 0.08;
      const isPine = forcePine !== undefined ? forcePine : rand(seed * 8.1) < 0.46;

      if (isPine) {
        const tIdx = pineSpots.length;
        pineSpots.push({ x: wx, z: wz, sc: scale });
        _euler.set(tiltX, yaw, tiltZ);
        _quat.setFromEuler(_euler);
        _v3.set(wx, wy - 0.1, wz);
        _v3B.set(scale * 0.9, scale * 1.38, scale * 0.9);
        _mat4.compose(_v3, _quat, _v3B);
        pineTrunkMatrices.push(_mat4.clone());

        // 4 stacked flared notched alpha-tested pine bough tiers
        const tiers = 4;
        for (let t = 0; t < tiers; t++) {
          const frac = t / (tiers - 1);
          const tierY = wy + (2.3 + frac * 4.5) * scale;
          const tierSc = (2.65 - frac * 1.25) * scale;
          for (let p = 0; p < 2; p++) {
            _euler.set(0.18 - frac * 0.08, yaw + t * 0.85 + p * (Math.PI / 2), 0);
            _quat.setFromEuler(_euler);
            _v3.set(wx, tierY, wz);
            _v3B.set(tierSc, tierSc * 0.78, tierSc);
            _mat4.compose(_v3, _quat, _v3B);
            pineCardMatrices.push(_mat4.clone());
            this.pineCardMeta.push({ treeIdx: tIdx, shade: 0.78 + frac * 0.28 + (rand(seed + t + p) - 0.5) * 0.1 });
          }
        }
      } else {
        const tIdx = oakSpots.length;
        oakSpots.push({ x: wx, z: wz, sc: scale });
        _euler.set(tiltX, yaw, tiltZ);
        _quat.setFromEuler(_euler);
        _v3.set(wx, wy - 0.1, wz);
        _v3B.set(scale, scale, scale);
        _mat4.compose(_v3, _quat, _v3B);
        oakTrunkMatrices.push(_mat4.clone());

        // 2–3 angled oak branch limbs radiating from upper trunk
        const limbs = 2 + (tIdx % 2);
        for (let l = 0; l < limbs; l++) {
          const lAng = yaw + (l / limbs) * Math.PI * 2 + rand(seed + l) * 0.5;
          _euler.set(0.62, lAng, 0);
          _quat.setFromEuler(_euler);
          _v3.set(wx + Math.sin(lAng) * 0.35 * scale, wy + 2.85 * scale, wz + Math.cos(lAng) * 0.35 * scale);
          _v3B.set(scale * 0.6, scale * 0.85, scale * 0.6);
          _mat4.compose(_v3, _quat, _v3B);
          branchMatrices.push(_mat4.clone());
        }

        // 5 overlapping tilted alpha-tested broadleaf cluster cards forming an airy natural crown
        const cardOffsets: [number, number, number, number, number, number][] = [
          [0, 4.95, 0, 0.25, yaw + 0.1, 1.18],
          [0.95, 4.25, 0.45, 0.52, yaw + 1.15, 0.96],
          [-0.95, 4.15, -0.35, -0.46, yaw + 2.25, 0.98],
          [0.35, 3.95, -0.92, 0.48, yaw + 3.45, 0.92],
          [-0.35, 4.65, 0.88, -0.32, yaw + 4.7, 1.02],
        ];
        for (let c = 0; c < cardOffsets.length; c++) {
          const [ox, oy, oz, rx, ry, cSc] = cardOffsets[c];
          const cosY = Math.cos(yaw);
          const sinY = Math.sin(yaw);
          const cx = wx + (ox * cosY - oz * sinY) * scale;
          const cz = wz + (ox * sinY + oz * cosY) * scale;
          const cy = wy + oy * scale;
          _euler.set(rx + (rand(seed + c * 3) - 0.5) * 0.22, ry, (rand(seed + c * 7) - 0.5) * 0.35);
          _quat.setFromEuler(_euler);
          _v3.set(cx, cy, cz);
          const finalSc = scale * cSc * (1.85 + rand(seed + c) * 0.35);
          _v3B.set(finalSc, finalSc * 0.92, finalSc);
          _mat4.compose(_v3, _quat, _v3B);
          oakCardMatrices.push(_mat4.clone());
          this.oakCardMeta.push({ treeIdx: tIdx, shade: 0.72 + (oy - 3.9) * 0.28 + (rand(seed + c * 2) - 0.5) * 0.12 });
        }
      }
    };

    // 1. Midground valley woodland & jungle groves
    for (let i = 0; i < 225; i++) {
      const ang = rand(i * 3.1) * Math.PI * 2;
      const rad = 22 + rand(i * 7.7) * 58;
      const wx = Math.cos(ang) * rad * 1.18;
      const wz = Math.sin(ang) * rad * 0.88;
      if (!isClearOfVillage(wx, wz)) continue;
      const scale = 0.85 + rand(i * 11.3) * 0.72;
      placeTree(wx, wz, scale, i + 1);
    }

    // 2. Dense unbroken outer forested ridge framing the horizon (Manor Lords skyline!)
    for (let i = 0; i < 145; i++) {
      const ang = (i / 145) * Math.PI * 2 + (rand(i * 17.3) - 0.5) * 0.04;
      const rad = 82 + rand(i * 9.9) * 34;
      const wx = Math.cos(ang) * rad * 1.14;
      const wz = Math.sin(ang) * rad * 0.92;
      if (Math.abs(wx - riverCenterX(wz)) < RIVER_HALF_WIDTH + 3.0) continue;
      const scale = 1.25 + rand(i * 5.7) * 0.95;
      placeTree(wx, wz, scale, 400 + i, i % 3 === 0);
    }

    // Bark-textured tapered trunks (oaks + pines)
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.34, 3.85, 7);
    trunkGeo.translate(0, 1.9, 0);
    const allTrunks = [...oakTrunkMatrices, ...pineTrunkMatrices];
    const trunks = new THREE.InstancedMesh(trunkGeo, this.mats.bark, allTrunks.length);
    trunks.castShadow = !this.isSoftwareGl;
    trunks.receiveShadow = true;
    allTrunks.forEach((m, idx) => trunks.setMatrixAt(idx, m));
    trunks.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    this.scene.add(trunks);

    // Secondary oak branches
    if (branchMatrices.length > 0) {
      const limbGeo = new THREE.CylinderGeometry(0.06, 0.14, 1.9, 5);
      limbGeo.translate(0, 0.95, 0);
      const limbs = new THREE.InstancedMesh(limbGeo, this.mats.bark, branchMatrices.length);
      limbs.castShadow = !this.isSoftwareGl;
      limbs.receiveShadow = true;
      branchMatrices.forEach((m, idx) => limbs.setMatrixAt(idx, m));
      limbs.instanceMatrix.needsUpdate = true;
      limbs.computeBoundingSphere();
      this.scene.add(limbs);
    }

    // Alpha-tested double-sided broadleaf canopy cards (1 draw call for entire oak forest!)
    const oakCardGeo = new THREE.PlaneGeometry(1.9, 1.75);
    this.oakCanopy = new THREE.InstancedMesh(oakCardGeo, this.mats.leafCluster, oakCardMatrices.length);
    this.oakCanopy.castShadow = !this.isSoftwareGl;
    this.oakCanopy.receiveShadow = true;
    oakCardMatrices.forEach((m, idx) => this.oakCanopy.setMatrixAt(idx, m));
    this.oakCanopy.instanceMatrix.needsUpdate = true;
    this.oakCanopy.computeBoundingSphere();
    this.scene.add(this.oakCanopy);

    // Alpha-tested double-sided conifer pine bough tiers (1 draw call for all pines!)
    const pineCardGeo = new THREE.PlaneGeometry(1.8, 1.8);
    pineCardGeo.rotateX(-Math.PI / 2);
    this.pineCanopy = new THREE.InstancedMesh(pineCardGeo, this.mats.pineBough, pineCardMatrices.length);
    this.pineCanopy.castShadow = !this.isSoftwareGl;
    this.pineCanopy.receiveShadow = true;
    pineCardMatrices.forEach((m, idx) => this.pineCanopy.setMatrixAt(idx, m));
    this.pineCanopy.instanceMatrix.needsUpdate = true;
    this.pineCanopy.computeBoundingSphere();
    this.scene.add(this.pineCanopy);

    // 3. Dense Jungle / Woodland Undergrowth Layer (crossed fern/bramble/tall-grass tufts)
    const underMatrices: THREE.Matrix4[] = [];
    const addTuft = (wx: number, wz: number, sc: number, seed: number) => {
      const wy = groundHeightAt(wx, wz);
      const yaw = rand(seed * 4.3) * Math.PI * 2;
      for (let p = 0; p < 2; p++) {
        _euler.set(0, yaw + p * (Math.PI / 2), 0);
        _quat.setFromEuler(_euler);
        _v3.set(wx, wy + sc * 0.42, wz);
        _v3B.set(sc * 1.15, sc * 0.92, sc * 1.15);
        _mat4.compose(_v3, _quat, _v3B);
        underMatrices.push(_mat4.clone());
        this.undergrowthSeeds.push(seed);
      }
    };

    // Undergrowth clustered around oak & pine roots
    oakSpots.forEach((t, i) => {
      if (i % 2 !== 0) return;
      for (let k = 0; k < 2; k++) {
        const a = rand(i * 11 + k * 7) * Math.PI * 2;
        const r = 1.0 + rand(i * 3 + k * 13) * 2.4;
        addTuft(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, 0.95 + rand(i + k) * 0.75, i * 10 + k);
      }
    });
    // Wild woodland ferns & meadow grass patches across the valley
    for (let i = 0; i < 165; i++) {
      const ang = rand(i * 15.1 + 3) * Math.PI * 2;
      const rad = 14 + rand(i * 6.7 + 9) * 62;
      const wx = Math.cos(ang) * rad * 1.14;
      const wz = Math.sin(ang) * rad * 0.86;
      if (!isClearOfVillage(wx, wz, -0.8)) continue;
      addTuft(wx, wz, 0.85 + rand(i * 3.9) * 0.75, 1000 + i);
    }
    // Tall riverbank reeds lining both sides of the winding creek
    for (let i = 0; i < 64; i++) {
      const wz = -54 + i * 1.75;
      if (Math.abs(wz - BRIDGE_Z) < 4.8) continue;
      const side = i % 2 === 0 ? -1 : 1;
      const wx = riverCenterX(wz) + side * (RIVER_HALF_WIDTH + 0.35 + rand(i * 5.1) * 1.15);
      addTuft(wx, wz, 1.1 + rand(i * 8.3) * 0.55, 2000 + i);
    }

    if (underMatrices.length > 0) {
      const underGeo = new THREE.PlaneGeometry(1.5, 1.15);
      this.undergrowthMesh = new THREE.InstancedMesh(underGeo, this.mats.undergrowth, underMatrices.length);
      this.undergrowthMesh.receiveShadow = true;
      underMatrices.forEach((m, idx) => this.undergrowthMesh.setMatrixAt(idx, m));
      this.undergrowthMesh.instanceMatrix.needsUpdate = true;
      this.undergrowthMesh.computeBoundingSphere();
      this.scene.add(this.undergrowthMesh);
    }

    // 4. Natural mossy boulders & fallen bark-textured logs on the woodland floor
    const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f7063, roughness: 0.94 });
    const rockMatrices: THREE.Matrix4[] = [];
    for (let i = 0; i < 56; i++) {
      const ang = rand(i * 9.3 + 4) * Math.PI * 2;
      const rad = 16 + rand(i * 13.7 + 2) * 72;
      const wx = Math.cos(ang) * rad * 1.12;
      const wz = Math.sin(ang) * rad * 0.85;
      if (!isClearOfVillage(wx, wz)) continue;
      const wy = groundHeightAt(wx, wz);
      const sc = 0.55 + rand(i * 4.9) * 1.15;
      if (i % 3 === 0) {
        // Fallen mossy forest log
        _euler.set(Math.PI / 2, rand(i * 2.1) * Math.PI * 2, 0.06);
        _quat.setFromEuler(_euler);
        _v3.set(wx, wy + sc * 0.16, wz);
        _v3B.set(sc * 0.34, sc * 2.2, sc * 0.34);
        _mat4.compose(_v3, _quat, _v3B);
        logMatrices.push(_mat4.clone());
      } else {
        _euler.set(rand(i) * 0.4, rand(i * 2.1) * Math.PI * 2, rand(i * 3.3) * 0.4);
        _quat.setFromEuler(_euler);
        _v3.set(wx, wy + sc * 0.22, wz);
        _v3B.set(sc * 1.3, sc * 0.68, sc);
        _mat4.compose(_v3, _quat, _v3B);
        rockMatrices.push(_mat4.clone());
      }
    }
    if (rockMatrices.length > 0) {
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockMatrices.length);
      rocks.receiveShadow = true;
      rocks.castShadow = !this.isSoftwareGl;
      rockMatrices.forEach((m, idx) => rocks.setMatrixAt(idx, m));
      rocks.instanceMatrix.needsUpdate = true;
      rocks.computeBoundingSphere();
      this.scene.add(rocks);
    }
    if (logMatrices.length > 0) {
      const logGeo = new THREE.CylinderGeometry(0.45, 0.52, 1.4, 7);
      const logs = new THREE.InstancedMesh(logGeo, this.mats.bark, logMatrices.length);
      logs.receiveShadow = true;
      logs.castShadow = !this.isSoftwareGl;
      logMatrices.forEach((m, idx) => logs.setMatrixAt(idx, m));
      logs.instanceMatrix.needsUpdate = true;
      logs.computeBoundingSphere();
      this.scene.add(logs);
    }

    this.updateForestSeasonColors(this.worldRef.current.season);
  }

  private updateForestSeasonColors(season: Season) {
    if (this.pineCanopy) {
      for (let i = 0; i < this.pineCardMeta.length; i++) {
        const meta = this.pineCardMeta[i];
        if (season === 'Winter') _color.setHex(0x6c8282);
        else _color.setHex(0x2d4a31).offsetHSL(0, 0, Math.sin(meta.treeIdx * 3.7) * 0.04);
        _color.multiplyScalar(meta.shade);
        this.pineCanopy.setColorAt(i, _color);
      }
      if (this.pineCanopy.instanceColor) this.pineCanopy.instanceColor.needsUpdate = true;
    }

    if (this.oakCanopy) {
      for (let i = 0; i < this.oakCardMeta.length; i++) {
        const meta = this.oakCardMeta[i];
        if (season === 'Winter') _color.setHex(0x9ca5a9);
        else if (season === 'Autumn') _color.setHex(meta.treeIdx % 3 === 0 ? 0xa64e2a : meta.treeIdx % 3 === 1 ? 0xbd8430 : 0x7d4c28);
        else if (season === 'Summer') _color.setHex(0x415f2e).offsetHSL(0, 0, Math.sin(meta.treeIdx * 2.1) * 0.05);
        else _color.setHex(0x527337).offsetHSL(0, 0, Math.sin(meta.treeIdx * 2.1) * 0.05);
        _color.multiplyScalar(meta.shade);
        this.oakCanopy.setColorAt(i, _color);
      }
      if (this.oakCanopy.instanceColor) this.oakCanopy.instanceColor.needsUpdate = true;
    }

    if (this.undergrowthMesh) {
      for (let i = 0; i < this.undergrowthSeeds.length; i++) {
        const sd = this.undergrowthSeeds[i];
        if (season === 'Winter') _color.setHex(0x9aa4a6);
        else if (season === 'Autumn') _color.setHex(0x8a743d).offsetHSL(0, 0, Math.sin(sd) * 0.06);
        else if (season === 'Summer') _color.setHex(0x4e662f).offsetHSL(0, 0, Math.sin(sd) * 0.05);
        else _color.setHex(0x5c7536).offsetHSL(0, 0, Math.sin(sd) * 0.05);
        this.undergrowthMesh.setColorAt(i, _color);
      }
      if (this.undergrowthMesh.instanceColor) this.undergrowthMesh.instanceColor.needsUpdate = true;
    }
  }

  private buildPlotMarkers() {
    for (const p of this.worldRef.current.plots) {
      const wp = simToWorld(p.x, p.y);
      const wy = groundHeightAt(wp.x, wp.z);
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(2.0, 2.55, 24),
        new THREE.MeshBasicMaterial({ color: 0xe6b85c, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(wp.x, wy + 0.14, wp.z);
      marker.visible = false;
      marker.userData.plotId = p.id;
      this.scene.add(marker);
      this.plotMarkers.set(p.id, marker);
    }
  }

  private buildWeatherSystem() {
    const count = 420;
    this.weatherPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.weatherPositions[i * 3 + 1] = Math.random() * 34;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherGeo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weatherMat = new THREE.PointsMaterial({ color: 0xe0eef8, size: 0.28, transparent: true, opacity: 0.75 });
    this.weatherPoints = new THREE.Points(this.weatherGeo, this.weatherMat);
    this.weatherPoints.visible = false;
    this.scene.add(this.weatherPoints);
  }

  public focusVillager(id: string) {
    const v = this.worldRef.current.villagers.find((x) => x.id === id && x.alive);
    if (!v) return;
    const wp = simToWorld(v.x, v.y);
    const wy = groundHeightAt(wp.x, wp.z);
    this.cameraGoalTarget = new THREE.Vector3(wp.x, wy + 1.0, wp.z);
    this.cameraGoalPos = new THREE.Vector3(wp.x + 8, wy + 9.5, wp.z + 13.5);
  }

  public resetCamera() {
    this.cameraGoalTarget = new THREE.Vector3(6, 0.6, 1);
    this.cameraGoalPos = new THREE.Vector3(16, 36, 56);
  }

  private syncWorldEntities(st: WorldState, dt: number) {
    // 1. Season & Day-Night Sky / Lighting (Day: 06:00–18:00 = 15m, Night: 18:00–06:00 = 15m)
    const isNight = st.hour >= 18.0 || st.hour < 6.0;
    if (this.lastSeasonApplied !== st.season) {
      this.lastSeasonApplied = st.season;
      this.paintTerrainForSeason(st.season);
      this.updateForestSeasonColors(st.season);
    }
    this.mats.updateSeasonAndTime(st.season, isNight);

    // Sun angle & color temperature across 24-hour cycle
    const dayArc = Math.max(0, Math.sin(((st.hour - 6) / 12) * Math.PI));
    const twilight = isNight
      ? Math.max(0, 1 - Math.min(Math.abs(st.hour - 18.0), Math.abs(st.hour - 6.0), Math.abs(st.hour + 24 - 18.0)) / 1.2)
      : Math.max(0, 1 - Math.min(st.hour - 6.0, 18.0 - st.hour) / 1.4);

    if (!isNight) {
      const sunAngle = ((st.hour - 6) / 12) * Math.PI;
      this.sunLight.position.set(Math.cos(sunAngle) * 58, 16 + Math.sin(sunAngle) * 52, 34);
    } else {
      this.sunLight.position.set(-28, 42, -24);
    }

    if (isNight) {
      _color.setHex(0x1f2a42).lerp(new THREE.Color(0x523e46), twilight * 0.65);
      this.sunLight.intensity = 0.48 + twilight * 0.35;
      this.sunLight.color.setHex(0x9fb8e8).lerp(new THREE.Color(0xff9b6a), twilight * 0.5);
      this.hemiLight.intensity = 0.38 + twilight * 0.14;
      this.lampLights.forEach((l) => (l.intensity = 6.5));
    } else if (twilight > 0.25) {
      _color.setHex(0xbad0e0).lerp(new THREE.Color(0xc99668), twilight);
      this.sunLight.intensity = 1.48 + (1 - twilight) * 0.85;
      this.sunLight.color.setHex(0xffe9c2).lerp(new THREE.Color(0xffae6b), twilight * 0.85);
      this.hemiLight.intensity = 0.65 + (1 - twilight) * 0.24;
      this.lampLights.forEach((l) => (l.intensity = twilight * 4.5));
    } else {
      _color.setHex(st.season === 'Winter' ? 0xc8d5de : st.weather === 'Overcast' || st.weather === 'Rain' ? 0x9aaab3 : 0xbad0e0);
      this.sunLight.intensity = 1.85 + dayArc * 0.72;
      this.sunLight.color.setHex(st.weather === 'Storm' ? 0xcfd6de : 0xffe9c2);
      this.hemiLight.intensity = 0.88;
      this.lampLights.forEach((l) => (l.intensity = 0));
    }
    this.scene.background = _color;
    this.fog.color.copy(_color);

    // 2. Buildings sync
    for (const b of st.buildings) {
      const sig = b.type === 'cottage' ? `${b.level}_${b.burgageExtension ?? 'none'}` : `${b.level}`;
      let rig = this.buildingRigs.get(b.id);
      if (rig && rig.group.userData.visualSig !== sig) {
        this.scene.remove(rig.group);
        this.buildingRigs.delete(b.id);
        rig = undefined;
      }
      if (!rig) {
        rig = buildBuildingMesh(b, this.mats);
        rig.group.userData.visualSig = sig;
        const wp = simToWorld(b.x, b.y);
        const wy = groundHeightAt(wp.x, wp.z);
        rig.group.position.set(wp.x, wy, wp.z);
        this.scene.add(rig.group);
        this.buildingRigs.set(b.id, rig);
      }

      // Roof snow visibility
      const isSnow = st.season === 'Winter';
      for (const sm of rig.roofSnowMeshes) sm.visible = isSnow;

      // Visible Level 2 / Level 3 building upgrades
      if (rig.levelDecor) {
        rig.levelDecor.lv2.visible = b.built && b.level >= 2;
        rig.levelDecor.lv3.visible = b.built && b.level >= 3;
      }

      // Main Townhall rotating clock hands synced to world hour
      if (rig.clockHands) {
        const hourAngle = -((st.hour % 12) / 12) * Math.PI * 2;
        const minuteAngle = -((st.hour % 1) * Math.PI * 2);
        rig.clockHands.hour.rotation.z = hourAngle;
        rig.clockHands.minute.rotation.z = minuteAngle;
      }

      // Fishing Hut moored rowboat bobbing right on WATER_LEVEL
      if (rig.boat) {
        const localWaterY = WATER_LEVEL - rig.group.position.y;
        rig.boat.position.y = localWaterY + 0.08 + Math.sin(this.elapsed * 1.9 + b.x) * 0.06;
        rig.boat.rotation.z = Math.sin(this.elapsed * 1.3 + b.y) * 0.04;
        rig.boat.rotation.x = Math.cos(this.elapsed * 1.1 + b.x) * 0.03;
      }

      // Dynamic manor/townhall/guildhall/barracks banner flutter
      if (rig.banner) {
        rig.banner.rotation.y = Math.sin(this.elapsed * 3.1 + b.x) * 0.22;
      }

      // Windmill sail rotor spin matched to weather wind
      if (rig.rotor && b.built) {
        const windSpeed = st.weather === 'Storm' ? 2.4 : st.weather === 'Clear' ? 1.05 : st.weather === 'Rain' ? 1.55 : 0.72;
        rig.rotor.rotation.z -= windSpeed * dt;
      }

      // Construction site scaffolding + smooth vertical building growth + physics sawdust chips
      if (rig.scaffolding && rig.buildTarget) {
        if (!b.built) {
          rig.scaffolding.visible = true;
          const pct = Math.max(0.08, Math.min(1, b.buildProgress / 100));
          rig.buildTarget.scale.y = 0.16 + pct * 0.84;
          if (Math.random() < dt * 2.2 && this.debrisChips.length < 32) {
            const chip = new THREE.Mesh(this.chipGeo, this.chipMat);
            chip.position.set(
              rig.group.position.x + (Math.random() - 0.5) * 4.5,
              rig.group.position.y + 1.4 + pct * 2.2,
              rig.group.position.z + (Math.random() - 0.5) * 3.5
            );
            this.debrisGroup.add(chip);
            this.debrisChips.push({
              mesh: chip,
              vx: (Math.random() - 0.5) * 3.4,
              vy: 2.2 + Math.random() * 2.2,
              vz: (Math.random() - 0.5) * 3.4,
              rx: (Math.random() - 0.5) * 8,
              rz: (Math.random() - 0.5) * 8,
              age: 0,
              maxAge: 1.5 + Math.random() * 0.6,
            });
          }
        } else {
          rig.scaffolding.visible = false;
          rig.buildTarget.scale.y = 1;
        }
      }

      // Brazier flame flicker
      if (rig.brazierFlame) {
        rig.brazierFlame.scale.y = 0.85 + Math.sin(this.elapsed * 12) * 0.25;
        (rig.brazierFlame.material as THREE.MeshBasicMaterial).color.setHex(st.raiders.length > 0 ? 0xff4030 : 0xff9f38);
      }

      // Noticeable multi-stage 3D farm lifecycle visuals
      if (rig.farmVisuals) {
        const fv = rig.farmVisuals;
        const stage = isSnow ? 'fallow' : b.farmStage ?? 'growing';
        fv.furrows.visible = true;
        fv.plow.visible = stage === 'plowing';
        fv.sprouts.visible = stage === 'seeding';
        fv.wheatGreen.visible = stage === 'growing';
        fv.wheatGold.visible = stage === 'ripening';
        fv.sheaves.visible = stage === 'harvesting';
        if (fv.plow.visible) {
          fv.plow.position.x = Math.sin(this.elapsed * 0.65 + b.x) * 2.5;
          fv.plow.rotation.y = Math.cos(this.elapsed * 0.65 + b.x) >= 0 ? Math.PI : 0;
        }
        if (fv.sprouts.visible) {
          const g = Math.max(0.35, Math.min(1.25, ((b.cropGrowth ?? 0.25) - 0.15) * 4));
          fv.sprouts.scale.y = g;
        }
        if (fv.wheatGreen.visible) {
          fv.wheatGreen.rotation.z = Math.sin(this.elapsed * 1.9 + b.x) * 0.03;
          const g = Math.max(0.55, Math.min(1.15, (b.cropGrowth ?? 0.5) * 1.6));
          fv.wheatGreen.scale.y = g;
        }
        if (fv.wheatGold.visible) {
          fv.wheatGold.rotation.z = Math.sin(this.elapsed * 2.2 + b.y) * 0.04;
        }
      } else if (rig.cropRows && rig.cropMat) {
        const g = b.cropGrowth ?? 0.4;
        for (const row of rig.cropRows) {
          row.scale.y = 0.22 + g * 1.15;
          row.position.y = 0.14 + g * 0.35;
        }
        rig.cropMat.color.setHex(isSnow ? 0xbdc7ce : g < 0.45 ? 0x5c9642 : g < 0.78 ? 0xb7a645 : 0xdcb543);
      }

      // Chimney smoke puffs
      if (
        b.built &&
        (b.type === 'cottage' || b.type === 'bakery' || b.type === 'tavern' || b.type === 'smithy' || b.type === 'manor' || b.type === 'townhall' || b.type === 'guildhall' || b.type === 'fishing_hut') &&
        Math.random() < dt * 1.4 &&
        this.smokePuffs.length < 38
      ) {
        const m = new THREE.Mesh(this.smokeGeo, this.smokeMat);
        m.position.copy(rig.group.position).add(rig.smokeOrigin);
        this.smokeGroup.add(m);
        this.smokePuffs.push({ mesh: m, vx: 0.45 + Math.random() * 0.3, vy: 1.4 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.2, age: 0, maxAge: 2.8 });
      }
    }

    // Travelling merchant wagon visibility
    if (this.caravanGroup) {
      this.caravanGroup.visible = Boolean(st.travellingMerchant?.active);
    }

    // 2b. Livestock (Oxen near Hitching Post/farms & Sheep grazing near Pasture)
    const hitch = st.buildings.find((b) => b.built && b.type === 'hitching_post');
    const oxAnchor = hitch ? simToWorld(hitch.x, hitch.y) : simToWorld(640, 420);
    const oxCount = Math.min(this.oxMeshes.length, st.livestock?.oxen ?? 0);
    for (let i = 0; i < this.oxMeshes.length; i++) {
      const ox = this.oxMeshes[i];
      ox.visible = i < oxCount;
      if (!ox.visible) continue;
      const ang = this.elapsed * 0.24 + i * 2.1;
      const rad = 2.6 + (i % 2) * 1.4;
      const wx = oxAnchor.x + Math.cos(ang) * rad;
      const wz = oxAnchor.z + Math.sin(ang) * rad;
      ox.position.set(wx, groundHeightAt(wx, wz), wz);
      ox.rotation.y = -ang;
    }

    const pasture = st.buildings.find((b) => b.built && b.type === 'sheep_pasture');
    const sheepAnchor = pasture ? simToWorld(pasture.x, pasture.y) : simToWorld(410, 460);
    const sheepCount = Math.min(this.sheepMeshes.length, st.livestock?.sheep ?? 0);
    for (let i = 0; i < this.sheepMeshes.length; i++) {
      const sh = this.sheepMeshes[i];
      sh.visible = i < sheepCount;
      if (!sh.visible) continue;
      const ang = this.elapsed * 0.18 + i * 1.15;
      const rad = 2.2 + (i % 3) * 1.35;
      const wx = sheepAnchor.x + Math.cos(ang) * rad;
      const wz = sheepAnchor.z + Math.sin(ang) * rad;
      sh.position.set(wx, groundHeightAt(wx, wz) + Math.abs(Math.sin(this.elapsed * 2.4 + i)) * 0.04, wz);
      sh.rotation.y = -ang + Math.sin(this.elapsed * 0.8 + i) * 0.35;
    }

    // 3. Build plots markers
    for (const p of st.plots) {
      const m = this.plotMarkers.get(p.id);
      if (!m) continue;
      m.visible = Boolean(st.buildModeType) && !p.occupiedBy;
      if (m.visible) {
        const hovered = p.id === this.hoverPlotId;
        m.scale.setScalar(hovered ? 1.18 : 1.0 + Math.sin(this.elapsed * 3.5) * 0.05);
        (m.material as THREE.MeshBasicMaterial).color.setHex(hovered ? 0xffe08a : 0xe6b85c);
      }
    }

    // 4. Gravestones in Chapel yard for departed villagers
    const deadCount = st.villagers.filter((v) => !v.alive && v.deathCause !== 'Deserted').length;
    while (this.renderedGraveCount < deadCount) {
      const idx = this.renderedGraveCount;
      const gx = 16.5 + (idx % 5) * 1.15;
      const gz = -18.5 + Math.floor(idx / 5) * 1.35;
      const gy = groundHeightAt(gx, gz);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 0.16), this.mats.darkStone);
      stone.position.set(gx, gy + 0.4, gz);
      stone.rotation.z = (Math.sin(idx * 3.3) * 0.08);
      stone.castShadow = true;
      this.gravesGroup.add(stone);
      this.renderedGraveCount++;
    }

    // 5. Villagers (articulated rigs + stride animation + job swap rebuild)
    const activeIds = new Set<string>();
    for (const v of st.villagers) {
      if (!v.alive) continue;
      activeIds.add(v.id);
      let rig = this.villagerRigs.get(v.id);
      if (rig && (rig.jobKey !== v.job || rig.lifeStageKey !== v.lifeStage)) {
        this.scene.remove(rig.group);
        this.villagerRigs.delete(v.id);
        rig = undefined;
      }
      if (!rig) {
        rig = buildVillagerRig(v, this.mats);
        this.scene.add(rig.group);
        this.villagerRigs.set(v.id, rig);
      }

      const wp = simToWorld(v.x, v.y);
      const wy = groundHeightAt(wp.x, wp.z);
      const prevX = rig.group.position.x;
      const prevZ = rig.group.position.z;
      rig.group.position.set(wp.x, wy, wp.z);

      const moveDx = wp.x - prevX;
      const moveDz = wp.z - prevZ;
      const moving = Math.hypot(moveDx, moveDz) > 0.004;
      if (moving) {
        rig.body.rotation.y = Math.atan2(moveDx, moveDz);
        const swing = Math.sin(v.walkPhase) * 0.58;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
        rig.leftArm.rotation.x = -swing * 0.7;
        rig.rightArm.rotation.x = swing * 0.7;
        rig.body.position.y = Math.abs(Math.sin(v.walkPhase)) * 0.07;
      } else {
        rig.leftLeg.rotation.x *= 0.85;
        rig.rightLeg.rotation.x *= 0.85;
        rig.leftArm.rotation.x *= 0.85;
        const isWorking = /Building|Forging|Chopping|Working|Plowing|Seeding|Harvesting|Fishing/.test(v.activity);
        if (isWorking && st.screen === 'PLAYING' && v.job === 'Builder') {
          rig.rightArm.rotation.x = -0.85 + Math.sin(this.elapsed * 9 + v.x) * 0.75;
        } else if (isWorking && st.screen === 'PLAYING' && v.job === 'Fisher') {
          rig.rightArm.rotation.x = -0.35 + Math.sin(this.elapsed * 2.2 + v.x) * 0.14;
        } else if (isWorking && st.screen === 'PLAYING' && v.job === 'Farmer') {
          rig.rightArm.rotation.x = -0.55 + Math.sin(this.elapsed * 4.5 + v.x) * 0.35;
        } else {
          rig.rightArm.rotation.x *= 0.85;
        }
        rig.body.position.y = Math.sin(this.elapsed * 2 + v.x) * 0.02;
      }

      rig.selectRing.visible = v.id === st.selectedVillagerId;
      rig.statusOrb.visible = v.disease !== 'Healthy' || v.hunger < 25;
      if (rig.statusOrb.visible) {
        rig.statusOrb.rotation.y += dt * 2.5;
        (rig.statusOrb.material as THREE.MeshStandardMaterial).color.setHex(v.disease !== 'Healthy' ? 0xd9483b : 0xe5a23c);
      }
      rig.tunicMat.emissive.setHex(v.hitFlash > 0 ? 0xffffff : 0x000000);
      rig.tunicMat.emissiveIntensity = v.hitFlash * 0.9;
    }
    for (const [id, rig] of this.villagerRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.group);
        this.villagerRigs.delete(id);
      }
    }

    // 6. Raiders (Bandits & Wolves)
    const activeRaiders = new Set<string>();
    for (const r of st.raiders) {
      activeRaiders.add(r.id);
      let rig = this.raiderRigs.get(r.id);
      if (!rig) {
        rig = buildRaiderRig(r, this.mats);
        this.scene.add(rig.group);
        this.raiderRigs.set(r.id, rig);
      }
      const wp = simToWorld(r.x, r.y);
      const wy = groundHeightAt(wp.x, wp.z);
      const dx = wp.x - rig.group.position.x;
      const dz = wp.z - rig.group.position.z;
      rig.group.position.set(wp.x, wy, wp.z);
      if (Math.hypot(dx, dz) > 0.004) rig.group.rotation.y = Math.atan2(dx, dz);

      const swing = Math.sin(r.walkPhase) * 0.65;
      rig.limbs.forEach((l, idx) => {
        l.rotation.x = idx % 2 === 0 ? swing : -swing;
      });
      const pct = Math.max(0.02, r.hp / r.maxHp);
      rig.hpBarFill.scale.x = pct;
      rig.bodyMats.forEach((m) => {
        m.emissive.setHex(r.hitFlash > 0 ? 0xffffff : 0x000000);
        m.emissiveIntensity = r.hitFlash * 0.85;
      });
    }
    for (const [id, rig] of this.raiderRigs.entries()) {
      if (!activeRaiders.has(id)) {
        this.scene.remove(rig.group);
        this.raiderRigs.delete(id);
      }
    }

    // 7. Update chimney smoke puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sp = this.smokePuffs[i];
      sp.age += dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      sp.mesh.scale.setScalar(1 + sp.age * 0.95);
      if (sp.age >= sp.maxAge) {
        this.smokeGroup.remove(sp.mesh);
        this.smokePuffs.splice(i, 1);
      }
    }

    // 7b. Update gravity-bouncing construction woodchip physics
    for (let i = this.debrisChips.length - 1; i >= 0; i--) {
      const c = this.debrisChips[i];
      c.age += dt;
      c.vy -= 14.5 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.z += c.rz * dt;
      const gy = groundHeightAt(c.mesh.position.x, c.mesh.position.z) + 0.06;
      if (c.mesh.position.y < gy) {
        c.mesh.position.y = gy;
        c.vy = -c.vy * 0.38;
        c.vx *= 0.65;
        c.vz *= 0.65;
      }
      if (c.age >= c.maxAge) {
        this.debrisGroup.remove(c.mesh);
        this.debrisChips.splice(i, 1);
      }
    }

    // 7c. Flutter town square flags & circle valley birds overhead
    const flagSpeed = st.weather === 'Storm' ? 6.5 : 3.2;
    for (let i = 0; i < this.townFlags.length; i++) {
      this.townFlags[i].rotation.y = Math.sin(this.elapsed * flagSpeed + i * 1.4) * 0.28;
    }
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      b.angle += b.speed * dt;
      const bx = b.centerX + Math.cos(b.angle) * b.radius;
      const bz = b.centerZ + Math.sin(b.angle) * (b.radius * 0.72);
      b.group.position.set(bx, b.height + Math.sin(this.elapsed * 0.9 + i) * 1.1, bz);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(this.elapsed * 7.5 + i * 1.3) * 0.52;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // 8. Water shimmer
    this.waterMesh.position.y = Math.sin(this.elapsed * 1.4) * 0.03;

    // 9. 3D Weather particles
    const wMode = st.weather === 'Snow' ? 'snow' : st.weather === 'Rain' || st.weather === 'Storm' ? 'rain' : 'none';
    if (wMode !== this.currentWeatherMode) {
      this.currentWeatherMode = wMode;
      this.weatherPoints.visible = wMode !== 'none';
      this.weatherMat.color.setHex(wMode === 'snow' ? 0xf2f7fb : 0xaad0e6);
      this.weatherMat.size = wMode === 'snow' ? 0.36 : 0.18;
    }
    if (this.weatherPoints.visible) {
      const fall = wMode === 'snow' ? 3.8 : 22;
      for (let i = 0; i < this.weatherPositions.length; i += 3) {
        this.weatherPositions[i + 1] -= fall * dt;
        this.weatherPositions[i] += (wMode === 'snow' ? Math.sin(this.elapsed + i) * 0.8 : -4) * dt;
        if (this.weatherPositions[i + 1] < 0) this.weatherPositions[i + 1] = 32;
        if (this.weatherPositions[i] < -45) this.weatherPositions[i] = 45;
      }
      this.weatherGeo.attributes.position.needsUpdate = true;
    }
  }

  private emitSpeechBubbles(st: WorldState) {
    const items: SpeechOverlayItem[] = [];
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    for (const v of st.villagers) {
      if (!v.alive || !v.speechBubble || v.speechTimer <= 0) continue;
      const rig = this.villagerRigs.get(v.id);
      if (!rig) continue;
      _v3.copy(rig.group.position);
      _v3.y += v.lifeStage === 'Child' ? 1.85 : 2.55;
      _v3.project(this.camera);
      if (_v3.z < 1 && _v3.x >= -0.95 && _v3.x <= 0.95 && _v3.y >= -0.9 && _v3.y <= 0.9) {
        items.push({
          id: v.id,
          text: v.speechBubble,
          x: (_v3.x * 0.5 + 0.5) * w,
          y: (-_v3.y * 0.5 + 0.5) * h,
        });
      }
    }
    this.callbacks.onSpeechUpdate(items);
  }

  private scheduleNext() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    const st = this.worldRef.current;
    tickSimulation(st, dt);

    // WASD camera pan
    if (st.screen === 'PLAYING' && this.keysHeld.size > 0) {
      const panSpeed = 24 * dt;
      const fwd = _v3.set(0, 0, 0);
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      fwd.normalize();
      const right = _v3B.crossVectors(fwd, THREE.Object3D.DEFAULT_UP).normalize();
      if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) {
        this.camera.position.addScaledVector(fwd, panSpeed);
        this.controls.target.addScaledVector(fwd, panSpeed);
      }
      if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) {
        this.camera.position.addScaledVector(fwd, -panSpeed);
        this.controls.target.addScaledVector(fwd, -panSpeed);
      }
      if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) {
        this.camera.position.addScaledVector(right, panSpeed);
        this.controls.target.addScaledVector(right, panSpeed);
      }
      if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) {
        this.camera.position.addScaledVector(right, -panSpeed);
        this.controls.target.addScaledVector(right, -panSpeed);
      }
    }

    // Smooth camera focus damping
    if (this.cameraGoalTarget && this.cameraGoalPos) {
      const k = 1 - Math.exp(-5.5 * dt);
      this.controls.target.lerp(this.cameraGoalTarget, k);
      this.camera.position.lerp(this.cameraGoalPos, k);
      if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.25) {
        this.cameraGoalTarget = null;
        this.cameraGoalPos = null;
      }
    }

    this.controls.update();

    // Gentle camera shake on combat impacts
    if (st.shakeIntensity > 0) {
      this.camera.position.x += (Math.random() - 0.5) * st.shakeIntensity * 0.08;
      this.camera.position.y += (Math.random() - 0.5) * st.shakeIntensity * 0.06;
    }

    this.syncWorldEntities(st, dt);
    this.renderer.render(this.scene, this.camera);

    this.uiAccum += dt;
    if (this.uiAccum >= 0.35 && st.screen === 'PLAYING') {
      this.uiAccum = 0;
      this.callbacks.onUiTick();
    }

    this.speechAccum += dt;
    if (this.speechAccum >= 0.08 && st.screen === 'PLAYING') {
      this.speechAccum = 0;
      this.emitSpeechBubbles(st);
    }

    this.scheduleNext();
  }

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    soundEngine.unlock();
  };

  private onPointerMove = (e: PointerEvent) => {
    const st = this.worldRef.current;
    if (!st.buildModeType) {
      this.hoverPlotId = null;
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_ndc, this.camera);
    const meshes = Array.from(this.plotMarkers.values()).filter((m) => m.visible);
    const hits = this.raycaster.intersectObjects(meshes, false);
    this.hoverPlotId = hits.length > 0 ? String(hits[0].object.userData.plotId) : null;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 6) return;
    const st = this.worldRef.current;
    if (st.screen !== 'PLAYING') return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_ndc, this.camera);

    if (st.buildModeType) {
      const meshes = Array.from(this.plotMarkers.values()).filter((m) => m.visible);
      const hits = this.raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const pid = String(hits[0].object.userData.plotId);
        const res = constructBuilding(st, pid, st.buildModeType);
        this.callbacks.onBuildResult(res.ok, res.reason);
      } else {
        this.callbacks.onBuildResult(false, 'Click one of the golden ring plots in the village.');
      }
      return;
    }

    const proxies = Array.from(this.villagerRigs.values()).map((r) => r.hitProxy);
    const hits = this.raycaster.intersectObjects(proxies, false);
    if (hits.length > 0) {
      const vid = String(hits[0].object.userData.villagerId);
      soundEngine.playSelect();
      this.callbacks.onSelectVillager(vid);
    } else {
      this.callbacks.onSelectVillager(null);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.keysHeld.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private onBlur = () => {
    this.keysHeld.clear();
  };

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    this.controls.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
