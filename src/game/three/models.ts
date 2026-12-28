import * as THREE from 'three';
import { Building, Raider, Villager } from '../types';
import { MaterialLibrary } from './textures';

export interface VillagerRig {
  group: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  selectRing: THREE.Mesh;
  statusOrb: THREE.Mesh;
  tunicMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  jobKey: string;
  lifeStageKey: string;
  hitProxy: THREE.Mesh;
}

export interface RaiderRig {
  group: THREE.Group;
  limbs: THREE.Object3D[];
  hpBarFill: THREE.Mesh;
  bodyMats: THREE.MeshStandardMaterial[];
}

export interface BuildingRig {
  group: THREE.Group;
  smokeOrigin: THREE.Vector3;
  banner?: THREE.Mesh;
  cropRows?: THREE.Mesh[];
  cropMat?: THREE.MeshStandardMaterial;
  brazierFlame?: THREE.Mesh;
  forgeGlow?: THREE.PointLight;
  roofSnowMeshes: THREE.Mesh[];
  rotor?: THREE.Group;
  scaffolding?: THREE.Group;
  buildTarget?: THREE.Group;
}

function shadowOn(mesh: THREE.Mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

// =========================================================================
// ARTICULATED 3D HUMAN VILLAGER RIG (14+ sculpted parts + job gear)
// =========================================================================
export function buildVillagerRig(v: Villager, mats: MaterialLibrary): VillagerRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const skinMat = new THREE.MeshStandardMaterial({
    color: v.appearance.skin,
    roughness: 0.72,
    metalness: 0.0,
  });
  const tunicMat = new THREE.MeshStandardMaterial({
    color: v.appearance.tunic,
    roughness: 0.85,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: v.sex === 'Female' ? v.appearance.tunic : '#3c342d',
    roughness: 0.88,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#2d2016',
    roughness: 0.72,
    metalness: 0.08,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: v.lifeStage === 'Elder' ? '#cfd4d8' : v.appearance.hair,
    roughness: 0.84,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1b1714', roughness: 0.4 });
  const beltMat = new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.65 });

  // Grounded selection ring (visible when selected)
  const selectRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.78, 28),
    new THREE.MeshBasicMaterial({ color: 0xf4c45c, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.08;
  selectRing.visible = false;
  group.add(selectRing);

  // Subtle critical need orb (only visible when sick or starving)
  const statusOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({ color: 0xd9483b, emissive: 0x8f1f18, emissiveIntensity: 0.6, roughness: 0.35 })
  );
  statusOrb.position.y = 2.45;
  statusOrb.visible = false;
  group.add(statusOrb);

  // Invisible simplified raycast proxy cylinder for crisp effortless clicking
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 2.15, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 1.05;
  hitProxy.userData.villagerId = v.id;
  group.add(hitProxy);

  // ---- Legs (hip pivot at y = 0.82) ----
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.82, 0);
    const thigh = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.44, 10), pantsMat));
    thigh.position.y = -0.22;
    leg.add(thigh);
    const shin = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.34, 10), bootMat));
    shin.position.y = -0.58;
    leg.add(shin);
    const boot = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.3), bootMat));
    boot.position.set(0, -0.75, 0.055);
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  body.add(leftLeg, rightLeg);

  // ---- Pelvis / Skirt ----
  if (v.sex === 'Female' && v.job !== 'Guard' && v.job !== 'Mercenary') {
    const skirt = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 0.62, 12), tunicMat));
    skirt.position.y = 0.62;
    body.add(skirt);
  } else {
    const pelvis = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.2, 12), pantsMat));
    pelvis.position.y = 0.86;
    body.add(pelvis);
  }

  // ---- Torso / Tunic ----
  const torso = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.62, 12), tunicMat));
  torso.position.y = 1.18;
  torso.scale.set(1.08, 1, 0.78);
  body.add(torso);

  // Shoulders collar
  const shoulders = shadowOn(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 4, 10), tunicMat));
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 1.44;
  body.add(shoulders);

  // Leather belt & brass buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.08, 12), beltMat);
  belt.position.y = 0.94;
  belt.scale.set(1.06, 1, 0.82);
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.05), mats.brass);
  buckle.position.set(0, 0.94, 0.21);
  body.add(buckle);

  // Apron for crafters
  if (v.job === 'Blacksmith' || v.job === 'Baker' || v.job === 'Apothecary' || v.job === 'Weaver') {
    const apronMat =
      v.job === 'Blacksmith'
        ? new THREE.MeshStandardMaterial({ color: '#452b1b', roughness: 0.88 })
        : new THREE.MeshStandardMaterial({ color: '#ebe2d0', roughness: 0.9 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.05), apronMat);
    apron.position.set(0, 0.88, 0.21);
    body.add(apron);
  }

  // ---- Arms (shoulder pivot at y = 1.42) ----
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.31, 1.42, 0);
    const sleeve = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.36, 9), tunicMat));
    sleeve.position.y = -0.17;
    arm.add(sleeve);
    const forearm = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.26, 9), skinMat));
    forearm.position.y = -0.44;
    arm.add(forearm);
    const hand = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), skinMat));
    hand.position.y = -0.58;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // ---- Head & Sculpted Face ----
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), skinMat);
  neck.position.y = 0.02;
  head.add(neck);

  const cranium = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.215, 14, 12), skinMat));
  cranium.position.y = 0.23;
  cranium.scale.set(0.95, 1.05, 0.98);
  head.add(cranium);

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.1, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.22, 0.215);
  head.add(nose);

  // Eyes & ears
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
    eye.position.set(sx * 0.075, 0.26, 0.185);
    head.add(eye);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), skinMat);
    ear.position.set(sx * 0.2, 0.23, 0);
    head.add(ear);
  }

  // Hair cap
  const hairCap = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.225, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat));
  hairCap.position.set(0, 0.245, -0.015);
  head.add(hairCap);
  if (v.sex === 'Female') {
    const bun = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), hairMat));
    bun.position.set(0, 0.2, -0.2);
    head.add(bun);
  } else if (v.age >= 32 && Math.random() < 0.55) {
    // Beard
    const beard = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hairMat));
    beard.position.set(0, 0.14, 0.09);
    head.add(beard);
  }

  // ---- Role-Specific 3D Gear & Headgear ----
  if (v.job === 'Guard') {
    // Steel kettle helmet
    const dome = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.steel));
    dome.position.y = 0.28;
    head.add(dome);
    const brim = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.045, 14), mats.steel));
    brim.position.y = 0.3;
    head.add(brim);

    // Kite shield on left arm
    const shield = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.06), mats.timber));
    shield.position.set(-0.08, -0.42, 0.14);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), mats.brass);
    boss.position.set(-0.08, -0.42, 0.18);
    leftArm.add(shield, boss);

    // Iron-tipped spear in right arm
    const shaft = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.35, 7), mats.darkTimber));
    shaft.position.set(0.05, -0.1, 0.14);
    const tip = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 6), mats.steel));
    tip.position.set(0.05, 1.15, 0.14);
    rightArm.add(shaft, tip);
  } else if (v.job === 'Mercenary') {
    // Cloak mantle + steel pauldrons + halberd
    const cloak = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 1.15, 10, 1, false, Math.PI * 0.6, Math.PI * 1.8), new THREE.MeshStandardMaterial({ color: '#2b201e', roughness: 0.9, side: THREE.DoubleSide })));
    cloak.position.set(0, 0.92, -0.04);
    body.add(cloak);
    for (const sx of [-1, 1]) {
      const pdr = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.steel));
      pdr.position.set(sx * 0.31, 1.48, 0);
      body.add(pdr);
    }
    const helm = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.26, 12), mats.iron));
    helm.position.y = 0.31;
    head.add(helm);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.36), mats.bannerRed);
    crest.position.set(0, 0.47, 0);
    head.add(crest);

    const pole = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.5, 7), mats.darkTimber));
    pole.position.set(0.06, -0.05, 0.15);
    const axe = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.04), mats.steel));
    axe.position.set(0.16, 1.0, 0.15);
    rightArm.add(pole, axe);
  } else if (v.job === 'Farmer') {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#cfa95b', roughness: 0.92 });
    const brim = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.04, 14), hatMat));
    brim.position.y = 0.39;
    const top = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 12), hatMat));
    top.position.y = 0.48;
    head.add(brim, top);
    const handle = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.7, 6), mats.timber));
    handle.position.set(0.04, -0.22, 0.12);
    rightArm.add(handle);
  } else if (v.job === 'Baker') {
    const cap = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mats.clothCream));
    cap.position.y = 0.42;
    cap.scale.set(1, 0.65, 1);
    head.add(cap);
  } else if (v.job === 'Blacksmith') {
    const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), mats.timber);
    hHandle.rotation.x = Math.PI / 2;
    hHandle.position.set(0, -0.58, 0.22);
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.22), mats.iron);
    hHead.position.set(0, -0.58, 0.48);
    rightArm.add(hHandle, hHead);
  } else if (v.job === 'Scholar') {
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.07), mats.bannerRed);
    book.position.set(0.08, -0.52, 0.14);
    leftArm.add(book);
  } else if (v.job === 'Builder') {
    // Carpenter leather tool pouch & oak mallet
    const apron = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.34), new THREE.MeshStandardMaterial({ color: '#6c492b', roughness: 0.85 })));
    apron.position.set(0, 1.0, 0.04);
    body.add(apron);
    const cap = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.14, 10), new THREE.MeshStandardMaterial({ color: '#9c6e3b', roughness: 0.88 })));
    cap.position.y = 0.31;
    head.add(cap);
    const mHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), mats.timber);
    mHandle.rotation.x = Math.PI / 2;
    mHandle.position.set(0, -0.56, 0.2);
    const mHead = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.26, 8), mats.darkTimber);
    mHead.rotation.z = Math.PI / 2;
    mHead.position.set(0, -0.56, 0.46);
    rightArm.add(mHandle, mHead);
  }

  // Elder walking cane
  if (v.lifeStage === 'Elder' && v.job !== 'Guard' && v.job !== 'Mercenary') {
    const cane = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 1.05, 6), mats.darkTimber));
    cane.position.set(0.04, -0.45, 0.12);
    rightArm.add(cane);
  }

  // Life-stage scale
  const s = v.lifeStage === 'Child' ? 0.62 : v.lifeStage === 'Youth' ? 0.86 : v.lifeStage === 'Elder' ? 0.94 : 1;
  body.scale.setScalar(s);
  if (v.lifeStage === 'Elder') {
    body.rotation.x = 0.1;
  }

  return {
    group,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    selectRing,
    statusOrb,
    tunicMat,
    hairMat,
    jobKey: v.job,
    lifeStageKey: v.lifeStage,
    hitProxy,
  };
}

