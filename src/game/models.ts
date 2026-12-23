import * as THREE from 'three';
import { EnemyKind, RiderFormId } from './types';
import { createContactShadowTexture, createHeroRingTexture } from './textures';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMesh?: THREE.Object3D;
  hyperWings?: THREE.Group;
  maskedArmorParts: THREE.Object3D[];
  ringMesh: THREE.Mesh;
  eyeMeshes: THREE.Mesh[];
  hornMeshes: THREE.Mesh[];
  primaryColorHex: string;
  baseScale: number;
}

const sharedContactShadow = (() => {
  let tex: THREE.CanvasTexture | null = null;
  return () => {
    if (!tex) tex = createContactShadowTexture();
    return tex;
  };
})();

function makeMat(
  color: number,
  metalness: number,
  roughness: number,
  emissive = 0x000000,
  emissiveIntensity = 0,
  clearcoat = 0,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness,
    roughness,
    emissive,
    emissiveIntensity,
    clearcoat,
    clearcoatRoughness: Math.max(0.06, roughness * 0.5),
  });
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  return addPart(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  seg = 10,
): THREE.Mesh {
  return addPart(parent, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz);
}

function addSphere(
  parent: THREE.Object3D,
  r: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  rx = 0,
  ry = 0,
  rz = 0,
  seg = 12,
): THREE.Mesh {
  return addPart(parent, new THREE.SphereGeometry(r, seg, Math.max(8, seg - 2)), mat, x, y, z, rx, ry, rz, sx, sy, sz);
}

/**
 * Iconic series-accurate Beetle Horns & Crest sculpted with tapered cylinders/cones
 */
function createBeetleHorn(
  hornMat: THREE.Material,
  trimMat: THREE.Material,
  kind: 'kabuto' | 'gatack' | 'thebee' | 'dark',
): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'kabuto' || kind === 'dark') {
    // Sleek central rhinoceros beetle horn base curving forward & sharply up into a Y-fork!
    addBox(g, 0.16, 0.08, 0.18, trimMat, 0, 0.04, 0.19, 0.25, 0, 0);
    // Lower forward stem
    addCyl(g, 0.045, 0.068, 0.24, hornMat, 0, 0.15, 0.26, -0.45, 0, 0, 8);
    // Upper soaring sweep
    addCyl(g, 0.036, 0.048, 0.26, hornMat, 0, 0.34, 0.29, 0.18, 0, 0, 8);
    // Sculpted Y-fork twin prongs at tip
    for (const side of [-1, 1]) {
      const prong = addPart(
        g,
        new THREE.ConeGeometry(0.032, 0.2, 6),
        hornMat,
        side * 0.065,
        0.5,
        0.24,
        -0.38,
        0,
        side * -0.58,
      );
      prong.castShadow = true;
    }
    // Red/silver brow ridge across forehead
    addBox(g, 0.31, 0.045, 0.08, trimMat, 0, 0.05, 0.17, 0.1, 0, 0);
    // Dark Kabuto crimson horn highlight streak
    if (kind === 'dark') {
      addBox(g, 0.025, 0.36, 0.03, trimMat, 0, 0.24, 0.31, -0.1, 0, 0);
    }
  } else if (kind === 'gatack') {
    // Iconic Stag Beetle dual curved serrated mandibles!
    addBox(g, 0.3, 0.06, 0.12, trimMat, 0, 0.05, 0.18, 0.1, 0, 0);
    for (const side of [-1, 1]) {
      // Base outward stalk
      addCyl(g, 0.042, 0.06, 0.26, hornMat, side * 0.16, 0.17, 0.2, -0.35, 0, side * -0.32, 8);
      // Mid curve vertical sweep
      addCyl(g, 0.035, 0.045, 0.28, hornMat, side * 0.22, 0.39, 0.18, 0.06, 0, side * 0.1, 8);
      // Sharp inward pincer tip
      addPart(
        g,
        new THREE.ConeGeometry(0.035, 0.24, 6),
        hornMat,
        side * 0.14,
        0.56,
        0.16,
        -0.25,
        0,
        side * 0.72,
      );
      // Inner stag tooth spikes
      addPart(g, new THREE.ConeGeometry(0.025, 0.09, 5), trimMat, side * 0.15, 0.35, 0.2, 0, 0, side * 1.15);
      addPart(g, new THREE.ConeGeometry(0.02, 0.075, 5), trimMat, side * 0.16, 0.45, 0.19, 0, 0, side * 1.2);
    }
  } else {
    // TheBee sleek wasp helmet crest & swept-back golden antennae
    addBox(g, 0.2, 0.09, 0.22, hornMat, 0, 0.16, 0.12, -0.25, 0, 0);
    addBox(g, 0.28, 0.05, 0.1, trimMat, 0, 0.06, 0.17, 0, 0, 0);
    for (const side of [-1, 1]) {
      addCyl(g, 0.022, 0.04, 0.38, hornMat, side * 0.11, 0.3, -0.02, -0.78, 0, side * -0.28, 6);
    }
  }
  return g;
}

/**
 * Series-accurate Zecter Belt buckle with miniature beetle shell, eyes & horn lever
 */
