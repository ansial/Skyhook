import * as THREE from 'three';
import {
  ARENA_BOXES,
  ARENA_HALF_SIZE,
  ARENA_RAMPS,
  CHARACTER_SCALE,
  GRAPPLE_POINTS,
} from './arenaData';
import {
  BOT_BODY_HEIGHT,
  BOT_BODY_RADIUS,
  BOT_HEAD_CENTER_Y,
  BOT_HEAD_RADIUS,
} from './combat';
import {
  ArenaBox,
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
}

export interface ArenaVisualRefs {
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
  thigh: THREE.BoxGeometry;
  knee: THREE.BoxGeometry;
  shin: THREE.BoxGeometry;
  boot: THREE.BoxGeometry;
  pelvis: THREE.BoxGeometry;
  beltTrim: THREE.BoxGeometry;
  chest: THREE.BoxGeometry;
  chestPlate: THREE.BoxGeometry;
  pauldron: THREE.BoxGeometry;
  backpack: THREE.BoxGeometry;
  pod: THREE.CylinderGeometry;
  helmet: THREE.BoxGeometry;
  brow: THREE.BoxGeometry;
  visor: THREE.BoxGeometry;
  rightArm: THREE.BoxGeometry;
  leftArm: THREE.BoxGeometry;
  armSegment: THREE.BoxGeometry;
  elbowJoint: THREE.BoxGeometry;
  handGlove: THREE.BoxGeometry;
  rifleReceiver: THREE.BoxGeometry;
  rifleGrip: THREE.BoxGeometry;
  rifleStock: THREE.BoxGeometry;
  rifleBarrel: THREE.CylinderGeometry;
  rifleMuzzle: THREE.BoxGeometry;
  rifleScope: THREE.CylinderGeometry;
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

function getSharedRemoteGeos(): SharedRemoteGeometries {
  if (!cachedRemoteGeos) {
    cachedRemoteGeos = {
      thigh: new THREE.BoxGeometry(0.22, 0.4, 0.24),
      knee: new THREE.BoxGeometry(0.18, 0.14, 0.14),
      shin: new THREE.BoxGeometry(0.21, 0.36, 0.25),
      boot: new THREE.BoxGeometry(0.23, 0.14, 0.34),
      pelvis: new THREE.BoxGeometry(0.56, 0.18, 0.32),
      beltTrim: new THREE.BoxGeometry(0.6, 0.06, 0.35),
      chest: new THREE.BoxGeometry(0.66, 0.56, 0.38),
      chestPlate: new THREE.BoxGeometry(0.54, 0.34, 0.08),
      pauldron: new THREE.BoxGeometry(0.24, 0.2, 0.34),
      backpack: new THREE.BoxGeometry(0.42, 0.42, 0.22),
      pod: new THREE.CylinderGeometry(0.08, 0.11, 0.32, 8),
      helmet: new THREE.BoxGeometry(0.36, 0.36, 0.38),
      brow: new THREE.BoxGeometry(0.38, 0.09, 0.42),
      visor: new THREE.BoxGeometry(0.32, 0.13, 0.09),
      rightArm: new THREE.BoxGeometry(0.15, 0.34, 0.16),
      leftArm: new THREE.BoxGeometry(0.14, 0.38, 0.15),
      armSegment: new THREE.BoxGeometry(0.135, 1, 0.135),
      elbowJoint: new THREE.BoxGeometry(0.145, 0.145, 0.145),
      handGlove: new THREE.BoxGeometry(0.125, 0.115, 0.14),
      rifleReceiver: new THREE.BoxGeometry(0.08, 0.1, 0.46),
      rifleGrip: new THREE.BoxGeometry(0.055, 0.12, 0.06),
      rifleStock: new THREE.BoxGeometry(0.065, 0.11, 0.24),
      rifleBarrel: new THREE.CylinderGeometry(0.018, 0.022, 0.56, 8),
      rifleMuzzle: new THREE.BoxGeometry(0.05, 0.05, 0.09),
      rifleScope: new THREE.CylinderGeometry(0.026, 0.028, 0.28, 8),
      scopeGlint: new THREE.SphereGeometry(0.12, 10, 10),
      marker: new THREE.OctahedronGeometry(0.16, 0),
      shieldAura: new THREE.SphereGeometry(1.18, 16, 12),
      shadowDisc: new THREE.CircleGeometry(0.68, 16),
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

export function buildArenaEnvironment(
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  initialMapScheme: MapColorScheme = getMapColorScheme(DEFAULT_MAP_COLOR_ID)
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

  // Extended surrounding ground plane so horizon stays anchored
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.outerGround,
    roughness: 0.9,
    metalness: 0.04,
  });
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 760),
    outerGroundMat
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -2.05;
  outerGround.receiveShadow = !isSoftwareGl;
  scene.add(freezeStaticMesh(outerGround));

  // Shaded architectural pad directly beneath the Central 4-Pillar Canopy
  const canopyPadMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.canopyPad,
    roughness: 0.82,
    metalness: 0.06,
    map: modularGridTex,
  });
  const canopyPadGeo = new THREE.BoxGeometry(20.4, 0.04, 20.4);
  scaleBoxUVs(canopyPadGeo, 20.4, 0.04, 20.4);
  const canopyPad = new THREE.Mesh(canopyPadGeo, canopyPadMat);
  canopyPad.position.set(0, 0.02, 0);
  canopyPad.receiveShadow = !isSoftwareGl;
  scene.add(freezeStaticMesh(canopyPad));

  // Subtle architectural zone inlays for South & North approaches
  const southInlayMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.southInlay,
    roughness: 0.78,
    metalness: 0.06,
    map: modularGridTex,
  });
  const southInlayGeo = new THREE.BoxGeometry(44, 0.04, 34);
  scaleBoxUVs(southInlayGeo, 44, 0.04, 34);
  const southZoneInlay = new THREE.Mesh(southInlayGeo, southInlayMat);
  southZoneInlay.position.set(0, 0.02, 49);
  southZoneInlay.receiveShadow = !isSoftwareGl;
  scene.add(freezeStaticMesh(southZoneInlay));

  const northInlayMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.northInlay,
    roughness: 0.78,
    metalness: 0.06,
    map: modularGridTex,
  });
  const northInlayGeo = new THREE.BoxGeometry(44, 0.04, 34);
  scaleBoxUVs(northInlayGeo, 44, 0.04, 34);
  const northZoneInlay = new THREE.Mesh(northInlayGeo, northInlayMat);
  northZoneInlay.position.set(0, 0.02, -49);
  northZoneInlay.receiveShadow = !isSoftwareGl;
  scene.add(freezeStaticMesh(northZoneInlay));

  // Build every ArenaBox with modular world-scaled grid UVs + clean architectural trim caps
  for (const box of ARENA_BOXES) {
    buildArchitecturalBox(
      scene,
      box,
      zoneMaterials[box.style],
      plinthMat,
      getMat,
      isSoftwareGl
    );
  }

  // Build angled ramps with clean side stringers
  for (const ramp of ARENA_RAMPS) {
    buildArchitecturalRamp(
      scene,
      ramp,
      zoneMaterials[ramp.style],
      getMat,
      isSoftwareGl
    );
  }

  // Build High-Altitude Grapple Sky Rings (3-part composite suspended beacons)
  const grappleRings: THREE.Mesh[] = [];
  const bracketMat = getMat(0x1e293b, 0.35, 0.65);
  const ringCoreMat = getMat(0x06b6d4, 0.18, 0.25, 0x06b6d4, 1.5);
  const beaconMat = getMat(0xf59e0b, 0.2, 0.3, 0xf59e0b, 1.2);

  for (const gp of GRAPPLE_POINTS) {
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

    // Grounded structural mast ONLY for rings directly above towers/bastions
    if (gp.id.includes('tower') || gp.id.includes('bastion')) {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, 6.6, 8),
        bracketMat
      );
      mast.position.y = -3.3;
      gpGroup.add(freezeStaticMesh(mast));
    }

    scene.add(freezeStaticMesh(gpGroup));
  }

  // Surrounding distant architectural skyline monoliths & terraced horizon cliffs (never an empty void)
  const { skylineMonolithMat, skylineRidgeMat } = buildSurroundingSkyline(
    scene,
    initialMapScheme
  );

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
  scene: THREE.Scene,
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
  mainMesh.castShadow = !isSoftwareGl && box.id !== 'floor-main';
  mainMesh.receiveShadow = !isSoftwareGl;
  scene.add(freezeStaticMesh(mainMesh));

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
    scene.add(freezeStaticMesh(rimMesh));

    // Grounded base plinth when resting on floor
    if (box.minY === 0 && h > 2.5) {
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.32, 0.36, d + 0.32),
        plinthMat
      );
      plinth.position.set(cx, 0.18, cz);
      plinth.receiveShadow = !isSoftwareGl;
      scene.add(freezeStaticMesh(plinth));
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
  scene: THREE.Scene,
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
  scene.add(freezeStaticMesh(mesh));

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
    scene.add(freezeStaticMesh(rail));
  }
}