// =========================================================================
// ARTICULATED 3D RAIDER RIG (Bandit & Dire Wolf)
// =========================================================================
export function buildRaiderRig(r: Raider, mats: MaterialLibrary): RaiderRig {
  const group = new THREE.Group();
  const limbs: THREE.Object3D[] = [];
  const bodyMats: THREE.MeshStandardMaterial[] = [];

  // Pulsing ground warning ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.86, 20),
    new THREE.MeshBasicMaterial({ color: 0xd9483b, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  if (r.kind === 'Wolf') {
    const furMat = new THREE.MeshStandardMaterial({ color: '#3b3c42', roughness: 0.92 });
    const darkFur = new THREE.MeshStandardMaterial({ color: '#24252a', roughness: 0.95 });
    bodyMats.push(furMat, darkFur);

    const torso = shadowOn(new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 6, 10), furMat));
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.62;
    group.add(torso);

    const head = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.36), darkFur));
    head.position.set(0, 0.78, 0.56);
    group.add(head);
    const snout = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 6), darkFur));
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.73, 0.84);
    group.add(snout);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), darkFur);
      ear.position.set(sx * 0.1, 0.97, 0.5);
      group.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 6), darkFur);
    tail.rotation.x = -Math.PI * 0.62;
    tail.position.set(0, 0.68, -0.58);
    group.add(tail);

    const legCoords = [
      [-0.14, 0.34], [0.14, 0.34], [-0.14, -0.32], [0.14, -0.32],
    ];
    for (const [lx, lz] of legCoords) {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.52, lz);
      const m = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.52, 7), furMat));
      m.position.y = -0.26;
      leg.add(m);
      group.add(leg);
      limbs.push(leg);
    }
  } else {
    const redMat = new THREE.MeshStandardMaterial({ color: '#7f241f', roughness: 0.82 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: '#221b19', roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#cf9f7a', roughness: 0.74 });
    bodyMats.push(redMat, hoodMat);

    for (const sx of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.15, 0.82, 0);
      const lm = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.82, 8), hoodMat));
      lm.position.y = -0.41;
      leg.add(lm);
      group.add(leg);
      limbs.push(leg);
    }
    const torso = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.65, 10), redMat));
    torso.position.y = 1.15;
    group.add(torso);
    const head = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat));
    head.position.y = 1.72;
    group.add(head);
    const hood = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.45, 9), hoodMat));
    hood.position.set(0, 1.9, -0.04);
    hood.rotation.x = -0.22;
    group.add(hood);

    // Curved saber
    const arm = new THREE.Group();
    arm.position.set(0.32, 1.4, 0);
    const am = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.56, 8), hoodMat));
    am.position.y = -0.28;
    const blade = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.12), mats.steel));
    blade.position.set(0, -0.25, 0.34);
    blade.rotation.x = 0.7;
    arm.add(am, blade);
    group.add(arm);
    limbs.push(arm);
  }

  // World-space floating HP bar
  const barY = r.kind === 'Wolf' ? 1.38 : 2.42;
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.14), new THREE.MeshBasicMaterial({ color: 0x161210, side: THREE.DoubleSide }));
  bg.position.y = barY;
  const hpBarFill = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.09), new THREE.MeshBasicMaterial({ color: 0xd9483b, side: THREE.DoubleSide }));
  hpBarFill.position.set(0, barY, 0.01);
  group.add(bg, hpBarFill);

  return { group, limbs, hpBarFill, bodyMats };
}