function createZecterBelt(
  torso: THREE.Group,
  kind: 'kabuto' | 'gatack' | 'thebee' | 'dark' | 'hyper',
  silverMat: THREE.Material,
  darkMat: THREE.Material,
  bodyMat: THREE.Material,
  eyeMat: THREE.Material,
  goldMat: THREE.Material,
) {
  // Belt strap wrapping waist
  addCyl(torso, 0.26, 0.25, 0.11, silverMat, 0, 0.0, 0.0, 0, 0, 0, 14);
  addBox(torso, 0.44, 0.12, 0.34, darkMat, 0, 0.0, 0.01);

  if (kind === 'thebee') {
    // TheBee uses a wrist Zecter; waist holds sleek hexagonal ZECT buckle
    addBox(torso, 0.22, 0.12, 0.09, goldMat, 0, 0.0, 0.2);
    addBox(torso, 0.12, 0.07, 0.05, darkMat, 0, 0.0, 0.24);
    return;
  }

  // Left-side 1-2-3 Rider Kick buttons strip on the belt!
  for (let i = 0; i < 3; i++) {
    addBox(torso, 0.032, 0.055, 0.035, i === 0 ? bodyMat : goldMat, -0.17 + i * 0.038, 0.01, 0.2);
  }

  // Central Beetle Zecter Carapace
  addSphere(torso, 0.085, bodyMat, 0.02, 0.005, 0.21, 1.35, 0.85, 0.72, 0, 0, 0, 10);
  // Zecter glowing compound eyes
  for (const side of [-1, 1]) {
    addSphere(torso, 0.022, eyeMat, 0.02 + side * 0.045, 0.02, 0.255, 1.1, 0.8, 0.6, 0, 0, 0, 6);
  }

  // Miniature Horn Lever on the belt!
  if (kind === 'gatack') {
    for (const side of [-1, 1]) {
      addCyl(torso, 0.014, 0.022, 0.14, bodyMat, 0.02 + side * 0.055, 0.085, 0.22, -0.25, 0, side * -0.22, 6);
    }
  } else {
    addCyl(torso, 0.014, 0.022, 0.15, kind === 'hyper' ? goldMat : bodyMat, 0.02, 0.09, 0.23, -0.25, 0, 0, 6);
  }

  // Hyper Zecter mounted on left hip!
  if (kind === 'hyper') {
    const hz = new THREE.Group();
    hz.position.set(-0.28, -0.02, 0.12);
    hz.rotation.set(0.1, -0.8, 0.15);
    addSphere(hz, 0.075, goldMat, 0, 0, 0, 1.1, 0.8, 0.9, 0, 0, 0, 10);
    addCyl(hz, 0.012, 0.022, 0.14, bodyMat, 0, 0.08, 0.05, -0.4, 0, 0, 6);
    torso.add(hz);
  }
}

/**
 * Series-accurate Weapon: PERFECT ZECTER (Sword Mode) — Kabuto Hyper Form ONLY!
 */
function buildPerfectZecter(
  goldMat: THREE.Material,
  silverMat: THREE.Material,
  darkMat: THREE.Material,
  cyanGlow: THREE.Material,
  crimsonMat: THREE.Material,
): THREE.Group {
  const sword = new THREE.Group();
  sword.position.set(0.08, -0.58, 0.18);

  // Sculpted handgrip & pommel
  addCyl(sword, 0.042, 0.048, 0.34, darkMat, 0, 0, -0.08, Math.PI / 2, 0, 0, 8);
  addSphere(sword, 0.055, goldMat, 0, 0, -0.26, 1, 1, 1.2, 0, 0, 0, 8);

  // Iconic wide winged Golden Crossguard & Kabuto emblem housing
  addBox(sword, 0.14, 0.24, 0.28, goldMat, 0, 0.02, 0.14);
  addBox(sword, 0.32, 0.08, 0.16, goldMat, 0, 0.04, 0.16);
  // Crimson Kabuto jewel crest in guard
  addSphere(sword, 0.06, crimsonMat, 0, 0.06, 0.18, 0.85, 0.65, 1.4, 0, 0, 0, 8);
  // Miniature attached Zecter slots (TheBee yellow, Drake blue accent, Sasword violet glow)
  addBox(sword, 0.045, 0.16, 0.08, makeMat(0xeab308, 0.8, 0.2, 0xeab308, 0.4), -0.09, 0.05, 0.22);
  addBox(sword, 0.045, 0.16, 0.08, makeMat(0x38bdf8, 0.8, 0.2, 0x38bdf8, 0.4), 0.09, 0.05, 0.22);

  // Wide beveled Metallic Silver & Cyan Energy Blade!
  addBox(sword, 0.048, 0.17, 1.18, silverMat, 0, 0.02, 0.82);
  addBox(sword, 0.06, 0.055, 1.14, cyanGlow, 0, 0.08, 0.82);
  addBox(sword, 0.062, 0.04, 1.0, goldMat, 0, -0.04, 0.78);
  // Tapered sword tip
  const tipShape = new THREE.Shape();
  tipShape.moveTo(0, -0.085);
  tipShape.lineTo(0.28, 0);
  tipShape.lineTo(0, 0.085);
  tipShape.closePath();
  const tipGeo = new THREE.ExtrudeGeometry(tipShape, { depth: 0.042, bevelEnabled: false });
  tipGeo.center();
  const tip = new THREE.Mesh(tipGeo, silverMat);
  tip.position.set(0, 0.02, 1.54);
  tip.rotation.y = -Math.PI / 2;
  tip.castShadow = true;
  sword.add(tip);

  return sword;
}

/**
 * Series-accurate Weapon: GATACK DOUBLE CALIBUR (curved crescent twin swords!)
 */
function buildDoubleCalibur(
  side: -1 | 1,
  cobaltMat: THREE.Material,
  silverMat: THREE.Material,
  darkMat: THREE.Material,
  orangeGlow: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(side * 0.08, -0.58, 0.16);

  // Curved hilt & knuckle guard
  addCyl(g, 0.036, 0.042, 0.28, darkMat, 0, 0, -0.04, Math.PI / 2, 0, 0, 8);
  addBox(g, 0.08, 0.14, 0.16, cobaltMat, 0, 0.02, 0.12);
  addSphere(g, 0.04, orangeGlow, 0, 0.04, 0.14, 0.8, 0.8, 1.2, 0, 0, 0, 8);

  // Curved Stag-Mandible Crescent Blade!
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.05);
  bladeShape.quadraticCurveTo(0.45, -0.09, 0.92, 0.12);
  bladeShape.lineTo(1.04, 0.22);
  bladeShape.quadraticCurveTo(0.48, 0.11, 0, 0.06);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.036, bevelEnabled: false });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, silverMat);
  blade.position.set(side * 0.01, 0.04, 0.62);
  blade.rotation.y = -Math.PI / 2;
  blade.castShadow = true;
  g.add(blade);

  // Cobalt spine reinforcement along back edge
  addBox(g, 0.042, 0.042, 0.56, cobaltMat, 0, 0.075, 0.42, -0.1, 0, 0);
  return g;
}

/**
 * Series-accurate Weapon: THEBEE ZECTER (Wrist-mounted Wasp Stinger!)
 */
