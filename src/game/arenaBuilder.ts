import * as THREE from 'three';
import {
  ARENA_HALF_SIZE,
  ArenaMapDefinition,
  CHARACTER_SCALE,
  MAP_A,
} from './arenaData';
import {
  BOT_BODY_HEIGHT,
  BOT_BODY_RADIUS,
  BOT_HEAD_CENTER_Y,
  BOT_HEAD_RADIUS,
} from './combat';
import {
  ArenaBox,
  ArenaMapId,
  ArenaRamp,
  BotArchetype,
  DEFAULT_MAP_COLOR_ID,
  getMapColorScheme,
  MAP_COLOR_SCHEMES,
  MapColorScheme,
  PlayerColorScheme,
  SniperColorScheme,
  ZoneStyle,
} from './types';

export interface SniperMaterialRefs {
  body: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  lens: THREE.MeshStandardMaterial;
}

export interface PlayerViewmodelArmRefs {
  armor: THREE.MeshStandardMaterial;
  underSuit: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
}

export interface ViewmodelArmLimb {
  shoulderPos: THREE.Vector3;
  poleDir: THREE.Vector3;
  upperLen: number;
  foreLen: number;
  upperArm: THREE.Group;
  elbowJoint: THREE.Group;
  forearm: THREE.Group;
  wristJoint: THREE.Mesh;
  handGroup: THREE.Group;
}

export interface PlayerViewmodelArmRig {
  left: ViewmodelArmLimb;
  right: ViewmodelArmLimb;
}

export interface MapThemeRefs {
  gridCanvas: HTMLCanvasElement;
  gridTexture: THREE.CanvasTexture;
  zoneMaterials: Record<ZoneStyle, THREE.MeshStandardMaterial>;
  outerGroundMat: THREE.MeshStandardMaterial;
  canopyPadMat: THREE.MeshStandardMaterial;
  southInlayMat: THREE.MeshStandardMaterial;
  northInlayMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  skylineMonolithMat: THREE.MeshStandardMaterial;
  skylineRidgeMat: THREE.MeshStandardMaterial;
  skylineAccentMat: THREE.MeshStandardMaterial;
  getMat: (
    color: number,
    roughness: number,
    metalness: number,
    emissive?: number,
    emissiveIntensity?: number,
    useTileMap?: boolean
  ) => THREE.MeshStandardMaterial;
}

export interface ArenaVisualRefs {
  mapGroup: THREE.Group;
  activeMapId: ArenaMapId;
  grappleRings: THREE.Mesh[];
  sniperViewmodel: THREE.Group;
  sniperMuzzleFlash: THREE.Mesh;
  sniperBolt: THREE.Object3D;
  sniperMag: THREE.Object3D;
  sniperMaterials: SniperMaterialRefs;
  armMaterials: PlayerViewmodelArmRefs;
  armRig: PlayerViewmodelArmRig;
  mapThemeRefs: MapThemeRefs;
  grappleLine: THREE.Mesh;
  grappleTip: THREE.Mesh;
}

export interface BotVisualRig {
  group: THREE.Group;
  upperBody: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rifleGroup: THREE.Group;
  bodyParts: THREE.Mesh[];
  visorMesh: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  telegraphBeam: THREE.Mesh;
  hitboxGroup: THREE.Group;
  baseColor: THREE.Color;
}

export interface RemotePlayerRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  upperBody: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  bodyParts: THREE.Mesh[];
  accentParts: THREE.Mesh[];
  outlineParts: THREE.Mesh[];
  armorMat: THREE.MeshStandardMaterial;
  underSuitMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial;
  rifleBodyMat: THREE.MeshStandardMaterial;
  rifleAccentMat: THREE.MeshStandardMaterial;
  outlineMat: THREE.MeshBasicMaterial;
  markerMesh: THREE.Mesh;
  visorMesh: THREE.Mesh;
  scopeGlint: THREE.Mesh;
  shieldAura: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  hitboxGroup: THREE.Group;
  bodyHitboxMesh: THREE.Mesh;
  headHitboxMesh: THREE.Mesh;
  grappleLine: THREE.Mesh;
  grappleTip: THREE.Mesh;
}

const MODULAR_TILE_SIZE = 3.0;

function freezeStaticMesh<T extends THREE.Object3D>(obj: T): T {
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
  return obj;
}

interface SharedRemoteGeometries {
  thigh: THREE.CylinderGeometry;
  thighPlate: THREE.BoxGeometry;
  hipJoint: THREE.SphereGeometry;
  kneeJoint: THREE.SphereGeometry;
  kneeGuard: THREE.ExtrudeGeometry;
  shin: THREE.CylinderGeometry;
  calfFin: THREE.BoxGeometry;
  bootSole: THREE.BoxGeometry;
  bootUpper: THREE.BoxGeometry;
  bootToe: THREE.BoxGeometry;
  pelvis: THREE.ExtrudeGeometry;
  beltTrim: THREE.BoxGeometry;
  beltBuckle: THREE.BoxGeometry;
  waistPouch: THREE.BoxGeometry;
  abCore: THREE.CylinderGeometry;
  chest: THREE.ExtrudeGeometry;
  chestPlate: THREE.ExtrudeGeometry;
  chestCoreGlow: THREE.BoxGeometry;
  collarGuard: THREE.CylinderGeometry;
  pauldron: THREE.ExtrudeGeometry;
  pauldronTrim: THREE.BoxGeometry;
  shoulderJoint: THREE.SphereGeometry;
  backpack: THREE.ExtrudeGeometry;
  packSpool: THREE.CylinderGeometry;
  pod: THREE.CylinderGeometry;
  podGlow: THREE.CylinderGeometry;
  helmetDome: THREE.SphereGeometry;
  helmetShell: THREE.ExtrudeGeometry;
  jawGuard: THREE.BoxGeometry;
  brow: THREE.ExtrudeGeometry;
  visor: THREE.CylinderGeometry;
  earPod: THREE.CylinderGeometry;
  commAntenna: THREE.CylinderGeometry;
  armBicep: THREE.CylinderGeometry;
  armForearm: THREE.CylinderGeometry;
  bracerPlate: THREE.BoxGeometry;
  wristCuff: THREE.CylinderGeometry;
  elbowJoint: THREE.SphereGeometry;
  elbowPad: THREE.BoxGeometry;
  handGlove: THREE.BoxGeometry;
  knuckleArmor: THREE.BoxGeometry;
  rifleReceiver: THREE.BoxGeometry;
  rifleRail: THREE.BoxGeometry;
  rifleMag: THREE.BoxGeometry;
  rifleGrip: THREE.BoxGeometry;
  rifleStock: THREE.BoxGeometry;
  rifleCheek: THREE.BoxGeometry;
  rifleForend: THREE.BoxGeometry;
  rifleBarrel: THREE.CylinderGeometry;
  rifleMuzzle: THREE.BoxGeometry;
  rifleScope: THREE.CylinderGeometry;
  rifleScopeBell: THREE.CylinderGeometry;
  rifleScopeRing: THREE.TorusGeometry;
  rifleLens: THREE.CylinderGeometry;
  scopeGlint: THREE.SphereGeometry;
  marker: THREE.OctahedronGeometry;
  shieldAura: THREE.SphereGeometry;
  shadowDisc: THREE.CircleGeometry;
  bodyHitbox: THREE.CylinderGeometry;
  headHitbox: THREE.SphereGeometry;
  grappleLine: THREE.CylinderGeometry;
  grappleTip: THREE.ConeGeometry;
}

let cachedRemoteGeos: SharedRemoteGeometries | null = null;

function makeBeveledExtrude(
  points: [number, number][],
  depth: number,
  bevelThickness = 0.018,
  bevelSize = 0.016
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function getSharedRemoteGeos(): SharedRemoteGeometries {
  if (!cachedRemoteGeos) {
    const chestGeo = makeBeveledExtrude(
      [
        [-0.22, -0.24],
        [0.22, -0.24],
        [0.31, 0.14],
        [0.24, 0.25],
        [-0.24, 0.25],
        [-0.31, 0.14],
      ],
      0.30,
      0.025,
      0.022
    );

    const chestPlateGeo = makeBeveledExtrude(
      [
        [-0.17, -0.15],
        [0.17, -0.15],
        [0.24, 0.08],
        [0.14, 0.16],
        [-0.14, 0.16],
        [-0.24, 0.08],
      ],
      0.06,
      0.014,
      0.012
    );

    const pelvisGeo = makeBeveledExtrude(
      [
        [-0.20, -0.09],
        [0.20, -0.09],
        [0.26, 0.07],
        [-0.26, 0.07],
      ],
      0.27,
      0.018,
      0.015
    );

    const pauldronGeo = makeBeveledExtrude(
      [
        [-0.11, -0.08],
        [0.12, -0.06],
        [0.14, 0.07],
        [0.02, 0.11],
        [-0.13, 0.06],
      ],
      0.26,
      0.018,
      0.016
    );

    const kneeGuardGeo = makeBeveledExtrude(
      [
        [-0.075, -0.07],
        [0.075, -0.07],
        [0.095, 0.02],
        [0.055, 0.08],
        [-0.055, 0.08],
        [-0.095, 0.02],
      ],
      0.065,
      0.012,
      0.012
    );

    const backpackGeo = makeBeveledExtrude(
      [
        [-0.16, -0.19],
        [0.16, -0.19],
        [0.21, 0.06],
        [0.15, 0.21],
        [-0.15, 0.21],
        [-0.21, 0.06],
      ],
      0.16,
      0.018,
      0.016
    );

    const helmetShellGeo = makeBeveledExtrude(
      [
        [-0.135, -0.13],
        [0.135, -0.13],
        [0.165, 0.02],
        [0.13, 0.15],
        [-0.13, 0.15],
        [-0.165, 0.02],
      ],
      0.28,
      0.022,
      0.018
    );

    const browGeo = makeBeveledExtrude(
      [
        [-0.16, -0.03],
        [0.16, -0.03],
        [0.13, 0.04],
        [-0.13, 0.04],
      ],
      0.34,
      0.012,
      0.01
    );

    cachedRemoteGeos = {
      thigh: new THREE.CylinderGeometry(0.112, 0.092, 0.39, 10),
      thighPlate: new THREE.BoxGeometry(0.055, 0.26, 0.16),
      hipJoint: new THREE.SphereGeometry(0.105, 10, 8),
      kneeJoint: new THREE.SphereGeometry(0.085, 10, 8),
      kneeGuard: kneeGuardGeo,
      shin: new THREE.CylinderGeometry(0.096, 0.074, 0.37, 10),
      calfFin: new THREE.BoxGeometry(0.065, 0.24, 0.08),
      bootSole: new THREE.BoxGeometry(0.21, 0.06, 0.34),
      bootUpper: new THREE.BoxGeometry(0.185, 0.11, 0.25),
      bootToe: new THREE.BoxGeometry(0.175, 0.075, 0.12),
      pelvis: pelvisGeo,
      beltTrim: new THREE.BoxGeometry(0.56, 0.055, 0.33),
      beltBuckle: new THREE.BoxGeometry(0.14, 0.085, 0.05),
      waistPouch: new THREE.BoxGeometry(0.085, 0.15, 0.15),
      abCore: new THREE.CylinderGeometry(0.20, 0.18, 0.18, 10),
      chest: chestGeo,
      chestPlate: chestPlateGeo,
      chestCoreGlow: new THREE.BoxGeometry(0.12, 0.12, 0.04),
      collarGuard: new THREE.CylinderGeometry(0.135, 0.165, 0.11, 10),
      pauldron: pauldronGeo,
      pauldronTrim: new THREE.BoxGeometry(0.045, 0.065, 0.24),
      shoulderJoint: new THREE.SphereGeometry(0.112, 10, 8),
      backpack: backpackGeo,
      packSpool: new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12),
      pod: new THREE.CylinderGeometry(0.058, 0.088, 0.28, 10),
      podGlow: new THREE.CylinderGeometry(0.068, 0.068, 0.035, 10),
      helmetDome: new THREE.SphereGeometry(0.172, 14, 10),
      helmetShell: helmetShellGeo,
      jawGuard: new THREE.BoxGeometry(0.24, 0.10, 0.16),
      brow: browGeo,
      visor: new THREE.CylinderGeometry(0.158, 0.152, 0.105, 14, 1, false, Math.PI * 0.68, Math.PI * 0.64),
      earPod: new THREE.CylinderGeometry(0.062, 0.062, 0.05, 10),
      commAntenna: new THREE.CylinderGeometry(0.009, 0.014, 0.22, 6),
      armBicep: new THREE.CylinderGeometry(0.078, 0.068, 1, 10),
      armForearm: new THREE.CylinderGeometry(0.072, 0.058, 1, 10),
      bracerPlate: new THREE.BoxGeometry(0.042, 0.20, 0.085),
      wristCuff: new THREE.CylinderGeometry(0.068, 0.066, 0.055, 10),
      elbowJoint: new THREE.SphereGeometry(0.074, 10, 8),
      elbowPad: new THREE.BoxGeometry(0.11, 0.10, 0.075),
      handGlove: new THREE.BoxGeometry(0.105, 0.095, 0.125),
      knuckleArmor: new THREE.BoxGeometry(0.112, 0.05, 0.075),
      rifleReceiver: new THREE.BoxGeometry(0.076, 0.095, 0.42),
      rifleRail: new THREE.BoxGeometry(0.038, 0.022, 0.34),
      rifleMag: new THREE.BoxGeometry(0.048, 0.14, 0.105),
      rifleGrip: new THREE.BoxGeometry(0.048, 0.12, 0.054),
      rifleStock: new THREE.BoxGeometry(0.064, 0.105, 0.28),
      rifleCheek: new THREE.BoxGeometry(0.056, 0.03, 0.16),
      rifleForend: new THREE.BoxGeometry(0.066, 0.072, 0.30),
      rifleBarrel: new THREE.CylinderGeometry(0.017, 0.021, 0.56, 10),
      rifleMuzzle: new THREE.BoxGeometry(0.046, 0.046, 0.095),
      rifleScope: new THREE.CylinderGeometry(0.024, 0.026, 0.28, 10),
      rifleScopeBell: new THREE.CylinderGeometry(0.033, 0.025, 0.075, 10),
      rifleScopeRing: new THREE.TorusGeometry(0.027, 0.006, 6, 12),
      rifleLens: new THREE.CylinderGeometry(0.024, 0.024, 0.016, 10),
      scopeGlint: new THREE.SphereGeometry(0.12, 10, 10),
      marker: new THREE.OctahedronGeometry(0.16, 0),
      shieldAura: new THREE.SphereGeometry(1.18, 16, 12),
      shadowDisc: new THREE.CircleGeometry(0.72, 16),
      bodyHitbox: new THREE.CylinderGeometry(BOT_BODY_RADIUS, BOT_BODY_RADIUS, BOT_BODY_HEIGHT, 14, 2),
      headHitbox: new THREE.SphereGeometry(BOT_HEAD_RADIUS, 12, 10),
      grappleLine: new THREE.CylinderGeometry(0.032, 0.032, 1, 6),
      grappleTip: new THREE.ConeGeometry(0.22, 0.52, 6),
    };
  }
  return cachedRemoteGeos;
}

