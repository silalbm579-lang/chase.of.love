import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { LevelConfig } from './levels';
import {
  CollectibleEntity,
  createBiomeProp,
  createBoyRunner,
  createGirlRunner,
  createHeartCollectible,
  createObstacleMesh,
  createPowerUpCollectible,
  createStreetLamp,
  ObstacleEntity,
  RunnerRig,
} from './models';
import { ParticlePool } from './particles';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { GamePhase, HudSnapshot, ObstacleKind, PowerUpType, ScreenPoint } from './types';

const _boyHeadWorld = new THREE.Vector3();
const _girlHeadWorld = new THREE.Vector3();
const _projVec = new THREE.Vector3();

const LANE_X = [-2.8, 0, 2.8] as const;
const CHUNK_LENGTH = 24;
const CHUNK_COUNT = 8;
const BASE_SPEED = 18.5;
const MAX_SPEED = 42;
const GRAVITY = -36;
const JUMP_VELOCITY = 13.8;
const SLIDE_DURATION = 0.65;
const MAGNET_DURATION = 5.0;
const JETPACK_DURATION = 5.0;
const HIGH_SCORE_KEY = 'chase_of_love_high_score_v1';

interface TrackChunk {
  group: THREE.Group;
  z: number;
}

export class ChaseGameEngine {
  private readonly container: HTMLElement;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly onContextLostCallback: (lost: boolean) => void;

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTextureSet;
  private readonly sound: SoundEngine;
  private readonly particles: ParticlePool;
  private readonly envMap: THREE.Texture;

  private readonly boy: RunnerRig;
  private readonly girl: RunnerRig;
  private readonly sunMesh: THREE.Mesh;
  private readonly sunMat: THREE.MeshBasicMaterial;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;

  private readonly roadMat: THREE.MeshStandardMaterial;
  private readonly sidewalkMat: THREE.MeshStandardMaterial;
  private readonly curbMat: THREE.MeshStandardMaterial;
  private readonly buildingMats: THREE.MeshStandardMaterial[];
  private readonly roofCapMat: THREE.MeshStandardMaterial;

  private readonly chunks: TrackChunk[] = [];
  private readonly obstacles: ObstacleEntity[] = [];
  private readonly collectibles: CollectibleEntity[] = [];
  private entityIdCounter = 1;

  // Game state
  private phase: GamePhase = 'start';
  private gameMode: 'story' | 'endless' = 'story';
  private activeLevel: LevelConfig | null = null;
  private score = 0;
  private distance = 0;
  private hearts = 0;
  private multiplier = 1;
  private heartMeter = 0;
  private highScore = 0;
  private speed = BASE_SPEED;
  private surgeBanner: string | null = null;
  private surgeBannerTimer = 0;
  private introBubble: string | null = null;
  private introBubbleTimer = 0;
  private cutsceneParticleTimer = 0;

  // Player physics
  private targetLane = 1; // 0=left, 1=center, 2=right
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private magnetTimer = 0;
  private jetpackTimer = 0;
  private runCycle = 0;

  // Girl NPC motion
  private girlLaneTarget = 1;
  private girlX = 0;
  private girlLaneTimer = 1.8;

  // Camera & Juice
  private camRoll = 0;
  private camShake = 0;
  private spawnAccumulator = 0;
  private jetpackTrailAccumulator = 0;
  private weatherAccumulator = 0;
  private cutsceneElapsed = 0;
  private hudEmitAccumulator = 0;

  // Loop & Input
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;
  private inputEnabled = true;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLost: (lost: boolean) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostCallback = onContextLost;

    try {
      const saved = window.localStorage.getItem(HIGH_SCORE_KEY);
      if (saved) this.highScore = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      this.highScore = 0;
    }

    // 1. Software WebGL detection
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

