import * as THREE from 'three';
import { ObstacleKind, PowerUpType } from './types';

import { ProceduralTextureSet } from './textures';

export interface RunnerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot?: THREE.Group;
  rightKneePivot?: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot?: THREE.Group;
  rightElbowPivot?: THREE.Group;
  headGroup: THREE.Group;
  hairBounceGroup?: THREE.Group;
  ponytail?: THREE.Object3D;
  jetpackGroup?: THREE.Group;
  magnetAura?: THREE.Group;
  letterProp?: THREE.Group;
  roseProp?: THREE.Group;
  ringBoxProp?: THREE.Group;
  missionPropSlot?: THREE.Group;
  shadowPlane: THREE.Mesh;
}

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  group: THREE.Group;
  lane: number; // -1, 0, 1
  z: number;
  width: number;
  minY: number; // bottom collision bound
  maxY: number; // top collision bound
  halfDepth: number;
  speedOffset: number; // > 0 for moving tram coming toward player
  wheels?: THREE.Mesh[];
  active: boolean;
}

export interface CollectibleEntity {
  id: number;
  type: 'heart' | PowerUpType | 'mission';
  group: THREE.Group;
  lane: number;
  baseY: number;
  z: number;
  active: boolean;
  magnetized: boolean;
  missionLabel?: string;
}

