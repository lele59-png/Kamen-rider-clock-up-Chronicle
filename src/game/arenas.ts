import * as THREE from 'three';
import { ArenaId } from './types';
import {
  createAreaXHelipadTexture,
  createBistroGroundTexture,
  createBuildingFacadeTexture,
  createShibuyaGroundTexture,
  createSignboardTexture,
  createZectFloorTexture,
} from './textures';

export interface ArenaTheme {
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  clockBgHex: number;
  clockFogHex: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  rainColor: number;
  rainEnabled: boolean;
  playableRadius: number;
}

export interface BuiltArena {
  group: THREE.Group;
  theme: ArenaTheme;
  disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture>;
}

function addLampPost(
  parent: THREE.Group,
  x: number,
  z: number,
  colorHex: number,
  height = 5.4,
  warm = true,
) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, height, 8), poleMat);
  pole.position.set(x, height / 2, z);
  pole.castShadow = true;
  parent.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), poleMat);
  arm.position.set(x + (x > 0 ? -0.45 : 0.45), height, z);
  parent.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshBasicMaterial({ color: colorHex }),
  );
  bulb.position.set(x + (x > 0 ? -0.85 : 0.85), height - 0.08, z);
  parent.add(bulb);

  const glowPool = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 20),
    new THREE.MeshBasicMaterial({
      color: warm ? 0xfbbf24 : 0x38bdf8,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    }),
  );
  glowPool.rotation.x = -Math.PI / 2;
  glowPool.position.set(x + (x > 0 ? -0.85 : 0.85), 0.015, z);
  parent.add(glowPool);
}

function addTree(parent: THREE.Group, x: number, z: number, foliageHex: number, scale = 1.0) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 }),
  );
  trunk.position.set(x, 1.1 * scale, z);
  trunk.castShadow = true;
  parent.add(trunk);

  const crownMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.72, metalness: 0.05 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 * scale, 1), crownMat);
  c1.position.set(x, 2.6 * scale, z);
  c1.castShadow = true;
  parent.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 * scale, 1), crownMat);
  c2.position.set(x + 0.65 * scale, 2.2 * scale, z + 0.35 * scale);
  parent.add(c2);
}