function buildTheBeeStinger(
  goldMat: THREE.Material,
  darkMat: THREE.Material,
  yellowGlow: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0.08, -0.52, 0.12);

  // Wasp armored gauntlet housing
  addSphere(g, 0.12, goldMat, 0, 0.02, 0.08, 0.9, 0.78, 1.35, 0, 0, 0, 10);
  // Black wasp stripes across carapace
  addBox(g, 0.22, 0.06, 0.05, darkMat, 0, 0.06, 0.06);
  addBox(g, 0.2, 0.06, 0.05, darkMat, 0, 0.06, 0.15);
  // Glowing yellow wasp eyes
  for (const side of [-1, 1]) {
    addSphere(g, 0.028, yellowGlow, side * 0.06, 0.04, 0.19, 1, 0.8, 0.8, 0, 0, 0, 6);
  }
  // Sharp tapered metallic stinger needle
  addPart(g, new THREE.ConeGeometry(0.048, 0.76, 8), goldMat, 0, 0.01, 0.56, Math.PI / 2, 0, 0);
  addCyl(g, 0.015, 0.026, 0.4, yellowGlow, 0, 0.01, 0.74, Math.PI / 2, 0, 0, 8);
  return g;
}

/**
 * Civilian Human Form (before Henshin!): Tendou Souji & Arata Kagami
 */
export function buildHumanModel(
  character: 'tendou' | 'kagami',
  ringColorHex: string,
  scale = 1.12,
): CharacterRig {
  const isTendou = character === 'tendou';
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  const skinMat = makeMat(0xefc09e, 0.04, 0.62);
  const hairMat = makeMat(isTendou ? 0x1e1816 : 0x26201c, 0.14, 0.56);
  const eyeWhiteMat = makeMat(0xf8fafc, 0.05, 0.25);
  const pupilMat = makeMat(0x111827, 0.1, 0.2);

  // Iconic outfits: Tendou (sleek black jacket + crimson collar trim + cream shirt + dark jeans)
  // Kagami (cobalt/navy ZECT cadet jacket + white shirt + khaki trousers)
  const jacketMat = makeMat(isTendou ? 0x1a1e26 : 0x1e3a8a, 0.12, 0.58);
  const shirtMat = makeMat(isTendou ? 0xf3eee6 : 0xe2e8f0, 0.06, 0.72);
  const accentMat = makeMat(isTendou ? 0xc81e1e : 0xdc2626, 0.25, 0.42);
  const silverMat = makeMat(0xd1d5db, 0.86, 0.22, 0x000000, 0, 0.65);
  const pantsMat = makeMat(isTendou ? 0x1f2a3c : 0x8b7e66, 0.05, 0.78);
  const shoeMat = makeMat(isTendou ? 0x231a15 : 0x161920, 0.22, 0.48);

  // Ground Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.85, 1.85),
    new THREE.MeshBasicMaterial({
      map: sharedContactShadow(),
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // Ground ring
  const ringMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 2.26),
    new THREE.MeshBasicMaterial({
      map: createHeroRingTexture(ringColorHex),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.035;
  root.add(ringMesh);

  // Torso (waist pivot)
  const torso = new THREE.Group();
  torso.position.y = 1.04;
  bodyPivot.add(torso);

  // Waist / belt (Zecter Rider Belt ready to receive Zecter!)
  addCyl(torso, 0.21, 0.2, 0.14, shoeMat, 0, 0.0, 0, 0, 0, 0, 12);
  addBox(torso, 0.18, 0.085, 0.06, silverMat, 0, 0.0, 0.2);
  addBox(torso, 0.09, 0.045, 0.03, accentMat, 0, 0.0, 0.228);

  // Inner shirt
  addCyl(torso, 0.22, 0.195, 0.64, shirtMat, 0, 0.34, 0.01, 0, 0, 0, 12);
  // Open casual jacket panels (left & right + back)
  for (const side of [-1, 1]) {
    addBox(torso, 0.15, 0.62, 0.25, jacketMat, side * 0.175, 0.35, -0.005, 0, side * -0.1, 0);
    // Stylish lapel / collar trim
    addBox(torso, 0.055, 0.34, 0.05, isTendou ? accentMat : silverMat, side * 0.105, 0.5, 0.13, -0.1, 0, side * -0.18);
  }
  addBox(torso, 0.44, 0.64, 0.16, jacketMat, 0, 0.36, -0.085);
  // Jacket raised collar around neck
  addCyl(torso, 0.15, 0.17, 0.1, jacketMat, 0, 0.69, -0.02, 0, 0, 0, 12);
  // Kagami's subtle ZECT chest badge
  if (!isTendou) {
    addBox(torso, 0.085, 0.045, 0.025, silverMat, 0.165, 0.54, 0.13);
    addBox(torso, 0.04, 0.022, 0.026, accentMat, 0.165, 0.54, 0.138);
  }

  // Human Neck & Sculpted Head
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0);
  torso.add(head);

  addCyl(head, 0.082, 0.092, 0.14, skinMat, 0, 0.04, 0, 0, 0, 0, 10);
  // Rounded sculpted head
  addSphere(head, 0.195, skinMat, 0, 0.23, 0.01, 0.92, 1.06, 0.98, 0, 0, 0, 16);
  // Ears
  for (const side of [-1, 1]) {
    addSphere(head, 0.042, skinMat, side * 0.175, 0.22, 0.0, 0.55, 0.9, 0.7, 0, 0, 0, 8);
  }
  // Nose bridge
  addBox(head, 0.036, 0.068, 0.045, skinMat, 0, 0.22, 0.19, -0.18, 0, 0);
  // Subtle mouth
  addBox(head, 0.068, 0.014, 0.018, makeMat(0x9f6454, 0.05, 0.65), 0, 0.14, 0.18);

  // Expressive Eyes & Brows
  const eyeMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    addSphere(head, 0.028, eyeWhiteMat, side * 0.068, 0.25, 0.165, 1.2, 0.72, 0.55, 0, side * 0.15, 0, 8);
    const pupil = addSphere(head, 0.017, pupilMat, side * 0.068, 0.25, 0.18, 0.95, 0.95, 0.6, 0, 0, 0, 8);
    eyeMeshes.push(pupil);
    addBox(head, 0.065, 0.016, 0.022, hairMat, side * 0.07, 0.295, 0.165, 0, 0, side * (isTendou ? -0.14 : -0.06));
  }

  // Stylized Hair (Tendou: iconic swept side-parted dark hair; Kagami: short neat spiky crop)
  addSphere(head, 0.206, hairMat, 0, 0.285, -0.02, 0.98, 0.88, 1.04, -0.08, 0, 0, 14);
  if (isTendou) {
    // Swept crown tuft & side bangs
    addBox(head, 0.22, 0.09, 0.14, hairMat, 0.03, 0.39, 0.09, -0.18, 0.2, -0.18);
    addBox(head, 0.085, 0.14, 0.07, hairMat, -0.14, 0.3, 0.12, 0.08, 0.15, 0.25);
    addBox(head, 0.08, 0.13, 0.065, hairMat, 0.145, 0.29, 0.11, 0.08, -0.15, -0.22);
    addBox(head, 0.28, 0.2, 0.11, hairMat, 0, 0.2, -0.13, 0.12, 0, 0);
  } else {
    // Neat energetic spikes for Kagami
    addBox(head, 0.24, 0.08, 0.12, hairMat, 0, 0.37, 0.09, -0.22, 0, 0);
    for (const sx of [-0.07, 0, 0.07]) {
      addPart(head, new THREE.ConeGeometry(0.05, 0.11, 6), hairMat, sx, 0.43, 0.04, -0.3, 0, -sx * 2);
    }
    addBox(head, 0.27, 0.18, 0.1, hairMat, 0, 0.19, -0.13, 0.1, 0, 0);
  }

  // Arms (rolled jacket sleeves + bare forearms & hands)
  const buildHumanArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.36, 0.56, 0);
    addSphere(arm, 0.115, jacketMat, side * 0.03, 0.02, 0, 1.0, 0.9, 1.0, 0, 0, 0, 10);
    addCyl(arm, 0.088, 0.078, 0.3, jacketMat, side * 0.04, -0.15, 0, 0, 0, 0, 10);
    addCyl(arm, 0.072, 0.064, 0.28, isTendou ? jacketMat : skinMat, side * 0.04, -0.41, 0.01, 0, 0, 0, 10);
    // Shirt cuff
    addCyl(arm, 0.076, 0.076, 0.04, shirtMat, side * 0.04, -0.52, 0.01, 0, 0, 0, 8);
    // Bare hand
    addSphere(arm, 0.072, skinMat, side * 0.04, -0.59, 0.02, 0.95, 1.02, 0.88, 0, 0, 0, 8);
    return arm;
  };
  const leftArm = buildHumanArm(-1);
  const rightArm = buildHumanArm(1);
  torso.add(leftArm);
  torso.add(rightArm);

  // Legs (slim casual trousers + shoes)
  const buildHumanLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.15, 1.0, 0);
    addCyl(leg, 0.112, 0.095, 0.44, pantsMat, 0, -0.22, 0, 0, 0, 0, 10);
    addSphere(leg, 0.09, pantsMat, 0, -0.44, 0.02, 1, 1, 0.92, 0, 0, 0, 8);
    addCyl(leg, 0.092, 0.082, 0.44, pantsMat, 0, -0.66, 0, 0, 0, 0, 10);
    addBox(leg, 0.16, 0.095, 0.29, shoeMat, 0, -0.92, 0.055);
    addBox(leg, 0.165, 0.022, 0.3, shirtMat, 0, -0.975, 0.055);
    return leg;
  };
  const leftLeg = buildHumanLeg(-1);
  const rightLeg = buildHumanLeg(1);
  bodyPivot.add(leftLeg);
  bodyPivot.add(rightLeg);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    maskedArmorParts: [],
    ringMesh,
    eyeMeshes,
    hornMeshes: [],
    primaryColorHex: ringColorHex,
    baseScale: scale,
  };
}

