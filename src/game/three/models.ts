import * as THREE from 'three';
import { Building, BurgageExtension, Raider, Villager } from '../types';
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
  levelDecor?: { lv2: THREE.Group; lv3: THREE.Group };
  farmVisuals?: {
    furrows: THREE.Group;
    sprouts: THREE.Group;
    wheatGreen: THREE.Group;
    wheatGold: THREE.Group;
    sheaves: THREE.Group;
    plow: THREE.Group;
  };
  boat?: THREE.Group;
  clockHands?: { hour: THREE.Mesh; minute: THREE.Mesh };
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

  // ---- Realistic 7.5-head medieval human proportions ----
  const hash = (s: string) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0) / 4294967296;
  };
  const vSeed = hash(v.id);
  const linenMat = new THREE.MeshStandardMaterial({ color: '#e6dcc8', roughness: 0.92 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#4c321d', roughness: 0.78 });
  const cloakMat = new THREE.MeshStandardMaterial({
    color: v.job === 'Mercenary' ? '#2c221f' : v.job === 'Guard' ? '#4f241f' : '#3d4738',
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  // Grounded subtle selection ring (visible when selected)
  const selectRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.7, 28),
    new THREE.MeshBasicMaterial({ color: 0xf4c45c, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  selectRing.rotation.x = -Math.PI / 2;
  selectRing.position.y = 0.08;
  selectRing.visible = false;
  group.add(selectRing);

  // Subtle critical need orb (only visible when sick or starving)
  const statusOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({ color: 0xd9483b, emissive: 0x8f1f18, emissiveIntensity: 0.6, roughness: 0.35 })
  );
  statusOrb.position.y = 2.38;
  statusOrb.visible = false;
  group.add(statusOrb);

  // Invisible simplified raycast proxy cylinder for crisp clicking
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 2.08, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 1.02;
  hitProxy.userData.villagerId = v.id;
  group.add(hitProxy);

  // ---- Tapered Legs & Turned Leather Boots (hip pivot at y = 0.88) ----
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.88, 0);
    const thigh = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.076, 0.45, 10), pantsMat));
    thigh.position.y = -0.22;
    thigh.scale.set(0.98, 1, 1.06);
    leg.add(thigh);
    const calf = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.056, 0.35, 10), bootMat));
    calf.position.y = -0.60;
    leg.add(calf);
    const cuff = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.076, 0.06, 10), leatherMat));
    cuff.position.y = -0.46;
    leg.add(cuff);
    const foot = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.095, 0.23), bootMat));
    foot.position.set(0, -0.80, 0.055);
    const toe = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), bootMat));
    toe.position.set(0, -0.81, 0.16);
    toe.scale.set(1.0, 0.78, 1.25);
    leg.add(foot, toe);
    return leg;
  };
  const leftLeg = makeLeg(-0.115);
  const rightLeg = makeLeg(0.115);
  body.add(leftLeg, rightLeg);

  // ---- Skirt / Flared Medieval Tunic Hem ----
  const isDress = v.sex === 'Female' && v.job !== 'Guard' && v.job !== 'Mercenary';
  if (isDress) {
    const skirt = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 0.68, 14), tunicMat));
    skirt.position.y = 0.66;
    skirt.scale.set(1.02, 1, 0.88);
    body.add(skirt);
    // Crisp linen front apron
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.56, 0.03), linenMat);
    apron.position.set(0, 0.70, 0.22);
    apron.rotation.x = -0.14;
    body.add(apron);
  } else {
    const hem = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.265, 0.34, 12), tunicMat));
    hem.position.y = 0.82;
    hem.scale.set(1.06, 1, 0.80);
    body.add(hem);
  }

  // ---- Tapered Realistic Torso / Surcoat ----
  const torso = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.19, 0.56, 12), tunicMat));
  torso.position.y = 1.22;
  torso.scale.set(1.12, 1, 0.74);
  body.add(torso);

  // Linen undertunic collar & shoulder mantle
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.165, 0.10, 12), linenMat);
  collar.position.y = 1.50;
  body.add(collar);
  const mantle = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.265, 0.16, 12), v.job === 'Guard' ? mats.steel : cloakMat));
  mantle.position.y = 1.44;
  mantle.scale.set(1.12, 1, 0.78);
  body.add(mantle);

  // Leather waist belt, brass buckle & hanging side pouch
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.065, 12), beltMat);
  belt.position.y = 0.98;
  belt.scale.set(1.12, 1, 0.79);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.072, 0.04), mats.brass);
  buckle.position.set(0, 0.98, 0.175);
  const pouch = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.08), leatherMat));
  pouch.position.set(-0.22, 0.88, 0.07);
  body.add(belt, buckle, pouch);

  // Work aprons for crafters
  if (v.job === 'Blacksmith' || v.job === 'Baker' || v.job === 'Apothecary' || v.job === 'Weaver' || v.job === 'Builder') {
    const apronMat = v.job === 'Blacksmith' || v.job === 'Builder' ? leatherMat : linenMat;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.04), apronMat);
    apron.position.set(0, 0.90, 0.185);
    body.add(apron);
  }

  // ---- Slim Tapered Arms (shoulder pivot at y = 1.43) ----
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.275, 1.43, 0);
    const cap = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), tunicMat));
    arm.add(cap);
    const sleeve = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.058, 0.34, 9), tunicMat));
    sleeve.position.y = -0.17;
    arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 8), linenMat);
    cuff.position.y = -0.34;
    arm.add(cuff);
    const forearm = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.046, 0.25, 9), skinMat));
    forearm.position.y = -0.46;
    arm.add(forearm);
    const hand = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.054, 8, 7), skinMat));
    hand.position.y = -0.60;
    hand.scale.set(0.88, 1.15, 0.72);
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // ---- Realistic Head & Sculpted Features ----
  const head = new THREE.Group();
  head.position.set(0, 1.54, 0);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 10), skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  // Slightly smaller, oval cranium + tapered jaw/chin for adult realism
  const cranium = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), skinMat));
  cranium.position.y = 0.21;
  cranium.scale.set(0.88, 1.06, 0.96);
  head.add(cranium);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.20, 0.168);
  head.add(nose);

  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), eyeMat);
    eye.position.set(sx * 0.056, 0.232, 0.148);
    head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.016), hairMat);
    brow.position.set(sx * 0.056, 0.256, 0.152);
    head.add(brow);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), skinMat);
    ear.position.set(sx * 0.152, 0.205, 0);
    ear.scale.set(0.6, 1.0, 0.85);
    head.add(ear);
  }

  // Hair cap / braid / wimple / beard
  const hairCap = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.184, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat));
  hairCap.position.set(0, 0.222, -0.012);
  hairCap.scale.set(0.90, 1.04, 0.98);
  head.add(hairCap);

  if (v.sex === 'Female') {
    if (vSeed < 0.58 && v.job !== 'Guard' && v.job !== 'Mercenary') {
      // Authentic medieval linen headcloth / wimple
      const wimple = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.18, 12), linenMat));
      wimple.position.set(0, 0.295, -0.01);
      head.add(wimple);
    } else {
      const bun = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), hairMat));
      bun.position.set(0, 0.18, -0.17);
      head.add(bun);
    }
  } else if (v.age >= 28 && vSeed < 0.62) {
    const beard = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.115, 9, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hairMat));
    beard.position.set(0, 0.125, 0.068);
    beard.scale.set(0.92, 1.05, 0.85);
    head.add(beard);
  }

  // ---- Role-Specific Authentic Medieval Gear & Headgear ----
  if (v.job === 'Guard') {
    // Mail aventail & kettle helm
    const aventail = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.14, 12), mats.iron);
    aventail.position.y = 0.08;
    head.add(aventail);
    const dome = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.steel));
    dome.position.y = 0.245;
    const brim = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.036, 14), mats.steel));
    brim.position.y = 0.258;
    head.add(dome, brim);
    // Painted wooden heater shield
    const shield = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.54, 0.045), mats.bannerRed));
    shield.position.set(-0.07, -0.44, 0.13);
    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 0.032), mats.iron);
    shieldRim.position.set(-0.07, -0.44, 0.12);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), mats.brass);
    boss.position.set(-0.07, -0.44, 0.16);
    leftArm.add(shieldRim, shield, boss);
    // Ash spear with leaf blade
    const shaft = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.35, 7), mats.darkTimber));
    shaft.position.set(0.05, -0.05, 0.13);
    const tip = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), mats.steel));
    tip.position.set(0.05, 1.2, 0.13);
    rightArm.add(shaft, tip);
  } else if (v.job === 'Mercenary') {
    // Full wool cloak + steel pauldrons + nasal helm + halberd
    const cloak = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.38, 1.18, 10, 1, false, Math.PI * 0.58, Math.PI * 1.84), cloakMat));
    cloak.position.set(0, 0.94, -0.04);
    body.add(cloak);
    for (const sx of [-1, 1]) {
      const pdr = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mats.steel));
      pdr.position.set(sx * 0.27, 1.47, 0);
      pdr.scale.set(1.15, 0.78, 1.0);
      body.add(pdr);
    }
    const helm = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.21, 0.24, 12), mats.iron));
    helm.position.y = 0.27;
    const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.04), mats.steel);
    nasal.position.set(0, 0.20, 0.195);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.30), mats.bannerRed);
    crest.position.set(0, 0.42, 0);
    head.add(helm, nasal, crest);
    const pole = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.45, 7), mats.darkTimber));
    pole.position.set(0.06, -0.02, 0.14);
    const axe = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.30, 0.032), mats.steel));
    axe.position.set(0.15, 0.98, 0.14);
    const spike = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.26, 5), mats.steel));
    spike.position.set(0.06, 1.32, 0.14);
    rightArm.add(pole, axe, spike);
  } else if (v.job === 'Farmer') {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#c4a157', roughness: 0.94 });
    const brim = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.032, 14), hatMat));
    brim.position.y = 0.335;
    const crown = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.17, 0.15, 12), hatMat));
    crown.position.y = 0.41;
    head.add(brim, crown);
    // Wooden pitchfork / hoe
    const handle = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.75, 6), mats.timber));
    handle.position.set(0.04, -0.18, 0.12);
    const headBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), mats.iron);
    headBar.position.set(0.04, 0.72, 0.12);
    rightArm.add(handle, headBar);
  } else if (v.job === 'Baker') {
    const cap = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), linenMat));
    cap.position.y = 0.36;
    cap.scale.set(1.05, 0.62, 1.05);
    head.add(cap);
  } else if (v.job === 'Blacksmith') {
    const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6), mats.timber);
    hHandle.rotation.x = Math.PI / 2;
    hHandle.position.set(0, -0.58, 0.18);
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.20), mats.iron);
    hHead.position.set(0, -0.58, 0.42);
    rightArm.add(hHandle, hHead);
  } else if (v.job === 'Scholar') {
    const hood = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.20, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#3b3248', roughness: 0.9 })));
    hood.position.set(0, 0.30, -0.02);
    head.add(hood);
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.06), mats.bannerRed);
    book.position.set(0.07, -0.50, 0.13);
    leftArm.add(book);
  } else if (v.job === 'Builder') {
    const cap = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.195, 0.12, 10), new THREE.MeshStandardMaterial({ color: '#7a5934', roughness: 0.9 })));
    cap.position.y = 0.295;
    head.add(cap);
    const mHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.60, 6), mats.timber);
    mHandle.rotation.x = Math.PI / 2;
    mHandle.position.set(0, -0.56, 0.18);
    const mHead = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 8), mats.darkTimber);
    mHead.rotation.z = Math.PI / 2;
    mHead.position.set(0, -0.56, 0.42);
    rightArm.add(mHandle, mHead);
  } else if (v.job === 'Hunter') {
    const hood = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#334d34', roughness: 0.9 })));
    hood.position.set(0, 0.3, -0.02);
    head.add(hood);
    const quiver = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.45, 7), leatherMat));
    quiver.position.set(0.12, 1.25, -0.2);
    quiver.rotation.z = -0.35;
    body.add(quiver);
    const bow = shadowOn(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 6, 12, Math.PI), mats.timber));
    bow.rotation.y = Math.PI / 2;
    bow.rotation.z = -Math.PI / 2;
    bow.position.set(-0.04, -0.45, 0.14);
    leftArm.add(bow);
  } else if (v.job === 'Forager') {
    const basket = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.22, 8), mats.hay));
    basket.position.set(0.04, -0.58, 0.12);
    const berryTop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 6), mats.bannerRed);
    berryTop.scale.set(1, 0.55, 1);
    berryTop.position.set(0.04, -0.48, 0.12);
    leftArm.add(basket, berryTop);
  } else if (v.job === 'OxHandler') {
    const hat = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.09, 12), leatherMat));
    hat.position.y = 0.33;
    head.add(hat);
    const goad = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 1.9, 6), mats.timber));
    goad.position.set(0.04, -0.15, 0.12);
    rightArm.add(goad);
  } else if (v.job === 'Fisher') {
    const cap = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.27, 0.14, 10), new THREE.MeshStandardMaterial({ color: '#2b434d', roughness: 0.82 })));
    cap.position.y = 0.31;
    head.add(cap);
    // Woven wicker creel basket at hip
    const creel = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.24, 8), mats.hay));
    creel.position.set(0.26, 0.92, 0.02);
    body.add(creel);
    const rod = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.024, 2.25, 6), mats.timber));
    rod.position.set(0.05, 0.25, 0.72);
    rod.rotation.x = 0.92;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.32, 4), linenMat);
    line.position.set(0.05, 0.28, 1.56);
    rightArm.add(rod, line);
  } else if (v.sex === 'Male' && vSeed < 0.45) {
    // Simple medieval wool coif / felt chaperone hat for townsmen
    const hat = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.10, 10), new THREE.MeshStandardMaterial({ color: '#4d4135', roughness: 0.92 })));
    hat.position.y = 0.33;
    head.add(hat);
  }

  // Elder walking cane
  if (v.lifeStage === 'Elder' && v.job !== 'Guard' && v.job !== 'Mercenary') {
    const cane = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 1.05, 6), mats.darkTimber));
    cane.position.set(0.04, -0.45, 0.12);
    rightArm.add(cane);
  }

  // Life-stage scale
  const s = v.lifeStage === 'Child' ? 0.62 : v.lifeStage === 'Youth' ? 0.87 : v.lifeStage === 'Elder' ? 0.94 : 1;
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
  // Steep authentic medieval gable profile (~50 deg Manor Lords pitch)
  const over = 0.42;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 - over, 0);
  shape.lineTo(0, h);
  shape.lineTo(w / 2 + over, 0);
  shape.closePath();
  const depth = d + 0.76;
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 });
  geo.center();
  const roof = shadowOn(new THREE.Mesh(geo, mat));
  roof.position.y = yBase + h * 0.48;
  parent.add(roof);

  // Thick protruding dark oak ridge pole cap
  const ridge = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, depth + 0.22), mats.darkTimber));
  ridge.position.y = yBase + h * 0.96;
  parent.add(ridge);

  // Gable bargeboards along front & rear roof edges + attic loft vent holes
  const slopeLen = Math.hypot(w / 2 + over + 0.06, h + 0.08);
  const slopeAng = Math.atan2(h, w / 2 + over);
  for (const zSign of [-1, 1]) {
    const gz = zSign * (depth / 2 + 0.04);
    for (const xSign of [-1, 1]) {
      const barge = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.16, 0.14), mats.darkTimber));
      barge.position.set(xSign * (w / 4 + over * 0.5), yBase + h * 0.48, gz);
      barge.rotation.z = -xSign * slopeAng;
      parent.add(barge);
    }
    // Recessed dark attic loft vent
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.08), new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 1 }));
    vent.position.set(0, yBase + h * 0.56, gz);
    parent.add(vent);
  }

  // Exposed dark oak eaves rafter tails along left & right walls
  const rafterCount = Math.max(3, Math.floor(depth / 1.15));
  for (let i = 0; i < rafterCount; i++) {
    const rz = -depth / 2 + 0.45 + (i / (rafterCount - 1)) * (depth - 0.9);
    for (const sx of [-1, 1]) {
      const rft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.11), mats.darkTimber);
      rft.position.set(sx * (w / 2 + 0.28), yBase + 0.04, rz);
      parent.add(rft);
    }
  }

  // Optional snow overlay cap for Winter
  const snowGeo = new THREE.ExtrudeGeometry(shape, { depth: depth - 0.06, bevelEnabled: false });
  snowGeo.center();
  const snowCap = new THREE.Mesh(snowGeo, mats.snowCap);
  snowCap.position.y = yBase + h * 0.57;
  snowCap.scale.set(1.01, 0.34, 1.0);
  snowCap.visible = false;
  parent.add(snowCap);
  roofSnowMeshes.push(snowCap);
}