export function buildArena(arenaId: ArenaId, maxAniso: number): BuiltArena {
  const group = new THREE.Group();
  const disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  if (arenaId === 'shibuya') {
    const theme: ArenaTheme = {
      bgHex: 0x162238,
      fogHex: 0x1b2b46,
      fogDensity: 0.015,
      clockBgHex: 0x0b1f2e,
      clockFogHex: 0x0e3347,
      keyColor: 0xe2efff,
      keyIntensity: 2.1,
      hemiSky: 0x60a5fa,
      hemiGround: 0x1e293b,
      hemiIntensity: 1.05,
      rimColor: 0xef4444,
      rimIntensity: 0.95,
      rainColor: 0xcbe8ff,
      rainEnabled: true,
      playableRadius: 15.0,
    };

    // Horizon-extended city roadbed so nothing floats in void
    const farGround = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: 0x171d29, roughness: 0.55, metalness: 0.25 }),
    );
    farGround.rotation.x = -Math.PI / 2;
    farGround.position.y = -0.04;
    farGround.receiveShadow = true;
    group.add(farGround);

    // Shibuya Scramble wet crosswalk main arena floor
    const groundTex = createShibuyaGroundTexture(maxAniso);
    disposables.push(groundTex);
    const mainGround = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.28,
        metalness: 0.32,
      }),
    );
    mainGround.rotation.x = -Math.PI / 2;
    mainGround.position.y = 0;
    mainGround.receiveShadow = true;
    group.add(mainGround);

    // Subtle meteor crater rubble props outside central fight zone
    const rubbleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85, metalness: 0.1 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dist = 16.0 + (i % 3) * 1.4;
      const block = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65 + (i % 3) * 0.28, 0),
        rubbleMat,
      );
      block.position.set(Math.cos(a) * dist, 0.35, Math.sin(a) * dist);
      block.rotation.set(i * 0.5, i * 0.9, 0);
      block.scale.set(1.2, 0.65, 1.0);
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);
    }

    // Perimeter glowing street barrier posts
    const barMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35 });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const px = Math.cos(a) * 15.6;
      const pz = Math.sin(a) * 15.6;
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.9, 8), barMat);
      bollard.position.set(px, 0.45, pz);
      bollard.castShadow = true;
      group.add(bollard);
    }

    // Shibuya skyscrapers & neon billboards ringing the horizon
    const facadeA = createBuildingFacadeTexture('#1E293B', '#38BDF8', maxAniso);
    const facadeB = createBuildingFacadeTexture('#232736', '#F87171', maxAniso);
    const signShibuya = createSignboardTexture('#0F172A', '#38BDF8', 'SHIBUYA', 'DISTRIK METEOR 1999');
    const signZect = createSignboardTexture('#1E1B18', '#EF4444', 'ZECT ALERT', 'AREA KARANTINA WORM');
    disposables.push(facadeA, facadeB, signShibuya, signZect);

    const towerPositions: Array<[number, number, number, number, number]> = [
      [-23, -24, 9, 26, 9],
      [-10, -26, 11, 32, 9],
      [6, -27, 10, 29, 9],
      [21, -24, 11, 34, 10],
      [-27, -8, 9, 24, 10],
      [-26, 10, 9, 21, 10],
      [26, -7, 10, 27, 10],
      [27, 11, 9, 22, 10],
      [-15, 25, 10, 18, 9],
      [15, 25, 10, 18, 9],
    ];
    towerPositions.forEach(([x, z, w, h, d], idx) => {
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({
          map: idx % 2 === 0 ? facadeA : facadeB,
          roughness: 0.42,
          metalness: 0.45,
        }),
      );
      tower.position.set(x, h / 2 - 0.1, z);
      tower.castShadow = true;
      tower.receiveShadow = true;
      group.add(tower);

      if (idx === 1 || idx === 3) {
        const bill = new THREE.Mesh(
          new THREE.PlaneGeometry(8.5, 3.2),
          new THREE.MeshBasicMaterial({ map: idx === 1 ? signShibuya : signZect }),
        );
        bill.position.set(x, 12.5, z + d / 2 + 0.12);
        group.add(bill);
      }
    });

    // Rain-slicked streetlamps framing the intersection
    addLampPost(group, -13.5, -10, 0x7dd3fc, 5.5, false);
    addLampPost(group, 13.5, -10, 0x7dd3fc, 5.5, false);
    addLampPost(group, -13.5, 10, 0xfcd34d, 5.5, true);
    addLampPost(group, 13.5, 10, 0xfcd34d, 5.5, true);

    return { group, theme, disposables };
  }

  if (arenaId === 'zect') {
    const theme: ArenaTheme = {
      bgHex: 0x1e293b,
      fogHex: 0x26354d,
      fogDensity: 0.013,
      clockBgHex: 0x091d2c,
      clockFogHex: 0x0c344d,
      keyColor: 0xf8fafc,
      keyIntensity: 2.35,
      hemiSky: 0xbae6fd,
      hemiGround: 0x475569,
      hemiIntensity: 1.25,
      rimColor: 0x06b6d4,
      rimIntensity: 1.0,
      rainColor: 0x7dd3fc,
      rainEnabled: false,
      playableRadius: 14.5,
    };

    const floorTex = createZectFloorTexture(maxAniso);
    const zectSign = createSignboardTexture('#0F172A', '#38BDF8', 'ZECT HQ', 'DIVISI PENGEMBANGAN ZECTER');
    disposables.push(floorTex, zectSign);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 48),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.24, metalness: 0.55 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const outerDeck = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 }),
    );
    outerDeck.rotation.x = -Math.PI / 2;
    outerDeck.position.y = -0.05;
    group.add(outerDeck);

    // Metallic ZECT research pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.26 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 16.5;
      const pz = Math.sin(a) * 16.5;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 13, 6), pillarMat);
      p.position.set(px, 6.5, pz);
      p.castShadow = true;
      p.receiveShadow = true;
      group.add(p);

      const strip = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.28, 6), glowMat);
      strip.position.set(px, 3.2, pz);
      group.add(strip);
      const strip2 = strip.clone();
      strip2.position.y = 7.6;
      group.add(strip2);
    }

    // Back command deck wall & giant ZECT emblem banner
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(34, 14, 2),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 }),
    );
    wall.position.set(0, 7, -19.5);
    wall.receiveShadow = true;
    group.add(wall);

    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 5.2),
      new THREE.MeshBasicMaterial({ map: zectSign }),
    );
    signMesh.position.set(0, 8.2, -18.35);
    group.add(signMesh);

    // Center glowing tactical energy ring embedded in floor
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 5.95, 48),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.55 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.018;
    group.add(ring);

    return { group, theme, disposables };
  }

  if (arenaId === 'bistro') {
    const theme: ArenaTheme = {
      bgHex: 0x5c3a31,
      fogHex: 0x8a513e,
      fogDensity: 0.012,
      clockBgHex: 0x0f2535,
      clockFogHex: 0x133c54,
      keyColor: 0xffd29b,
      keyIntensity: 2.65,
      hemiSky: 0xfdba74,
      hemiGround: 0x451a03,
      hemiIntensity: 1.0,
      rimColor: 0x38bdf8,
      rimIntensity: 0.9,
      rainColor: 0xfef3c7,
      rainEnabled: true,
      playableRadius: 15.0,
    };

    const cobbleTex = createBistroGroundTexture(maxAniso);
    const bistroSign = createSignboardTexture('#3E1D1B', '#FBBF24', 'Bistro la Salle', 'Tokyo Bay · Senja');
    disposables.push(cobbleTex, bistroSign);

    const plaza = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.7, metalness: 0.08 }),
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.receiveShadow = true;
    group.add(plaza);

    // Reflective Tokyo Bay water extending to the horizon
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.MeshStandardMaterial({ color: 0x1d4e68, roughness: 0.14, metalness: 0.72 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.35;
    group.add(water);

    // Stone pier edge railing
    const railMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.65, metalness: 0.35 });
    for (let x = -18; x <= 18; x += 6) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.3, 0.42), railMat);
      post.position.set(x, 0.65, 16.5);
      group.add(post);
    }

    // Iconic Bistro la Salle European cafe building backdrop
    const cafeBody = new THREE.Mesh(
      new THREE.BoxGeometry(18, 9.5, 6),
      new THREE.MeshStandardMaterial({ color: 0xd6bfa3, roughness: 0.75 }),
    );
    cafeBody.position.set(0, 4.75, -19.5);
    cafeBody.castShadow = true;
    cafeBody.receiveShadow = true;
    group.add(cafeBody);

    // Terracotta pitched awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(18.8, 0.7, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.6 }),
    );
    awning.position.set(0, 4.6, -15.4);
    awning.rotation.x = 0.25;
    awning.castShadow = true;
    group.add(awning);

    // Warm golden cafe windows
    const winMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    for (const wx of [-5.5, 0, 5.5]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.5), winMat);
      win.position.set(wx, 2.1, -16.44);
      group.add(win);
    }

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9.5, 3.1),
      new THREE.MeshBasicMaterial({ map: bistroSign }),
    );
    sign.position.set(0, 7.2, -16.42);
    group.add(sign);

    // Autumn maple & warm lanterns around Bistro la Salle
    addTree(group, -13.5, -14.5, 0xd97706, 1.25);
    addTree(group, 13.5, -14.5, 0xc2410c, 1.2);
    addTree(group, -17.5, -2.5, 0xea580c, 1.1);
    addTree(group, 17.5, -2.5, 0x166534, 1.15);

    addLampPost(group, -11.5, -10.5, 0xfde68a, 4.8, true);
    addLampPost(group, 11.5, -10.5, 0xfde68a, 4.8, true);
    addLampPost(group, -14.5, 8.5, 0xfde68a, 4.8, true);
    addLampPost(group, 14.5, 8.5, 0xfde68a, 4.8, true);

    return { group, theme, disposables };
  }

  // Default: Area X Rooftop Helipad (Chapter 4 Climax!)
  const theme: ArenaTheme = {
    bgHex: 0x0b1120,
    fogHex: 0x121d33,
    fogDensity: 0.013,
    clockBgHex: 0x071a29,
    clockFogHex: 0x0a2e42,
    keyColor: 0xcbe8ff,
    keyIntensity: 2.2,
    hemiSky: 0x38bdf8,
    hemiGround: 0x1e1b4b,
    hemiIntensity: 1.0,
    rimColor: 0xf59e0b,
    rimIntensity: 1.15,
    rainColor: 0xe0f2fe,
    rainEnabled: true,
    playableRadius: 15.2,
  };

  const heliTex = createAreaXHelipadTexture(maxAniso);
  const facadeDark = createBuildingFacadeTexture('#0F172A', '#38BDF8', maxAniso);
  const areaSign = createSignboardTexture('#090D14', '#F59E0B', 'AREA X', 'PUNCAK MENARA SHIBUYA');
  disposables.push(heliTex, facadeDark, areaSign);

  // Rooftop platform
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(18.5, 19.8, 3.0, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 }),
  );
  roof.position.y = -1.52;
  roof.receiveShadow = true;
  group.add(roof);

  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(16.6, 48),
    new THREE.MeshStandardMaterial({ map: heliTex, roughness: 0.34, metalness: 0.45 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.01;
  pad.receiveShadow = true;
  group.add(pad);

  // Deep surrounding night city skyline below rooftop
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const dist = 34 + (i % 3) * 8;
    const h = 34 + (i % 4) * 14;
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(8 + (i % 3) * 2.5, h, 8 + (i % 2) * 3),
      new THREE.MeshStandardMaterial({ map: facadeDark, roughness: 0.4, metalness: 0.5 }),
    );
    b.position.set(Math.cos(a) * dist, h / 2 - 36, Math.sin(a) * dist);
    group.add(b);
  }

  // Twin perimeter ZECT beacon pylons
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.25 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 16.2;
    const pz = Math.sin(a) * 16.2;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.8, 0.9), pylonMat);
    pylon.position.set(px, 1.9, pz);
    pylon.castShadow = true;
    group.add(pylon);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), beaconMat);
    orb.position.set(px, 4.05, pz);
    group.add(orb);
  }

  // Floating Area X hologram tower sign behind north edge
  const areaBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 3.6),
    new THREE.MeshBasicMaterial({ map: areaSign }),
  );
  areaBanner.position.set(0, 6.2, -16.8);
  group.add(areaBanner);

  return { group, theme, disposables };
}