// =========================================================================
// COMPOSITE ARCHITECTURAL 3D MEDIEVAL BUILDINGS
// =========================================================================
function addPitchedRoof(
  parent: THREE.Group,
  w: number,
  d: number,
  h: number,
  yBase: number,
  mat: THREE.Material,
  mats: MaterialLibrary,
  roofSnowMeshes: THREE.Mesh[]
) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 - 0.35, 0);
  shape.lineTo(0, h);
  shape.lineTo(w / 2 + 0.35, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d + 0.7, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1 });
  geo.center();
  const roof = shadowOn(new THREE.Mesh(geo, mat));
  roof.position.y = yBase + h * 0.48;
  parent.add(roof);

  // Timber ridge beam cap
  const ridge = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, d + 0.85), mats.darkTimber));
  ridge.position.y = yBase + h * 0.96;
  parent.add(ridge);

  // Optional snow overlay cap for Winter
  const snowGeo = new THREE.ExtrudeGeometry(shape, { depth: d + 0.65, bevelEnabled: false });
  snowGeo.center();
  const snowCap = new THREE.Mesh(snowGeo, mats.snowCap);
  snowCap.position.y = yBase + h * 0.56;
  snowCap.scale.set(1.01, 0.35, 1.0);
  snowCap.visible = false;
  parent.add(snowCap);
  roofSnowMeshes.push(snowCap);
}

