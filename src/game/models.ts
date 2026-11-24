import * as THREE from 'three';
import { ObstacleKind, PowerUpType } from './types';

export interface RunnerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  headGroup: THREE.Group;
  ponytail?: THREE.Mesh;
  jetpackGroup?: THREE.Group;
  magnetAura?: THREE.Group;
  letterProp?: THREE.Group;
  roseProp?: THREE.Group;
  ringBoxProp?: THREE.Group;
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
  type: 'heart' | PowerUpType;
  group: THREE.Group;
  lane: number;
  baseY: number;
  z: number;
  active: boolean;
  magnetized: boolean;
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

export function createBoyRunner(shadowTex: THREE.Texture, castShadow: boolean): RunnerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7c5a3, roughness: 0.65, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1d2b, roughness: 0.75, metalness: 0.05 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0xe63956, roughness: 0.45, metalness: 0.08 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfef4ec, roughness: 0.7, metalness: 0.0 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x263559, roughness: 0.65, metalness: 0.05 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 });
  const shoeAccentMat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.35, metalness: 0.15 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x8d5b4c, roughness: 0.6, metalness: 0.1 });

  // Torso (jacket + inner tee collar)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.74, 0.34), jacketMat);
  torso.position.y = 1.18;
  torso.castShadow = castShadow;
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.36), shirtMat);
  collar.position.set(0, 1.48, 0.01);
  bodyGroup.add(collar);

  // Messenger Backpack
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.2), bagMat);
  backpack.position.set(0, 1.2, 0.24);
  backpack.castShadow = castShadow;
  bodyGroup.add(backpack);

  // Head & Stylized Hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.72, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), skinMat);
  head.castShadow = castShadow;
  headGroup.add(head);

  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.48), hairMat);
  hairTop.position.set(0, 0.2, 0.01);
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.14), hairMat);
  hairBack.position.set(0, 0.06, 0.2);
  headGroup.add(hairBack);

  const hairBang = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.12), hairMat);
  hairBang.position.set(0.04, 0.14, -0.22);
  hairBang.rotation.z = -0.15;
  headGroup.add(hairBang);

  // Legs (pivot at hip y = 0.82)
  const makeLeg = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.82, 0);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.66, 0.26), pantsMat);
    leg.position.y = -0.33;
    leg.castShadow = castShadow;
    pivot.add(leg);

    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.38), shoeMat);
    sneaker.position.set(0, -0.72, -0.05);
    sneaker.castShadow = castShadow;
    pivot.add(sneaker);

    const soleStripe = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.06, 0.39), shoeAccentMat);
    soleStripe.position.set(0, -0.77, -0.05);
    pivot.add(soleStripe);

    bodyGroup.add(pivot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-0.17);
  const rightLegPivot = makeLeg(0.17);

  let letterProp: THREE.Group | undefined;
  let roseProp: THREE.Group | undefined;
  let ringBoxProp: THREE.Group | undefined;

  // Arms (pivot at shoulder y = 1.48)
  const makeArm = (xOffset: number, holdsLetter: boolean): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 1.48, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.2), jacketMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = castShadow;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.16), skinMat);
    hand.position.y = -0.48;
    pivot.add(hand);

    if (holdsLetter) {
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
      envelope.position.set(0, -0.52, -0.2);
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
      seal.position.set(0, -0.5, -0.2);
      seal.rotation.x = 0.25;
      letterProp.add(seal);
      pivot.add(letterProp);

      // Composite 3D Red Rose (hidden during run, shown when offering a rose)
      roseProp = new THREE.Group();
      roseProp.position.set(0, -0.5, -0.18);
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

      pivot.add(roseProp);

      // Composite 3D Open Velvet Ring Box + Glowing Diamond Ring (shown during proposals)
      ringBoxProp = new THREE.Group();
      ringBoxProp.position.set(0, -0.5, -0.2);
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

      pivot.add(ringBoxProp);
    }

    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArmPivot = makeArm(-0.42, false);
  const rightArmPivot = makeArm(0.42, true);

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

  // Grounded Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  return {
    root,
    bodyGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    headGroup,
    jetpackGroup,
    magnetAura,
    letterProp,
    roseProp,
    ringBoxProp,
    shadowPlane,
  };
}