export function buildRiderModel(
  form: RiderFormId | 'thebee' | 'dark_kabuto',
  ringColorHex: string,
  scale = 1.12,
): CharacterRig {
  if (form === 'tendou_human') {
    return buildHumanModel('tendou', ringColorHex, scale);
  }
  if (form === 'kagami_human') {
    return buildHumanModel('kagami', ringColorHex, scale);
  }

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  // Series-accurate Metallic Color Palettes
  let primary = 0xd92626; // Kabuto Metallic Crimson
  let secondary = 0xe2e8f0; // Brushed Titanium Silver
  let under = 0x11151d; // Matte Carbon Undersuit
  let eyeColor = 0x22d3ee; // Compound Cobalt/Cyan
  let beltAccent = 0xd92626;
  let hornKind: 'kabuto' | 'gatack' | 'thebee' | 'dark' = 'kabuto';

  const isMaskedForm = form === 'kabuto_masked' || form === 'gatack_masked';

  if (form === 'kabuto_masked') {
    primary = 0xb91c1c;
    secondary = 0xc2cbd6;
    eyeColor = 0x38bdf8;
  } else if (form === 'kabuto_hyper') {
    primary = 0xef2b2d;
    secondary = 0xf8fafc;
    eyeColor = 0x38bdf8;
    beltAccent = 0xf59e0b;
  } else if (form === 'gatack_masked') {
    primary = 0x1e40af;
    secondary = 0xc2cbd6;
    eyeColor = 0xf97316;
    beltAccent = 0x2563eb;
    hornKind = 'gatack';
  } else if (form === 'gatack_rider') {
    primary = 0x1d4ed8;
    secondary = 0xe2e8f0;
    eyeColor = 0xf97316;
    beltAccent = 0x2563eb;
    hornKind = 'gatack';
  } else if (form === 'thebee') {
    primary = 0xeab308;
    secondary = 0x181c24;
    under = 0x0f1218;
    eyeColor = 0xfde047;
    beltAccent = 0xf59e0b;
    hornKind = 'thebee';
  } else if (form === 'dark_kabuto') {
    primary = 0x16181f;
    secondary = 0xdc2626;
    under = 0x090b10;
    eyeColor = 0xfacc15;
    beltAccent = 0xef4444;
    hornKind = 'dark';
  }

  const armorMat = makeMat(primary, 0.78, 0.2, primary, form === 'kabuto_hyper' ? 0.14 : 0.04, 0.92);
  const silverMat = makeMat(secondary, 0.88, 0.18, 0x000000, 0, 0.7);
  const underMat = makeMat(under, 0.22, 0.68);
  const goldMat = makeMat(0xf59e0b, 0.94, 0.14, 0xf59e0b, 0.2, 0.95);
  const crimsonMat = makeMat(0xdc2626, 0.8, 0.18, 0xef4444, 0.35, 0.9);
  const darkFaceMat = makeMat(0x111827, 0.55, 0.32, 0x000000, 0, 0.6);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColor,
    emissive: eyeColor,
    emissiveIntensity: 1.9,
    roughness: 0.12,
    metalness: 0.45,
  });

  // Ground Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({
      map: sharedContactShadow(),
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // MOBA Hero Selection Ring
  const ringMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.38, 2.38),
    new THREE.MeshBasicMaterial({
      map: createHeroRingTexture(ringColorHex),
      transparent: true,
      depthWrite: false,
      opacity: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.035;
  root.add(ringMesh);

  // Torso group (pivoted at waist)
  const torso = new THREE.Group();
  torso.position.y = 1.04;
  bodyPivot.add(torso);

  // Athletic tapered waist/abdomen with silver abdominal ribs!
  addCyl(torso, 0.21, 0.19, 0.34, underMat, 0, 0.15, 0, 0, 0, 0, 10);
  if (!isMaskedForm) {
    for (let i = 0; i < 3; i++) {
      addBox(torso, 0.26 - i * 0.03, 0.048, 0.24, form === 'dark_kabuto' ? underMat : silverMat, 0, 0.12 + i * 0.075, 0.04);
    }
    if (form === 'dark_kabuto') {
      // Iconic glowing crimson circuit-board veins on Dark Kabuto!
      addBox(torso, 0.04, 0.32, 0.28, crimsonMat, -0.09, 0.38, 0.06);
      addBox(torso, 0.04, 0.32, 0.28, crimsonMat, 0.09, 0.38, 0.06);
      addBox(torso, 0.42, 0.035, 0.26, crimsonMat, 0, 0.46, 0.1);
    }
  }

  // Sculpted Heroic Chest Carapace!
  const chestMat = isMaskedForm ? silverMat : armorMat;
  addSphere(torso, 0.31, chestMat, 0, 0.46, 0.02, 1.12, 0.78, 0.72, 0.12, 0, 0, 14);
  // Twin angled pectoral wing armor plates
  for (const side of [-1, 1]) {
    addBox(
      torso,
      0.28,
      0.28,
      0.14,
      form === 'kabuto_hyper' ? goldMat : form === 'thebee' ? silverMat : chestMat,
      side * 0.15,
      0.47,
      0.17,
      -0.12,
      side * -0.26,
      side * 0.15,
    );
    // Silver / Gold collarbone wing trim
    addBox(
      torso,
      0.32,
      0.06,
      0.28,
      form === 'kabuto_hyper' ? goldMat : silverMat,
      side * 0.19,
      0.62,
      0.02,
      0,
      0,
      side * -0.22,
    );
  }
  // Central chest crest / glowing Hyper Core
  if (form === 'kabuto_hyper') {
    addSphere(torso, 0.095, eyeMat, 0, 0.46, 0.25, 0.9, 1.25, 0.55, 0, 0, 0, 10);
    addBox(torso, 0.16, 0.34, 0.09, goldMat, 0, 0.48, 0.2, 0, 0, 0);
  } else if (form === 'thebee') {
    // Honeycomb gold emblem on chest
    addBox(torso, 0.2, 0.24, 0.1, goldMat, 0, 0.46, 0.22);
    addBox(torso, 0.1, 0.16, 0.04, underMat, 0, 0.46, 0.27);
  } else if (!isMaskedForm) {
    addBox(torso, 0.14, 0.28, 0.12, form === 'dark_kabuto' ? crimsonMat : silverMat, 0, 0.46, 0.2);
  }
  // Armored back shell (beetle wing case silhouette!)
  addSphere(torso, 0.26, chestMat, 0, 0.46, -0.14, 1.0, 0.85, 0.58, -0.1, 0, 0, 12);
  addBox(torso, 0.06, 0.38, 0.08, form === 'kabuto_hyper' ? goldMat : silverMat, 0, 0.46, -0.27);
  // Sculpted Collar Ring
  addCyl(torso, 0.17, 0.2, 0.11, form === 'kabuto_hyper' ? goldMat : silverMat, 0, 0.68, 0, 0, 0, 0, 12);

  // Series-Accurate Zecter Belt!
  createZecterBelt(
    torso,
    form === 'kabuto_hyper' ? 'hyper' : hornKind,
    silverMat,
    darkFaceMat,
    makeMat(beltAccent, 0.85, 0.16, beltAccent, 0.45, 0.9),
    eyeMat,
    goldMat,
  );

  // Masked Form removable bulky outer chest, shell plates & Gatack Vulcan shoulder cannons
  const maskedArmorParts: THREE.Object3D[] = [];
  if (isMaskedForm) {
    const chestShell = addSphere(torso, 0.38, silverMat, 0, 0.46, 0.02, 1.14, 0.78, 0.78, 0, 0, 0, 12);
    const chestBar = addBox(torso, 0.68, 0.22, 0.36, silverMat, 0, 0.48, 0.06);
    const backJet = addBox(torso, 0.52, 0.36, 0.22, darkFaceMat, 0, 0.48, -0.26);
    maskedArmorParts.push(chestShell, chestBar, backJet);
    if (form === 'gatack_masked') {
      // Iconic blue collar armor plates & twin shoulder-mounted Gatack Vulcan cannons!
      for (const side of [-1, 1]) {
        const stripe = addBox(torso, 0.18, 0.24, 0.12, armorMat, side * 0.22, 0.48, 0.22);
        const pod = addBox(torso, 0.22, 0.2, 0.38, armorMat, side * 0.42, 0.74, -0.02);
        const barrel1 = addCyl(torso, 0.042, 0.042, 0.42, darkFaceMat, side * 0.37, 0.74, 0.24, Math.PI / 2, 0, 0, 8);
        const barrel2 = addCyl(torso, 0.042, 0.042, 0.42, darkFaceMat, side * 0.47, 0.74, 0.24, Math.PI / 2, 0, 0, 8);
        const muzzle = addBox(torso, 0.16, 0.08, 0.06, silverMat, side * 0.42, 0.74, 0.44);
        maskedArmorParts.push(stripe, pod, barrel1, barrel2, muzzle);
      }
    }
  }

  // Sculpted Helmet & Faceplate
  const head = new THREE.Group();
  head.position.set(0, 0.76, 0);
  torso.add(head);

  // Aerodynamic rounded beetle helmet dome
  addSphere(head, 0.225, isMaskedForm ? silverMat : armorMat, 0, 0.19, 0, 0.96, 1.06, 1.12, -0.05, 0, 0, 16);
  // Dark metallic faceplate inset & silver jaw/mouth grille
  addSphere(head, 0.175, darkFaceMat, 0, 0.14, 0.11, 0.95, 0.92, 0.78, 0, 0, 0, 12);
  addBox(head, 0.17, 0.095, 0.12, form === 'dark_kabuto' ? darkFaceMat : silverMat, 0, 0.065, 0.17, 0.15, 0, 0);
  // Vertical breathing vent slats on chin
  for (const vx of [-0.045, 0, 0.045]) {
    addBox(head, 0.016, 0.065, 0.03, darkFaceMat, vx, 0.065, 0.232);
  }

  // Iconic large faceted Compound Eyes!
  const eyeMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = addSphere(
      head,
      0.092,
      eyeMat,
      side * 0.105,
      0.195,
      0.18,
      1.18,
      0.86,
      0.56,
      -0.08,
      side * 0.42,
      side * (form === 'gatack_rider' || form === 'gatack_masked' ? 0.22 : -0.22),
      12,
    );
    eyeMeshes.push(eye);
  }

  // Beetle Horn
  const hornMeshes: THREE.Mesh[] = [];
  const hornGroup = createBeetleHorn(
    form === 'kabuto_hyper' ? goldMat : form === 'thebee' ? goldMat : armorMat,
    form === 'kabuto_hyper' ? goldMat : form === 'dark_kabuto' ? crimsonMat : silverMat,
    hornKind,
  );
  hornGroup.position.set(0, 0.22, 0.03);
  if (isMaskedForm) {
    hornGroup.rotation.x = 0.85; // Folded forward down in Masked Form!
    hornGroup.scale.setScalar(0.58);
  }
  hornGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      hornMeshes.push(child as THREE.Mesh);
    }
  });
  head.add(hornGroup);

  // Hyper Zecter Golden Tecter Energy Wings (5 layered feathers per side!)
  const hyperWings = new THREE.Group();
  hyperWings.position.set(0, 0.52, -0.24);
  hyperWings.visible = form === 'kabuto_hyper';
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.14, 0.04, 0);
    addBox(wing, 1.05, 0.14, 0.035, goldMat, side * 0.5, 0.34, -0.02, 0, side * -0.18, side * 0.46);
    addBox(wing, 0.88, 0.12, 0.03, eyeMat, side * 0.44, 0.18, -0.05, 0, side * -0.16, side * 0.3);
    addBox(wing, 0.74, 0.1, 0.03, goldMat, side * 0.38, 0.02, -0.06, 0, side * -0.14, side * 0.12);
    addBox(wing, 0.58, 0.085, 0.025, eyeMat, side * 0.3, -0.14, -0.05, 0, side * -0.12, side * -0.08);
    hyperWings.add(wing);
  }
  torso.add(hyperWings);

  // Articulated Arms with Sculpted Swept Shoulder Pauldrons & Forearm Armor
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.41, 0.56, 0);

    // Swept-up iconic beetle shoulder pauldron!
    if (isMaskedForm) {
      const heavyP = addSphere(arm, 0.22, silverMat, side * 0.06, 0.06, 0, 1.05, 0.9, 1.05, 0, 0, 0, 10);
      maskedArmorParts.push(heavyP);
    } else {
      addSphere(
        arm,
        0.18,
        form === 'kabuto_hyper' ? goldMat : armorMat,
        side * 0.08,
        0.07,
        0,
        1.15,
        0.72,
        1.05,
        0,
        0,
        side * -0.32,
        10,
      );
      addBox(
        arm,
        0.26,
        0.06,
        0.24,
        form === 'kabuto_hyper' ? goldMat : form === 'dark_kabuto' ? crimsonMat : silverMat,
        side * 0.1,
        0.13,
        0,
        0,
        0,
        side * -0.34,
      );
    }

    // Muscular upper arm
    addCyl(arm, 0.095, 0.082, 0.3, underMat, side * 0.06, -0.16, 0, 0, 0, 0, 10);
    // Elbow cap
    addSphere(arm, 0.082, silverMat, side * 0.06, -0.31, 0.02, 1, 0.8, 1.1, 0, 0, 0, 8);
    // Armored forearm gauntlet
    addCyl(
      arm,
      0.095,
      0.085,
      0.26,
      form === 'kabuto_masked'
        ? silverMat
        : form === 'gatack_masked'
          ? armorMat
          : form === 'dark_kabuto'
            ? underMat
            : armorMat,
      side * 0.06,
      -0.44,
      0.02,
      0,
      0,
      0,
      10,
    );
    if (form === 'dark_kabuto') {
      addBox(arm, 0.03, 0.22, 0.19, crimsonMat, side * 0.06, -0.44, 0.02);
    }
    // Armored fist
    addSphere(arm, 0.085, underMat, side * 0.06, -0.6, 0.04, 1.0, 0.95, 1.1, 0, 0, 0, 8);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  torso.add(leftArm);
  torso.add(rightArm);

  // Iconic Signature Weapons — Kabuto (Masked/Rider) & Dark Kabuto fight BARE-HANDED!
  let weaponMesh: THREE.Object3D | undefined;
  if (form === 'kabuto_hyper') {
    const perfectZecter = buildPerfectZecter(goldMat, silverMat, darkFaceMat, eyeMat, crimsonMat);
    rightArm.add(perfectZecter);
    weaponMesh = perfectZecter;
  } else if (form === 'gatack_rider') {
    const rightBlade = buildDoubleCalibur(1, armorMat, silverMat, darkFaceMat, eyeMat);
    const leftBlade = buildDoubleCalibur(-1, armorMat, silverMat, darkFaceMat, eyeMat);
    rightArm.add(rightBlade);
    leftArm.add(leftBlade);
    weaponMesh = rightBlade;
  } else if (form === 'thebee') {
    const stinger = buildTheBeeStinger(goldMat, darkFaceMat, eyeMat);
    rightArm.add(stinger);
    weaponMesh = stinger;
  }

  // Sculpted Athletic Legs with Knee Guards, Shin Greaves & Glowing Rider Kick Soles!
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.18, 1.0, 0);

    // Muscular thigh
    addCyl(leg, 0.125, 0.105, 0.44, underMat, 0, -0.22, 0, 0, 0, 0, 10);
    // Outer thigh armor strap
    if (!isMaskedForm) {
      addBox(leg, 0.05, 0.24, 0.18, form === 'kabuto_hyper' ? goldMat : silverMat, side * 0.11, -0.18, 0);
    }
    // Sculpted metallic knee guard
    addSphere(
      leg,
      0.105,
      form === 'kabuto_hyper' ? goldMat : silverMat,
      0,
      -0.44,
      0.06,
      0.95,
      1.12,
      0.9,
      0,
      0,
      0,
      10,
    );
    // Tapered shin greave armor
    addCyl(
      leg,
      0.112,
      0.095,
      0.42,
      isMaskedForm ? silverMat : armorMat,
      0,
      -0.66,
      0.01,
      0,
      0,
      0,
      10,
    );
    if (form === 'dark_kabuto') {
      addBox(leg, 0.035, 0.36, 0.22, crimsonMat, 0, -0.66, 0.02);
    }
    // Armored Rider Boot & subtle glowing sole accent
    addBox(leg, 0.2, 0.11, 0.33, isMaskedForm ? silverMat : armorMat, 0, -0.92, 0.06);
    addBox(leg, 0.18, 0.03, 0.31, form === 'kabuto_hyper' ? eyeMat : darkFaceMat, 0, -0.985, 0.06);
    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg);
  bodyPivot.add(rightLeg);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMesh,
    hyperWings,
    maskedArmorParts,
    ringMesh,
    eyeMeshes,
    hornMeshes,
    primaryColorHex: ringColorHex,
    baseScale: scale,
  };
}