function addWindow(parent: THREE.Group, x: number, y: number, z: number, rotY: number, mats: MaterialLibrary, w = 0.75, h = 0.88) {
  const winGroup = new THREE.Group();
  winGroup.position.set(x, y, z);
  winGroup.rotation.y = rotY;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.1), mats.darkTimber);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.windowDay);
  pane.position.z = 0.06;
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.04), mats.darkTimber);
  barV.position.z = 0.07;
  const barH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.04), mats.darkTimber);
  barH.position.z = 0.07;
  winGroup.add(frame, pane, barV, barH);
  parent.add(winGroup);
}

function addChimney(parent: THREE.Group, x: number, y: number, z: number, h: number, mats: MaterialLibrary): THREE.Vector3 {
  const stack = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.9), mats.darkStone));
  stack.position.set(x, y + h / 2, z);
  const cap = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 1.12), mats.stone));
  cap.position.set(x, y + h + 0.1, z);
  parent.add(stack, cap);
  return new THREE.Vector3(x, y + h + 0.35, z);
}

function addBarrel(parent: THREE.Group, x: number, y: number, z: number, mats: MaterialLibrary) {
  const body = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.76, 10), mats.timber));
  body.position.set(x, y + 0.38, z);
  const hoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.02, 6, 12), mats.iron);
  hoop1.rotation.x = Math.PI / 2;
  hoop1.position.set(x, y + 0.56, z);
  const hoop2 = hoop1.clone();
  hoop2.position.y = y + 0.2;
  parent.add(body, hoop1, hoop2);
}

function buildScaffoldingGroup(w: number, d: number, h: number, mats: MaterialLibrary): THREE.Group {
  const sc = new THREE.Group();
  const hw = w * 0.56;
  const hd = d * 0.56;
  const postPositions: [number, number][] = [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
    [0, -hd],
    [0, hd],
  ];
  for (const [px, pz] of postPositions) {
    const post = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, h + 1.1, 6), mats.darkTimber));
    post.position.set(px, (h + 1.1) / 2, pz);
    sc.add(post);
  }
  const plankGeoX = new THREE.BoxGeometry(w * 1.18, 0.12, 0.52);
  const plankGeoZ = new THREE.BoxGeometry(0.52, 0.12, d * 1.18);
  for (const ly of [h * 0.42, h * 0.8]) {
    const px1 = shadowOn(new THREE.Mesh(plankGeoX, mats.timber));
    px1.position.set(0, ly, hd);
    const px2 = px1.clone();
    px2.position.z = -hd;
    const pz1 = shadowOn(new THREE.Mesh(plankGeoZ, mats.timber));
    pz1.position.set(hw, ly, 0);
    const pz2 = pz1.clone();
    pz2.position.x = -hw;
    sc.add(px1, px2, pz1, pz2);
  }
  // Stacked lumber beside the site
  for (let i = 0; i < 4; i++) {
    const plank = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.24), mats.timber));
    plank.position.set(-hw - 0.85, 0.14 + (i % 2) * 0.16, -0.4 + Math.floor(i / 2) * 0.34);
    plank.rotation.y = 0.25;
    sc.add(plank);
  }
  sc.visible = false;
  return sc;
}

function finalizeBuildableRig(rig: BuildingRig, w: number, d: number, h: number, mats: MaterialLibrary): BuildingRig {
  const buildTarget = new THREE.Group();
  const kids = [...rig.group.children];
  for (const child of kids) {
    rig.group.remove(child);
    buildTarget.add(child);
  }
  rig.group.add(buildTarget);
  const scaffolding = buildScaffoldingGroup(w, d, h, mats);
  rig.group.add(scaffolding);
  rig.buildTarget = buildTarget;
  rig.scaffolding = scaffolding;
  return rig;
}

