import * as THREE from 'three';

export interface ProceduralTextureSet {
  road: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  buildings: THREE.CanvasTexture[];
  shadow: THREE.CanvasTexture;
  particle: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Road Asphalt Texture with warm sunset sheen and 3-lane dividers
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#2d283e';
  rCtx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 36 + Math.floor(Math.random() * 24);
    rCtx.fillStyle = `rgb(${v}, ${v - 4}, ${v + 12})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Outer warm curb shoulder lines
  rCtx.fillStyle = '#f59e8b';
  rCtx.fillRect(10, 0, 10, 512);
  rCtx.fillRect(492, 0, 10, 512);

  // Dashed lane separators (3 lanes -> dividers at 1/3 and 2/3)
  rCtx.fillStyle = '#fde6d8';
  const lane1X = Math.round(512 / 3) - 4;
  const lane2X = Math.round((512 * 2) / 3) - 4;
  for (let y = 16; y < 512; y += 64) {
    rCtx.fillRect(lane1X, y, 8, 34);
    rCtx.fillRect(lane2X, y, 8, 34);
  }

  const road = new THREE.CanvasTexture(roadCanvas);
  road.colorSpace = THREE.SRGBColorSpace;
  road.wrapS = THREE.RepeatWrapping;
  road.wrapT = THREE.RepeatWrapping;
  road.repeat.set(1, 2);
  road.anisotropy = anisotropy;

  // 2. Sidewalk Paver Texture
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#d9c6c0';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = '#b8a09c';
  sCtx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.lineTo(256, y);
    sCtx.stroke();
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = offset; x < 256; x += 64) {
      sCtx.beginPath();
      sCtx.moveTo(x, y);
      sCtx.lineTo(x, y + 32);
      sCtx.stroke();
    }
  }
  const sidewalk = new THREE.CanvasTexture(swCanvas);
  sidewalk.colorSpace = THREE.SRGBColorSpace;
  sidewalk.wrapS = THREE.RepeatWrapping;
  sidewalk.wrapT = THREE.RepeatWrapping;
  sidewalk.repeat.set(1, 4);
  sidewalk.anisotropy = anisotropy;

  // 3. Building Facade Palettes (Warm golden-hour pastel & sunset lit windows)
  const buildingPalettes = [
    { wall: '#f4d3c4', trim: '#e0a994', lit: '#ffe7a3', dark: '#54425c' },
    { wall: '#d7c8e6', trim: '#b49fcc', lit: '#ffd3a8', dark: '#463858' },
    { wall: '#f0b7a4', trim: '#d48d7a', lit: '#fff0bd', dark: '#5e3d52' },
    { wall: '#c4d8e8', trim: '#98b4cc', lit: '#ffe4a1', dark: '#3e4a63' },
  ];

  const buildings = buildingPalettes.map((pal) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = pal.wall;
    ctx.fillRect(0, 0, 256, 512);

    // Horizontal architectural bands
    ctx.fillStyle = pal.trim;
    for (let y = 0; y < 512; y += 64) {
      ctx.fillRect(0, y, 256, 8);
    }

    // Lit & dark recessed windows
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 4; col++) {
        const wx = 18 + col * 58;
        const wy = 20 + row * 64;
        const isLit = ((row * 7 + col * 3) % 5) !== 0;
        ctx.fillStyle = pal.trim;
        ctx.fillRect(wx - 3, wy - 3, 40, 44);
        ctx.fillStyle = isLit ? pal.lit : pal.dark;
        ctx.fillRect(wx, wy, 34, 38);
        // Window mullion
        ctx.fillStyle = pal.trim;
        ctx.fillRect(wx + 16, wy, 2, 38);
      }
    }

    // Ground floor storefront awning strip
    ctx.fillStyle = '#d9536f';
    ctx.fillRect(0, 456, 256, 20);
    ctx.fillStyle = '#fff3ed';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 456, 16, 20);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    return tex;
  });

  // 4. Radial Contact Shadow Texture
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(18, 10, 28, 0.58)');
  grad.addColorStop(0.6, 'rgba(18, 10, 28, 0.24)');
  grad.addColorStop(1, 'rgba(18, 10, 28, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.CanvasTexture(shCanvas);

  // 5. Soft Glowing Particle Sprite
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pCtx = pCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  pGrad.addColorStop(0.45, 'rgba(255, 210, 230, 0.85)');
  pGrad.addColorStop(1, 'rgba(255, 120, 170, 0.0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 64, 64);
  const particle = new THREE.CanvasTexture(pCanvas);
  particle.colorSpace = THREE.SRGBColorSpace;

  return {
    road,
    sidewalk,
    buildings,
    shadow,
    particle,
    dispose: () => {
      road.dispose();
      sidewalk.dispose();
      buildings.forEach((t) => t.dispose());
      shadow.dispose();
      particle.dispose();
    },
  };
}