export function createGirlRunner(shadowTex: THREE.Texture, castShadow: boolean): RunnerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfad2b4, roughness: 0.65, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b2c20, roughness: 0.6, metalness: 0.08 });
  const dressMat = new THREE.MeshStandardMaterial({ color: 0xff7aa2, roughness: 0.5, metalness: 0.05 });
  const cardiganMat = new THREE.MeshStandardMaterial({ color: 0xfff0f5, roughness: 0.65, metalness: 0.0 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35, metalness: 0.1 });

  // Torso + Flared Sundress Skirt
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.3), cardiganMat);
  torso.position.y = 1.2;
  torso.castShadow = castShadow;
  bodyGroup.add(torso);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.46, 12), dressMat);
  skirt.position.y = 0.88;
  skirt.castShadow = castShadow;
  bodyGroup.add(skirt);

  // Head + Swaying Ponytail
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.68, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), skinMat);
  head.castShadow = castShadow;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.44), hairMat);
  hairCap.position.set(0, 0.16, 0.01);
  headGroup.add(hairCap);

  const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 8), hairMat);
  ponytail.position.set(0, 0.02, 0.3);
  ponytail.rotation.x = 0.55;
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

  // Legs
  const makeLeg = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.74, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), skinMat);
    leg.position.y = -0.29;
    leg.castShadow = castShadow;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.3), shoeMat);
    shoe.position.set(0, -0.64, -0.04);
    pivot.add(shoe);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-0.14);
  const rightLegPivot = makeLeg(0.14);

  // Arms
  const makeArm = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 1.42, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.42, 0.16), cardiganMat);
    sleeve.position.y = -0.2;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.14), skinMat);
    hand.position.y = -0.45;
    pivot.add(hand);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArmPivot = makeArm(-0.34);
  const rightArmPivot = makeArm(0.34);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  return {
    root,
    bodyGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    headGroup,
    ponytail,
    shadowPlane,
  };
}

export function createObstacleMesh(kind: ObstacleKind, shadowTex: THREE.Texture, castShadow: boolean): {
  group: THREE.Group;
  width: number;
  minY: number;
  maxY: number;
  halfDepth: number;
  wheels?: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  if (kind === 'cone') {
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x22202b, roughness: 0.85, metalness: 0.05 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6b2b, roughness: 0.35, metalness: 0.05 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1, emissive: 0xffe0cc, emissiveIntensity: 0.15 });

    [-0.45, 0.45].forEach((cx) => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), rubberMat);
      base.position.set(cx, 0.04, 0);
      base.castShadow = castShadow;
      group.add(base);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 14), coneMat);
      cone.position.set(cx, 0.45, 0);
      cone.castShadow = castShadow;
      group.add(cone);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.175, 0.16, 14), stripeMat);
      ring.position.set(cx, 0.48, 0);
      group.add(ring);
    });

    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.5 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    group.add(sh);

    return { group, width: 1.5, minY: 0, maxY: 0.85, halfDepth: 0.4 };
  }

  if (kind === 'roadblock') {
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3b3f54, roughness: 0.4, metalness: 0.75 });
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.4, metalness: 0.15 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.4, metalness: 0.1 });
    const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff5400, emissiveIntensity: 0.85, roughness: 0.2 });

    [-0.9, 0.9].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.52), legMat);
      leg.position.set(lx, 0.475, 0);
      leg.castShadow = castShadow;
      group.add(leg);

      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10), beaconMat);
      beacon.position.set(lx, 1.02, 0);
      group.add(beacon);
    });

    const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 0.14), boardMat);
    board.position.set(0, 0.74, 0);
    board.castShadow = castShadow;
    group.add(board);

    [-0.65, 0, 0.65].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 0.15), stripeMat);
      stripe.position.set(sx, 0.74, 0);
      group.add(stripe);
    });

    return { group, width: 2.1, minY: 0, maxY: 0.96, halfDepth: 0.35 };
  }

  if (kind === 'overhead') {
    // High overhead archway: player must SLIDE under (clearance y < 1.15) or switch lanes!
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4b4e6d, roughness: 0.35, metalness: 0.7 });
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0xef476f, roughness: 0.4, metalness: 0.15 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfff1e6, roughness: 0.35, metalness: 0.2, emissive: 0xffd6ba, emissiveIntensity: 0.2 });

    [-1.08, 1.08].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.7, 10), postMat);
      post.position.set(px, 1.35, 0);
      post.castShadow = castShadow;
      group.add(post);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.38), postMat);
      foot.position.set(px, 0.05, 0);
      group.add(foot);
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.92, 0.26), bannerMat);
    beam.position.set(0, 2.08, 0);
    beam.castShadow = castShadow;
    group.add(beam);

    const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.16, 0.28), trimMat);
    lowerBar.position.set(0, 1.58, 0);
    group.add(lowerBar);

    const heartSign = new THREE.Mesh(
      getHeartGeometry(),
      new THREE.MeshStandardMaterial({ color: 0xffe5ec, emissive: 0xff8fab, emissiveIntensity: 0.6, roughness: 0.2 })
    );
    heartSign.scale.setScalar(0.55);
    heartSign.position.set(0, 2.1, 0.16);
    group.add(heartSign);

    return { group, width: 2.1, minY: 1.42, maxY: 2.6, halfDepth: 0.32 };
  }

  if (kind === 'cart') {
    // Tall stationary Flower/Bakery Delivery Cart (must switch lanes or jetpack over)
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.8, metalness: 0.1 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45, metalness: 0.15 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc88a55, roughness: 0.7, metalness: 0.05 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.55, metalness: 0.05 });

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
    group.add(chassis);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.1, 2.0), woodMat);
    counter.position.set(0, 1.28, 0);
    group.add(counter);

    [
      [-0.85, -0.85],
      [0.85, -0.85],
      [-0.85, 0.85],
      [0.85, 0.85],
    ].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), woodMat);
      pole.position.set(px, 1.72, pz);
      group.add(pole);
    });

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.55, 4), awningMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 2.38, 0);
    roof.castShadow = castShadow;
    group.add(roof);

    return { group, width: 1.9, minY: 0, maxY: 2.6, halfDepth: 1.05 };
  }

  // 'tram': Moving vintage street trolley / courier van driving toward player
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.1 });
  const tramBodyMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.3, metalness: 0.25 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xa5f3fc, roughness: 0.15, metalness: 0.4, emissive: 0x38bdf8, emissiveIntensity: 0.2 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde047, emissiveIntensity: 1.2, roughness: 0.1 });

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
  group.add(hull);

  const cabinTop = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.55, 2.5), roofMat);
  cabinTop.position.set(0, 2.08, 0);
  cabinTop.castShadow = castShadow;
  group.add(cabinTop);

  // Windshield facing player (+Z)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.72, 0.08), glassMat);
  windshield.position.set(0, 1.48, 1.44);
  group.add(windshield);

  // Glowing Headlights facing player (+Z)
  [-0.6, 0.6].forEach((hx) => {
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), headlightMat);
    light.rotation.x = Math.PI / 2;
    light.position.set(hx, 0.76, 1.46);
    group.add(light);
  });

  return { group, width: 1.95, minY: 0, maxY: 2.4, halfDepth: 1.48, wheels };
}