const STYLE_COLORS: Record<ZoneStyle, { main: number; trim: number; roughness: number; metalness: number }> = {
  floor: { main: 0xedf1f6, trim: 0x94a3b8, roughness: 0.78, metalness: 0.05 },
  neutral: { main: 0xe6ebf2, trim: 0x64748b, roughness: 0.72, metalness: 0.06 },
  south: { main: 0xe8e4df, trim: 0xd97706, roughness: 0.68, metalness: 0.08 },
  north: { main: 0xdfe7f2, trim: 0x2563eb, roughness: 0.68, metalness: 0.1 },
  catwalk: { main: 0xe6ebf2, trim: 0x64748b, roughness: 0.72, metalness: 0.06 },
  tower: { main: 0xcbd5e1, trim: 0xf59e0b, roughness: 0.54, metalness: 0.24 },
  accent: { main: 0xdbe2ec, trim: 0x06b6d4, roughness: 0.52, metalness: 0.26 },
};

function drawModularGridTexture(
  canvas: HTMLCanvasElement,
  scheme: MapColorScheme
): void {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = scheme.tileBaseCss;
  ctx.fillRect(0, 0, size, size);

  // Subtle recessed unit border line
  ctx.strokeStyle = scheme.tileGridCss;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  // Crisp subtle inner edge highlight
  ctx.strokeStyle = scheme.tileHighlightCss;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(3.5, 3.5, size - 7, size - 7);

  // Iconic tiny corner registration crosshairs (+) matching blockout tiles
  ctx.fillStyle = scheme.tileCrosshairCss;
  const arm = 10;
  const thick = 3;
  ctx.fillRect(0, 0, arm, thick);
  ctx.fillRect(0, 0, thick, arm);
  ctx.fillRect(size - arm, 0, arm, thick);
  ctx.fillRect(size - thick, 0, thick, arm);
  ctx.fillRect(0, size - thick, arm, thick);
  ctx.fillRect(0, size - arm, thick, arm);
  ctx.fillRect(size - arm, size - thick, arm, thick);
  ctx.fillRect(size - thick, size - arm, thick, arm);
}

function createModularGridTexture(scheme: MapColorScheme): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
} {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawModularGridTexture(canvas, scheme);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { canvas, texture };
}

function scaleBoxUVs(geometry: THREE.BoxGeometry, w: number, h: number, d: number): void {
  const uv = geometry.attributes.uv;
  if (!uv) return;
  // BoxGeometry face order: +X (d x h), -X (d x h), +Y (w x d), -Y (w x d), +Z (w x h), -Z (w x h)
  const faceScales: [number, number][] = [
    [d / MODULAR_TILE_SIZE, h / MODULAR_TILE_SIZE],
    [d / MODULAR_TILE_SIZE, h / MODULAR_TILE_SIZE],
    [w / MODULAR_TILE_SIZE, d / MODULAR_TILE_SIZE],
    [w / MODULAR_TILE_SIZE, d / MODULAR_TILE_SIZE],
    [w / MODULAR_TILE_SIZE, h / MODULAR_TILE_SIZE],
    [w / MODULAR_TILE_SIZE, h / MODULAR_TILE_SIZE],
  ];
  for (let face = 0; face < 6; face++) {
    const [sx, sy] = faceScales[face];
    const base = face * 4;
    for (let v = 0; v < 4; v++) {
      uv.setXY(base + v, uv.getX(base + v) * sx, uv.getY(base + v) * sy);
    }
  }
  uv.needsUpdate = true;
}

function populateArenaMapGroup(
  mapGroup: THREE.Group,
  grappleRings: THREE.Mesh[],
  mapDef: ArenaMapDefinition,
  theme: {
    zoneMaterials: Record<ZoneStyle, THREE.MeshStandardMaterial>;
    outerGroundMat: THREE.MeshStandardMaterial;
    canopyPadMat: THREE.MeshStandardMaterial;
    southInlayMat: THREE.MeshStandardMaterial;
    northInlayMat: THREE.MeshStandardMaterial;
    plinthMat: THREE.MeshStandardMaterial;
    getMat: (
      color: number,
      roughness: number,
      metalness: number,
      emissive?: number,
      emissiveIntensity?: number,
      useTileMap?: boolean
    ) => THREE.MeshStandardMaterial;
  },
  isSoftwareGl: boolean
): void {
  const {
    zoneMaterials,
    outerGroundMat,
    canopyPadMat,
    southInlayMat,
    northInlayMat,
    plinthMat,
    getMat,
  } = theme;

  // Extended surrounding ground plane anchored below the map's lowest playable floor
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(880, 880),
    outerGroundMat
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = mapDef.minFloorY - 2.05;
  outerGround.receiveShadow = !isSoftwareGl;
  mapGroup.add(freezeStaticMesh(outerGround));

  // Map zone floor inlays
  for (const inlay of mapDef.inlays) {
    const inlayMat =
      inlay.variant === 'canopy'
        ? canopyPadMat
        : inlay.variant === 'south'
          ? southInlayMat
          : northInlayMat;
    const inlayGeo = new THREE.BoxGeometry(inlay.w, 0.04, inlay.d);
    scaleBoxUVs(inlayGeo, inlay.w, 0.04, inlay.d);
    const inlayMesh = new THREE.Mesh(inlayGeo, inlayMat);
    inlayMesh.position.set(inlay.x, inlay.y, inlay.z);
    inlayMesh.receiveShadow = !isSoftwareGl;
    mapGroup.add(freezeStaticMesh(inlayMesh));
  }

  // Build every ArenaBox with modular world-scaled grid UVs + clean architectural trim caps
  for (const box of mapDef.boxes) {
    buildArchitecturalBox(
      mapGroup,
      box,
      zoneMaterials[box.style],
      plinthMat,
      getMat,
      isSoftwareGl
    );
  }

  // Build angled ramps with clean side stringers
  for (const ramp of mapDef.ramps) {
    buildArchitecturalRamp(
      mapGroup,
      ramp,
      zoneMaterials[ramp.style],
      getMat,
      isSoftwareGl
    );
  }

  // Underground vault lighting + glowing subterranean ceiling strip fixtures (Map C)
  if (mapDef.hasUndergroundLights) {
    const stripMat = getMat(0x38bdf8, 0.2, 0.4, 0x38bdf8, 1.35);
    const stripGeo = new THREE.BoxGeometry(10, 0.14, 0.7);
    const stripCoords: Array<[number, number, number, number]> = [
      [0, -1.88, -26, 0],
      [0, -1.88, 26, 0],
      [-34, -1.88, -22, Math.PI / 2],
      [34, -1.88, 22, Math.PI / 2],
      [-56, -1.88, 0, Math.PI / 2],
      [56, -1.88, 0, Math.PI / 2],
    ];
    for (const [sx, sy, sz, ry] of stripCoords) {
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(sx, sy, sz);
      strip.rotation.y = ry;
      mapGroup.add(freezeStaticMesh(strip));
    }

    const ugLightCoords: Array<[number, number, number]> = [
      [0, -2.8, -26],
      [0, -2.8, 26],
      [-40, -2.8, 0],
      [40, -2.8, 0],
    ];
    for (const [lx, ly, lz] of ugLightCoords) {
      const pt = new THREE.PointLight(0xbae6fd, 2.2, 56, 1.35);
      pt.position.set(lx, ly, lz);
      mapGroup.add(pt);
    }
  }

  // Build High-Altitude Grapple Sky Rings (3-part composite suspended beacons)
  const bracketMat = getMat(0x1e293b, 0.35, 0.65);
  const ringCoreMat = getMat(0x06b6d4, 0.18, 0.25, 0x06b6d4, 1.5);
  const beaconMat = getMat(0xf59e0b, 0.2, 0.3, 0xf59e0b, 1.2);

  for (const gp of mapDef.grapplePoints) {
    const gpGroup = new THREE.Group();
    gpGroup.position.set(gp.x, gp.y, gp.z);

    // Part 1: Outer metallic housing ring
    const housing = new THREE.Mesh(
      new THREE.TorusGeometry(gp.radius * 0.72, 0.22, 8, 20),
      bracketMat
    );
    gpGroup.add(freezeStaticMesh(housing));

    // Part 2: Glowing cyan grapple lock ring
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(gp.radius * 0.5, 0.11, 8, 20),
      ringCoreMat
    );
    gpGroup.add(glowRing);
    grappleRings.push(glowRing);

    // Part 3: Central stabilizer diamond core
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(gp.radius * 0.24, 0),
      beaconMat
    );
    gpGroup.add(freezeStaticMesh(core));

    // Grounded structural mast for rings anchored directly above towers/bastions/bunkers
    if (
      gp.id.includes('tower') ||
      gp.id.includes('bastion') ||
      gp.id.includes('bunker') ||
      gp.id.includes('obelisk')
    ) {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, 6.6, 8),
        bracketMat
      );
      mast.position.y = -3.3;
      gpGroup.add(freezeStaticMesh(mast));
    }

    mapGroup.add(freezeStaticMesh(gpGroup));
  }
}

export function rebuildArenaMap(
  refs: ArenaVisualRefs,
  mapDef: ArenaMapDefinition,
  isSoftwareGl: boolean
): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  refs.mapGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry && !disposedGeos.has(obj.geometry)) {
      disposedGeos.add(obj.geometry);
      obj.geometry.dispose();
    }
  });
  refs.mapGroup.clear();
  refs.grappleRings.length = 0;

  populateArenaMapGroup(
    refs.mapGroup,
    refs.grappleRings,
    mapDef,
    refs.mapThemeRefs,
    isSoftwareGl
  );
  refs.activeMapId = mapDef.id;
}

