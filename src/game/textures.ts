import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createShibuyaGroundTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  // Wet twilight asphalt base
  ctx.fillStyle = '#202634';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle surface grain
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const shade = 26 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 14})`;
    ctx.fillRect(x, y, 3, 3);
  }

  // Wet reflection streaks (Shibuya neon bounce)
  const puddles = [
    { x: 260, y: 310, r: 160, col: 'rgba(56, 189, 248, 0.14)' },
    { x: 760, y: 690, r: 190, col: 'rgba(239, 68, 68, 0.12)' },
    { x: 720, y: 280, r: 140, col: 'rgba(245, 158, 11, 0.10)' },
    { x: 300, y: 740, r: 165, col: 'rgba(148, 163, 184, 0.12)' },
  ];
  for (const p of puddles) {
    const g = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.r);
    g.addColorStop(0, p.col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shibuya Scramble crosswalk stripes
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  // Horizontal crosswalk
  for (let x = 220; x <= 780; x += 46) {
    ctx.fillRect(x, 120, 26, 86);
    ctx.fillRect(x, 818, 26, 86);
  }
  // Vertical crosswalk
  for (let y = 220; y <= 780; y += 46) {
    ctx.fillRect(120, y, 86, 26);
    ctx.fillRect(818, y, 86, 26);
  }
  // Diagonal scramble stripes
  ctx.save();
  ctx.translate(512, 512);
  ctx.rotate(Math.PI / 4);
  for (let i = -240; i <= 240; i += 48) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.50)';
    ctx.fillRect(i - 12, -310, 24, 620);
  }
  ctx.restore();

  // Subtle meteor impact crack ring in center
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(512, 512, 130, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (i % 2) * 0.14;
    ctx.beginPath();
    ctx.moveTo(512 + Math.cos(a) * 55, 512 + Math.sin(a) * 55);
    ctx.lineTo(512 + Math.cos(a + 0.06) * 145, 512 + Math.sin(a + 0.06) * 145);
    ctx.lineTo(512 + Math.cos(a - 0.05) * 235, 512 + Math.sin(a - 0.05) * 235);
    ctx.strokeStyle = 'rgba(10, 15, 28, 0.72)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  return finalizeTexture(c, 1, 1, aniso);
}

export function createZectFloorTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 512, 512);

  // Clean futuristic titanium tile grid
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Alternating metallic panel sheen
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.42)';
        ctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
      }
    }
  }

  // Subtle cyan ZECT guide lines
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 492);
  ctx.strokeRect(128, 128, 256, 256);

  return finalizeTexture(c, 4, 4, aniso);
}

export function createBistroGroundTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#B89F82';
  ctx.fillRect(0, 0, 512, 512);

  // Warm European cobblestone tiles (Bistro la Salle plaza)
  const tileW = 64;
  const tileH = 32;
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 === 0 ? 0 : tileW / 2;
    for (let col = -1; col < 9; col++) {
      const shade = 155 + ((row * 17 + col * 31) % 34);
      const r = Math.min(230, shade + 24);
      const g = Math.min(210, shade + 4);
      const b = Math.min(185, shade - 18);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(col * tileW + offset + 2, row * tileH + 2, tileW - 4, tileH - 4);
      ctx.strokeStyle = 'rgba(92, 68, 48, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * tileW + offset + 2, row * tileH + 2, tileW - 4, tileH - 4);
    }
  }
  return finalizeTexture(c, 5, 5, aniso);
}

export function createAreaXHelipadTexture(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = '#141B29';
  ctx.fillRect(0, 0, 1024, 1024);

  // Steel panel grid
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Outer hazard ring
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(512, 512, 410, 0, Math.PI * 2);
  ctx.stroke();

  // Inner cyan Area X ring
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(512, 512, 330, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized bold "X" helipad emblem
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.lineWidth = 44;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(320, 320);
  ctx.lineTo(704, 704);
  ctx.moveTo(704, 320);
  ctx.lineTo(320, 704);
  ctx.stroke();

  return finalizeTexture(c, 1, 1, aniso);
}

export function createBuildingFacadeTexture(
  baseHex: string,
  litColor: string,
  aniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal floor bands
  for (let y = 0; y < 512; y += 28) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(0, y, 256, 4);
  }

  // Lit glass windows
  for (let row = 0; row < 17; row++) {
    for (let col = 0; col < 6; col++) {
      const hash = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
      const frac = hash - Math.floor(hash);
      if (frac > 0.36) {
        ctx.fillStyle = frac > 0.78 ? litColor : 'rgba(148, 163, 184, 0.42)';
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      }
      ctx.fillRect(14 + col * 39, 10 + row * 28, 28, 16);
    }
  }
  return finalizeTexture(c, 1, 1, aniso);
}

export function createSignboardTexture(
  bg: string,
  fg: string,
  title: string,
  subtitle: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = fg;
  ctx.font = 'bold 56px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 78 : 96);
  if (subtitle) {
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(subtitle, 256, 136);
  }
  return finalizeTexture(c, 1, 1, 4);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  g.addColorStop(0.65, 'rgba(0, 0, 0, 0.25)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHeroRingTexture(colorHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  // Soft inner glow
  const g = ctx.createRadialGradient(128, 128, 72, 128, 128, 124);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.75, colorHex + '55');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  // Sharp outer MOBA-style selection ring
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.stroke();

  // Direction chevron indicator (+Z forward)
  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.moveTo(128, 252);
  ctx.lineTo(106, 224);
  ctx.lineTo(150, 224);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