export function buildBuildingMesh(b: Building, mats: MaterialLibrary): BuildingRig {
  const group = new THREE.Group();
  const roofSnowMeshes: THREE.Mesh[] = [];
  let smokeOrigin = new THREE.Vector3(0, 5.2, 0);
  let banner: THREE.Mesh | undefined;
  let cropRows: THREE.Mesh[] | undefined;
  let cropMat: THREE.MeshStandardMaterial | undefined;
  let brazierFlame: THREE.Mesh | undefined;
  let forgeGlow: THREE.PointLight | undefined;
  let rotor: THREE.Group | undefined;

  if (b.type === 'manor') {
    // Deep foundation plinth so hilltop placement stays grounded
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.4, 9.2), mats.darkStone));
    plinth.position.y = -0.9;
    group.add(plinth);

    // Curtain courtyard wall with crenellations
    const wallH = 2.4;
    const makeWall = (x: number, z: number, w: number, d: number) => {
      const m = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), mats.stone));
      m.position.set(x, wallH / 2 + 0.2, z);
      group.add(m);
    };
    makeWall(0, -4.1, 11.4, 0.7);
    makeWall(-5.4, 0, 0.7, 8.6);
    makeWall(5.4, 0, 0.7, 8.6);
    makeWall(-3.4, 4.1, 4.6, 0.7);
    makeWall(3.4, 4.1, 4.6, 0.7);

    // Grand main keep
    const keep = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.8, 4.6), mats.stone));
    keep.position.set(0, 2.6, -1.0);
    group.add(keep);
    addPitchedRoof(group, 7.0, 4.8, 2.9, 5.0, mats.slate, mats, roofSnowMeshes);

    // Twin corner turret towers with conical roofs
    for (const tx of [-4.0, 4.0]) {
      const tower = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 6.8, 12), mats.darkStone));
      tower.position.set(tx, 3.6, -1.0);
      group.add(tower);
      const cone = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(1.85, 2.9, 12), mats.slate));
      cone.position.set(tx, 8.4, -1.0);
      group.add(cone);
      const spire = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.brass);
      spire.position.set(tx, 9.9, -1.0);
      group.add(spire);
      const snowCone = new THREE.Mesh(new THREE.ConeGeometry(1.86, 1.3, 12), mats.snowCap);
      snowCone.position.set(tx, 9.25, -1.0);
      snowCone.visible = false;
      group.add(snowCone);
      roofSnowMeshes.push(snowCone);
    }

    // Heraldic banner pole & waving cloth
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.4, 6), mats.darkTimber);
    pole.position.set(0, 9.2, -1.0);
    group.add(pole);
    banner = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.9, 6, 1), mats.bannerRed);
    banner.position.set(0.95, 10.35, -1.0);
    group.add(banner);

    // Arched oak gatehouse door
    const gate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 0.35), mats.darkTimber);
    gate.position.set(0, 1.55, 1.32);
    group.add(gate);
    addWindow(group, -1.9, 3.4, 1.32, 0, mats, 0.85, 1.2);
    addWindow(group, 1.9, 3.4, 1.32, 0, mats, 0.85, 1.2);
    addWindow(group, 0, 3.6, 1.32, 0, mats, 0.75, 1.0);
    smokeOrigin = addChimney(group, 2.2, 5.1, -2.5, 2.4, mats);

    return { group, smokeOrigin, banner, roofSnowMeshes };
  }

  if (b.type === 'farm') {
    // Tilled dark loam field
    const plot = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.25, 6.2), mats.soil), false, true);
    plot.position.y = 0.08;
    group.add(plot);

    // Split-rail timber fence around perimeter
    const addFence = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = Math.atan2(z2 - z1, x2 - x1);
      const f = new THREE.Group();
      f.position.set((x1 + x2) / 2, 0.15, (z1 + z2) / 2);
      f.rotation.y = -ang;
      const r1 = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.08), mats.timber));
      r1.position.y = 0.72;
      const r2 = r1.clone();
      r2.position.y = 0.38;
      f.add(r1, r2);
      const posts = Math.max(2, Math.floor(len / 2.2) + 1);
      for (let i = 0; i < posts; i++) {
        const px = -len / 2 + (i / (posts - 1)) * len;
        const p = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), mats.darkTimber));
        p.position.set(px, 0.45, 0);
        f.add(p);
      }
      group.add(f);
    };
    addFence(-4.5, -3.3, 4.5, -3.3);
    addFence(-4.5, 3.3, -1.0, 3.3);
    addFence(1.0, 3.3, 4.5, 3.3);
    addFence(-4.5, -3.3, -4.5, 3.3);
    addFence(4.5, -3.3, 4.5, 3.3);

    // Growing wheat stalks
    cropMat = new THREE.MeshStandardMaterial({ color: 0x6ea149, roughness: 0.9 });
    cropRows = [];
    for (let rz = -2.4; rz <= 2.4; rz += 0.95) {
      const row = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.7, 0.45), cropMat), true, true);
      row.position.set(0, 0.2, rz);
      group.add(row);
      cropRows.push(row);
    }

    // Hay bale + scarecrow
    const bale = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.85, 10), mats.hay));
    bale.rotation.z = Math.PI / 2;
    bale.position.set(3.5, 0.65, 2.3);
    group.add(bale);

    const sc = new THREE.Group();
    sc.position.set(-3.2, 0.2, -1.6);
    const pole = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6), mats.darkTimber));
    pole.position.y = 1.0;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.08), mats.darkTimber);
    cross.position.y = 1.45;
    const scHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), mats.hay);
    scHead.position.y = 1.85;
    const scHat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 8), mats.darkTimber);
    scHat.position.y = 2.08;
    sc.add(pole, cross, scHead, scHat);
    group.add(sc);

    return finalizeBuildableRig({ group, smokeOrigin, cropRows, cropMat, roofSnowMeshes }, 8.8, 6.4, 2.2, mats);
  }

  if (b.type === 'chapel') {
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.4, 8.2), mats.darkStone));
    plinth.position.y = -0.3;
    group.add(plinth);
    const nave = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.6, 6.8), mats.stone));
    nave.position.set(0, 2.0, 0.4);
    group.add(nave);
    addPitchedRoof(group, 5.0, 7.0, 2.4, 3.8, mats.slate, mats, roofSnowMeshes);

    // Tall stone bell tower & bronze bell
    const tower = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.8, 2.6), mats.stone));
    tower.position.set(0, 3.6, -2.5);
    group.add(tower);
    const spire = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(2.0, 3.5, 4), mats.slate));
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 8.75, -2.5);
    group.add(spire);
    // Gilded cross
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), mats.brass);
    cv.position.set(0, 10.9, -2.5);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.12), mats.brass);
    ch.position.set(0, 11.1, -2.5);
    group.add(cv, ch);
    // Door & glowing lancet windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.2), mats.darkTimber);
    door.position.set(0, 1.3, 3.82);
    group.add(door);
    for (const wz of [-0.5, 1.4]) {
      addWindow(group, -2.42, 2.2, wz, -Math.PI / 2, mats, 0.55, 1.45);
      addWindow(group, 2.42, 2.2, wz, Math.PI / 2, mats, 0.55, 1.45);
    }
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes }, 5.6, 8.2, 5.6, mats);
  }

  if (b.type === 'watchtower') {
    const base = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.25, 1.6, 8), mats.darkStone));
    base.position.y = 0.2;
    group.add(base);
    const shaft = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 5.2, 8), mats.stone));
    shaft.position.y = 3.2;
    group.add(shaft);
    // Overhanging wooden hoarding gallery
    const gallery = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 3.8), mats.darkTimber));
    gallery.position.y = 6.1;
    group.add(gallery);
    const cone = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(3.05, 2.4, 4), mats.terracotta));
    cone.rotation.y = Math.PI / 4;
    cone.position.y = 7.9;
    group.add(cone);
    // Signal brazier
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.28, 0.3, 8), mats.iron);
    bowl.position.set(0, 6.85, 2.1);
    brazierFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.65, 7),
      new THREE.MeshBasicMaterial({ color: 0xff9f38 })
    );
    brazierFlame.position.set(0, 7.25, 2.1);
    group.add(bowl, brazierFlame);
    return finalizeBuildableRig({ group, smokeOrigin, brazierFlame, roofSnowMeshes }, 4.2, 4.2, 6.2, mats);
  }

  if (b.type === 'market') {
    const base = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.5, 4.8), mats.cobble), false, true);
    base.position.y = 0.15;
    group.add(base);
    // Corner oak posts supporting open pavilion roof
    for (const px of [-3.1, 3.1]) {
      for (const pz of [-1.9, 1.9]) {
        const post = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.7, 7), mats.darkTimber));
        post.position.set(px, 1.55, pz);
        group.add(post);
      }
    }
    addPitchedRoof(group, 6.8, 4.4, 1.7, 2.85, mats.thatch, mats, roofSnowMeshes);
    // Colorful market awnings & stalls
    const stallMat = [mats.bannerRed, mats.clothSage];
    [-1.6, 1.6].forEach((sx, i) => {
      const table = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 1.1), mats.timber));
      table.position.set(sx, 0.8, 0.4);
      const awning = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.4), stallMat[i]));
      awning.position.set(sx, 2.15, 0.6);
      awning.rotation.x = 0.25;
      group.add(table, awning);
    });
    addBarrel(group, -2.9, 0.4, 1.1, mats);
    addBarrel(group, 2.8, 0.4, 1.2, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes }, 7.2, 4.8, 3.6, mats);
  }

  if (b.type === 'smithy') {
    const floor = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.6, 4.8), mats.darkStone), false, true);
    floor.position.y = 0.1;
    group.add(floor);
    const backHouse = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.8), mats.stone));
    backHouse.position.set(-1.1, 1.7, -0.2);
    group.add(backHouse);
    addPitchedRoof(group, 6.0, 4.4, 1.9, 3.1, mats.slate, mats, roofSnowMeshes);
    // Glowing forge hearth
    const hearth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.4), mats.brick));
    hearth.position.set(1.5, 1.0, -0.6);
    const coals = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.95), new THREE.MeshBasicMaterial({ color: 0xff7020 }));
    coals.position.set(1.5, 1.72, -0.6);
    forgeGlow = new THREE.PointLight(0xff7d2b, 4.5, 9);
    forgeGlow.position.set(1.5, 2.1, -0.6);
    group.add(hearth, coals, forgeGlow);
    // Iron anvil on stump
    const stump = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.55, 8), mats.darkTimber));
    stump.position.set(1.6, 0.62, 1.0);
    const anvil = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 0.3), mats.iron));
    anvil.position.set(1.6, 1.02, 1.0);
    group.add(stump, anvil);
    smokeOrigin = addChimney(group, 1.5, 3.6, -0.6, 2.2, mats);
    return finalizeBuildableRig({ group, smokeOrigin, forgeGlow, roofSnowMeshes }, 6.2, 4.8, 3.8, mats);
  }

  if (b.type === 'timber_mill') {
    const floor = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.5, 4.4), mats.timber), false, true);
    floor.position.y = 0.05;
    group.add(floor);
    const body = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 3.4), mats.timber));
    body.position.set(-0.7, 1.5, -0.2);
    group.add(body);
    addPitchedRoof(group, 4.6, 3.8, 1.6, 2.75, mats.thatch, mats, roofSnowMeshes);
    // Stacked freshly cut pine logs
    const logMat = new THREE.MeshStandardMaterial({ color: '#6b4728', roughness: 0.9 });
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 3 - row; i++) {
        const log = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.8, 8), logMat));
        log.rotation.x = Math.PI / 2;
        log.position.set(1.9 + i * 0.48 + row * 0.24, 0.52 + row * 0.38, 0.3);
        group.add(log);
      }
    }
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes }, 6.4, 4.4, 3.4, mats);
  }

  if (b.type === 'quarry') {
    const base = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.6, 5.2), mats.darkStone), false, true);
    base.position.y = 0.1;
    group.add(base);
    // Cut granite boulders
    for (const [bx, bz, s] of [[-1.6, -1.0, 1.1], [-0.4, -1.3, 0.85], [1.4, -0.6, 0.95]]) {
      const rock = shadowOn(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mats.stone));
      rock.position.set(bx, s * 0.65, bz);
      group.add(rock);
    }
    // Wooden A-frame lifting crane
    const post1 = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 6), mats.darkTimber));
    post1.position.set(0.6, 2.1, 0.8);
    post1.rotation.z = 0.25;
    const arm = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.18), mats.timber));
    arm.position.set(1.6, 3.6, 0.8);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 5), mats.rope);
    rope.position.set(2.8, 2.6, 0.8);
    group.add(post1, arm, rope);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes }, 6.6, 5.2, 3.8, mats);
  }

  if (b.type === 'windmill') {
    const base = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.55, 1.5, 10), mats.darkStone));
    base.position.y = 0.25;
    group.add(base);
    const tower = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.42, 2.05, 6.2, 10), mats.plaster));
    tower.position.y = 4.05;
    group.add(tower);
    const cap = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.15, 10), mats.thatch));
    cap.position.y = 8.15;
    group.add(cap);
    // Rotating 4-blade timber & canvas sail rotor
    rotor = new THREE.Group();
    rotor.position.set(0, 6.3, 1.72);
    const hub = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.72, 8), mats.darkTimber));
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.1, 0.12), mats.darkTimber));
      spar.position.y = 2.05;
      const sail = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.86, 3.15, 0.04), mats.clothCream));
      sail.position.set(0.45, 2.2, 0.04);
      arm.add(spar, sail);
      rotor.add(arm);
    }
    group.add(rotor);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.2), mats.darkTimber);
    door.position.set(0, 1.0, 2.2);
    group.add(door);
    addBarrel(group, -2.1, 0.15, 1.2, mats);
    return finalizeBuildableRig({ group, smokeOrigin: new THREE.Vector3(0, 9.2, 0), roofSnowMeshes, rotor }, 5.0, 5.0, 6.8, mats);
  }

  if (b.type === 'builder_yard') {
    const pad = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 5.0), mats.cobble), false, true);
    pad.position.y = 0.08;
    group.add(pad);
    const shed = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.5, 3.6), mats.timber));
    shed.position.set(-0.9, 1.5, -0.3);
    group.add(shed);
    addPitchedRoof(group, 4.9, 4.0, 1.55, 2.75, mats.thatch, mats, roofSnowMeshes);
    // Sawhorse & timber beam stack
    for (let i = 0; i < 4; i++) {
      const beam = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.28), mats.timber));
      beam.position.set(1.9, 0.4 + i * 0.24, 0.4 + (i % 2) * 0.35);
      beam.rotation.y = 0.12;
      group.add(beam);
    }
    // Crane jib pole for lifting framing timbers
    const mast = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 7), mats.darkTimber));
    mast.position.set(2.3, 2.35, -1.2);
    const jib = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), mats.darkTimber));
    jib.position.set(1.4, 4.25, -1.2);
    group.add(mast, jib);
    addWindow(group, -0.9, 1.6, 1.54, 0, mats, 0.85, 0.72);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes }, 6.8, 5.0, 3.8, mats);
  }

  if (b.type === 'granary') {
    // Raised stone staddle pillars keeping wheat dry
    for (const px of [-2.1, 0, 2.1]) {
      for (const pz of [-1.4, 1.4]) {
        const pillar = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 8), mats.stone));
        pillar.position.set(px, 0.4, pz);
        group.add(pillar);
      }
    }
    const floor = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 4.0), mats.darkTimber));
    floor.position.y = 0.92;
    group.add(floor);
    const body = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.1, 3.6), mats.timber));
    body.position.y = 2.6;
    group.add(body);
    addPitchedRoof(group, 5.7, 4.1, 2.1, 4.15, mats.thatch, mats, roofSnowMeshes);
    // Grain loading chute & flour sacks
    const chute = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 1.3), mats.darkTimber));
    chute.position.set(0, 1.4, 2.15);
    chute.rotation.x = 0.32;
    group.add(chute);
    addBarrel(group, -1.8, 0.1, 2.2, mats);
    addBarrel(group, 1.8, 0.1, 2.2, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes }, 5.8, 4.4, 4.6, mats);
  }

  if (b.type === 'guildhall') {
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.3, 6.2), mats.darkStone));
    plinth.position.y = -0.15;
    group.add(plinth);
    const lower = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.0, 2.8, 5.4), mats.stone));
    lower.position.y = 1.85;
    group.add(lower);
    const upper = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.45, 5.9), mats.tudorWall));
    upper.position.y = 4.35;
    group.add(upper);
    addPitchedRoof(group, 8.9, 6.2, 2.8, 5.55, mats.slate, mats, roofSnowMeshes);
    // Central civic turret & brass emblem
    const turret = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), mats.stone));
    turret.position.set(0, 7.6, 0);
    const spire = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.3, 4), mats.slate));
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 9.95, 0);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 16), mats.brass);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 4.4, 3.0);
    group.add(turret, spire, badge);
    // Fluttering civic banner
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 6), mats.darkTimber);
    pole.position.set(3.2, 5.9, 2.6);
    banner = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.06), mats.bannerRed);
    banner.position.set(3.65, 6.65, 2.6);
    group.add(pole, banner);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.15, 0.25), mats.darkTimber);
    door.position.set(0, 1.5, 2.75);
    group.add(door);
    addWindow(group, -2.6, 4.3, 2.98, 0, mats, 0.85, 1.15);
    addWindow(group, 2.6, 4.3, 2.98, 0, mats, 0.85, 1.15);
    addWindow(group, -2.6, 2.0, 2.74, 0, mats, 0.72, 0.9);
    addWindow(group, 2.6, 2.0, 2.74, 0, mats, 0.72, 0.9);
    smokeOrigin = addChimney(group, -3.1, 5.4, -1.6, 2.5, mats);
    return finalizeBuildableRig({ group, smokeOrigin, banner, roofSnowMeshes }, 8.6, 6.2, 6.2, mats);
  }

  if (b.type === 'barracks') {
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.1, 5.6), mats.darkStone));
    plinth.position.y = -0.1;
    group.add(plinth);
    const hall = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.1, 4.8), mats.stone));
    hall.position.y = 1.95;
    group.add(hall);
    addPitchedRoof(group, 7.2, 5.2, 2.15, 3.5, mats.terracotta, mats, roofSnowMeshes);
    // Wall shields & watch pennant
    for (const sx of [-2.0, 2.0]) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 10), mats.bannerRed);
      sh.rotation.x = Math.PI / 2;
      sh.position.set(sx, 2.3, 2.46);
      group.add(sh);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.05, 0.22), mats.darkTimber);
    door.position.set(0, 1.4, 2.44);
    group.add(door);
    // Training dummy out front
    const dPost = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.65, 6), mats.darkTimber));
    dPost.position.set(2.9, 0.95, 3.1);
    const dCross = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.12), mats.timber));
    dCross.position.set(2.9, 1.42, 3.1);
    const dHead = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.hay));
    dHead.position.set(2.9, 1.85, 3.1);
    group.add(dPost, dCross, dHead);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 6), mats.darkTimber);
    pole.position.set(-2.9, 4.9, 1.8);
    banner = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.2, 0.06), mats.bannerRed);
    banner.position.set(-2.5, 5.6, 1.8);
    group.add(pole, banner);
    return finalizeBuildableRig({ group, smokeOrigin, banner, roofSnowMeshes }, 7.6, 5.6, 4.4, mats);
  }

  // Standard Tudor half-timbered buildings: Cottage, Bakery, Tavern, Apothecary, Bank, Weaver
  const w = b.type === 'tavern' ? 6.2 : b.type === 'bank' ? 5.8 : 4.8;
  const d = b.type === 'tavern' ? 4.8 : 4.0;
  const h = b.type === 'tavern' || b.type === 'bank' ? 3.5 : 2.65;
  const wallMat = b.type === 'bank' ? mats.stone : mats.tudorWall;
  const roofMat =
    b.type === 'tavern' || b.type === 'bakery'
      ? mats.terracotta
      : b.type === 'apothecary'
        ? mats.apothecaryRoof
        : b.type === 'weaver'
          ? mats.weaverRoof
          : b.type === 'bank'
            ? mats.slate
            : mats.thatch;

  const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 1.1, d + 0.35), mats.darkStone));
  plinth.position.y = -0.15;
  group.add(plinth);

  const mainBox = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat));
  mainBox.position.y = 0.4 + h / 2;
  group.add(mainBox);

  // Overhanging upper story jetty on Tavern
  if (b.type === 'tavern') {
    const jetty = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 1.75, d + 0.6), mats.tudorWall));
    jetty.position.y = 0.4 + h * 0.72;
    group.add(jetty);
    addBarrel(group, w * 0.42, 0.38, d * 0.62, mats);
    addBarrel(group, w * 0.25, 0.38, d * 0.65, mats);
  }

  addPitchedRoof(group, w + 0.45, d + 0.45, b.type === 'tavern' ? 2.45 : 2.15, 0.4 + h, roofMat, mats, roofSnowMeshes);

  // Bakery brick dome oven
  if (b.type === 'bakery') {
    const oven = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), mats.brick));
    oven.position.set(w * 0.5 + 0.6, 0.45, 0);
    group.add(oven);
  }

  // Bank classical portico pillars
  if (b.type === 'bank') {
    for (const px of [-1.4, 1.4]) {
      const col = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.9, 10), mats.plaster));
      col.position.set(px, 1.8, d * 0.5 + 0.55);
      group.add(col);
    }
    const lintel = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 1.2), mats.stone));
    lintel.position.set(0, 3.35, d * 0.5 + 0.45);
    group.add(lintel);
  }

  // Framed wooden door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.18), mats.darkTimber);
  door.position.set(0, 1.22, d / 2 + 0.06);
  group.add(door);

  // Warm windows on front & back
  addWindow(group, -w * 0.28, 1.85, d / 2 + 0.04, 0, mats);
  addWindow(group, w * 0.28, 1.85, d / 2 + 0.04, 0, mats);
  addWindow(group, 0, 1.85, -d / 2 - 0.04, Math.PI, mats);

  // Chimney
  smokeOrigin = addChimney(group, w * 0.3, 0.4 + h, -d * 0.2, 2.4, mats);

  return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes }, w + 0.5, d + 0.5, h + 1.2, mats);
}