export function buildArenaEnvironment(
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  initialMapScheme: MapColorScheme = getMapColorScheme(DEFAULT_MAP_COLOR_ID),
  initialMapDef: ArenaMapDefinition = MAP_A
): ArenaVisualRefs {
  const { canvas: gridCanvas, texture: modularGridTex } =
    createModularGridTexture(initialMapScheme);

  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const getMat = (
    color: number,
    roughness: number,
    metalness: number,
    emissive = 0x000000,
    emissiveIntensity = 0,
    useTileMap = false
  ) => {
    const key = `${color}_${roughness}_${metalness}_${emissive}_${emissiveIntensity}_${useTileMap ? 1 : 0}`;
    let mat = mats.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity,
        map: useTileMap ? modularGridTex : null,
      });
      mats.set(key, mat);
    }
    return mat;
  };

  // Dedicated per-zone textured materials so runtime map color switching updates all blocks/ramps cleanly
  const zoneStyles: ZoneStyle[] = [
    'floor',
    'neutral',
    'south',
    'north',
    'catwalk',
    'tower',
    'accent',
  ];
  const zoneMaterials = {} as Record<ZoneStyle, THREE.MeshStandardMaterial>;
  for (const style of zoneStyles) {
    const cfg = STYLE_COLORS[style];
    zoneMaterials[style] = new THREE.MeshStandardMaterial({
      color: initialMapScheme.styleMainColors[style],
      roughness: cfg.roughness,
      metalness: cfg.metalness,
      map: modularGridTex,
    });
  }

  const plinthMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.plinth,
    roughness: 0.72,
    metalness: 0.18,
  });

  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.outerGround,
    roughness: 0.9,
    metalness: 0.04,
  });

  const canopyPadMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.canopyPad,
    roughness: 0.82,
    metalness: 0.06,
    map: modularGridTex,
  });

  const southInlayMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.southInlay,
    roughness: 0.78,
    metalness: 0.06,
    map: modularGridTex,
  });

  const northInlayMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.northInlay,
    roughness: 0.78,
    metalness: 0.06,
    map: modularGridTex,
  });

  const mapGroup = new THREE.Group();
  const grappleRings: THREE.Mesh[] = [];
  populateArenaMapGroup(
    mapGroup,
    grappleRings,
    initialMapDef,
    {
      zoneMaterials,
      outerGroundMat,
      canopyPadMat,
      southInlayMat,
      northInlayMat,
      plinthMat,
      getMat,
    },
    isSoftwareGl
  );
  scene.add(mapGroup);

  // Surrounding distant architectural skyline monoliths, stadium pylons & terraced horizon cliffs
  const { skylineMonolithMat, skylineRidgeMat, skylineAccentMat } =
    buildSurroundingSkyline(scene, initialMapScheme);

  // Build First-Person Sniper Rifle Viewmodel (with two sculpted articulated arms)
  const {
    viewmodel,
    muzzleFlash,
    bolt,
    mag,
    sniperMaterials,
    armMaterials,
    armRig,
  } = buildSniperViewmodel();

  // Build Grapple Hook Tether Cable + Tip Hook
  const grappleLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 1, 6),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.5,
    })
  );
  grappleLine.visible = false;
  scene.add(grappleLine);

  const grappleTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.58, 6),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      roughness: 0.25,
      metalness: 0.7,
    })
  );
  grappleTip.visible = false;
  scene.add(grappleTip);

  return {
    mapGroup,
    activeMapId: initialMapDef.id,
    grappleRings,
    sniperViewmodel: viewmodel,
    sniperMuzzleFlash: muzzleFlash,
    sniperBolt: bolt,
    sniperMag: mag,
    sniperMaterials,
    armMaterials,
    armRig,
    mapThemeRefs: {
      gridCanvas,
      gridTexture: modularGridTex,
      zoneMaterials,
      outerGroundMat,
      canopyPadMat,
      southInlayMat,
      northInlayMat,
      plinthMat,
      skylineMonolithMat,
      skylineRidgeMat,
      skylineAccentMat,
      getMat,
    },
    grappleLine,
    grappleTip,
  };
}

export function applySniperColorScheme(
  refs: ArenaVisualRefs,
  scheme: SniperColorScheme
): void {
  refs.sniperMaterials.body.color.setHex(scheme.body);
  refs.sniperMaterials.metal.color.setHex(scheme.metal);
  refs.sniperMaterials.accent.color.setHex(scheme.accent);
  refs.sniperMaterials.accent.emissive.setHex(scheme.emissive);
  refs.sniperMaterials.lens.color.setHex(scheme.lens);
  refs.sniperMaterials.lens.emissive.setHex(scheme.accent);
}

export function applyViewmodelPlayerColorScheme(
  refs: ArenaVisualRefs,
  scheme: PlayerColorScheme
): void {
  refs.armMaterials.armor.color.setHex(scheme.armor);
  refs.armMaterials.underSuit.color.setHex(scheme.underSuit);
  refs.armMaterials.trim.color.setHex(scheme.trim);
  refs.armMaterials.trim.emissive.setHex(scheme.trim);
}

export function applyMapColorScheme(
  scene: THREE.Scene,
  refs: ArenaVisualRefs,
  scheme: MapColorScheme
): void {
  const { mapThemeRefs } = refs;
  drawModularGridTexture(mapThemeRefs.gridCanvas, scheme);
  mapThemeRefs.gridTexture.needsUpdate = true;

  (Object.keys(mapThemeRefs.zoneMaterials) as ZoneStyle[]).forEach((style) => {
    mapThemeRefs.zoneMaterials[style].color.setHex(
      scheme.styleMainColors[style]
    );
  });

  mapThemeRefs.outerGroundMat.color.setHex(scheme.outerGround);
  mapThemeRefs.canopyPadMat.color.setHex(scheme.canopyPad);
  mapThemeRefs.southInlayMat.color.setHex(scheme.southInlay);
  mapThemeRefs.northInlayMat.color.setHex(scheme.northInlay);
  mapThemeRefs.plinthMat.color.setHex(scheme.plinth);
  mapThemeRefs.skylineMonolithMat.color.setHex(scheme.skylineMonolith);
  mapThemeRefs.skylineRidgeMat.color.setHex(scheme.skylineRidge);
  mapThemeRefs.skylineAccentMat.color.setHex(scheme.skylineAccent);
  mapThemeRefs.skylineAccentMat.emissive.setHex(scheme.skylineAccent);

  if (scene.background instanceof THREE.Color) {
    scene.background.setHex(scheme.sky);
  } else {
    scene.background = new THREE.Color(scheme.sky);
  }
  if (scene.fog instanceof THREE.Fog) {
    scene.fog.color.setHex(scheme.fog);
  }
}

function buildArchitecturalBox(
  target: THREE.Object3D,
  box: ArenaBox,
  mainMat: THREE.MeshStandardMaterial,
  plinthMat: THREE.MeshStandardMaterial,
  getMat: (
    c: number,
    r: number,
    m: number,
    e?: number,
    ei?: number,
    useTileMap?: boolean
  ) => THREE.MeshStandardMaterial,
  isSoftwareGl: boolean
): void {
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;
  const d = box.maxZ - box.minZ;
  const cx = (box.minX + box.maxX) * 0.5;
  const cy = (box.minY + box.maxY) * 0.5;
  const cz = (box.minZ + box.maxZ) * 0.5;
  const palette = STYLE_COLORS[box.style];

  const mainGeo = new THREE.BoxGeometry(w, h, d);
  scaleBoxUVs(mainGeo, w, h, d);
  const mainMesh = new THREE.Mesh(mainGeo, mainMat);
  mainMesh.position.set(cx, cy, cz);
  mainMesh.castShadow =
    !isSoftwareGl && box.id !== 'floor-main' && box.id !== 'underground-floor';
  mainMesh.receiveShadow = !isSoftwareGl;
  target.add(freezeStaticMesh(mainMesh));

  if (box.trimmed) {
    // Upper architectural accent rim collar (contrasting lower roughness & higher metalness)
    const rimH = Math.min(0.28, h * 0.22);
    const rimMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, rimH, d + 0.16),
      getMat(
        palette.trim,
        Math.max(0.2, palette.roughness - 0.35),
        Math.min(0.85, palette.metalness + 0.35)
      )
    );
    rimMesh.position.set(cx, box.maxY - rimH * 0.5 - 0.02, cz);
    rimMesh.receiveShadow = !isSoftwareGl;
    target.add(freezeStaticMesh(rimMesh));

    // Grounded base plinth when resting on floor (supports both surface y=0 and underground y=-10)
    if ((box.minY === 0 || box.minY === -10) && h > 2.5 && !box.id.startsWith('border-')) {
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.32, 0.36, d + 0.32),
        plinthMat
      );
      plinth.position.set(cx, box.minY + 0.18, cz);
      plinth.receiveShadow = !isSoftwareGl;
      target.add(freezeStaticMesh(plinth));
    }
  }
}

function scaleRampUVs(
  geometry: THREE.BufferGeometry,
  run: number,
  rise: number,
  span: number
): void {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  if (!pos || !norm || !uv) return;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    if (Math.abs(nz) > 0.8) {
      // Front and back vertical triangular sidewalls
      uv.setXY(i, x / MODULAR_TILE_SIZE, y / MODULAR_TILE_SIZE);
    } else if (ny > 0.15) {
      // Sloped ramp walking surface aligned with modular tile size
      const slopeDist = Math.hypot(x, y);
      uv.setXY(i, z / MODULAR_TILE_SIZE, slopeDist / MODULAR_TILE_SIZE);
    } else if (Math.abs(nx) > 0.8) {
      // Vertical back wall
      uv.setXY(i, z / MODULAR_TILE_SIZE, y / MODULAR_TILE_SIZE);
    } else {
      // Bottom floor
      uv.setXY(i, x / MODULAR_TILE_SIZE, z / MODULAR_TILE_SIZE);
    }
  }
  uv.needsUpdate = true;
}

function buildArchitecturalRamp(
  target: THREE.Object3D,
  ramp: ArenaRamp,
  mainMat: THREE.MeshStandardMaterial,
  getMat: (
    c: number,
    r: number,
    m: number,
    e?: number,
    ei?: number,
    useTileMap?: boolean
  ) => THREE.MeshStandardMaterial,
  isSoftwareGl: boolean
): void {
  const w = ramp.maxX - ramp.minX;
  const d = ramp.maxZ - ramp.minZ;
  const rise = ramp.highY - ramp.lowY;
  const palette = STYLE_COLORS[ramp.style];

  // Wedge geometry built along Z or X
  const isNorthSouth = ramp.highSide === 'north' || ramp.highSide === 'south';
  const run = isNorthSouth ? d : w;
  const span = isNorthSouth ? w : d;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(run, 0);
  shape.lineTo(run, rise);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: false,
  });
  scaleRampUVs(extrudeGeo, run, rise, span);
  extrudeGeo.translate(-run / 2, 0, -span / 2);

  const mesh = new THREE.Mesh(extrudeGeo, mainMat);
  const cx = (ramp.minX + ramp.maxX) * 0.5;
  const cz = (ramp.minZ + ramp.maxZ) * 0.5;
  mesh.position.set(cx, ramp.lowY, cz);

  if (ramp.highSide === 'south') {
    mesh.rotation.y = -Math.PI / 2;
  } else if (ramp.highSide === 'north') {
    mesh.rotation.y = Math.PI / 2;
  } else if (ramp.highSide === 'west') {
    mesh.rotation.y = Math.PI;
  }
  mesh.castShadow = !isSoftwareGl;
  mesh.receiveShadow = !isSoftwareGl;
  target.add(freezeStaticMesh(mesh));

  // Trim rail stripe along slope top
  const length = Math.hypot(run, rise);
  const angle = Math.atan2(rise, run);
  const railGeo = new THREE.BoxGeometry(length, 0.22, 0.26);
  scaleBoxUVs(railGeo, length, 0.22, 0.26);
  const railMat = getMat(palette.trim, 0.72, 0.08, 0, 0, true);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, railMat);
    const localOffsetZ = side * (span * 0.5 - 0.14);
    if (isNorthSouth) {
      rail.position.set(
        cx + localOffsetZ,
        ramp.lowY + rise * 0.5 + 0.12,
        cz
      );
      rail.rotation.y = ramp.highSide === 'south' ? -Math.PI / 2 : Math.PI / 2;
    } else {
      rail.position.set(
        cx,
        ramp.lowY + rise * 0.5 + 0.12,
        cz + localOffsetZ
      );
      if (ramp.highSide === 'west') rail.rotation.y = Math.PI;
    }
    rail.rotation.z = angle;
    target.add(freezeStaticMesh(rail));
  }
}