// 3D protruding dark oak corner posts & girdle beams (crisp fachwerk shadow relief)
function addTimberFrame(parent: THREE.Group, w: number, d: number, h: number, yBase: number, mats: MaterialLibrary) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.18, h + 0.08, 0.18), mats.darkTimber));
      post.position.set(sx * (w / 2 + 0.02), yBase + h / 2, sz * (d / 2 + 0.02));
      parent.add(post);
    }
  }
  const midY = yBase + h * 0.52;
  for (const y of [yBase + 0.06, midY, yBase + h - 0.04]) {
    const beamX1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.14, 0.15), mats.darkTimber);
    beamX1.position.set(0, y, d / 2 + 0.03);
    const beamX2 = beamX1.clone();
    beamX2.position.z = -d / 2 - 0.03;
    const beamZ1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, d + 0.18), mats.darkTimber);
    beamZ1.position.set(w / 2 + 0.03, y, 0);
    const beamZ2 = beamZ1.clone();
    beamZ2.position.x = -w / 2 - 0.03;
    parent.add(beamX1, beamX2, beamZ1, beamZ2);
  }
}

// Fenced burgage backyard vegetable plot & Manor Lords backyard extensions
function addBurgageGarden(
  parent: THREE.Group,
  w: number,
  d: number,
  seed: number,
  mats: MaterialLibrary,
  ext: BurgageExtension = 'none'
) {
  const garden = new THREE.Group();
  const plotW = w + 1.0;
  const plotD = 4.2;
  const gz = -(d / 2 + plotD / 2 + 0.35);
  garden.position.set(0, 0, gz);

  // Split-rail rustic timber backyard fence
  const addRail = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const f = new THREE.Group();
    f.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    f.rotation.y = -ang;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), mats.timber);
    r1.position.y = 0.62;
    const r2 = r1.clone();
    r2.position.y = 0.32;
    f.add(r1, r2);
    const pCount = Math.max(2, Math.floor(len / 1.5) + 1);
    for (let i = 0; i < pCount; i++) {
      const px = -len / 2 + (i / (pCount - 1)) * len;
      const p = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), mats.darkTimber));
      p.position.set(px, 0.4, 0);
      f.add(p);
    }
    garden.add(f);
  };
  const hw = plotW / 2;
  const hd = plotD / 2;
  addRail(-hw, hd, -hw, -hd);
  addRail(hw, hd, hw, -hd);
  addRail(-hw, -hd, hw, -hd);

  if (ext === 'chickens') {
    const coop = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.15), mats.timber));
    coop.position.set(-hw + 1.1, 0.58, -hd + 0.8);
    const coopRoof = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 1.4), mats.mossyThatch));
    coopRoof.position.set(-hw + 1.1, 1.24, -hd + 0.8);
    coopRoof.rotation.x = 0.25;
    garden.add(coop, coopRoof);
    const henCols = [0xf2ece1, 0xb86f3c, 0xe8d9be];
    for (let i = 0; i < 3; i++) {
      const hm = new THREE.MeshStandardMaterial({ color: henCols[i], roughness: 0.85 });
      const hen = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), hm));
      hen.scale.set(1.2, 0.85, 0.9);
      hen.position.set(-0.2 + i * 0.85, 0.2, (i % 2) * 0.65 - 0.1);
      garden.add(hen);
    }
  } else if (ext === 'goats') {
    const goatShed = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.25, 1.25), mats.timber));
    goatShed.position.set(hw - 1.15, 0.62, -hd + 0.85);
    const gRoof = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.5), mats.woodShingle));
    gRoof.position.set(hw - 1.15, 1.32, -hd + 0.85);
    gRoof.rotation.x = 0.22;
    garden.add(goatShed, gRoof);
    const goatMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.92 });
    for (const gx of [-1.2, 0.15]) {
      const gBody = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.26), goatMat));
      gBody.position.set(gx, 0.38, 0.25);
      const gHead = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.18), goatMat));
      gHead.position.set(gx + 0.32, 0.56, 0.25);
      garden.add(gBody, gHead);
    }
  } else if (ext === 'cobbler') {
    const shed = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.55, 1.65), mats.tudorWall));
    shed.position.set(0, 0.78, -0.35);
    const roof = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, 1.95), mats.woodShingle));
    roof.position.set(0, 1.62, -0.35);
    const bench = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.55), mats.darkTimber));
    bench.position.set(-1.3, 0.28, 0.6);
    garden.add(shed, roof, bench);
  } else if (ext === 'brewer') {
    const shed = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.6, 1.7), mats.timber));
    shed.position.set(-0.4, 0.8, -0.3);
    const roof = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 2.0), mats.woodShingle));
    roof.position.set(-0.4, 1.66, -0.3);
    garden.add(shed, roof);
    addBarrel(garden, 1.35, 0.05, 0.2, mats);
    addBarrel(garden, 1.35, 0.05, -0.7, mats);
  } else {
    // Dark furrowed vegetable loam patch
    const soil = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(plotW - 0.5, 0.14, plotD - 0.6), mats.soil), false, true);
    soil.position.y = 0.05;
    garden.add(soil);
    const cropA = new THREE.MeshStandardMaterial({ color: 0x4b6c30, roughness: 0.92 });
    const cropB = new THREE.MeshStandardMaterial({ color: 0x627c38, roughness: 0.9 });
    const rows = 3;
    const cols = 5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = -((plotW - 1.5) / 2) + (c / (cols - 1)) * (plotW - 1.5) + Math.sin(seed + r * 3 + c) * 0.08;
        const cz = -((plotD - 1.6) / 2) + (r / (rows - 1)) * (plotD - 1.6);
        const leaf = shadowOn(new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + ((r + c) % 2) * 0.05, 0), (r + c) % 2 === 0 ? cropA : cropB), false, true);
        leaf.position.set(cx, 0.22, cz);
        leaf.scale.set(1.2, 0.62, 1.15);
        garden.add(leaf);
      }
    }
    if (seed > 0.32 || ext === 'vegetables') {
      const shed = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 1.1), mats.timber));
      shed.position.set(hw - 0.95, 0.68, -hd + 0.72);
      const shedRoof = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 1.4), mats.mossyThatch));
      shedRoof.position.set(hw - 0.95, 1.46, -hd + 0.72);
      shedRoof.rotation.x = 0.24;
      garden.add(shed, shedRoof);
    }
  }
  parent.add(garden);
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