export function createHeartCollectible(): THREE.Group {
  const group = new THREE.Group();
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff1e56,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    metalness: 0.3,
  });
  const heart = new THREE.Mesh(getHeartGeometry(), heartMat);
  heart.scale.setScalar(0.75);
  group.add(heart);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.03, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffbe0b,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.75,
    })
  );
  group.add(halo);
  return group;
}

export function createPowerUpCollectible(type: PowerUpType): THREE.Group {
  const group = new THREE.Group();

  if (type === 'magnet') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.32, 0.32, 0),
      new THREE.Vector3(-0.32, -0.1, 0),
      new THREE.Vector3(0, -0.38, 0),
      new THREE.Vector3(0.32, -0.1, 0),
      new THREE.Vector3(0.32, 0.32, 0),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.11, 10, false);
    const magnetMat = new THREE.MeshStandardMaterial({
      color: 0xe63946,
      emissive: 0xd90429,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.6,
    });
    group.add(new THREE.Mesh(tubeGeo, magnetMat));

    const tipMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.85 });
    [-0.32, 0.32].forEach((tx) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 12), tipMat);
      tip.position.set(tx, 0.36, 0);
      group.add(tip);
    });

    const miniHeart = new THREE.Mesh(
      getHeartGeometry(),
      new THREE.MeshStandardMaterial({ color: 0xff8fab, emissive: 0xff4d6d, emissiveIntensity: 0.8, roughness: 0.2 })
    );
    miniHeart.scale.setScalar(0.32);
    miniHeart.position.set(0, 0.14, 0);
    group.add(miniHeart);
  } else {
    // Jetpack / Cupid Speed Boost
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffbe0b,
      emissive: 0xfb8500,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.85,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xff4d6d,
      emissive: 0xff2a6d,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.2,
    });
    [-0.18, 0.18].forEach((cx) => {
      const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 12), goldMat);
      canister.position.set(cx, 0, 0);
      group.add(canister);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 12), wingMat);
      cap.position.set(cx, 0.36, 0);
      group.add(cap);
    });

    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.08), wingMat);
    wing.position.set(0, 0.06, -0.04);
    group.add(wing);
  }

  // Outer glowing aura ring
  const aura = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.03, 8, 28),
    new THREE.MeshStandardMaterial({
      color: type === 'magnet' ? 0x38bdf8 : 0xfde047,
      emissive: type === 'magnet' ? 0x0ea5e9 : 0xf59e0b,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    })
  );
  group.add(aura);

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

export function createStreetLamp(): THREE.Group {
  const lamp = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2438, roughness: 0.35, metalness: 0.8 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffd166,
    emissiveIntensity: 1.15,
    roughness: 0.2,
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