function buildSurroundingSkyline(
  scene: THREE.Scene,
  initialMapScheme: MapColorScheme
): {
  skylineMonolithMat: THREE.MeshStandardMaterial;
  skylineRidgeMat: THREE.MeshStandardMaterial;
} {
  const skylineMonolithMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.skylineMonolith,
    roughness: 0.82,
    metalness: 0.08,
  });
  const skylineRidgeMat = new THREE.MeshStandardMaterial({
    color: initialMapScheme.skylineRidge,
    roughness: 0.88,
    metalness: 0.04,
  });

  const ringCount = 24;
  const dummy = new THREE.Object3D();
  const monolithInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    skylineMonolithMat,
    ringCount
  );

  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2;
    const dist = ARENA_HALF_SIZE + 38 + ((i * 17) % 35);
    const w = 16 + ((i * 11) % 18);
    const h = 18 + ((i * 23) % 44);
    const d = 16 + ((i * 7) % 14);
    dummy.position.set(Math.cos(a) * dist, h * 0.5 - 2, Math.sin(a) * dist);
    dummy.rotation.set(0, a + 0.25, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    monolithInst.setMatrixAt(i, dummy.matrix);
  }
  monolithInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(monolithInst));

  // Outer terraced plateau ring
  const plateauInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    skylineRidgeMat,
    12
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.12;
    const dist = ARENA_HALF_SIZE + 90;
    const h = 12 + (i % 3) * 8;
    dummy.position.set(Math.cos(a) * dist, h * 0.5 - 2, Math.sin(a) * dist);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(62, h, 38);
    dummy.updateMatrix();
    plateauInst.setMatrixAt(i, dummy.matrix);
  }
  plateauInst.computeBoundingSphere();
  scene.add(freezeStaticMesh(plateauInst));

  return { skylineMonolithMat, skylineRidgeMat };
}