function buildSurroundingSkyline(
  scene: THREE.Scene,
  initialMapScheme: MapColorScheme
): {
  skylineMonolithMat: THREE.MeshStandardMaterial;
  skylineRidgeMat: THREE.MeshStandardMaterial;
  skylineAccentMat: THREE.MeshStandardMaterial;
} {
  const skylineMonolithMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.skylineMonolith,
    roughness: 0.76,
    metalness: 0.16,
  });
  const skylineRidgeMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.skylineRidge,
    roughness: 0.84,
    metalness: 0.08,
  });
  const skylineAccentMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.skylineAccent,
    emissive: initialMapScheme.skylineAccent,
    emissiveIntensity: 1.15,
    roughness: 0.28,
    metalness: 0.45,
  });

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();

  // 1. Stepped Perimeter Apron / Foundation Skirt & Outer Stadium Buttresses hugging the 68m courtyard walls
  const apronSize = ARENA_HALF_SIZE + 12;
  const apronWidth = apronSize * 2;
  const apronThick = 10;
  const apronTransforms: Array<[number, number, number, number, number, number]> = [
    [0, -0.7, -apronSize + apronThick * 0.5, apronWidth, 2.6, apronThick],
    [0, -0.7, apronSize - apronThick * 0.5, apronWidth, 2.6, apronThick],
    [-apronSize + apronThick * 0.5, -0.7, 0, apronThick, 2.6, apronWidth - apronThick * 2],
    [apronSize - apronThick * 0.5, -0.7, 0, apronThick, 2.6, apronWidth - apronThick * 2],
  ];
  const apronInst = new THREE.InstancedMesh(unitBoxGeo, skylineRidgeMat, apronTransforms.length);
  apronTransforms.forEach(([x, y, z, sx, sy, sz], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    apronInst.setMatrixAt(i, dummy.matrix);
  });
  apronInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(apronInst));

  // Perimeter structural buttress ribs & glowing top beacons outside all 4 walls (8 per side = 32)
  const sidePositions = [-52, -36, -20, -8, 8, 20, 36, 52];
  const buttressInst = new THREE.InstancedMesh(unitBoxGeo, skylineMonolithMat, 32);
  const buttressGlowInst = new THREE.InstancedMesh(unitBoxGeo, skylineAccentMat, 32);
  let bIdx = 0;
  const wallOuter = ARENA_HALF_SIZE + 3;
  for (const side of [0, 1, 2, 3]) {
    for (const offset of sidePositions) {
      const isNS = side < 2;
      const sign = side === 0 || side === 2 ? -1 : 1;
      const bx = isNS ? offset : sign * (wallOuter + 3.2);
      const bz = isNS ? sign * (wallOuter + 3.2) : offset;
      dummy.position.set(bx, 5.5, bz);
      dummy.rotation.set(0, isNS ? 0 : Math.PI / 2, 0);
      dummy.scale.set(2.4, 15.0, 5.6);
      dummy.updateMatrix();
      buttressInst.setMatrixAt(bIdx, dummy.matrix);

      dummy.position.set(bx, 13.3, bz);
      dummy.scale.set(2.55, 0.55, 5.8);
      dummy.updateMatrix();
      buttressGlowInst.setMatrixAt(bIdx, dummy.matrix);
      bIdx++;
    }
  }
  buttressInst.computeBoundingSphere();
  buttressGlowInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(buttressInst));
  scene.add(freezeStaticMesh(buttressGlowInst));

  // 4 Cardinal Monumental Stadium Gateway Crests peeking cleanly above the N/S/E/W perimeter walls
  const crestInst = new THREE.InstancedMesh(unitBoxGeo, skylineMonolithMat, 4);
  const crestGlowInst = new THREE.InstancedMesh(unitBoxGeo, skylineAccentMat, 4);
  const cardinalCoords: Array<[number, number, number]> = [
    [0, -(wallOuter + 2.4), 0],
    [0, wallOuter + 2.4, 0],
    [-(wallOuter + 2.4), 0, Math.PI / 2],
    [wallOuter + 2.4, 0, Math.PI / 2],
  ];
  cardinalCoords.forEach(([cx, cz, ry], i) => {
    dummy.position.set(cx, 15.2, cz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(26, 7.6, 5.2);
    dummy.updateMatrix();
    crestInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx, 18.8, cz);
    dummy.scale.set(22, 0.8, 5.5);
    dummy.updateMatrix();
    crestGlowInst.setMatrixAt(i, dummy.matrix);
  });
  crestInst.computeBoundingSphere();
  crestGlowInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(crestInst));
  scene.add(freezeStaticMesh(crestGlowInst));

  // 4 Cardinal Canyon Causeway Beams extending from the arena into the outer horizon
  const causewayInst = new THREE.InstancedMesh(unitBoxGeo, skylineRidgeMat, 4);
  const causewayCoords: Array<[number, number, number]> = [
    [0, -138, 0],
    [0, 138, 0],
    [-138, 0, Math.PI / 2],
    [138, 0, Math.PI / 2],
  ];
  causewayCoords.forEach(([cx, cz, ry], i) => {
    dummy.position.set(cx, -1.6, cz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(16, 1.4, 128);
    dummy.updateMatrix();
    causewayInst.setMatrixAt(i, dummy.matrix);
  });
  causewayInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(causewayInst));

  // 2. Four Monumental Corner Stadium Pylons with Inward Cantilever Arms & Glowing Spines
  const cornerDist = ARENA_HALF_SIZE + 17;
  const corners: Array<[number, number]> = [
    [-cornerDist, -cornerDist],
    [cornerDist, -cornerDist],
    [-cornerDist, cornerDist],
    [cornerDist, cornerDist],
  ];
  const pylonBaseInst = new THREE.InstancedMesh(unitBoxGeo, skylineRidgeMat, 4);
  const pylonShaftInst = new THREE.InstancedMesh(unitBoxGeo, skylineMonolithMat, 4);
  const pylonArmInst = new THREE.InstancedMesh(unitBoxGeo, skylineMonolithMat, 4);
  const pylonGlowInst = new THREE.InstancedMesh(unitBoxGeo, skylineAccentMat, 8);

  corners.forEach(([cx, cz], i) => {
    const yawToCenter = Math.atan2(-cx, -cz);

    // Stepped base plinth
    dummy.position.set(cx, 6, cz);
    dummy.rotation.set(0, yawToCenter, 0);
    dummy.scale.set(14, 16, 14);
    dummy.updateMatrix();
    pylonBaseInst.setMatrixAt(i, dummy.matrix);

    // Tall corner pylon shaft
    dummy.position.set(cx, 25, cz);
    dummy.rotation.set(0, yawToCenter, 0);
    dummy.scale.set(9.2, 54, 9.2);
    dummy.updateMatrix();
    pylonShaftInst.setMatrixAt(i, dummy.matrix);

    // Cantilevered upper stadium truss arm reaching inward
    const inwardX = Math.sin(yawToCenter) * 7.5;
    const inwardZ = Math.cos(yawToCenter) * 7.5;
    dummy.position.set(cx + inwardX, 49.5, cz + inwardZ);
    dummy.rotation.set(0, yawToCenter, 0);
    dummy.scale.set(5.6, 4.2, 18);
    dummy.updateMatrix();
    pylonArmInst.setMatrixAt(i, dummy.matrix);

    // Vertical inner light spine
    dummy.position.set(cx + Math.sin(yawToCenter) * 4.75, 29, cz + Math.cos(yawToCenter) * 4.75);
    dummy.rotation.set(0, yawToCenter, 0);
    dummy.scale.set(1.2, 38, 0.7);
    dummy.updateMatrix();
    pylonGlowInst.setMatrixAt(i * 2, dummy.matrix);

    // Crown beacon bar on the inward cantilever
    dummy.position.set(cx + inwardX * 1.45, 51.8, cz + inwardZ * 1.45);
    dummy.rotation.set(0, yawToCenter, 0);
    dummy.scale.set(6.2, 1.3, 4.0);
    dummy.updateMatrix();
    pylonGlowInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  pylonBaseInst.computeBoundingSphere();
  pylonShaftInst.computeBoundingSphere();
  pylonArmInst.computeBoundingSphere();
  pylonGlowInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(pylonBaseInst));
  scene.add(freezeStaticMesh(pylonShaftInst));
  scene.add(freezeStaticMesh(pylonArmInst));
  scene.add(freezeStaticMesh(pylonGlowInst));

  // 3. Multi-Tiered Stepped Megacity Skyline Towers with Rooftop Spires & Glowing Light Fins
  const ringCount = 28;
  const towerBaseInst = new THREE.InstancedMesh(unitBoxGeo, skylineRidgeMat, ringCount);
  const monolithInst = new THREE.InstancedMesh(unitBoxGeo, skylineMonolithMat, ringCount);
  const towerCrownInst = new THREE.InstancedMesh(unitBoxGeo, skylineRidgeMat, ringCount);
  const spireInst = new THREE.InstancedMesh(unitBoxGeo, skylineMonolithMat, ringCount);
  const towerGlowInst = new THREE.InstancedMesh(unitBoxGeo, skylineAccentMat, ringCount * 2);

  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2 + 0.08;
    const dist = ARENA_HALF_SIZE + 44 + ((i * 23) % 48);
    const tx = Math.cos(a) * dist;
    const tz = Math.sin(a) * dist;
    const yaw = a + ((i % 2 === 0 ? 1 : -1) * 0.18);

    const w = 14 + ((i * 11) % 16);
    const h = 26 + ((i * 29) % 52);
    const d = 14 + ((i * 7) % 14);

    // Lower podium base
    dummy.position.set(tx, 6, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w * 1.28, 16, d * 1.28);
    dummy.updateMatrix();
    towerBaseInst.setMatrixAt(i, dummy.matrix);

    // Main skyscraper shaft
    dummy.position.set(tx, h * 0.5 - 2, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    monolithInst.setMatrixAt(i, dummy.matrix);

    // Stepped upper crown penthouse
    const crownH = 8 + (i % 4) * 3.5;
    dummy.position.set(tx, h - 2 + crownH * 0.5, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w * 0.64, crownH, d * 0.64);
    dummy.updateMatrix();
    towerCrownInst.setMatrixAt(i, dummy.matrix);

    // Rooftop communications / beacon spire
    const spireH = 8 + (i % 3) * 5;
    dummy.position.set(tx, h - 2 + crownH + spireH * 0.5, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1.1, spireH, 1.1);
    dummy.updateMatrix();
    spireInst.setMatrixAt(i, dummy.matrix);

    // Horizontal illuminated collar near the top of the main shaft
    dummy.position.set(tx, h - 5.2, tz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(w + 0.7, 1.1, d + 0.7);
    dummy.updateMatrix();
    towerGlowInst.setMatrixAt(i * 2, dummy.matrix);

    // Vertical illuminated light strip facing toward the arena
    const dirX = -Math.cos(a);
    const dirZ = -Math.sin(a);
    dummy.position.set(tx + dirX * (w * 0.45), h * 0.52, tz + dirZ * (d * 0.45));
    dummy.rotation.set(0, Math.atan2(dirX, dirZ), 0);
    dummy.scale.set(1.15, h * 0.68, 0.9);
    dummy.updateMatrix();
    towerGlowInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
  towerBaseInst.computeBoundingSphere();
  monolithInst.computeBoundingSphere();
  towerCrownInst.computeBoundingSphere();
  spireInst.computeBoundingSphere();
  towerGlowInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(towerBaseInst));
  scene.add(freezeStaticMesh(monolithInst));
  scene.add(freezeStaticMesh(towerCrownInst));
  scene.add(freezeStaticMesh(spireInst));
  scene.add(freezeStaticMesh(towerGlowInst));

  // 4. Outer Terraced Canyon Megaridge Ring framing the distant horizon
  const ridgeCount = 18;
  const plateauInst = new THREE.InstancedMesh(unitBoxGeo, skylineRidgeMat, ridgeCount);
  const ridgeStepInst = new THREE.InstancedMesh(unitBoxGeo, skylineMonolithMat, ridgeCount);
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2 + 0.14;
    const dist = ARENA_HALF_SIZE + 124 + (i % 2) * 14;
    const h = 18 + (i % 4) * 9;
    const rx = Math.cos(a) * dist;
    const rz = Math.sin(a) * dist;

    dummy.position.set(rx, h * 0.5 - 2, rz);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(42, h, 72);
    dummy.updateMatrix();
    plateauInst.setMatrixAt(i, dummy.matrix);

    const stepH = h * 0.65;
    dummy.position.set(rx * 0.94, stepH * 0.5 - 2, rz * 0.94);
    dummy.rotation.set(0, -a + 0.08, 0);
    dummy.scale.set(22, stepH, 52);
    dummy.updateMatrix();
    ridgeStepInst.setMatrixAt(i, dummy.matrix);
  }
  plateauInst.computeBoundingSphere();
  ridgeStepInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(plateauInst));
  scene.add(freezeStaticMesh(ridgeStepInst));

  return { skylineMonolithMat, skylineRidgeMat, skylineAccentMat };
}