export function buildWormModel(kind: EnemyKind): CharacterRig {
  if (kind === 'thebee') {
    return buildRiderModel('thebee', '#EAB308', 1.15);
  }
  if (kind === 'dark_kabuto') {
    return buildRiderModel('dark_kabuto', '#EF4444', 1.18);
  }

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const isBoss = kind === 'worm_cassis' || kind === 'worm_gryllus';
  const isGryllus = kind === 'worm_gryllus';
  const isSalis = kind === 'worm_salis';
  const scale = isGryllus ? 1.42 : kind === 'worm_cassis' ? 1.32 : isSalis ? 1.16 : 1.0;
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  let shellHex = 0x3f4d3a; // Pupa Worm olive carapace
  let accentHex = 0x84cc16;
  let trimHex = 0x566448;
  let ringHex = '#84CC16';
  if (isSalis) {
    shellHex = 0x334155;
    accentHex = 0x10b981;
    trimHex = 0x64748b;
    ringHex = '#10B981';
  } else if (kind === 'worm_cassis') {
    shellHex = 0x4c1d24;
    accentHex = 0xf59e0b;
    trimHex = 0xd97706;
    ringHex = '#F59E0B';
  } else if (isGryllus) {
    shellHex = 0x0f241f;
    accentHex = 0x34d399;
    trimHex = 0x1f3f38;
    ringHex = '#34D399';
  }

  const shellMat = makeMat(shellHex, 0.48, 0.3, 0x000000, 0, 0.65);
  const trimMat = makeMat(trimHex, 0.62, 0.28, 0x000000, 0, 0.55);
  const darkMat = makeMat(0x0f1417, 0.25, 0.68);
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.65,
    roughness: 0.22,
  });

  // Ground shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95 * scale, 1.95 * scale),
    new THREE.MeshBasicMaterial({
      map: sharedContactShadow(),
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Enemy ground indicator ring
  const ringMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15 * scale, 2.15 * scale),
    new THREE.MeshBasicMaterial({
      map: createHeroRingTexture(ringHex),
      transparent: true,
      depthWrite: false,
      opacity: isBoss ? 0.88 : 0.54,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.032;
  root.add(ringMesh);

  const torso = new THREE.Group();
  torso.position.y = 0.98;
  bodyPivot.add(torso);

  // Ribbed organic segmented abdomen
  for (let i = 0; i < 3; i++) {
    addSphere(torso, 0.24 - i * 0.015, i % 2 === 0 ? darkMat : shellMat, 0, 0.06 + i * 0.12, -0.02, 1.0, 0.58, 0.72, 0.08, 0, 0, 10);
  }
  // Sculpted hunched chitinous thorax
  addSphere(torso, 0.34, shellMat, 0, 0.48, 0.03, 1.12, 0.78, 0.78, 0.18, 0, 0, 14);
  // Layered chest rib plates & glowing bio-core
  addSphere(torso, 0.11, glowMat, 0, 0.48, 0.25, 0.85, 1.25, 0.5, 0, 0, 0, 10);
  for (const side of [-1, 1]) {
    addBox(torso, 0.22, 0.26, 0.14, trimMat, side * 0.2, 0.52, 0.14, -0.18, side * -0.25, side * 0.2);
  }
  // Dorsal chitin spines for iconic alien silhouette
  for (let i = 0; i < (isBoss ? 4 : 2); i++) {
    addPart(
      torso,
      new THREE.ConeGeometry(isBoss ? 0.095 : 0.075, isBoss ? 0.56 : 0.34, 6),
      i % 2 === 0 ? shellMat : trimMat,
      0,
      0.72 - i * 0.15,
      -0.2 - i * 0.06,
      -0.85,
      0,
      0,
    );
  }

  // Sculpted alien insect head
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.09);
  torso.add(head);

  addSphere(head, 0.22, shellMat, 0, 0.15, 0.02, 0.92, 0.98, 1.28, 0.08, 0, 0, 12);
  addSphere(head, 0.13, darkMat, 0, 0.07, 0.16, 0.9, 0.8, 0.8, 0, 0, 0, 10);

  const eyeMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const e = addSphere(head, 0.068, glowMat, side * 0.11, 0.16, 0.22, 1.15, 0.7, 0.7, 0, side * 0.3, side * -0.25, 8);
    eyeMeshes.push(e);
    if (isBoss || isSalis) {
      // Sweeping curved mandibles / crown horns
      addPart(
        head,
        new THREE.ConeGeometry(0.052, isGryllus ? 0.58 : 0.38, 6),
        trimMat,
        side * 0.17,
        0.34,
        0.11,
        -0.38,
        0,
        side * -0.42,
      );
      if (isBoss) {
        addPart(head, new THREE.ConeGeometry(0.036, 0.34, 6), glowMat, side * 0.11, 0.42, 0.04, -0.5, 0, side * -0.18);
      }
    }
  }

  // Articulated Scythe Arms & Massive Shoulders
  const buildWormArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.44, 0.58, 0.04);
    // Jagged carapace pauldron
    addSphere(arm, 0.19, shellMat, side * 0.06, 0.06, 0, 1.15, 0.85, 1.0, 0, 0, side * -0.2, 10);
    if (isBoss) {
      addPart(arm, new THREE.ConeGeometry(0.075, 0.42, 6), trimMat, side * 0.22, 0.22, 0, 0, 0, side * -0.78);
    }
    addCyl(arm, 0.09, 0.075, 0.36, darkMat, side * 0.06, -0.22, 0, 0, 0, 0, 8);
    // Organic scythe blade claw!
    const clawLen = isGryllus ? 0.85 : isBoss ? 0.68 : 0.44;
    addBox(arm, 0.065, 0.12, clawLen, glowMat, side * 0.06, -0.46, clawLen * 0.42, 0.12, 0, 0);
    addPart(
      arm,
      new THREE.ConeGeometry(0.055, 0.28, 6),
      trimMat,
      side * 0.06,
      -0.48,
      clawLen * 0.86,
      Math.PI / 2 + 0.15,
      0,
      0,
    );
    return arm;
  };

  const leftArm = buildWormArm(-1);
  const rightArm = buildWormArm(1);
  torso.add(leftArm);
  torso.add(rightArm);

  // Muscular alien legs
  const buildWormLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.2, 0.94, 0);
    addCyl(leg, 0.12, 0.095, 0.42, darkMat, 0, -0.21, 0, 0, 0, 0, 8);
    addSphere(leg, 0.095, trimMat, 0, -0.42, 0.05, 0.95, 1.0, 0.9, 0, 0, 0, 8);
    addCyl(leg, 0.1, 0.085, 0.44, shellMat, 0, -0.66, 0.01, 0, 0, 0, 8);
    addBox(leg, 0.2, 0.1, 0.3, darkMat, 0, -0.92, 0.06);
    return leg;
  };

  const leftLeg = buildWormLeg(-1);
  const rightLeg = buildWormLeg(1);
  bodyPivot.add(leftLeg);
  bodyPivot.add(rightLeg);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    maskedArmorParts: [],
    ringMesh,
    eyeMeshes,
    hornMeshes: [],
    primaryColorHex: ringHex,
    baseScale: scale,
  };
}