function addFlowerBox(parent: THREE.Group, x: number, y: number, z: number, rotY: number, mats: MaterialLibrary) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const box = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.28), mats.darkTimber));
  const dirt = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.2), mats.soil);
  dirt.position.y = 0.1;
  g.add(box, dirt);
  const colors = [0xd14b46, 0xe8b94d, 0x9c6bc4, 0xe6846a];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.09, 0),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.8 })
    );
    f.position.set(-0.3 + i * 0.2, 0.2, (i % 2) * 0.04 - 0.02);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), mats.clothSage);
    leaf.position.set(-0.3 + i * 0.2, 0.14, 0);
    g.add(leaf, f);
  }
  parent.add(g);
}

function addHangingLantern(parent: THREE.Group, x: number, y: number, z: number, rotY: number, mats: MaterialLibrary) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.42), mats.iron);
  arm.position.set(0, 0.12, 0.21);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 6), mats.iron);
  cap.position.set(0, 0.02, 0.36);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.18), mats.windowLit);
  glow.position.set(0, -0.14, 0.36);
  g.add(arm, cap, glow);
  parent.add(g);
}

function addShopSign(parent: THREE.Group, x: number, y: number, z: number, rotY: number, colorHex: number, mats: MaterialLibrary) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.95), mats.iron);
  bar.position.set(0, 0.25, 0.47);
  const chain1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 4), mats.iron);
  chain1.position.set(0, 0.13, 0.36);
  const chain2 = chain1.clone();
  chain2.position.z = 0.72;
  const board = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.62), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72 })));
  board.position.set(0, -0.12, 0.54);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.68), mats.brass);
  rim.position.set(0, 0.12, 0.54);
  g.add(bar, chain1, chain2, board, rim);
  parent.add(g);
}

