import * as THREE from 'three';

export interface ProceduralTextureSet {
  wallpaper: THREE.CanvasTexture;
  wallpaperBump: THREE.CanvasTexture;
  woodFloor: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  darkWood: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  stoneFloor: THREE.CanvasTexture;
  rugTexture: THREE.CanvasTexture;
  rustMetal: THREE.CanvasTexture;
  grassGround: THREE.CanvasTexture;
  dustParticle: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.Texture[] = [];

  const register = (tex: THREE.CanvasTexture, isColor: boolean, repeatX = 1, repeatY = 1) => {
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Aged peeling damask wallpaper
  const [wpCanvas, wpCtx] = makeCanvas(512, 512);
  wpCtx.fillStyle = '#6c6052';
  wpCtx.fillRect(0, 0, 512, 512);
  // Subtle vertical stripes & damp grime
  for (let x = 0; x < 512; x += 32) {
    wpCtx.fillStyle = x % 64 === 0 ? 'rgba(42, 36, 30, 0.25)' : 'rgba(116, 102, 84, 0.2)';
    wpCtx.fillRect(x, 0, 14, 512);
  }
  // Diamond damask motif
  wpCtx.strokeStyle = 'rgba(26, 22, 18, 0.35)';
  wpCtx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      wpCtx.beginPath();
      wpCtx.moveTo(x + 32, y + 8);
      wpCtx.lineTo(x + 52, y + 32);
      wpCtx.lineTo(x + 32, y + 56);
      wpCtx.lineTo(x + 12, y + 32);
      wpCtx.closePath();
      wpCtx.stroke();
    }
  }
  // Grime splatters / water stains
  for (let i = 0; i < 160; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const r = 6 + Math.random() * 34;
    const grad = wpCtx.createRadialGradient(rx, ry, 1, rx, ry, r);
    grad.addColorStop(0, 'rgba(18, 15, 12, 0.32)');
    grad.addColorStop(1, 'rgba(18, 15, 12, 0)');
    wpCtx.fillStyle = grad;
    wpCtx.beginPath();
    wpCtx.arc(rx, ry, r, 0, Math.PI * 2);
    wpCtx.fill();
  }
  const wallpaper = register(new THREE.CanvasTexture(wpCanvas), true, 2, 1);

  // Wallpaper bump
  const [wpBCanvas, wpBCtx] = makeCanvas(256, 256);
  wpBCtx.fillStyle = '#808080';
  wpBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const v = 95 + Math.floor(Math.random() * 60);
    wpBCtx.fillStyle = `rgb(${v},${v},${v})`;
    wpBCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 5);
  }
  const wallpaperBump = register(new THREE.CanvasTexture(wpBCanvas), false, 2, 1);

  // 2. Old creaky wood floorboards
  const [wfCanvas, wfCtx] = makeCanvas(512, 512);
  const [wfbCanvas, wfbCtx] = makeCanvas(512, 512);
  wfCtx.fillStyle = '#6b472b';
  wfCtx.fillRect(0, 0, 512, 512);
  wfbCtx.fillStyle = '#888888';
  wfbCtx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const tone = 78 + Math.floor(Math.random() * 26);
    wfCtx.fillStyle = `rgb(${tone + 34}, ${tone + 6}, ${tone - 22})`;
    wfCtx.fillRect(0, y + 2, 512, plankH - 3);
    // Wood grain lines
    for (let g = 0; g < 16; g++) {
      wfCtx.fillStyle = 'rgba(42, 22, 10, 0.26)';
      wfCtx.fillRect(0, y + 4 + Math.random() * (plankH - 8), 512, 1 + Math.random() * 2);
    }
    // Plank seams
    wfCtx.fillStyle = '#261409';
    wfCtx.fillRect(0, y, 512, 3);
    wfbCtx.fillStyle = '#222222';
    wfbCtx.fillRect(0, y, 512, 3);
    const jointX = ((row * 173) % 420) + 40;
    wfCtx.fillRect(jointX, y, 3, plankH);
    wfbCtx.fillRect(jointX, y, 3, plankH);
  }
  const woodFloor = register(new THREE.CanvasTexture(wfCanvas), true, 8, 8);
  const woodFloorBump = register(new THREE.CanvasTexture(wfbCanvas), false, 8, 8);

  // 3. Dark furniture wood
  const [dwCanvas, dwCtx] = makeCanvas(256, 256);
  dwCtx.fillStyle = '#4e3220';
  dwCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    dwCtx.fillStyle = i % 2 === 0 ? 'rgba(24, 14, 8, 0.28)' : 'rgba(98, 64, 38, 0.22)';
    dwCtx.fillRect(0, Math.random() * 256, 256, 2 + Math.random() * 5);
  }
  const darkWood = register(new THREE.CanvasTexture(dwCanvas), true, 1, 1);

  // 4. Basement damp stone wall
  const [swCanvas, swCtx] = makeCanvas(512, 512);
  swCtx.fillStyle = '#4c5056';
  swCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 12; row++) {
    const y = row * (512 / 12);
    const offset = (row % 2) * 42;
    for (let col = -1; col < 7; col++) {
      const x = col * 86 + offset;
      const shade = 70 + Math.floor(Math.random() * 28);
      swCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 6})`;
      swCtx.fillRect(x + 2, y + 2, 82, 512 / 12 - 4);
    }
  }
  // Damp mold patches
  for (let i = 0; i < 65; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const r = 12 + Math.random() * 40;
    const g = swCtx.createRadialGradient(rx, ry, 2, rx, ry, r);
    g.addColorStop(0, 'rgba(18, 28, 20, 0.38)');
    g.addColorStop(1, 'rgba(18, 28, 20, 0)');
    swCtx.fillStyle = g;
    swCtx.beginPath();
    swCtx.arc(rx, ry, r, 0, Math.PI * 2);
    swCtx.fill();
  }
  const stoneWall = register(new THREE.CanvasTexture(swCanvas), true, 2, 1);

  // 5. Basement cracked concrete floor
  const [sfCanvas, sfCtx] = makeCanvas(512, 512);
  sfCtx.fillStyle = '#474a50';
  sfCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) {
    const v = 56 + Math.floor(Math.random() * 32);
    sfCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.45)`;
    sfCtx.fillRect(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 14, 8 + Math.random() * 14);
  }
  // Cracks
  sfCtx.strokeStyle = 'rgba(10, 10, 12, 0.7)';
  sfCtx.lineWidth = 2;
  for (let c = 0; c < 8; c++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    sfCtx.beginPath();
    sfCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (Math.random() - 0.5) * 65;
      cy += (Math.random() - 0.5) * 65;
      sfCtx.lineTo(cx, cy);
    }
    sfCtx.stroke();
  }
  const stoneFloor = register(new THREE.CanvasTexture(sfCanvas), true, 4, 4);

  // 6. Faded crimson corridor rug
  const [rugCanvas, rugCtx] = makeCanvas(256, 512);
  rugCtx.fillStyle = '#3d1619';
  rugCtx.fillRect(0, 0, 256, 512);
  rugCtx.strokeStyle = '#6c4f2a';
  rugCtx.lineWidth = 10;
  rugCtx.strokeRect(16, 16, 224, 480);
  rugCtx.strokeStyle = '#270c0e';
  rugCtx.lineWidth = 4;
  rugCtx.strokeRect(32, 32, 192, 448);
  for (let i = 0; i < 180; i++) {
    rugCtx.fillStyle = 'rgba(15, 8, 8, 0.25)';
    rugCtx.fillRect(Math.random() * 256, Math.random() * 512, 6, 12);
  }
  const rugTexture = register(new THREE.CanvasTexture(rugCanvas), true, 1, 3);

  // 7. Rusted iron metal
  const [rmCanvas, rmCtx] = makeCanvas(256, 256);
  rmCtx.fillStyle = '#35373a';
  rmCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    rmCtx.fillStyle = i % 3 === 0 ? 'rgba(95, 45, 22, 0.32)' : 'rgba(20, 22, 25, 0.3)';
    rmCtx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 22, 4 + Math.random() * 14);
  }
  const rustMetal = register(new THREE.CanvasTexture(rmCanvas), true, 1, 1);

  // 8. Outdoor dark earth & grass
  const [grCanvas, grCtx] = makeCanvas(512, 512);
  grCtx.fillStyle = '#131b14';
  grCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    grCtx.fillStyle = i % 2 === 0 ? 'rgba(26, 38, 24, 0.5)' : 'rgba(12, 16, 11, 0.5)';
    grCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 7);
  }
  const grassGround = register(new THREE.CanvasTexture(grCanvas), true, 10, 10);

  // 9. Soft radial dust particle sprite
  const [ptCanvas, ptCtx] = makeCanvas(64, 64);
  const pGrad = ptCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(235, 230, 215, 0.9)');
  pGrad.addColorStop(0.5, 'rgba(210, 205, 195, 0.35)');
  pGrad.addColorStop(1, 'rgba(210, 205, 195, 0)');
  ptCtx.fillStyle = pGrad;
  ptCtx.fillRect(0, 0, 64, 64);
  const dustParticle = new THREE.CanvasTexture(ptCanvas);
  dustParticle.colorSpace = THREE.SRGBColorSpace;
  dustParticle.needsUpdate = true;
  created.push(dustParticle);

  return {
    wallpaper,
    wallpaperBump,
    woodFloor,
    woodFloorBump,
    darkWood,
    stoneWall,
    stoneFloor,
    rugTexture,
    rustMetal,
    grassGround,
    dustParticle,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