const _ikUp = new THREE.Vector3(0, 1, 0);
const _ikToWrist = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikBend = new THREE.Vector3();
const _ikElbow = new THREE.Vector3();
const _ikWristClamped = new THREE.Vector3();
const _ikSegDir = new THREE.Vector3();

export const VM_LEFT_WRIST_REST = new THREE.Vector3(-0.024, -0.042, -0.31);
export const VM_RIGHT_WRIST_REST = new THREE.Vector3(0.024, -0.068, 0.135);

export function updateViewmodelArmLimb(
  limb: ViewmodelArmLimb,
  wristX: number,
  wristY: number,
  wristZ: number,
  handRotX: number,
  handRotY: number,
  handRotZ: number
): void {
  _ikWristClamped.set(wristX, wristY, wristZ);
  _ikToWrist.subVectors(_ikWristClamped, limb.shoulderPos);
  const rawDist = _ikToWrist.length();
  const minDist = Math.abs(limb.upperLen - limb.foreLen) + 0.02;
  const maxDist = limb.upperLen + limb.foreLen - 0.006;
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

  if (rawDist > 1e-5) {
    _ikDir.copy(_ikToWrist).divideScalar(rawDist);
  } else {
    _ikDir.set(0, 0, -1);
  }
  _ikWristClamped.copy(limb.shoulderPos).addScaledVector(_ikDir, dist);

  // Project pole hint orthogonal to shoulder->wrist vector
  const poleProj = limb.poleDir.dot(_ikDir);
  _ikBend.copy(limb.poleDir).addScaledVector(_ikDir, -poleProj);
  if (_ikBend.lengthSq() < 1e-6) {
    _ikBend.set(0, -1, 0);
  } else {
    _ikBend.normalize();
  }

  // Law of cosines for exact elbow joint position
  const a =
    (limb.upperLen * limb.upperLen - limb.foreLen * limb.foreLen + dist * dist) /
    (2 * dist);
  const hSq = Math.max(0, limb.upperLen * limb.upperLen - a * a);
  const h = Math.sqrt(hSq);
  _ikElbow
    .copy(limb.shoulderPos)
    .addScaledVector(_ikDir, a)
    .addScaledVector(_ikBend, h);

  // Upper arm: shoulder -> elbow
  limb.upperArm.position.copy(limb.shoulderPos);
  _ikSegDir.subVectors(_ikElbow, limb.shoulderPos).normalize();
  limb.upperArm.quaternion.setFromUnitVectors(_ikUp, _ikSegDir);

  // Seamless spherical elbow joint aligned gently toward pole
  limb.elbowJoint.position.copy(_ikElbow);
  limb.elbowJoint.quaternion.copy(limb.upperArm.quaternion);

  // Forearm: elbow -> wrist
  limb.forearm.position.copy(_ikElbow);
  _ikSegDir.subVectors(_ikWristClamped, _ikElbow).normalize();
  limb.forearm.quaternion.setFromUnitVectors(_ikUp, _ikSegDir);

  // Blocky wrist + articulated hand
  limb.wristJoint.position.copy(_ikWristClamped);
  limb.wristJoint.quaternion.copy(limb.forearm.quaternion);
  limb.handGroup.position.copy(_ikWristClamped);
  limb.handGroup.rotation.set(handRotX, handRotY, handRotZ);
}

function buildSniperViewmodel(): {
  viewmodel: THREE.Group;
  muzzleFlash: THREE.Mesh;
  bolt: THREE.Object3D;
  mag: THREE.Object3D;
  sniperMaterials: SniperMaterialRefs;
  armMaterials: PlayerViewmodelArmRefs;
  armRig: PlayerViewmodelArmRig;
} {
  const vm = new THREE.Group();

  const armArmorMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.45,
    metalness: 0.34,
  });
  const armUnderSuitMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.65,
    metalness: 0.2,
  });
  const armTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    roughness: 0.28,
    metalness: 0.5,
    emissive: 0xf87171,
    emissiveIntensity: 0.25,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.25,
  });

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.55,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.26,
    metalness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.25,
    metalness: 0.35,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
  });

  // 1. Tactical stock, rubber buttpad, adjustable cheek riser & pistol grip
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.095, 0.32), bodyMat);
  stock.position.set(0, -0.02, 0.24);
  vm.add(stock);

  const buttpad = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.122, 0.028), gunmetalMat);
  buttpad.position.set(0, -0.026, 0.405);
  vm.add(buttpad);

  const cheekRiser = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.18), gunmetalMat);
  cheekRiser.position.set(0, 0.038, 0.23);
  vm.add(cheekRiser);

  const cheekTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.16), accentMat);
  cheekTrim.position.set(0, 0.027, 0.23);
  vm.add(cheekTrim);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.115, 0.05), bodyMat);
  grip.position.set(0, -0.085, 0.11);
  grip.rotation.x = -0.34;
  vm.add(grip);

  const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.065), gunmetalMat);
  triggerGuard.position.set(0, -0.048, 0.048);
  vm.add(triggerGuard);

  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.012), accentMat);
  trigger.position.set(0, -0.044, 0.055);
  trigger.rotation.x = 0.25;
  vm.add(trigger);

  // 2. Machined receiver, ejection port, side accent rails & Picatinny top rail
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.09, 0.36), gunmetalMat);
  receiver.position.set(0, 0.01, -0.04);
  vm.add(receiver);

  const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.024, 0.092), bodyMat);
  ejectionPort.position.set(0.036, 0.024, -0.03);
  vm.add(ejectionPort);

  for (const side of [-1, 1]) {
    const flankStrip = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.01, 0.28), accentMat);
    flankStrip.position.set(side * 0.037, -0.005, -0.04);
    vm.add(flankStrip);
  }

  const picatinny = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.34), gunmetalMat);
  picatinny.position.set(0, 0.058, -0.06);
  vm.add(picatinny);

  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.008, 0.014), bodyMat);
    rib.position.set(0, 0.064, -0.2 + i * 0.055);
    vm.add(rib);
  }

  // 2b. Detailed detachable 10-round box magazine (group moves together on reload/inspect)
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.095, -0.06);
  magGroup.rotation.x = 0.08;

  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.145, 0.11), bodyMat);
  magGroup.add(magBody);

  const magFloorplate = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.118), gunmetalMat);
  magFloorplate.position.set(0, -0.074, 0);
  magGroup.add(magFloorplate);

  const magCapacityStrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.082, 0.018), accentMat);
  magCapacityStrip.position.set(0, -0.008, 0.02);
  magGroup.add(magCapacityStrip);

  vm.add(magGroup);

  // 3. Ventilated handguard forend + folded tactical bipod
  const forend = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.072, 0.34), bodyMat);
  forend.position.set(0, 0.0, -0.34);
  vm.add(forend);

  for (const side of [-1, 1]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.014, 0.25), gunmetalMat);
    sideRail.position.set(side * 0.034, 0.004, -0.34);
    vm.add(sideRail);

    for (let v = 0; v < 3; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.024), accentMat);
      vent.position.set(side * 0.033, 0.014, -0.26 - v * 0.075);
      vm.add(vent);
    }
  }

  const bipodBlock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.052), gunmetalMat);
  bipodBlock.position.set(0, -0.045, -0.45);
  vm.add(bipodBlock);

  for (const side of [-1, 1]) {
    const bipodLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), gunmetalMat);
    bipodLeg.rotation.x = Math.PI / 2;
    bipodLeg.position.set(side * 0.028, -0.046, -0.37);
    vm.add(bipodLeg);

    const bipodFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8), bodyMat);
    bipodFoot.rotation.x = Math.PI / 2;
    bipodFoot.position.set(side * 0.028, -0.046, -0.29);
    vm.add(bipodFoot);
  }

  // 4. Heavy fluted barrel + shroud collar
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.62, 10), gunmetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.024, -0.62);
  vm.add(barrel);

  const barrelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 12), accentMat);
  barrelCollar.rotation.x = Math.PI / 2;
  barrelCollar.position.set(0, 0.024, -0.53);
  vm.add(barrelCollar);

  // 5. Multi-baffle slotted muzzle brake + glowing crown
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.095), gunmetalMat);
  muzzle.position.set(0, 0.024, -0.94);
  vm.add(muzzle);

  for (const zOff of [-0.915, -0.955]) {
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.046, 0.014), bodyMat);
    baffle.position.set(0, 0.024, zOff);
    vm.add(baffle);
  }

  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 14), accentMat);
  muzzleRing.position.set(0, 0.024, -0.99);
  vm.add(muzzleRing);

  // 6. Articulated bolt handle + spherical bolt knob
  const boltGroup = new THREE.Group();
  boltGroup.position.set(0.034, 0.025, 0.02);

  const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.056, 8), gunmetalMat);
  boltStem.rotation.z = Math.PI / 2;
  boltStem.position.set(0.028, 0, 0);
  boltGroup.add(boltStem);

  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), accentMat);
  boltKnob.position.set(0.058, 0, 0);
  boltGroup.add(boltKnob);

  vm.add(boltGroup);

  // 7. Dual scope rings + precision optic tube + elevation & windage turrets
  for (const ringZ of [-0.03, -0.17]) {
    const mountPost = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.026), bodyMat);
    mountPost.position.set(0, 0.068, ringZ);
    vm.add(mountPost);

    const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 14), bodyMat);
    clampRing.position.set(0, 0.082, ringZ);
    vm.add(clampRing);
  }

  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.32, 12), gunmetalMat);
  scopeTube.rotation.x = Math.PI / 2;
  scopeTube.position.set(0, 0.082, -0.09);
  vm.add(scopeTube);

  const topTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 10), bodyMat);
  topTurret.position.set(0, 0.112, -0.1);
  vm.add(topTurret);

  const topTurretCap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.006, 10), accentMat);
  topTurretCap.position.set(0, 0.125, -0.1);
  vm.add(topTurretCap);

  const sideTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 10), bodyMat);
  sideTurret.rotation.z = Math.PI / 2;
  sideTurret.position.set(0.03, 0.082, -0.1);
  vm.add(sideTurret);

  const sideTurretCap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.006, 10), accentMat);
  sideTurretCap.rotation.z = Math.PI / 2;
  sideTurretCap.position.set(0.042, 0.082, -0.1);
  vm.add(sideTurretCap);

  // 8. Scope objective bell + rear ocular ring + glowing optical lenses
  const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.08, 12), gunmetalMat);
  scopeBell.rotation.x = Math.PI / 2;
  scopeBell.position.set(0, 0.082, -0.27);
  vm.add(scopeBell);

  const opticRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 8, 16), accentMat);
  opticRing.position.set(0, 0.082, -0.31);
  vm.add(opticRing);

  const rearBell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.05, 12), gunmetalMat);
  rearBell.rotation.x = Math.PI / 2;
  rearBell.position.set(0, 0.082, 0.05);
  vm.add(rearBell);

  const rearAccentRing = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.004, 8, 16), accentMat);
  rearAccentRing.position.set(0, 0.082, 0.072);
  vm.add(rearAccentRing);

  const scopeRear = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 12), lensMat);
  scopeRear.rotation.x = Math.PI / 2;
  scopeRear.position.set(0, 0.082, 0.074);
  vm.add(scopeRear);

  // Muzzle flash cone (briefly visible on shot)
  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.28, 8),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
    })
  );
  muzzleFlash.rotation.x = -Math.PI / 2;
  muzzleFlash.position.set(0, 0.024, -1.12);
  muzzleFlash.visible = false;
  vm.add(muzzleFlash);

  // 9. Chunky Blocky Tactical First-Person TWO ARMS & ARMORED GAUNTLET HANDS
  const buildArmLimb = (
    side: 'left' | 'right',
    shoulderPos: THREE.Vector3,
    poleDir: THREE.Vector3,
    upperLen: number,
    foreLen: number
  ): ViewmodelArmLimb => {
    const sign = side === 'left' ? -1 : 1;

    // Chunky blocky upper-arm armor module
    const upperArm = new THREE.Group();
    const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(0.104, upperLen, 0.104), armUnderSuitMat);
    upperMesh.position.set(0, upperLen * 0.5, 0);
    upperArm.add(upperMesh);

    const upperShoulderArmor = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.092, 0.124), armArmorMat);
    upperShoulderArmor.position.set(0, upperLen - 0.046, 0);
    upperArm.add(upperShoulderArmor);
    vm.add(upperArm);

    // Blocky armored elbow joint
    const elbowJoint = new THREE.Group();
    const elbowBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), armUnderSuitMat);
    elbowJoint.add(elbowBox);
    const elbowPad = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.086, 0.056), armArmorMat);
    elbowPad.position.set(0, 0, sign * 0.036);
    elbowJoint.add(elbowPad);
    vm.add(elbowJoint);

    // Chunky blocky forearm bracer
    const forearm = new THREE.Group();
    const foreMesh = new THREE.Mesh(new THREE.BoxGeometry(0.102, foreLen, 0.102), armArmorMat);
    foreMesh.position.set(0, foreLen * 0.5, 0);
    forearm.add(foreMesh);

    const foreArmorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.028, foreLen * 0.72, 0.076), armTrimMat);
    foreArmorPlate.position.set(sign * 0.042, foreLen * 0.5, 0);
    forearm.add(foreArmorPlate);

    const foreUnderPad = new THREE.Mesh(new THREE.BoxGeometry(0.074, foreLen * 0.78, 0.026), armUnderSuitMat);
    foreUnderPad.position.set(0, foreLen * 0.46, -0.044);
    forearm.add(foreUnderPad);

    const wristCuff = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.042, 0.114), armTrimMat);
    wristCuff.position.set(0, foreLen - 0.024, 0);
    forearm.add(wristCuff);
    if (side === 'left') {
      const grappleLauncherPod = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.064), gunmetalMat);
      grappleLauncherPod.position.set(-0.062, foreLen * 0.62, -0.01);
      forearm.add(grappleLauncherPod);

      const grappleSpool = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 10), armTrimMat);
      grappleSpool.rotation.z = Math.PI / 2;
      grappleSpool.position.set(-0.072, foreLen * 0.66, -0.01);
      forearm.add(grappleSpool);
    }
    vm.add(forearm);

    // Blocky wrist joint
    const wristJoint = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072, 0.088), gloveMat);
    vm.add(wristJoint);

    // Chunky blocky armored tactical glove hand
    const handGroup = new THREE.Group();
    if (side === 'left') {
      // Cradles the left/bottom of the rifle forend cleanly
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.058, 0.104), gloveMat);
      palm.position.set(0.012, 0.012, -0.042);
      handGroup.add(palm);

      const knuckleArmor = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.054, 0.086), armArmorMat);
      knuckleArmor.position.set(-0.028, 0.018, -0.044);
      handGroup.add(knuckleArmor);

      const gauntletTrim = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.02, 0.072), armTrimMat);
      gauntletTrim.position.set(-0.03, 0.018, -0.042);
      handGroup.add(gauntletTrim);

      // Thumb resting along upper-left side of handguard
      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.076), gloveMat);
      thumb.position.set(-0.016, 0.042, -0.052);
      thumb.rotation.set(0.22, -0.18, -0.2);
      handGroup.add(thumb);

      // 4 chunky fingers curling underneath the forend rail
      for (let f = 0; f < 4; f++) {
        const fz = -0.016 - f * 0.02;
        const finger = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.032, 0.017), gloveMat);
        finger.position.set(0.036, 0.008, fz);
        finger.rotation.z = 0.25;
        handGroup.add(finger);
      }
    } else {
      // Right trigger hand firmly gripping the pistol grip
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.088, 0.088), gloveMat);
      palm.position.set(-0.012, 0.004, -0.038);
      handGroup.add(palm);

      const knuckleArmor = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.074, 0.074), armArmorMat);
      knuckleArmor.position.set(0.024, 0.008, -0.04);
      handGroup.add(knuckleArmor);

      const gauntletTrim = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.064), armTrimMat);
      gauntletTrim.position.set(0.026, 0.024, -0.038);
      handGroup.add(gauntletTrim);

      const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.036, 0.068), gloveMat);
      thumb.position.set(-0.044, 0.024, -0.038);
      thumb.rotation.set(-0.35, -0.28, -0.35);
      handGroup.add(thumb);

      const indexFinger = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.078), gloveMat);
      indexFinger.position.set(-0.022, 0.024, -0.078);
      indexFinger.rotation.x = 0.14;
      handGroup.add(indexFinger);

      for (let f = 0; f < 3; f++) {
        const fy = 0.002 - f * 0.022;
        const finger = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.019, 0.058), gloveMat);
        finger.position.set(-0.034, fy, -0.066);
        finger.rotation.y = 0.48;
        handGroup.add(finger);
      }
    }
    vm.add(handGroup);

    return {
      shoulderPos,
      poleDir: poleDir.clone().normalize(),
      upperLen,
      foreLen,
      upperArm,
      elbowJoint,
      forearm,
      wristJoint,
      handGroup,
    };
  };

  const armRig: PlayerViewmodelArmRig = {
    left: buildArmLimb(
      'left',
      new THREE.Vector3(-0.52, -0.14, 0.16),
      new THREE.Vector3(-0.55, -0.65, 0.18),
      0.40,
      0.40
    ),
    right: buildArmLimb(
      'right',
      new THREE.Vector3(0.36, -0.11, 0.34),
      new THREE.Vector3(0.78, -0.34, 0.15),
      0.27,
      0.27
    ),
  };

  updateViewmodelArmLimb(
    armRig.left,
    VM_LEFT_WRIST_REST.x,
    VM_LEFT_WRIST_REST.y,
    VM_LEFT_WRIST_REST.z,
    0,
    0,
    0
  );
  updateViewmodelArmLimb(
    armRig.right,
    VM_RIGHT_WRIST_REST.x,
    VM_RIGHT_WRIST_REST.y,
    VM_RIGHT_WRIST_REST.z,
    0,
    0,
    0
  );

  // Rest position in first-person right corner with both arms clearly visible inside FOV
  vm.position.set(0.23, -0.18, -0.64);

  return {
    viewmodel: vm,
    muzzleFlash,
    bolt: boltGroup,
    mag: magGroup,
    sniperMaterials: {
      body: bodyMat,
      metal: gunmetalMat,
      accent: accentMat,
      lens: lensMat,
    },
    armMaterials: {
      armor: armArmorMat,
      underSuit: armUnderSuitMat,
      trim: armTrimMat,
    },
    armRig,
  };
}

