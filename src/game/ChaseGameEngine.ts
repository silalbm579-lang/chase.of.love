import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  DEFAULT_UPGRADES,
  loadCameraView,
  loadCoinBalance,
  loadPlayerUpgrades,
  PlayerUpgrades,
  saveCameraView,
  saveCoinBalance,
} from './economy';
import { LevelConfig } from './levels';
import {
  CollectibleEntity,
  createBiomeProp,
  createBoyRunner,
  createGirlRunner,
  createHeartCollectible,
  createMissionItemMesh,
  createObstacleMesh,
  createParallaxSkylineChunk,
  createPowerUpCollectible,
  createStreetLamp,
  getMissionItemLabel,
  ObstacleEntity,
  RunnerRig,
} from './models';
import { ParticlePool } from './particles';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { CameraViewMode, GamePhase, HudSnapshot, ObstacleKind, PowerUpType, ScreenPoint, TimeOfDay } from './types';

const _boyHeadWorld = new THREE.Vector3();
const _girlHeadWorld = new THREE.Vector3();
const _projVec = new THREE.Vector3();

const LANE_X = [-2.8, 0, 2.8] as const;
const CHUNK_LENGTH = 24;
const CHUNK_COUNT = 10;
const PARALLAX_MID_LENGTH = 48;
const PARALLAX_MID_COUNT = 6;
const PARALLAX_FAR_LENGTH = 56;
const PARALLAX_FAR_COUNT = 6;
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
  private readonly horizonMat: THREE.MeshStandardMaterial;
  private readonly starField: THREE.Points;
  private readonly loadingNeonGrid: THREE.Mesh;
  private readonly loadingGridMat: THREE.MeshBasicMaterial;

  private readonly chunks: TrackChunk[] = [];
  private readonly parallaxMidChunks: TrackChunk[] = [];
  private readonly parallaxFarChunks: TrackChunk[] = [];
  private readonly obstacles: ObstacleEntity[] = [];
  private readonly collectibles: CollectibleEntity[] = [];
  private entityIdCounter = 1;

  // Game state
  private phase: GamePhase = 'loading';
  private gameMode: 'story' | 'endless' = 'story';
  private activeLevel: LevelConfig | null = null;
  private timeOfDay: TimeOfDay = 'sunset';
  private hasStartedFirstRun = false;
  private score = 0;
  private distance = 0;
  private runDuration = 0;
  private hearts = 0;
  private runCoins = 0;
  private globalCoins = 0;
  private upgrades: PlayerUpgrades = { ...DEFAULT_UPGRADES };
  private extraLivesRemaining = 0;
  private invulnerableTimer = 0;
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
  private squashScaleX = 1;
  private squashScaleY = 1;
  private squashScaleZ = 1;
  private landingDip = 0;

  // Girl NPC motion
  private girlLaneTarget = 1;
  private girlX = 0;
  private girlLaneTimer = 1.8;

  // Camera & Juice
  private cameraView: CameraViewMode = 'third-person';
  private camRoll = 0;
  private camShake = 0;
  private crashTimer = 0;
  private crashFlash = 0;
  private goldFlash = 0;
  private cyanFlash = 0;
  private envFade = 0;
  private playFade = 0;
  private playIntroTimer = 0;
  private menuSwoopTimer = 0;
  private readonly menuSwoopDuration = 0.8;
  private readonly menuSwoopStartPos = new THREE.Vector3(0, 1.55, 4.45);
  private readonly menuSwoopStartLook = new THREE.Vector3(0, 1.18, -6);
  private readonly menuSwoopCurrentLook = new THREE.Vector3(0, 1.18, -6);
  private menuSwoopStartFov = 60;
  private menuSwoopBoyRotY = Math.PI * 0.86;
  private readonly menuCamPos = new THREE.Vector3(0, 3.7, 7.05);
  private powerupSlowMoTimer = 0;
  private pickupSeq = 0;
  private comboSeq = 0;
  private missionSpawnedCount = 0;
  private lastMissionSpawnDist = 0;
  private missionCollected = false;
  private missionItemLabel: string | null = null;
  private girlMissionProp: THREE.Group | null = null;
  private cutsceneMissionProp: THREE.Group | null = null;
  private spawnAccumulator = 0;
  private jetpackTrailAccumulator = 0;
  private weatherAccumulator = 0;
  private speedStreakAccumulator = 0;
  private cutsceneElapsed = 0;
  private hudEmitAccumulator = 0;

  // Smooth Theme Interpolation Targets
  private readonly targetSkyColor = new THREE.Color(0xff8b7b);
  private readonly targetFogColor = new THREE.Color(0xffa69e);
  private targetFogDensity = 0.0068;
  private readonly targetRimColor = new THREE.Color(0xffb4a2);
  private targetRimIntensity = 1.05;
  private readonly targetRoadColor = new THREE.Color(0x9bb5d8);
  private readonly targetSidewalkColor = new THREE.Color(0xfde2e4);
  private readonly targetHemiSkyColor = new THREE.Color(0xffcad4);
  private readonly targetHemiGroundColor = new THREE.Color(0x3b4d7a);
  private targetHemiIntensity = 1.04;
  private readonly targetKeyColor = new THREE.Color(0xffd6ba);
  private targetKeyIntensity = 1.75;
  private readonly targetSunColor = new THREE.Color(0xffd6a5);
  private readonly targetHorizonColor = new THREE.Color(0x463d6e);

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
    this.globalCoins = loadCoinBalance();
    this.upgrades = loadPlayerUpgrades();
    this.cameraView = loadCameraView();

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

    // 3. Scene, Soothing Sky & Atmospheric Fog
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x7dd3fc);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xbae6fd, 0.0062);

    this.camera = new THREE.PerspectiveCamera(
      70,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      360
    );
    this.camera.position.set(0, 3.7, 7.05);
    this.camera.lookAt(0, 1.85, -34);

    // 4. Mandatory RoomEnvironment IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    // 5. Three-Point Soothing Cool/Warm Lighting Rig with Soft Day Shadows
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x64748b, 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xf8fafc, 1.85);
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
    this.keyLight.shadow.radius = 4;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x67e8f9, 0.9);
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

    // 7. Horizon Sun/Moon, Starfield & Distant Ground Plane
    const sunGeo = new THREE.CircleGeometry(24, 32);
    this.sunMat = new THREE.MeshBasicMaterial({ color: 0xffe082, fog: false });
    this.sunMesh = new THREE.Mesh(sunGeo, this.sunMat);
    this.sunMesh.position.set(0, 28, -175);
    this.scene.add(this.sunMesh);

    const starCount = 220;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 260;
      starPositions[i * 3 + 1] = 24 + Math.random() * 72;
      starPositions[i * 3 + 2] = -30 - Math.random() * 190;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xe2e8f0,
        size: 1.15,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.85,
        fog: false,
      })
    );
    this.starField.visible = false;
    this.scene.add(this.starField);

    this.horizonMat = new THREE.MeshStandardMaterial({ color: 0x3b2d4a, roughness: 0.95, metalness: 0.0 });
    const horizonFloor = new THREE.Mesh(new THREE.PlaneGeometry(480, 380), this.horizonMat);
    horizonFloor.rotation.x = -Math.PI / 2;
    horizonFloor.position.set(0, -0.08, -130);
    this.scene.add(horizonFloor);

    // Tapered trapezoid horizon road extension converging toward the vanishing point
    const vanishGeo = new THREE.BufferGeometry();
    const vanishVerts = new Float32Array([
      -4.8, -0.005, -204,
       4.8, -0.005, -204,
       0.22, -0.005, -310,
      -0.22, -0.005, -310,
    ]);
    const vanishUvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
    vanishGeo.setAttribute('position', new THREE.BufferAttribute(vanishVerts, 3));
    vanishGeo.setAttribute('uv', new THREE.BufferAttribute(vanishUvs, 2));
    vanishGeo.setIndex([0, 1, 2, 0, 2, 3]);
    vanishGeo.computeVertexNormals();
    const vanishRoad = new THREE.Mesh(vanishGeo, this.roadMat);
    this.scene.add(vanishRoad);

    // Sleek Moving Neon Grid Overlay for Cinematic Loading Intro
    this.loadingGridMat = new THREE.MeshBasicMaterial({
      map: this.textures.loadingGrid,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.loadingNeonGrid = new THREE.Mesh(new THREE.PlaneGeometry(14, 180), this.loadingGridMat);
    this.loadingNeonGrid.rotation.x = -Math.PI / 2;
    this.loadingNeonGrid.position.set(0, 0.028, -72);
    this.scene.add(this.loadingNeonGrid);

    // 8. Build Infinite Boulevard & Parallax Skyline Chunks (Sunset City Intro)
    this.applyLevelTheme(null);

    // 9. Build Boy & Girl Runners
    this.boy = createBoyRunner(this.textures, !this.isSoftwareGl);
    this.boy.root.scale.setScalar(1.24);
    this.boy.root.rotation.y = Math.PI * 0.86;
    this.scene.add(this.boy.root);

    this.girl = createGirlRunner(this.textures, !this.isSoftwareGl);
    this.girl.root.position.set(0, 0, -28);
    this.girl.root.scale.setScalar(this.computeDepthScale(-28));
    this.girl.root.visible = false;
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

  private clearParallaxChunks(): void {
    for (const chunk of this.parallaxMidChunks) {
      this.scene.remove(chunk.group);
    }
    this.parallaxMidChunks.length = 0;
    for (const chunk of this.parallaxFarChunks) {
      this.scene.remove(chunk.group);
    }
    this.parallaxFarChunks.length = 0;
  }

  private buildParallaxChunks(isNight: boolean): void {
    this.clearParallaxChunks();

    for (let i = 0; i < PARALLAX_MID_COUNT; i++) {
      const z = 24 - i * PARALLAX_MID_LENGTH;
      const group = createParallaxSkylineChunk('mid', i, isNight);
      group.position.z = z;
      this.scene.add(group);
      this.parallaxMidChunks.push({ group, z });
    }

    for (let i = 0; i < PARALLAX_FAR_COUNT; i++) {
      const z = 28 - i * PARALLAX_FAR_LENGTH;
      const group = createParallaxSkylineChunk('far', i, isNight);
      group.position.z = z;
      this.scene.add(group);
      this.parallaxFarChunks.push({ group, z });
    }
  }

  private buildTrackChunks(biome: string): void {
    this.clearTrackChunks();

    const roadGeo = new THREE.PlaneGeometry(9.6, CHUNK_LENGTH);
    const swGeo = new THREE.BoxGeometry(4.7, 0.24, CHUNK_LENGTH);
    const curbGeo = new THREE.BoxGeometry(0.36, 0.32, CHUNK_LENGTH);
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

      // Left & Right raised sidewalks & curbs aligned tightly to road edges
      [-7.45, 7.45].forEach((sx) => {
        const sw = new THREE.Mesh(swGeo, this.sidewalkMat);
        sw.position.set(sx, 0.08, 0);
        sw.receiveShadow = true;
        chunkGroup.add(sw);
      });

      [-4.92, 4.92].forEach((cx) => {
        const curb = new THREE.Mesh(curbGeo, this.curbMat);
        curb.position.set(cx, 0.13, 0);
        chunkGroup.add(curb);
      });

      // Streetlamps marching every 12m along the curb perspective line (glow intensely in Neon Night)
      [-5.32, 5.32].forEach((lx, sideIdx) => {
        [-CHUNK_LENGTH * 0.25, CHUNK_LENGTH * 0.25].forEach((lz) => {
          const lamp = createStreetLamp(this.isNightMode, this.textures.particle);
          lamp.position.set(lx, 0.2, lz);
          if (sideIdx === 1) lamp.rotation.y = Math.PI;
          chunkGroup.add(lamp);
        });

        const prop = createBiomeProp(biome, !this.isSoftwareGl);
        prop.position.set(lx < 0 ? -7.2 : 7.2, 0.2, 0);
        const s = 0.88 + ((i + sideIdx) % 3) * 0.1;
        prop.scale.setScalar(s);
        chunkGroup.add(prop);
      });

      // Stylized Multi-story City Buildings aligned flush with sidewalk edge along perspective lines
      if (showBuildings) {
        [-11.6, 11.6].forEach((bx, sideIdx) => {
          for (let b = 0; b < 2; b++) {
            const w = 6.8;
            const d = 11.0;
            const h = 13 + ((i * 5 + b * 3 + sideIdx * 7) % 15);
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
        [-11.4, 11.4].forEach((bx, sideIdx) => {
          [-CHUNK_LENGTH * 0.25, CHUNK_LENGTH * 0.25].forEach((pz, pIdx) => {
            const outerProp = createBiomeProp(biome, !this.isSoftwareGl);
            outerProp.position.set(bx, 0, pz);
            outerProp.scale.setScalar(1.3 + ((i + sideIdx + pIdx) % 2) * 0.15);
            chunkGroup.add(outerProp);
          });
        });
      }

      this.scene.add(chunkGroup);
      this.chunks.push({ group: chunkGroup, z });
    }
  }

  private get isNightMode(): boolean {
    return this.timeOfDay === 'night';
  }

  private advanceEnvironmentCycle(): void {
    if (this.timeOfDay === 'day') {
      this.timeOfDay = 'sunset';
    } else if (this.timeOfDay === 'sunset') {
      this.timeOfDay = 'night';
    } else {
      this.timeOfDay = 'day';
    }
  }

  private updateThemeBlend(dt: number): void {
    const alpha = 1 - Math.exp(-3.4 * dt);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(this.targetSkyColor, alpha);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(this.targetFogColor, alpha);
      this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, this.targetFogDensity, alpha);
    }
    const fastAlpha = 1 - Math.exp(-4.5 * dt);
    this.rimLight.color.lerp(this.targetRimColor, fastAlpha);
    this.rimLight.intensity = THREE.MathUtils.lerp(this.rimLight.intensity, this.targetRimIntensity, fastAlpha);
    this.roadMat.color.lerp(this.targetRoadColor, fastAlpha);
    this.sidewalkMat.color.lerp(this.targetSidewalkColor, fastAlpha);
    this.hemiLight.color.lerp(this.targetHemiSkyColor, fastAlpha);
    this.hemiLight.groundColor.lerp(this.targetHemiGroundColor, fastAlpha);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, this.targetHemiIntensity, fastAlpha);
    this.keyLight.color.lerp(this.targetKeyColor, fastAlpha);
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, this.targetKeyIntensity, fastAlpha);
    this.sunMat.color.lerp(this.targetSunColor, fastAlpha);
    this.horizonMat.color.lerp(this.targetHorizonColor, fastAlpha);
  }

  private applyLevelTheme(level: LevelConfig | null, smoothTransition = false, withFadeFlash = true): void {
    const mode = this.timeOfDay;
    const night = mode === 'night';
    this.starField.visible = night;

    // Swap road texture: Neon Night glowing cyan/white markings vs Flow-State track
    const targetRoadMap = night ? this.textures.roadNight : this.textures.road;
    if (this.roadMat.map !== targetRoadMap) {
      this.roadMat.map = targetRoadMap;
      this.roadMat.needsUpdate = true;
    }

    if (mode === 'night') {
      // Neon Night: Dark indigo sky, glowing streetlights, neon road markings
      this.targetSkyColor.setHex(0x06081f);
      this.targetFogColor.setHex(0x0c1033);
      this.targetFogDensity = 0.0076;
      this.targetRimColor.setHex(0x22d3ee);
      this.targetRimIntensity = 1.15;

      this.targetSunColor.setHex(0xcffafe);
      this.targetRoadColor.setHex(0xffffff);
      this.targetSidewalkColor.setHex(0x93c5fd);
      this.curbMat.color.setHex(0x22d3ee);
      this.roofCapMat.color.setHex(0x1e2952);
      this.targetHorizonColor.setHex(0x080c24);
      this.targetHemiSkyColor.setHex(0x7dd3fc);
      this.targetHemiGroundColor.setHex(0x0f172a);
      this.targetHemiIntensity = 0.72;
      this.targetKeyColor.setHex(0xbae6fd);
      this.targetKeyIntensity = 1.25;
      this.keyLight.castShadow = false;
    } else if (mode === 'sunset') {
      // Anime Sunset: Warm orange/pink gradients + cool flow-state track + heavy falling sakura petals
      this.targetSkyColor.setHex(0xff8b7b);
      this.targetFogColor.setHex(0xffa69e);
      this.targetFogDensity = 0.0068;
      this.targetRimColor.setHex(0xffb4a2);
      this.targetRimIntensity = 1.05;

      this.targetSunColor.setHex(0xffd6a5);
      this.targetRoadColor.setHex(0x9bb5d8);
      this.targetSidewalkColor.setHex(0xfde2e4);
      this.curbMat.color.setHex(0x67e8f9);
      this.roofCapMat.color.setHex(0x4c4a7a);
      this.targetHorizonColor.setHex(0x463d6e);
      this.targetHemiSkyColor.setHex(0xffcad4);
      this.targetHemiGroundColor.setHex(0x3b4d7a);
      this.targetHemiIntensity = 1.04;
      this.targetKeyColor.setHex(0xffd6ba);
      this.targetKeyIntensity = 1.75;
      this.keyLight.castShadow = !this.isSoftwareGl;
    } else {
      // Day: Bright, high energy, clear blue sky + soft grounded shadows + flow-state track
      this.targetSkyColor.setHex(0x38bdf8);
      this.targetFogColor.setHex(0xbae6fd);
      this.targetFogDensity = 0.006;
      this.targetRimColor.setHex(0x67e8f9);
      this.targetRimIntensity = 0.9;

      this.targetSunColor.setHex(0xf0f9ff);
      this.targetRoadColor.setHex(0xeef6ff);
      this.targetSidewalkColor.setHex(0xe0f2fe);
      this.curbMat.color.setHex(0x67e8f9);
      this.roofCapMat.color.setHex(0x47658a);
      this.targetHorizonColor.setHex(0x5b7da8);
      this.targetHemiSkyColor.setHex(0xe0f2fe);
      this.targetHemiGroundColor.setHex(0x64748b);
      this.targetHemiIntensity = 1.22;
      this.targetKeyColor.setHex(0xffffff);
      this.targetKeyIntensity = 1.95;
      this.keyLight.castShadow = !this.isSoftwareGl;
    }

    if (!smoothTransition) {
      (this.scene.background as THREE.Color).copy(this.targetSkyColor);
      this.scene.fog = new THREE.FogExp2(this.targetFogColor.getHex(), this.targetFogDensity);
      this.rimLight.color.copy(this.targetRimColor);
      this.rimLight.intensity = this.targetRimIntensity;
      this.sunMat.color.copy(this.targetSunColor);
      this.roadMat.color.copy(this.targetRoadColor);
      this.sidewalkMat.color.copy(this.targetSidewalkColor);
      this.horizonMat.color.copy(this.targetHorizonColor);
      this.hemiLight.color.copy(this.targetHemiSkyColor);
      this.hemiLight.groundColor.copy(this.targetHemiGroundColor);
      this.hemiLight.intensity = this.targetHemiIntensity;
      this.keyLight.color.copy(this.targetKeyColor);
      this.keyLight.intensity = this.targetKeyIntensity;
      this.buildTrackChunks(level ? level.biome : 'city');
      this.buildParallaxChunks(night);
    } else {
      if (!(this.scene.fog instanceof THREE.FogExp2)) {
        this.scene.fog = new THREE.FogExp2(this.targetFogColor.getHex(), this.targetFogDensity);
      }
      if (withFadeFlash) {
        this.envFade = 0.88;
        this.buildTrackChunks(level ? level.biome : 'city');
        this.buildParallaxChunks(night);
      }
    }
  }

  public startLevel(level: LevelConfig): void {
    const wasStartMenu = this.phase === 'start';
    this.gameMode = 'story';
    this.activeLevel = level;
    const isRestartOrNext = this.hasStartedFirstRun;
    this.hasStartedFirstRun = true;
    if (isRestartOrNext) {
      this.advanceEnvironmentCycle();
    }
    this.applyLevelTheme(level, isRestartOrNext);
    this.beginRun(level.baseSpeed);
    if (wasStartMenu) {
      this.playFade = 1.0;
      this.playIntroTimer = 1.0;
      this.emitHud();
    }
  }

  public startEndless(): void {
    const wasStartMenu = this.phase === 'start';
    this.gameMode = 'endless';
    this.activeLevel = null;
    const isRestartOrNext = this.hasStartedFirstRun;
    this.hasStartedFirstRun = true;
    if (isRestartOrNext) {
      this.advanceEnvironmentCycle();
    }
    this.applyLevelTheme(null, isRestartOrNext);
    this.beginRun(BASE_SPEED);
    if (wasStartMenu) {
      this.playFade = 1.0;
      this.playIntroTimer = 1.0;
      this.emitHud();
    }
  }

  public startGame(): void {
    if (this.gameMode === 'story' && this.activeLevel) {
      this.startLevel(this.activeLevel);
    } else {
      this.startEndless();
    }
  }

  public syncEconomy(globalCoins: number, upgrades: PlayerUpgrades): void {
    this.globalCoins = Math.max(0, Math.floor(globalCoins));
    this.upgrades = { ...upgrades };
    this.emitHud();
  }

  public setCameraView(view: CameraViewMode): void {
    this.cameraView = view;
    saveCameraView(view);
    this.syncBoyVisibility();
    this.emitHud();
  }

  private syncBoyVisibility(): void {
    const hideForFirstPerson =
      this.cameraView === 'first-person' &&
      (this.phase === 'playing' ||
        this.phase === 'paused' ||
        this.phase === 'crashing' ||
        this.phase === 'gameover');
    this.boy.root.visible = !hideForFirstPerson;
  }

  private setGirlMissionProp(prop: string | null): void {
    if (this.girlMissionProp && this.girl.missionPropSlot) {
      this.girl.missionPropSlot.remove(this.girlMissionProp);
      this.girlMissionProp = null;
    }
    if (!this.girl.missionPropSlot) return;

    if (prop) {
      const preview = createMissionItemMesh(prop, this.textures.rewardAura, { forPreview: true });
      this.girlMissionProp = preview;
      this.girl.missionPropSlot.add(preview);
      this.girl.missionPropSlot.visible = true;
    } else {
      this.girl.missionPropSlot.visible = false;
    }
  }

  private setCutsceneMissionProp(prop: string | null): void {
    if (this.cutsceneMissionProp) {
      this.scene.remove(this.cutsceneMissionProp);
      this.cutsceneMissionProp = null;
    }
    if (prop) {
      const preview = createMissionItemMesh(prop, this.textures.rewardAura, { forPreview: true });
      preview.position.set(0, 1.48, -2);
      preview.visible = false;
      this.cutsceneMissionProp = preview;
      this.scene.add(preview);
    }
  }

  public finishLoadingIntro(): void {
    if (this.phase !== 'loading') return;
    this.menuSwoopStartPos.copy(this.camera.position);
    this.menuSwoopStartLook.copy(this.menuSwoopCurrentLook);
    this.menuSwoopStartFov = this.camera.fov;
    this.menuSwoopBoyRotY = this.boy.root.rotation.y;
    this.menuSwoopTimer = this.menuSwoopDuration;
    this.phase = 'start';
    this.timeOfDay = 'sunset';
    this.applyLevelTheme(null, true, false);
    this.girl.root.visible = true;
    this.girl.root.position.set(0, 0, -21);
    this.emitHud();
  }

  public returnToMenu(): void {
    this.sound.stopRomanticMusic();
    this.clearDynamicEntities();
    this.setGirlMissionProp(null);
    this.setCutsceneMissionProp(null);
    this.phase = 'start';
    this.menuSwoopTimer = 0;
    this.loadingNeonGrid.visible = false;
    this.applyLevelTheme(null);
    this.introBubble = null;
    this.introBubbleTimer = 0;
    this.camRoll = 0;
    this.camShake = 0;
    this.crashTimer = 0;
    this.crashFlash = 0;
    this.goldFlash = 0;
    this.cyanFlash = 0;
    this.playFade = 0;
    this.playIntroTimer = 0;
    this.missionCollected = false;
    this.missionItemLabel = null;
    this.invulnerableTimer = 0;
    this.boy.root.visible = true;
    this.girl.root.visible = true;
    this.boy.bodyGroup.visible = true;
    if (this.boy.letterProp) this.boy.letterProp.visible = true;
    if (this.boy.roseProp) this.boy.roseProp.visible = false;
    if (this.boy.ringBoxProp) this.boy.ringBoxProp.visible = false;
    this.boy.root.rotation.set(0, 0, 0);
    this.girl.root.rotation.set(0, 0, 0);
    this.boy.headGroup.rotation.set(0, 0, 0);
    this.girl.headGroup.rotation.set(0, 0, 0);
    if (this.boy.hairBounceGroup) {
      this.boy.hairBounceGroup.position.set(0, 0, 0);
      this.boy.hairBounceGroup.rotation.set(0, 0, 0);
    }
    if (this.girl.hairBounceGroup) {
      this.girl.hairBounceGroup.position.set(0, 0, 0);
      this.girl.hairBounceGroup.rotation.set(0, 0, 0);
    }
    if (this.boy.leftKneePivot) this.boy.leftKneePivot.rotation.set(0, 0, 0);
    if (this.boy.rightKneePivot) this.boy.rightKneePivot.rotation.set(0, 0, 0);
    if (this.boy.leftElbowPivot) this.boy.leftElbowPivot.rotation.set(0, 0, 0);
    if (this.boy.rightElbowPivot) this.boy.rightElbowPivot.rotation.set(0, 0, 0);
    if (this.girl.leftKneePivot) this.girl.leftKneePivot.rotation.set(0, 0, 0);
    if (this.girl.rightKneePivot) this.girl.rightKneePivot.rotation.set(0, 0, 0);
    if (this.girl.leftElbowPivot) this.girl.leftElbowPivot.rotation.set(0, 0, 0);
    if (this.girl.rightElbowPivot) this.girl.rightElbowPivot.rotation.set(0, 0, 0);
    this.boy.bodyGroup.rotation.set(0, 0, 0);
    this.boy.bodyGroup.scale.set(1, 1, 1);
    this.squashScaleX = 1;
    this.squashScaleY = 1;
    this.squashScaleZ = 1;
    this.landingDip = 0;
    this.boy.shadowPlane.scale.set(1, 1.15, 1);
    (this.boy.shadowPlane.material as THREE.MeshBasicMaterial).opacity = 0.92;
    this.boy.root.position.set(0, 0, 0);
    this.boy.root.scale.setScalar(1.08);
    this.girl.root.position.set(0, 0, -24);
    this.runDuration = 0;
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
    this.menuSwoopTimer = 0;
    this.loadingNeonGrid.visible = false;
    this.girl.root.visible = true;
    this.runDuration = 0;
    this.hearts = 0;
    this.runCoins = 0;
    this.multiplier = 1;
    this.heartMeter = 0;
    this.speed = initialSpeed;
    this.extraLivesRemaining = this.upgrades.extraLife ? 1 : 0;
    this.invulnerableTimer = 0;
    this.goldFlash = 0;
    this.cyanFlash = 0;
    this.crashFlash = 0;
    this.playFade = 0;
    this.playIntroTimer = 0;
    this.powerupSlowMoTimer = 0;
    this.missionSpawnedCount = 0;
    this.lastMissionSpawnDist = 0;
    this.missionCollected = false;
    this.missionItemLabel =
      this.gameMode === 'story' && this.activeLevel
        ? getMissionItemLabel(this.activeLevel.ending.prop)
        : null;
    this.setCutsceneMissionProp(null);
    this.setGirlMissionProp(
      this.gameMode === 'story' && this.activeLevel ? this.activeLevel.ending.prop : null
    );
    this.speedStreakAccumulator = 0;
    this.boy.bodyGroup.visible = true;
    this.syncBoyVisibility();

    if (this.upgrades.headStart) {
      const headStartMeters = 10;
      this.distance =
        this.gameMode === 'story' && this.activeLevel
          ? Math.min(headStartMeters, Math.max(0, this.activeLevel.targetDistance - 10))
          : headStartMeters;
      this.score = this.distance;
      this.surgeBanner = 'Head Start! +10 m';
      this.surgeBannerTimer = 1.9;
    } else {
      this.distance = 0;
      this.score = 0;
      this.surgeBanner = null;
      this.surgeBannerTimer = 0;
    }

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
    this.camRoll = 0;
    this.camShake = 0;
    this.crashTimer = 0;
    this.crashFlash = 0;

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
    this.boy.root.scale.setScalar(1.08);
    this.boy.headGroup.rotation.set(0, 0, 0);
    if (this.boy.hairBounceGroup) {
      this.boy.hairBounceGroup.position.set(0, 0, 0);
      this.boy.hairBounceGroup.rotation.set(0, 0, 0);
    }
    if (this.girl.hairBounceGroup) {
      this.girl.hairBounceGroup.position.set(0, 0, 0);
      this.girl.hairBounceGroup.rotation.set(0, 0, 0);
    }
    if (this.boy.leftKneePivot) this.boy.leftKneePivot.rotation.set(0, 0, 0);
    if (this.boy.rightKneePivot) this.boy.rightKneePivot.rotation.set(0, 0, 0);
    if (this.boy.leftElbowPivot) this.boy.leftElbowPivot.rotation.set(0, 0, 0);
    if (this.boy.rightElbowPivot) this.boy.rightElbowPivot.rotation.set(0, 0, 0);
    if (this.girl.leftKneePivot) this.girl.leftKneePivot.rotation.set(0, 0, 0);
    if (this.girl.rightKneePivot) this.girl.rightKneePivot.rotation.set(0, 0, 0);
    if (this.girl.leftElbowPivot) this.girl.leftElbowPivot.rotation.set(0, 0, 0);
    if (this.girl.rightElbowPivot) this.girl.rightElbowPivot.rotation.set(0, 0, 0);
    this.boy.bodyGroup.rotation.set(0, 0, 0);
    this.boy.bodyGroup.scale.set(1, 1, 1);
    this.squashScaleX = 1;
    this.squashScaleY = 1;
    this.squashScaleZ = 1;
    this.landingDip = 0;

    // Pre-populate welcoming heart collectibles & immediate visible Story Mission Item
    if (this.gameMode === 'story' && this.activeLevel) {
      this.spawnWaveAt(-22, true);
      this.spawnMissionItem(1, 1.48, -44, this.activeLevel.ending.prop);
      this.missionSpawnedCount = 1;
      this.lastMissionSpawnDist = this.distance;
      this.spawnWaveAt(-66, false);
    } else {
      for (let z = -22; z >= -70; z -= 22) {
        this.spawnWaveAt(z, z > -35);
      }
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
      // Springy takeoff stretch
      this.squashScaleY = 1.26;
      this.squashScaleX = 0.82;
      this.squashScaleZ = 0.84;
      this.sound.playJump();
      // Small horizontal dust puff at the runner's feet on takeoff
      this.particles.spawnDustPuff(this.playerX, 0.08, 0, 10, 2.4, 0.36);
    }
  }

  public slide(): void {
    if (this.phase !== 'playing') return;
    if (this.jetpackTimer > 0) return;
    if (!this.isGrounded) {
      // Fast-fall straight into a slide!
      this.playerVy = Math.min(this.playerVy, -24);
      this.slideTimer = SLIDE_DURATION;
      this.squashScaleY = 1.22;
      this.squashScaleX = 0.85;
      this.squashScaleZ = 0.86;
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
        const built = createObstacleMesh(kind, this.textures.shadow, !this.isSoftwareGl, this.isNightMode);
        built.group.position.set(LANE_X[lane], 0, zPos);
        built.group.scale.setScalar(this.computeDepthScale(zPos));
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

  private computeDepthScale(z: number): number {
    // Keep exact 1.0x geometry in the player collision zone (z >= -2.5) for pixel-accurate hits,
    // while shrinking far-away objects smoothly so they swell as they rush toward the foreground.
    const distPastZone = Math.max(0, -z - 2.5);
    const t = THREE.MathUtils.clamp(distPastZone / 129.5, 0, 1);
    return THREE.MathUtils.lerp(1.0, 0.3, Math.pow(t, 0.65));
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
    const group = createHeartCollectible(this.textures.rewardAura);
    group.position.set(LANE_X[lane], y, z);
    group.scale.setScalar(this.computeDepthScale(z));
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
    const group = createPowerUpCollectible(type, this.textures.rewardAura);
    group.position.set(LANE_X[lane], y, z);
    group.scale.setScalar(this.computeDepthScale(z));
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

  private spawnMissionItem(lane: number, y: number, z: number, prop: string): void {
    const label = getMissionItemLabel(prop);
    const group = createMissionItemMesh(prop, this.textures.rewardAura);
    group.position.set(LANE_X[lane], y, z);
    const missionScale = Math.max(0.78, this.computeDepthScale(z)) * 1.32;
    group.scale.setScalar(missionScale);
    this.scene.add(group);
    this.collectibles.push({
      id: this.entityIdCounter++,
      type: 'mission',
      group,
      lane,
      baseY: y,
      z,
      active: true,
      magnetized: false,
      missionLabel: label,
    });
  }

  private updatePlayer(dt: number, elapsed: number): void {
    // 1. Smooth, snappy lane switching via linear interpolation (lerp)
    const desiredX = LANE_X[this.targetLane];
    const prevX = this.playerX;
    // Frame-rate independent lerp alpha so switching lanes glides briskly (~0.12s) at any FPS
    const laneLerpAlpha = 1 - Math.exp(-20 * dt);
    this.playerX = THREE.MathUtils.lerp(this.playerX, desiredX, laneLerpAlpha);
    if (Math.abs(desiredX - this.playerX) < 0.004) {
      this.playerX = desiredX;
    }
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
      this.playerY = THREE.MathUtils.lerp(this.playerY, 3.9, 1 - Math.exp(-6.5 * dt));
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
          // Physical landing squash & subtle camera dip
          this.squashScaleY = 0.68;
          this.squashScaleX = 1.32;
          this.squashScaleZ = 1.24;
          this.landingDip = 0.24;
          // Slightly larger radial dust puff at the runner's feet upon landing
          this.particles.spawnDustPuff(this.playerX, 0.08, 0, 22, 4.2, 0.5);
        }
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }
    if (this.landingDip > 0) {
      this.landingDip = THREE.MathUtils.damp(this.landingDip, 0, 14, dt);
    }

    // Apply position & expressive lane-switch leaning (resets cleanly to 0 in center / when settled)
    this.boy.root.position.set(this.playerX, 0, 0);
    this.boy.bodyGroup.position.y = this.playerY;

    const laneDelta = desiredX - this.playerX;
    const isSettledCenter = Math.abs(laneDelta) < 0.01 && this.targetLane === 1;
    const targetTiltZ = isSettledCenter
      ? 0
      : THREE.MathUtils.clamp(-laneDelta * 0.2 - lateralVel * 0.022, -0.44, 0.44);
    const targetYawY = isSettledCenter
      ? 0
      : THREE.MathUtils.clamp(-laneDelta * 0.14 - lateralVel * 0.012, -0.26, 0.26);
    this.boy.bodyGroup.rotation.z = THREE.MathUtils.lerp(
      this.boy.bodyGroup.rotation.z,
      targetTiltZ,
      1 - Math.exp(-16 * dt)
    );
    this.boy.bodyGroup.rotation.y = THREE.MathUtils.lerp(
      this.boy.bodyGroup.rotation.y,
      targetYawY,
      1 - Math.exp(-16 * dt)
    );

    // Squash & Stretch recovery (landing squash springs back smoothly to normal proportions)
    const isSlidingGrounded = this.slideTimer > 0 && this.isGrounded && this.jetpackTimer <= 0;
    const targetScaleX = isSlidingGrounded ? 1.16 : this.jetpackTimer > 0 ? 0.96 : 1.0;
    const targetScaleY = isSlidingGrounded ? 0.62 : this.jetpackTimer > 0 ? 1.06 : 1.0;
    const targetScaleZ = isSlidingGrounded ? 1.12 : this.jetpackTimer > 0 ? 0.96 : 1.0;
    const squashRate = isSlidingGrounded ? 18 : 11;
    this.squashScaleX = THREE.MathUtils.damp(this.squashScaleX, targetScaleX, squashRate, dt);
    this.squashScaleY = THREE.MathUtils.damp(this.squashScaleY, targetScaleY, squashRate, dt);
    this.squashScaleZ = THREE.MathUtils.damp(this.squashScaleZ, targetScaleZ, squashRate, dt);
    this.boy.bodyGroup.scale.set(this.squashScaleX, this.squashScaleY, this.squashScaleZ);

    // Dynamic Dark Oval Contact Shadow: stays planted on road, shrinks on jump, expands with landing squash
    const jumpBounce = this.isGrounded ? Math.abs(Math.cos(this.runCycle)) * 0.09 : 0;
    const effectiveHeight = this.playerY + jumpBounce;
    const heightFactor = THREE.MathUtils.clamp(1.0 - effectiveHeight * 0.22, 0.28, 1.0);
    const shadowOpacity = 0.94 * THREE.MathUtils.clamp(1 - effectiveHeight * 0.18, 0.26, 1.0);
    this.boy.shadowPlane.scale.set(heightFactor * this.squashScaleX, heightFactor * 1.15, 1);
    (this.boy.shadowPlane.material as THREE.MeshBasicMaterial).opacity = shadowOpacity;

    if (this.jetpackTimer > 0) {
      // Superman/Cupid flight lean forward
      this.boy.bodyGroup.rotation.x = THREE.MathUtils.damp(this.boy.bodyGroup.rotation.x, -0.38, 8, dt);
      this.boy.leftLegPivot.rotation.x = 0.32;
      this.boy.rightLegPivot.rotation.x = 0.18;
      if (this.boy.leftKneePivot) this.boy.leftKneePivot.rotation.x = -0.35;
      if (this.boy.rightKneePivot) this.boy.rightKneePivot.rotation.x = -0.52;
      this.boy.leftArmPivot.rotation.x = -0.32;
      this.boy.rightArmPivot.rotation.x = 0.68; // Holding love letter ahead!
      if (this.boy.leftElbowPivot) this.boy.leftElbowPivot.rotation.x = 0.55;
      if (this.boy.rightElbowPivot) this.boy.rightElbowPivot.rotation.x = 0.58;
      if (this.boy.hairBounceGroup) {
        this.boy.hairBounceGroup.position.y = Math.sin(elapsed * 16) * 0.014;
        this.boy.hairBounceGroup.rotation.x = -0.08 + Math.sin(elapsed * 16) * 0.04;
      }
    } else if (this.slideTimer > 0 && this.isGrounded) {
      // Low athletic slide/roll tuck
      this.boy.bodyGroup.rotation.x = THREE.MathUtils.damp(this.boy.bodyGroup.rotation.x, 0.72, 18, dt);
      this.boy.leftLegPivot.rotation.x = 0.52;
      this.boy.rightLegPivot.rotation.x = 0.85;
      if (this.boy.leftKneePivot) this.boy.leftKneePivot.rotation.x = -1.28;
      if (this.boy.rightKneePivot) this.boy.rightKneePivot.rotation.x = -0.22;
      this.boy.leftArmPivot.rotation.x = 0.45;
      this.boy.rightArmPivot.rotation.x = 0.52;
      if (this.boy.leftElbowPivot) this.boy.leftElbowPivot.rotation.x = 0.85;
      if (this.boy.rightElbowPivot) this.boy.rightElbowPivot.rotation.x = 0.75;
      if (this.boy.hairBounceGroup) {
        this.boy.hairBounceGroup.position.y = 0.015;
        this.boy.hairBounceGroup.rotation.x = -0.12;
      }
    } else {
      // Normal 3D sprint stride with bending knees, swinging elbows & bouncing anime hair
      this.boy.bodyGroup.rotation.x = THREE.MathUtils.damp(this.boy.bodyGroup.rotation.x, -0.1, 12, dt);

      this.runCycle += dt * (this.speed * 0.68);
      const stride = Math.sin(this.runCycle);
      const cosPhase = Math.cos(this.runCycle);
      const bounce = this.isGrounded ? Math.abs(cosPhase) * 0.09 : 0;

      this.boy.bodyGroup.position.y = this.playerY + bounce;

      if (this.isGrounded) {
        this.boy.leftLegPivot.rotation.x = stride * 0.94;
        this.boy.rightLegPivot.rotation.x = -stride * 0.94;
        if (this.boy.leftKneePivot) {
          this.boy.leftKneePivot.rotation.x = -0.18 - Math.max(0, cosPhase) * 1.04;
        }
        if (this.boy.rightKneePivot) {
          this.boy.rightKneePivot.rotation.x = -0.18 - Math.max(0, -cosPhase) * 1.04;
        }
        this.boy.leftArmPivot.rotation.x = -stride * 0.82;
        this.boy.rightArmPivot.rotation.x = 0.32 + stride * 0.28;
        if (this.boy.leftElbowPivot) {
          this.boy.leftElbowPivot.rotation.x = 0.85 + Math.max(0, -stride) * 0.36;
        }
        if (this.boy.rightElbowPivot) {
          this.boy.rightElbowPivot.rotation.x = 0.74 + Math.max(0, stride) * 0.2;
        }
        if (this.boy.hairBounceGroup) {
          this.boy.hairBounceGroup.position.y = Math.sin(this.runCycle * 2 - 0.55) * 0.02;
          this.boy.hairBounceGroup.rotation.x = -0.03 + Math.sin(this.runCycle * 2 - 0.65) * 0.075;
        }
      } else {
        // Expressive mid-air jump stride with tucked back knee
        this.boy.leftLegPivot.rotation.x = 0.78;
        this.boy.rightLegPivot.rotation.x = -0.42;
        if (this.boy.leftKneePivot) this.boy.leftKneePivot.rotation.x = -0.92;
        if (this.boy.rightKneePivot) this.boy.rightKneePivot.rotation.x = -1.16;
        this.boy.leftArmPivot.rotation.x = -0.45;
        this.boy.rightArmPivot.rotation.x = 0.52;
        if (this.boy.leftElbowPivot) this.boy.leftElbowPivot.rotation.x = 0.82;
        if (this.boy.rightElbowPivot) this.boy.rightElbowPivot.rotation.x = 0.72;
        if (this.boy.hairBounceGroup) {
          const airHair = THREE.MathUtils.clamp(-this.playerVy * 0.0024, -0.018, 0.032);
          this.boy.hairBounceGroup.position.y = airHair;
          this.boy.hairBounceGroup.rotation.x = airHair * 2.4;
        }
      }
      this.boy.headGroup.rotation.y = Math.sin(elapsed * 2.5) * 0.04;
    }
  }

  private updateGirl(dt: number, elapsed: number): void {
    const storyProgress =
      this.gameMode === 'story' && this.activeLevel
        ? Math.min(1, this.distance / this.activeLevel.targetDistance)
        : this.heartMeter / 100;

    if (this.gameMode === 'story' && storyProgress >= 0.84) {
      this.girlLaneTarget = this.targetLane;
    } else {
      this.girlLaneTimer -= dt;
      if (this.girlLaneTimer <= 0) {
        this.girlLaneTimer = 1.6 + Math.random() * 1.6;
        this.girlLaneTarget = Math.floor(Math.random() * 3);
      }
    }

    this.girlX = THREE.MathUtils.damp(this.girlX, LANE_X[this.girlLaneTarget], 4.5, dt);
    // In Story mode, she closes in all the way to z = -2.4 as distance approaches targetDistance
    const targetZ =
      this.gameMode === 'story'
        ? -32 + storyProgress * 29.6
        : -34 + storyProgress * 22;
    const currentZ = THREE.MathUtils.damp(this.girl.root.position.z, targetZ, 3, dt);
    this.girl.root.position.set(this.girlX, 0, currentZ);
    this.girl.root.scale.setScalar(this.computeDepthScale(currentZ));

    const gCycle = elapsed * 11.5;
    const gStride = Math.sin(gCycle);
    const gCos = Math.cos(gCycle);
    const gBounce = Math.abs(gCos) * 0.08;
    this.girl.bodyGroup.position.y = gBounce;
    this.girl.leftLegPivot.rotation.x = gStride * 0.84;
    this.girl.rightLegPivot.rotation.x = -gStride * 0.84;
    if (this.girl.leftKneePivot) {
      this.girl.leftKneePivot.rotation.x = -0.16 - Math.max(0, gCos) * 0.96;
    }
    if (this.girl.rightKneePivot) {
      this.girl.rightKneePivot.rotation.x = -0.16 - Math.max(0, -gCos) * 0.96;
    }
    this.girl.leftArmPivot.rotation.x = -gStride * 0.72;
    this.girl.rightArmPivot.rotation.x = gStride * 0.72;
    if (this.girl.leftElbowPivot) {
      this.girl.leftElbowPivot.rotation.x = 0.72 + Math.max(0, -gStride) * 0.34;
    }
    if (this.girl.rightElbowPivot) {
      this.girl.rightElbowPivot.rotation.x = 0.72 + Math.max(0, gStride) * 0.34;
    }
    if (this.girl.hairBounceGroup) {
      this.girl.hairBounceGroup.position.y = Math.sin(gCycle * 2 - 0.5) * 0.018;
      this.girl.hairBounceGroup.rotation.x = -0.02 + Math.sin(gCycle * 2 - 0.6) * 0.065;
    }
    if (this.girl.ponytail) {
      this.girl.ponytail.rotation.z = Math.sin(gCycle) * 0.24;
      this.girl.ponytail.rotation.x = 0.32 + Math.sin(gCycle * 2 - 0.4) * 0.14;
    }
    if (this.girlMissionProp && this.girl.missionPropSlot?.visible) {
      this.girlMissionProp.rotation.y = elapsed * 2.6;
      this.girlMissionProp.position.y = Math.sin(elapsed * 4.0) * 0.1;
    }
  }

  private updateWeather(dt: number): void {
    const weather = this.activeLevel?.weather ?? 'none';
    this.weatherAccumulator += dt;

    if (this.timeOfDay === 'sunset' && (weather === 'none' || weather === 'petals')) {
      // Anime Sunset: heavy romantic sakura petal shower drifting across the skyline
      if (this.weatherAccumulator > 0.055) {
        this.weatherAccumulator = 0;
        this.particles.spawnBurst(
          (Math.random() - 0.5) * 16,
          6.4 + Math.random() * 1.8,
          -4 - Math.random() * 20,
          3,
          1.0,
          0.54,
          0.76,
          1.6,
          1.75
        );
      }
      return;
    }

    if (weather === 'none') {
      // Subtle cherry blossom petals drifting in Day / Neon Night
      if (this.weatherAccumulator > 0.22) {
        this.weatherAccumulator = 0;
        this.particles.spawnBurst(
          (Math.random() - 0.5) * 14,
          6.4 + Math.random() * 1.4,
          -5 - Math.random() * 18,
          1,
          1.0,
          0.62,
          0.8,
          1.15,
          1.65
        );
      }
      return;
    }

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

    const reachedTargetDist =
      this.gameMode === 'story' &&
      this.activeLevel &&
      this.distance >= this.activeLevel.targetDistance;
    const caughtGirlAtFinish =
      this.gameMode === 'story' &&
      this.activeLevel &&
      this.distance >= this.activeLevel.targetDistance * 0.96 &&
      Math.abs(this.girl.root.position.z) < 3.2 &&
      Math.abs(this.playerX - this.girlX) < 1.65;

    if ((reachedTargetDist || caughtGirlAtFinish) && this.activeLevel) {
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

    // Night mode high-speed white streak particles along road shoulders
    if (this.isNightMode && this.phase === 'playing') {
      this.speedStreakAccumulator += dt;
      if (this.speedStreakAccumulator > 0.045) {
        this.speedStreakAccumulator = 0;
        const side = Math.random() < 0.5 ? -1 : 1;
        this.particles.spawnBurst(
          side * (4.1 + Math.random() * 1.1),
          0.35 + Math.random() * 2.4,
          -24 - Math.random() * 18,
          1,
          1.0,
          1.0,
          1.0,
          1.2,
          0.42
        );
      }
    }

    if (this.crashFlash > 0) {
      this.crashFlash = Math.max(0, this.crashFlash - dt * 2.2);
    }

    if (this.goldFlash > 0) {
      this.goldFlash = Math.max(0, this.goldFlash - dt * 3.1);
    }

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
      this.boy.bodyGroup.visible =
        this.invulnerableTimer <= 0 || Math.floor(elapsed * 18) % 2 === 0;
    } else {
      this.boy.bodyGroup.visible = true;
    }

    if (this.introBubbleTimer > 0) {
      this.introBubbleTimer -= dt;
      if (this.introBubbleTimer <= 0) {
        this.introBubble = null;
      }
    }

    // Recycle foreground track chunks infinitely (1.0x speed)
    this.advanceTrackScrolling(dz);

    // Spawn new procedural waves ahead
    this.spawnAccumulator += dz;
    const waveGap = Math.max(15.5, 22 - (this.speed - BASE_SPEED) * 0.22);
    if (this.spawnAccumulator >= waveGap) {
      this.spawnAccumulator = 0;

      const hasActiveMissionOnTrack = this.collectibles.some(
        (c) => c.type === 'mission' && c.active
      );
      const shouldSpawnMission =
        this.gameMode === 'story' &&
        this.activeLevel &&
        !this.missionCollected &&
        !hasActiveMissionOnTrack &&
        this.distance < this.activeLevel.targetDistance - 24 &&
        (this.missionSpawnedCount === 0 || this.distance - this.lastMissionSpawnDist >= 52);

      if (shouldSpawnMission && this.activeLevel) {
        this.missionSpawnedCount += 1;
        this.lastMissionSpawnDist = this.distance;
        const missionLane = 1;
        this.spawnMissionItem(missionLane, 1.48, -108, this.activeLevel.ending.prop);
      } else if (this.jetpackTimer > 0.6) {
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
      obs.group.scale.setScalar(this.computeDepthScale(obs.z));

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

      // Collision check (skipped if flying high on Jetpack or recovering from Extra Life)
      if (obs.active && this.jetpackTimer <= 0 && this.invulnerableTimer <= 0) {
        const obsX = LANE_X[obs.lane];
        const overlapX = Math.abs(this.playerX - obsX) < playerHalfW + obs.width * 0.42;
        const overlapZ = Math.abs(obs.z) < playerHalfD + obs.halfDepth;
        const overlapY = playerMaxY > obs.minY + 0.08 && playerMinY < obs.maxY - 0.08;

        if (overlapX && overlapZ && overlapY) {
          if (this.extraLivesRemaining > 0) {
            this.consumeExtraLife(obs);
          } else {
            this.triggerCrash();
            return;
          }
        }
      }
    }

    // Update Collectibles & check pickups / magnet pull + pulsing glow
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const col = this.collectibles[i];
      col.z += dz;

      // Spin & gentle float + dynamic distance scale + subtle pulsing dopamine glow
      col.group.rotation.y = elapsed * 2.8 + col.id * 0.4;
      const bobY = col.baseY + Math.sin(elapsed * 4.2 + col.id) * 0.14;
      const depthScale =
        col.type === 'mission'
          ? Math.max(0.78, this.computeDepthScale(col.z)) * 1.32
          : this.computeDepthScale(col.z);
      col.group.scale.setScalar(depthScale);

      const pulse = 1 + Math.sin(elapsed * 5.6 + col.id) * 0.18;
      const auraSprite = col.group.userData.auraSprite as THREE.Sprite | undefined;
      if (auraSprite) {
        const baseScale = Number(col.group.userData.baseAuraScale) || 1.95;
        auraSprite.scale.set(baseScale * pulse, baseScale * pulse, 1);
      }
      const outerGlow = col.group.userData.outerGlow as THREE.Mesh | undefined;
      if (outerGlow) {
        outerGlow.scale.setScalar(0.95 + (pulse - 1) * 1.15);
      }
      const missionRing = col.group.userData.missionRing as THREE.Mesh | undefined;
      if (missionRing) {
        missionRing.rotation.z = elapsed * 3.4;
      }
      const outerContrastRing = col.group.userData.outerContrastRing as THREE.Mesh | undefined;
      if (outerContrastRing) {
        outerContrastRing.rotation.x = elapsed * 2.2;
      }
      const missionBeam = col.group.userData.missionBeam as THREE.Mesh | undefined;
      if (missionBeam) {
        (missionBeam.material as THREE.MeshBasicMaterial).opacity =
          0.22 + Math.sin(elapsed * 6 + col.id) * 0.08;
      }

      // Love Magnet attraction (plus generous close-range assist for mission items)
      if (this.magnetTimer > 0 && (col.type === 'heart' || col.type === 'mission')) {
        const dx = this.playerX - col.group.position.x;
        const dy = this.playerY + 1.0 - col.group.position.y;
        const dzDist = 0 - col.z;
        const distSq = dx * dx + dy * dy + dzDist * dzDist;
        if (distSq < 225) {
          col.magnetized = true;
        }
      } else if (col.type === 'mission') {
        const dx = this.playerX - col.group.position.x;
        const dy = this.playerY + 1.15 - col.group.position.y;
        const dzDist = 0 - col.z;
        if (dx * dx + dy * dy + dzDist * dzDist < 18) {
          col.magnetized = true;
        }
      }

      if (col.magnetized) {
        col.group.position.x = THREE.MathUtils.damp(col.group.position.x, this.playerX, 15, dt);
        col.group.position.y = THREE.MathUtils.damp(col.group.position.y, this.playerY + 1.15, 15, dt);
        col.z = THREE.MathUtils.damp(col.z, 0, 15, dt);
        col.group.position.z = col.z;
      } else {
        col.group.position.y = bobY;
        col.group.position.z = col.z;
      }

      const groundPad = col.group.userData.groundPad as THREE.Mesh | undefined;
      if (groundPad) {
        groundPad.position.y = (0.04 - col.group.position.y) / Math.max(0.4, depthScale);
      }

      if (col.z > 14) {
        this.scene.remove(col.group);
        this.collectibles.splice(i, 1);
        continue;
      }

      // Pickup distance check (with vertical column match for Mission Items so jumping/jetpacking collects cleanly)
      const pdx = col.group.position.x - this.playerX;
      const pdy = col.group.position.y - (this.playerY + 0.95);
      const pdz = col.z;
      const isMissionColumnHit =
        col.type === 'mission' &&
        Math.abs(pdx) < 1.65 &&
        Math.abs(pdz) < 2.2 &&
        Math.abs(pdy) < 3.8;
      const pickupThresholdSq = col.type === 'mission' ? 3.6 : 1.55;
      if (isMissionColumnHit || pdx * pdx + pdy * pdy + pdz * pdz < pickupThresholdSq) {
        this.collectItem(col);
        this.scene.remove(col.group);
        this.collectibles.splice(i, 1);
      }
    }
  }

  private advanceTrackScrolling(dz: number): void {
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

    // Parallax Mid Skyline Layer (0.32x speed for depth illusion)
    let minMidZ = Infinity;
    for (const chunk of this.parallaxMidChunks) {
      chunk.z += dz * 0.32;
      if (chunk.z < minMidZ) minMidZ = chunk.z;
    }
    for (const chunk of this.parallaxMidChunks) {
      if (chunk.z > PARALLAX_MID_LENGTH * 1.4) {
        chunk.z = minMidZ - PARALLAX_MID_LENGTH;
        minMidZ = chunk.z;
      }
      chunk.group.position.z = chunk.z;
    }

    // Parallax Far Horizon Layer (0.08x speed so distant towers drift very slowly)
    let minFarZ = Infinity;
    for (const chunk of this.parallaxFarChunks) {
      chunk.z += dz * 0.08;
      if (chunk.z < minFarZ) minFarZ = chunk.z;
    }
    for (const chunk of this.parallaxFarChunks) {
      if (chunk.z > PARALLAX_FAR_LENGTH * 1.4) {
        chunk.z = minFarZ - PARALLAX_FAR_LENGTH;
        minFarZ = chunk.z;
      }
      chunk.group.position.z = chunk.z;
    }
  }

  private collectItem(col: CollectibleEntity): void {
    this.pickupSeq += 1;

    if (col.type === 'heart') {
      this.goldFlash = 1.0;
      this.hearts += 1;
      this.runCoins += 1;
      this.globalCoins += 1;
      saveCoinBalance(this.globalCoins);
      this.score += 25 * this.multiplier;
      this.heartMeter += 20;
      this.sound.playHeartPickup();

      // Dopamine reward explosion: radiant Gold particles + Love Magenta sparkles
      const cx = col.group.position.x;
      const cy = col.group.position.y;
      const cz = col.z;
      this.particles.spawnBurst(cx, cy, cz, 18, 1.0, 0.85, 0.08, 6.4, 0.48);
      this.particles.spawnBurst(cx, cy, cz, 12, 1.0, 0.05, 0.65, 5.4, 0.45);

      // Combo Multiplier: every 5 hearts without crashing increases multiplier (x1 -> x2 -> x3 ... up to x10)
      if (this.heartMeter >= 100) {
        this.heartMeter = 0;
        this.multiplier = Math.min(10, this.multiplier + 1);
        this.comboSeq += 1;
        this.goldFlash = 1.0;
        this.score += 250;
        this.surgeBanner = `Combo x${this.multiplier}!`;
        this.surgeBannerTimer = 2.2;
        this.sound.playHeartSurge();
        this.particles.spawnBurst(this.playerX, this.playerY + 1.5, 0, 26, 1.0, 0.84, 0.08, 6.8, 0.78);
        this.particles.spawnBurst(this.playerX, this.playerY + 1.5, 0, 16, 1.0, 0.05, 0.65, 6.2, 0.72);
      }
      this.emitHud();
    } else if (col.type === 'magnet') {
      const duration = this.upgrades.magnetBoost ? MAGNET_DURATION + 3.5 : MAGNET_DURATION;
      this.magnetTimer = duration;
      this.score += 75 * this.multiplier;
      this.powerupSlowMoTimer = 0.5;
      this.cyanFlash = 1.0;
      this.rimLight.color.setHex(0x22d3ee);
      this.rimLight.intensity = 2.8;
      this.sound.playPowerUp();
      this.particles.spawnBurst(col.group.position.x, col.group.position.y, col.z, 26, 0.15, 0.92, 1.0, 6.0, 0.65);
      this.particles.spawnBurst(col.group.position.x, col.group.position.y, col.z, 14, 1.0, 0.85, 0.12, 5.4, 0.5);
      this.emitHud();
    } else if (col.type === 'jetpack') {
      this.jetpackTimer = JETPACK_DURATION;
      this.score += 100 * this.multiplier;
      this.powerupSlowMoTimer = 0.5;
      this.cyanFlash = 1.0;
      this.rimLight.color.setHex(0x22d3ee);
      this.rimLight.intensity = 2.8;
      this.sound.playPowerUp();
      this.particles.spawnBurst(col.group.position.x, col.group.position.y, col.z, 26, 0.15, 0.92, 1.0, 6.2, 0.65);
      this.particles.spawnBurst(col.group.position.x, col.group.position.y, col.z, 16, 1.0, 0.84, 0.12, 5.6, 0.55);
      this.emitHud();
    } else if (col.type === 'mission') {
      this.missionCollected = true;
      if (this.girl.missionPropSlot) {
        this.girl.missionPropSlot.visible = false;
      }
      this.goldFlash = 1.0;
      this.score += 300 * this.multiplier;
      this.runCoins += 5;
      this.globalCoins += 5;
      saveCoinBalance(this.globalCoins);
      this.surgeBanner = `Found: ${col.missionLabel ?? 'Mission Gift'}!`;
      this.surgeBannerTimer = 2.4;
      this.sound.playHeartSurge();
      const mx = col.group.position.x;
      const my = col.group.position.y;
      const mz = col.z;
      this.particles.spawnBurst(mx, my, mz, 26, 1.0, 0.85, 0.1, 6.8, 0.68);
      this.particles.spawnBurst(mx, my, mz, 18, 0.2, 0.92, 1.0, 6.4, 0.65);
      this.particles.spawnBurst(mx, my, mz, 16, 1.0, 0.1, 0.65, 5.8, 0.6);
      this.emitHud();
    }
  }

  private consumeExtraLife(obs: ObstacleEntity): void {
    obs.active = false;
    this.extraLivesRemaining = Math.max(0, this.extraLivesRemaining - 1);
    this.invulnerableTimer = 2.0;
    this.camShake = 0.58;
    this.crashFlash = 0.48;
    this.surgeBanner = 'Extra Life Saved You!';
    this.surgeBannerTimer = 2.1;
    this.sound.playCrash();
    this.particles.spawnBurst(this.playerX, this.playerY + 1.1, 0, 30, 0.35, 0.85, 1.0, 6.2, 0.7);
    this.emitHud();
  }

  private triggerLevelComplete(): void {
    this.phase = 'levelcomplete';
    this.cutsceneElapsed = 0;
    this.cutsceneParticleTimer = 0;
    this.invulnerableTimer = 0;
    this.boy.root.visible = true;
    this.boy.bodyGroup.visible = true;
    this.introBubble = null;
    this.introBubbleTimer = 0;
    this.clearDynamicEntities();
    if (this.girl.missionPropSlot) {
      this.girl.missionPropSlot.visible = false;
    }
    this.boy.jetpackGroup!.visible = false;
    this.boy.magnetAura!.visible = false;
    if (this.boy.letterProp) this.boy.letterProp.visible = false;
    if (this.boy.roseProp) this.boy.roseProp.visible = false;
    if (this.boy.ringBoxProp) this.boy.ringBoxProp.visible = false;

    // Reaching the girl completes the chapter mission and awards the item bonus if not yet picked up
    if (this.gameMode === 'story' && this.activeLevel) {
      if (!this.missionCollected) {
        this.missionCollected = true;
        this.score += 300 * this.multiplier;
        this.runCoins += 5;
        this.globalCoins += 5;
        saveCoinBalance(this.globalCoins);
      }
      const prop = this.activeLevel.ending.prop;
      const usesBoyHandProp = ['rose', 'roses', 'bouquet', 'ring_no', 'ring_no2', 'wedding'].includes(prop);
      this.setCutsceneMissionProp(usesBoyHandProp ? null : prop);
    }

    this.boy.bodyGroup.scale.set(1, 1, 1);
    this.boy.bodyGroup.rotation.set(0, 0, 0);
    this.boy.bodyGroup.position.y = 0;
    this.squashScaleX = 1;
    this.squashScaleY = 1;
    this.squashScaleZ = 1;
    this.landingDip = 0;
    this.boy.shadowPlane.scale.set(1, 1.15, 1);
    (this.boy.shadowPlane.material as THREE.MeshBasicMaterial).opacity = 0.92;
    this.boy.headGroup.rotation.set(0, 0, 0);
    this.girl.headGroup.rotation.set(0, 0, 0);
    if (this.boy.hairBounceGroup) {
      this.boy.hairBounceGroup.position.set(0, 0, 0);
      this.boy.hairBounceGroup.rotation.set(0, 0, 0);
    }
    if (this.girl.hairBounceGroup) {
      this.girl.hairBounceGroup.position.set(0, 0, 0);
      this.girl.hairBounceGroup.rotation.set(0, 0, 0);
    }
    if (this.boy.leftKneePivot) this.boy.leftKneePivot.rotation.set(0, 0, 0);
    if (this.boy.rightKneePivot) this.boy.rightKneePivot.rotation.set(0, 0, 0);
    if (this.boy.leftElbowPivot) this.boy.leftElbowPivot.rotation.set(0, 0, 0);
    if (this.boy.rightElbowPivot) this.boy.rightElbowPivot.rotation.set(0, 0, 0);
    if (this.girl.leftKneePivot) this.girl.leftKneePivot.rotation.set(0, 0, 0);
    if (this.girl.rightKneePivot) this.girl.rightKneePivot.rotation.set(0, 0, 0);
    if (this.girl.leftElbowPivot) this.girl.leftElbowPivot.rotation.set(0, 0, 0);
    if (this.girl.rightElbowPivot) this.girl.rightElbowPivot.rotation.set(0, 0, 0);
    if (this.girl.ponytail) this.girl.ponytail.rotation.set(0.28, 0, 0);

    // Boy starts a few steps away so we see him naturally approach her in 3D
    this.boy.root.position.set(-2.35, 0, -2);
    this.boy.root.rotation.y = -Math.PI / 2;
    this.boy.root.scale.setScalar(1.0);
    this.girl.root.position.set(0.72, 0, -2);
    this.girl.root.rotation.y = 0;
    this.girl.root.scale.setScalar(1.0);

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
    // Enter a brief crashing beat first so heavy camera shake + dark red vignette flash play before Game Over
    this.phase = 'crashing';
    this.crashTimer = 0.62;
    this.crashFlash = 1.0;
    this.goldFlash = 0;
    this.cyanFlash = 0;
    this.powerupSlowMoTimer = 0;
    this.invulnerableTimer = 0;
    this.boy.bodyGroup.visible = true;
    this.syncBoyVisibility();
    // Reset combo multiplier & heart meter upon crashing
    this.multiplier = 1;
    this.heartMeter = 0;
    this.introBubble = null;
    this.introBubbleTimer = 0;
    this.camShake = 1.65;
    this.sound.playCrash();
    this.particles.spawnBurst(this.playerX, this.playerY + 1.0, 0, 42, 1.0, 0.1, 0.2, 7.0, 0.8);
    this.emitHud();
  }

  private finalizeGameOver(): void {
    this.phase = 'gameover';
    this.crashFlash = 0;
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
    const speedRatio = THREE.MathUtils.clamp(
      (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED),
      0,
      1
    );

    const laneTilt = (1 - this.targetLane) * (this.cameraView === 'first-person' ? 0.038 : 0.045);
    const transitionSway = (LANE_X[this.targetLane] - this.playerX) * -0.012;
    const targetRoll = laneTilt + transitionSway;
    this.camRoll = THREE.MathUtils.lerp(this.camRoll, targetRoll, 1 - Math.exp(-10 * dt));

    let shakeX = 0;
    let shakeY = 0;
    let shakeRoll = 0;
    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 2.1);
      shakeX = (Math.random() - 0.5) * this.camShake * 1.45;
      shakeY = (Math.random() - 0.5) * this.camShake * 1.35;
      shakeRoll = (Math.random() - 0.5) * this.camShake * 0.085;
    }

    if (this.cameraView === 'first-person') {
      // First-Person POV: sit right at the character's eye level with snappy lane tracking, sprint bob & landing dip
      const slideOffset = this.slideTimer > 0 && this.isGrounded ? -0.72 : 0;
      const headBob =
        this.phase === 'playing' && this.isGrounded && this.slideTimer <= 0
          ? Math.sin(this.runCycle * 2) * 0.045
          : 0;
      const eyeY = 1.66 + this.playerY + slideOffset + headBob - this.landingDip;

      this.camera.position.x = THREE.MathUtils.lerp(
        this.camera.position.x,
        this.playerX,
        1 - Math.exp(-22 * dt)
      );
      this.camera.position.y = THREE.MathUtils.lerp(
        this.camera.position.y,
        eyeY,
        1 - Math.exp(-18 * dt)
      );
      this.camera.position.z = THREE.MathUtils.lerp(
        this.camera.position.z,
        -0.18,
        1 - Math.exp(-14 * dt)
      );

      const desiredFov = 78 + speedRatio * 10 + (this.jetpackTimer > 0 ? 6 : 0);
      if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, 1 - Math.exp(-6 * dt));
        this.camera.updateProjectionMatrix();
      }

      this.camera.position.x += shakeX * 0.72;
      this.camera.position.y += shakeY * 0.72;
      this.camera.lookAt(this.playerX * 0.96, eyeY - 0.14, -44);
      this.camera.rotation.z += this.camRoll + shakeRoll;
      return;
    }

    // Third-Person View: pulled back slightly so the player's back and running stride stay clearly framed
    const targetCamX = this.playerX * 0.52;
    const targetCamY = 3.75 + this.playerY * 0.55 - this.landingDip * 0.4;
    const targetCamZ = this.jetpackTimer > 0 ? 8.4 : 7.15;

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetCamX, 1 - Math.exp(-8 * dt));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetCamY, 1 - Math.exp(-6.5 * dt));
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetCamZ, 1 - Math.exp(-5.5 * dt));

    if (this.playIntroTimer > 0) {
      const introProgress = 1 - this.playIntroTimer;
      const easedIntro = 1 - Math.pow(1 - introProgress, 3);
      this.camera.position.x = THREE.MathUtils.lerp(this.menuCamPos.x, targetCamX, easedIntro);
      this.camera.position.y = THREE.MathUtils.lerp(this.menuCamPos.y, targetCamY, easedIntro);
      this.camera.position.z = THREE.MathUtils.lerp(this.menuCamPos.z, targetCamZ, easedIntro);
    }

    const desiredFov = 70 + speedRatio * 9 + (this.jetpackTimer > 0 ? 7 : 0);
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;
    this.camera.lookAt(this.playerX * 0.25, 1.82 + this.playerY * 0.35, -34);
    this.camera.rotation.z += this.camRoll + shakeRoll;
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
      runDuration: Number(this.runDuration.toFixed(2)),
      hearts: this.hearts,
      runCoins: this.runCoins,
      globalCoins: this.globalCoins,
      extraLives: this.extraLivesRemaining,
      multiplier: this.multiplier,
      heartMeter: meter,
      magnetRemaining: Number(this.magnetTimer.toFixed(1)),
      jetpackRemaining: Number(this.jetpackTimer.toFixed(1)),
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      speedKmh: Math.round(this.speed * jetpackMult * 1.8),
      surgeBanner: this.surgeBanner,
      introBubble: this.introBubble,
      cutsceneTime: Number(this.cutsceneElapsed.toFixed(2)),
      crashFlash: Number(this.crashFlash.toFixed(2)),
      goldFlash: Number(this.goldFlash.toFixed(2)),
      cyanFlash: Number(this.cyanFlash.toFixed(2)),
      envFade: Number(this.envFade.toFixed(2)),
      playFade: Number(this.playFade.toFixed(2)),
      pickupSeq: this.pickupSeq,
      comboSeq: this.comboSeq,
      missionItemLabel: this.missionItemLabel,
      missionCollected: this.missionCollected,
      timeOfDay: this.timeOfDay,
      cameraView: this.cameraView,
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

      this.updateThemeBlend(dt);
      if (this.envFade > 0) {
        this.envFade = Math.max(0, this.envFade - dt * 1.55);
      }
      if (this.playFade > 0) {
        this.playFade = Math.max(0, this.playFade - dt * 1.0);
      }
      if (this.playIntroTimer > 0) {
        this.playIntroTimer = Math.max(0, this.playIntroTimer - dt);
      }
      if (this.cyanFlash > 0) {
        this.cyanFlash = Math.max(0, this.cyanFlash - dt * 2.1);
      }

      if (this.phase === 'playing') {
        let worldDt = dt;
        if (this.powerupSlowMoTimer > 0) {
          this.powerupSlowMoTimer = Math.max(0, this.powerupSlowMoTimer - dt);
          const easeBack = 1 - this.powerupSlowMoTimer / 0.5;
          worldDt = dt * THREE.MathUtils.lerp(0.36, 0.88, easeBack * easeBack);
        }

        this.runDuration += dt;
        this.updatePlayer(dt, elapsed);
        this.updateGirl(worldDt, elapsed);
        this.updateWorld(worldDt, elapsed);
        this.updateWeather(dt);
        this.particles.update(worldDt, this.speed);
        this.updateCamera(dt);

        this.hudEmitAccumulator += dt;
        if (
          this.hudEmitAccumulator >= 0.06 ||
          this.cyanFlash > 0 ||
          this.envFade > 0 ||
          this.playFade > 0
        ) {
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
        if (this.cutsceneMissionProp) {
          this.cutsceneMissionProp.visible = t >= 1.1;
          this.cutsceneMissionProp.rotation.y = elapsed * 2.1;
          this.cutsceneMissionProp.position.y = 1.48 + Math.sin(elapsed * 3.2) * 0.08;
        }

        if (isApproaching) {
          const walkCycle = t * 10.5;
          const walkStride = Math.sin(walkCycle);
          const walkCos = Math.cos(walkCycle);
          this.boy.leftLegPivot.rotation.x = walkStride * 0.58;
          this.boy.rightLegPivot.rotation.x = -walkStride * 0.58;
          if (this.boy.leftKneePivot) {
            this.boy.leftKneePivot.rotation.x = -0.14 - Math.max(0, walkCos) * 0.62;
          }
          if (this.boy.rightKneePivot) {
            this.boy.rightKneePivot.rotation.x = -0.14 - Math.max(0, -walkCos) * 0.62;
          }
          this.boy.bodyGroup.position.y = Math.abs(walkCos) * 0.05;
          this.boy.rightArmPivot.rotation.x = 0.42;
          this.boy.leftArmPivot.rotation.x = -walkStride * 0.45;
          if (this.boy.leftElbowPivot) this.boy.leftElbowPivot.rotation.x = 0.52;
          if (this.boy.rightElbowPivot) this.boy.rightElbowPivot.rotation.x = 0.58;
          if (this.boy.hairBounceGroup) {
            this.boy.hairBounceGroup.position.y = Math.sin(walkCycle * 2 - 0.4) * 0.014;
            this.boy.hairBounceGroup.rotation.x = Math.sin(walkCycle * 2 - 0.5) * 0.04;
          }
        } else {
          const targetHipL = showRingNow ? -0.24 : 0;
          const targetHipR = showRingNow ? 1.24 : 0;
          const targetKneeL = showRingNow ? -1.28 : 0;
          const targetKneeR = showRingNow ? -1.24 : 0;
          const targetBodyY = showRingNow ? -0.36 : Math.abs(Math.sin(elapsed * 2.2)) * 0.025;
          const targetArmR = showRingNow ? 0.72 : showRoseNow ? 0.68 : 0.42;
          const targetElbowR = showRingNow ? 0.64 : showRoseNow ? 0.62 : 0.46;

          this.boy.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.boy.leftLegPivot.rotation.x, targetHipL, 7, dt);
          this.boy.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.boy.rightLegPivot.rotation.x, targetHipR, 7, dt);
          if (this.boy.leftKneePivot) {
            this.boy.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.boy.leftKneePivot.rotation.x, targetKneeL, 7, dt);
          }
          if (this.boy.rightKneePivot) {
            this.boy.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.boy.rightKneePivot.rotation.x, targetKneeR, 7, dt);
          }
          this.boy.bodyGroup.position.y = THREE.MathUtils.damp(this.boy.bodyGroup.position.y, targetBodyY, 7, dt);
          this.boy.rightArmPivot.rotation.x = THREE.MathUtils.damp(
            this.boy.rightArmPivot.rotation.x,
            targetArmR + Math.sin(elapsed * 2) * 0.05,
            6,
            dt
          );
          if (this.boy.rightElbowPivot) {
            this.boy.rightElbowPivot.rotation.x = THREE.MathUtils.damp(
              this.boy.rightElbowPivot.rotation.x,
              targetElbowR,
              6,
              dt
            );
          }
          this.boy.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.boy.leftArmPivot.rotation.x, 0.18, 6, dt);
          if (this.boy.leftElbowPivot) {
            this.boy.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.boy.leftElbowPivot.rotation.x, 0.45, 6, dt);
          }
          if (this.boy.hairBounceGroup) {
            this.boy.hairBounceGroup.position.y = THREE.MathUtils.damp(this.boy.hairBounceGroup.position.y, 0, 7, dt);
            this.boy.hairBounceGroup.rotation.x = THREE.MathUtils.damp(this.boy.hairBounceGroup.rotation.x, 0, 7, dt);
          }
        }

        // 3. Girl's emotional reaction animations
        this.girl.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftLegPivot.rotation.x, 0, 8, dt);
        this.girl.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightLegPivot.rotation.x, 0, 8, dt);
        if (this.girl.leftKneePivot) {
          this.girl.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.girl.leftKneePivot.rotation.x, 0, 8, dt);
        }
        if (this.girl.rightKneePivot) {
          this.girl.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.girl.rightKneePivot.rotation.x, 0, 8, dt);
        }

        if (isFinale && t >= 5.6) {
          // Joyful acceptance celebration!
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.14;
          this.girl.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftArmPivot.rotation.x, 0.92 + Math.sin(elapsed * 5) * 0.15, 7, dt);
          this.girl.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightArmPivot.rotation.x, 0.92 - Math.sin(elapsed * 5) * 0.15, 7, dt);
          if (this.girl.leftElbowPivot) {
            this.girl.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftElbowPivot.rotation.x, 0.88, 7, dt);
          }
          if (this.girl.rightElbowPivot) {
            this.girl.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightElbowPivot.rotation.x, 0.88, 7, dt);
          }
          if (this.girl.hairBounceGroup) {
            this.girl.hairBounceGroup.position.y = Math.sin(elapsed * 13) * 0.016;
          }
          if (this.girl.ponytail) {
            this.girl.ponytail.rotation.z = Math.sin(elapsed * 6.5) * 0.18;
          }
          this.girl.headGroup.rotation.z = Math.sin(elapsed * 4) * 0.08;
        } else if (isRefusal && t >= 2.6) {
          // Gentle compassionate head shake & hand to heart
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 2.0)) * 0.02;
          this.girl.headGroup.rotation.y = Math.sin((t - 2.6) * 3.5) * 0.22;
          this.girl.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftArmPivot.rotation.x, 0.52, 6, dt);
          this.girl.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightArmPivot.rotation.x, 0.18, 6, dt);
          if (this.girl.leftElbowPivot) {
            this.girl.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftElbowPivot.rotation.x, 0.72, 6, dt);
          }
          if (this.girl.rightElbowPivot) {
            this.girl.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightElbowPivot.rotation.x, 0.35, 6, dt);
          }
        } else if (t >= 1.3) {
          // Warm affectionate smile / surprised hands toward heart
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 2.8)) * 0.04;
          this.girl.headGroup.rotation.z = THREE.MathUtils.damp(this.girl.headGroup.rotation.z, 0.1, 4, dt);
          this.girl.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftArmPivot.rotation.x, 0.44 + Math.sin(elapsed * 2.5) * 0.06, 6, dt);
          this.girl.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightArmPivot.rotation.x, 0.44 - Math.sin(elapsed * 2.5) * 0.06, 6, dt);
          if (this.girl.leftElbowPivot) {
            this.girl.leftElbowPivot.rotation.x = THREE.MathUtils.damp(this.girl.leftElbowPivot.rotation.x, 0.65, 6, dt);
          }
          if (this.girl.rightElbowPivot) {
            this.girl.rightElbowPivot.rotation.x = THREE.MathUtils.damp(this.girl.rightElbowPivot.rotation.x, 0.65, 6, dt);
          }
        } else {
          this.girl.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 2.5)) * 0.03;
          this.girl.leftArmPivot.rotation.x = 0.18;
          this.girl.rightArmPivot.rotation.x = 0.18;
          if (this.girl.leftElbowPivot) this.girl.leftElbowPivot.rotation.x = 0.32;
          if (this.girl.rightElbowPivot) this.girl.rightElbowPivot.rotation.x = 0.32;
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
      } else if (this.phase === 'loading') {
        // Cinematic Sunset City + Moving Neon Grid + Heavy Sakura Petals + Center Hero Running Intro
        this.boy.root.visible = true;
        this.girl.root.visible = false;
        this.loadingNeonGrid.visible = true;
        this.loadingGridMat.opacity = 0.78;
        this.textures.loadingGrid.offset.y = (this.textures.loadingGrid.offset.y - dt * 1.95) % 1;

        this.advanceTrackScrolling(dt * 8.5);
        this.updateWeather(dt);
        this.particles.update(dt, 6.8);

        // Hero guy doing an energetic warm-up sprint in place right in the center of the screen
        const bCycle = elapsed * 10.2;
        const bStride = Math.sin(bCycle);
        const bCos = Math.cos(bCycle);
        const bBounce = Math.abs(bCos) * 0.085;
        this.boy.root.position.set(0, 0, 0);
        this.boy.root.rotation.y = Math.PI * 0.86 + Math.sin(elapsed * 0.7) * 0.12;
        this.boy.root.scale.setScalar(1.24);
        this.boy.bodyGroup.position.y = bBounce;
        this.boy.bodyGroup.rotation.set(-0.08, 0, Math.sin(bCycle * 0.5) * 0.035);
        this.boy.leftLegPivot.rotation.x = bStride * 0.88;
        this.boy.rightLegPivot.rotation.x = -bStride * 0.88;
        if (this.boy.leftKneePivot) {
          this.boy.leftKneePivot.rotation.x = -0.18 - Math.max(0, bCos) * 0.98;
        }
        if (this.boy.rightKneePivot) {
          this.boy.rightKneePivot.rotation.x = -0.18 - Math.max(0, -bCos) * 0.98;
        }
        this.boy.leftArmPivot.rotation.x = -bStride * 0.76;
        this.boy.rightArmPivot.rotation.x = 0.34 + bStride * 0.28;
        if (this.boy.leftElbowPivot) {
          this.boy.leftElbowPivot.rotation.x = 0.84 + Math.max(0, -bStride) * 0.34;
        }
        if (this.boy.rightElbowPivot) {
          this.boy.rightElbowPivot.rotation.x = 0.72 + Math.max(0, bStride) * 0.22;
        }
        if (this.boy.hairBounceGroup) {
          this.boy.hairBounceGroup.position.y = Math.sin(bCycle * 2 - 0.5) * 0.02;
          this.boy.hairBounceGroup.rotation.x = -0.03 + Math.sin(bCycle * 2 - 0.6) * 0.075;
        }
        this.boy.headGroup.rotation.y = Math.sin(elapsed * 1.6) * 0.08;

        const shadowScale = THREE.MathUtils.clamp(1.0 - bBounce * 0.25, 0.75, 1.0);
        this.boy.shadowPlane.scale.set(shadowScale, shadowScale * 1.15, 1);
        (this.boy.shadowPlane.material as THREE.MeshBasicMaterial).opacity = 0.92;

        // Slow, cinematic camera pan framing him dead-center against the glowing Sunset skyline & sakura
        const panX = Math.sin(elapsed * 0.45) * 2.15;
        const panY = 1.52 + Math.sin(elapsed * 0.65) * 0.14;
        const panZ = 4.45 + Math.cos(elapsed * 0.4) * 0.35;
        this.camera.position.set(panX, panY, panZ);
        this.menuSwoopCurrentLook.set(Math.sin(elapsed * 0.3) * 0.35, 1.18, -6);
        this.camera.lookAt(this.menuSwoopCurrentLook);
        this.camera.rotation.z = Math.sin(elapsed * 0.45) * -0.025;
        if (Math.abs(this.camera.fov - 60) > 0.05) {
          this.camera.fov = 60;
          this.camera.updateProjectionMatrix();
        }
      } else if (this.phase === 'start') {
        // Live cinematic 3D world in the background: boulevard glides forward with slowly panning camera
        this.boy.root.visible = true;
        this.girl.root.visible = true;
        this.advanceTrackScrolling(dt * 7.5);
        this.updateWeather(dt);
        this.particles.update(dt, 7.5);

        this.girl.root.position.set(Math.sin(elapsed * 0.75) * 1.35, 0, -21);
        this.girl.root.scale.setScalar(this.computeDepthScale(-21));
        const gMenuCycle = elapsed * 9.0;
        const gStride = Math.sin(gMenuCycle);
        const gMenuCos = Math.cos(gMenuCycle);
        this.girl.bodyGroup.position.y = Math.abs(gMenuCos) * 0.06;
        this.girl.leftLegPivot.rotation.x = gStride * 0.72;
        this.girl.rightLegPivot.rotation.x = -gStride * 0.72;
        if (this.girl.leftKneePivot) {
          this.girl.leftKneePivot.rotation.x = -0.15 - Math.max(0, gMenuCos) * 0.85;
        }
        if (this.girl.rightKneePivot) {
          this.girl.rightKneePivot.rotation.x = -0.15 - Math.max(0, -gMenuCos) * 0.85;
        }
        this.girl.leftArmPivot.rotation.x = -gStride * 0.62;
        this.girl.rightArmPivot.rotation.x = gStride * 0.62;
        if (this.girl.leftElbowPivot) {
          this.girl.leftElbowPivot.rotation.x = 0.68 + Math.max(0, -gStride) * 0.28;
        }
        if (this.girl.rightElbowPivot) {
          this.girl.rightElbowPivot.rotation.x = 0.68 + Math.max(0, gStride) * 0.28;
        }
        if (this.girl.hairBounceGroup) {
          this.girl.hairBounceGroup.position.y = Math.sin(gMenuCycle * 2 - 0.5) * 0.016;
        }
        if (this.girl.ponytail) {
          this.girl.ponytail.rotation.z = Math.sin(gMenuCycle) * 0.22;
          this.girl.ponytail.rotation.x = 0.32 + Math.sin(gMenuCycle * 2 - 0.4) * 0.12;
        }

        const bMenuCycle = elapsed * 9.5;
        const bStride = Math.sin(bMenuCycle);
        const bMenuCos = Math.cos(bMenuCycle);
        const bBounce = Math.abs(bMenuCos) * 0.06;
        this.boy.root.position.set(0, 0, 0);
        this.boy.bodyGroup.position.y = bBounce;
        this.boy.bodyGroup.rotation.set(-0.08, 0, 0);
        this.boy.leftLegPivot.rotation.x = bStride * 0.76;
        this.boy.rightLegPivot.rotation.x = -bStride * 0.76;
        if (this.boy.leftKneePivot) {
          this.boy.leftKneePivot.rotation.x = -0.16 - Math.max(0, bMenuCos) * 0.88;
        }
        if (this.boy.rightKneePivot) {
          this.boy.rightKneePivot.rotation.x = -0.16 - Math.max(0, -bMenuCos) * 0.88;
        }
        this.boy.leftArmPivot.rotation.x = -bStride * 0.65;
        this.boy.rightArmPivot.rotation.x = 0.35 + bStride * 0.25;
        if (this.boy.leftElbowPivot) {
          this.boy.leftElbowPivot.rotation.x = 0.78 + Math.max(0, -bStride) * 0.28;
        }
        if (this.boy.rightElbowPivot) {
          this.boy.rightElbowPivot.rotation.x = 0.7 + Math.max(0, bStride) * 0.2;
        }
        if (this.boy.hairBounceGroup) {
          this.boy.hairBounceGroup.position.y = Math.sin(bMenuCycle * 2 - 0.5) * 0.016;
          this.boy.hairBounceGroup.rotation.x = -0.02 + Math.sin(bMenuCycle * 2 - 0.6) * 0.06;
        }

        const menuShadowScale = THREE.MathUtils.clamp(1.0 - bBounce * 0.25, 0.75, 1.0);
        this.boy.shadowPlane.scale.set(menuShadowScale, menuShadowScale * 1.15, 1);
        (this.boy.shadowPlane.material as THREE.MeshBasicMaterial).opacity = 0.92;

        // Slow cinematic panoramic camera sweep framing the running boy & girl cleanly in the middle viewport
        const targetPanX = Math.sin(elapsed * 0.22) * 3.1;
        const targetPanY = 2.25 + Math.sin(elapsed * 0.16) * 0.48;
        const targetPanZ = 5.45 + Math.cos(elapsed * 0.18) * 1.05;
        const targetLookX = Math.sin(elapsed * 0.15) * 0.9;
        const targetLookY = 0.78 + Math.cos(elapsed * 0.15) * 0.18;
        const targetLookZ = -9;

        if (this.menuSwoopTimer > 0) {
          this.menuSwoopTimer = Math.max(0, this.menuSwoopTimer - dt);
          const p = 1 - this.menuSwoopTimer / this.menuSwoopDuration;
          const eased = 1 - Math.pow(1 - p, 3);

          // Fade neon grid away smoothly during swoop
          this.loadingGridMat.opacity = 0.78 * (1 - eased);
          this.textures.loadingGrid.offset.y = (this.textures.loadingGrid.offset.y - dt * 1.95) % 1;
          if (this.menuSwoopTimer <= 0) {
            this.loadingNeonGrid.visible = false;
          }

          // Smoothly rotate boy forward & settle scale into chase pose
          this.boy.root.rotation.y = THREE.MathUtils.lerp(this.menuSwoopBoyRotY, 0, eased);
          this.boy.root.scale.setScalar(THREE.MathUtils.lerp(1.24, 1.08, eased));

          // Dramatic arcing camera pullback + rush FOV boost
          const arcSwing = Math.sin(p * Math.PI) * 1.45;
          this.camera.position.set(
            THREE.MathUtils.lerp(this.menuSwoopStartPos.x, targetPanX, eased) + arcSwing,
            THREE.MathUtils.lerp(this.menuSwoopStartPos.y, targetPanY, eased) + Math.sin(p * Math.PI) * 0.55,
            THREE.MathUtils.lerp(this.menuSwoopStartPos.z, targetPanZ, eased)
          );
          this.menuCamPos.copy(this.camera.position);
          this.camera.lookAt(
            THREE.MathUtils.lerp(this.menuSwoopStartLook.x, targetLookX, eased),
            THREE.MathUtils.lerp(this.menuSwoopStartLook.y, targetLookY, eased),
            THREE.MathUtils.lerp(this.menuSwoopStartLook.z, targetLookZ, eased)
          );
          this.camera.rotation.z = Math.sin(p * Math.PI) * -0.045 + Math.sin(elapsed * 0.2) * -0.02 * eased;

          const swoopFov = THREE.MathUtils.lerp(this.menuSwoopStartFov, 60, eased) + Math.sin(p * Math.PI) * 5.5;
          if (Math.abs(this.camera.fov - swoopFov) > 0.05) {
            this.camera.fov = swoopFov;
            this.camera.updateProjectionMatrix();
          }
        } else {
          this.loadingNeonGrid.visible = false;
          this.boy.root.rotation.y = 0;
          this.boy.root.scale.setScalar(1.08);
          this.camera.position.set(targetPanX, targetPanY, targetPanZ);
          this.menuCamPos.copy(this.camera.position);
          this.camera.lookAt(targetLookX, targetLookY, targetLookZ);
          this.camera.rotation.z = Math.sin(elapsed * 0.2) * -0.02;
          if (Math.abs(this.camera.fov - 60) > 0.05) {
            this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 60, 1 - Math.exp(-8 * dt));
            this.camera.updateProjectionMatrix();
          }
        }
      } else if (this.phase === 'crashing') {
        // Brief crash impact beat: shake camera, recoil runner, and animate red vignette flash
        this.crashTimer = Math.max(0, this.crashTimer - dt);
        this.crashFlash = Math.min(1, this.crashTimer / 0.55);
        this.boy.bodyGroup.rotation.x = THREE.MathUtils.lerp(
          this.boy.bodyGroup.rotation.x,
          -0.45,
          1 - Math.exp(-14 * dt)
        );
        this.particles.update(dt, 0);
        this.updateCamera(dt);
        this.emitHud();

        if (this.crashTimer <= 0) {
          this.finalizeGameOver();
        }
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
    this.setGirlMissionProp(null);
    this.setCutsceneMissionProp(null);
    this.particles.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.sound.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const renderable = obj as THREE.Mesh | THREE.Points;
        renderable.geometry?.dispose();
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((m) => m.dispose());
        } else {
          renderable.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
