import * as THREE from 'three';

export interface ProceduralTextureSet {
  road: THREE.CanvasTexture;
  roadNight: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  buildings: THREE.CanvasTexture[];
  shadow: THREE.CanvasTexture;
  particle: THREE.CanvasTexture;
  rewardAura: THREE.CanvasTexture;
  animeSkyDay: THREE.CanvasTexture;
  animeSkyNight: THREE.CanvasTexture;
  loadingGrid: THREE.CanvasTexture;
  boyJacketBack: THREE.CanvasTexture;
  boyJacketFront: THREE.CanvasTexture;
  boyFace: THREE.CanvasTexture;
  girlFace: THREE.CanvasTexture;
  girlDress: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Flow-State Safe Zone Road Texture (cool dark blue-slate & soft cyan / pristine light grey)
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#334155';
  rCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 54 + Math.floor(Math.random() * 18);
    rCtx.fillStyle = `rgb(${v}, ${v + 16}, ${v + 36})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Calming soft cyan curb shoulders
  rCtx.fillStyle = '#67e8f9';
  rCtx.fillRect(6, 0, 12, 512);
  rCtx.fillRect(494, 0, 12, 512);

  // Pristine light-grey lane dividers for effortless flow-state readability
  rCtx.fillStyle = '#e2e8f0';
  const lane1X = Math.round(512 / 3) - 5;
  const lane2X = Math.round((512 * 2) / 3) - 5;
  for (let y = 12; y < 512; y += 64) {
    rCtx.fillRect(lane1X, y, 10, 38);
    rCtx.fillRect(lane2X, y, 10, 38);
  }

  const road = new THREE.CanvasTexture(roadCanvas);
  road.colorSpace = THREE.SRGBColorSpace;
  road.wrapS = THREE.RepeatWrapping;
  road.wrapT = THREE.RepeatWrapping;
  road.repeat.set(1, 3);
  road.anisotropy = anisotropy;

  // 1b. Neon Night Road Texture (deep indigo asphalt + glowing neon cyan & white road markings)
  const roadNightCanvas = document.createElement('canvas');
  roadNightCanvas.width = 512;
  roadNightCanvas.height = 512;
  const rnCtx = roadNightCanvas.getContext('2d')!;
  rnCtx.fillStyle = '#060a20';
  rnCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 10 + Math.floor(Math.random() * 14);
    rnCtx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 34})`;
    rnCtx.fillRect(x, y, 2, 2);
  }

  // Glowing neon cyan outer borders + crisp white inner speed rails
  rnCtx.fillStyle = '#06b6d4';
  rnCtx.fillRect(0, 0, 18, 512);
  rnCtx.fillRect(494, 0, 18, 512);
  rnCtx.fillStyle = '#a5f3fc';
  rnCtx.fillRect(6, 0, 6, 512);
  rnCtx.fillRect(500, 0, 6, 512);
  rnCtx.fillStyle = '#ffffff';
  rnCtx.fillRect(22, 0, 6, 512);
  rnCtx.fillRect(484, 0, 6, 512);

  // Neon cyan halo + pure bright white dashed lane markers
  for (let y = 6; y < 512; y += 48) {
    rnCtx.fillStyle = 'rgba(34, 211, 238, 0.55)';
    rnCtx.fillRect(lane1X - 6, y - 2, 22, 34);
    rnCtx.fillRect(lane2X - 6, y - 2, 22, 34);

    rnCtx.fillStyle = '#ffffff';
    rnCtx.fillRect(lane1X - 1, y, 12, 30);
    rnCtx.fillRect(lane2X - 1, y, 12, 30);
  }

  const roadNight = new THREE.CanvasTexture(roadNightCanvas);
  roadNight.colorSpace = THREE.SRGBColorSpace;
  roadNight.wrapS = THREE.RepeatWrapping;
  roadNight.wrapT = THREE.RepeatWrapping;
  roadNight.repeat.set(1, 3.5);
  roadNight.anisotropy = anisotropy;

  // 2. Sidewalk Paver Texture (cool pale slate-blue & soft lavender)
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#dbeafe';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = '#93c5fd';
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

  // 3. Building Facade Palettes (Soothing blues, soft sakura pinks, bright cyan accents)
  const buildingPalettes = [
    { wall: '#bae6fd', trim: '#7dd3fc', lit: '#e0f2fe', dark: '#3b4f73' },
    { wall: '#fbcfe8', trim: '#f9a8d4', lit: '#fdf2f8', dark: '#543c66' },
    { wall: '#a5f3fc', trim: '#67e8f9', lit: '#ecfeff', dark: '#2d4f69' },
    { wall: '#c7d2fe', trim: '#a5b4fc', lit: '#eef2ff', dark: '#363b6e' },
  ];

  const buildings = buildingPalettes.map((pal) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = pal.wall;
    ctx.fillRect(0, 0, 256, 512);

    ctx.fillStyle = pal.trim;
    for (let y = 0; y < 512; y += 64) {
      ctx.fillRect(0, y, 256, 8);
    }

    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 4; col++) {
        const wx = 18 + col * 58;
        const wy = 20 + row * 64;
        const isLit = ((row * 7 + col * 3) % 5) !== 0;
        ctx.fillStyle = pal.trim;
        ctx.fillRect(wx - 3, wy - 3, 40, 44);
        ctx.fillStyle = isLit ? pal.lit : pal.dark;
        ctx.fillRect(wx, wy, 34, 38);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(wx + 16, wy, 2, 38);
      }
    }

    // Ground floor storefront awning strip in soothing cyan & crisp white
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(0, 456, 256, 20);
    ctx.fillStyle = '#ecfeff';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 456, 16, 20);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    return tex;
  });

  // 4. Soft Dark Oval Contact Shadow Texture (grounded depth across Day, Sunset & Night)
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 8, 18, 0.9)');
  grad.addColorStop(0.45, 'rgba(8, 12, 26, 0.62)');
  grad.addColorStop(0.78, 'rgba(10, 14, 30, 0.22)');
  grad.addColorStop(1, 'rgba(10, 14, 30, 0.0)');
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

  // 5b. Reward Aura Sprite (Gold core -> Bright Magenta outer bloom for dopamine collectibles)
  const auraCanvas = document.createElement('canvas');
  auraCanvas.width = 128;
  auraCanvas.height = 128;
  const aCtx = auraCanvas.getContext('2d')!;
  const aGrad = aCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  aGrad.addColorStop(0, 'rgba(255, 236, 120, 0.95)');
  aGrad.addColorStop(0.32, 'rgba(255, 200, 32, 0.72)');
  aGrad.addColorStop(0.65, 'rgba(255, 0, 158, 0.42)');
  aGrad.addColorStop(1, 'rgba(255, 0, 158, 0.0)');
  aCtx.fillStyle = aGrad;
  aCtx.fillRect(0, 0, 128, 128);
  const rewardAura = new THREE.CanvasTexture(auraCanvas);
  rewardAura.colorSpace = THREE.SRGBColorSpace;

  // 6. Anime Golden Hour Sunset Skybox Texture (with dramatic Shinkai-style sunlit clouds)
  const daySkyCanvas = document.createElement('canvas');
  daySkyCanvas.width = 1024;
  daySkyCanvas.height = 512;
  const dCtx = daySkyCanvas.getContext('2d')!;
  const dayGrad = dCtx.createLinearGradient(0, 0, 0, 512);
  dayGrad.addColorStop(0.0, '#1e1646');
  dayGrad.addColorStop(0.24, '#5a2b76');
  dayGrad.addColorStop(0.42, '#c84b85');
  dayGrad.addColorStop(0.56, '#ff8e72');
  dayGrad.addColorStop(0.7, '#ffd289');
  dayGrad.addColorStop(1.0, '#ffe8b8');
  dCtx.fillStyle = dayGrad;
  dCtx.fillRect(0, 0, 1024, 512);

  // Soft anime sun horizon bloom
  const sunBloom = dCtx.createRadialGradient(512, 295, 16, 512, 295, 290);
  sunBloom.addColorStop(0, 'rgba(255, 248, 210, 0.72)');
  sunBloom.addColorStop(0.45, 'rgba(255, 180, 130, 0.28)');
  sunBloom.addColorStop(1, 'rgba(255, 140, 120, 0)');
  dCtx.fillStyle = sunBloom;
  dCtx.fillRect(0, 0, 1024, 512);

  // Dramatic layered anime cumulus cloud banks
  const drawAnimeCloud = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scaleX: number,
    scaleY: number,
    shadowCol: string,
    highlightCol: string
  ) => {
    const puffs = [
      [0, 0, 54],
      [-48, 12, 42],
      [48, 10, 44],
      [-86, 22, 30],
      [88, 20, 32],
      [18, -22, 38],
      [-22, -18, 34],
    ];
    ctx.fillStyle = shadowCol;
    puffs.forEach(([ox, oy, r]) => {
      ctx.beginPath();
      ctx.ellipse(cx + ox * scaleX, cy + oy * scaleY, r * scaleX, r * scaleY * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = highlightCol;
    puffs.forEach(([ox, oy, r]) => {
      ctx.beginPath();
      ctx.ellipse(
        cx + ox * scaleX,
        cy + (oy - 8) * scaleY,
        r * scaleX * 0.86,
        r * scaleY * 0.56,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
  };

  drawAnimeCloud(dCtx, 180, 210, 1.35, 1.0, 'rgba(138, 66, 130, 0.52)', 'rgba(255, 220, 195, 0.78)');
  drawAnimeCloud(dCtx, 820, 205, 1.4, 1.05, 'rgba(138, 66, 130, 0.52)', 'rgba(255, 220, 195, 0.78)');
  drawAnimeCloud(dCtx, 360, 245, 0.95, 0.72, 'rgba(182, 82, 132, 0.44)', 'rgba(255, 236, 198, 0.72)');
  drawAnimeCloud(dCtx, 665, 242, 0.98, 0.74, 'rgba(182, 82, 132, 0.44)', 'rgba(255, 236, 198, 0.72)');
  drawAnimeCloud(dCtx, 512, 175, 1.15, 0.82, 'rgba(128, 58, 126, 0.36)', 'rgba(255, 210, 215, 0.65)');

  const animeSkyDay = new THREE.CanvasTexture(daySkyCanvas);
  animeSkyDay.colorSpace = THREE.SRGBColorSpace;
  animeSkyDay.wrapS = THREE.RepeatWrapping;

  // 7. Anime Starry Night Skybox Texture (with nebula glow & moonlit clouds)
  const nightSkyCanvas = document.createElement('canvas');
  nightSkyCanvas.width = 1024;
  nightSkyCanvas.height = 512;
  const nCtx = nightSkyCanvas.getContext('2d')!;
  const nightGrad = nCtx.createLinearGradient(0, 0, 0, 512);
  nightGrad.addColorStop(0.0, '#040614');
  nightGrad.addColorStop(0.32, '#0c1234');
  nightGrad.addColorStop(0.55, '#1b1d52');
  nightGrad.addColorStop(0.75, '#2e2464');
  nightGrad.addColorStop(1.0, '#1e1b4b');
  nCtx.fillStyle = nightGrad;
  nCtx.fillRect(0, 0, 1024, 512);

  // Subtle pastel anime Milky Way / nebula band
  const nebulaGrad = nCtx.createRadialGradient(512, 215, 24, 512, 215, 360);
  nebulaGrad.addColorStop(0, 'rgba(167, 139, 250, 0.24)');
  nebulaGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.14)');
  nebulaGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  nCtx.fillStyle = nebulaGrad;
  nCtx.fillRect(0, 0, 1024, 512);

  // Crisp twinkling anime stars
  for (let i = 0; i < 340; i++) {
    const sx = ((i * 197 + 31) % 1024);
    const sy = ((i * 113 + 17) % 310);
    const sr = i % 9 === 0 ? 2.1 : i % 3 === 0 ? 1.35 : 0.85;
    const alpha = i % 5 === 0 ? 0.95 : 0.65;
    nCtx.fillStyle = i % 7 === 0 ? `rgba(186, 230, 253, ${alpha})` : `rgba(255, 244, 252, ${alpha})`;
    nCtx.beginPath();
    nCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    nCtx.fill();
  }

  drawAnimeCloud(nCtx, 210, 248, 1.3, 0.9, 'rgba(18, 22, 58, 0.72)', 'rgba(99, 102, 241, 0.28)');
  drawAnimeCloud(nCtx, 800, 242, 1.35, 0.95, 'rgba(18, 22, 58, 0.72)', 'rgba(56, 189, 248, 0.25)');
  drawAnimeCloud(nCtx, 510, 260, 1.05, 0.72, 'rgba(24, 26, 68, 0.55)', 'rgba(244, 114, 182, 0.22)');

  const animeSkyNight = new THREE.CanvasTexture(nightSkyCanvas);
  animeSkyNight.colorSpace = THREE.SRGBColorSpace;
  animeSkyNight.wrapS = THREE.RepeatWrapping;

  // 8. Futuristic Neon Grid Texture for Cinematic Loading Track
  const gridCanvas = document.createElement('canvas');
  gridCanvas.width = 256;
  gridCanvas.height = 256;
  const gCtx = gridCanvas.getContext('2d')!;
  gCtx.clearRect(0, 0, 256, 256);

  // Outer glowing cyan/magenta rails + fine horizontal neon scanlines
  gCtx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
  gCtx.lineWidth = 4;
  for (let x = 0; x <= 256; x += 64) {
    gCtx.beginPath();
    gCtx.moveTo(x, 0);
    gCtx.lineTo(x, 256);
    gCtx.stroke();
  }
  gCtx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
  gCtx.lineWidth = 3;
  for (let y = 0; y <= 256; y += 64) {
    gCtx.beginPath();
    gCtx.moveTo(0, y);
    gCtx.lineTo(256, y);
    gCtx.stroke();
  }
  gCtx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
  gCtx.lineWidth = 1.5;
  for (let y = 32; y < 256; y += 64) {
    gCtx.beginPath();
    gCtx.moveTo(0, y);
    gCtx.lineTo(256, y);
    gCtx.stroke();
  }

  const loadingGrid = new THREE.CanvasTexture(gridCanvas);
  loadingGrid.colorSpace = THREE.SRGBColorSpace;
  loadingGrid.wrapS = THREE.RepeatWrapping;
  loadingGrid.wrapT = THREE.RepeatWrapping;
  loadingGrid.repeat.set(3, 18);
  loadingGrid.anisotropy = anisotropy;

  // 9. Boy Stylish Jacket Back Texture with Metallic Gold 'S.I' Calligraphy & Embroidered Shadow
  const jBackCanvas = document.createElement('canvas');
  jBackCanvas.width = 512;
  jBackCanvas.height = 512;
  const jb = jBackCanvas.getContext('2d')!;

  // Rich volumetric crimson jacket gradient (darker toward sides & underarms for 3D depth)
  const jbBg = jb.createLinearGradient(0, 0, 512, 0);
  jbBg.addColorStop(0.0, '#7c1028');
  jbBg.addColorStop(0.18, '#b91c3c');
  jbBg.addColorStop(0.5, '#e12d52');
  jbBg.addColorStop(0.82, '#b91c3c');
  jbBg.addColorStop(1.0, '#7c1028');
  jb.fillStyle = jbBg;
  jb.fillRect(0, 0, 512, 512);

  // Vertical fabric shading & fold depth
  const jbVert = jb.createLinearGradient(0, 0, 0, 512);
  jbVert.addColorStop(0.0, 'rgba(255, 225, 232, 0.16)');
  jbVert.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
  jbVert.addColorStop(0.75, 'rgba(24, 6, 16, 0.24)');
  jbVert.addColorStop(1.0, 'rgba(18, 4, 14, 0.55)');
  jb.fillStyle = jbVert;
  jb.fillRect(0, 0, 512, 512);

  // Subtle woven twill grain
  jb.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  jb.lineWidth = 1;
  for (let i = -512; i < 512; i += 8) {
    jb.beginPath();
    jb.moveTo(i, 0);
    jb.lineTo(i + 512, 512);
    jb.stroke();
  }

  // Tailored shoulder yoke seam & subtle metallic gold piping
  jb.fillStyle = '#5c0b1f';
  jb.fillRect(0, 0, 512, 74);
  jb.strokeStyle = '#fbbf24';
  jb.lineWidth = 5;
  jb.beginPath();
  jb.moveTo(0, 76);
  jb.quadraticCurveTo(256, 98, 512, 76);
  jb.stroke();

  // Subtle center back seam & soft blade crease shadows
  jb.strokeStyle = 'rgba(42, 6, 18, 0.42)';
  jb.lineWidth = 3;
  jb.beginPath();
  jb.moveTo(256, 86);
  jb.lineTo(256, 446);
  jb.stroke();

  const leftCrease = jb.createRadialGradient(132, 235, 6, 132, 235, 92);
  leftCrease.addColorStop(0, 'rgba(38, 6, 18, 0.26)');
  leftCrease.addColorStop(1, 'rgba(38, 6, 18, 0)');
  jb.fillStyle = leftCrease;
  jb.fillRect(30, 120, 200, 240);

  const rightCrease = jb.createRadialGradient(380, 235, 6, 380, 235, 92);
  rightCrease.addColorStop(0, 'rgba(38, 6, 18, 0.26)');
  rightCrease.addColorStop(1, 'rgba(38, 6, 18, 0)');
  jb.fillStyle = rightCrease;
  jb.fillRect(280, 120, 200, 240);

  // Dark ribbed varsity hem at bottom with twin cream/gold stripes
  jb.fillStyle = '#1f1024';
  jb.fillRect(0, 444, 512, 68);
  jb.fillStyle = '#fef3c7';
  jb.fillRect(0, 456, 512, 6);
  jb.fillStyle = '#f59e0b';
  jb.fillRect(0, 472, 512, 6);

  // Subtle dark embroidered crest aura behind S.I
  const crestGlow = jb.createRadialGradient(256, 235, 18, 256, 235, 155);
  crestGlow.addColorStop(0, 'rgba(255, 224, 130, 0.16)');
  crestGlow.addColorStop(0.65, 'rgba(20, 4, 14, 0.16)');
  crestGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  jb.fillStyle = crestGlow;
  jb.fillRect(80, 80, 352, 310);

  // Elegant Metallic Gold Calligraphy 'S.I' with embroidered drop shadow & thread sheen
  jb.save();
  jb.textAlign = 'center';
  jb.textBaseline = 'middle';
  jb.font = 'italic 700 144px "Playfair Display", Georgia, "Times New Roman", serif';

  // Deep fabric drop shadow for 3D embroidered relief
  jb.shadowColor = 'rgba(14, 3, 12, 0.88)';
  jb.shadowOffsetX = 5;
  jb.shadowOffsetY = 7;
  jb.shadowBlur = 7;
  jb.strokeStyle = '#360717';
  jb.lineWidth = 10;
  jb.lineJoin = 'round';
  jb.strokeText('S.I', 256, 224);

  // Reset blur for crisp satin stitch gradient fill
  jb.shadowColor = 'rgba(24, 5, 16, 0.72)';
  jb.shadowOffsetX = 3;
  jb.shadowOffsetY = 5;
  jb.shadowBlur = 3;
  const goldGrad = jb.createLinearGradient(140, 140, 370, 310);
  goldGrad.addColorStop(0.0, '#fffbeb');
  goldGrad.addColorStop(0.22, '#fde047');
  goldGrad.addColorStop(0.5, '#f59e0b');
  goldGrad.addColorStop(0.76, '#fef08a');
  goldGrad.addColorStop(1.0, '#d97706');
  jb.fillStyle = goldGrad;
  jb.fillText('S.I', 256, 224);

  // Specular metallic embroidery rim
  jb.shadowColor = 'transparent';
  jb.strokeStyle = 'rgba(255, 255, 240, 0.65)';
  jb.lineWidth = 2;
  jb.strokeText('S.I', 255, 223);

  // Delicate calligraphic flourish swash underneath 'S.I'
  jb.shadowColor = 'rgba(14, 3, 12, 0.8)';
  jb.shadowOffsetX = 3;
  jb.shadowOffsetY = 4;
  jb.shadowBlur = 4;
  jb.strokeStyle = goldGrad;
  jb.lineWidth = 6;
  jb.lineCap = 'round';
  jb.beginPath();
  jb.moveTo(148, 304);
  jb.bezierCurveTo(205, 326, 308, 286, 366, 304);
  jb.stroke();
  jb.restore();

  const boyJacketBack = new THREE.CanvasTexture(jBackCanvas);
  boyJacketBack.colorSpace = THREE.SRGBColorSpace;
  boyJacketBack.anisotropy = anisotropy;

  // 10. Boy Stylish Jacket Front Texture (open sporty streetwear jacket over cream tee + zipper)
  const jFrontCanvas = document.createElement('canvas');
  jFrontCanvas.width = 256;
  jFrontCanvas.height = 256;
  const jf = jFrontCanvas.getContext('2d')!;
  const jfBg = jf.createLinearGradient(0, 0, 256, 0);
  jfBg.addColorStop(0.0, '#881337');
  jfBg.addColorStop(0.25, '#e11d48');
  jfBg.addColorStop(0.5, '#f43f5e');
  jfBg.addColorStop(0.75, '#e11d48');
  jfBg.addColorStop(1.0, '#881337');
  jf.fillStyle = jfBg;
  jf.fillRect(0, 0, 256, 256);

  // Crisp inner cream V-neck shirt opening
  jf.fillStyle = '#fff5ed';
  jf.beginPath();
  jf.moveTo(96, 0);
  jf.lineTo(160, 0);
  jf.lineTo(142, 136);
  jf.lineTo(114, 136);
  jf.closePath();
  jf.fill();

  // Gold metallic zipper & pocket trim accents
  jf.fillStyle = '#fbbf24';
  jf.fillRect(126, 134, 4, 92);
  jf.fillStyle = '#1f1024';
  jf.fillRect(0, 224, 256, 32);
  jf.fillStyle = '#f59e0b';
  jf.fillRect(0, 236, 256, 4);

  const boyJacketFront = new THREE.CanvasTexture(jFrontCanvas);
  boyJacketFront.colorSpace = THREE.SRGBColorSpace;
  boyJacketFront.anisotropy = anisotropy;

  // 11. Boy Stylized Anime Face Texture (512x512)
  const bfCanvas = document.createElement('canvas');
  bfCanvas.width = 512;
  bfCanvas.height = 512;
  const bf = bfCanvas.getContext('2d')!;

  // Smooth volumetric skin shading gradient (lighter center bridge, warmer peach/shadow contours)
  const bfSkin = bf.createRadialGradient(256, 240, 40, 256, 256, 290);
  bfSkin.addColorStop(0.0, '#ffd7ba');
  bfSkin.addColorStop(0.62, '#f7c5a3');
  bfSkin.addColorStop(1.0, '#df9d79');
  bf.fillStyle = bfSkin;
  bf.fillRect(0, 0, 512, 512);

  // Subtle warm blush on cheeks
  [-92, 92].forEach((bx) => {
    const blush = bf.createRadialGradient(256 + bx, 304, 4, 256 + bx, 304, 44);
    blush.addColorStop(0, 'rgba(244, 114, 132, 0.32)');
    blush.addColorStop(1, 'rgba(244, 114, 132, 0)');
    bf.fillStyle = blush;
    bf.fillRect(256 + bx - 48, 256, 96, 96);
  });

  // Clean stylized anime eyes (sapphire-cyan protagonist eyes)
  const drawBoyEye = (cx: number, cy: number, flip: number) => {
    bf.save();
    bf.translate(cx, cy);

    // Soft sclera (almond shape)
    bf.fillStyle = '#fff9f5';
    bf.beginPath();
    bf.ellipse(0, 4, 34, 28, 0, 0, Math.PI * 2);
    bf.fill();

    // Rich indigo-cyan anime iris
    const irisGrad = bf.createLinearGradient(0, -22, 0, 28);
    irisGrad.addColorStop(0, '#172554');
    irisGrad.addColorStop(0.45, '#1d4ed8');
    irisGrad.addColorStop(0.85, '#38bdf8');
    irisGrad.addColorStop(1, '#7dd3fc');
    bf.fillStyle = irisGrad;
    bf.beginPath();
    bf.ellipse(0, 5, 22, 24, 0, 0, Math.PI * 2);
    bf.fill();

    // Deep pupil
    bf.fillStyle = '#0f172a';
    bf.beginPath();
    bf.ellipse(0, 4, 10, 12, 0, 0, Math.PI * 2);
    bf.fill();

    // Crisp anime catchlights
    bf.fillStyle = '#ffffff';
    bf.beginPath();
    bf.arc(-8 * flip, -6, 6.5, 0, Math.PI * 2);
    bf.fill();
    bf.beginPath();
    bf.arc(7 * flip, 12, 3.2, 0, Math.PI * 2);
    bf.fill();

    // Bold clean ink upper eyelash arc
    bf.strokeStyle = '#1e1324';
    bf.lineWidth = 7;
    bf.lineCap = 'round';
    bf.beginPath();
    bf.moveTo(-36, -4);
    bf.quadraticCurveTo(0, -32, 36, -6);
    bf.stroke();

    // Subtle lower lash line
    bf.lineWidth = 2.6;
    bf.strokeStyle = 'rgba(30, 19, 36, 0.55)';
    bf.beginPath();
    bf.moveTo(-22, 28);
    bf.quadraticCurveTo(0, 33, 22, 28);
    bf.stroke();

    // Confident angled eyebrow
    bf.strokeStyle = '#2a1d2b';
    bf.lineWidth = 5.5;
    bf.beginPath();
    bf.moveTo(-34, -36 + flip * 3);
    bf.quadraticCurveTo(0, -48, 34, -36 - flip * 4);
    bf.stroke();

    bf.restore();
  };
  drawBoyEye(176, 250, 1);
  drawBoyEye(336, 250, -1);

  // Minimalist anime nose stroke + shadow dot
  bf.strokeStyle = 'rgba(138, 72, 52, 0.72)';
  bf.lineWidth = 4;
  bf.lineCap = 'round';
  bf.beginPath();
  bf.moveTo(258, 294);
  bf.lineTo(251, 318);
  bf.lineTo(260, 321);
  bf.stroke();

  // Warm determined smile
  bf.strokeStyle = '#7c2d2a';
  bf.lineWidth = 4.5;
  bf.beginPath();
  bf.moveTo(228, 364);
  bf.quadraticCurveTo(256, 382, 286, 362);
  bf.stroke();

  const boyFace = new THREE.CanvasTexture(bfCanvas);
  boyFace.colorSpace = THREE.SRGBColorSpace;
  boyFace.anisotropy = anisotropy;

  // 12. Girl Stylized Anime Face Texture (512x512)
  const gfCanvas = document.createElement('canvas');
  gfCanvas.width = 512;
  gfCanvas.height = 512;
  const gf = gfCanvas.getContext('2d')!;

  const gfSkin = gf.createRadialGradient(256, 240, 42, 256, 256, 290);
  gfSkin.addColorStop(0.0, '#ffe3cf');
  gfSkin.addColorStop(0.62, '#fad2b4');
  gfSkin.addColorStop(1.0, '#e3aa88');
  gf.fillStyle = gfSkin;
  gf.fillRect(0, 0, 512, 512);

  // Soft anime rose blush + delicate anime diagonal blush lines
  [-92, 92].forEach((bx) => {
    const cx = 256 + bx;
    const blush = gf.createRadialGradient(cx, 308, 4, cx, 308, 48);
    blush.addColorStop(0, 'rgba(251, 113, 133, 0.45)');
    blush.addColorStop(1, 'rgba(251, 113, 133, 0)');
    gf.fillStyle = blush;
    gf.fillRect(cx - 50, 258, 100, 100);

    gf.strokeStyle = 'rgba(244, 63, 94, 0.35)';
    gf.lineWidth = 2.5;
    for (let s = -12; s <= 12; s += 12) {
      gf.beginPath();
      gf.moveTo(cx + s - 4, 314);
      gf.lineTo(cx + s + 4, 302);
      gf.stroke();
    }
  });

  const drawGirlEye = (cx: number, cy: number, flip: number) => {
    gf.save();
    gf.translate(cx, cy);

    // Bright expressive anime eye sclera
    gf.fillStyle = '#ffffff';
    gf.beginPath();
    gf.ellipse(0, 4, 37, 34, 0, 0, Math.PI * 2);
    gf.fill();

    // Warm rose-violet to amber anime iris gradient
    const irisGrad = gf.createLinearGradient(0, -26, 0, 32);
    irisGrad.addColorStop(0, '#4c1d45');
    irisGrad.addColorStop(0.45, '#be185d');
    irisGrad.addColorStop(0.82, '#f472b6');
    irisGrad.addColorStop(1, '#fbcfe8');
    gf.fillStyle = irisGrad;
    gf.beginPath();
    gf.ellipse(0, 5, 25, 29, 0, 0, Math.PI * 2);
    gf.fill();

    gf.fillStyle = '#240b24';
    gf.beginPath();
    gf.ellipse(0, 4, 11, 13, 0, 0, Math.PI * 2);
    gf.fill();

    // Sparkling dual anime highlights
    gf.fillStyle = '#ffffff';
    gf.beginPath();
    gf.arc(-9 * flip, -8, 8, 0, Math.PI * 2);
    gf.fill();
    gf.beginPath();
    gf.arc(9 * flip, 14, 4, 0, Math.PI * 2);
    gf.fill();
    gf.beginPath();
    gf.arc(11 * flip, -9, 2.6, 0, Math.PI * 2);
    gf.fill();

    // Curved upper lash with gentle outer wing
    gf.strokeStyle = '#231120';
    gf.lineWidth = 7.5;
    gf.lineCap = 'round';
    gf.beginPath();
    gf.moveTo(-38, -2);
    gf.quadraticCurveTo(0, -37, 38, -5);
    gf.stroke();

    // Lash wing tip
    gf.lineWidth = 5;
    gf.beginPath();
    gf.moveTo(-36 * flip, -4);
    gf.lineTo(-44 * flip, -13);
    gf.stroke();

    // Delicate double eyelid line
    gf.strokeStyle = 'rgba(138, 72, 52, 0.45)';
    gf.lineWidth = 2.2;
    gf.beginPath();
    gf.moveTo(-26, -26);
    gf.quadraticCurveTo(0, -40, 26, -26);
    gf.stroke();

    // Soft arched brow
    gf.strokeStyle = '#4b2c20';
    gf.lineWidth = 4;
    gf.beginPath();
    gf.moveTo(-28, -44);
    gf.quadraticCurveTo(0, -54, 28, -42);
    gf.stroke();

    gf.restore();
  };
  drawGirlEye(174, 248, 1);
  drawGirlEye(338, 248, -1);

  // Subtle nose stroke & sweet smile
  gf.strokeStyle = 'rgba(138, 72, 52, 0.65)';
  gf.lineWidth = 3.5;
  gf.lineCap = 'round';
  gf.beginPath();
  gf.moveTo(256, 296);
  gf.lineTo(253, 314);
  gf.stroke();

  gf.strokeStyle = '#be4b62';
  gf.lineWidth = 4;
  gf.beginPath();
  gf.moveTo(234, 362);
  gf.quadraticCurveTo(256, 378, 278, 362);
  gf.stroke();

  const girlFace = new THREE.CanvasTexture(gfCanvas);
  girlFace.colorSpace = THREE.SRGBColorSpace;
  girlFace.anisotropy = anisotropy;

  // 13. Girl Pleated Sakura Sundress Texture (256x256)
  const gdCanvas = document.createElement('canvas');
  gdCanvas.width = 256;
  gdCanvas.height = 256;
  const gd = gdCanvas.getContext('2d')!;
  gd.fillStyle = '#ff7aa2';
  gd.fillRect(0, 0, 256, 256);

  // Soft vertical accordion pleats for 3D depth
  for (let x = 0; x < 256; x += 24) {
    const pGrad = gd.createLinearGradient(x, 0, x + 24, 0);
    pGrad.addColorStop(0, 'rgba(136, 19, 55, 0.28)');
    pGrad.addColorStop(0.5, 'rgba(255, 228, 236, 0.22)');
    pGrad.addColorStop(1, 'rgba(136, 19, 55, 0.28)');
    gd.fillStyle = pGrad;
    gd.fillRect(x, 0, 24, 256);
  }
  // White ribbon trim along hem & waist
  gd.fillStyle = '#fff1f2';
  gd.fillRect(0, 226, 256, 10);
  gd.fillStyle = '#fb7185';
  gd.fillRect(0, 0, 256, 18);

  const girlDress = new THREE.CanvasTexture(gdCanvas);
  girlDress.colorSpace = THREE.SRGBColorSpace;
  girlDress.wrapS = THREE.RepeatWrapping;
  girlDress.anisotropy = anisotropy;

  return {
    road,
    roadNight,
    sidewalk,
    buildings,
    shadow,
    particle,
    rewardAura,
    animeSkyDay,
    animeSkyNight,
    loadingGrid,
    boyJacketBack,
    boyJacketFront,
    boyFace,
    girlFace,
    girlDress,
    dispose: () => {
      road.dispose();
      roadNight.dispose();
      sidewalk.dispose();
      buildings.forEach((t) => t.dispose());
      shadow.dispose();
      particle.dispose();
      rewardAura.dispose();
      animeSkyDay.dispose();
      animeSkyNight.dispose();
      loadingGrid.dispose();
      boyJacketBack.dispose();
      boyJacketFront.dispose();
      boyFace.dispose();
      girlFace.dispose();
      girlDress.dispose();
    },
  };
}