export function spawnAfterimageFromRig(
  sourceRig: CharacterRig,
  colorHex: number,
  opacity = 0.46,
): THREE.Group {
  const ghost = new THREE.Group();
  ghost.position.copy(sourceRig.root.position);
  ghost.rotation.copy(sourceRig.root.rotation);

  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Simplified sculpted silhouette clone for high-speed Clock Up trails
  const torsoClone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.78, 8), mat);
  torsoClone.position.y = 1.48;
  torsoClone.rotation.copy(sourceRig.torso.rotation);
  ghost.add(torsoClone);

  const headClone = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat);
  headClone.position.y = 2.04;
  ghost.add(headClone);

  const lLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.92, 8), mat);
  lLeg.position.set(-0.2, 0.56, 0);
  lLeg.rotation.copy(sourceRig.leftLeg.rotation);
  ghost.add(lLeg);

  const rLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.92, 8), mat);
  rLeg.position.set(0.2, 0.56, 0);
  rLeg.rotation.copy(sourceRig.rightLeg.rotation);
  ghost.add(rLeg);

  ghost.scale.copy(sourceRig.bodyPivot.scale);
  return ghost;
}

/**
 * Series-accurate flying 3D Zecter (Kabuto red rhinoceros beetle / Gatack cobalt stag beetle)
 * with flapping translucent wings for the orbiting Henshin sequence!
 */