export function createBotRig(
  archetype: BotArchetype,
  isSoftwareGl: boolean
): BotVisualRig {
  const group = new THREE.Group();
  const visualRoot = new THREE.Group();
  visualRoot.scale.setScalar(CHARACTER_SCALE);
  group.add(visualRoot);
  const bodyParts: THREE.Mesh[] = [];

  const palette =
    archetype === 'overwatch'
      ? { armor: 0x312e81, under: 0x1e1b4b, trim: 0x8b5cf6, visor: 0xd8b4fe }
      : archetype === 'rusher'
        ? { armor: 0x9a3412, under: 0x431407, trim: 0xf97316, visor: 0xfed7aa }
        : { armor: 0x9f1239, under: 0x4c0519, trim: 0xf43f5e, visor: 0xfecdd3 };

  const armorMat = new THREE.MeshStandardMaterial({
    color: palette.armor,
    roughness: 0.42,
    metalness: 0.38,
  });
  const underArmorMat = new THREE.MeshStandardMaterial({
    color: palette.under,
    roughness: 0.62,
    metalness: 0.25,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    emissive: palette.trim,
    emissiveIntensity: 0.42,
    roughness: 0.28,
    metalness: 0.55,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: palette.visor,
    emissive: palette.trim,
    emissiveIntensity: 1.4,
    roughness: 0.14,
    metalness: 0.35,
  });

  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    flashable = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = !isSoftwareGl;
    parent.add(mesh);
    if (flashable) {
      bodyParts.push(mesh);
    }
    return mesh;
  };

  // 1. Articulated Dual Mech Legs (pivoted at hips y = 0.80)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.17, 0.80, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.17, 0.80, 0);
  visualRoot.add(leftLeg);
  visualRoot.add(rightLeg);

  const thighGeo = new THREE.BoxGeometry(0.20, 0.38, 0.23);
  const kneeGeo = new THREE.BoxGeometry(0.18, 0.14, 0.11);
  const shinGeo = new THREE.BoxGeometry(0.22, 0.36, 0.25);
  const bootGeo = new THREE.BoxGeometry(0.24, 0.13, 0.34);

  for (const leg of [leftLeg, rightLeg]) {
    addPart(leg, thighGeo, underArmorMat, 0, -0.19, 0);
    addPart(leg, kneeGeo, trimMat, 0, -0.36, 0.09, 0, 0, 0, false);
    addPart(leg, shinGeo, armorMat, 0, -0.54, -0.01);
    addPart(leg, bootGeo, underArmorMat, 0, -0.735, 0.04);
  }

  // 2. Armored Upper Chassis (pivoted at waist y = 0.80, facing +Z)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.80, 0);
  visualRoot.add(upperBody);

  // Pelvis + Waist Core
  addPart(upperBody, new THREE.BoxGeometry(0.54, 0.17, 0.33), underArmorMat, 0, 0.04, 0);
  addPart(upperBody, new THREE.BoxGeometry(0.58, 0.06, 0.36), trimMat, 0, 0.09, 0, 0, 0, 0, false);

  // Layered Chest Torso + Glowing Reactor Core
  addPart(upperBody, new THREE.BoxGeometry(0.68, 0.54, 0.40), armorMat, 0, 0.36, 0);
  addPart(upperBody, new THREE.BoxGeometry(0.52, 0.34, 0.10), underArmorMat, 0, 0.39, 0.20);
  addPart(upperBody, new THREE.BoxGeometry(0.22, 0.16, 0.05), visorMat, 0, 0.42, 0.24, 0, 0, Math.PI / 4, false);

  // Rear Sensor & Jet Thruster Pack
  addPart(upperBody, new THREE.BoxGeometry(0.42, 0.42, 0.22), underArmorMat, 0, 0.38, -0.26);
  const thrusterGeo = new THREE.CylinderGeometry(0.075, 0.105, 0.28, 8);
  for (const side of [-1, 1] as const) {
    addPart(upperBody, thrusterGeo, gunmetalMat, side * 0.15, 0.34, -0.35, -0.18, 0, 0);
    addPart(upperBody, new THREE.BoxGeometry(0.24, 0.20, 0.36), armorMat, side * 0.44, 0.50, 0, 0, 0, side * -0.2);
    addPart(upperBody, new THREE.BoxGeometry(0.26, 0.06, 0.30), trimMat, side * 0.45, 0.58, 0, 0, 0, side * -0.2, false);
  }

  // 3. Detailed Tactical Bot Helmet + Archetype Headgear + Glowing Visor (+Z facing)
  addPart(upperBody, new THREE.BoxGeometry(0.38, 0.38, 0.40), armorMat, 0, 0.80, 0);
  addPart(upperBody, new THREE.BoxGeometry(0.42, 0.09, 0.44), trimMat, 0, 0.96, 0.01, 0, 0, 0, false);
  const visorMesh = addPart(upperBody, new THREE.BoxGeometry(0.34, 0.13, 0.10), visorMat, 0, 0.81, 0.19, 0, 0, 0, false);

  if (archetype === 'overwatch') {
    // Tall sniper optic rangefinder antenna & mono-sensor pod
    addPart(upperBody, new THREE.BoxGeometry(0.06, 0.28, 0.06), trimMat, -0.18, 1.06, -0.06, -0.12, 0, 0, false);
    addPart(upperBody, new THREE.BoxGeometry(0.14, 0.12, 0.16), gunmetalMat, 0.13, 0.84, 0.22);
  } else if (archetype === 'rusher') {
    // Aggressive swept combat fins / horns
    for (const side of [-1, 1] as const) {
      addPart(upperBody, new THREE.BoxGeometry(0.07, 0.22, 0.14), trimMat, side * 0.17, 1.03, 0.06, 0.35, 0, side * -0.2, false);
    }
  } else {
    // Marksman tactical fin ridge & side ear armor
    addPart(upperBody, new THREE.BoxGeometry(0.08, 0.11, 0.38), armorMat, 0, 1.03, -0.02);
    for (const side of [-1, 1] as const) {
      addPart(upperBody, new THREE.BoxGeometry(0.06, 0.18, 0.20), trimMat, side * 0.21, 0.80, 0, 0, 0, 0, false);
    }
  }

  // 4. Two Articulated Bot Arms Firmly Gripping Multi-Part Sniper Rifle (+Z direction)
  const armUp = new THREE.Vector3(0, 1, 0);
  const armSegGeo = new THREE.BoxGeometry(0.135, 1, 0.135);
  const elbowGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
  const gloveGeo = new THREE.BoxGeometry(0.13, 0.12, 0.14);

  const addBotLimb = (start: THREE.Vector3, end: THREE.Vector3) => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(armUp, dir.normalize());
    const seg = new THREE.Mesh(armSegGeo, underArmorMat);
    seg.position.copy(mid);
    seg.quaternion.copy(quat);
    seg.scale.set(1, len, 1);
    seg.castShadow = !isSoftwareGl;
    upperBody.add(seg);
    bodyParts.push(seg);
  };

  // Right trigger arm
  const rShoulder = new THREE.Vector3(0.41, 0.44, 0.0);
  const rElbow = new THREE.Vector3(0.46, 0.22, 0.08);
  const rHand = new THREE.Vector3(0.20, 0.19, 0.22);
  addBotLimb(rShoulder, rElbow);
  addBotLimb(rElbow, rHand);
  addPart(upperBody, elbowGeo, armorMat, rElbow.x, rElbow.y, rElbow.z);
  addPart(upperBody, gloveGeo, trimMat, rHand.x, rHand.y, rHand.z, 0, 0, 0, false);

  // Left support arm reaching across to rifle handguard
  const lShoulder = new THREE.Vector3(-0.41, 0.44, 0.0);
  const lElbow = new THREE.Vector3(-0.24, 0.17, 0.28);
  const lHand = new THREE.Vector3(0.20, 0.21, 0.52);
  addBotLimb(lShoulder, lElbow);
  addBotLimb(lElbow, lHand);
  addPart(upperBody, elbowGeo, armorMat, lElbow.x, lElbow.y, lElbow.z);
  addPart(upperBody, gloveGeo, trimMat, lHand.x, lHand.y, lHand.z, 0, 0, 0, false);

  // 5. Multi-Part Bot Sniper / Rail Rifle
  const rifleGroup = new THREE.Group();
  rifleGroup.position.set(0.20, 0.26, 0.38);
  upperBody.add(rifleGroup);

  addPart(rifleGroup, new THREE.BoxGeometry(0.085, 0.105, 0.46), gunmetalMat, 0, 0, 0);
  addPart(rifleGroup, new THREE.BoxGeometry(0.09, 0.028, 0.36), trimMat, 0, 0.02, -0.02, 0, 0, 0, false);
  addPart(rifleGroup, new THREE.BoxGeometry(0.055, 0.12, 0.06), gunmetalMat, 0, -0.08, -0.15, 0.25, 0, 0);
  addPart(rifleGroup, new THREE.BoxGeometry(0.06, 0.12, 0.10), underArmorMat, 0, -0.10, 0.04, -0.12, 0, 0);
  addPart(rifleGroup, new THREE.BoxGeometry(0.065, 0.11, 0.24), underArmorMat, 0, -0.015, -0.32);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.56, 8), gunmetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.46);
  rifleGroup.add(barrel);
  bodyParts.push(barrel);

  addPart(rifleGroup, new THREE.BoxGeometry(0.055, 0.055, 0.09), trimMat, 0, 0.02, 0.76, 0, 0, 0, false);

  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.28, 8), gunmetalMat);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.085, 0.04);
  rifleGroup.add(scope);
  addPart(rifleGroup, new THREE.BoxGeometry(0.036, 0.036, 0.02), visorMat, 0, 0.085, 0.18, 0, 0, 0, false);

  // Soft radial contact shadow disc grounded at y = 0.02
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 16),
    new THREE.MeshBasicMaterial({
      color: 0x090d16,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  visualRoot.add(shadowDisc);

  // Telegraph sniper laser beam (kept at 1:1 world scale on group so beam length matches distance)
  const beamGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 0.5);
  const telegraphBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: palette.trim,
      transparent: true,
      opacity: 0.82,
    })
  );
  telegraphBeam.position.set(0.20 * CHARACTER_SCALE, 1.14 * CHARACTER_SCALE, 0.56 * CHARACTER_SCALE);
  telegraphBeam.visible = false;
  group.add(telegraphBeam);

  // 1-to-1 Combat Hitbox Wireframes (toggled from Pause -> Gameplay -> Toggle Hitbox)
  const hitboxGroup = new THREE.Group();
  const bodyHitboxMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(BOT_BODY_RADIUS, BOT_BODY_RADIUS, BOT_BODY_HEIGHT, 14, 2),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
  );
  bodyHitboxMesh.position.y = BOT_BODY_HEIGHT / 2;
  hitboxGroup.add(bodyHitboxMesh);

  const headHitboxMesh = new THREE.Mesh(
    new THREE.SphereGeometry(BOT_HEAD_RADIUS, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      wireframe: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  headHitboxMesh.position.y = BOT_HEAD_CENTER_Y;
  hitboxGroup.add(headHitboxMesh);

  hitboxGroup.visible = false;
  group.add(hitboxGroup);

  return {
    group,
    upperBody,
    leftLeg,
    rightLeg,
    rifleGroup,
    bodyParts,
    visorMesh,
    shadowDisc,
    telegraphBeam,
    hitboxGroup,
    baseColor: new THREE.Color(palette.armor),
  };
}

export function createRemotePlayerRig(
  isSoftwareGl: boolean,
  playerColor?: PlayerColorScheme,
  sniperScheme?: SniperColorScheme,
  isEnemy = true
): RemotePlayerRig {
  const group = new THREE.Group();
  const upperBody = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const bodyParts: THREE.Mesh[] = [];
  const accentParts: THREE.Mesh[] = [];
  const outlineParts: THREE.Mesh[] = [];

  // Distinctive player character color palette based on chosen character color
  const armorHex = playerColor ? playerColor.armor : (isEnemy ? 0xdc2626 : 0x2563eb);
  const underSuitHex = playerColor ? playerColor.underSuit : (isEnemy ? 0x7f1d1d : 0x1e3a8a);
  const trimHex = playerColor ? playerColor.trim : (isEnemy ? 0xff2846 : 0x38bdf8);
  const visorHex = playerColor ? playerColor.visor : (isEnemy ? 0xff758f : 0x7dd3fc);
  const rifleHex = sniperScheme ? sniperScheme.accent : trimHex;
  const rifleBodyHex = sniperScheme ? sniperScheme.body : 0x1e293b;

  const armorMat = new THREE.MeshStandardMaterial({
    color: armorHex,
    roughness: 0.36,
    metalness: 0.44,
  });
  const underSuitMat = new THREE.MeshStandardMaterial({
    color: underSuitHex,
    roughness: 0.72,
    metalness: 0.16,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.30,
    metalness: 0.76,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.22,
    metalness: 0.65,
    emissive: trimHex,
    emissiveIntensity: isEnemy ? 0.58 : 0.46,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorHex,
    emissive: trimHex,
    emissiveIntensity: 1.5,
    roughness: 0.10,
    metalness: 0.38,
  });
  const rifleBodyMat = new THREE.MeshStandardMaterial({
    color: rifleBodyHex,
    roughness: 0.36,
    metalness: 0.62,
  });
  const rifleAccentMat = new THREE.MeshStandardMaterial({
    color: rifleHex,
    roughness: 0.24,
    metalness: 0.55,
    emissive: rifleHex,
    emissiveIntensity: 0.45,
  });
  const outlineMat = new THREE.MeshBasicMaterial({
    color: trimHex,
    side: THREE.BackSide,
  });

  const geos = getSharedRemoteGeos();

  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    trackAs: 'body' | 'accent' | 'none' = 'body',
    castShadow = false
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = !isSoftwareGl && castShadow;
    parent.add(mesh);
    if (trackAs === 'body') bodyParts.push(mesh);
    else if (trackAs === 'accent') accentParts.push(mesh);
    return mesh;
  };

  // 1. Articulated Athletic Armored Legs (hip pivot at y = 0.84)
  const buildLeg = (legGroup: THREE.Group, side: -1 | 1) => {
    legGroup.position.set(side * 0.165, 0.84, 0);
    // Hip ball joint + contoured thigh
    addPart(legGroup, geos.hipJoint, underSuitMat, 0, -0.02, 0, 0, 0, 0, 'body', false);
    addPart(legGroup, geos.thigh, underSuitMat, 0, -0.21, 0, 0, 0, 0, 'body', false);
    addPart(legGroup, geos.thighPlate, armorMat, side * 0.088, -0.20, -0.01, 0, 0, side * -0.08, 'body', false);
    // Spherical knee hinge + beveled knee guard
    addPart(legGroup, geos.kneeJoint, gunmetalMat, 0, -0.41, 0, 0, 0, 0, 'body', false);
    addPart(legGroup, geos.kneeGuard, trimMat, 0, -0.41, -0.095, 0.16, 0, 0, 'accent', false);
    // Tapered shin greave + rear calf thruster fin
    addPart(legGroup, geos.shin, armorMat, 0, -0.59, 0.005, 0, 0, 0, 'body', false);
    addPart(legGroup, geos.calfFin, gunmetalMat, 0, -0.56, 0.095, -0.14, 0, 0, 'body', false);
    // Multi-part tactical boot (upper + thick sole + armored toe cap)
    addPart(legGroup, geos.bootUpper, armorMat, 0, -0.755, 0.01, 0, 0, 0, 'body', false);
    addPart(legGroup, geos.bootToe, gunmetalMat, 0, -0.77, -0.125, 0.06, 0, 0, 'body', false);
    addPart(legGroup, geos.bootSole, gunmetalMat, 0, -0.81, -0.035, 0, 0, 0, 'body', false);
    bodyRoot.add(legGroup);
  };
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(CHARACTER_SCALE);
  group.add(bodyRoot);
  buildLeg(leftLeg, -1);
  buildLeg(rightLeg, 1);

  // Pelvis guard, tactical belt, front buckle & dual waist utility pouches
  addPart(bodyRoot, geos.pelvis, armorMat, 0, 0.87, 0, 0, 0, 0, 'body', false);
  addPart(bodyRoot, geos.beltTrim, gunmetalMat, 0, 0.945, 0, 0, 0, 0, 'body', false);
  addPart(bodyRoot, geos.beltBuckle, trimMat, 0, 0.945, -0.165, 0, 0, 0, 'accent', false);
  for (const side of [-1, 1] as const) {
    addPart(bodyRoot, geos.waistPouch, underSuitMat, side * 0.275, 0.90, 0.02, 0, 0, side * -0.1, 'body', false);
  }

  // 2. Upper Body Pivot (tilts vertically with aim pitch; -Z is forward)
  upperBody.position.y = 1.02;
  bodyRoot.add(upperBody);

  // Tapered abdominal core + sculpted beveled chest cuirass + glowing sternum core
  addPart(upperBody, geos.abCore, underSuitMat, 0, 0.04, 0.01, 0, 0, 0, 'body', false);
  addPart(upperBody, geos.chest, armorMat, 0, 0.27, 0, 0, 0, 0, 'body', true);
  addPart(upperBody, geos.chestPlate, armorMat, 0, 0.28, -0.175, -0.06, 0, 0, 'body', false);
  addPart(upperBody, geos.chestCoreGlow, trimMat, 0, 0.30, -0.21, -0.06, 0, Math.PI / 4, 'accent', false);
  addPart(upperBody, geos.collarGuard, gunmetalMat, 0, 0.525, 0, 0, 0, 0, 'body', false);

  // Sculpted Angled Shoulder Pauldrons & Recessed Shoulder Ball Joints
  for (const side of [-1, 1] as const) {
    addPart(upperBody, geos.shoulderJoint, underSuitMat, side * 0.36, 0.38, 0, 0, 0, 0, 'body', false);
    addPart(
      upperBody,
      geos.pauldron,
      armorMat,
      side * 0.425,
      0.43,
      0,
      0,
      0,
      side * -0.28,
      'body',
      false
    );
    addPart(
      upperBody,
      geos.pauldronTrim,
      trimMat,
      side * 0.485,
      0.44,
      0,
      0,
      0,
      side * -0.28,
      'accent',
      false
    );
  }

  // Skyhook Grapple Jump-Kit Backpack (beveled pack + central spool + twin flared thrusters)
  addPart(upperBody, geos.backpack, armorMat, 0, 0.29, 0.23, 0.06, 0, 0, 'body', false);
  addPart(upperBody, geos.packSpool, gunmetalMat, 0, 0.32, 0.315, 0, 0, Math.PI / 2, 'body', false);
  for (const side of [-1, 1] as const) {
    addPart(upperBody, geos.pod, gunmetalMat, side * 0.145, 0.22, 0.31, 0.22, 0, side * 0.12, 'body', false);
    addPart(upperBody, geos.podGlow, trimMat, side * 0.16, 0.09, 0.34, 0.22, 0, side * 0.12, 'accent', false);
  }

  // 3. Tactical Reconnaissance Helmet + Jaw Cowl + Panoramic Visor + Comm Antenna
  addPart(upperBody, geos.helmetDome, armorMat, 0, 0.725, 0.005, 0, 0, 0, 'body', true);
  addPart(upperBody, geos.helmetShell, armorMat, 0, 0.71, 0.005, 0, 0, 0, 'body', false);
  addPart(upperBody, geos.jawGuard, gunmetalMat, 0, 0.605, -0.075, 0.12, 0, 0, 'body', false);
  addPart(upperBody, geos.brow, armorMat, 0, 0.825, -0.01, 0.08, 0, 0, 'body', false);
  for (const side of [-1, 1] as const) {
    addPart(upperBody, geos.earPod, trimMat, side * 0.175, 0.70, 0.01, 0, 0, Math.PI / 2, 'accent', false);
  }
  addPart(upperBody, geos.commAntenna, gunmetalMat, -0.18, 0.84, 0.06, -0.12, 0, 0.06, 'body', false);

  const visorMesh = new THREE.Mesh(geos.visor, visorMat);
  visorMesh.position.set(0, 0.70, -0.04);
  upperBody.add(visorMesh);

  // Articulated Biceps + Elbow Pads + Forearm Bracers + Gauntlet Gloves
  const armUp = new THREE.Vector3(0, 1, 0);
  const addLimbSegment = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    geo: THREE.BufferGeometry,
    mat: THREE.Material
  ): THREE.Mesh => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(armUp, dir.normalize());

    const seg = new THREE.Mesh(geo, mat);
    seg.position.copy(mid);
    seg.quaternion.copy(quat);
    seg.scale.set(1, len, 1);
    upperBody.add(seg);
    bodyParts.push(seg);
    return seg;
  };

  // Right trigger arm: shoulder -> elbow -> pistol grip hand
  const rShoulder = new THREE.Vector3(0.36, 0.36, 0.0);
  const rElbow = new THREE.Vector3(0.42, 0.15, -0.06);
  const rHandPos = new THREE.Vector3(0.20, 0.11, -0.23);
  addLimbSegment(rShoulder, rElbow, geos.armBicep, underSuitMat);
  addLimbSegment(rElbow, rHandPos, geos.armForearm, armorMat);
  addPart(upperBody, geos.elbowJoint, gunmetalMat, rElbow.x, rElbow.y, rElbow.z, 0, 0, 0, 'body', false);
  addPart(upperBody, geos.elbowPad, armorMat, rElbow.x + 0.03, rElbow.y, rElbow.z + 0.03, 0, 0, -0.2, 'body', false);
  addPart(upperBody, geos.wristCuff, trimMat, 0.25, 0.12, -0.19, 1.05, 0, 0.85, 'accent', false);
  addPart(upperBody, geos.handGlove, gunmetalMat, rHandPos.x, rHandPos.y, rHandPos.z, 0, 0, 0, 'body', false);
  addPart(upperBody, geos.knuckleArmor, armorMat, rHandPos.x + 0.015, rHandPos.y + 0.025, rHandPos.z - 0.02, 0, 0, 0, 'body', false);

  // Left support arm: shoulder -> elbow -> across chest -> rifle forend handguard
  const lShoulder = new THREE.Vector3(-0.36, 0.36, 0.0);
  const lElbow = new THREE.Vector3(-0.23, 0.08, -0.26);
  const lHandPos = new THREE.Vector3(0.20, 0.13, -0.54);
  addLimbSegment(lShoulder, lElbow, geos.armBicep, underSuitMat);
  addLimbSegment(lElbow, lHandPos, geos.armForearm, armorMat);
  addPart(upperBody, geos.elbowJoint, gunmetalMat, lElbow.x, lElbow.y, lElbow.z, 0, 0, 0, 'body', false);
  addPart(upperBody, geos.elbowPad, armorMat, lElbow.x - 0.03, lElbow.y - 0.01, lElbow.z + 0.03, 0, 0, 0.2, 'body', false);
  addPart(upperBody, geos.bracerPlate, trimMat, -0.02, 0.105, -0.40, 0.2, 0.9, Math.PI / 2, 'accent', false);
  addPart(upperBody, geos.wristCuff, trimMat, 0.13, 0.125, -0.49, 1.45, 0, -1.0, 'accent', false);
  addPart(upperBody, geos.handGlove, gunmetalMat, lHandPos.x, lHandPos.y, lHandPos.z, 0, 0, 0, 'body', false);
  addPart(upperBody, geos.knuckleArmor, armorMat, lHandPos.x - 0.015, lHandPos.y - 0.02, lHandPos.z - 0.015, 0, 0, 0, 'body', false);

  // 4. Multi-Part World-Space Sniper Rifle oriented along -Z (matching viewmodel silhouette)
  const rifleGroup = new THREE.Group();
  rifleGroup.position.set(0.2, 0.17, -0.38);

  const rifleReceiver = new THREE.Mesh(geos.rifleReceiver, rifleBodyMat);
  rifleGroup.add(rifleReceiver);

  const rifleRail = new THREE.Mesh(geos.rifleRail, gunmetalMat);
  rifleRail.position.set(0, 0.056, -0.04);
  rifleGroup.add(rifleRail);

  const rifleMag = new THREE.Mesh(geos.rifleMag, gunmetalMat);
  rifleMag.position.set(0, -0.095, -0.06);
  rifleMag.rotation.x = 0.08;
  rifleGroup.add(rifleMag);

  const rifleGrip = new THREE.Mesh(geos.rifleGrip, rifleBodyMat);
  rifleGrip.position.set(0, -0.08, 0.15);
  rifleGrip.rotation.x = -0.28;
  rifleGroup.add(rifleGrip);

  const rifleStock = new THREE.Mesh(geos.rifleStock, underSuitMat);
  rifleStock.position.set(0, -0.015, 0.30);
  rifleGroup.add(rifleStock);

  const rifleCheek = new THREE.Mesh(geos.rifleCheek, rifleAccentMat);
  rifleCheek.position.set(0, 0.045, 0.28);
  rifleGroup.add(rifleCheek);

  const rifleForend = new THREE.Mesh(geos.rifleForend, rifleBodyMat);
  rifleForend.position.set(0, -0.004, -0.28);
  rifleGroup.add(rifleForend);

  const rifleBarrel = new THREE.Mesh(geos.rifleBarrel, rifleAccentMat);
  rifleBarrel.rotation.x = Math.PI / 2;
  rifleBarrel.position.set(0, 0.02, -0.49);
  rifleGroup.add(rifleBarrel);

  const rifleMuzzle = new THREE.Mesh(geos.rifleMuzzle, gunmetalMat);
  rifleMuzzle.position.set(0, 0.02, -0.79);
  rifleGroup.add(rifleMuzzle);

  const rifleScope = new THREE.Mesh(geos.rifleScope, rifleBodyMat);
  rifleScope.rotation.x = Math.PI / 2;
  rifleScope.position.set(0, 0.095, -0.05);
  rifleGroup.add(rifleScope);

  const rifleScopeBell = new THREE.Mesh(geos.rifleScopeBell, gunmetalMat);
  rifleScopeBell.rotation.x = Math.PI / 2;
  rifleScopeBell.position.set(0, 0.095, -0.21);
  rifleGroup.add(rifleScopeBell);

  for (const ringZ of [-0.01, -0.13]) {
    const ring = new THREE.Mesh(geos.rifleScopeRing, rifleAccentMat);
    ring.position.set(0, 0.095, ringZ);
    rifleGroup.add(ring);
  }

  const rifleLens = new THREE.Mesh(geos.rifleLens, visorMat);
  rifleLens.rotation.x = Math.PI / 2;
  rifleLens.position.set(0, 0.095, -0.25);
  rifleGroup.add(rifleLens);

  upperBody.add(rifleGroup);

  // Bright sniper optic glint when opponent is scoped in
  const scopeGlint = new THREE.Mesh(
    geos.scopeGlint,
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
    })
  );
  scopeGlint.position.set(0.2, 0.255, -0.44);
  scopeGlint.visible = false;
  upperBody.add(scopeGlint);

  // High-visibility overhead enemy/ally diamond beacon
  const markerMesh = new THREE.Mesh(
    geos.marker,
    new THREE.MeshBasicMaterial({
      color: trimHex,
      transparent: true,
      opacity: 0.92,
    })
  );
  markerMesh.position.y = 2.28;
  bodyRoot.add(markerMesh);

  // 0.5s Respawn protection cyan energy shield shell
  const shieldAura = new THREE.Mesh(
    geos.shieldAura,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );
  shieldAura.position.y = 1.0;
  shieldAura.visible = false;
  bodyRoot.add(shieldAura);

  // Contact shadow disc
  const shadowDisc = new THREE.Mesh(
    geos.shadowDisc,
    new THREE.MeshBasicMaterial({
      color: 0x090d16,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  shadowDisc.scale.setScalar(CHARACTER_SCALE);
  group.add(shadowDisc);

  // 1-to-1 Combat Hitbox Wireframes
  const hitboxGroup = new THREE.Group();
  const bodyHitboxMesh = new THREE.Mesh(
    geos.bodyHitbox,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
  );
  bodyHitboxMesh.position.y = BOT_BODY_HEIGHT / 2;
  hitboxGroup.add(bodyHitboxMesh);

  const headHitboxMesh = new THREE.Mesh(
    geos.headHitbox,
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      wireframe: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  headHitboxMesh.position.y = BOT_HEAD_CENTER_Y;
  hitboxGroup.add(headHitboxMesh);

  hitboxGroup.visible = false;
  group.add(hitboxGroup);

  const grappleLine = new THREE.Mesh(
    geos.grappleLine,
    new THREE.MeshStandardMaterial({
      color: trimHex,
      emissive: trimHex,
      emissiveIntensity: 1.3,
      roughness: 0.25,
      metalness: 0.4,
    })
  );
  grappleLine.visible = false;

  const grappleTip = new THREE.Mesh(
    geos.grappleTip,
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.1,
      roughness: 0.25,
      metalness: 0.7,
    })
  );
  grappleTip.visible = false;

  return {
    group,
    bodyRoot,
    upperBody,
    leftLeg,
    rightLeg,
    bodyParts,
    accentParts,
    outlineParts,
    armorMat,
    underSuitMat,
    trimMat,
    visorMat,
    rifleBodyMat,
    rifleAccentMat,
    outlineMat,
    markerMesh,
    visorMesh,
    scopeGlint,
    shieldAura,
    shadowDisc,
    hitboxGroup,
    bodyHitboxMesh,
    headHitboxMesh,
    grappleLine,
    grappleTip,
  };
}

export function applyRemoteRigAllegiance(
  rig: RemotePlayerRig,
  isEnemy: boolean,
  playerColor?: PlayerColorScheme,
  sniperScheme?: SniperColorScheme
): void {
  const armorHex = playerColor ? playerColor.armor : (isEnemy ? 0xdc2626 : 0x2563eb);
  const underSuitHex = playerColor ? playerColor.underSuit : (isEnemy ? 0x7f1d1d : 0x1e3a8a);
  const trimHex = playerColor ? playerColor.trim : (isEnemy ? 0xff2846 : 0x38bdf8);
  const visorHex = playerColor ? playerColor.visor : (isEnemy ? 0xff758f : 0x7dd3fc);

  rig.armorMat.color.setHex(armorHex);
  rig.underSuitMat.color.setHex(underSuitHex);

  rig.trimMat.color.setHex(trimHex);
  rig.trimMat.emissive.setHex(trimHex);
  rig.trimMat.emissiveIntensity = isEnemy ? 0.52 : 0.4;

  rig.visorMat.color.setHex(visorHex);
  rig.visorMat.emissive.setHex(trimHex);

  rig.outlineMat.color.setHex(trimHex);
  (rig.markerMesh.material as THREE.MeshBasicMaterial).color.setHex(trimHex);

  const cableMat = rig.grappleLine.material as THREE.MeshStandardMaterial;
  cableMat.color.setHex(trimHex);
  cableMat.emissive.setHex(trimHex);

  if (sniperScheme) {
    rig.rifleBodyMat.color.setHex(sniperScheme.body);
    rig.rifleAccentMat.color.setHex(sniperScheme.accent);
    rig.rifleAccentMat.emissive.setHex(sniperScheme.accent);
  }
}


