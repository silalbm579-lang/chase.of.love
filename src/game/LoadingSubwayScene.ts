import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function createGraffitiWallTexture(maxAnisotropy: number, variant: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Dark urban brick base
  ctx.fillStyle = '#141022';
  ctx.fillRect(0, 0, 512, 256);

  const brickH = 24;
  const brickW = 48;
  for (let row = 0; row < 11; row++) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < 12; col++) {
      const shade = 22 + ((row * 7 + col * 11 + variant * 5) % 14);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade + 16})`;
      ctx.fillRect(col * brickW + offset + 2, row * brickH + 2, brickW - 4, brickH - 4);
    }
  }

  // Spray paint clouds
  const sprayColors = ['rgba(0, 229, 255, 0.34)', 'rgba(176, 38, 255, 0.34)', 'rgba(255, 107, 26, 0.36)'];
  for (let i = 0; i < 8; i++) {
    const cx = 40 + ((i * 73 + variant * 97) % 430);
    const cy = 50 + ((i * 59 + variant * 41) % 150);
    const r = 36 + ((i * 23) % 44);
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    grad.addColorStop(0, sprayColors[(i + variant) % sprayColors.length]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Bold street-art strokes, arrows & drips
  ctx.save();
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Electric cyan slash
  ctx.strokeStyle = '#00e5ff';
  ctx.beginPath();
  ctx.moveTo(45, 185);
  ctx.lineTo(135, 80);
  ctx.lineTo(175, 135);
  ctx.lineTo(255, 65);
  ctx.stroke();

  // Blazing orange dynamic tag curve
  ctx.strokeStyle = '#ff6b1a';
  ctx.beginPath();
  ctx.moveTo(220, 175);
  ctx.bezierCurveTo(280, 75, 360, 210, 465, 85);
  ctx.stroke();

  // Purple crown / street emblem
  ctx.strokeStyle = '#c026d3';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(310, 145);
  ctx.lineTo(325, 95);
  ctx.lineTo(355, 125);
  ctx.lineTo(380, 88);
  ctx.lineTo(405, 125);
  ctx.lineTo(430, 95);
  ctx.lineTo(445, 145);
  ctx.closePath();
  ctx.stroke();

  // Paint drips
  const dripColors = ['#00e5ff', '#b026ff', '#ff6b1a'];
  for (let d = 0; d < 14; d++) {
    const dx = 35 + ((d * 37 + variant * 19) % 450);
    const dy = 135 + ((d * 29) % 50);
    const dh = 18 + ((d * 17) % 42);
    ctx.fillStyle = dripColors[d % dripColors.length];
    ctx.fillRect(dx, dy, 4, dh);
  }

  // Stylized stencil tag
  ctx.font = 'bold 46px Impact, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#090514';
  const word = variant % 2 === 0 ? 'METRO' : 'RUSH';
  ctx.strokeText(word, 70, 155);
  ctx.fillStyle = variant % 2 === 0 ? '#00e5ff' : '#ff7b29';
  ctx.fillText(word, 70, 155);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));
  return tex;
}

function createSkyscraperTexture(maxAnisotropy: number, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d091a';
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 12; y < 244; y += 14) {
    for (let x = 10; x < 118; x += 18) {
      const lit = ((x * 5 + y * 3) % 7) > 1;
      if (lit) {
        ctx.fillStyle = ((x + y) % 5 === 0) ? accentHex : '#38bdf8';
        ctx.globalAlpha = 0.25 + (((x + y) % 4) * 0.18);
        ctx.fillRect(x, y, 10, 7);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(maxAnisotropy, 4));
  return tex;
}

function createGlowSprite(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(200,220,255,0.75)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LoadingSubwayScene {
  private readonly container: HTMLElement;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envMap: THREE.Texture;
  private readonly textures: THREE.Texture[] = [];

  private readonly tiesMesh: THREE.InstancedMesh;
  private readonly tieCount = 46;
  private readonly tieSpacing = 1.4;
  private readonly trainGroup: THREE.Group;
  private readonly particles: THREE.Points;
  private readonly particlePositions: Float32Array;
  private readonly particleCount = 140;

  private readonly dummy = new THREE.Object3D();
  private frameId = 0;
  private lastTime = performance.now();
  private trackOffset = 0;
  private progressRatio = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090514);
    this.scene.fog = new THREE.FogExp2(0x0c071b, 0.0145);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      200
    );
    this.camera.position.set(0, 2.35, 8.5);
    this.camera.lookAt(0, 2.0, -24);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    // Neon urban lighting rig
    const hemi = new THREE.HemisphereLight(0x38bdf8, 0x2e1065, 0.9);
    this.scene.add(hemi);

    const blueLight = new THREE.PointLight(0x00e5ff, 22, 42, 1.5);
    blueLight.position.set(-4.5, 4.8, -8);
    this.scene.add(blueLight);

    const purpleLight = new THREE.PointLight(0xb026ff, 24, 46, 1.5);
    purpleLight.position.set(0, 5.2, -22);
    this.scene.add(purpleLight);

    const orangeLight = new THREE.PointLight(0xff6b1a, 24, 46, 1.5);
    orangeLight.position.set(4.8, 4.2, -14);
    this.scene.add(orangeLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const wallTexL = createGraffitiWallTexture(maxAniso, 0);
    const wallTexR = createGraffitiWallTexture(maxAniso, 1);
    const spriteTex = createGlowSprite();
    this.textures.push(wallTexL, wallTexR, spriteTex);

    // Track Bed
    const ballast = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 120),
      new THREE.MeshStandardMaterial({ color: 0x151120, roughness: 0.92, metalness: 0.05 })
    );
    ballast.rotation.x = -Math.PI / 2;
    ballast.position.set(0, 0, -44);
    this.scene.add(ballast);

    // Steel Railway Rails (Center track + Right express track)
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.9 });
    const railGeo = new THREE.BoxGeometry(0.12, 0.16, 100);
    [-1.15, 1.15, 3.05, 5.15].forEach((rx) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(rx, 0.14, -36);
      this.scene.add(rail);
    });

    // Instanced Railway Sleepers rushing smoothly toward camera
    const tieGeo = new THREE.BoxGeometry(2.8, 0.1, 0.34);
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x33263e, roughness: 0.85, metalness: 0.1 });
    this.tiesMesh = new THREE.InstancedMesh(tieGeo, tieMat, this.tieCount);
    this.tiesMesh.frustumCulled = false;
    this.scene.add(this.tiesMesh);

    // Subway Station Platforms (Left & Right)
    const platformMat = new THREE.MeshStandardMaterial({ color: 0x221b33, roughness: 0.65, metalness: 0.15 });
    const yellowEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xff6b1a,
      emissiveIntensity: 0.4,
      roughness: 0.35,
    });
    const platformGeo = new THREE.BoxGeometry(4.6, 0.72, 68);
    const edgeGeo = new THREE.BoxGeometry(0.24, 0.74, 68);

    const leftPlat = new THREE.Mesh(platformGeo, platformMat);
    leftPlat.position.set(-5.2, 0.36, -24);
    this.scene.add(leftPlat);
    const leftEdge = new THREE.Mesh(edgeGeo, yellowEdgeMat);
    leftEdge.position.set(-2.95, 0.37, -24);
    this.scene.add(leftEdge);

    // Graffiti Brick Station Walls
    const wallGeo = new THREE.PlaneGeometry(66, 6.2);
    const wallL = new THREE.Mesh(
      wallGeo,
      new THREE.MeshStandardMaterial({ map: wallTexL, roughness: 0.7, metalness: 0.08 })
    );
    wallL.rotation.y = Math.PI / 2;
    wallL.position.set(-7.4, 3.4, -24);
    this.scene.add(wallL);

    const wallR = new THREE.Mesh(
      wallGeo,
      new THREE.MeshStandardMaterial({ map: wallTexR, roughness: 0.7, metalness: 0.08 })
    );
    wallR.rotation.y = -Math.PI / 2;
    wallR.position.set(7.4, 3.4, -24);
    this.scene.add(wallR);

    // Station Ceiling Trusses & Neon Light Strips (Blue, Purple, Orange)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e1830, roughness: 0.35, metalness: 0.8 });
    const neonColors = [0x00e5ff, 0xb026ff, 0xff6b1a];

    for (let i = 0; i < 6; i++) {
      const bz = 2 - i * 10;
      const colL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.4, 0.42), steelMat);
      colL.position.set(-3.3, 3.2, bz);
      this.scene.add(colL);

      const beam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.5, 0.55), steelMat);
      beam.position.set(0, 6.4, bz);
      this.scene.add(beam);

      const neonCol = neonColors[i % neonColors.length];
      const tubeMat = new THREE.MeshStandardMaterial({
        color: neonCol,
        emissive: neonCol,
        emissiveIntensity: 2.0,
        roughness: 0.1,
      });
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 9.2, 8), tubeMat);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, 6.08, bz);
      this.scene.add(tube);

      // Side wall neon accent strips
      const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 7.5), tubeMat);
      sideStrip.position.set(-7.32, 5.2, bz - 4);
      this.scene.add(sideStrip);
    }

    // Stylized Graffiti Subway Train on Right Track
    this.trainGroup = new THREE.Group();
    this.trainGroup.position.set(4.1, 0.2, -20);
    const trainBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.55 })
    );
    trainBody.position.y = 1.4;
    this.trainGroup.add(trainBody);

    const trainGraffitiPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 1.55),
      new THREE.MeshStandardMaterial({ map: wallTexR, roughness: 0.4, metalness: 0.15 })
    );
    trainGraffitiPanel.rotation.y = -Math.PI / 2;
    trainGraffitiPanel.position.set(-1.12, 1.35, 0);
    this.trainGroup.add(trainGraffitiPanel);

    const trainRoof = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.3, 15.8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.65 })
    );
    trainRoof.position.y = 2.75;
    this.trainGroup.add(trainRoof);

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.2,
    });
    [-0.65, 0.65].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 12), headlightMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(hx, 0.95, 8.02);
      this.trainGroup.add(hl);
    });
    this.scene.add(this.trainGroup);

    // Neon City Skyline Beyond the Subway Station Exit
    const skylineSpecs: [number, number, number, number, string][] = [
      [-22, 34, -85, 12, '#00e5ff'],
      [-10, 42, -98, 10, '#b026ff'],
      [4, 48, -110, 13, '#ff6b1a'],
      [18, 36, -92, 11, '#00e5ff'],
      [-34, 28, -76, 11, '#ff6b1a'],
      [30, 32, -82, 12, '#b026ff'],
      [-2, 30, -76, 9, '#00e5ff'],
    ];
    skylineSpecs.forEach(([bx, bh, bz, bw, accent]) => {
      const bTex = createSkyscraperTexture(maxAniso, accent);
      this.textures.push(bTex);
      const bMesh = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bw),
        new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.55, metalness: 0.25 })
      );
      bMesh.position.set(bx, bh / 2 - 2, bz);
      this.scene.add(bMesh);

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(bw + 0.3, 0.4, bw + 0.3),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: 1.6,
          roughness: 0.2,
        })
      );
      crown.position.set(bx, bh - 2, bz);
      this.scene.add(crown);
    });

    // Subtle Neon Spray/Dust Particle Field
    this.particlePositions = new Float32Array(this.particleCount * 3);
    const pColors = new Float32Array(this.particleCount * 3);
    const palette = [
      new THREE.Color(0x00e5ff),
      new THREE.Color(0xb026ff),
      new THREE.Color(0xff6b1a),
    ];
    for (let i = 0; i < this.particleCount; i++) {
      this.particlePositions[i * 3] = (Math.random() - 0.5) * 14;
      this.particlePositions[i * 3 + 1] = 0.4 + Math.random() * 5.2;
      this.particlePositions[i * 3 + 2] = 6 - Math.random() * 54;
      const c = palette[i % palette.length];
      pColors[i * 3] = c.r;
      pColors[i * 3 + 1] = c.g;
      pColors[i * 3 + 2] = c.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.26,
      map: spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);

    window.addEventListener('resize', this.onResize);
    this.startLoop();
  }

  public setProgress(ratio: number): void {
    this.progressRatio = THREE.MathUtils.clamp(ratio, 0, 1);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      const elapsed = now * 0.001;

      // Scroll railway sleepers along +Z
      this.trackOffset = (this.trackOffset + dt * 11.5) % this.tieSpacing;
      for (let i = 0; i < this.tieCount; i++) {
        const z = 8 - i * this.tieSpacing + this.trackOffset;
        this.dummy.position.set(0, 0.05, z);
        this.dummy.updateMatrix();
        this.tiesMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.tiesMesh.instanceMatrix.needsUpdate = true;

      // Subtle train idle hover / forward glide
      this.trainGroup.position.z = -18 + Math.sin(elapsed * 0.7) * 2.2;

      // Drift neon particles
      for (let i = 0; i < this.particleCount; i++) {
        const idx = i * 3;
        this.particlePositions[idx + 2] += dt * 6.5;
        this.particlePositions[idx + 1] += Math.sin(elapsed * 2 + i) * dt * 0.25;
        if (this.particlePositions[idx + 2] > 9) {
          this.particlePositions[idx + 2] = -48;
          this.particlePositions[idx] = (Math.random() - 0.5) * 14;
        }
      }
      this.particles.geometry.attributes.position.needsUpdate = true;

      // Heroic subtle camera sway & forward push as progress rises
      this.camera.position.x = Math.sin(elapsed * 0.65) * 0.45;
      this.camera.position.y = 2.3 + Math.cos(elapsed * 0.9) * 0.1;
      this.camera.position.z = 8.6 - this.progressRatio * 2.4;
      this.camera.lookAt(0, 2.1, -28);

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private readonly onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);

    this.textures.forEach((t) => t.dispose());
    this.envMap.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const renderable = obj as THREE.Mesh;
        renderable.geometry?.dispose();
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((m) => m.dispose());
        } else {
          renderable.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