const _ikUp = new THREE.Vector3(0, 1, 0);
const _ikToWrist = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikBend = new THREE.Vector3();
const _ikElbow = new THREE.Vector3();
const _ikWristClamped = new THREE.Vector3();
const _ikSegDir = new THREE.Vector3();

export const VM_LEFT_WRIST_REST = new THREE.Vector3(0.002, -0.056, -0.21);
export const VM_RIGHT_WRIST_REST = new THREE.Vector3(0.022, -0.106, 0.16);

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

  // Spherical wrist + articulated hand
  limb.wristJoint.position.copy(_ikWristClamped);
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

  // 9. Sculpted First-Person TWO ARMS & ARTICULATED GLOVED HANDS
  const buildArmLimb = (
    side: 'left' | 'right',
    shoulderPos: THREE.Vector3,
    poleDir: THREE.Vector3,
    upperLen: number,
    foreLen: number
  ): ViewmodelArmLimb => {
    const sign = side === 'left' ? -1 : 1;

    // Smooth tapered upper-arm sleeve (origin at shoulder, extends +Y to elbow)
    const upperArm = new THREE.Group();
    const upperGeo = new THREE.CylinderGeometry(0.036, 0.044, upperLen, 14);
    upperGeo.translate(0, upperLen * 0.5, 0);
    const upperMesh = new THREE.Mesh(upperGeo, armUnderSuitMat);
    upperArm.add(upperMesh);
    vm.add(upperArm);

    // Seamless spherical elbow cap + low-profile rounded outer guard
    const elbowJoint = new THREE.Group();
    const elbowSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 14, 12),
      armUnderSuitMat
    );
    elbowJoint.add(elbowSphere);
    const elbowGuard = new THREE.Mesh(
      new THREE.SphereGeometry(0.033, 12, 10),
      armArmorMat
    );
    elbowGuard.scale.set(0.85, 1.15, 0.72);
    elbowGuard.position.set(sign * 0.012, 0, 0.008);
    elbowJoint.add(elbowGuard);
    vm.add(elbowJoint);

    // Sleek tapered forearm bracer + circular cuff ring (origin at elbow, extends +Y to wrist)
    const forearm = new THREE.Group();
    const foreGeo = new THREE.CylinderGeometry(0.029, 0.038, foreLen, 14);
    foreGeo.translate(0, foreLen * 0.5, 0);
    const foreMesh = new THREE.Mesh(foreGeo, armArmorMat);
    forearm.add(foreMesh);

    const dorsalSpline = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.005, foreLen * 0.54, 4, 8),
      armTrimMat
    );
    dorsalSpline.position.set(sign * 0.030, foreLen * 0.48, 0.004);
    forearm.add(dorsalSpline);

    const innerCuffSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0285, 0.0305, foreLen * 0.14, 12),
      gloveMat
    );
    innerCuffSleeve.position.set(0, foreLen * 0.93, 0);
    forearm.add(innerCuffSleeve);

    const wristCuffRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.031, 0.005, 8, 18),
      armTrimMat
    );
    wristCuffRing.rotation.x = Math.PI / 2;
    wristCuffRing.position.set(0, foreLen * 0.87, 0);
    forearm.add(wristCuffRing);

    vm.add(forearm);

    // Smooth wrist ball bridging cuff & glove
    const wristJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.0285, 12, 10),
      gloveMat
    );
    vm.add(wristJoint);

    // Sculpted anatomical gloved hand pivoted at wrist
    const handGroup = new THREE.Group();
    if (side === 'left') {
      // Left hand rests palm-up (+Y) cradling forend; -X = thumb side, +X = curled fingers side
      const palm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.021, 0.030, 4, 10),
        gloveMat
      );
      palm.rotation.x = Math.PI / 2;
      palm.scale.set(1.22, 1.0, 0.68);
      palm.position.set(0.002, 0.005, -0.042);
      handGroup.add(palm);

      const knucklePlate = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.010, 0.034, 4, 8),
        armArmorMat
      );
      knucklePlate.rotation.z = Math.PI / 2;
      knucklePlate.position.set(0.002, -0.011, -0.046);
      handGroup.add(knucklePlate);

      const thumbBase = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.009, 0.024, 4, 8),
        gloveMat
      );
      thumbBase.position.set(-0.026, 0.016, -0.028);
      thumbBase.rotation.set(-0.55, 0.15, 0.32);
      handGroup.add(thumbBase);

      const thumbTip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0078, 0.018, 4, 8),
        gloveMat
      );
      thumbTip.position.set(-0.032, 0.034, -0.050);
      thumbTip.rotation.set(-0.85, 0.05, 0.12);
      handGroup.add(thumbTip);

      for (let f = 0; f < 4; f++) {
        const fz = -0.024 - f * 0.0135;
        const prox = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0072, 0.022, 4, 8),
          gloveMat
        );
        prox.position.set(0.028, 0.019, fz);
        prox.rotation.z = -0.35;
        handGroup.add(prox);

        const dist = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0066, 0.017, 4, 8),
          gloveMat
        );
        dist.position.set(0.032, 0.039, fz);
        dist.rotation.z = 0.25;
        handGroup.add(dist);
      }
    } else {
      // Right hand rests palm-inward (-X) gripping pistol grip; -Z forward toward trigger
      const palm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.020, 0.032, 4, 10),
        gloveMat
      );
      palm.rotation.x = Math.PI / 2;
      palm.scale.set(0.68, 1.0, 1.18);
      palm.position.set(-0.006, 0.010, -0.038);
      handGroup.add(palm);

      const knucklePlate = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.010, 0.032, 4, 8),
        armArmorMat
      );
      knucklePlate.position.set(0.012, 0.016, -0.042);
      knucklePlate.rotation.x = 0.2;
      handGroup.add(knucklePlate);

      const thumb = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0082, 0.024, 4, 8),
        gloveMat
      );
      thumb.position.set(-0.022, 0.030, -0.034);
      thumb.rotation.set(-0.85, -0.25, -0.35);
      handGroup.add(thumb);

      // Extended trigger index finger pointing toward trigger guard
      const indexFinger = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.007, 0.032, 4, 8),
        gloveMat
      );
      indexFinger.position.set(-0.018, 0.032, -0.078);
      indexFinger.rotation.set(Math.PI / 2 - 0.12, 0.14, 0);
      handGroup.add(indexFinger);

      // Three lower fingers curled cleanly around front of pistol grip
      for (let f = 0; f < 3; f++) {
        const fy = 0.010 - f * 0.0145;
        const prox = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0072, 0.024, 4, 8),
          gloveMat
        );
        prox.position.set(-0.020, fy, -0.058);
        prox.rotation.set(Math.PI / 2, 0.45, 0);
        handGroup.add(prox);

        const tip = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.0065, 0.016, 4, 8),
          gloveMat
        );
        tip.position.set(-0.032, fy, -0.062);
        tip.rotation.set(0, 0, Math.PI / 2);
        handGroup.add(tip);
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
      new THREE.Vector3(-0.46, -0.14, 0.18),
      new THREE.Vector3(-0.65, -0.58, 0.05),
      0.34,
      0.32
    ),
    right: buildArmLimb(
      'right',
      new THREE.Vector3(0.26, -0.19, 0.40),
      new THREE.Vector3(0.55, -0.45, 0.25),
      0.26,
      0.26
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

  // Rest position in first-person right corner
  vm.position.set(0.28, -0.25, -0.54);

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
      ? { armor: 0x312e81, trim: 0x8b5cf6, visor: 0xc4b5fd }
      : archetype === 'rusher'
        ? { armor: 0x7c2d12, trim: 0xf97316, visor: 0xfdba74 }
        : { armor: 0x881337, trim: 0xf43f5e, visor: 0xfda4af };

  const armorMat = new THREE.MeshStandardMaterial({
    color: palette.armor,
    roughness: 0.45,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    roughness: 0.3,
    metalness: 0.55,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: palette.visor,
    emissive: palette.trim,
    emissiveIntensity: 1.15,
    roughness: 0.15,
    metalness: 0.4,
  });

  // 1. Lower hover/leg chassis
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.72, 8), armorMat);
  legs.position.y = 0.38;
  legs.castShadow = !isSoftwareGl;
  visualRoot.add(legs);
  bodyParts.push(legs);

  // 2. Armored chest torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.48), armorMat);
  torso.position.y = 1.04;
  torso.castShadow = !isSoftwareGl;
  visualRoot.add(torso);
  bodyParts.push(torso);

  // 3. Shoulder pauldrons
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.2, 0.44), trimMat);
  shoulders.position.y = 1.28;
  shoulders.castShadow = !isSoftwareGl;
  visualRoot.add(shoulders);
  bodyParts.push(shoulders);

  // 4. Head helmet + glowing headshot visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), armorMat);
  head.position.y = 1.62;
  head.castShadow = !isSoftwareGl;
  visualRoot.add(head);
  bodyParts.push(head);

  const visorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.12), visorMat);
  visorMesh.position.set(0, 1.64, 0.18);
  visualRoot.add(visorMesh);

  // 5. Bot weapon barrel
  const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.75), trimMat);
  rifle.position.set(0.36, 1.08, 0.34);
  visualRoot.add(rifle);
  bodyParts.push(rifle);

  // Soft radial contact shadow disc grounded at y = 0.02
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 16),
    new THREE.MeshBasicMaterial({
      color: 0x090d16,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  visualRoot.add(shadowDisc);

  // Telegraph sniper laser beam (kept at 1:1 world scale on group so beam length matches distance)
  const beamGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 0.5);
  const telegraphBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: palette.trim,
      transparent: true,
      opacity: 0.75,
    })
  );
  telegraphBeam.position.set(0, 1.5 * CHARACTER_SCALE, 0.2 * CHARACTER_SCALE);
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
    roughness: 0.44,
    metalness: 0.34,
  });
  const underSuitMat = new THREE.MeshStandardMaterial({
    color: underSuitHex,
    roughness: 0.62,
    metalness: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.24,
    metalness: 0.55,
    emissive: trimHex,
    emissiveIntensity: isEnemy ? 0.55 : 0.42,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: visorHex,
    emissive: trimHex,
    emissiveIntensity: 1.45,
    roughness: 0.14,
    metalness: 0.35,
  });
  const rifleBodyMat = new THREE.MeshStandardMaterial({
    color: rifleBodyHex,
    roughness: 0.38,
    metalness: 0.6,
  });
  const rifleAccentMat = new THREE.MeshStandardMaterial({
    color: rifleHex,
    roughness: 0.25,
    metalness: 0.5,
    emissive: rifleHex,
    emissiveIntensity: 0.4,
  });
  const outlineMat = new THREE.MeshBasicMaterial({
    color: trimHex,
    side: THREE.BackSide,
  });

  const geos = getSharedRemoteGeos();

  const addOutlinedPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    outlineScale = 1.09,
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

    const outline = new THREE.Mesh(geo, outlineMat);
    outline.position.set(x, y, z);
    outline.rotation.set(rx, ry, rz);
    outline.scale.setScalar(outlineScale);
    parent.add(outline);
    outlineParts.push(outline);
    return mesh;
  };

  // 1. Articulated Left & Right Armored Legs (hip pivot at y = 0.84)
  const buildLeg = (legGroup: THREE.Group, side: -1 | 1) => {
    legGroup.position.set(side * 0.17, 0.84, 0);
    // Thigh armor
    addOutlinedPart(
      legGroup,
      geos.thigh,
      underSuitMat,
      0,
      -0.2,
      0,
      0,
      0,
      0,
      1.1,
      'body',
      false
    );
    // Angled knee guard
    addOutlinedPart(
      legGroup,
      geos.knee,
      trimMat,
      0,
      -0.4,
      -0.08,
      0.18,
      0,
      0,
      1.12,
      'accent',
      false
    );
    // Shin greave
    addOutlinedPart(
      legGroup,
      geos.shin,
      armorMat,
      0,
      -0.58,
      0.01,
      0,
      0,
      0,
      1.1,
      'body',
      false
    );
    // Armored boot
    addOutlinedPart(
      legGroup,
      geos.boot,
      armorMat,
      0,
      -0.77,
      -0.04,
      0,
      0,
      0,
      1.09,
      'body',
      false
    );
    bodyRoot.add(legGroup);
  };
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(CHARACTER_SCALE);
  group.add(bodyRoot);
  buildLeg(leftLeg, -1);
  buildLeg(rightLeg, 1);

  // Pelvis & tactical utility belt
  addOutlinedPart(
    bodyRoot,
    geos.pelvis,
    armorMat,
    0,
    0.88,
    0,
    0,
    0,
    0,
    1.09,
    'body',
    false
  );
  const beltTrim = new THREE.Mesh(geos.beltTrim, trimMat);
  beltTrim.position.set(0, 0.94, 0);
  bodyRoot.add(beltTrim);
  accentParts.push(beltTrim);

  // 2. Upper Body Pivot (tilts vertically with aim pitch; -Z is forward)
  upperBody.position.y = 1.02;
  bodyRoot.add(upperBody);

  // Tapered Chest Rig & Sternum Core (primary shadow caster for silhouette)
  addOutlinedPart(
    upperBody,
    geos.chest,
    armorMat,
    0,
    0.22,
    0,
    0,
    0,
    0,
    1.08,
    'body',
    true
  );
  const chestPlate = new THREE.Mesh(geos.chestPlate, trimMat);
  chestPlate.position.set(0, 0.26, -0.2);
  upperBody.add(chestPlate);
  accentParts.push(chestPlate);

  // Sculpted Angled Shoulder Pauldrons
  for (const side of [-1, 1] as const) {
    addOutlinedPart(
      upperBody,
      geos.pauldron,
      trimMat,
      side * 0.44,
      0.38,
      0,
      0,
      0,
      side * -0.22,
      1.1,
      'accent',
      false
    );
  }

  // Skyhook Grapple Thruster Backpack (central spool + twin booster pods)
  addOutlinedPart(
    upperBody,
    geos.backpack,
    armorMat,
    0,
    0.26,
    0.28,
    0,
    0,
    0,
    1.09,
    'body',
    false
  );
  for (const side of [-1, 1] as const) {
    const pod = new THREE.Mesh(geos.pod, trimMat);
    pod.position.set(side * 0.16, 0.22, 0.36);
    pod.rotation.x = 0.16;
    upperBody.add(pod);
    accentParts.push(pod);
  }

  // 3. Tactical Helmet + Armored Brow Crest + Glowing Visor
  addOutlinedPart(
    upperBody,
    geos.helmet,
    armorMat,
    0,
    0.69,
    -0.01,
    0,
    0,
    0,
    1.1,
    'body',
    true
  );
  const browCrest = new THREE.Mesh(geos.brow, trimMat);
  browCrest.position.set(0, 0.84, -0.02);
  upperBody.add(browCrest);
  accentParts.push(browCrest);

  const visorMesh = new THREE.Mesh(geos.visor, visorMat);
  visorMesh.position.set(0, 0.69, -0.19);
  upperBody.add(visorMesh);

  // Arms holding Sniper Rifle firmly with two articulated arms (shoulder -> elbow -> hand)
  const armUp = new THREE.Vector3(0, 1, 0);
  const addLimbSegment = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    mat: THREE.Material
  ) => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(armUp, dir.normalize());

    const seg = new THREE.Mesh(geos.armSegment, mat);
    seg.position.copy(mid);
    seg.quaternion.copy(quat);
    seg.scale.set(1, len, 1);
    upperBody.add(seg);
    bodyParts.push(seg);

    const outline = new THREE.Mesh(geos.armSegment, outlineMat);
    outline.position.copy(mid);
    outline.quaternion.copy(quat);
    outline.scale.set(1.12, len + 0.02, 1.12);
    upperBody.add(outline);
    outlineParts.push(outline);
  };

  // Right trigger arm: shoulder -> elbow -> pistol grip hand
  const rShoulder = new THREE.Vector3(0.4, 0.34, 0.0);
  const rElbow = new THREE.Vector3(0.46, 0.13, -0.06);
  const rHandPos = new THREE.Vector3(0.2, 0.1, -0.23);
  addLimbSegment(rShoulder, rElbow, underSuitMat);
  addLimbSegment(rElbow, rHandPos, underSuitMat);
  addOutlinedPart(upperBody, geos.elbowJoint, armorMat, rElbow.x, rElbow.y, rElbow.z, 0, 0, 0, 1.1, 'body', false);
  addOutlinedPart(upperBody, geos.handGlove, trimMat, rHandPos.x, rHandPos.y, rHandPos.z, 0, 0, 0, 1.1, 'accent', false);

  // Left support arm: shoulder -> elbow -> across chest -> rifle forend handguard
  const lShoulder = new THREE.Vector3(-0.4, 0.34, 0.0);
  const lElbow = new THREE.Vector3(-0.24, 0.06, -0.28);
  const lHandPos = new THREE.Vector3(0.2, 0.12, -0.54);
  addLimbSegment(lShoulder, lElbow, underSuitMat);
  addLimbSegment(lElbow, lHandPos, underSuitMat);
  addOutlinedPart(upperBody, geos.elbowJoint, armorMat, lElbow.x, lElbow.y, lElbow.z, 0, 0, 0, 1.1, 'body', false);
  addOutlinedPart(upperBody, geos.handGlove, trimMat, lHandPos.x, lHandPos.y, lHandPos.z, 0, 0, 0, 1.1, 'accent', false);

  // 4. Multi-Part World-Space Sniper Rifle oriented along -Z
  const rifleGroup = new THREE.Group();
  rifleGroup.position.set(0.2, 0.17, -0.38);

  const rifleReceiver = new THREE.Mesh(geos.rifleReceiver, rifleBodyMat);
  rifleGroup.add(rifleReceiver);

  const rifleGrip = new THREE.Mesh(geos.rifleGrip, rifleBodyMat);
  rifleGrip.position.set(0, -0.08, 0.15);
  rifleGrip.rotation.x = -0.25;
  rifleGroup.add(rifleGrip);

  const rifleStock = new THREE.Mesh(geos.rifleStock, underSuitMat);
  rifleStock.position.set(0, -0.015, 0.32);
  rifleGroup.add(rifleStock);

  const rifleBarrel = new THREE.Mesh(geos.rifleBarrel, rifleAccentMat);
  rifleBarrel.rotation.x = Math.PI / 2;
  rifleBarrel.position.set(0, 0.02, -0.46);
  rifleGroup.add(rifleBarrel);

  const rifleMuzzle = new THREE.Mesh(geos.rifleMuzzle, rifleAccentMat);
  rifleMuzzle.position.set(0, 0.02, -0.76);
  rifleGroup.add(rifleMuzzle);

  const rifleScope = new THREE.Mesh(geos.rifleScope, rifleBodyMat);
  rifleScope.rotation.x = Math.PI / 2;
  rifleScope.position.set(0, 0.085, -0.04);
  rifleGroup.add(rifleScope);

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