    // 2. Renderer setup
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
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 3. Scene, Golden-Hour Sky & Atmospheric Fog
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xff9a8b);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xff9e8d, 0.0125);

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      240
    );
    this.camera.position.set(0, 4.3, 7.6);
    this.camera.lookAt(0, 1.5, -14);

    // 4. Mandatory RoomEnvironment IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    // 5. Three-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xffe0cc, 0x3b2d54, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffd2a6, 2.1);
    this.keyLight.position.set(14, 24, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 70;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 24;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xff6b9d, 0.95);
    this.rimLight.position.set(-10, 10, -24);
    this.scene.add(this.rimLight);

    // 6. Textures, Sound & Particles
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.sound = new SoundEngine();
    this.particles = new ParticlePool(420, this.textures.particle);
    this.scene.add(this.particles.points);

    // Shared Track Materials
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.road,
      roughness: 0.72,
      metalness: 0.08,
    });
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalk,
      roughness: 0.85,
      metalness: 0.02,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      color: 0xe7c6be,
      roughness: 0.7,
      metalness: 0.05,
    });
    this.buildingMats = this.textures.buildings.map(
      (tex) =>
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.65,
          metalness: 0.08,
        })
    );
    this.roofCapMat = new THREE.MeshStandardMaterial({
      color: 0x4a3b5c,
      roughness: 0.8,
      metalness: 0.1,
    });

    // 7. Horizon Golden Sunset Sun & Distant Ground Plane
    const sunGeo = new THREE.CircleGeometry(24, 32);
    this.sunMat = new THREE.MeshBasicMaterial({ color: 0xffe082, fog: false });
    this.sunMesh = new THREE.Mesh(sunGeo, this.sunMat);
    this.sunMesh.position.set(0, 26, -155);
    this.scene.add(this.sunMesh);

    const horizonFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 260),
      new THREE.MeshStandardMaterial({ color: 0x3b2d4a, roughness: 0.95, metalness: 0.0 })
    );
    horizonFloor.rotation.x = -Math.PI / 2;
    horizonFloor.position.set(0, -0.08, -80);
    this.scene.add(horizonFloor);

    // 8. Build Infinite Boulevard Chunks
    this.buildTrackChunks('city');

    // 9. Build Boy & Girl Runners
    this.boy = createBoyRunner(this.textures.shadow, !this.isSoftwareGl);
    this.scene.add(this.boy.root);

    this.girl = createGirlRunner(this.textures.shadow, !this.isSoftwareGl);
    this.girl.root.position.set(0, 0, -28);
    this.scene.add(this.girl.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private clearTrackChunks(): void {
    for (const chunk of this.chunks) {
      this.scene.remove(chunk.group);
    }
    this.chunks.length = 0;
  }

  private buildTrackChunks(biome: string): void {
    this.clearTrackChunks();

    const roadGeo = new THREE.PlaneGeometry(9.6, CHUNK_LENGTH);
    const swGeo = new THREE.BoxGeometry(5.5, 0.24, CHUNK_LENGTH);
    const curbGeo = new THREE.BoxGeometry(0.32, 0.28, CHUNK_LENGTH);
    const showBuildings = [
      'city',
      'rain_city',
      'market',
      'night_market',
      'luxury',
      'europe',
      'snow_city',
      'fantasy',
      'rooftop',
      'party',
      'music_fest',
    ].includes(biome);

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunkGroup = new THREE.Group();
      const z = 12 - i * CHUNK_LENGTH;
      chunkGroup.position.z = z;

      const road = new THREE.Mesh(roadGeo, this.roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.y = 0;
      road.receiveShadow = true;
      chunkGroup.add(road);

      // Left & Right raised sidewalks & curbs
      [-7.55, 7.55].forEach((sx) => {
        const sw = new THREE.Mesh(swGeo, this.sidewalkMat);
        sw.position.set(sx, 0.08, 0);
        sw.receiveShadow = true;
        chunkGroup.add(sw);
      });

      [-4.9, 4.9].forEach((cx) => {
        const curb = new THREE.Mesh(curbGeo, this.curbMat);
        curb.position.set(cx, 0.11, 0);
        chunkGroup.add(curb);
      });

      // Streetlamps & Biome-specific Props alternating
      [-5.6, 5.6].forEach((lx, sideIdx) => {
        const lamp = createStreetLamp();
        lamp.position.set(lx, 0.2, -CHUNK_LENGTH * 0.25);
        if (sideIdx === 1) lamp.rotation.y = Math.PI;
        chunkGroup.add(lamp);

        const prop = createBiomeProp(biome, !this.isSoftwareGl);
        prop.position.set(lx * 1.15, 0.2, CHUNK_LENGTH * 0.25);
        const s = 0.85 + ((i + sideIdx) % 3) * 0.12;
        prop.scale.setScalar(s);
        chunkGroup.add(prop);
      });

      // Stylized Multi-story City Buildings or Scenic Distant Props
      if (showBuildings) {
        [-14.2, 14.2].forEach((bx, sideIdx) => {
          for (let b = 0; b < 2; b++) {
            const w = 7.6;
            const d = 10.6;
            const h = 14 + ((i * 5 + b * 3 + sideIdx * 7) % 14);
            const bMat = this.buildingMats[(i + b + sideIdx) % this.buildingMats.length];

            const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
            const bz = -CHUNK_LENGTH * 0.25 + b * (CHUNK_LENGTH * 0.5);
            building.position.set(bx, h / 2, bz);
            chunkGroup.add(building);

            const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.5, d + 0.35), this.roofCapMat);
            roof.position.set(bx, h + 0.25, bz);
            chunkGroup.add(roof);
          }
        });
      } else {
        [-13.5, 13.5].forEach((bx, sideIdx) => {
          const outerProp = createBiomeProp(biome, !this.isSoftwareGl);
          outerProp.position.set(bx, 0, ((i + sideIdx) % 2 === 0 ? -4 : 4));
          outerProp.scale.setScalar(1.35);
          chunkGroup.add(outerProp);
        });
      }

      this.scene.add(chunkGroup);
      this.chunks.push({ group: chunkGroup, z });
    }
  }

  private applyLevelTheme(level: LevelConfig | null): void {
    if (!level) {
      (this.scene.background as THREE.Color).setHex(0xff9a8b);
      this.scene.fog = new THREE.FogExp2(0xff9e8d, 0.0125);
      this.sunMat.color.setHex(0xffe082);
      this.roadMat.color.setHex(0xffffff);
      this.sidewalkMat.color.setHex(0xffffff);
      this.hemiLight.intensity = 0.95;
      this.keyLight.intensity = 2.1;
      this.rimLight.color.setHex(0xff6b9d);
      this.buildTrackChunks('city');
      return;
    }

    (this.scene.background as THREE.Color).setHex(level.skyHex);
    this.scene.fog = new THREE.FogExp2(level.fogHex, level.isNight ? 0.014 : 0.0115);
    this.sunMat.color.setHex(level.sunHex);
    this.roadMat.color.setHex(level.roadHex).lerp(new THREE.Color(0xffffff), 0.35);
    this.sidewalkMat.color.setHex(level.sidewalkHex).lerp(new THREE.Color(0xffffff), 0.25);

    if (level.isNight) {
      this.hemiLight.intensity = 0.72;
      this.keyLight.intensity = 1.45;
      this.rimLight.color.setHex(0x38bdf8);
    } else {
      this.hemiLight.intensity = 1.05;
      this.keyLight.intensity = 2.15;
      this.rimLight.color.setHex(0xff6b9d);
    }

    this.buildTrackChunks(level.biome);
  }

  public startLevel(level: LevelConfig): void {
    this.gameMode = 'story';
    this.activeLevel = level;
    this.applyLevelTheme(level);
    this.beginRun(level.baseSpeed);
  }

  public startEndless(): void {
    this.gameMode = 'endless';
    this.activeLevel = null;
    this.applyLevelTheme(null);
    this.beginRun(BASE_SPEED);
  }

  public startGame(): void {
    if (this.gameMode === 'story' && this.activeLevel) {
      this.startLevel(this.activeLevel);
    } else {
      this.startEndless();
    }
  }

  public returnToMenu(): void {
    this.sound.stopRomanticMusic();
    this.clearDynamicEntities();
    this.phase = 'start';
    this.introBubble = null;
    this.introBubbleTimer = 0;
    if (this.boy.letterProp) this.boy.letterProp.visible = true;
    if (this.boy.roseProp) this.boy.roseProp.visible = false;
    if (this.boy.ringBoxProp) this.boy.ringBoxProp.visible = false;
    this.boy.root.rotation.set(0, 0, 0);
    this.girl.root.rotation.set(0, 0, 0);
    this.boy.headGroup.rotation.set(0, 0, 0);
    this.girl.headGroup.rotation.set(0, 0, 0);
    this.boy.root.position.set(0, 0, 0);
    this.girl.root.position.set(0, 0, -24);
    this.emitHud();
  }

  public stopCutsceneMusic(): void {
    this.sound.stopRomanticMusic();
  }

  public startWeddingMusic(): void {
    this.sound.unlock();
    this.sound.startRomanticMusic('wedding');
  }

  private beginRun(initialSpeed: number): void {
    this.sound.unlock();
    this.sound.stopRomanticMusic();
    this.clearDynamicEntities();

    this.phase = 'playing';
    this.score = 0;
    this.distance = 0;
    this.hearts = 0;
    this.multiplier = 1;
    this.heartMeter = 0;
    this.speed = initialSpeed;
    this.surgeBanner = null;
    this.surgeBannerTimer = 0;

    if (this.gameMode === 'story' && this.activeLevel) {
      if (this.activeLevel.id === 1) {
        this.introBubble = 'Wait! Catching up!';
        this.introBubbleTimer = 2.4;
      } else if (this.activeLevel.id === 30) {
        this.introBubble = 'Almost at the altar!';
        this.introBubbleTimer = 2.4;
      } else {
        this.introBubble = null;
        this.introBubbleTimer = 0;
      }
    } else {
      this.introBubble = null;
      this.introBubbleTimer = 0;
    }

    this.targetLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.magnetTimer = 0;
    this.jetpackTimer = 0;
    this.spawnAccumulator = 0;
    this.weatherAccumulator = 0;
    this.camShake = 0;

    this.girlLaneTarget = 1;
    this.girlX = 0;
    this.girl.root.position.set(0, 0, -30);
    this.girl.root.rotation.set(0, 0, 0);
    this.girl.headGroup.rotation.set(0, 0, 0);

    this.boy.jetpackGroup!.visible = false;
    this.boy.magnetAura!.visible = false;
    if (this.boy.letterProp) this.boy.letterProp.visible = true;
    if (this.boy.roseProp) this.boy.roseProp.visible = false;
    if (this.boy.ringBoxProp) this.boy.ringBoxProp.visible = false;
    this.boy.root.position.set(0, 0, 0);
    this.boy.root.rotation.set(0, 0, 0);
    this.boy.headGroup.rotation.set(0, 0, 0);
    this.boy.bodyGroup.rotation.set(0, 0, 0);
    this.boy.bodyGroup.scale.set(1, 1, 1);

    // Pre-populate welcoming heart collectibles down the avenue
    for (let z = -22; z >= -70; z -= 22) {
      this.spawnWaveAt(z, z > -35);
    }

    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.sound.unlock();
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public isMuted(): boolean {
    return this.sound.isMuted();
  }

  public setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
  }

  public moveLeft(): void {
    if (this.phase !== 'playing') return;
    if (this.targetLane > 0) {
      this.targetLane--;
      this.sound.playLaneSwitch();
    }
  }

  public moveRight(): void {
    if (this.phase !== 'playing') return;
    if (this.targetLane < 2) {
      this.targetLane++;
      this.sound.playLaneSwitch();
    }
  }

  public jump(): void {
    if (this.phase !== 'playing') return;
    if (this.jetpackTimer > 0) return;
    if (this.isGrounded) {
      this.isGrounded = false;
      this.playerVy = JUMP_VELOCITY;
      this.slideTimer = 0;
      this.sound.playJump();
      this.particles.spawnBurst(this.playerX, 0.15, 0, 12, 1.0, 0.88, 0.8, 3.2, 0.42);
    }
  }

  public slide(): void {
    if (this.phase !== 'playing') return;
    if (this.jetpackTimer > 0) return;
    if (!this.isGrounded) {
      // Fast-fall straight into a slide!
      this.playerVy = Math.min(this.playerVy, -24);
      this.slideTimer = SLIDE_DURATION;
      this.sound.playSlide();
    } else if (this.slideTimer <= 0.15) {
      this.slideTimer = SLIDE_DURATION;
      this.sound.playSlide();
      this.particles.spawnBurst(this.playerX, 0.12, 0.2, 8, 1.0, 0.85, 0.78, 2.5, 0.35);
    }
  }

  private clearDynamicEntities(): void {
    for (const obs of this.obstacles) {
      this.scene.remove(obs.group);
    }
    this.obstacles.length = 0;
    for (const col of this.collectibles) {
      this.scene.remove(col.group);
    }
    this.collectibles.length = 0;
  }

  private spawnWaveAt(zPos: number, safeOnly = false): void {
    const lanes = [0, 1, 2];
    // Choose a guaranteed passable lane (either totally clear or jumpable/slidable)
    const openLane = Math.floor(Math.random() * 3);

    if (!safeOnly) {
      const difficulty = this.activeLevel
        ? Math.min(1, 0.15 + (this.activeLevel.id / 30) * 0.85)
        : Math.min(1, this.distance / 1200);
      const twoObstacleChance = this.activeLevel
        ? this.activeLevel.twoObstacleChance
        : 0.32 + difficulty * 0.38;
      const obstacleCount = Math.random() < twoObstacleChance ? 2 : 1;

      const candidateLanes = lanes.filter((l) => l !== openLane);
      // Shuffle candidate lanes
      if (Math.random() < 0.5 && candidateLanes.length === 2) {
        const tmp = candidateLanes[0];
        candidateLanes[0] = candidateLanes[1];
        candidateLanes[1] = tmp;
      }

      for (let i = 0; i < obstacleCount; i++) {
        const lane = candidateLanes[i];
        const kind = this.pickObstacleKind(difficulty);
        const built = createObstacleMesh(kind, this.textures.shadow, !this.isSoftwareGl);
        built.group.position.set(LANE_X[lane], 0, zPos);
        this.scene.add(built.group);

        this.obstacles.push({
          id: this.entityIdCounter++,
          kind,
          group: built.group,
          lane,
          z: zPos,
          width: built.width,
          minY: built.minY,
          maxY: built.maxY,
          halfDepth: built.halfDepth,
          speedOffset: kind === 'tram' ? 8.5 + difficulty * 5.0 : 0,
          wheels: built.wheels,
          active: true,
        });

        // Place encouraging heart trail over jumpable roadblocks or under overhead arches!
        if (kind === 'roadblock') {
          this.spawnHeart(lane, 1.85, zPos);
        } else if (kind === 'overhead') {
          this.spawnHeart(lane, 0.55, zPos);
        }
      }
    }

    // Spawn line of 3 hearts in the open lane (or occasional power-up)
    const powerRoll = Math.random();
    if (!safeOnly && powerRoll < 0.11) {
      const pType: PowerUpType = Math.random() < 0.55 ? 'magnet' : 'jetpack';
      this.spawnPowerUp(openLane, 1.05, zPos - 2, pType);
    } else {
      for (let k = -1; k <= 1; k++) {
        this.spawnHeart(openLane, 0.85, zPos + k * 2.6);
      }
    }
  }

  private pickObstacleKind(difficulty: number): ObstacleKind {
    if (this.activeLevel) {
      const tramChance = this.activeLevel.tramChance;
      if (Math.random() < tramChance) return 'tram';
      const pool = this.activeLevel.preferredObstacles.filter((k) => k !== 'tram');
      return pool[Math.floor(Math.random() * pool.length)] || 'cone';
    }
    const r = Math.random();
    if (r < 0.22) return 'cone';
    if (r < 0.44) return 'roadblock';
    if (r < 0.66) return 'overhead';
    if (r < 0.84 || difficulty < 0.12) return 'cart';
    return 'tram';
  }

  private spawnHeart(lane: number, y: number, z: number): void {
    const group = createHeartCollectible();
    group.position.set(LANE_X[lane], y, z);
    this.scene.add(group);
    this.collectibles.push({
      id: this.entityIdCounter++,
      type: 'heart',
      group,
      lane,
      baseY: y,
      z,
      active: true,
      magnetized: false,
    });
  }

  private spawnPowerUp(lane: number, y: number, z: number, type: PowerUpType): void {
    const group = createPowerUpCollectible(type);
    group.position.set(LANE_X[lane], y, z);
    this.scene.add(group);
    this.collectibles.push({
      id: this.entityIdCounter++,
      type,
      group,
      lane,
      baseY: y,
      z,
      active: true,
      magnetized: false,
    });
  }

  private updatePlayer(dt: number, elapsed: number): void {
    // Smooth lane transition
    const desiredX = LANE_X[this.targetLane];
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, desiredX, 15, dt);
    const lateralVel = (this.playerX - prevX) / Math.max(dt, 0.001);

    // Power-up timers
    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      this.boy.magnetAura!.visible = true;
      this.boy.magnetAura!.rotation.y += dt * 4.5;
      this.boy.magnetAura!.rotation.z += dt * 2.2;
    } else {
      this.boy.magnetAura!.visible = false;
    }

    if (this.jetpackTimer > 0) {
      this.jetpackTimer = Math.max(0, this.jetpackTimer - dt);
      this.boy.jetpackGroup!.visible = true;
      this.playerY = THREE.MathUtils.damp(this.playerY, 3.9, 6.5, dt);
      this.playerVy = 0;
      this.isGrounded = false;
      this.slideTimer = 0;

      // Thruster rose-gold flame particles
      this.jetpackTrailAccumulator += dt;
      if (this.jetpackTrailAccumulator > 0.03) {
        this.jetpackTrailAccumulator = 0;
        this.particles.spawnBurst(this.playerX - 0.14, this.playerY + 0.8, 0.45, 2, 1.0, 0.45, 0.65, 2.2, 0.32);
        this.particles.spawnBurst(this.playerX + 0.14, this.playerY + 0.8, 0.45, 2, 1.0, 0.78, 0.35, 2.2, 0.32);
      }
    } else {
      this.boy.jetpackGroup!.visible = false;
      if (!this.isGrounded) {
        this.playerVy += GRAVITY * dt;
        this.playerY += this.playerVy * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.playerVy = 0;
          this.isGrounded = true;
          this.particles.spawnBurst(this.playerX, 0.12, 0, 8, 0.95, 0.82, 0.75, 2.2, 0.3);
        }
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    // Apply position & dynamic lean/slide pose
    this.boy.root.position.set(this.playerX, 0, 0);
    this.boy.bodyGroup.position.y = this.playerY;

    const targetTiltZ = THREE.MathUtils.clamp(-lateralVel * 0.028, -0.35, 0.35);
    this.boy.bodyGroup.rotation.z = THREE.MathUtils.damp(this.boy.bodyGroup.rotation.z, targetTiltZ, 12, dt);

    // Contact shadow shrinks as player jumps higher
    const shadowScale = THREE.MathUtils.clamp(1 - this.playerY * 0.14, 0.35, 1);
    this.boy.shadowPlane.scale.setScalar(shadowScale);
    (this.boy.shadowPlane.material as THREE.MeshBasicMaterial).opacity = 0.75 * shadowScale;

    if (this.jetpackTimer > 0) {
      // Superman/Cupid flight lean forward
      this.boy.bodyGroup.rotation.x = THREE.MathUtils.damp(this.boy.bodyGroup.rotation.x, -0.38, 8, dt);
      this.boy.bodyGroup.scale.y = THREE.MathUtils.damp(this.boy.bodyGroup.scale.y, 1, 14, dt);
      this.boy.leftLegPivot.rotation.x = 0.35;
      this.boy.rightLegPivot.rotation.x = 0.25;
      this.boy.leftArmPivot.rotation.x = -0.3;
      this.boy.rightArmPivot.rotation.x = 1.1; // Holding love letter ahead!
    } else if (this.slideTimer > 0 && this.isGrounded) {
      // Low athletic slide/roll tuck
      this.boy.bodyGroup.rotation.x = THREE.MathUtils.damp(this.boy.bodyGroup.rotation.x, 0.72, 18, dt);
      this.boy.bodyGroup.scale.y = THREE.MathUtils.damp(this.boy.bodyGroup.scale.y, 0.62, 18, dt);
      this.boy.leftLegPivot.rotation.x = -0.5;
      this.boy.rightLegPivot.rotation.x = -0.2;
      this.boy.leftArmPivot.rotation.x = 0.6;
      this.boy.rightArmPivot.rotation.x = 0.85;
    } else {
      // Normal sprint stride
      this.boy.bodyGroup.rotation.x = THREE.MathUtils.damp(this.boy.bodyGroup.rotation.x, -0.1, 12, dt);
      this.boy.bodyGroup.scale.y = THREE.MathUtils.damp(this.boy.bodyGroup.scale.y, 1, 14, dt);

      this.runCycle += dt * (this.speed * 0.68);
      const stride = this.isGrounded ? Math.sin(this.runCycle) : 0.65;
      const bounce = this.isGrounded ? Math.abs(Math.cos(this.runCycle)) * 0.09 : 0;

      this.boy.bodyGroup.position.y = this.playerY + bounce;
      this.boy.leftLegPivot.rotation.x = stride * 0.92;
      this.boy.rightLegPivot.rotation.x = -stride * 0.92;
      this.boy.leftArmPivot.rotation.x = -stride * 0.85;
      // Right arm reaches forward holding the love letter while still pumping slightly
      this.boy.rightArmPivot.rotation.x = 0.65 + stride * 0.32;
      this.boy.headGroup.rotation.y = Math.sin(elapsed * 2.5) * 0.04;
    }
  }

  private updateGirl(dt: number, elapsed: number): void {
    this.girlLaneTimer -= dt;
    if (this.girlLaneTimer <= 0) {
      this.girlLaneTimer = 1.6 + Math.random() * 1.6;
      this.girlLaneTarget = Math.floor(Math.random() * 3);
    }

    this.girlX = THREE.MathUtils.damp(this.girlX, LANE_X[this.girlLaneTarget], 4.5, dt);
    // In Story mode, she gets steadily closer as distance approaches targetDistance!
    const storyProgress =
      this.gameMode === 'story' && this.activeLevel
        ? Math.min(1, this.distance / this.activeLevel.targetDistance)
        : this.heartMeter / 100;
    const targetZ = -34 + storyProgress * 22;
    const currentZ = THREE.MathUtils.damp(this.girl.root.position.z, targetZ, 3, dt);
    this.girl.root.position.set(this.girlX, 0, currentZ);

    const gCycle = elapsed * 11.5;
    const gStride = Math.sin(gCycle);
    const gBounce = Math.abs(Math.cos(gCycle)) * 0.08;
    this.girl.bodyGroup.position.y = gBounce;
    this.girl.leftLegPivot.rotation.x = gStride * 0.8;
    this.girl.rightLegPivot.rotation.x = -gStride * 0.8;
    this.girl.leftArmPivot.rotation.x = -gStride * 0.75;
    this.girl.rightArmPivot.rotation.x = gStride * 0.75;
    if (this.girl.ponytail) {
      this.girl.ponytail.rotation.z = Math.sin(gCycle) * 0.22;
    }
  }

  private updateWeather(dt: number): void {
    const weather = this.activeLevel?.weather ?? 'none';
    if (weather === 'none') return;
    this.weatherAccumulator += dt;

    if (weather === 'rain' && this.weatherAccumulator > 0.04) {
      this.weatherAccumulator = 0;
      this.particles.spawnBurst((Math.random() - 0.5) * 14, 7.5, -6 - Math.random() * 18, 3, 0.65, 0.8, 1.0, 2.2, 0.8);
    } else if (weather === 'snow' && this.weatherAccumulator > 0.06) {
      this.weatherAccumulator = 0;
      this.particles.spawnBurst((Math.random() - 0.5) * 14, 7.2, -5 - Math.random() * 20, 2, 0.95, 0.98, 1.0, 1.2, 1.4);
    } else if (weather === 'petals' && this.weatherAccumulator > 0.09) {
      this.weatherAccumulator = 0;
      this.particles.spawnBurst((Math.random() - 0.5) * 12, 6.2, -4 - Math.random() * 18, 2, 1.0, 0.35, 0.65, 1.5, 1.3);
    } else if (weather === 'fireworks' && this.weatherAccumulator > 0.55) {
      this.weatherAccumulator = 0;
      const fx = (Math.random() - 0.5) * 18;
      const fy = 8 + Math.random() * 5;
      const fz = -28 - Math.random() * 24;
      const r = Math.random() > 0.4 ? 1.0 : 0.4;
      const g = Math.random() > 0.4 ? 0.8 : 0.45;
      const b = Math.random() > 0.5 ? 0.35 : 1.0;
      this.particles.spawnBurst(fx, fy, fz, 18, r, g, b, 6.5, 0.9);
    }
  }

  private updateWorld(dt: number, elapsed: number): void {
    const jetpackBoost = this.jetpackTimer > 0 ? 1.45 : 1.0;
    const effectiveSpeed = this.speed * jetpackBoost;
    const dz = effectiveSpeed * dt;

    // Gradually accelerate speed up to level/global max
    const lvlBase = this.activeLevel ? this.activeLevel.baseSpeed : BASE_SPEED;
    const lvlMax = this.activeLevel ? this.activeLevel.maxSpeed : MAX_SPEED;
    this.speed = Math.min(lvlMax, lvlBase + this.distance * 0.013);
    this.distance += dz * 0.55;
    this.score += dz * 0.55 * this.multiplier;

    if (this.gameMode === 'story' && this.activeLevel && this.distance >= this.activeLevel.targetDistance) {
      this.distance = this.activeLevel.targetDistance;
      this.triggerLevelComplete();
      return;
    }

    if (this.surgeBannerTimer > 0) {
      this.surgeBannerTimer -= dt;
      if (this.surgeBannerTimer <= 0) {
        this.surgeBanner = null;
      }
    }

    if (this.introBubbleTimer > 0) {
      this.introBubbleTimer -= dt;
      if (this.introBubbleTimer <= 0) {
        this.introBubble = null;
      }
    }

    // Recycle track chunks infinitely
    let minZ = Infinity;
    for (const chunk of this.chunks) {
      chunk.z += dz;
      if (chunk.z < minZ) minZ = chunk.z;
    }
    for (const chunk of this.chunks) {
      if (chunk.z > CHUNK_LENGTH * 1.4) {
        chunk.z = minZ - CHUNK_LENGTH;
        minZ = chunk.z;
      }
      chunk.group.position.z = chunk.z;
    }

    // Spawn new procedural waves ahead
    this.spawnAccumulator += dz;
    const waveGap = Math.max(15.5, 22 - (this.speed - BASE_SPEED) * 0.22);
    if (this.spawnAccumulator >= waveGap) {
      this.spawnAccumulator = 0;
      if (this.jetpackTimer > 0.6) {
        // Sky heart arc while flying on Cupid Jetpack!
        const skyLane = Math.floor(Math.random() * 3);
        for (let k = 0; k < 3; k++) {
          this.spawnHeart(skyLane, 3.9, -125 - k * 3.0);
        }
      } else {
        this.spawnWaveAt(-132, false);
      }
    }

    // Player collision AABB bounds
    const playerMinY = this.playerY;
    const playerMaxY = this.playerY + (this.slideTimer > 0 && this.isGrounded ? 0.92 : 1.82);
    const playerHalfW = 0.34;
    const playerHalfD = 0.32;

    // Update Obstacles & check collisions
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.z += dz + obs.speedOffset * dt;
      obs.group.position.z = obs.z;

      if (obs.wheels) {
        for (const w of obs.wheels) {
          w.rotation.x += (dz + obs.speedOffset * dt) * 1.6;
        }
      }

      if (obs.z > 16) {
        this.scene.remove(obs.group);
        this.obstacles.splice(i, 1);
        continue;
      }

      // Collision check (skipped if flying high on Jetpack)
      if (obs.active && this.jetpackTimer <= 0) {
        const obsX = LANE_X[obs.lane];
        const overlapX = Math.abs(this.playerX - obsX) < playerHalfW + obs.width * 0.42;
        const overlapZ = Math.abs(obs.z) < playerHalfD + obs.halfDepth;
        const overlapY = playerMaxY > obs.minY + 0.08 && playerMinY < obs.maxY - 0.08;

        if (overlapX && overlapZ && overlapY) {
          this.triggerCrash();
          return;
        }
      }
    }

    // Update Collectibles & check pickups / magnet pull
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const col = this.collectibles[i];
      col.z += dz;

      // Spin & gentle float
      col.group.rotation.y = elapsed * 2.8 + col.id * 0.4;
      const bobY = col.baseY + Math.sin(elapsed * 4.2 + col.id) * 0.14;

      // Love Magnet attraction
      if (this.magnetTimer > 0 && col.type === 'heart') {
        const dx = this.playerX - col.group.position.x;
        const dy = this.playerY + 1.0 - col.group.position.y;
        const dzDist = 0 - col.z;
        const distSq = dx * dx + dy * dy + dzDist * dzDist;
        if (distSq < 196) {
          col.magnetized = true;
        }
      }

      if (col.magnetized) {
        col.group.position.x = THREE.MathUtils.damp(col.group.position.x, this.playerX, 12, dt);
        col.group.position.y = THREE.MathUtils.damp(col.group.position.y, this.playerY + 1.0, 12, dt);
        col.z = THREE.MathUtils.damp(col.z, 0, 12, dt);
        col.group.position.z = col.z;
      } else {
        col.group.position.y = bobY;
        col.group.position.z = col.z;
      }

      if (col.z > 14) {
        this.scene.remove(col.group);
        this.collectibles.splice(i, 1);
        continue;
      }

      // Pickup distance check
      const pdx = col.group.position.x - this.playerX;
      const pdy = col.group.position.y - (this.playerY + 0.95);
      const pdz = col.z;
      if (pdx * pdx + pdy * pdy + pdz * pdz < 1.55) {
        this.collectItem(col);
        this.scene.remove(col.group);
        this.collectibles.splice(i, 1);
      }
    }
  }

  private collectItem(col: CollectibleEntity): void {
    if (col.type === 'heart') {
      this.hearts += 1;
      this.score += 25 * this.multiplier;
      this.heartMeter += 10;
      this.sound.playHeartPickup();
      this.particles.spawnBurst(col.group.position.x, col.group.position.y, col.z, 16, 1.0, 0.25, 0.55, 4.2, 0.48);

      if (this.heartMeter >= 100) {
        this.heartMeter = 0;
        this.multiplier = Math.min(5, this.multiplier + 1);
        this.score += 250;
        this.surgeBanner = `Heart Surge! Multiplier x${this.multiplier}`;
        this.surgeBannerTimer = 2.4;
        this.sound.playHeartSurge();
        this.particles.spawnBurst(this.playerX, this.playerY + 1.5, 0, 32, 1.0, 0.65, 0.85, 6.5, 0.75);
      }
    } else if (col.type === 'magnet') {
      this.magnetTimer = MAGNET_DURATION;
      this.score += 75 * this.multiplier;
      this.sound.playPowerUp();
      this.particles.spawnBurst(col.group.position.x, col.group.position.y, col.z, 24, 0.35, 0.8, 1.0, 5.0, 0.6);
    } else if (col.type === 'jetpack') {
      this.jetpackTimer = JETPACK_DURATION;
      this.score += 100 * this.multiplier;
      this.sound.playPowerUp();
      this.particles.spawnBurst(col.group.position.x, col.group.position.y, col.z, 26, 1.0, 0.82, 0.3, 5.5, 0.65);
    }
  }

  private triggerLevelComplete(): void {
    this.phase = 'levelcomplete';
    this.cutsceneElapsed = 0;
    this.cutsceneParticleTimer = 0;
    this.introBubble = null;
    this.introBubbleTimer = 0;
    this.clearDynamicEntities();
    this.boy.jetpackGroup!.visible = false;
    this.boy.magnetAura!.visible = false;
    if (this.boy.letterProp) this.boy.letterProp.visible = false;
    if (this.boy.roseProp) this.boy.roseProp.visible = false;
    if (this.boy.ringBoxProp) this.boy.ringBoxProp.visible = false;

    this.boy.bodyGroup.scale.set(1, 1, 1);
    this.boy.bodyGroup.rotation.set(0, 0, 0);
    this.boy.bodyGroup.position.y = 0;
    this.boy.headGroup.rotation.set(0, 0, 0);
    this.girl.headGroup.rotation.set(0, 0, 0);

    // Boy starts a few steps away so we see him naturally approach her in 3D
    this.boy.root.position.set(-2.35, 0, -2);
    this.boy.root.rotation.y = -Math.PI / 2;
    this.girl.root.position.set(0.72, 0, -2);
    this.girl.root.rotation.y = 0;

    if (this.activeLevel?.ending.mood === 'proposal_no') {
      this.sound.playBittersweet();
    } else {
      this.sound.playLevelComplete();
    }
    this.sound.startRomanticMusic(this.activeLevel?.id === 30 ? 'wedding' : 'story');
    this.particles.spawnBurst(0, 1.8, -2, 34, 1.0, 0.35, 0.65, 5.2, 0.9);

    const finalScore = Math.floor(this.score);
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      try {
        window.localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // Ignore storage restrictions
      }
    }
    this.emitHud();
  }

  private triggerCrash(): void {
    this.phase = 'gameover';
    this.introBubble = null;
    this.introBubbleTimer = 0;
    this.camShake = 0.55;
    this.sound.playCrash();
    this.particles.spawnBurst(this.playerX, this.playerY + 1.0, 0, 34, 1.0, 0.35, 0.35, 6.2, 0.75);

    const finalScore = Math.floor(this.score);
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      try {
        window.localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // Ignore storage restrictions
      }
    }
    this.emitHud();
  }

  private updateCamera(dt: number): void {
    const targetCamX = this.playerX * 0.52;
    const targetCamY = 4.2 + this.playerY * 0.65;
    const targetCamZ = this.jetpackTimer > 0 ? 8.8 : 7.5;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 7.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 6.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 5.5, dt);

    // Dynamic FOV widening with speed / jetpack
    const speedRatio = (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED);
    const desiredFov = 61 + speedRatio * 9 + (this.jetpackTimer > 0 ? 7 : 0);
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    // Subtle camera bank tilt when switching lanes
    const targetRoll = (this.playerX - this.camera.position.x) * -0.025;
    this.camRoll = THREE.MathUtils.damp(this.camRoll, targetRoll, 9, dt);

    let shakeX = 0;
    let shakeY = 0;
    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 1.4);
      shakeX = (Math.random() - 0.5) * this.camShake * 0.9;
      shakeY = (Math.random() - 0.5) * this.camShake * 0.9;
    }

    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;
    this.camera.lookAt(this.playerX * 0.35, 1.45 + this.playerY * 0.45, -16);
    this.camera.rotation.z += this.camRoll;
  }

  private projectToScreenPercent(worldTarget: THREE.Object3D, outWorld: THREE.Vector3, yOffset: number): ScreenPoint {
    worldTarget.getWorldPosition(outWorld);
    outWorld.y += yOffset;
    _projVec.copy(outWorld).project(this.camera);
    const x = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 12, 88);
    const y = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 12, 72);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  }

  private emitHud(): void {
    const jetpackMult = this.jetpackTimer > 0 ? 1.45 : 1;
    const targetDist = this.activeLevel ? this.activeLevel.targetDistance : 0;
    const meter =
      this.gameMode === 'story' && targetDist > 0
        ? Math.min(100, Math.round((this.distance / targetDist) * 100))
        : Math.min(100, Math.round(this.heartMeter));

    const boyScreen = this.projectToScreenPercent(this.boy.headGroup, _boyHeadWorld, 0.38);
    const girlScreen = this.projectToScreenPercent(this.girl.headGroup, _girlHeadWorld, 0.42);

    this.onHudUpdate({
      phase: this.phase,
      gameMode: this.gameMode,
      levelId: this.activeLevel ? this.activeLevel.id : null,
      levelTitle: this.activeLevel ? this.activeLevel.title : 'Endless Boulevard',
      targetDistance: targetDist,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      hearts: this.hearts,
      multiplier: this.multiplier,
      heartMeter: meter,
      magnetRemaining: Number(this.magnetTimer.toFixed(1)),
      jetpackRemaining: Number(this.jetpackTimer.toFixed(1)),
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      speedKmh: Math.round(this.speed * jetpackMult * 1.8),
      surgeBanner: this.surgeBanner,
      introBubble: this.introBubble,
      cutsceneTime: Number(this.cutsceneElapsed.toFixed(2)),
      boyScreen,
      girlScreen,
    });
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

      if (this.phase === 'playing') {
        this.updatePlayer(dt, elapsed);
        this.updateGirl(dt, elapsed);
        this.updateWorld(dt, elapsed);
        this.updateWeather(dt);
        this.particles.update(dt, this.speed);
        this.updateCamera(dt);

        this.hudEmitAccumulator += dt;
        if (this.hudEmitAccumulator >= 0.06) {
          this.hudEmitAccumulator = 0;
          this.emitHud();
        }
      } else if (this.phase === 'levelcomplete') {
        this.cutsceneElapsed += dt;
        this.cutsceneParticleTimer += dt;
        this.updateWeather(dt);
        this.particles.update(dt, 0);

        const t = this.cutsceneElapsed;
        const mood = this.activeLevel?.ending.mood;
        const prop = this.activeLevel?.ending.prop ?? '';
        const isFinale = this.activeLevel?.id === 30 || mood === 'proposal_yes';
        const isRefusal = mood === 'proposal_no';
        const hasRoseScene = prop === 'rose' || prop === 'roses' || prop === 'bouquet';

        // 1. Boy naturally approaches Girl over first 1.25 seconds
        const approachAlpha = THREE.MathUtils.clamp(t / 1.25, 0, 1);
        const easedApproach = 1 - Math.pow(1 - approachAlpha, 3);
        const targetBoyX = isFinale ? -0.74 : -0.68;
        this.boy.root.position.x = THREE.MathUtils.lerp(-2.35, targetBoyX, easedApproach);

        // Girl turns naturally to face him as he arrives
        this.girl.root.rotation.y = THREE.MathUtils.damp(this.girl.root.rotation.y, Math.PI / 2, 5.5, dt);

        // 2. Prop visibility & Boy pose transitions
        const isApproaching = t < 1.25;
        const showRingNow =
          (isFinale && t >= 3.2) || (isRefusal && t >= 1.5);
        const showRoseNow =
          !showRingNow && (hasRoseScene || (isFinale && t >= 1.0 && t < 3.2));

        if (this.boy.roseProp) this.boy.roseProp.visible = showRoseNow;
        if (this.boy.ringBoxProp) this.boy.ringBoxProp.visible = showRingNow;

        if (isApproaching) {
          const walkStride = Math.sin(t * 10.5);
          this.boy.leftLegPivot.rotation.x = walkStride * 0.55;
          this.boy.rightLegPivot.rotation.x = -walkStride * 0.55;
          this.boy.bodyGroup.position.y = Math.abs(Math.cos(t * 10.5)) * 0.05;
          this.boy.rightArmPivot.rotation.x = 0.55;
          this.boy.leftArmPivot.rotation.x = -walkStride * 0.45;
        } else {
          const targetKneeL = showRingNow ? -0.92 : 0;
          const targetKneeR = showRingNow ? 0.58 : 0;
          const targetBodyY = showRingNow ? -0.32 : Math.abs(Math.sin(elapsed * 2.2)) * 0.03;
          const targetArmR = showRingNow ? 1.15 : showRoseNow ? 1.08 : 0.72;

          this.boy.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.boy.leftLegPivot.rotation.x, targetKneeL, 7, dt);
          this.boy.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.boy.rightLegPivot.rotation.x, targetKneeR, 7, dt);
          this.boy.bodyGroup.position.y = THREE.MathUtils.damp(this.boy.bodyGroup.position.y, targetBodyY, 7, dt);
          this.boy.rightArmPivot.rotation.x = THREE.MathUtils.damp(
            this.boy.rightArmPivot.rotation.x,
            targetArmR + Math.sin(elapsed * 2) * 0.05,
            6,
            dt
          );
          this.boy.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.boy.leftArmPivot.rotation.x, 0.2, 6, dt);
        }

        // 3. Girl's emotional reaction animations
        this.girl.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftLegPivot.rotation.x, 0, 8, dt);
        this.girl.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightLegPivot.rotation.x, 0, 8, dt);

        if (isFinale && t >= 5.6) {
          // Joyful acceptance celebration!
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.14;
          this.girl.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftArmPivot.rotation.x, 1.35 + Math.sin(elapsed * 5) * 0.15, 7, dt);
          this.girl.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightArmPivot.rotation.x, 1.35 - Math.sin(elapsed * 5) * 0.15, 7, dt);
          this.girl.headGroup.rotation.z = Math.sin(elapsed * 4) * 0.08;
        } else if (isRefusal && t >= 2.6) {
          // Gentle compassionate head shake & hand to heart
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 2.0)) * 0.02;
          this.girl.headGroup.rotation.y = Math.sin((t - 2.6) * 3.5) * 0.22;
          this.girl.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftArmPivot.rotation.x, 0.85, 6, dt);
          this.girl.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightArmPivot.rotation.x, 0.25, 6, dt);
        } else if (t >= 1.3) {
          // Warm affectionate smile / surprised hands toward heart
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 2.8)) * 0.04;
          this.girl.headGroup.rotation.z = THREE.MathUtils.damp(this.girl.headGroup.rotation.z, 0.1, 4, dt);
          this.girl.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftArmPivot.rotation.x, 0.72 + Math.sin(elapsed * 2.5) * 0.08, 6, dt);
          this.girl.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightArmPivot.rotation.x, 0.72 - Math.sin(elapsed * 2.5) * 0.08, 6, dt);
        } else {
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 2.5)) * 0.03;
          this.girl.leftArmPivot.rotation.x = 0.25;
          this.girl.rightArmPivot.rotation.x = 0.25;
        }

        // Romantic floating heart sparkles during final proposal & rose scenes
        if (this.cutsceneParticleTimer > (isFinale ? 0.38 : 0.75)) {
          this.cutsceneParticleTimer = 0;
          if (isFinale && t >= 5.2) {
            this.particles.spawnBurst(0, 1.9, -2, 16, 1.0, 0.75, 0.35, 3.8, 0.9);
          } else if (!isRefusal) {
            this.particles.spawnBurst(0, 1.7, -2, 8, 1.0, 0.35, 0.65, 2.2, 0.8);
          }
        }

        // 4. Smoothly damped cinematic romantic orbit camera
        const orbitAngle = Math.sin(this.cutsceneElapsed * 0.38) * 0.45;
        const radius = isFinale ? 4.2 : 4.5;
        const desiredCamX = Math.sin(orbitAngle) * radius;
        const desiredCamY = 2.05 + Math.sin(this.cutsceneElapsed * 0.55) * 0.16;
        const desiredCamZ = -2 + Math.cos(orbitAngle) * radius;

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 4.2, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 4.2, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 4.2, dt);
        this.camera.lookAt(0, 1.32, -2);

        this.hudEmitAccumulator += dt;
        if (this.hudEmitAccumulator >= 0.05) {
          this.hudEmitAccumulator = 0;
          this.emitHud();
        }
      } else if (this.phase === 'start') {
        // Gentle idle showcase animation on start screen
        this.girl.root.position.set(Math.sin(elapsed * 0.9) * 1.4, 0, -24);
        const gStride = Math.sin(elapsed * 8.5);
        this.girl.leftLegPivot.rotation.x = gStride * 0.6;
        this.girl.rightLegPivot.rotation.x = -gStride * 0.6;
        this.girl.leftArmPivot.rotation.x = -gStride * 0.6;
        this.girl.rightArmPivot.rotation.x = gStride * 0.6;

        this.boy.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 4.5)) * 0.05;
        this.boy.rightArmPivot.rotation.x = 0.72 + Math.sin(elapsed * 2.5) * 0.08;
        this.camera.position.x = Math.sin(elapsed * 0.35) * 1.1;
        this.camera.position.y = 3.8;
        this.camera.position.z = 7.2;
        this.camera.lookAt(0, 1.5, -16);
      } else if (this.phase === 'gameover') {
        this.particles.update(dt, 0);
        this.updateCamera(dt);
      }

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

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!this.inputEnabled) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.moveLeft();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.moveRight();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      if (this.phase === 'gameover') {
        this.startGame();
      } else if (this.phase === 'playing') {
        this.jump();
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      this.slide();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
    }
  };

  private readonly onTouchStart = (e: TouchEvent) => {
    if (!this.inputEnabled || e.touches.length === 0) return;
    this.touchActive = true;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
  };

  private readonly onTouchMove = (e: TouchEvent) => {
    if (!this.touchActive || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    const threshold = 26;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    this.touchActive = false;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) this.moveLeft();
      else this.moveRight();
    } else {
      if (dy < 0) this.jump();
      else this.slide();
    }
  };

  private readonly onTouchEnd = () => {
    this.touchActive = false;
  };

  private readonly onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLostCallback(true);
  };

  private readonly onContextRestored = () => {
    this.onContextLostCallback(false);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.onResize);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('touchstart', this.onTouchStart);
    canvas.removeEventListener('touchmove', this.onTouchMove);
    canvas.removeEventListener('touchend', this.onTouchEnd);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.clearDynamicEntities();
    this.particles.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.sound.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