export function buildFlyingZecter(kind: 'kabuto' | 'gatack'): THREE.Group {
  const g = new THREE.Group();
  const isGatack = kind === 'gatack';
  const bodyMat = makeMat(isGatack ? 0x1d4ed8 : 0xdc2626, 0.86, 0.16, isGatack ? 0x2563eb : 0xef4444, 0.55, 0.95);
  const silverMat = makeMat(0xe2e8f0, 0.92, 0.16, 0x000000, 0, 0.8);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isGatack ? 0xfb923c : 0x22d3ee,
    emissive: isGatack ? 0xf97316 : 0x22d3ee,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const wingMat = new THREE.MeshBasicMaterial({
    color: isGatack ? 0x60a5fa : 0xfca5a5,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Sculpted armored beetle carapace
  addSphere(g, 0.19, bodyMat, 0, 0, 0, 1.05, 0.62, 1.4, 0, 0, 0, 12);
  addBox(g, 0.24, 0.08, 0.18, silverMat, 0, 0.03, -0.1, 0, 0, 0);

  // Glowing compound eyes
  for (const side of [-1, 1]) {
    addSphere(g, 0.048, eyeMat, side * 0.11, 0.03, 0.2, 1.1, 0.8, 0.7, 0, 0, 0, 8);
  }

  // Distinct beetle horn(s)
  if (isGatack) {
    for (const side of [-1, 1]) {
      addCyl(g, 0.018, 0.03, 0.28, bodyMat, side * 0.1, 0.05, 0.3, Math.PI / 2 - 0.15, side * 0.28, 0, 6);
      addPart(g, new THREE.ConeGeometry(0.02, 0.15, 6), silverMat, side * 0.11, 0.08, 0.45, Math.PI / 2, side * -0.45, 0);
    }
  } else {
    addCyl(g, 0.022, 0.038, 0.3, bodyMat, 0, 0.06, 0.3, Math.PI / 2 - 0.35, 0, 0, 6);
    addPart(g, new THREE.ConeGeometry(0.026, 0.16, 6), silverMat, 0, 0.15, 0.44, Math.PI / 2 - 0.75, 0, 0);
  }

  // Flapping holographic energy wings stored in userData for animation
  const wingGeo = new THREE.PlaneGeometry(0.56, 0.22);
  wingGeo.translate(0.28, 0, 0);
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.set(-0.08, 0.06, -0.02);
  leftWing.rotation.set(-0.4, Math.PI - 0.35, 0.2);
  g.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.set(0.08, 0.06, -0.02);
  rightWing.rotation.set(-0.4, 0.35, 0.2);
  g.add(rightWing);

  // Subtle glowing core aura halo
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 8),
    new THREE.MeshBasicMaterial({
      color: isGatack ? 0x3b82f6 : 0xef4444,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  g.add(halo);

  g.userData.leftWing = leftWing;
  g.userData.rightWing = rightWing;
  return g;
}

/**
 * Smoothly fade an entire 3D CharacterRig in/out without affecting shared materials.
 */
export function setRigOpacity(rig: CharacterRig, opacity: number) {
  const clamped = Math.max(0, Math.min(1, opacity));
  rig.bodyPivot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    if (!mesh.userData._fadeMatCloned) {
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else {
        mesh.material = mesh.material.clone();
      }
      mesh.userData._fadeMatCloned = true;
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      m.transparent = clamped < 0.995;
      m.opacity = clamped;
      m.depthWrite = clamped > 0.35;
      m.needsUpdate = false;
    }
  });
}