function addUpgradeDecor(parent: THREE.Group, w: number, d: number, h: number, mats: MaterialLibrary): { lv2: THREE.Group; lv3: THREE.Group } {
  const lv2 = new THREE.Group();
  lv2.visible = false;
  // Lv.2: Lush flower boxes, front glowing lanterns, corner stone quoins/buttresses
  addFlowerBox(lv2, -w * 0.28, 1.05, d / 2 + 0.2, 0, mats);
  addFlowerBox(lv2, w * 0.28, 1.05, d / 2 + 0.2, 0, mats);
  addHangingLantern(lv2, -0.78, 2.05, d / 2 + 0.04, 0, mats);
  addHangingLantern(lv2, 0.78, 2.05, d / 2 + 0.04, 0, mats);
  for (const sx of [-1, 1]) {
    const buttress = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.45, Math.max(1.2, h * 0.65), 0.55), mats.stone));
    buttress.position.set(sx * (w / 2 + 0.15), Math.max(0.6, h * 0.32), d / 2 - 0.35);
    lv2.add(buttress);
  }
  addBarrel(lv2, -w * 0.42, 0.15, d / 2 + 0.65, mats);

  const lv3 = new THREE.Group();
  lv3.visible = false;
  // Lv.3: Gilded roof finials, twin crimson hanging banners & brass fascia trim
  for (const fz of [-d / 2 - 0.12, d / 2 + 0.12]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.brass);
    finial.position.set(0, h + 2.35, fz);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 6), mats.brass);
    spike.position.set(0, h + 2.72, fz);
    lv3.add(finial, spike);
  }
  for (const sx of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), mats.brass);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(sx * (w * 0.36), Math.max(2.1, h * 0.85), d / 2 + 0.25);
    const pennant = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.15, 0.04), mats.bannerRed));
    pennant.position.set(sx * (w * 0.36), Math.max(1.5, h * 0.85 - 0.6), d / 2 + 0.27);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.06), mats.brass);
    trim.position.set(sx * (w * 0.36), Math.max(1.0, h * 0.85 - 1.12), d / 2 + 0.28);
    lv3.add(rod, pennant, trim);
  }
  const brassBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.1, d + 0.3), mats.brass);
  brassBand.position.y = Math.max(2.1, h + 0.15);
  lv3.add(brassBand);

  parent.add(lv2, lv3);
  return { lv2, lv3 };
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

    // Arched oak gatehouse door + hanging lanterns + flower beds
    const gate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 0.35), mats.darkTimber);
    gate.position.set(0, 1.55, 1.32);
    group.add(gate);
    addHangingLantern(group, -1.35, 2.5, 1.34, 0, mats);
    addHangingLantern(group, 1.35, 2.5, 1.34, 0, mats);
    addFlowerBox(group, -2.1, 0.55, 4.45, 0, mats);
    addFlowerBox(group, 2.1, 0.55, 4.45, 0, mats);
    addWindow(group, -1.9, 3.4, 1.32, 0, mats, 0.85, 1.2);
    addWindow(group, 1.9, 3.4, 1.32, 0, mats, 0.85, 1.2);
    addWindow(group, 0, 3.6, 1.32, 0, mats, 0.75, 1.0);
    smokeOrigin = addChimney(group, 2.2, 5.1, -2.5, 2.4, mats);

    return { group, smokeOrigin, banner, roofSnowMeshes };
  }

  // ---- MAIN TOWNHALL (Grand Civic Centerpiece with Clock Tower & Portico) ----
  if (b.type === 'townhall') {
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.6, 7.8), mats.darkStone));
    plinth.position.y = -0.2;
    group.add(plinth);
    // Grand sweeping stone staircase
    for (let s = 0; s < 3; s++) {
      const step = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.4 + s * 0.4, 0.24, 0.7), mats.stone));
      step.position.set(0, 0.52 - s * 0.22, 4.0 + s * 0.55);
      group.add(step);
    }
    // Lower stone vaulted hall
    const lower = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.2, 6.2), mats.stone));
    lower.position.set(0, 2.2, -0.3);
    group.add(lower);
    // Front arched colonnade portico
    for (const px of [-3.4, -1.2, 1.2, 3.4]) {
      const col = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.1, 10), mats.plaster));
      col.position.set(px, 2.15, 3.35);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.75), mats.stone);
      cap.position.set(px, 3.65, 3.35);
      group.add(col, cap);
    }
    const lintel = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.46, 1.5), mats.darkStone));
    lintel.position.set(0, 3.9, 3.15);
    group.add(lintel);

    // Upper cantilevered Tudor Council Chamber
    const upper = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(10.2, 2.8, 6.8), mats.tudorWall));
    upper.position.set(0, 5.2, -0.2);
    group.add(upper);
    addTimberFrame(group, 10.2, 6.8, 2.8, 3.8, mats);
    addPitchedRoof(group, 10.6, 7.2, 3.6, 6.6, mats.woodShingle, mats, roofSnowMeshes);

    // Tall central Clock Tower with rotating brass hands & gilded spire
    const tower = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.8, 3.2), mats.stone));
    tower.position.set(0, 9.6, 0.4);
    const towerTrim = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.36, 3.55), mats.darkStone));
    towerTrim.position.set(0, 12.45, 0.4);
    const spire = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.8, 4), mats.slate));
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 14.5, 0.4);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), mats.brass);
    orb.position.set(0, 16.5, 0.4);
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), mats.brass);
    vane.position.set(0, 17.0, 0.4);
    group.add(tower, towerTrim, spire, orb, vane);

    // Illuminated Clock Face (front & rear)
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), mats.clothCream);
    face.position.set(0, 10.9, 2.04);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.09, 8, 22), mats.brass);
    rim.position.set(0, 10.9, 2.05);
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.06), mats.iron);
    hourHand.geometry.translate(0, 0.22, 0);
    hourHand.position.set(0, 10.9, 2.1);
    const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.06), mats.iron);
    minuteHand.geometry.translate(0, 0.32, 0);
    minuteHand.position.set(0, 10.9, 2.12);
    group.add(face, rim, hourHand, minuteHand);

    // Double oak doors, arched windows, lanterns & flower boxes
    const door = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.45, 0.28), mats.darkTimber));
    door.position.set(0, 1.8, 2.82);
    group.add(door);
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 16), mats.brass);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0, 5.2, 3.24);
    group.add(crest);
    for (const wx of [-3.4, -1.7, 1.7, 3.4]) {
      addWindow(group, wx, 5.25, 3.22, 0, mats, 0.85, 1.25);
    }
    addWindow(group, -2.5, 2.25, 2.82, 0, mats, 0.8, 1.1);
    addWindow(group, 2.5, 2.25, 2.82, 0, mats, 0.8, 1.1);
    addHangingLantern(group, -1.15, 3.15, 2.86, 0, mats);
    addHangingLantern(group, 1.15, 3.15, 2.86, 0, mats);
    addFlowerBox(group, -2.7, 0.9, 3.9, 0, mats);
    addFlowerBox(group, 2.7, 0.9, 3.9, 0, mats);

    // Civic flag banner
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), mats.darkTimber);
    pole.position.set(4.1, 7.6, 2.9);
    banner = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.6, 0.06), mats.bannerRed);
    banner.position.set(4.65, 8.35, 2.9);
    group.add(pole, banner);

    smokeOrigin = addChimney(group, -3.7, 6.5, -2.2, 2.5, mats);
    const levelDecor = addUpgradeDecor(group, 10.2, 6.8, 6.4, mats);
    return finalizeBuildableRig(
      { group, smokeOrigin, banner, roofSnowMeshes, levelDecor, clockHands: { hour: hourHand, minute: minuteHand } },
      10.6,
      7.8,
      7.2,
      mats
    );
  }

  // ---- FISHING HUT (Riverside Stilt Cabin, Pier & Bobbing Rowboat) ----
  if (b.type === 'fishing_hut') {
    const deck = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.36, 4.8), mats.timber));
    deck.position.set(0.4, 0.38, 0);
    group.add(deck);
    // Corner pilings anchoring deck into riverbank
    for (const px of [-2.0, 2.8]) {
      for (const pz of [-2.0, 2.0]) {
        const pile = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 7), mats.darkTimber));
        pile.position.set(px, -0.5, pz);
        group.add(pile);
      }
    }
    // Timber plank hut
    const hut = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 3.6), mats.timber));
    hut.position.set(0.9, 1.75, -0.2);
    group.add(hut);
    addPitchedRoof(group, 4.2, 4.0, 2.35, 3.0, mats.mossyThatch, mats, roofSnowMeshes);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.65, 0.16), mats.darkTimber);
    door.position.set(0.9, 1.38, 1.64);
    group.add(door);
    addWindow(group, -0.1, 1.85, 1.64, 0, mats, 0.65, 0.72);
    addWindow(group, 1.9, 1.85, 1.64, 0, mats, 0.65, 0.72);
    addHangingLantern(group, 0.35, 2.15, 1.68, 0, mats);
    addShopSign(group, -0.95, 2.25, 1.5, 0, 0x3a6e82, mats);

    // Drying fish rack & dangling silvery fish
    const rack = new THREE.Group();
    rack.position.set(0.8, 0.55, 2.0);
    for (const rx of [-0.9, 0.9]) {
      const p = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.45, 6), mats.darkTimber));
      p.position.set(rx, 0.72, 0);
      rack.add(p);
    }
    const bar = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.07, 0.07), mats.darkTimber));
    bar.position.y = 1.4;
    rack.add(bar);
    const fishMat = new THREE.MeshStandardMaterial({ color: 0xaebfc7, roughness: 0.35, metalness: 0.38 });
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.06), fishMat);
      f.position.set(-0.6 + i * 0.4, 1.05, 0);
      rack.add(f);
    }
    group.add(rack);
    // Draped woven net frame & bait barrels
    const net = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.35), new THREE.MeshStandardMaterial({ color: 0x7a6a50, roughness: 0.95, wireframe: true, side: THREE.DoubleSide }));
    net.position.set(2.85, 1.45, 0.6);
    net.rotation.y = Math.PI / 2;
    group.add(net);
    addBarrel(group, 2.4, 0.52, -1.6, mats);
    addBarrel(group, -1.1, 0.52, -1.6, mats);

    // Extended wooden fishing pier projecting WEST (-x) over the river
    const pierLen = 4.6;
    const pier = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.24, 2.15), mats.timber));
    pier.position.set(-4.3, 0.32, 0.2);
    group.add(pier);
    for (const px of [-3.4, -5.0, -6.3]) {
      for (const pz of [-0.72, 1.12]) {
        const pile = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.5, 7), mats.darkTimber));
        pile.position.set(px, -0.75, pz);
        group.add(pile);
      }
    }
    // Pier mooring bollard & glowing lantern post
    const postL = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.1, 6), mats.darkTimber));
    postL.position.set(-6.2, 1.35, 1.05);
    const lanternGlass = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24), mats.windowLit);
    lanternGlass.position.set(-6.2, 2.45, 1.05);
    group.add(postL, lanternGlass);

    // Moored bobbing wooden rowboat beside the pier
    const boat = new THREE.Group();
    boat.position.set(-4.7, -0.45, 2.35);
    const hull = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 1.12), mats.darkTimber));
    const bow = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.85, 4), mats.darkTimber));
    bow.rotation.z = Math.PI / 2;
    bow.rotation.x = Math.PI / 4;
    bow.position.set(-1.55, 0.08, 0);
    const stern = bow.clone();
    stern.rotation.z = -Math.PI / 2;
    stern.position.x = 1.55;
    const seat1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 1.02), mats.timber);
    seat1.position.set(-0.45, 0.18, 0);
    const seat2 = seat1.clone();
    seat2.position.x = 0.45;
    const oar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.09), mats.timber);
    oar.position.set(0.1, 0.28, 0.35);
    oar.rotation.y = 0.22;
    boat.add(hull, bow, stern, seat1, seat2, oar);
    group.add(boat);

    smokeOrigin = addChimney(group, 1.9, 3.0, -1.3, 1.85, mats);
    const levelDecor = addUpgradeDecor(group, 3.8, 3.6, 2.6, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor, boat }, 6.8, 4.8, 3.5, mats);
  }

  // ---- REMADE MULTI-STAGE FARM (Barn + Distinct Plowing/Seeding/Growing/Ripening/Harvesting Visuals) ----
  if (b.type === 'farm') {
    // Tilled dark loam field bed
    const plot = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.28, 5.4), mats.soil), false, true);
    plot.position.set(0, 0.08, 1.15);
    group.add(plot);

    // Charming Red/Oak Barn at the north side of the plot
    const barn = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.75, 3.1), new THREE.MeshStandardMaterial({ color: '#7d392c', roughness: 0.86 })));
    barn.position.set(-1.5, 1.48, -2.6);
    group.add(barn);
    addPitchedRoof(group, 5.6, 3.5, 2.45, 2.86, mats.woodShingle, mats, roofSnowMeshes);
    const barnDoor = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.0, 0.16), mats.darkTimber);
    barnDoor.position.set(-1.5, 1.12, -1.0);
    const doorX1 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 0.08), mats.timber);
    doorX1.position.set(-1.5, 1.15, -0.92);
    doorX1.rotation.z = 0.68;
    const doorX2 = doorX1.clone();
    doorX2.rotation.z = -0.68;
    group.add(barnDoor, doorX1, doorX2);
    addHangingLantern(group, -0.45, 2.1, -0.98, 0, mats);

    // Stacked hay bales & grain silo beside barn
    const silo = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 3.6, 10), mats.timber));
    silo.position.set(2.35, 1.9, -2.7);
    const siloCap = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(1.22, 1.48, 10), mats.woodShingle));
    siloCap.position.set(2.35, 4.35, -2.7);
    group.add(silo, siloCap);
    const bale1 = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 10), mats.hay));
    bale1.rotation.z = Math.PI / 2;
    bale1.position.set(3.6, 0.6, -1.2);
    group.add(bale1);

    // Split-rail timber fence around field perimeter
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
    addFence(-4.6, -1.4, -4.6, 4.0);
    addFence(4.6, -1.4, 4.6, 4.0);
    addFence(-4.6, 4.0, -1.1, 4.0);
    addFence(1.1, 4.0, 4.6, 4.0);

    // Scarecrow standing watch over the field
    const sc = new THREE.Group();
    sc.position.set(-3.55, 0.2, 1.3);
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

    // ---- 6 Distinct Visible Farm Lifecycle Stage Groups ----
    const furrows = new THREE.Group();
    const sprouts = new THREE.Group();
    const wheatGreen = new THREE.Group();
    const wheatGold = new THREE.Group();
    const sheaves = new THREE.Group();
    const plow = new THREE.Group();

    const furrowMat = new THREE.MeshStandardMaterial({ color: '#47301e', roughness: 0.96 });
    const sproutMat = new THREE.MeshStandardMaterial({ color: '#78b849', roughness: 0.88 });
    const greenMat = new THREE.MeshStandardMaterial({ color: '#55963e', roughness: 0.9 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#dfa938', roughness: 0.85 });
    const stubbleMat = new THREE.MeshStandardMaterial({ color: '#b59247', roughness: 0.94 });

    for (let r = 0; r < 6; r++) {
      const rz = -0.85 + r * 0.82;
      // 1. Raised tilled dark soil ridge (always visible)
      const fMesh = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.16, 0.42), furrowMat), false, true);
      fMesh.position.set(0.15, 0.24, rz);
      furrows.add(fMesh);

      // 2. Seeding sprouts
      for (let sx = -3.2; sx <= 3.4; sx += 0.85) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 5), sproutMat);
        sp.position.set(sx, 0.4, rz);
        sprouts.add(sp);
      }

      // 3. Lush growing green wheat
      const gr = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.72, 0.36), greenMat), true, true);
      gr.position.set(0.15, 0.62, rz);
      wheatGreen.add(gr);

      // 4. Tall ripening golden wheat
      const gd = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.05, 0.42), goldMat), true, true);
      gd.position.set(0.15, 0.8, rz);
      wheatGold.add(gd);

      // 5. Harvest stubble
      const stb = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.22, 0.36), stubbleMat);
      stb.position.set(0.15, 0.36, rz);
      sheaves.add(stb);
    }

    // Stacked golden tied wheat sheaves for Harvesting stage
    for (const [hx, hz] of [[-2.0, 0.5], [-0.4, 1.8], [1.4, 0.9], [2.7, 2.2], [0.8, -0.3]]) {
      const sh = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.95, 7), goldMat));
      sh.position.set(hx, 0.68, hz);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 5, 10), mats.rope);
      band.rotation.x = Math.PI / 2;
      band.position.set(hx, 0.62, hz);
      sheaves.add(sh, band);
    }

    // Wooden farm plow for Plowing stage
    const pBeam = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.11, 0.11), mats.darkTimber));
    pBeam.position.set(0, 0.55, 0);
    const pBlade = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), mats.iron));
    pBlade.rotation.z = Math.PI;
    pBlade.position.set(-0.2, 0.36, 0);
    const pHandleL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 5), mats.timber);
    pHandleL.rotation.z = -0.7;
    pHandleL.position.set(0.65, 0.8, -0.18);
    const pHandleR = pHandleL.clone();
    pHandleR.position.z = 0.18;
    plow.add(pBeam, pBlade, pHandleL, pHandleR);
    plow.position.set(0, 0.1, 0.8);

    sprouts.visible = false;
    wheatGreen.visible = false;
    wheatGold.visible = false;
    sheaves.visible = false;
    plow.visible = false;
    group.add(furrows, sprouts, wheatGreen, wheatGold, sheaves, plow);

    const levelDecor = addUpgradeDecor(group, 5.2, 3.1, 2.8, mats);
    return finalizeBuildableRig(
      {
        group,
        smokeOrigin,
        roofSnowMeshes,
        levelDecor,
        farmVisuals: { furrows, sprouts, wheatGreen, wheatGold, sheaves, plow },
      },
      9.2,
      8.0,
      3.8,
      mats
    );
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
    // Rose window, door & glowing lancet windows
    const rose = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.08, 6, 16), mats.brass);
    rose.position.set(0, 3.2, 3.85);
    const roseGlass = new THREE.Mesh(new THREE.CircleGeometry(0.54, 16), mats.windowLit);
    roseGlass.position.set(0, 3.2, 3.84);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.2), mats.darkTimber);
    door.position.set(0, 1.3, 3.82);
    group.add(rose, roseGlass, door);
    addHangingLantern(group, -0.95, 2.15, 3.85, 0, mats);
    addHangingLantern(group, 0.95, 2.15, 3.85, 0, mats);
    for (const wz of [-0.5, 1.4]) {
      addWindow(group, -2.42, 2.2, wz, -Math.PI / 2, mats, 0.55, 1.45);
      addWindow(group, 2.42, 2.2, wz, Math.PI / 2, mats, 0.55, 1.45);
    }
    const levelDecor = addUpgradeDecor(group, 4.8, 6.8, 3.8, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 5.6, 8.2, 5.6, mats);
  }

  if (b.type === 'watchtower') {
    const base = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.25, 1.6, 8), mats.darkStone));
    base.position.y = 0.2;
    group.add(base);
    const shaft = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 5.2, 8), mats.stone));
    shaft.position.y = 3.2;
    group.add(shaft);
    const gallery = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.3, 3.8), mats.darkTimber));
    gallery.position.y = 6.1;
    group.add(gallery);
    const cone = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(3.05, 2.85, 4), mats.woodShingle));
    cone.rotation.y = Math.PI / 4;
    cone.position.y = 7.9;
    group.add(cone);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.28, 0.3, 8), mats.iron);
    bowl.position.set(0, 6.85, 2.1);
    brazierFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.65, 7),
      new THREE.MeshBasicMaterial({ color: 0xff9f38 })
    );
    brazierFlame.position.set(0, 7.25, 2.1);
    group.add(bowl, brazierFlame);
    const levelDecor = addUpgradeDecor(group, 3.6, 3.6, 5.4, mats);
    return finalizeBuildableRig({ group, smokeOrigin, brazierFlame, roofSnowMeshes, levelDecor }, 4.2, 4.2, 6.2, mats);
  }

  if (b.type === 'market') {
    const base = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 5.2), mats.cobble), false, true);
    base.position.y = 0.15;
    group.add(base);
    for (const px of [-3.3, 3.3]) {
      for (const pz of [-2.1, 2.1]) {
        const post = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.75, 7), mats.darkTimber));
        post.position.set(px, 1.55, pz);
        group.add(post);
      }
    }
    addPitchedRoof(group, 7.2, 4.8, 2.35, 2.9, mats.mossyThatch, mats, roofSnowMeshes);
    // Rich merchant stalls with awnings & colorful produce baskets
    const stallMat = [mats.bannerRed, mats.clothSage];
    const goodsCols = [[0xd4453a, 0xe8b63a, 0x6ea64b], [0x507ea8, 0xc76a3b, 0xded3b8]];
    [-1.75, 1.75].forEach((sx, i) => {
      const table = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.88, 1.15), mats.timber));
      table.position.set(sx, 0.8, 0.35);
      const awning = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 1.48), stallMat[i]));
      awning.position.set(sx, 2.18, 0.6);
      awning.rotation.x = 0.25;
      group.add(table, awning);
      goodsCols[i].forEach((gc, gi) => {
        const pile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({ color: gc, roughness: 0.78 }));
        pile.position.set(sx - 0.65 + gi * 0.65, 1.38, 0.38);
        group.add(pile);
      });
    });
    addShopSign(group, 0, 2.55, 2.25, 0, 0x8d342b, mats);
    addHangingLantern(group, -3.15, 2.25, 2.1, 0, mats);
    addHangingLantern(group, 3.15, 2.25, 2.1, 0, mats);
    addBarrel(group, -3.1, 0.4, 1.1, mats);
    addBarrel(group, 3.0, 0.4, 1.2, mats);
    const levelDecor = addUpgradeDecor(group, 6.8, 4.4, 2.9, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 7.6, 5.2, 3.6, mats);
  }

  if (b.type === 'smithy') {
    const floor = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.6, 5.0), mats.darkStone), false, true);
    floor.position.y = 0.1;
    group.add(floor);
    const backHouse = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.8), mats.stone));
    backHouse.position.set(-1.1, 1.7, -0.2);
    group.add(backHouse);
    addPitchedRoof(group, 6.2, 4.6, 1.9, 3.1, mats.slate, mats, roofSnowMeshes);
    const hearth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 1.4), mats.brick));
    hearth.position.set(1.5, 1.0, -0.6);
    const coals = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.95), new THREE.MeshBasicMaterial({ color: 0xff7020 }));
    coals.position.set(1.5, 1.72, -0.6);
    forgeGlow = new THREE.PointLight(0xff7d2b, 4.5, 9);
    forgeGlow.position.set(1.5, 2.1, -0.6);
    group.add(hearth, coals, forgeGlow);
    // Anvil, quench trough & weapon rack
    const stump = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.55, 8), mats.darkTimber));
    stump.position.set(1.6, 0.62, 1.0);
    const anvil = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 0.3), mats.iron));
    anvil.position.set(1.6, 1.02, 1.0);
    const trough = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.45, 0.62), mats.darkTimber));
    trough.position.set(0.35, 0.58, 1.45);
    const qWater = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.46), mats.water);
    qWater.rotation.x = -Math.PI / 2;
    qWater.position.set(0.35, 0.82, 1.45);
    const rack = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.15, 0.14), mats.darkTimber));
    rack.position.set(-1.5, 0.95, 1.9);
    for (const sx of [-0.35, 0, 0.35]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.04), mats.steel);
      blade.position.set(-1.5 + sx, 1.2, 1.98);
      group.add(blade);
    }
    group.add(stump, anvil, trough, qWater, rack);
    addShopSign(group, -2.2, 2.55, 1.85, 0, 0x3f434a, mats);
    smokeOrigin = addChimney(group, 1.5, 3.6, -0.6, 2.2, mats);
    const levelDecor = addUpgradeDecor(group, 6.0, 4.4, 3.1, mats);
    return finalizeBuildableRig({ group, smokeOrigin, forgeGlow, roofSnowMeshes, levelDecor }, 6.6, 5.0, 3.8, mats);
  }

  if (b.type === 'timber_mill') {
    const floor = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.5, 4.6), mats.timber), false, true);
    floor.position.y = 0.05;
    group.add(floor);
    const body = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 3.4), mats.timber));
    body.position.set(-0.7, 1.5, -0.2);
    group.add(body);
    addPitchedRoof(group, 4.6, 3.8, 2.15, 2.75, mats.mossyThatch, mats, roofSnowMeshes);
    const logMat = new THREE.MeshStandardMaterial({ color: '#6b4728', roughness: 0.9 });
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 3 - row; i++) {
        const log = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.8, 8), logMat));
        log.rotation.x = Math.PI / 2;
        log.position.set(1.9 + i * 0.48 + row * 0.24, 0.52 + row * 0.38, 0.3);
        group.add(log);
      }
    }
    // Sawhorse plank & golden sawdust heap
    const plank = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.36), mats.timber));
    plank.position.set(-0.4, 0.88, 1.9);
    const dust = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.42, 8), mats.hay);
    dust.position.set(1.2, 0.45, 1.85);
    group.add(plank, dust);
    addShopSign(group, -1.9, 2.25, 1.6, 0, 0x6b4b2a, mats);
    const levelDecor = addUpgradeDecor(group, 4.4, 3.4, 2.6, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 6.8, 4.6, 3.4, mats);
  }

  if (b.type === 'quarry') {
    const base = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.6, 5.4), mats.darkStone), false, true);
    base.position.y = 0.1;
    group.add(base);
    for (const [bx, bz, s] of [[-1.6, -1.0, 1.1], [-0.4, -1.3, 0.85], [1.4, -0.6, 0.95]]) {
      const rock = shadowOn(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mats.stone));
      rock.position.set(bx, s * 0.65, bz);
      group.add(rock);
    }
    // Minecart tracks + iron ore cart
    for (const rz of [-0.18, 0.18]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.06, 0.08), mats.iron);
      rail.position.set(-0.6, 0.44, 1.45 + rz);
      group.add(rail);
    }
    const cart = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.72), mats.iron));
    cart.position.set(-0.9, 0.84, 1.45);
    const orePile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats.stone);
    orePile.position.set(-0.9, 1.2, 1.45);
    group.add(cart, orePile);
    // Lifting crane with suspended stone block
    const post1 = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.2, 6), mats.darkTimber));
    post1.position.set(0.6, 2.1, 0.8);
    post1.rotation.z = 0.25;
    const arm = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 0.18), mats.timber));
    arm.position.set(1.6, 3.6, 0.8);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 5), mats.rope);
    rope.position.set(2.8, 2.6, 0.8);
    const block = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.68), mats.stone));
    block.position.set(2.8, 1.55, 0.8);
    group.add(post1, arm, rope, block);
    const levelDecor = addUpgradeDecor(group, 5.6, 4.2, 3.1, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 7.0, 5.4, 3.8, mats);
  }

  if (b.type === 'windmill') {
    const base = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.55, 1.5, 10), mats.darkStone));
    base.position.y = 0.25;
    group.add(base);
    const tower = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.42, 2.05, 6.2, 10), mats.plaster));
    tower.position.y = 4.05;
    group.add(tower);
    const cap = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.45, 10), mats.mossyThatch));
    cap.position.y = 8.15;
    group.add(cap);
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
    addHangingLantern(group, 0.72, 1.85, 2.15, 0, mats);
    addBarrel(group, -2.1, 0.15, 1.2, mats);
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.36, 7, 7), mats.hay);
    sack.scale.set(1, 0.78, 1);
    sack.position.set(1.45, 0.38, 1.75);
    group.add(sack);
    const levelDecor = addUpgradeDecor(group, 4.2, 4.2, 6.2, mats);
    return finalizeBuildableRig({ group, smokeOrigin: new THREE.Vector3(0, 9.2, 0), roofSnowMeshes, rotor, levelDecor }, 5.0, 5.0, 6.8, mats);
  }

  if (b.type === 'builder_yard') {
    const pad = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 5.0), mats.cobble), false, true);
    pad.position.y = 0.08;
    group.add(pad);
    const shed = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.5, 3.6), mats.timber));
    shed.position.set(-0.9, 1.5, -0.3);
    group.add(shed);
    addPitchedRoof(group, 4.9, 4.0, 2.15, 2.75, mats.woodShingle, mats, roofSnowMeshes);
    for (let i = 0; i < 4; i++) {
      const beam = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.28), mats.timber));
      beam.position.set(1.9, 0.4 + i * 0.24, 0.4 + (i % 2) * 0.35);
      beam.rotation.y = 0.12;
      group.add(beam);
    }
    const mast = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 7), mats.darkTimber));
    mast.position.set(2.3, 2.35, -1.2);
    const jib = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), mats.darkTimber));
    jib.position.set(1.4, 4.25, -1.2);
    group.add(mast, jib);
    addShopSign(group, -2.1, 2.25, 1.6, 0, 0x8a6437, mats);
    addWindow(group, -0.9, 1.6, 1.54, 0, mats, 0.85, 0.72);
    const levelDecor = addUpgradeDecor(group, 4.6, 3.8, 2.6, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 6.8, 5.0, 3.8, mats);
  }

  if (b.type === 'granary') {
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
    addPitchedRoof(group, 5.7, 4.1, 2.85, 4.15, mats.mossyThatch, mats, roofSnowMeshes);
    const chute = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 1.3), mats.darkTimber));
    chute.position.set(0, 1.4, 2.15);
    chute.rotation.x = 0.32;
    group.add(chute);
    addBarrel(group, -1.8, 0.1, 2.2, mats);
    addBarrel(group, 1.8, 0.1, 2.2, mats);
    const levelDecor = addUpgradeDecor(group, 5.2, 3.6, 4.1, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 5.8, 4.4, 4.6, mats);
  }

  if (b.type === 'guildhall') {
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.3, 6.2), mats.darkStone));
    plinth.position.y = -0.15;
    group.add(plinth);
    const lower = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.0, 2.8, 5.4), mats.stone));
    lower.position.y = 1.85;
    group.add(lower);
    const upper = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.45, 5.9), mats.tudorOchre));
    upper.position.y = 4.35;
    group.add(upper);
    addTimberFrame(group, 8.5, 5.9, 2.45, 3.12, mats);
    addPitchedRoof(group, 8.9, 6.2, 3.4, 5.55, mats.woodShingle, mats, roofSnowMeshes);
    const turret = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), mats.stone));
    turret.position.set(0, 7.6, 0);
    const spire = shadowOn(new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.3, 4), mats.slate));
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 9.95, 0);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 16), mats.brass);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 4.4, 3.0);
    group.add(turret, spire, badge);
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
    addHangingLantern(group, -1.05, 2.35, 2.76, 0, mats);
    addHangingLantern(group, 1.05, 2.35, 2.76, 0, mats);
    smokeOrigin = addChimney(group, -3.1, 5.4, -1.6, 2.5, mats);
    const levelDecor = addUpgradeDecor(group, 8.5, 5.9, 5.5, mats);
    return finalizeBuildableRig({ group, smokeOrigin, banner, roofSnowMeshes, levelDecor }, 8.6, 6.2, 6.2, mats);
  }

  if (b.type === 'barracks') {
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.1, 5.6), mats.darkStone));
    plinth.position.y = -0.1;
    group.add(plinth);
    const hall = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.1, 4.8), mats.stone));
    hall.position.y = 1.95;
    group.add(hall);
    addPitchedRoof(group, 7.2, 5.2, 2.95, 3.5, mats.woodShingle, mats, roofSnowMeshes);
    for (const sx of [-2.0, 2.0]) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 10), mats.bannerRed);
      sh.rotation.x = Math.PI / 2;
      sh.position.set(sx, 2.3, 2.46);
      group.add(sh);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.05, 0.22), mats.darkTimber);
    door.position.set(0, 1.4, 2.44);
    group.add(door);
    addHangingLantern(group, -0.95, 2.2, 2.46, 0, mats);
    addHangingLantern(group, 0.95, 2.2, 2.46, 0, mats);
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
    const levelDecor = addUpgradeDecor(group, 6.8, 4.8, 3.5, mats);
    return finalizeBuildableRig({ group, smokeOrigin, banner, roofSnowMeshes, levelDecor }, 7.6, 5.6, 4.4, mats);
  }

  // ---- MANOR LORDS SPECIALTY RESOURCE & LOGISTICS BUILDINGS ----
  if (b.type === 'hunting_camp') {
    const pad = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 4.6), mats.soil), false, true);
    pad.position.y = 0.06;
    group.add(pad);
    const tent = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 2.8), mats.timber));
    tent.position.set(-0.6, 1.15, -0.4);
    group.add(tent);
    addPitchedRoof(group, 3.8, 3.2, 2.1, 2.2, mats.mossyThatch, mats, roofSnowMeshes);
    // Leather hide drying rack + hanging venison beam
    for (const rx of [1.6, 2.5]) {
      const p = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.8, 6), mats.darkTimber));
      p.position.set(rx, 0.9, 0.4);
      group.add(p);
    }
    const bar = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.08), mats.darkTimber));
    bar.position.set(2.05, 1.75, 0.4);
    const pelt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 0.05), new THREE.MeshStandardMaterial({ color: 0x7c4f2d, roughness: 0.9 }));
    pelt.position.set(2.05, 1.2, 0.42);
    const target = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12), mats.hay));
    target.rotation.x = Math.PI / 2;
    target.position.set(-1.8, 1.0, 1.65);
    group.add(bar, pelt, target);
    addHangingLantern(group, -0.6, 1.85, 1.05, 0, mats);
    const levelDecor = addUpgradeDecor(group, 3.8, 3.2, 2.3, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 5.6, 4.6, 3.4, mats);
  }

  if (b.type === 'forager_hut') {
    const cabin = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.4, 3.4), mats.timber));
    cabin.position.y = 1.3;
    group.add(cabin);
    addPitchedRoof(group, 4.4, 3.8, 2.4, 2.5, mats.mossyThatch, mats, roofSnowMeshes);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.65, 0.16), mats.darkTimber);
    door.position.set(0, 1.0, 1.74);
    group.add(door);
    addFlowerBox(group, -1.2, 0.6, 1.9, 0, mats);
    addFlowerBox(group, 1.2, 0.6, 1.9, 0, mats);
    // Berry crates outside door
    const crate = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.65), mats.timber));
    crate.position.set(1.5, 0.32, 1.2);
    const berries = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), mats.bannerRed);
    berries.scale.set(1.2, 0.6, 1.1);
    berries.position.set(1.5, 0.64, 1.2);
    group.add(crate, berries);
    smokeOrigin = addChimney(group, -1.2, 2.5, -1.0, 2.0, mats);
    const levelDecor = addUpgradeDecor(group, 4.0, 3.4, 2.5, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 5.0, 4.4, 3.4, mats);
  }

  if (b.type === 'hitching_post') {
    const floor = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 4.0), mats.cobble), false, true);
    floor.position.y = 0.06;
    group.add(floor);
    const shelter = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 2.4), mats.timber));
    shelter.position.set(-0.6, 1.15, -0.5);
    group.add(shelter);
    addPitchedRoof(group, 3.8, 2.8, 1.7, 2.2, mats.mossyThatch, mats, roofSnowMeshes);
    // Ox hitching tie rail & water trough
    for (const px of [-0.5, 1.8]) {
      const p = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.15, 6), mats.darkTimber));
      p.position.set(px, 0.6, 1.25);
      group.add(p);
    }
    const rail = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.1), mats.darkTimber));
    rail.position.set(0.65, 1.02, 1.25);
    const trough = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.65), mats.darkTimber));
    trough.position.set(1.6, 0.35, -0.5);
    group.add(rail, trough);
    const levelDecor = addUpgradeDecor(group, 3.8, 2.8, 2.3, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 5.2, 4.0, 3.2, mats);
  }

  if (b.type === 'sheep_pasture') {
    const barn = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.3, 3.0), mats.timber));
    barn.position.set(-1.6, 1.2, -1.3);
    group.add(barn);
    addPitchedRoof(group, 4.4, 3.4, 2.1, 2.35, mats.mossyThatch, mats, roofSnowMeshes);
    // Large split-rail meadow pen
    const pen = new THREE.Group();
    const mkRail = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = Math.atan2(z2 - z1, x2 - x1);
      const f = new THREE.Group();
      f.position.set((x1 + x2) / 2, 0.1, (z1 + z2) / 2);
      f.rotation.y = -ang;
      const r1 = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.07), mats.timber));
      r1.position.y = 0.68;
      const r2 = r1.clone();
      r2.position.y = 0.34;
      f.add(r1, r2);
      pen.add(f);
    };
    mkRail(-3.8, -0.1, 3.8, -0.1);
    mkRail(3.8, -0.1, 3.8, 3.2);
    mkRail(-3.8, 3.2, 3.8, 3.2);
    mkRail(-3.8, -0.1, -3.8, 3.2);
    group.add(pen);
    const bale = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 8), mats.hay));
    bale.rotation.z = Math.PI / 2;
    bale.position.set(1.8, 0.5, -1.4);
    group.add(bale);
    const levelDecor = addUpgradeDecor(group, 4.0, 3.0, 2.4, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 7.8, 6.2, 3.4, mats);
  }

  if (b.type === 'trading_post') {
    const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.8, 5.4), mats.darkStone));
    plinth.position.y = 0.0;
    group.add(plinth);
    const main = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.1, 4.2), mats.tudorOchre));
    main.position.y = 1.95;
    group.add(main);
    addTimberFrame(group, 6.8, 4.2, 3.1, 0.4, mats);
    addPitchedRoof(group, 7.2, 4.6, 3.1, 3.5, mats.woodShingle, mats, roofSnowMeshes);
    // Loading dock awning & cargo crates
    const awning = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 1.8), mats.bannerRed));
    awning.position.set(0, 2.35, 2.75);
    awning.rotation.x = 0.25;
    const dock = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 1.6), mats.timber));
    dock.position.set(0, 0.45, 2.8);
    group.add(awning, dock);
    addBarrel(group, -2.2, 0.62, 2.85, mats);
    addBarrel(group, 2.2, 0.62, 2.85, mats);
    addShopSign(group, -2.6, 2.55, 2.2, 0, 0x8f6228, mats);
    addHangingLantern(group, 1.3, 2.35, 2.15, 0, mats);
    smokeOrigin = addChimney(group, 2.2, 3.5, -1.2, 2.2, mats);
    const levelDecor = addUpgradeDecor(group, 6.8, 4.2, 3.5, mats);
    return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, 7.8, 5.4, 4.2, mats);
  }

  // Standard Tudor half-timbered / Manor Lords burgage buildings: Cottage, Bakery, Tavern, Apothecary, Bank, Weaver
  const houseHash = Math.abs(Math.sin(b.x * 12.9898 + b.y * 78.233) * 43758.5453) % 1;
  const w = b.type === 'tavern' ? 6.2 : b.type === 'bank' ? 5.8 : 4.8;
  const d = b.type === 'tavern' ? 4.8 : 4.2;
  const isUpgradedBurgage = b.type === 'cottage' && b.level >= 2;
  const h = b.type === 'tavern' || b.type === 'bank' ? 3.5 : isUpgradedBurgage ? 4.15 : 2.75;
  const wallMat =
    b.type === 'bank'
      ? mats.stone
      : b.type === 'tavern' || b.type === 'bakery' || (b.type === 'cottage' && houseHash > 0.45)
        ? mats.tudorOchre
        : mats.tudorWall;
  const roofMat =
    b.type === 'tavern' || b.type === 'bakery'
      ? mats.woodShingle
      : b.type === 'apothecary'
        ? mats.apothecaryRoof
        : b.type === 'weaver'
          ? mats.weaverRoof
          : b.type === 'bank'
            ? mats.slate
            : houseHash > 0.48 || isUpgradedBurgage
              ? mats.woodShingle
              : mats.mossyThatch;

  const plinth = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 1.1, d + 0.35), mats.darkStone));
  plinth.position.y = -0.15;
  group.add(plinth);

  const mainBox = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat));
  mainBox.position.y = 0.4 + h / 2;
  group.add(mainBox);
  if (b.type !== 'bank') {
    addTimberFrame(group, w, d, h, 0.4, mats);
  }

  if (b.type === 'tavern') {
    const jetty = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 1.75, d + 0.55), mats.tudorWall));
    jetty.position.y = 0.4 + h * 0.72;
    group.add(jetty);
    addTimberFrame(group, w + 0.55, d + 0.55, 1.75, 0.4 + h * 0.72 - 0.875, mats);
    addBarrel(group, w * 0.42, 0.38, d * 0.62, mats);
    addBarrel(group, w * 0.25, 0.38, d * 0.65, mats);
    addShopSign(group, -w * 0.42, 2.55, d / 2 + 0.3, 0, 0x7d3a24, mats);
    // Outdoor ale table
    const tbl = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 0.72), mats.timber));
    tbl.position.set(-w * 0.28, 0.72, d * 0.74);
    group.add(tbl);
  } else if (isUpgradedBurgage) {
    // Manor Lords Lv.2+ cantilevered upper half-timbered Burgage story
    const jetty = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 1.65, d + 0.45), mats.tudorWall));
    jetty.position.y = 0.4 + h * 0.72;
    group.add(jetty);
    addTimberFrame(group, w + 0.45, d + 0.45, 1.65, 0.4 + h * 0.72 - 0.825, mats);
    addWindow(group, -w * 0.28, 3.25, d / 2 + 0.25, 0, mats, 0.68, 0.82);
    addWindow(group, w * 0.28, 3.25, d / 2 + 0.25, 0, mats, 0.68, 0.82);
  }

  // Steep authentic 50-degree medieval roof pitch!
  const roofH = b.type === 'tavern' ? 3.5 : b.type === 'bank' ? 2.8 : 3.05;
  addPitchedRoof(group, w + 0.45, d + 0.45, roofH, 0.4 + h, roofMat, mats, roofSnowMeshes);

  if (b.type === 'cottage') {
    addBurgageGarden(group, w, d, houseHash, mats, b.burgageExtension ?? 'none');
  }

  if (b.type === 'bakery') {
    const oven = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), mats.brick));
    oven.position.set(w * 0.5 + 0.6, 0.45, 0);
    // Bread stall awning & loaves
    const stall = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 0.65), mats.timber));
    stall.position.set(-1.35, 0.72, d / 2 + 0.55);
    const loaves = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 0.36), new THREE.MeshStandardMaterial({ color: 0xc98b3d, roughness: 0.85 }));
    loaves.position.set(-1.35, 1.15, d / 2 + 0.55);
    group.add(oven, stall, loaves);
    addShopSign(group, w * 0.32, 2.35, d / 2 + 0.05, 0, 0x9b642c, mats);
  }

  if (b.type === 'apothecary') {
    // Raised herb garden bed with fragrant purple/green blooms
    addFlowerBox(group, -1.35, 0.55, d / 2 + 0.62, 0, mats);
    addFlowerBox(group, 1.35, 0.55, d / 2 + 0.62, 0, mats);
    addShopSign(group, -w * 0.38, 2.3, d / 2 + 0.05, 0, 0x4b7556, mats);
  }

  if (b.type === 'weaver') {
    // Drying cloth rack draped with crimson & indigo fabric
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 6), mats.darkTimber);
    p1.position.set(w * 0.5 + 0.55, 0.85, -0.7);
    const p2 = p1.clone();
    p2.position.z = 0.7;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.6), mats.darkTimber);
    cross.position.set(w * 0.5 + 0.55, 1.55, 0);
    const bolt1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.5), mats.bannerRed);
    bolt1.position.set(w * 0.5 + 0.55, 1.05, -0.32);
    const bolt2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 0.5), mats.weaverRoof);
    bolt2.position.set(w * 0.5 + 0.55, 1.05, 0.32);
    group.add(p1, p2, cross, bolt1, bolt2);
    addShopSign(group, -w * 0.38, 2.3, d / 2 + 0.05, 0, 0x3b5978, mats);
  }

  if (b.type === 'bank') {
    for (const px of [-1.4, 1.4]) {
      const col = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.9, 10), mats.plaster));
      col.position.set(px, 1.8, d * 0.5 + 0.55);
      group.add(col);
    }
    const lintel = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 1.2), mats.stone));
    lintel.position.set(0, 3.35, d * 0.5 + 0.45);
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14), mats.brass);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 3.4, d * 0.5 + 1.08);
    group.add(lintel, emblem);
  }

  if (b.type === 'cottage') {
    addFlowerBox(group, -w * 0.28, 1.32, d / 2 + 0.14, 0, mats);
    addFlowerBox(group, w * 0.28, 1.32, d / 2 + 0.14, 0, mats);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.18), mats.darkTimber);
  door.position.set(0, 1.22, d / 2 + 0.06);
  group.add(door);
  addHangingLantern(group, 0.68, 2.0, d / 2 + 0.04, 0, mats);

  addWindow(group, -w * 0.28, 1.85, d / 2 + 0.04, 0, mats);
  addWindow(group, w * 0.28, 1.85, d / 2 + 0.04, 0, mats);
  addWindow(group, 0, 1.85, -d / 2 - 0.04, Math.PI, mats);

  smokeOrigin = addChimney(group, w * 0.3, 0.4 + h, -d * 0.2, 2.4, mats);
  const levelDecor = addUpgradeDecor(group, w, d, h + 0.4, mats);

  return finalizeBuildableRig({ group, smokeOrigin, roofSnowMeshes, levelDecor }, w + 0.5, d + 0.5, h + 1.2, mats);
}