// Fake 3D Volumetric Anime Shading: deepens shadow side away from directional light & adds crisp Fresnel rim highlight
function createVolumetricMaterial(
  params: THREE.MeshStandardMaterialParameters,
  shadowTintHex = 0x58507d,
  rimColorHex = 0xffdce8,
  rimStrength = 0.42
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    envMapIntensity: 0.34,
    ...params,
  });
  const shadowTint = new THREE.Color(shadowTintHex);
  const rimColor = new THREE.Color(rimColorHex);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVolShadowTint = { value: shadowTint };
    shader.uniforms.uVolRimColor = { value: rimColor };
    shader.uniforms.uVolRimStrength = { value: rimStrength };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldNormalVol;')
      .replace(
        '#include <normal_vertex>',
        '#include <normal_vertex>\nvWorldNormalVol = normalize(mat3(modelMatrix) * objectNormal);'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorldNormalVol;\nuniform vec3 uVolShadowTint;\nuniform vec3 uVolRimColor;\nuniform float uVolRimStrength;'
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 volWn = normalize(vWorldNormalVol);
        float volNdl = dot(volWn, normalize(vec3(0.54, 0.72, 0.44)));
        float volBand = smoothstep(-0.36, 0.56, volNdl);
        outgoingLight *= mix(uVolShadowTint, vec3(1.08, 1.04, 1.0), volBand);
        float volFresnel = pow(1.0 - clamp(dot(normalize(geometryNormal), normalize(geometryViewDir)), 0.0, 1.0), 2.65);
        outgoingLight += diffuseColor.rgb * uVolRimColor * volFresnel * uVolRimStrength * (0.35 + 0.65 * volBand);
        #include <opaque_fragment>
        `
      );
  };
  mat.customProgramCacheKey = () =>
    `vol_anime_${shadowTintHex}_${rimColorHex}_${rimStrength.toFixed(2)}`;
  return mat;
}

// Shared beveled 3D heart geometry
let cachedHeartGeo: THREE.ExtrudeGeometry | null = null;
export function getHeartGeometry(): THREE.ExtrudeGeometry {
  if (cachedHeartGeo) return cachedHeartGeo;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.25);
  shape.bezierCurveTo(0, 0.52, -0.45, 0.55, -0.45, 0.18);
  shape.bezierCurveTo(-0.45, -0.1, -0.15, -0.3, 0, -0.46);
  shape.bezierCurveTo(0.15, -0.3, 0.45, -0.1, 0.45, 0.18);
  shape.bezierCurveTo(0.45, 0.55, 0, 0.52, 0, 0.25);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.05,
    bevelThickness: 0.05,
  });
  geo.center();
  cachedHeartGeo = geo;
  return geo;
}

export function createBoyRunner(textures: ProceduralTextureSet, castShadow: boolean): RunnerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = createVolumetricMaterial(
    { color: 0xf7c5a3, roughness: 0.62, metalness: 0.0 },
    0x8e6b78,
    0xffe4d6,
    0.34
  );
  const faceMat = createVolumetricMaterial(
    {
      map: textures.boyFace,
      roughness: 0.6,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    },
    0x9b7985,
    0xffe4d6,
    0.26
  );
  const hairMat = createVolumetricMaterial(
    { color: 0x24182b, roughness: 0.42, metalness: 0.12 },
    0x2b2240,
    0x93c5fd,
    0.52
  );
  const jacketCoreMat = createVolumetricMaterial(
    { color: 0xc81e42, roughness: 0.48, metalness: 0.08 },
    0x471638,
    0xffb3c6,
    0.46
  );
  const jacketBackMat = createVolumetricMaterial(
    {
      map: textures.boyJacketBack,
      roughness: 0.42,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    },
    0x592045,
    0xfde68a,
    0.44
  );
  const jacketFrontMat = createVolumetricMaterial(
    {
      map: textures.boyJacketFront,
      roughness: 0.48,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    },
    0x521b3f,
    0xffd6e0,
    0.4
  );
  const collarTrimMat = createVolumetricMaterial(
    { color: 0x1f1024, roughness: 0.55, metalness: 0.12 },
    0x1e1b4b,
    0xfbbf24,
    0.45
  );
  const shirtMat = createVolumetricMaterial(
    { color: 0xfef4ec, roughness: 0.68, metalness: 0.0 },
    0x7c7498,
    0xffffff,
    0.3
  );
  const pantsMat = createVolumetricMaterial(
    { color: 0x263559, roughness: 0.62, metalness: 0.06 },
    0x1b2142,
    0x93c5fd,
    0.4
  );
  const shoeMat = createVolumetricMaterial(
    { color: 0xffffff, roughness: 0.35, metalness: 0.12 },
    0x64748b,
    0xffffff,
    0.38
  );
  const shoeAccentMat = createVolumetricMaterial(
    { color: 0xff3d67, roughness: 0.32, metalness: 0.18 },
    0x6b1035,
    0xffcad4,
    0.42
  );

  // Sculpted Rounded Torso + Dedicated S.I Embroidered Jacket Back Panel (no backpack blocking S.I!)
  const torsoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.258, 0.72, 20), jacketCoreMat);
  torsoCore.position.y = 1.19;
  torsoCore.scale.set(1.12, 1.0, 0.76);
  torsoCore.castShadow = castShadow;
  bodyGroup.add(torsoCore);

  // Back jacket arc facing +Z camera in Third-Person view with metallic Gold calligraphy 'S.I'
  const jacketBackPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.292, 0.264, 0.72, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    jacketBackMat
  );
  jacketBackPanel.position.y = 1.19;
  jacketBackPanel.scale.set(1.13, 1.0, 0.77);
  bodyGroup.add(jacketBackPanel);

  // Front jacket arc facing -Z with V-neck tee & gold zipper detail
  const jacketFrontPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.292, 0.264, 0.72, 20, 1, true, Math.PI * 0.58, Math.PI * 0.84),
    jacketFrontMat
  );
  jacketFrontPanel.position.y = 1.19;
  jacketFrontPanel.scale.set(1.13, 1.0, 0.77);
  bodyGroup.add(jacketFrontPanel);

  // Standing jacket collar & soft shoulder rounding
  const jacketCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.175, 0.12, 18, 1, true, -Math.PI * 0.72, Math.PI * 1.44),
    collarTrimMat
  );
  jacketCollar.position.set(0, 1.56, 0.01);
  bodyGroup.add(jacketCollar);

  const innerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.11, 14), shirtMat);
  innerCollar.position.set(0, 1.54, -0.01);
  bodyGroup.add(innerCollar);

  [-0.31, 0.31].forEach((sx) => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 12), jacketCoreMat);
    shoulder.position.set(sx, 1.46, 0);
    shoulder.scale.set(0.96, 0.92, 0.88);
    shoulder.castShadow = castShadow;
    bodyGroup.add(shoulder);
  });

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.18, 14), skinMat);
  neck.position.set(0, 1.59, -0.01);
  bodyGroup.add(neck);

  // Head + Stylized Anime Face + Spiky Swooping Hair (with bounce group!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.79, -0.01);
  bodyGroup.add(headGroup);

  const headCranium = new THREE.Mesh(new THREE.SphereGeometry(0.228, 24, 20), skinMat);
  headCranium.scale.set(0.96, 1.06, 0.94);
  headCranium.castShadow = castShadow;
  headGroup.add(headCranium);

  const chinJaw = new THREE.Mesh(new THREE.SphereGeometry(0.172, 18, 14), skinMat);
  chinJaw.position.set(0, -0.088, -0.032);
  chinJaw.scale.set(0.92, 0.86, 0.9);
  headGroup.add(chinJaw);

  [-0.212, 0.212].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat);
    ear.position.set(ex, -0.02, 0.02);
    ear.scale.set(0.55, 1.05, 0.78);
    headGroup.add(ear);
  });

  // Curved Anime Face Patch facing -Z (visible in Loading Intro, Cutscenes, and Closeups)
  const boyFacePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.231, 24, 18, Math.PI * 1.24, Math.PI * 0.52, Math.PI * 0.24, Math.PI * 0.54),
    faceMat
  );
  boyFacePatch.scale.set(0.96, 1.06, 0.94);
  headGroup.add(boyFacePatch);

  // Subtle 3D anime nose ridge for crisp side-profile depth in romantic cutscenes
  const boyNose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 6), skinMat);
  boyNose.position.set(0, -0.036, -0.222);
  boyNose.rotation.x = -Math.PI * 0.38;
  headGroup.add(boyNose);

  // Base hair cap covering crown and back of skull
  const hairTopCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.244, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairMat
  );
  hairTopCap.position.set(0, 0.015, 0.008);
  hairTopCap.scale.set(0.99, 1.06, 0.98);
  headGroup.add(hairTopCap);

  const hairBackWrap = new THREE.Mesh(
    new THREE.SphereGeometry(0.243, 22, 14, -Math.PI * 0.18, Math.PI * 1.36, Math.PI * 0.34, Math.PI * 0.45),
    hairMat
  );
  hairBackWrap.position.set(0, 0.01, 0.014);
  hairBackWrap.scale.set(0.99, 1.04, 0.98);
  headGroup.add(hairBackWrap);

  // Bouncing Stylized Anime Hair Spikes & Swoop Bangs
  const hairBounceGroup = new THREE.Group();
  headGroup.add(hairBounceGroup);

  const boyBangSpecs: [number, number, number, number, number, number, number][] = [
    // [x, y, z, radius, len, rotX, rotZ]
    [-0.12, 0.145, -0.195, 0.062, 0.2, 2.55, 0.36],
    [-0.04, 0.16, -0.21, 0.068, 0.23, 2.52, 0.24],
    [0.055, 0.155, -0.205, 0.064, 0.22, 2.48, -0.18],
    [0.14, 0.135, -0.18, 0.058, 0.19, 2.56, -0.38],
    [-0.205, 0.03, -0.09, 0.048, 0.19, 2.9, 0.15],
    [0.205, 0.03, -0.09, 0.048, 0.19, 2.9, -0.15],
  ];
  boyBangSpecs.forEach(([x, y, z, r, len, rx, rz]) => {
    const lock = new THREE.Mesh(new THREE.ConeGeometry(r, len, 8), hairMat);
    lock.position.set(x, y, z);
    lock.rotation.set(rx, 0, rz);
    hairBounceGroup.add(lock);
  });

  // Back/Crown anime spikes clearly visible in Third-Person view
  const boyCrownSpikes: [number, number, number, number, number, number, number][] = [
    [0, 0.235, 0.08, 0.082, 0.25, -0.78, 0],
    [-0.11, 0.205, 0.12, 0.072, 0.23, -0.92, 0.42],
    [0.11, 0.205, 0.12, 0.072, 0.23, -0.92, -0.42],
    [-0.15, 0.09, 0.21, 0.068, 0.22, -1.28, 0.36],
    [0.15, 0.09, 0.21, 0.068, 0.22, -1.28, -0.36],
    [0, 0.06, 0.24, 0.075, 0.22, -1.42, 0],
  ];
  boyCrownSpikes.forEach(([x, y, z, r, len, rx, rz]) => {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(r, len, 8), hairMat);
    spike.position.set(x, y, z);
    spike.rotation.set(rx, 0, rz);
    hairBounceGroup.add(spike);
  });

  // Articulated 3D Legs with Bending Knees (pivot at hip y = 0.84)
  const makeLeg = (xOffset: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.84, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.22, 8, 14), pantsMat);
    thigh.position.y = -0.19;
    thigh.castShadow = castShadow;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.37, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.096, 12, 10), pantsMat);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.22, 8, 14), pantsMat);
    shin.position.y = -0.18;
    shin.castShadow = castShadow;
    knee.add(shin);

    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.37), shoeMat);
    sneaker.position.set(0, -0.37, -0.05);
    sneaker.castShadow = castShadow;
    knee.add(sneaker);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), shoeMat);
    toeCap.position.set(0, -0.37, -0.2);
    toeCap.scale.set(1.02, 0.62, 0.9);
    knee.add(toeCap);

    const soleStripe = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.055, 0.39), shoeAccentMat);
    soleStripe.position.set(0, -0.42, -0.055);
    knee.add(soleStripe);

    bodyGroup.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-0.165);
  const rightLeg = makeLeg(0.165);

  let letterProp: THREE.Group | undefined;
  let roseProp: THREE.Group | undefined;
  let ringBoxProp: THREE.Group | undefined;

  // Articulated 3D Arms with Elbows (pivot at shoulder y = 1.47)
  const makeArm = (xOffset: number, holdsProps: boolean): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 1.47, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.16, 8, 12), jacketCoreMat);
    upperArm.position.y = -0.13;
    upperArm.castShadow = castShadow;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.14, 8, 12), jacketCoreMat);
    forearm.position.y = -0.11;
    forearm.castShadow = castShadow;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), collarTrimMat);
    cuff.position.y = -0.2;
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.074, 12, 10), skinMat);
    hand.position.y = -0.26;
    elbow.add(hand);

    if (holdsProps) {
      // Cream Love Letter with crimson heart wax seal (visible while running)
      letterProp = new THREE.Group();
      const envelope = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.04, 0.34),
        new THREE.MeshStandardMaterial({
          color: 0xfff8f0,
          roughness: 0.4,
          metalness: 0.05,
          emissive: 0xffc2d1,
          emissiveIntensity: 0.35,
        })
      );
      envelope.position.set(0, -0.3, -0.18);
      envelope.rotation.x = 0.25;
      letterProp.add(envelope);

      const seal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12),
        new THREE.MeshStandardMaterial({
          color: 0xe11d48,
          roughness: 0.25,
          metalness: 0.2,
          emissive: 0xff2a5f,
          emissiveIntensity: 0.4,
        })
      );
      seal.position.set(0, -0.28, -0.18);
      seal.rotation.x = 0.25;
      letterProp.add(seal);
      elbow.add(letterProp);

      // Composite 3D Red Rose (hidden during run, shown when offering a rose)
      roseProp = new THREE.Group();
      roseProp.position.set(0, -0.28, -0.16);
      roseProp.rotation.x = -Math.PI / 3;
      roseProp.visible = false;

      const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7, metalness: 0.05 });
      const petalMat = new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0xbe123c,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.05,
      });

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.48, 8), stemMat);
      stem.position.y = 0.22;
      roseProp.add(stem);

      const leafL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.06), stemMat);
      leafL.position.set(-0.05, 0.2, 0);
      leafL.rotation.z = 0.45;
      roseProp.add(leafL);

      const leafR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.06), stemMat);
      leafR.position.set(0.05, 0.28, 0);
      leafR.rotation.z = -0.45;
      roseProp.add(leafR);

      const budCenter = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), petalMat);
      budCenter.position.y = 0.48;
      budCenter.scale.set(1, 1.15, 1);
      roseProp.add(budCenter);

      const calyx = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.09, 8), stemMat);
      calyx.position.y = 0.42;
      calyx.rotation.x = Math.PI;
      roseProp.add(calyx);

      elbow.add(roseProp);

      // Composite 3D Open Velvet Ring Box + Glowing Diamond Ring (shown during proposals)
      ringBoxProp = new THREE.Group();
      ringBoxProp.position.set(0, -0.28, -0.18);
      ringBoxProp.rotation.x = 0.3;
      ringBoxProp.visible = false;

      const velvetMat = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.8, metalness: 0.05 });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.4,
        roughness: 0.15,
        metalness: 0.9,
      });
      const gemMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.85,
        roughness: 0.08,
        metalness: 0.4,
      });

      const boxBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.18), velvetMat);
      ringBoxProp.add(boxBase);

      const boxLid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.04), velvetMat);
      boxLid.position.set(0, 0.1, 0.08);
      boxLid.rotation.x = -0.35;
      ringBoxProp.add(boxLid);

      const ringBand = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 16), goldMat);
      ringBand.position.set(0, 0.075, -0.01);
      ringBoxProp.add(ringBand);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), gemMat);
      gem.position.set(0, 0.125, -0.01);
      ringBoxProp.add(gem);

      elbow.add(ringBoxProp);
    }

    bodyGroup.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-0.4, false);
  const rightArm = makeArm(0.4, true);

  // Jetpack Attachment (hidden until power-up active)
  const jetpackGroup = new THREE.Group();
  jetpackGroup.position.set(0, 1.22, 0.36);
  jetpackGroup.visible = false;
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.2, metalness: 0.85 });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0xff477e, roughness: 0.25, metalness: 0.6, emissive: 0xff2a6d, emissiveIntensity: 0.6 });
  [-0.14, 0.14].forEach((tx) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.46, 12), tankMat);
    tank.position.x = tx;
    jetpackGroup.add(tank);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 12), nozzleMat);
    nozzle.position.set(tx, -0.28, 0);
    jetpackGroup.add(nozzle);
  });
  bodyGroup.add(jetpackGroup);

  // Magnet Aura Ring (hidden until power-up active)
  const magnetAura = new THREE.Group();
  magnetAura.position.y = 1.1;
  magnetAura.visible = false;
  const ringGeo = new THREE.TorusGeometry(0.88, 0.035, 8, 32);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xff6b9d,
    emissive: 0xff477e,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.5,
  });
  const ring1 = new THREE.Mesh(ringGeo, ringMat);
  ring1.rotation.x = Math.PI / 2;
  const ring2 = new THREE.Mesh(ringGeo, ringMat);
  ring2.rotation.x = Math.PI / 3;
  ring2.rotation.y = Math.PI / 4;
  magnetAura.add(ring1, ring2);
  bodyGroup.add(magnetAura);

  // Grounded Dark Oval Contact Shadow (stays planted on road and shrinks when player jumps)
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 1.82),
    new THREE.MeshBasicMaterial({
      map: textures.shadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.036;
  shadowPlane.renderOrder = 2;
  root.add(shadowPlane);

  return {
    root,
    bodyGroup,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftKneePivot: leftLeg.knee,
    rightKneePivot: rightLeg.knee,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftElbowPivot: leftArm.elbow,
    rightElbowPivot: rightArm.elbow,
    headGroup,
    hairBounceGroup,
    jetpackGroup,
    magnetAura,
    letterProp,
    roseProp,
    ringBoxProp,
    shadowPlane,
  };
}

export function createGirlRunner(textures: ProceduralTextureSet, castShadow: boolean): RunnerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = createVolumetricMaterial(
    { color: 0xfad2b4, roughness: 0.62, metalness: 0.0 },
    0x926b7b,
    0xffe6db,
    0.34
  );
  const faceMat = createVolumetricMaterial(
    {
      map: textures.girlFace,
      roughness: 0.58,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    },
    0x9c7684,
    0xffe6db,
    0.26
  );
  const hairMat = createVolumetricMaterial(
    { color: 0x4b2a22, roughness: 0.38, metalness: 0.14 },
    0x2f1826,
    0xffb3c6,
    0.55
  );
  const dressMat = createVolumetricMaterial(
    { map: textures.girlDress, roughness: 0.48, metalness: 0.06 },
    0x7c2d5e,
    0xffe4ec,
    0.42
  );
  const cardiganMat = createVolumetricMaterial(
    { color: 0xfff0f5, roughness: 0.62, metalness: 0.02 },
    0x856a8f,
    0xffffff,
    0.34
  );
  const ribbonMat = createVolumetricMaterial(
    { color: 0xf43f5e, roughness: 0.3, metalness: 0.18 },
    0x6b1035,
    0xfef08a,
    0.45
  );
  const shoeMat = createVolumetricMaterial(
    { color: 0xf43f5e, roughness: 0.34, metalness: 0.12 },
    0x6b1035,
    0xffd6e0,
    0.42
  );

  // Sculpted Rounded Bodice + Cream Cardigan + Pleated Flared Sundress Skirt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.195, 0.52, 20), cardiganMat);
  torso.position.y = 1.24;
  torso.scale.set(1.06, 1.0, 0.78);
  torso.castShadow = castShadow;
  bodyGroup.add(torso);

  const cardiganRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.06), ribbonMat);
  cardiganRibbon.position.set(0, 1.44, -0.16);
  bodyGroup.add(cardiganRibbon);

  [-0.26, 0.26].forEach((sx) => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), cardiganMat);
    shoulder.position.set(sx, 1.43, 0);
    bodyGroup.add(shoulder);
  });

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.43, 0.48, 24), dressMat);
  skirt.position.y = 0.87;
  skirt.scale.set(1.02, 1.0, 0.94);
  skirt.castShadow = castShadow;
  bodyGroup.add(skirt);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.084, 0.16, 14), skinMat);
  neck.position.set(0, 1.56, -0.01);
  bodyGroup.add(neck);

  // Head + Expressive Anime Face + Layered Hair, Ribbon & Swaying Ponytail
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.75, -0.01);
  bodyGroup.add(headGroup);

  const headCranium = new THREE.Mesh(new THREE.SphereGeometry(0.214, 24, 20), skinMat);
  headCranium.scale.set(0.95, 1.04, 0.92);
  headCranium.castShadow = castShadow;
  headGroup.add(headCranium);

  const chinJaw = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), skinMat);
  chinJaw.position.set(0, -0.08, -0.028);
  chinJaw.scale.set(0.9, 0.84, 0.88);
  headGroup.add(chinJaw);

  [-0.198, 0.198].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), skinMat);
    ear.position.set(ex, -0.02, 0.018);
    ear.scale.set(0.52, 1.0, 0.76);
    headGroup.add(ear);
  });

  // Curved Anime Face Patch facing -Z (crystal clear in close-up romantic cutscenes!)
  const girlFacePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.217, 24, 18, Math.PI * 1.24, Math.PI * 0.52, Math.PI * 0.24, Math.PI * 0.54),
    faceMat
  );
  girlFacePatch.scale.set(0.95, 1.04, 0.92);
  headGroup.add(girlFacePatch);

  const girlNose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 6), skinMat);
  girlNose.position.set(0, -0.032, -0.205);
  girlNose.rotation.x = -Math.PI * 0.36;
  headGroup.add(girlNose);

  // Glossy crown & back hair dome
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairMat
  );
  hairCrown.position.set(0, 0.014, 0.008);
  hairCrown.scale.set(0.98, 1.05, 0.96);
  headGroup.add(hairCrown);

  const hairBackDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 22, 14, -Math.PI * 0.2, Math.PI * 1.4, Math.PI * 0.32, Math.PI * 0.52),
    hairMat
  );
  hairBackDome.position.set(0, 0.008, 0.014);
  hairBackDome.scale.set(0.99, 1.04, 0.96);
  headGroup.add(hairBackDome);

  // Bouncing bangs, cheek side-locks & satin ribbon
  const hairBounceGroup = new THREE.Group();
  headGroup.add(hairBounceGroup);

  const girlBangSpecs: [number, number, number, number, number, number, number][] = [
    [-0.1, 0.135, -0.18, 0.056, 0.17, 2.52, 0.32],
    [-0.025, 0.148, -0.194, 0.052, 0.16, 2.48, 0.16],
    [0.05, 0.146, -0.192, 0.054, 0.17, 2.48, -0.22],
    [0.125, 0.13, -0.17, 0.052, 0.16, 2.54, -0.38],
    // Long anime side-locks framing her cheeks
    [-0.19, -0.02, -0.095, 0.048, 0.32, 3.04, 0.12],
    [0.19, -0.02, -0.095, 0.048, 0.32, 3.04, -0.12],
  ];
  girlBangSpecs.forEach(([x, y, z, r, len, rx, rz]) => {
    const strand = new THREE.Mesh(new THREE.ConeGeometry(r, len, 8), hairMat);
    strand.position.set(x, y, z);
    strand.rotation.set(rx, 0, rz);
    hairBounceGroup.add(strand);
  });

  // Satin hair ribbon bow
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.08, 0.225);
  const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 6), ribbonMat);
  bowL.position.x = -0.055;
  bowL.rotation.z = -Math.PI / 2;
  const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 6), ribbonMat);
  bowR.position.x = 0.055;
  bowR.rotation.z = Math.PI / 2;
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), ribbonMat);
  bowGroup.add(bowL, bowR, bowKnot);
  headGroup.add(bowGroup);

  // Multi-layered swinging anime ponytail
  const ponytail = new THREE.Group();
  ponytail.position.set(0, 0.06, 0.225);
  ponytail.rotation.x = 0.58;
  const ponyUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.2, 8, 12), hairMat);
  ponyUpper.position.set(0, -0.11, 0.03);
  const ponyTip = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.36, 10), hairMat);
  ponyTip.position.set(0, -0.32, 0.05);
  ponyTip.rotation.x = Math.PI;
  ponytail.add(ponyUpper, ponyTip);
  headGroup.add(ponytail);

  // Floating Heart Beacon above her so the player can track her down the boulevard
  const beacon = new THREE.Mesh(
    getHeartGeometry(),
    new THREE.MeshStandardMaterial({
      color: 0xff3b6f,
      emissive: 0xff2a6d,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.2,
    })
  );
  beacon.scale.setScalar(0.52);
  beacon.position.set(0, 0.62, 0);
  headGroup.add(beacon);

  // Articulated 3D Legs with Bending Knees
  const makeLeg = (xOffset: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.74, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.18, 8, 12), skinMat);
    thigh.position.y = -0.15;
    thigh.castShadow = castShadow;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.31, 0);
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), skinMat);
    knee.add(kneeJoint);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.19, 8, 12), skinMat);
    calf.position.y = -0.15;
    calf.castShadow = castShadow;
    knee.add(calf);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.29), shoeMat);
    shoe.position.set(0, -0.33, -0.04);
    shoe.castShadow = castShadow;
    knee.add(shoe);

    const shoeToe = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), shoeMat);
    shoeToe.position.set(0, -0.33, -0.16);
    shoeToe.scale.set(1.0, 0.62, 0.9);
    knee.add(shoeToe);

    bodyGroup.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-0.135);
  const rightLeg = makeLeg(0.135);

  // Articulated 3D Arms with Elbows
  const makeArm = (xOffset: number): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 1.43, 0);

    const upperSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 8, 10), cardiganMat);
    upperSleeve.position.y = -0.12;
    shoulder.add(upperSleeve);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.22, 0);
    shoulder.add(elbow);

    const lowerSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 8, 10), cardiganMat);
    lowerSleeve.position.y = -0.09;
    elbow.add(lowerSleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), skinMat);
    hand.position.y = -0.21;
    elbow.add(hand);

    bodyGroup.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-0.32);
  const rightArm = makeArm(0.32);

  // Floating Mission Item preview slot beside/above the girl so the player clearly sees the target item
  const missionPropSlot = new THREE.Group();
  missionPropSlot.position.set(0.78, 1.92, 0.08);
  missionPropSlot.visible = false;
  bodyGroup.add(missionPropSlot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.38),
    new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, depthWrite: false, opacity: 0.72 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  return {
    root,
    bodyGroup,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftKneePivot: leftLeg.knee,
    rightKneePivot: rightLeg.knee,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftElbowPivot: leftArm.elbow,
    rightElbowPivot: rightArm.elbow,
    headGroup,
    hairBounceGroup,
    ponytail,
    missionPropSlot,
    shadowPlane,
  };
}

function addDangerOutline(
  target: THREE.Mesh,
  outlineHex: number,
  scaleFactor = 1.08
): void {
  const outlineMat = new THREE.MeshBasicMaterial({
    color: outlineHex,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const outline = new THREE.Mesh(target.geometry, outlineMat);
  outline.scale.setScalar(scaleFactor);
  target.add(outline);
}

export function createObstacleMesh(
  kind: ObstacleKind,
  shadowTex: THREE.Texture,
  castShadow: boolean,
  isNightMode = false
): {
  group: THREE.Group;
  width: number;
  minY: number;
  maxY: number;
  halfDepth: number;
  wheels?: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const outlineRed = 0xff1744;
  const outlineOrange = 0xff6d00;

  if (kind === 'cone') {
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x160c14, roughness: 0.85, metalness: 0.05 });
    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xff5500,
      roughness: 0.28,
      metalness: 0.08,
      emissive: 0xff3d00,
      emissiveIntensity: isNightMode ? 0.72 : 0.34,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      roughness: 0.2,
      metalness: 0.12,
      emissive: 0xff0a3b,
      emissiveIntensity: isNightMode ? 1.85 : 0.85,
    });

    [-0.45, 0.45].forEach((cx) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), rubberMat);
      base.position.set(cx, 0.04, 0);
      base.castShadow = castShadow;
      addDangerOutline(base, outlineOrange, 1.08);
      group.add(base);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 14), coneMat);
      cone.position.set(cx, 0.45, 0);
      cone.castShadow = castShadow;
      addDangerOutline(cone, outlineRed, 1.11);
      group.add(cone);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.175, 0.16, 14), stripeMat);
      ring.position.set(cx, 0.48, 0);
      group.add(ring);

      const beaconTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xff6d00,
          emissive: 0xff3d00,
          emissiveIntensity: isNightMode ? 2.1 : 1.1,
          roughness: 0.2,
        })
      );
      beaconTip.position.set(cx, 0.85, 0);
      group.add(beaconTip);
    });

    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    group.add(sh);

    return { group, width: 1.5, minY: 0, maxY: 0.85, halfDepth: 0.4 };
  }

  if (kind === 'roadblock') {
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1b0e18, roughness: 0.4, metalness: 0.75 });
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xff5500,
      roughness: 0.3,
      metalness: 0.12,
      emissive: 0xff4500,
      emissiveIntensity: isNightMode ? 0.65 : 0.32,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      roughness: 0.24,
      metalness: 0.1,
      emissive: 0xff0a3b,
      emissiveIntensity: isNightMode ? 1.7 : 0.78,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff6d00,
      emissive: 0xff3d00,
      emissiveIntensity: isNightMode ? 2.3 : 1.25,
      roughness: 0.2,
    });

    [-0.9, 0.9].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.52), legMat);
      leg.position.set(lx, 0.475, 0);
      leg.castShadow = castShadow;
      addDangerOutline(leg, outlineRed, 1.12);
      group.add(leg);

      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.15, 10), beaconMat);
      beacon.position.set(lx, 1.02, 0);
      group.add(beacon);
    });

    const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 0.14), boardMat);
    board.position.set(0, 0.74, 0);
    board.castShadow = castShadow;
    addDangerOutline(board, outlineRed, 1.08);
    group.add(board);

    [-0.65, 0, 0.65].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.37, 0.15), stripeMat);
      stripe.position.set(sx, 0.74, 0);
      group.add(stripe);
    });

    const neonTube = new THREE.Mesh(
      new THREE.BoxGeometry(2.16, 0.065, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xff2a4b,
        emissive: 0xff1744,
        emissiveIntensity: isNightMode ? 2.0 : 1.05,
        roughness: 0.15,
      })
    );
    neonTube.position.set(0, 0.52, 0);
    group.add(neonTube);

    return { group, width: 2.1, minY: 0, maxY: 0.96, halfDepth: 0.35 };
  }

  if (kind === 'overhead') {
    // High overhead archway: player must SLIDE under (clearance y < 1.15) or switch lanes!
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1b0e18, roughness: 0.35, metalness: 0.7 });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      roughness: 0.32,
      metalness: 0.15,
      emissive: 0xd50032,
      emissiveIntensity: isNightMode ? 0.85 : 0.42,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xff6d00,
      roughness: 0.22,
      metalness: 0.18,
      emissive: 0xff5500,
      emissiveIntensity: isNightMode ? 1.95 : 0.95,
    });

    [-1.08, 1.08].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.7, 10), postMat);
      post.position.set(px, 1.35, 0);
      post.castShadow = castShadow;
      addDangerOutline(post, outlineOrange, 1.12);
      group.add(post);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.38), postMat);
      foot.position.set(px, 0.05, 0);
      group.add(foot);

      const postNeon = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.65, 0.2),
        new THREE.MeshStandardMaterial({
          color: 0xff2a4b,
          emissive: 0xff1744,
          emissiveIntensity: isNightMode ? 1.85 : 0.9,
          roughness: 0.2,
        })
      );
      postNeon.position.set(px, 1.1, 0.04);
      group.add(postNeon);
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.92, 0.26), bannerMat);
    beam.position.set(0, 2.08, 0);
    beam.castShadow = castShadow;
    addDangerOutline(beam, outlineOrange, 1.06);
    group.add(beam);

    const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.17, 0.28), trimMat);
    lowerBar.position.set(0, 1.58, 0);
    group.add(lowerBar);

    const warningDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff6d00,
        emissive: 0xff3d00,
        emissiveIntensity: isNightMode ? 1.9 : 1.05,
        roughness: 0.2,
      })
    );
    warningDiamond.scale.set(1, 1, 0.45);
    warningDiamond.position.set(0, 2.1, 0.17);
    group.add(warningDiamond);

    return { group, width: 2.1, minY: 1.42, maxY: 2.6, halfDepth: 0.32 };
  }

  if (kind === 'cart') {
    // Tall stationary hazard barrier cart (must switch lanes or jetpack over)
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x160c14, roughness: 0.8, metalness: 0.1 });
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xff5500,
      roughness: 0.36,
      metalness: 0.15,
      emissive: 0xff3d00,
      emissiveIntensity: isNightMode ? 0.55 : 0.26,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1e1018,
      roughness: 0.65,
      metalness: 0.1,
    });
    const awningMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      roughness: 0.38,
      metalness: 0.1,
      emissive: 0xd50032,
      emissiveIntensity: isNightMode ? 0.75 : 0.35,
    });

    [
      [-0.85, -0.7],
      [0.85, -0.7],
      [-0.85, 0.7],
      [0.85, 0.7],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.24, wz);
      group.add(w);
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.92, 1.9), bodyMat);
    chassis.position.set(0, 0.78, 0);
    chassis.castShadow = castShadow;
    addDangerOutline(chassis, outlineRed, 1.06);
    group.add(chassis);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.1, 2.0), trimMat);
    counter.position.set(0, 1.28, 0);
    group.add(counter);

    [
      [-0.85, -0.85],
      [0.85, -0.85],
      [-0.85, 0.85],
      [0.85, 0.85],
    ].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), trimMat);
      pole.position.set(px, 1.72, pz);
      group.add(pole);
    });

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.55, 4), awningMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 2.38, 0);
    roof.castShadow = castShadow;
    addDangerOutline(roof, outlineOrange, 1.07);
    group.add(roof);

    const neonTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 0.08, 2.0),
      new THREE.MeshStandardMaterial({
        color: 0xff2a4b,
        emissive: 0xff1744,
        emissiveIntensity: isNightMode ? 1.85 : 0.95,
        roughness: 0.15,
      })
    );
    neonTrim.position.set(0, 1.24, 0);
    group.add(neonTrim);

    return { group, width: 1.9, minY: 0, maxY: 2.6, halfDepth: 1.05 };
  }

  // 'tram': Moving hazard tram driving toward player — unmistakable Neon Red & Warning Orange
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x140a12, roughness: 0.85, metalness: 0.1 });
  const tramBodyMat = new THREE.MeshStandardMaterial({
    color: 0xff1744,
    roughness: 0.28,
    metalness: 0.22,
    emissive: 0xd50032,
    emissiveIntensity: isNightMode ? 0.65 : 0.3,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xff6d00,
    roughness: 0.35,
    metalness: 0.15,
    emissive: 0xff5500,
    emissiveIntensity: isNightMode ? 0.55 : 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x2a0f18,
    roughness: 0.15,
    metalness: 0.4,
    emissive: 0xff3d00,
    emissiveIntensity: isNightMode ? 0.75 : 0.25,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff5500,
    emissiveIntensity: isNightMode ? 2.5 : 1.5,
    roughness: 0.1,
  });

  [
    [-0.92, -0.95],
    [0.92, -0.95],
    [-0.92, 0.95],
    [0.92, 0.95],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 14), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.32, wz);
    wheels.push(w);
    group.add(w);
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.45, 2.9), tramBodyMat);
  hull.position.set(0, 1.1, 0);
  hull.castShadow = castShadow;
  addDangerOutline(hull, outlineOrange, 1.055);
  group.add(hull);

  const cabinTop = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.55, 2.5), roofMat);
  cabinTop.position.set(0, 2.08, 0);
  cabinTop.castShadow = castShadow;
  addDangerOutline(cabinTop, outlineRed, 1.06);
  group.add(cabinTop);

  // Windshield facing player (+Z)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.72, 0.08), glassMat);
  windshield.position.set(0, 1.48, 1.44);
  group.add(windshield);

  // Glowing Warning Headlights facing player (+Z)
  [-0.6, 0.6].forEach((hx) => {
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), headlightMat);
    light.rotation.x = Math.PI / 2;
    light.position.set(hx, 0.76, 1.46);
    group.add(light);
  });

  const neonRailMat = new THREE.MeshStandardMaterial({
    color: 0xff5500,
    emissive: 0xff2a4b,
    emissiveIntensity: isNightMode ? 2.1 : 1.05,
    roughness: 0.15,
  });
  [-0.97, 0.97].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 2.88), neonRailMat);
    rail.position.set(rx, 0.62, 0);
    group.add(rail);
  });
  const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.09, 0.07), neonRailMat);
  frontStrip.position.set(0, 0.45, 1.46);
  group.add(frontStrip);

  return { group, width: 1.95, minY: 0, maxY: 2.4, halfDepth: 1.48, wheels };
}

function attachRewardAura(
  group: THREE.Group,
  auraTex?: THREE.Texture,
  scale = 1.9,
  isMission = false
): void {
  if (auraTex) {
    const spriteMat = new THREE.SpriteMaterial({
      map: auraTex,
      transparent: true,
      opacity: isMission ? 0.96 : 0.92,
      blending: isMission ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(scale, scale, 1);
    group.userData.auraSprite = sprite;
    group.userData.baseAuraScale = scale;
    group.add(sprite);
  }

  const outerGlow = new THREE.Mesh(
    new THREE.SphereGeometry(isMission ? 0.82 : 0.58, 14, 12),
    new THREE.MeshBasicMaterial({
      color: isMission ? 0xff2a85 : 0xffd700,
      transparent: true,
      opacity: isMission ? 0.22 : 0.24,
      blending: isMission ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  group.userData.outerGlow = outerGlow;
  group.add(outerGlow);
}

export function createHeartCollectible(auraTex?: THREE.Texture): THREE.Group {
  const group = new THREE.Group();

  // Bright Magenta heart core (dopamine reward contrast against cool blue/pink/cyan world)
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xff0099,
    emissive: 0xff00aa,
    emissiveIntensity: 1.0,
    roughness: 0.16,
    metalness: 0.32,
  });
  const heart = new THREE.Mesh(getHeartGeometry(), heartMat);
  heart.scale.setScalar(0.76);
  group.add(heart);

  // Gleaming Gold coin-rim halo around every collectible
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.042, 10, 28),
    new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0xffb703,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.88,
    })
  );
  group.add(halo);

  attachRewardAura(group, auraTex, 1.95);
  return group;
}

export function createPowerUpCollectible(type: PowerUpType, auraTex?: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xffb703,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.88,
  });
  const magentaMat = new THREE.MeshStandardMaterial({
    color: 0xff0099,
    emissive: 0xff00aa,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.3,
  });

  if (type === 'magnet') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.32, 0.32, 0),
      new THREE.Vector3(-0.32, -0.1, 0),
      new THREE.Vector3(0, -0.38, 0),
      new THREE.Vector3(0.32, -0.1, 0),
      new THREE.Vector3(0.32, 0.32, 0),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.11, 10, false);
    group.add(new THREE.Mesh(tubeGeo, magentaMat));

    [-0.32, 0.32].forEach((tx) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.17, 12), goldMat);
      tip.position.set(tx, 0.36, 0);
      group.add(tip);
    });

    const miniHeart = new THREE.Mesh(getHeartGeometry(), goldMat);
    miniHeart.scale.setScalar(0.34);
    miniHeart.position.set(0, 0.14, 0);
    group.add(miniHeart);
  } else {
    // Jetpack / Cupid Speed Boost in Gold + Bright Magenta
    [-0.18, 0.18].forEach((cx) => {
      const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 12), goldMat);
      canister.position.set(cx, 0, 0);
      group.add(canister);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 12), magentaMat);
      cap.position.set(cx, 0.36, 0);
      group.add(cap);
    });

    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.08), magentaMat);
    wing.position.set(0, 0.06, -0.04);
    group.add(wing);
  }

  // Outer glowing Gold & Magenta aura ring
  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(0.64, 0.036, 8, 28),
    new THREE.MeshStandardMaterial({
      color: type === 'magnet' ? 0xff0099 : 0xffd700,
      emissive: type === 'magnet' ? 0xff00aa : 0xffb703,
      emissiveIntensity: 1.05,
      roughness: 0.15,
    })
  );
  group.add(aura);

  attachRewardAura(group, auraTex, 2.25);
  return group;
}

export function createCherryTree(castShadow: boolean): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d35, roughness: 0.85, metalness: 0.0 });
  const blossomLight = new THREE.MeshStandardMaterial({ color: 0xffb3c6, roughness: 0.65, metalness: 0.0 });
  const blossomDeep = new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.65, metalness: 0.0 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 8), trunkMat);
  trunk.position.y = 1.2;
  trunk.castShadow = castShadow;
  tree.add(trunk);

  const puffs: [number, number, number, number, boolean][] = [
    [0, 3.1, 0, 1.35, true],
    [-0.75, 2.65, 0.35, 0.95, false],
    [0.75, 2.75, -0.3, 1.0, false],
    [0.1, 3.85, 0.15, 0.85, true],
  ];
  puffs.forEach(([x, y, z, r, light]) => {
    const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), light ? blossomLight : blossomDeep);
    canopy.position.set(x, y, z);
    canopy.castShadow = castShadow;
    tree.add(canopy);
  });

  return tree;
}

export function createStreetLamp(isNightMode = false, glowTex?: THREE.Texture): THREE.Group {
  const lamp = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2438, roughness: 0.35, metalness: 0.8 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: isNightMode ? 0xe0f2fe : 0xfff3b0,
    emissive: isNightMode ? 0x38bdf8 : 0xffd166,
    emissiveIntensity: isNightMode ? 2.6 : 1.1,
    roughness: 0.15,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.5, 10), ironMat);
  base.position.y = 0.25;
  lamp.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.4, 10), ironMat);
  pole.position.y = 2.45;
  lamp.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.1), ironMat);
  arm.position.set(0.35, 4.55, 0);
  lamp.add(arm);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bulbMat);
  lantern.position.set(0.7, 4.4, 0);
  lamp.add(lantern);

  if (isNightMode) {
    const postRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.45, 10),
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      })
    );
    postRing.position.y = 2.6;
    lamp.add(postRing);

    if (glowTex) {
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.set(0.7, 4.4, 0);
      halo.scale.set(2.8, 2.8, 1);
      lamp.add(halo);
    }
  }

  return lamp;
}

export function createBiomeProp(biome: string, castShadow: boolean): THREE.Group {
  const prop = new THREE.Group();

  if (biome === 'beach' || biome === 'sunset_beach' || biome === 'star_beach' || biome === 'lakeside') {
    // Curved Palm Tree
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8d5b4c, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - s * 0.015, 0.2 - s * 0.015, 0.85, 8), trunkMat);
      seg.position.set(s * 0.14, 0.42 + s * 0.78, 0);
      seg.rotation.z = -0.14;
      seg.castShadow = castShadow;
      prop.add(seg);
    }
    for (let f = 0; f < 6; f++) {
      const angle = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.42), leafMat);
      frond.position.set(0.65 + Math.cos(angle) * 0.72, 4.25, Math.sin(angle) * 0.72);
      frond.rotation.y = -angle;
      frond.rotation.z = -0.25;
      prop.add(frond);
    }
    return prop;
  }

  if (biome === 'mountain' || biome === 'snow_city' || biome === 'snow_village') {
    const isSnow = biome !== 'mountain';
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3228, roughness: 0.9 });
    const pineMat = new THREE.MeshStandardMaterial({ color: isSnow ? 0x1e4d3b : 0x15803d, roughness: 0.75 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.3, 8), trunkMat);
    trunk.position.y = 0.65;
    prop.add(trunk);

    [1.8, 2.75, 3.6].forEach((py, idx) => {
      const r = 1.3 - idx * 0.32;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 1.45, 9), pineMat);
      cone.position.y = py;
      cone.castShadow = castShadow;
      prop.add(cone);
      if (isSnow) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, 0.65, 9), snowMat);
        cap.position.y = py + 0.38;
        prop.add(cap);
      }
    });
    return prop;
  }

  if (biome === 'flower_garden' || biome === 'garden' || biome === 'wedding' || biome === 'palace') {
    const isWedding = biome === 'wedding' || biome === 'palace';
    const pillarMat = new THREE.MeshStandardMaterial({
      color: isWedding ? 0xfff1f2 : 0x22c55e,
      roughness: 0.45,
      metalness: isWedding ? 0.15 : 0.0,
    });
    const bloomMat = new THREE.MeshStandardMaterial({
      color: biome === 'palace' ? 0xfbbf24 : 0xf43f5e,
      emissive: biome === 'wedding' || biome === 'palace' ? 0xfb7185 : 0x000000,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });

    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 2.9, 10), pillarMat);
    column.position.y = 1.45;
    column.castShadow = castShadow;
    prop.add(column);

    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65, 1), bloomMat);
    crown.position.y = 3.15;
    prop.add(crown);

    const candle = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 1.3 })
    );
    candle.position.y = 3.92;
    prop.add(candle);
    return prop;
  }

  if (biome === 'night_market' || biome === 'party' || biome === 'music_fest' || biome === 'fantasy') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.35, metalness: 0.7 });
    const glowColors = [0x38bdf8, 0xf43f5e, 0xfbbf24, 0xc026d3];
    const col = glowColors[Math.floor(Math.random() * glowColors.length)];
    const lanternMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.2, 8), postMat);
    pole.position.y = 2.1;
    prop.add(pole);

    const orb1 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), lanternMat);
    orb1.position.set(0.45, 3.8, 0);
    prop.add(orb1);

    const orb2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), lanternMat);
    orb2.position.set(-0.35, 3.1, 0);
    prop.add(orb2);
    return prop;
  }

  // Default park / cherry blossom tree
  return createCherryTree(castShadow);
}

/**
 * Builds distant skyline silhouettes for multi-layer parallax scrolling.
 * 'mid' layer towers scroll slowly behind the foreground street; 'far' horizon towers drift even slower.
 */
export function createParallaxSkylineChunk(
  layer: 'mid' | 'far',
  chunkIndex: number,
  isNightMode: boolean
): THREE.Group {
  const group = new THREE.Group();
  const isFar = layer === 'far';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: isNightMode ? (isFar ? 0x0b1230 : 0x151e45) : isFar ? 0x7aa2d4 : 0x628ec4,
    roughness: 0.85,
    metalness: 0.12,
  });

  const neonPalette = [0x38bdf8, 0x67e8f9, 0xf9a8d4, 0x93c5fd];
  const accentColor = neonPalette[chunkIndex % neonPalette.length];
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: isNightMode ? (isFar ? 0.95 : 1.45) : 0.22,
    roughness: 0.3,
  });

  const lateralPositions = isFar ? [-72, 72] : [-38, 38];
  const towersPerSide = isFar ? 2 : 3;

  lateralPositions.forEach((baseX, sideIdx) => {
    for (let t = 0; t < towersPerSide; t++) {
      const seed = chunkIndex * 7 + sideIdx * 11 + t * 5;
      const w = isFar ? 14 + (seed % 6) : 10 + (seed % 5);
      const d = isFar ? 14 : 10;
      const h = isFar ? 38 + (seed % 28) : 22 + (seed % 20);
      const xOffset = (t % 2 === 0 ? -1 : 1) * (isFar ? 6 : 4);
      const zPos = -18 + t * (isFar ? 24 : 15);

      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      tower.position.set(baseX + xOffset * (baseX < 0 ? -1 : 1), h / 2 - 0.1, zPos);
      group.add(tower);

      // Stepped crown & glowing rooftop/window trim for crisp layered silhouette
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, h * 0.14, d * 0.68), bodyMat);
      crown.position.set(tower.position.x, h + h * 0.06, zPos);
      group.add(crown);

      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.55, d + 0.25), trimMat);
      band.position.set(tower.position.x, h - 1.2, zPos);
      group.add(band);

      if (!isFar && isNightMode) {
        const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.52, d + 0.14), trimMat);
        windowStrip.position.set(tower.position.x, h * 0.52, zPos);
        group.add(windowStrip);
      }
    }
  });

  return group;
}

const MISSION_ITEM_LABELS: Record<string, string> = {
  rose: 'Red Rose',
  smile: 'Golden Smile',
  chocolate: 'Chocolate Box',
  teddy: 'Cute Teddy',
  umbrella: 'Heart Umbrella',
  bench: 'Love Note',
  bracelet: 'Charm Bracelet',
  icecream: 'Gelato Cone',
  sunset: 'Sunset Shell',
  ring_no: 'Promise Ring',
  friends: 'Friendship Star',
  cake: 'Birthday Cake',
  bouquet: 'Rose Bouquet',
  summit: 'Golden Compass',
  music: 'Music Note',
  necklace: 'Heart Necklace',
  camera: 'Retro Camera',
  candle: 'Golden Candle',
  stars: 'Star Pendant',
  ring_no2: 'Promise Ring',
  train: 'Express Ticket',
  snow: 'Snow Crystal',
  fireworks: 'Sky Lantern',
  lake: 'Lake Pearl',
  gift: 'Dream Gift',
  memory: 'Memory Locket',
  dance: 'Waltz Rose',
  roses: 'Crimson Roses',
  embrace: 'Twin Hearts',
  wedding: 'Wedding Ring',
};

export function getMissionItemLabel(prop: string): string {
  return MISSION_ITEM_LABELS[prop] ?? 'Love Keepsake';
}

export interface MissionItemOptions {
  forPreview?: boolean;
}

/**
 * Builds an unmistakable, multi-part glowing 3D mission collectible for each story chapter
 * (e.g., Teddy Bear, Charm Bracelet, Red Rose, Chocolate Box, Necklace, Wedding Ring).
 * All materials disable scene fog so the item never washes out against Day, Sunset, or Night skies.
 */
export function createMissionItemMesh(
  prop: string,
  auraTex?: THREE.Texture,
  options: MissionItemOptions = {}
): THREE.Group {
  const { forPreview = false } = options;
  const group = new THREE.Group();
  const itemMesh = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xff9f00,
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.85,
    fog: false,
  });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xff1e7a,
    emissive: 0xe60067,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.22,
    fog: false,
  });
  const cyanGemMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.25,
    roughness: 0.1,
    metalness: 0.3,
    fog: false,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xfff8f5,
    emissive: 0xffd6e0,
    emissiveIntensity: 0.48,
    roughness: 0.42,
    metalness: 0.05,
    fog: false,
  });

  if (prop === 'teddy') {
    // Plush 3D Teddy Bear with glowing heart bowtie
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xc68642,
      emissive: 0x854314,
      emissiveIntensity: 0.55,
      roughness: 0.6,
      metalness: 0.05,
      fog: false,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xfde8cd,
      emissive: 0xf5c99b,
      emissiveIntensity: 0.42,
      roughness: 0.65,
      fog: false,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e1018, roughness: 0.2, metalness: 0.2, fog: false });

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), furMat);
    belly.scale.set(1, 1.12, 0.9);
    belly.position.y = -0.1;
    itemMesh.add(belly);

    const tummyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), creamMat);
    tummyPatch.scale.set(1, 1.08, 0.48);
    tummyPatch.position.set(0, -0.1, 0.23);
    itemMesh.add(tummyPatch);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), furMat);
    head.position.y = 0.36;
    itemMesh.add(head);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), creamMat);
    snout.scale.set(1.15, 0.85, 0.85);
    snout.position.set(0, 0.3, 0.25);
    itemMesh.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), darkMat);
    nose.position.set(0, 0.33, 0.35);
    itemMesh.add(nose);

    [-0.1, 0.1].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), darkMat);
      eye.position.set(ex, 0.41, 0.26);
      itemMesh.add(eye);
    });

    [-0.22, 0.22].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), furMat);
      ear.position.set(ex, 0.6, 0);
      itemMesh.add(ear);
      const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), creamMat);
      innerEar.position.set(ex, 0.6, 0.06);
      itemMesh.add(innerEar);
    });

    [-0.36, 0.36].forEach((ax) => {
      const arm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), furMat);
      arm.scale.set(0.9, 1.25, 0.9);
      arm.position.set(ax, 0.04, 0.06);
      arm.rotation.z = ax < 0 ? 0.55 : -0.55;
      itemMesh.add(arm);
    });

    [-0.18, 0.18].forEach((fx) => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), furMat);
      foot.scale.set(0.95, 0.85, 1.25);
      foot.position.set(fx, -0.44, 0.1);
      itemMesh.add(foot);
    });

    const bowHeart = new THREE.Mesh(getHeartGeometry(), pinkMat);
    bowHeart.scale.setScalar(0.32);
    bowHeart.position.set(0, 0.14, 0.28);
    itemMesh.add(bowHeart);
  } else if (prop === 'bracelet') {
    // Sparkling Gold Charm Bracelet with cyan & magenta heart charms
    const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.075, 14, 32), goldMat);
    bangle.rotation.x = Math.PI / 5;
    bangle.rotation.y = Math.PI / 7;
    itemMesh.add(bangle);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const bead = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09, 0),
        i % 2 === 0 ? cyanGemMat : pinkMat
      );
      bead.position.set(Math.cos(angle) * 0.42, Math.sin(angle) * 0.34, Math.sin(angle) * 0.18);
      itemMesh.add(bead);
    }

    const charmHeart = new THREE.Mesh(getHeartGeometry(), pinkMat);
    charmHeart.scale.setScalar(0.4);
    charmHeart.position.set(0, -0.44, 0.22);
    itemMesh.add(charmHeart);
  } else if (prop === 'rose' || prop === 'roses' || prop === 'bouquet' || prop === 'dance') {
    // Glowing 3D Red Rose / Trio Bouquet with emerald stem & ribbon
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.65,
      roughness: 0.45,
      fog: false,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xff1744,
      emissive: 0xe11d48,
      emissiveIntensity: 1.1,
      roughness: 0.25,
      fog: false,
    });
    const isMulti = prop === 'roses' || prop === 'bouquet';
    const offsets = isMulti ? [-0.2, 0, 0.2] : [0];

    offsets.forEach((ox, idx) => {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.68, 8), stemMat);
      stem.position.set(ox * 0.65, -0.1, 0);
      stem.rotation.z = -ox * 0.65;
      itemMesh.add(stem);

      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), crimsonMat);
      bud.scale.set(1, 1.2, 1);
      bud.position.set(ox, 0.28 + (idx === 1 ? 0.08 : 0), 0);
      itemMesh.add(bud);

      const outerPetals = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.23, 8), pinkMat);
      outerPetals.rotation.x = Math.PI;
      outerPetals.position.set(ox, 0.22 + (idx === 1 ? 0.08 : 0), 0);
      itemMesh.add(outerPetals);
    });

    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.038, 8, 18), goldMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = -0.18;
    itemMesh.add(ribbon);
  } else if (prop === 'chocolate' || prop === 'gift') {
    // Ribbon-wrapped Chocolate / Dream Gift Box with golden bow
    const boxMat = prop === 'chocolate'
      ? new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xb91c1c, emissiveIntensity: 0.72, roughness: 0.28, fog: false })
      : pinkMat;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.54), boxMat);
    itemMesh.add(box);

    const ribbonX = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.47, 0.12), goldMat);
    itemMesh.add(ribbonX);
    const ribbonZ = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.47, 0.58), goldMat);
    itemMesh.add(ribbonZ);

    [-0.12, 0.12].forEach((bx) => {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 16), goldMat);
      loop.position.set(bx, 0.29, 0);
      loop.rotation.y = bx < 0 ? 0.4 : -0.4;
      itemMesh.add(loop);
    });
  } else if (prop === 'umbrella') {
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.34, 10), pinkMat);
    canopy.position.y = 0.22;
    itemMesh.add(canopy);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 24), whiteMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.06;
    itemMesh.add(rim);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.8, 8), goldMat);
    shaft.position.y = -0.02;
    itemMesh.add(shaft);
  } else if (prop === 'icecream') {
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.5, fog: false });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 12), coneMat);
    cone.rotation.x = Math.PI;
    cone.position.y = -0.18;
    itemMesh.add(cone);
    const scoop1 = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), pinkMat);
    scoop1.position.y = 0.14;
    itemMesh.add(scoop1);
    const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), whiteMat);
    scoop2.position.y = 0.34;
    itemMesh.add(scoop2);
    const cherry = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 1.15, fog: false })
    );
    cherry.position.y = 0.52;
    itemMesh.add(cherry);
  } else if (prop === 'cake') {
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.28, 16), whiteMat);
    tier1.position.y = -0.14;
    itemMesh.add(tier1);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.24, 16), pinkMat);
    tier2.position.y = 0.12;
    itemMesh.add(tier2);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), goldMat);
    candle.position.y = 0.34;
    itemMesh.add(candle);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), cyanGemMat);
    flame.position.y = 0.49;
    itemMesh.add(flame);
  } else if (prop === 'necklace') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 28), goldMat);
    chain.position.y = 0.12;
    itemMesh.add(chain);
    const pendant = new THREE.Mesh(getHeartGeometry(), cyanGemMat);
    pendant.scale.setScalar(0.54);
    pendant.position.y = -0.26;
    itemMesh.add(pendant);
  } else if (prop === 'camera') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.28), whiteMat);
    itemMesh.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.14, 0.29), pinkMat);
    stripe.position.y = 0.15;
    itemMesh.add(stripe);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 16), goldMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.02, 0.18);
    itemMesh.add(lens);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14), cyanGemMat);
    glass.rotation.x = Math.PI / 2;
    glass.position.set(0, -0.02, 0.28);
    itemMesh.add(glass);
  } else if (prop === 'ring_no' || prop === 'ring_no2' || prop === 'wedding' || prop === 'memory') {
    const velvet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.44), pinkMat);
    velvet.position.y = -0.14;
    itemMesh.add(velvet);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 10, 24), goldMat);
    band.position.y = 0.14;
    itemMesh.add(band);
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), cyanGemMat);
    diamond.position.y = 0.36;
    itemMesh.add(diamond);
  } else if (prop === 'snow') {
    for (let a = 0; a < 3; a++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.09, 0.09), cyanGemMat);
      arm.rotation.z = (a * Math.PI) / 3;
      itemMesh.add(arm);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), whiteMat);
    itemMesh.add(core);
  } else if (prop === 'music') {
    const head1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
    head1.position.set(-0.18, -0.25, 0);
    itemMesh.add(head1);
    const head2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
    head2.position.set(0.2, -0.18, 0);
    itemMesh.add(head2);
    const stem1 = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.56, 8), pinkMat);
    stem1.position.set(-0.08, 0.02, 0);
    itemMesh.add(stem1);
    const stem2 = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.56, 8), pinkMat);
    stem2.position.set(0.3, 0.09, 0);
    itemMesh.add(stem2);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.09), goldMat);
    beam.position.set(0.11, 0.32, 0);
    beam.rotation.z = 0.16;
    itemMesh.add(beam);
  } else {
    // Shining Heart Keepsake Medallion (smile, bench, sunset, friends, summit, candle, stars, train, fireworks, lake, embrace)
    const medallion = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 12, 28), goldMat);
    itemMesh.add(medallion);
    const centerHeart = new THREE.Mesh(getHeartGeometry(), pinkMat);
    centerHeart.scale.setScalar(0.64);
    itemMesh.add(centerHeart);
    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), cyanGemMat);
    crownGem.position.y = 0.46;
    itemMesh.add(crownGem);
  }

  itemMesh.scale.setScalar(forPreview ? 0.88 : 1.38);
  group.add(itemMesh);

  // Orbiting high-contrast Gold + Magenta halo rings so item pops cleanly against Day, Sunset & Night skies
  const missionRing = new THREE.Mesh(
    new THREE.TorusGeometry(forPreview ? 0.56 : 0.88, forPreview ? 0.032 : 0.052, 10, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd700,
      fog: false,
    })
  );
  missionRing.rotation.x = Math.PI / 2.4;
  group.userData.missionRing = missionRing;
  group.add(missionRing);

  if (!forPreview) {
    const outerContrastRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.98, 0.04, 10, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff007f,
        fog: false,
      })
    );
    outerContrastRing.rotation.y = Math.PI / 3;
    group.userData.outerContrastRing = outerContrastRing;
    group.add(outerContrastRing);

    // Two-layer vertical glowing light pillar (NormalBlending, fog: false) visible against bright Day skies too
    const outerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.54, 5.2, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff1e7a,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      })
    );
    outerBeam.position.y = 1.95;
    group.userData.missionBeam = outerBeam;
    group.add(outerBeam);

    const innerBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.22, 5.0, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      })
    );
    innerBeam.position.y = 1.95;
    group.add(innerBeam);

    // Grounded glowing target ring on the asphalt beneath the floating collectible
    const groundPad = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.82, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffd700,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      })
    );
    groundPad.rotation.x = -Math.PI / 2;
    groundPad.position.y = -1.42;
    group.userData.groundPad = groundPad;
    group.add(groundPad);
  }

  attachRewardAura(group, auraTex, forPreview ? 1.65 : 2.95, true);

  // Never let dynamic scaling/rotation cause premature frustum culling
  group.traverse((child) => {
    child.frustumCulled = false;
  });

  return group;
}