// =========================================================================
// TRAVELLING MERCHANT COVERED CARAVAN WAGON
// =========================================================================
export function buildCaravanWagon(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const bed = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 2.15), mats.darkTimber));
  bed.position.y = 0.95;
  g.add(bed);
  // Arched cream canvas canopy cover
  const cover = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 3.85, 12, 1, false, 0, Math.PI), mats.clothCream));
  cover.rotation.z = Math.PI / 2;
  cover.rotation.x = Math.PI / 2;
  cover.position.set(-0.15, 1.68, 0);
  g.add(cover);
  // Painted merchant trim stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 2.28), mats.bannerRed);
  stripe.position.set(-0.15, 1.55, 0);
  g.add(stripe);
  // 4 large spoked wooden wheels
  for (const wx of [-1.25, 1.15]) {
    for (const wz of [-1.18, 1.18]) {
      const wheel = shadowOn(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 6, 14), mats.darkTimber));
      wheel.position.set(wx, 0.62, wz);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 8), mats.iron);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.62, wz);
      g.add(wheel, hub);
    }
  }
  // Driver's bench, front brass lantern & trade pennant
  const bench = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 1.85), mats.timber));
  bench.position.set(1.88, 1.32, 0);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), mats.windowLit);
  lantern.position.set(2.15, 1.62, 0.92);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.8, 6), mats.darkTimber);
  pole.position.set(-1.95, 2.1, 1.0);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.04), mats.bannerRed);
  flag.position.set(-1.45, 3.65, 1.0);
  // Side crates & sacks
  const crate = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.72), mats.timber));
  crate.position.set(0.6, 0.31, 1.75);
  const sack = shadowOn(new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), mats.hay));
  sack.scale.set(1.15, 0.75, 0.95);
  sack.position.set(-0.4, 0.3, 1.75);
  g.add(bench, lantern, pole, flag, crate, sack);
  return g;
}

// =========================================================================
// MANOR LORDS LIVESTOCK (Draft Oxen & Wool Sheep)
// =========================================================================
export function buildOxMesh(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const hide = new THREE.MeshStandardMaterial({ color: 0x5c3c27, roughness: 0.88 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xd9cfb8, roughness: 0.55 });
  const body = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 0.74), hide));
  body.position.y = 0.82;
  const shoulder = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.88, 0.78), hide));
  shoulder.position.set(0.45, 0.88, 0);
  const head = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.42), hide));
  head.position.set(0.88, 0.92, 0);
  const yoke = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.95), mats.darkTimber));
  yoke.position.set(0.56, 1.32, 0);
  for (const sz of [-0.2, 0.2]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 6), hornMat);
    horn.rotation.x = sz > 0 ? 0.55 : -0.55;
    horn.position.set(0.92, 1.22, sz * 1.15);
    g.add(horn);
  }
  for (const lx of [-0.48, 0.48]) {
    for (const lz of [-0.22, 0.22]) {
      const leg = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.56, 7), hide));
      leg.position.set(lx, 0.28, lz);
      g.add(leg);
    }
  }
  g.add(body, shoulder, head, yoke);
  return g;
}

export function buildSheepMesh(): THREE.Group {
  const g = new THREE.Group();
  const fleece = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.96 });
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x352c25, roughness: 0.88 });
  const wool = shadowOn(new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), fleece));
  wool.scale.set(1.25, 0.92, 0.88);
  wool.position.y = 0.52;
  const head = shadowOn(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.22), faceMat));
  head.position.set(0.58, 0.62, 0);
  for (const lx of [-0.24, 0.24]) {
    for (const lz of [-0.14, 0.14]) {
      const leg = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.34, 6), faceMat));
      leg.position.set(lx, 0.17, lz);
      g.add(leg);
    }
  }
  g.add(wool, head);
  return g;
}
