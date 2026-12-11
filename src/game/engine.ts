import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ARENA_BOXES,
  ARENA_HALF_SIZE,
  ARENA_RAMPS,
  BOT_SPAWNS,
  CHARACTER_SCALE,
  GRAPPLE_POINTS,
  PLAYER_SPAWN,
} from './arenaData';
import {
  applyMapColorScheme,
  applyRemoteRigAllegiance,
  applySniperColorScheme,
  applyViewmodelPlayerColorScheme,
  ArenaVisualRefs,
  BotVisualRig,
  buildArenaEnvironment,
  createBotRig,
  createRemotePlayerRig,
  RemotePlayerRig,
  updateViewmodelArmLimb,
  VM_LEFT_WRIST_REST,
  VM_RIGHT_WRIST_REST,
} from './arenaBuilder';
import { MultiplayerClient } from './multiplayerClient';
import {
  CompactPlayerMotion,
  DUEL_DURATION_SEC,
  DUEL_KILL_LIMIT,
  MultiplayerKillEvent,
  MultiplayerRoomSnapshot,
  ROOM_MODE_INFO,
  ServerWsMessage,
  SpawnPoint,
  TeamId,
} from './multiplayerShared';
import { SoundEngine } from './audio';
import {
  applyDamageWithShield,
  BOT_AIM_MAX_RANGE,
  BOT_BODY_HEIGHT,
  checkBotAimLineOfSight,
  computeAimAssistStep,
  getHealth,
  getTargetHitboxDimensions,
  hasClearCrosshairTarget,
  MAX_HEALTH,
  RESPAWN_SHIELD_DURATION,
  resolveSniperShot,
  resolveTargetRayHit,
  setHealth,
  SNIPER_RELOAD_TIME,
  startSniperReload,
  TargetRayCandidate,
  tickWeaponAndVitals,
} from './combat';
import {
  createInitialPlayer,
  findGrappleTarget,
  getLookDirection,
  GRAPPLE_COOLDOWN,
  raycastBoxes,
  stepPlayerPhysics,
} from './physics';
import {
  ControlAction,
  ControlBindings,
  BotEntity,
  computeFpsValue,
  DEFAULT_MAP_COLOR_ID,
  DEFAULT_PLAYER_COLOR_ID,
  DEFAULT_SNIPER_COLOR_ID,
  GamePhase,
  getMapColorScheme,
  getPlayerColorScheme,
  getSniperColorScheme,
  HudSnapshot,
  InputState,
  KillFeedEntry,
  LeaderboardEntry,
  MAP_COLOR_SCHEMES,
  MapColorId,
  MobileUiMode,
  PLAYER_COLOR_SCHEMES,
  PlayerColorId,
  PlayerPlatform,
  PlayerState,
  SNIPER_COLOR_SCHEMES,
  SniperColorId,
  SoundSettings,
  Vec3,
} from './types';
import {
  DEFAULT_CONTROL_BINDINGS,
  detectMobileDevice,
  mouseButtonToCode,
  rebindControl,
  resolveMobileControlsActive,
  sanitizeControlBindings,
  sanitizeMobileUiMode,
} from './controls';

const WEAPON_INSPECT_DURATION = 4.2;

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface TracerSlot {
  coreMesh: THREE.Mesh;
  trailMesh: THREE.Mesh;
  bulletMesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  dir: THREE.Vector3;
  dist: number;
  bulletLength: number;
  bulletProgress: number;
  bulletDuration: number;
  life: number;
  maxLife: number;
}

interface RemoteInterpolatedPlayer {
  id: string;
  name: string;
  team: TeamId | null;
  isEnemy: boolean;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  pitch: number;
  targetPitch: number;
  scoped: boolean;
  crouching: boolean;
  sliding: boolean;
  grappleActive: boolean;
  grapplePoint: Vec3 | null;
  alive: boolean;
  hp: number;
  maxHp: number;
  respawnShieldTimer: number;
  playerColorId: PlayerColorId;
  sniperColorId: SniperColorId;
  hitFlashTimer: number;
  koTimer: number;
  stridePhase: number;
  crouchBlend: number;
  slideBlend: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SkyhookEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sound = new SoundEngine();
  private arenaRefs: ArenaVisualRefs;

  private phase: GamePhase = 'title';
  private player: PlayerState = createInitialPlayer(PLAYER_SPAWN);
  private input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
    jumpJustReleased: false,
    crouchHeld: false,
    crouchJustPressed: false,
  };
  private activeInputs = new Set<string>();
  private scopeKeyHeld = false;
  private scopeMouseHeld = false;
  private scopeToggleLatched = false;
  private mobileUiMode: MobileUiMode = 'auto';
  private detectedMobileDevice = false;
  private observedTouchInput = false;
  private serverDetectedMobile = false;
  private mobileControlsActive = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchJumpHeld = false;
  private touchAirGrappleArmed = false;
  private touchCrouchLatched = false;
  private touchSlideTriggered = false;
  private touchScopeLatched = false;

  private bots: BotEntity[] = [];
  private botRigs = new Map<string, BotVisualRig>();

  // Multiplayer runtime state
  private matchMode: 'singleplayer' | 'multiplayer' = 'singleplayer';
  private mpClient: MultiplayerClient | null = null;
  private mpLocalPlayerId: string | null = null;
  private mpRoom: MultiplayerRoomSnapshot | null = null;
  private mpRole: 'duelist' | 'spectator' | null = null;
  private mpSpectatorIndex = 0;
  private mpStateSendAccum = 0;
  private mpPauseIntervalId: number | null = null;
  private mpPauseLastMs = 0;
  private remoteStates = new Map<string, RemoteInterpolatedPlayer>();
  private remoteRigs = new Map<string, RemotePlayerRig>();
  private prevLocalMpHp = MAX_HEALTH;
  private prevLocalMpAlive = true;

  // Pooled particles & tracers
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private tracers: TracerSlot[] = [];

  // Match stats & juice timers
  private eliminations = 0;
  private deaths = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private headshots = 0;
  private airshots = 0;
  private streak = 0;
  private elapsedSeconds = 0;
  private sensitivity = 1.0;
  private toggleSniper = false;
  private showHitboxes = false;
  private aimAssist = true;
  private controls: ControlBindings = { ...DEFAULT_CONTROL_BINDINGS };
  private playerColorId: PlayerColorId = DEFAULT_PLAYER_COLOR_ID;
  private sniperColorId: SniperColorId = DEFAULT_SNIPER_COLOR_ID;
  private mapColorId: MapColorId = DEFAULT_MAP_COLOR_ID;
  private scoreboardHeld = false;
  private respawnTimer = 0;
  private respawnShieldTimer = 0;
  private deathAnimTimer = 0;
  private spawnAnimTimer = 0;
  private wasGrounded = true;
  private landingDip = 0;
  private ammoRefillSeq = 0;
  private healSeq = 0;
  private respawnHudAccum = 0;
  private inspectTimer = 0;
  private idleTimer = 0;
  private idleInspectTriggered = false;
  private killFeed: KillFeedEntry[] = [];
  private killFeedSeq = 0;
  private lastDamageBotId: string | null = null;
  private lastKillerName: string | null = null;
  private lastKillerHeadshot = false;
  private lastKillerAirshot = false;
  private lastKillerGrapple = false;
  private hitstopTimer = 0;
  private cameraShakeTrauma = 0;
  private cameraRoll = 0;
  private muzzleFlashTimer = 0;
  private hitmarkerTimer = 0;
  private hitmarkerType: 'none' | 'body' | 'head' = 'none';
  private calloutTimer = 0;
  private calloutText = '';
  private calloutType: HudSnapshot['calloutType'] = null;
  private titleTourAngle = 0.65;
  private pointerLocked = false;
  private hudSyncAccumulator = 0;
  private fpsFrames = 0;
  private fpsAccumSec = 0;
  private currentFps = 0;

  private frameId = 0;
  private lastTimestamp = performance.now();
  private destroyed = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    autostart: boolean
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.detectedMobileDevice = detectMobileDevice();
    if (this.detectedMobileDevice) {
      this.aimAssist = true;
    }
    try {
      localStorage.removeItem('skyhook_touch_autofire');
      const savedSens = Number(localStorage.getItem('skyhook_sensitivity'));
      if (Number.isFinite(savedSens) && savedSens >= 0.2 && savedSens <= 2.5) {
        this.sensitivity = savedSens;
      }
      const savedPlayerColor = localStorage.getItem('skyhook_player_color') as PlayerColorId | null;
      if (savedPlayerColor && PLAYER_COLOR_SCHEMES.some((c) => c.id === savedPlayerColor)) {
        this.playerColorId = savedPlayerColor;
      }
      const savedColor = localStorage.getItem('skyhook_sniper_color') as SniperColorId | null;
      if (savedColor && SNIPER_COLOR_SCHEMES.some((s) => s.id === savedColor)) {
        this.sniperColorId = savedColor;
      }
      const savedMapColor = localStorage.getItem('skyhook_map_color') as MapColorId | null;
      if (savedMapColor && MAP_COLOR_SCHEMES.some((m) => m.id === savedMapColor)) {
        this.mapColorId = savedMapColor;
      }
      const savedToggle = localStorage.getItem('skyhook_toggle_sniper');
      if (savedToggle === 'true' || savedToggle === 'false') {
        this.toggleSniper = savedToggle === 'true';
      }
      const savedHitboxes = localStorage.getItem('skyhook_show_hitboxes');
      if (savedHitboxes === 'true' || savedHitboxes === 'false') {
        this.showHitboxes = savedHitboxes === 'true';
      }
      const savedAimAssist = localStorage.getItem('skyhook_aim_assist');
      if (savedAimAssist === 'true' || savedAimAssist === 'false') {
        this.aimAssist = savedAimAssist === 'true';
      }
      const savedMobileUi = localStorage.getItem('skyhook_mobile_ui');
      if (savedMobileUi) {
        this.mobileUiMode = sanitizeMobileUiMode(savedMobileUi);
      }
      const savedSound = localStorage.getItem('skyhook_sound');
      if (savedSound) {
        const parsed = JSON.parse(savedSound) as Partial<SoundSettings>;
        this.sound.setSoundSettings(parsed);
      }
      const savedControls = localStorage.getItem('skyhook_controls');
      if (savedControls) {
        this.controls = sanitizeControlBindings(JSON.parse(savedControls));
      }
    } catch {
      // Ignore storage access errors
    }
    this.mobileControlsActive = resolveMobileControlsActive(
      this.mobileUiMode,
      this.detectedMobileDevice,
      this.observedTouchInput
    );
    this.input.grappleMinDot = this.mobileControlsActive ? 0.9 : undefined;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const rect = this.container.getBoundingClientRect();
    const initW = Math.max(1, rect.width || window.innerWidth);
    const initH = Math.max(1, rect.height || window.innerHeight);
    this.renderer.setSize(initW, initH);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xc8dcf0);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.Fog(0xc8dcf0, 85, 255);

    this.camera = new THREE.PerspectiveCamera(86, initW / initH, 0.1, 450);
    this.scene.add(this.camera);

    // Mandatory studio environment reflection map
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // Cinematic High-Contrast Lighting System
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffedd5, 2.25);
    sun.position.set(65, 110, 55);
    if (!this.isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const d = 90;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 240;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.025;
    }
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-70, 60, -65);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xf43f5e, 0.45);
    fillLight.position.set(0, -30, 70);
    this.scene.add(fillLight);

    const initialMapScheme = getMapColorScheme(this.mapColorId);
    this.scene.background = new THREE.Color(initialMapScheme.sky);
    this.scene.fog = new THREE.Fog(initialMapScheme.fog, 85, 255);
    this.arenaRefs = buildArenaEnvironment(
      this.scene,
      this.isSoftwareGl,
      initialMapScheme
    );
    applySniperColorScheme(this.arenaRefs, getSniperColorScheme(this.sniperColorId));
    applyViewmodelPlayerColorScheme(this.arenaRefs, getPlayerColorScheme(this.playerColorId));
    applyMapColorScheme(this.scene, this.arenaRefs, initialMapScheme);
    this.camera.add(this.arenaRefs.sniperViewmodel);

    // Pre-allocate pooled particle ring buffer (96 instances)
    const pCount = 96;
    const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, pCount);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < pCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xf59e0b),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.scene.add(this.particleMesh);

    // Pre-allocate 18 multi-layer sniper bullet tracer slots (core + vapor sheath + flying bolt)
    const coreGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
    coreGeo.rotateX(Math.PI / 2);
    const trailGeo = new THREE.CylinderGeometry(0.062, 0.044, 1, 8);
    trailGeo.rotateX(Math.PI / 2);
    const bulletGeo = new THREE.CylinderGeometry(0.046, 0.022, 1, 6);
    bulletGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const trailMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bulletMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      const trailMesh = new THREE.Mesh(trailGeo, trailMat);
      const bulletMesh = new THREE.Mesh(bulletGeo, bulletMat);
      coreMesh.visible = false;
      trailMesh.visible = false;
      bulletMesh.visible = false;
      coreMesh.frustumCulled = false;
      trailMesh.frustumCulled = false;
      bulletMesh.frustumCulled = false;
      this.scene.add(coreMesh);
      this.scene.add(trailMesh);
      this.scene.add(bulletMesh);
      this.tracers.push({
        coreMesh,
        trailMesh,
        bulletMesh,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        dir: new THREE.Vector3(0, 0, -1),
        dist: 0,
        bulletLength: 1.8,
        bulletProgress: 0,
        bulletDuration: 0.08,
        life: 0,
        maxLife: 0.52,
      });
    }

    // Spawn Bot Entities + Visual Rigs
    this.resetMatchEntities();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // ResizeObserver for crisp responsive viewport
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this.resizeObserver.observe(this.container);

    this.bindEvents();

    if (autostart) {
      this.startMatch();
    } else {
      this.setPhase('title');
      this.emitHud();
    }

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private resetMatchEntities(): void {
    this.player = createInitialPlayer(PLAYER_SPAWN);
    this.eliminations = 0;
    this.deaths = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.headshots = 0;
    this.airshots = 0;
    this.streak = 0;
    this.elapsedSeconds = 0;
    this.respawnTimer = 0;
    this.deathAnimTimer = 0;
    this.spawnAnimTimer = 0;
    this.wasGrounded = true;
    this.landingDip = 0;
    this.ammoRefillSeq = 0;
    this.healSeq = 0;
    this.respawnHudAccum = 0;
    this.respawnShieldTimer = 0;
    this.inspectTimer = 0;
    this.sound.stopInspect();
    this.idleTimer = 0;
    this.idleInspectTriggered = false;
    this.killFeed = [];
    this.killFeedSeq = 0;
    this.lastDamageBotId = null;
    this.lastKillerName = null;
    this.lastKillerHeadshot = false;
    this.lastKillerAirshot = false;
    this.lastKillerGrapple = false;
    this.hitstopTimer = 0;
    this.cameraShakeTrauma = 0;
    this.muzzleFlashTimer = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerType = 'none';
    this.calloutTimer = 0;
    this.calloutText = '';
    this.calloutType = null;
    this.clearHeldInputs();

    // Dispose old bot rigs if resetting
    for (const rig of this.botRigs.values()) {
      this.scene.remove(rig.group);
    }
    this.botRigs.clear();

    this.bots = BOT_SPAWNS.map((sp, idx) => {
      const hpBits = new Uint8Array(1);
      hpBits[0] = MAX_HEALTH;
      const bot: BotEntity = {
        id: sp.id,
        archetype: sp.archetype,
        pos: { x: sp.x, y: sp.y, z: sp.z },
        vel: { x: 0, y: 0, z: 0 },
        yaw: 0,
        hpBits,
        maxHp: MAX_HEALTH,
        alive: true,
        respawnTimer: 0,
        koTimer: 0,
        hitFlashTimer: 0,
        telegraphTimer: 0,
        attackCooldown: 5.0 + idx * 0.9,
        patrolIndex: 0,
        patrolTargets: sp.patrolTargets,
        strafeDir: idx % 2 === 0 ? 1 : -1,
        strafeTimer: 1.5,
        hasLineOfSight: false,
        spawnAnimTimer: 0,
      };
      const rig = createBotRig(sp.archetype, this.isSoftwareGl);
      rig.group.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
      rig.hitboxGroup.visible = this.showHitboxes;
      this.scene.add(rig.group);
      this.botRigs.set(bot.id, rig);
      return bot;
    });
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    if (phase !== 'paused') {
      this.stopMpPauseBackgroundLoop();
    }
    if (phase !== 'playing') {
      this.scoreboardHeld = false;
      this.clearHeldInputs();
      if (this.matchMode === 'multiplayer' && phase === 'paused') {
        this.player.jumpBufferTimer = 0;
        this.player.coyoteTimer = 0;
        if (this.player.grapple.active) {
          this.player.grapple.active = false;
          this.player.grapple.point = null;
          this.player.grapple.cooldown = GRAPPLE_COOLDOWN;
          this.sound.playGrappleRelease();
        }
        if (this.player.vel.y > 0) {
          this.player.vel.y = 0;
        }
        if (!this.player.grounded) {
          this.player.vel.x *= 0.45;
          this.player.vel.z *= 0.45;
        }
        this.mpStateSendAccum = 0;
        if (this.mpRole === 'duelist' && this.prevLocalMpAlive) {
          this.mpClient?.sendPlayerState({
            pos: this.player.pos,
            vel: this.player.vel,
            yaw: this.player.yaw,
            pitch: this.player.pitch,
            scoped: false,
            crouching: this.player.crouching,
            sliding: this.player.sliding,
            grappleActive: false,
            grapplePoint: null,
            paused: true,
          });
        }
        this.startMpPauseBackgroundLoop();
      }
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else if (
      this.matchMode === 'multiplayer' &&
      this.mpRole === 'duelist' &&
      this.prevLocalMpAlive
    ) {
      this.mpClient?.sendPlayerState({
        pos: this.player.pos,
        vel: this.player.vel,
        yaw: this.player.yaw,
        pitch: this.player.pitch,
        scoped: this.player.scoped,
        crouching: this.player.crouching,
        sliding: this.player.sliding,
        grappleActive: this.player.grapple.active,
        grapplePoint: this.player.grapple.point,
        paused: false,
      });
    }
  }

  private startMpPauseBackgroundLoop(): void {
    this.stopMpPauseBackgroundLoop();
    this.mpPauseLastMs = performance.now();
    this.mpPauseIntervalId = window.setInterval(() => {
      if (
        this.destroyed ||
        this.phase !== 'paused' ||
        this.matchMode !== 'multiplayer'
      ) {
        this.stopMpPauseBackgroundLoop();
        return;
      }
      const now = performance.now();
      // Only step via background interval when rAF is throttled/stalled (e.g. tab hidden or unfocused)
      if (now - this.lastTimestamp < 65) {
        this.mpPauseLastMs = now;
        return;
      }
      let remaining = Math.min(0.25, Math.max(0.01, (now - this.mpPauseLastMs) / 1000));
      this.mpPauseLastMs = now;
      this.lastTimestamp = now;
      while (remaining > 0.001) {
        const step = Math.min(0.05, remaining);
        this.updateMultiplayerPaused(step);
        remaining -= step;
      }
    }, 50);
  }

  private stopMpPauseBackgroundLoop(): void {
    if (this.mpPauseIntervalId !== null) {
      window.clearInterval(this.mpPauseIntervalId);
      this.mpPauseIntervalId = null;
    }
  }

  public startMatch(): void {
    this.sound.warmUp();
    this.clearRemotePlayers();
    this.matchMode = 'singleplayer';
    this.mpClient = null;
    this.mpLocalPlayerId = null;
    this.mpRoom = null;
    this.mpRole = null;
    this.resetMatchEntities();
    this.setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus?.();
    this.requestPointerLockSafe();
    this.emitHud();
  }

  public startMultiplayerMatch(
    room: MultiplayerRoomSnapshot,
    localPlayerId: string,
    client: MultiplayerClient
  ): void {
    this.sound.warmUp();
    this.clearBots();
    this.clearRemotePlayers();
    this.matchMode = 'multiplayer';
    this.mpClient = client;
    this.mpLocalPlayerId = localPlayerId;
    this.mpRoom = room;
    this.mpStateSendAccum = 0;
    this.refreshMobileControlsState();

    this.eliminations = 0;
    this.deaths = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.headshots = 0;
    this.airshots = 0;
    this.streak = 0;
    this.elapsedSeconds = 0;
    this.respawnTimer = 0;
    this.deathAnimTimer = 0;
    this.spawnAnimTimer = 0.65;
    this.wasGrounded = true;
    this.landingDip = 0;
    this.ammoRefillSeq = 0;
    this.healSeq = 0;
    this.respawnHudAccum = 0;
    this.respawnShieldTimer = RESPAWN_SHIELD_DURATION;
    this.inspectTimer = 0;
    this.sound.stopInspect();
    this.idleTimer = 0;
    this.idleInspectTriggered = false;
    this.killFeed = [];
    this.killFeedSeq = 0;
    this.lastDamageBotId = null;
    this.lastKillerName = null;
    this.lastKillerHeadshot = false;
    this.lastKillerAirshot = false;
    this.lastKillerGrapple = false;
    this.hitstopTimer = 0;
    this.cameraShakeTrauma = 0;
    this.muzzleFlashTimer = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerType = 'none';
    this.clearHeldInputs();

    const localPlayer = room.players.find((p) => p.id === localPlayerId);
    if (localPlayer) {
      this.playerColorId = localPlayer.playerColorId;
      this.sniperColorId = localPlayer.sniperColorId;
      applySniperColorScheme(this.arenaRefs, getSniperColorScheme(this.sniperColorId));
      applyViewmodelPlayerColorScheme(this.arenaRefs, getPlayerColorScheme(this.playerColorId));
    }
    this.mpRole = localPlayer?.role ?? 'spectator';
    const modeMeta = ROOM_MODE_INFO[room.mode];

    if (this.mpRole === 'duelist' && localPlayer) {
      const spawn: SpawnPoint = {
        x: localPlayer.pos.x,
        y: localPlayer.pos.y,
        z: localPlayer.pos.z,
        yaw: localPlayer.yaw,
        pitch: localPlayer.pitch,
      };
      this.player = createInitialPlayer(spawn);
      this.prevLocalMpHp = MAX_HEALTH;
      this.prevLocalMpAlive = true;
      this.calloutText = `${modeMeta.label} · FIRST TO ${room.killLimit}`;
      this.calloutType = 'normal';
      this.calloutTimer = 2.0;
    } else {
      this.player = createInitialPlayer(PLAYER_SPAWN);
      this.mpSpectatorIndex = 0;
      this.respawnShieldTimer = 0;
      this.spawnAnimTimer = 0;
      this.calloutText = `SPECTATING ${modeMeta.label}`;
      this.calloutType = 'normal';
      this.calloutTimer = 2.0;
    }

    this.syncRemotePlayersFromRoom(room);
    this.setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus?.();
    this.requestPointerLockSafe();
    this.emitHud();
  }

  public applyMultiplayerRoomState(room: MultiplayerRoomSnapshot): void {
    if (this.matchMode !== 'multiplayer') return;
    this.mpRoom = room;
    this.syncRemotePlayersFromRoom(room);

    const local = room.players.find((p) => p.id === this.mpLocalPlayerId);
    if (local) {
      if (this.playerColorId !== local.playerColorId) {
        this.playerColorId = local.playerColorId;
        applyViewmodelPlayerColorScheme(this.arenaRefs, getPlayerColorScheme(this.playerColorId));
      }
      this.mpRole = local.role;
      this.eliminations = local.kills;
      this.deaths = local.deaths;
      this.shotsFired = local.shotsFired;
      this.shotsHit = local.shotsHit;
      this.headshots = local.headshots;
      this.airshots = local.airshots;
      this.streak = local.streak;

      if (local.role === 'duelist') {
        if (local.alive && local.hp < this.prevLocalMpHp) {
          const dmg = this.prevLocalMpHp - local.hp;
          this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.45);
          this.sound.playPlayerHurt();
          this.calloutText = `HIT -${dmg} HP`;
          this.calloutType = 'damage';
          this.calloutTimer = 0.9;
        }
        setHealth(this.player, local.hp);
        this.prevLocalMpHp = local.hp;
        this.respawnShieldTimer = local.respawnShieldTimer;

        if (this.prevLocalMpAlive && !local.alive) {
          this.prevLocalMpAlive = false;
          this.respawnTimer = local.respawnTimer;
          this.deathAnimTimer = 0.55;
          this.sound.playMatchEnd(false);
          this.setPhase('respawn');
        } else if (!local.alive) {
          this.respawnTimer = local.respawnTimer;
        }
      }
    }

    this.emitHud();
  }

  public applyMultiplayerStateSync(
    timeRemainingSec: number,
    players: CompactPlayerMotion[]
  ): void {
    if (this.matchMode !== 'multiplayer') return;
    if (this.mpRoom) {
      this.mpRoom.timeRemainingSec = timeRemainingSec;
    }
    for (let i = 0; i < players.length; i++) {
      const mp = players[i];
      if (mp.id === this.mpLocalPlayerId) continue;
      const remote = this.remoteStates.get(mp.id);
      if (!remote) continue;
      remote.targetPos.set(mp.pos[0], mp.pos[1], mp.pos[2]);
      remote.targetYaw = mp.yaw;
      remote.targetPitch = mp.pitch;
      remote.scoped = (mp.flags & 1) !== 0;
      const grappleActive = (mp.flags & 2) !== 0;
      remote.crouching = (mp.flags & 4) !== 0;
      remote.sliding = (mp.flags & 8) !== 0;
      remote.grappleActive = grappleActive;
      if (grappleActive && mp.grapplePoint) {
        if (!remote.grapplePoint) {
          remote.grapplePoint = {
            x: mp.grapplePoint[0],
            y: mp.grapplePoint[1],
            z: mp.grapplePoint[2],
          };
        } else {
          remote.grapplePoint.x = mp.grapplePoint[0];
          remote.grapplePoint.y = mp.grapplePoint[1];
          remote.grapplePoint.z = mp.grapplePoint[2];
        }
      } else {
        remote.grapplePoint = null;
      }
    }
  }

  public handleMultiplayerPlayerRespawned(
    playerId: string,
    spawn: SpawnPoint,
    room: MultiplayerRoomSnapshot
  ): void {
    if (this.matchMode !== 'multiplayer') return;
    this.mpRoom = room;

    if (playerId === this.mpLocalPlayerId) {
      this.player = createInitialPlayer(spawn);
      this.mpRole = 'duelist';
      this.prevLocalMpHp = MAX_HEALTH;
      this.prevLocalMpAlive = true;
      this.respawnTimer = 0;
      this.respawnShieldTimer = RESPAWN_SHIELD_DURATION;
      this.lastKillerName = null;
      this.lastKillerHeadshot = false;
      this.lastKillerAirshot = false;
      this.lastKillerGrapple = false;
      this.deathAnimTimer = 0;
      this.spawnAnimTimer = 0.65;
      this.wasGrounded = true;
      this.landingDip = 0;
      this.scopeKeyHeld = false;
      this.scopeMouseHeld = false;
      this.scopeToggleLatched = false;
      this.touchScopeLatched = false;
      this.calloutText = 'REDEPLOYED';
      this.calloutType = 'normal';
      this.calloutTimer = 1.3;
      this.clearHeldInputs();
      if (this.phase === 'respawn') {
        this.setPhase('playing');
        this.requestPointerLockSafe();
      }
      this.sound.playRespawn();
      _v1.set(spawn.x, spawn.y + 1.1, spawn.z);
      this.spawnBurst(_v1, 20, 0x38bdf8, 9);
      this.syncRemotePlayersFromRoom(room);
      this.emitHud();
      return;
    }

    this.syncRemotePlayersFromRoom(room);
    const remote = this.remoteStates.get(playerId);
    if (remote) {
      remote.pos.set(spawn.x, spawn.y, spawn.z);
      remote.targetPos.set(spawn.x, spawn.y, spawn.z);
      remote.yaw = spawn.yaw;
      remote.targetYaw = spawn.yaw;
      remote.pitch = spawn.pitch;
      remote.targetPitch = spawn.pitch;
      remote.alive = true;
      remote.koTimer = 0;
      remote.crouching = false;
      remote.sliding = false;
      remote.crouchBlend = 0;
      remote.slideBlend = 0;
      remote.respawnShieldTimer = RESPAWN_SHIELD_DURATION;
      _v1.set(spawn.x, spawn.y + 1.1, spawn.z);
      this.spawnBurst(_v1, 14, getPlayerColorScheme(remote.playerColorId).trim, 8);
    }
    this.emitHud();
  }

  public handleMultiplayerShotResult(
    msg: Extract<ServerWsMessage, { type: 'shot_result' }>
  ): void {
    if (this.matchMode !== 'multiplayer') return;

    if (msg.shooterId === this.mpLocalPlayerId) {
      const keepRecentLocalReload =
        msg.fired &&
        !msg.reloading &&
        !msg.killed &&
        this.player.reloading &&
        this.player.reloadTimer > SNIPER_RELOAD_TIME - 0.5;
      if (!keepRecentLocalReload) {
        this.player.ammo = msg.ammo;
        this.player.reloading = msg.reloading;
        this.player.reloadTimer = msg.reloadTimer;
      }
      this.player.boltTimer = msg.boltTimer;
      if (!msg.fired) return;

      _v2.set(msg.tracerEnd.x, msg.tracerEnd.y, msg.tracerEnd.z);
      if (msg.hitPlayerId) {
        if (msg.shieldBlocked) {
          this.sound.playShieldBlock();
          this.calloutText = 'SHIELDED';
          this.calloutType = 'normal';
          this.calloutTimer = 0.65;
          this.spawnBurst(_v2, 12, 0x38bdf8, 8);
        } else {
          this.hitmarkerTimer = 0.24;
          this.hitmarkerType = msg.headshot ? 'head' : 'body';
          this.sound.playHitmarker(msg.headshot);
          const remote = this.remoteStates.get(msg.hitPlayerId);
          if (remote) remote.hitFlashTimer = 0.09;
          this.spawnBurst(_v2, 18, msg.headshot ? 0xfbbf24 : 0xf43f5e, 11);

          if (msg.killed) {
            this.hitstopTimer = 0.045;
            this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.16);
            this.ammoRefillSeq += 1;
            if (msg.healed > 0) this.healSeq += 1;
            this.scopeKeyHeld = false;
            this.scopeMouseHeld = false;
            this.scopeToggleLatched = false;
            this.touchScopeLatched = false;
            const wasScoped = this.player.scoped;
            this.player.scoped = false;
            if (wasScoped) {
              this.sound.playScopeToggle(false);
            }
            const healTag = msg.healed > 0 ? ` · +${msg.healed} HP` : '';
            const victimName =
              remote?.name ??
              this.mpRoom?.players.find((p) => p.id === msg.hitPlayerId)?.name ??
              '';
            const victimTag = victimName ? ` · ${victimName}` : '';
            this.calloutText = msg.headshot
              ? `HEADSHOT${victimTag}${healTag}`
              : `ELIMINATED${victimTag}${healTag}`;
            this.calloutType = msg.headshot ? 'headshot' : msg.healed > 0 ? 'heal' : 'normal';
            this.calloutTimer = 1.8;
          }
        }
      } else {
        this.spawnBurst(_v2, 7, 0x94a3b8, 6);
      }
      this.emitHud();
      return;
    }

    // Remote opponent or spectated player fired
    if (!msg.fired) return;
    const shooterRemote = this.remoteStates.get(msg.shooterId);
    if (shooterRemote && shooterRemote.alive) {
      // Compute world barrel muzzle from remote player's rig pose so tracers emerge cleanly from their sniper
      _euler.set(shooterRemote.pitch * 0.65, shooterRemote.yaw, 0, 'YXZ');
      _v1.set(0.2, 0.19, -1.16).applyEuler(_euler).add(shooterRemote.pos);
      _v1.y += 1.02;
    } else {
      _v1.set(msg.tracerStart.x, msg.tracerStart.y, msg.tracerStart.z);
    }
    _v2.set(msg.tracerEnd.x, msg.tracerEnd.y, msg.tracerEnd.z);
    const tracerHex = msg.headshot
      ? 0xfbbf24
      : shooterRemote
        ? getSniperColorScheme(shooterRemote.sniperColorId).tracer
        : 0xf43f5e;
    this.spawnTracer(_v1, _v2, tracerHex);
    this.spawnBurst(_v2, msg.hitPlayerId ? 14 : 6, tracerHex, 8);
    this.sound.playSniperShot();

    if (msg.hitPlayerId === this.mpLocalPlayerId) {
      if (msg.shieldBlocked) {
        this.sound.playShieldBlock();
        this.calloutText = 'SHIELDED';
        this.calloutType = 'normal';
        this.calloutTimer = 0.55;
        this.emitHud();
      } else if (msg.killed) {
        const killerName =
          shooterRemote?.name ??
          this.mpRoom?.players.find((p) => p.id === msg.shooterId)?.name ??
          null;
        if (killerName) {
          this.lastKillerName = killerName;
          this.lastKillerHeadshot = msg.headshot;
          this.emitHud();
        }
      }
    }
  }

  public handleMultiplayerKillEvent(
    event: MultiplayerKillEvent,
    room: MultiplayerRoomSnapshot
  ): void {
    if (this.matchMode !== 'multiplayer') return;
    this.mpRoom = room;
    this.pushKillFeedEntry(
      event.killerName,
      event.victimName,
      event.headshot,
      event.airshot,
      event.grappleShot,
      event.killerId === this.mpLocalPlayerId
    );
    if (event.victimId === this.mpLocalPlayerId) {
      this.lastKillerName = event.killerName;
      this.lastKillerHeadshot = event.headshot;
      this.lastKillerAirshot = event.airshot;
      this.lastKillerGrapple = event.grappleShot;
    } else {
      const victim = this.remoteStates.get(event.victimId);
      if (victim) {
        victim.alive = false;
        victim.koTimer = 0.42;
      }
    }
    this.emitHud();
  }

  public handleMultiplayerMatchEnded(room: MultiplayerRoomSnapshot): void {
    if (this.matchMode !== 'multiplayer') return;
    this.mpRoom = room;
    this.sound.stopInspect();
    this.setPhase('ended');
    const localPlayer = room.players.find((p) => p.id === this.mpLocalPlayerId);
    const isWinner =
      room.mode === 'tdm'
        ? Boolean(room.winnerTeam && localPlayer?.team === room.winnerTeam)
        : room.winnerId !== null && room.winnerId === this.mpLocalPlayerId;
    this.sound.playMatchEnd(isWinner);
    this.emitHud();
  }

  public exitMultiplayerToTitle(): void {
    this.stopMpPauseBackgroundLoop();
    this.clearRemotePlayers();
    this.matchMode = 'singleplayer';
    this.mpClient = null;
    this.mpLocalPlayerId = null;
    this.mpRoom = null;
    this.mpRole = null;
    this.refreshMobileControlsState();
    this.resetMatchEntities();
    this.setPhase('title');
    this.emitHud();
  }

  private clearBots(): void {
    for (const rig of this.botRigs.values()) {
      this.scene.remove(rig.group);
    }
    this.botRigs.clear();
    this.bots = [];
  }

  private clearRemotePlayers(): void {
    for (const rig of this.remoteRigs.values()) {
      this.scene.remove(rig.group);
      this.scene.remove(rig.grappleLine);
      this.scene.remove(rig.grappleTip);
    }
    this.remoteRigs.clear();
    this.remoteStates.clear();
  }

  private syncRemotePlayersFromRoom(room: MultiplayerRoomSnapshot): void {
    const activeIds = new Set<string>();
    const localPlayer = room.players.find((p) => p.id === this.mpLocalPlayerId);

    for (const p of room.players) {
      if (p.role !== 'duelist' || p.id === this.mpLocalPlayerId) continue;
      activeIds.add(p.id);
      const isEnemy =
        room.mode === 'tdm'
          ? Boolean(p.team && localPlayer?.team ? p.team !== localPlayer.team : p.team === 'red')
          : true;

      const existing = this.remoteStates.get(p.id);
      if (!existing) {
        const state: RemoteInterpolatedPlayer = {
          id: p.id,
          name: p.name,
          team: p.team,
          isEnemy,
          pos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z),
          targetPos: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z),
          yaw: p.yaw,
          targetYaw: p.yaw,
          pitch: p.pitch,
          targetPitch: p.pitch,
          scoped: p.scoped,
          crouching: p.crouching,
          sliding: p.sliding,
          grappleActive: p.grappleActive,
          grapplePoint: p.grapplePoint ? { ...p.grapplePoint } : null,
          alive: p.alive,
          hp: p.hp,
          maxHp: p.maxHp,
          respawnShieldTimer: p.respawnShieldTimer,
          playerColorId: p.playerColorId,
          sniperColorId: p.sniperColorId,
          hitFlashTimer: 0,
          koTimer: 0,
          stridePhase: 0,
          crouchBlend: p.crouching ? 1 : 0,
          slideBlend: p.sliding ? 1 : 0,
        };
        this.remoteStates.set(p.id, state);
        const rig = createRemotePlayerRig(
          this.isSoftwareGl,
          getPlayerColorScheme(p.playerColorId),
          getSniperColorScheme(p.sniperColorId),
          isEnemy
        );
        rig.group.position.copy(state.pos);
        rig.hitboxGroup.visible = this.showHitboxes && state.alive;
        this.scene.add(rig.group);
        this.scene.add(rig.grappleLine);
        this.scene.add(rig.grappleTip);
        this.remoteRigs.set(p.id, rig);
      } else {
        existing.name = p.name;
        existing.team = p.team;
        const colorOrTeamChanged =
          existing.isEnemy !== isEnemy ||
          existing.playerColorId !== p.playerColorId ||
          existing.sniperColorId !== p.sniperColorId;
        existing.isEnemy = isEnemy;
        existing.playerColorId = p.playerColorId;
        existing.sniperColorId = p.sniperColorId;
        if (colorOrTeamChanged) {
          const rig = this.remoteRigs.get(p.id);
          if (rig) {
            applyRemoteRigAllegiance(
              rig,
              isEnemy,
              getPlayerColorScheme(p.playerColorId),
              getSniperColorScheme(p.sniperColorId)
            );
          }
        }
        existing.targetPos.set(p.pos.x, p.pos.y, p.pos.z);
        existing.targetYaw = p.yaw;
        existing.targetPitch = p.pitch;
        existing.scoped = p.scoped;
        existing.crouching = p.crouching;
        existing.sliding = p.sliding;
        existing.grappleActive = p.grappleActive;
        existing.grapplePoint = p.grapplePoint ? { ...p.grapplePoint } : null;
        existing.alive = p.alive;
        existing.hp = p.hp;
        existing.maxHp = p.maxHp;
        existing.respawnShieldTimer = p.respawnShieldTimer;
      }
    }

    for (const id of Array.from(this.remoteStates.keys())) {
      if (!activeIds.has(id)) {
        this.remoteStates.delete(id);
        const rig = this.remoteRigs.get(id);
        if (rig) {
          this.scene.remove(rig.group);
          this.scene.remove(rig.grappleLine);
          this.scene.remove(rig.grappleTip);
          this.remoteRigs.delete(id);
        }
      }
    }
  }

  public respawnPlayer(): void {
    if (this.matchMode === 'multiplayer') return;
    if (this.phase !== 'respawn' || this.respawnTimer > 0) return;
    this.player = createInitialPlayer(PLAYER_SPAWN);
    this.streak = 0;
    this.respawnTimer = 0;
    this.respawnShieldTimer = RESPAWN_SHIELD_DURATION;
    this.lastKillerName = null;
    this.lastKillerHeadshot = false;
    this.lastKillerAirshot = false;
    this.lastKillerGrapple = false;
    this.deathAnimTimer = 0;
    this.spawnAnimTimer = 0.65;
    this.wasGrounded = true;
    this.landingDip = 0;
    this.inspectTimer = 0;
    this.idleTimer = 0;
    this.idleInspectTriggered = false;
    this.hitstopTimer = 0;
    this.cameraShakeTrauma = 0;
    this.muzzleFlashTimer = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerType = 'none';
    this.calloutTimer = 1.3;
    this.calloutText = 'REDEPLOYED';
    this.calloutType = 'normal';
    this.clearHeldInputs();
    this.setPhase('playing');
    this.sound.playRespawn();
    _v1.set(PLAYER_SPAWN.x, PLAYER_SPAWN.y + 1.1, PLAYER_SPAWN.z);
    this.spawnBurst(_v1, 20, 0x38bdf8, 9);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.renderer.domElement.focus?.();
    this.requestPointerLockSafe();
    this.emitHud();
  }

  public resumeMatch(): void {
    if (this.phase !== 'paused') return;
    this.sound.warmUp();
    this.lastTimestamp = performance.now();
    this.setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.requestPointerLockSafe();
    this.emitHud();
  }

  public pauseMatch(): void {
    if (this.phase !== 'playing') return;
    this.sound.stopInspect();
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore exit errors
      }
    }
    this.setPhase('paused');
    this.emitHud();
  }

  public returnToTitle(): void {
    if (this.matchMode === 'multiplayer') {
      this.mpClient?.leaveRoom();
      this.exitMultiplayerToTitle();
      return;
    }
    this.resetMatchEntities();
    this.setPhase('title');
    this.emitHud();
  }

  public setSensitivity(value: number): void {
    const clamped = Math.round(Math.max(0.2, Math.min(2.5, value)) * 100) / 100;
    this.sensitivity = clamped;
    try {
      localStorage.setItem('skyhook_sensitivity', String(clamped));
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public setSoundSettings(partial: Partial<SoundSettings>): void {
    this.sound.setSoundSettings(partial);
    try {
      localStorage.setItem('skyhook_sound', JSON.stringify(this.sound.getSoundSettings()));
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public setToggleSniper(enabled: boolean): void {
    this.toggleSniper = enabled;
    this.scopeToggleLatched = false;
    this.scopeKeyHeld = false;
    this.scopeMouseHeld = false;
    this.player.scoped = false;
    try {
      localStorage.setItem('skyhook_toggle_sniper', String(enabled));
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public setShowHitboxes(enabled: boolean): void {
    this.showHitboxes = enabled;
    this.syncBotHitboxes();
    try {
      localStorage.setItem('skyhook_show_hitboxes', String(enabled));
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public setAimAssist(enabled: boolean): void {
    if (this.matchMode === 'multiplayer' && !this.mobileControlsActive) {
      this.emitHud();
      return;
    }
    this.aimAssist = enabled;
    try {
      localStorage.setItem('skyhook_aim_assist', String(enabled));
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  private enableMobileDefaultsIfUnset(): void {
    try {
      if (localStorage.getItem('skyhook_aim_assist') === null) {
        this.aimAssist = true;
      }
    } catch {
      this.aimAssist = true;
    }
  }

  public setServerDetectedMobile(mobile: boolean): void {
    if (!mobile || this.serverDetectedMobile) return;
    this.serverDetectedMobile = true;
    this.enableMobileDefaultsIfUnset();
    this.refreshMobileControlsState();
    this.emitHud();
  }

  private getDevicePlatform(): PlayerPlatform {
    return this.detectedMobileDevice || this.observedTouchInput || this.serverDetectedMobile
      ? 'mobile'
      : 'desktop';
  }

  private refreshMobileControlsState(): boolean {
    const prevActive = this.mobileControlsActive;
    if (this.matchMode === 'multiplayer') {
      const poolPlatform = this.mpRoom?.platform ?? this.getDevicePlatform();
      this.mobileControlsActive = poolPlatform === 'mobile';
    } else {
      this.mobileControlsActive = resolveMobileControlsActive(
        this.mobileUiMode,
        this.detectedMobileDevice || this.serverDetectedMobile,
        this.observedTouchInput
      );
    }
    this.input.grappleMinDot = this.mobileControlsActive ? 0.9 : undefined;
    if (prevActive && !this.mobileControlsActive) {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.touchJumpHeld = false;
      this.touchAirGrappleArmed = false;
      this.touchCrouchLatched = false;
      this.touchSlideTriggered = false;
      this.touchScopeLatched = false;
      this.clearHeldInputs();
    }
    if (this.mobileControlsActive && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    return prevActive !== this.mobileControlsActive;
  }

  public setMobileUiMode(mode: MobileUiMode): void {
    if (this.matchMode === 'multiplayer') {
      this.emitHud();
      return;
    }
    this.mobileUiMode = sanitizeMobileUiMode(mode);
    this.refreshMobileControlsState();
    try {
      localStorage.setItem('skyhook_mobile_ui', this.mobileUiMode);
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public setTouchAutoFire(_enabled: boolean): void {
    try {
      localStorage.removeItem('skyhook_touch_autofire');
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public setTouchMove(x: number, y: number): void {
    if (this.phase !== 'playing') return;
    const clampedX = Math.max(-1, Math.min(1, x));
    const clampedY = Math.max(-1, Math.min(1, y));
    this.touchMoveX = clampedX;
    this.touchMoveY = clampedY;
    if (Math.abs(clampedX) > 0.05 || Math.abs(clampedY) > 0.05) {
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    }
    this.syncDirectionalInput();
  }

  public addTouchLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const baseSens = this.player.scoped
      ? 0.0022
      : this.player.grapple.active
        ? 0.0042
        : 0.0048;
    const sens = baseSens * this.sensitivity;
    if (dx !== 0 || dy !== 0) {
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    }
    this.player.yaw -= dx * sens;
    this.player.pitch = THREE.MathUtils.clamp(
      this.player.pitch - dy * sens,
      -Math.PI / 2 + 0.08,
      Math.PI / 2 - 0.08
    );
  }

  public setTouchJumpGrapple(pressed: boolean): void {
    if (this.phase !== 'playing') return;
    if (this.matchMode === 'multiplayer' && this.mpRole === 'spectator') {
      if (pressed && !this.touchJumpHeld) {
        this.mpSpectatorIndex = (this.mpSpectatorIndex + 1) % 2;
        this.emitHud();
      }
      this.touchJumpHeld = pressed;
      return;
    }
    if (pressed) {
      if (!this.touchJumpHeld) {
        this.input.jumpJustPressed = true;
      }
      if (!this.player.grounded && this.player.coyoteTimer <= 0) {
        this.touchAirGrappleArmed = true;
      }
      this.input.jumpHeld = true;
      this.touchJumpHeld = true;
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    } else {
      this.touchJumpHeld = false;
      this.touchAirGrappleArmed = false;
      this.input.jumpHeld = this.activeInputs.has(this.controls.jumpGrapple);
      this.input.jumpJustReleased = true;
    }
  }

  public triggerTouchCrouchSlide(): void {
    if (this.phase !== 'playing') return;
    if (this.matchMode === 'multiplayer' && this.mpRole === 'spectator') return;
    this.idleTimer = 0;
    this.idleInspectTriggered = false;

    if (this.player.sliding || this.touchCrouchLatched || this.player.crouching) {
      this.touchCrouchLatched = false;
      this.touchSlideTriggered = false;
      this.input.crouchHeld = false;
      return;
    }

    const horizSpeed = Math.hypot(this.player.vel.x, this.player.vel.z);
    if (this.player.grounded && horizSpeed >= 7.2 && this.player.slideCooldown <= 0) {
      this.touchCrouchLatched = true;
      this.touchSlideTriggered = true;
      this.input.crouchJustPressed = true;
      this.input.crouchHeld = true;
    } else {
      this.touchCrouchLatched = true;
      this.touchSlideTriggered = false;
      this.input.crouchJustPressed = true;
      this.input.crouchHeld = true;
    }
  }

  public toggleTouchScope(): void {
    if (this.phase !== 'playing') return;
    if (this.matchMode === 'multiplayer' && this.mpRole === 'spectator') return;
    this.cancelWeaponInspect();
    this.idleTimer = 0;
    this.idleInspectTriggered = false;
    this.touchScopeLatched = !this.touchScopeLatched;
    this.syncScopeState();
  }

  public triggerTouchFire(): void {
    if (this.phase !== 'playing') return;
    if (this.matchMode === 'multiplayer' && this.mpRole === 'spectator') {
      this.mpSpectatorIndex = (this.mpSpectatorIndex + 1) % 2;
      this.emitHud();
      return;
    }
    this.cancelWeaponInspect();
    this.idleTimer = 0;
    this.idleInspectTriggered = false;
    this.fireSniper();
  }

  public triggerTouchReload(): void {
    if (this.phase !== 'playing') return;
    if (this.matchMode === 'multiplayer' && this.mpRole === 'spectator') return;
    this.cancelWeaponInspect();
    this.idleTimer = 0;
    this.idleInspectTriggered = false;
    if (startSniperReload(this.player)) {
      this.scopeToggleLatched = false;
      this.touchScopeLatched = false;
      this.sound.playReload();
      if (this.matchMode === 'multiplayer') {
        this.mpClient?.sendReloadStart();
      }
      this.syncScopeState();
      this.emitHud();
    }
  }

  public triggerTouchInspect(): void {
    this.triggerWeaponInspect();
  }

  public setTouchScoreboardOpen(open: boolean): void {
    if (this.scoreboardHeld !== open) {
      this.scoreboardHeld = open;
      this.emitHud();
    }
  }

  private syncBotHitboxes(): void {
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      const rig = this.botRigs.get(bot.id);
      if (rig) {
        rig.hitboxGroup.visible = this.showHitboxes && bot.alive;
      }
    }
    for (const [id, remote] of this.remoteStates) {
      const rig = this.remoteRigs.get(id);
      if (rig) {
        rig.hitboxGroup.visible = this.showHitboxes && remote.alive;
      }
    }
  }

  public rebindControlAction(action: ControlAction, code: string): void {
    this.controls = rebindControl(this.controls, action, code);
    this.clearHeldInputs();
    try {
      localStorage.setItem('skyhook_controls', JSON.stringify(this.controls));
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public resetControls(): void {
    this.controls = { ...DEFAULT_CONTROL_BINDINGS };
    this.clearHeldInputs();
    try {
      localStorage.setItem('skyhook_controls', JSON.stringify(this.controls));
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public setPlayerColor(id: PlayerColorId): void {
    const scheme = getPlayerColorScheme(id);
    if (this.matchMode === 'multiplayer' && this.mpRoom) {
      const takenByOther = this.mpRoom.players.some(
        (p) => p.id !== this.mpLocalPlayerId && p.playerColorId === scheme.id
      );
      if (takenByOther) {
        this.emitHud();
        return;
      }
      this.playerColorId = scheme.id;
      this.mpClient?.setPlayerColor(scheme.id);
    } else {
      this.playerColorId = scheme.id;
    }
    try {
      localStorage.setItem('skyhook_player_color', scheme.id);
    } catch {
      // Ignore storage errors
    }
    applyViewmodelPlayerColorScheme(this.arenaRefs, scheme);
    this.emitHud();
  }

  public setSniperColor(id: SniperColorId): void {
    const next = getSniperColorScheme(id);
    this.sniperColorId = next.id;
    applySniperColorScheme(this.arenaRefs, next);
    if (this.matchMode === 'multiplayer') {
      this.mpClient?.setColor(next.id);
    }
    try {
      localStorage.setItem('skyhook_sniper_color', next.id);
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public cycleSniperColor(): void {
    const idx = SNIPER_COLOR_SCHEMES.findIndex((s) => s.id === this.sniperColorId);
    const next = SNIPER_COLOR_SCHEMES[(idx + 1) % SNIPER_COLOR_SCHEMES.length];
    this.setSniperColor(next.id);
  }

  public cycleMapColor(): void {
    const idx = MAP_COLOR_SCHEMES.findIndex((m) => m.id === this.mapColorId);
    const next = MAP_COLOR_SCHEMES[(idx + 1) % MAP_COLOR_SCHEMES.length];
    this.setMapColor(next.id);
  }

  public setMapColor(id: MapColorId): void {
    const scheme = getMapColorScheme(id);
    this.mapColorId = scheme.id;
    applyMapColorScheme(this.scene, this.arenaRefs, scheme);
    try {
      localStorage.setItem('skyhook_map_color', scheme.id);
    } catch {
      // Ignore storage errors
    }
    this.emitHud();
  }

  public toggleMute(): void {
    this.sound.setMuted(!this.sound.isMuted());
    this.emitHud();
  }

  public requestPointerLockSafe(): void {
    if (this.mobileControlsActive) return;
    try {
      const p = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // Headless or sandboxed iframes may reject pointer lock gracefully
    }
  }

  private clearHeldInputs(): void {
    this.activeInputs.clear();
    this.scoreboardHeld = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchJumpHeld = false;
    this.touchAirGrappleArmed = false;
    this.touchCrouchLatched = false;
    this.touchSlideTriggered = false;
    this.touchScopeLatched = false;
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.analogX = 0;
    this.input.analogY = 0;
    this.input.jumpHeld = false;
    this.input.jumpJustPressed = false;
    this.input.jumpJustReleased = false;
    this.input.crouchHeld = false;
    this.input.crouchJustPressed = false;
    this.scopeKeyHeld = false;
    this.scopeMouseHeld = false;
    this.scopeToggleLatched = false;
    this.player.scoped = false;
  }

  private isCodeBoundToOtherAction(code: string, exclude: ControlAction): boolean {
    return Object.entries(this.controls).some(
      ([action, bound]) => action !== exclude && bound === code
    );
  }

  private isCrouchSlideInput(code: string): boolean {
    return (
      code === this.controls.crouchSlide ||
      (code === 'ShiftRight' &&
        this.controls.crouchSlide === 'ShiftLeft' &&
        !this.isCodeBoundToOtherAction('ShiftRight', 'crouchSlide'))
    );
  }

  private handleInputDown(code: string, isRepeat: boolean, preventDefault?: () => void): void {
    if (this.phase !== 'playing') return;

    if (this.matchMode === 'multiplayer' && this.mpRole === 'spectator') {
      if (
        (code === this.controls.shoot || code === this.controls.jumpGrapple) &&
        !isRepeat
      ) {
        this.mpSpectatorIndex = (this.mpSpectatorIndex + 1) % 2;
        this.emitHud();
      }
      return;
    }

    if (code === this.controls.jumpGrapple) {
      preventDefault?.();
      if (!isRepeat && !this.activeInputs.has(code)) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = true;
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    }

    if (this.isCrouchSlideInput(code)) {
      preventDefault?.();
      if (!isRepeat && !this.activeInputs.has(code)) {
        this.input.crouchJustPressed = true;
      }
      this.input.crouchHeld = true;
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    }

    const isScopeInput =
      code === this.controls.scope ||
      (code === 'Mouse2' && !this.isCodeBoundToOtherAction('Mouse2', 'scope'));

    if (isScopeInput) {
      preventDefault?.();
      this.cancelWeaponInspect();
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
      if (this.toggleSniper) {
        if (!isRepeat && !this.activeInputs.has(code)) {
          this.scopeToggleLatched = !this.scopeToggleLatched;
          this.syncScopeState();
        }
      } else {
        if (code === 'Mouse2') {
          this.scopeMouseHeld = true;
        } else {
          this.scopeKeyHeld = true;
        }
        this.syncScopeState();
      }
    }

    if (code === this.controls.shoot && !isRepeat) {
      this.cancelWeaponInspect();
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
      this.fireSniper();
    }

    if (code === this.controls.reload && !isRepeat) {
      this.cancelWeaponInspect();
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
      if (startSniperReload(this.player)) {
        this.scopeToggleLatched = false;
        this.touchScopeLatched = false;
        this.sound.playReload();
        if (this.matchMode === 'multiplayer') {
          this.mpClient?.sendReloadStart();
        }
        this.syncScopeState();
        this.emitHud();
      }
    }

    if (code === this.controls.inspect && !isRepeat) {
      this.triggerWeaponInspect();
    }

    if (
      code === this.controls.moveForward ||
      code === this.controls.moveBackward ||
      code === this.controls.moveLeft ||
      code === this.controls.moveRight
    ) {
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    }

    this.activeInputs.add(code);
    this.syncDirectionalInput();
  }

  private handleInputUp(code: string): void {
    if (code === this.controls.jumpGrapple) {
      this.input.jumpHeld = this.touchJumpHeld;
      if (!this.touchJumpHeld) {
        this.input.jumpJustReleased = true;
      }
    }
    const isScopeInput =
      code === this.controls.scope ||
      (code === 'Mouse2' && !this.isCodeBoundToOtherAction('Mouse2', 'scope'));
    if (isScopeInput && !this.toggleSniper) {
      if (code === 'Mouse2') {
        this.scopeMouseHeld = false;
      } else {
        this.scopeKeyHeld = false;
      }
      this.syncScopeState();
    }
    this.activeInputs.delete(code);
    if (this.isCrouchSlideInput(code)) {
      let stillHeld = this.touchCrouchLatched;
      for (const activeCode of this.activeInputs) {
        if (this.isCrouchSlideInput(activeCode)) {
          stillHeld = true;
          break;
        }
      }
      this.input.crouchHeld = stillHeld;
    }
    this.syncDirectionalInput();
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (document.body.dataset.rebinding === 'true') return;

    if (e.code === 'Escape' || e.code === this.controls.pause) {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pauseMatch();
        return;
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeMatch();
        return;
      }
    }

    if (e.code === 'Tab' && this.phase === 'playing' && this.matchMode === 'multiplayer') {
      e.preventDefault();
      if (!this.scoreboardHeld) {
        this.scoreboardHeld = true;
        this.emitHud();
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase === 'title') {
      if (document.body.dataset.modalOpen === 'true') {
        return;
      }
      const targetBtn =
        e.target instanceof HTMLElement ? e.target.closest('button') : null;
      if (targetBtn && !targetBtn.hasAttribute('data-start')) {
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startMatch();
      }
      return;
    }

    if (this.phase === 'respawn') {
      if (this.matchMode === 'singleplayer' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        this.respawnPlayer();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.handleInputDown(e.code, e.repeat, () => e.preventDefault());
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Tab' && this.scoreboardHeld) {
      this.scoreboardHeld = false;
      this.emitHud();
    }
    this.handleInputUp(e.code);
  };

  private syncDirectionalInput(): void {
    const hasTouchMove =
      Math.abs(this.touchMoveX) > 0.05 || Math.abs(this.touchMoveY) > 0.05;
    if (hasTouchMove) {
      this.input.analogX = this.touchMoveX;
      this.input.analogY = this.touchMoveY;
      this.input.forward = this.touchMoveY > 0.25;
      this.input.backward = this.touchMoveY < -0.25;
      this.input.left = this.touchMoveX < -0.25;
      this.input.right = this.touchMoveX > 0.25;
      return;
    }
    this.input.analogX = 0;
    this.input.analogY = 0;
    this.input.forward = this.activeInputs.has(this.controls.moveForward);
    this.input.backward = this.activeInputs.has(this.controls.moveBackward);
    this.input.left = this.activeInputs.has(this.controls.moveLeft);
    this.input.right = this.activeInputs.has(this.controls.moveRight);
  }

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (!this.pointerLocked && (e.buttons & 1) === 0 && (e.buttons & 2) === 0) {
      return;
    }
    const baseSens = this.player.scoped
      ? 0.0009
      : this.player.grapple.active
        ? 0.0016
        : 0.00195;
    const sens = baseSens * this.sensitivity;
    if (e.movementX !== 0 || e.movementY !== 0) {
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    }
    this.player.yaw -= e.movementX * sens;
    this.player.pitch = THREE.MathUtils.clamp(
      this.player.pitch - e.movementY * sens,
      -Math.PI / 2 + 0.08,
      Math.PI / 2 - 0.08
    );
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (document.body.dataset.rebinding === 'true') return;
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;

    const code = mouseButtonToCode(e.button);
    if (e.button === 0 && !this.pointerLocked) {
      this.requestPointerLockSafe();
    }
    if (e.button === 2) {
      e.preventDefault();
    }
    this.handleInputDown(code, false, () => e.preventDefault());
  };

  private handleMouseUp = (e: MouseEvent): void => {
    this.handleInputUp(mouseButtonToCode(e.button));
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private handlePointerLockChange = (): void => {
    const wasLocked = this.pointerLocked;
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (wasLocked && !this.pointerLocked && this.phase === 'playing' && !this.mobileControlsActive) {
      this.pauseMatch();
      return;
    }
    this.emitHud();
  };

  private markTouchInputObserved(): void {
    if (this.observedTouchInput) return;
    this.observedTouchInput = true;
    this.enableMobileDefaultsIfUnset();
    this.refreshMobileControlsState();
    this.emitHud();
  }

  private handleGlobalPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.markTouchInputObserved();
    }
  };

  private handleGlobalTouchStart = (): void => {
    this.markTouchInputObserved();
  };

  private handleWindowResize = (): void => {
    const prevDetected = this.detectedMobileDevice;
    const nextDetected = detectMobileDevice();
    this.detectedMobileDevice = nextDetected;
    const changed = this.refreshMobileControlsState();
    if (changed || prevDetected !== nextDetected) {
      this.emitHud();
    }
  };

  private handleBlur = (): void => {
    this.clearHeldInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
      if (this.phase === 'playing' && this.matchMode === 'multiplayer') {
        this.pauseMatch();
      }
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('pointerdown', this.handleGlobalPointerDown, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchstart', this.handleGlobalTouchStart, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', this.handleWindowResize);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private syncScopeState(): void {
    const wantScope =
      this.touchScopeLatched ||
      (this.toggleSniper
        ? this.scopeToggleLatched
        : this.scopeKeyHeld || this.scopeMouseHeld);
    const nextScoped =
      this.phase === 'playing' && wantScope && !this.player.reloading;
    if (nextScoped !== this.player.scoped) {
      this.player.scoped = nextScoped;
      this.sound.playScopeToggle(nextScoped);
      this.emitHud();
    }
  }

  private triggerWeaponInspect(): void {
    if (
      this.phase !== 'playing' ||
      this.player.scoped ||
      this.player.reloading ||
      this.player.boltTimer > 0 ||
      this.player.grapple.active
    ) {
      return;
    }
    this.inspectTimer = WEAPON_INSPECT_DURATION;
    this.sound.playInspect();
    this.emitHud();
  }

  private cancelWeaponInspect(): void {
    if (this.inspectTimer > 0) {
      this.inspectTimer = 0;
      this.sound.stopInspect();
      this.emitHud();
    }
  }

  private getAimAssistTargets(): BotEntity[] {
    if (this.matchMode === 'singleplayer') {
      return this.bots;
    }
    const list: BotEntity[] = [];
    for (const r of this.remoteStates.values()) {
      if (!r.alive) continue;
      list.push({
        id: r.id,
        archetype: 'marksman',
        pos: { x: r.pos.x, y: r.pos.y, z: r.pos.z },
        vel: { x: 0, y: 0, z: 0 },
        yaw: r.yaw,
        hpBits: new Uint8Array([r.hp]),
        maxHp: r.maxHp,
        alive: true,
        respawnTimer: 0,
        koTimer: 0,
        hitFlashTimer: 0,
        telegraphTimer: 0,
        attackCooldown: 0,
        patrolIndex: 0,
        patrolTargets: [],
        strafeDir: 1,
        strafeTimer: 0,
        hasLineOfSight: true,
        spawnAnimTimer: 0,
      });
    }
    return list;
  }

  private fireSniper(): void {
    const wasScoped = this.player.scoped;
    const eyeOrigin: Vec3 = {
      x: this.player.pos.x,
      y: this.player.pos.y + this.player.eyeHeight,
      z: this.player.pos.z,
    };
    const aimDir = getLookDirection(this.player.yaw, this.player.pitch);

    if (this.matchMode === 'multiplayer') {
      if (
        this.mpRole !== 'duelist' ||
        this.player.reloading ||
        this.player.reloadTimer > 0 ||
        this.player.boltTimer > 0 ||
        this.player.ammo <= 0
      ) {
        return;
      }

      this.player.ammo -= 1;
      this.player.boltTimer = 0.72;
      this.player.recoilPitch += this.player.scoped ? 0.032 : 0.048;
      if (this.player.ammo === 0) {
        this.player.reloading = true;
        this.player.reloadTimer = SNIPER_RELOAD_TIME;
        this.syncScopeState();
      }

      this.shotsFired += 1;
      this.sound.playSniperShot();
      if (this.player.reloading) {
        this.sound.playReload();
      }
      this.muzzleFlashTimer = 0.055;
      this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.36);

      this.camera.updateMatrixWorld();
      const candidates: TargetRayCandidate[] = [];
      for (const r of this.remoteStates.values()) {
        if (!r.alive || !r.isEnemy) continue;
        candidates.push({
          id: r.id,
          pos: { x: r.pos.x, y: r.pos.y, z: r.pos.z },
          alive: true,
          crouching: r.crouching,
          sliding: r.sliding,
        });
      }
      const previewHit = resolveTargetRayHit(eyeOrigin, aimDir, candidates, ARENA_BOXES);
      _v1.set(
        this.player.scoped ? 0.03 : 0.27,
        this.player.scoped ? -0.11 : -0.21,
        -1.02
      );
      _v1.applyMatrix4(this.camera.matrixWorld);
      _v2.set(previewHit.endPoint.x, previewHit.endPoint.y, previewHit.endPoint.z);
      const mpTracerHex = previewHit.headshot
        ? 0xfbbf24
        : getSniperColorScheme(this.sniperColorId).tracer;
      this.spawnTracer(_v1, _v2, mpTracerHex);

      const airshot = !this.player.grounded;
      const grappleShot =
        this.player.grapple.active || this.player.grapple.wasAirborneDetachTimer > 0;
      this.mpClient?.sendFireShot(eyeOrigin, aimDir, airshot, grappleShot);
      this.emitHud();
      return;
    }

    const shot = resolveSniperShot(
      this.player,
      eyeOrigin,
      aimDir,
      this.bots,
      ARENA_BOXES
    );
    if (!shot.fired) return;

    this.shotsFired += 1;
    this.sound.playSniperShot();
    if (!shot.killed && this.player.reloading) {
      this.sound.playReload();
    }
    this.muzzleFlashTimer = 0.055;
    this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.36);

    // Compute world muzzle start for tracer (slight offset when scoped so bullet trail visibly streaks into reticle)
    this.camera.updateMatrixWorld();
    _v1.set(
      this.player.scoped ? 0.03 : 0.27,
      this.player.scoped ? -0.11 : -0.21,
      -1.02
    );
    _v1.applyMatrix4(this.camera.matrixWorld);
    _v2.set(shot.endPoint.x, shot.endPoint.y, shot.endPoint.z);
    const tracerColor = shot.headshot
      ? 0xfbbf24
      : getSniperColorScheme(this.sniperColorId).tracer;
    this.spawnTracer(_v1, _v2, tracerColor);

    // Impact sparks at hit location
    this.spawnBurst(
      _v2,
      shot.hitBotId ? 18 : 7,
      shot.headshot ? 0xfbbf24 : shot.hitBotId ? 0xf43f5e : 0x94a3b8,
      shot.hitBotId ? 11 : 6
    );

    if (shot.hitBotId) {
      this.shotsHit += 1;
      this.hitmarkerTimer = 0.24;
      this.hitmarkerType = shot.headshot ? 'head' : 'body';
      this.sound.playHitmarker(shot.headshot);

      if (shot.headshot) this.headshots += 1;

      if (shot.killed) {
        this.eliminations += 1;
        this.streak += 1;
        this.hitstopTimer = 0.045;
        this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.16);
        this.ammoRefillSeq += 1;
        if (shot.healed > 0) this.healSeq += 1;
        this.scopeKeyHeld = false;
        this.scopeMouseHeld = false;
        this.scopeToggleLatched = false;
        this.touchScopeLatched = false;
        this.player.scoped = false;
        if (wasScoped) {
          this.sound.playScopeToggle(false);
        }

        const healTag = shot.healed > 0 ? ` · +${shot.healed} HP` : '';
        if (shot.airshot || shot.grappleShot) {
          this.airshots += 1;
          this.calloutText = (shot.headshot
            ? 'AIRBORNE HEADSHOT'
            : shot.grappleShot
              ? 'GRAPPLE SNIPE'
              : 'MID-AIR KILL') + healTag;
          this.calloutType = 'airshot';
        } else if (shot.headshot) {
          this.calloutText = `HEADSHOT KILL${healTag}`;
          this.calloutType = 'headshot';
        } else {
          this.calloutText = `KILL · STREAK ${this.streak}${healTag}`;
          this.calloutType = shot.healed > 0 ? 'heal' : 'normal';
        }
        this.calloutTimer = 1.9;
        if (shot.hitBotId) {
          this.pushKillFeedEntry(
            'YOU',
            this.formatBotName(shot.hitBotId),
            shot.headshot,
            shot.airshot,
            shot.grappleShot,
            true
          );
        }
      }
    }

    this.emitHud();
  }

  private formatBotName(botId: string | null): string {
    if (!botId) return 'BOT';
    return botId
      .replace(/^bot-/, '')
      .replace(/-north-/g, '-')
      .replace(/-bridge$/, '-mid')
      .replace(/-/g, ' ')
      .toUpperCase();
  }

  private pushKillFeedEntry(
    killer: string,
    victim: string,
    headshot: boolean,
    airshot: boolean,
    grappleShot: boolean,
    killerIsPlayer: boolean
  ): void {
    this.killFeedSeq += 1;
    this.killFeed.unshift({
      id: this.killFeedSeq,
      killer,
      victim,
      headshot,
      airshot,
      grappleShot,
      killerIsPlayer,
      ttl: 5.0,
    });
    if (this.killFeed.length > 4) {
      this.killFeed.length = 4;
    }
  }

  private handlePlayerDeath(): void {
    this.deaths += 1;
    this.respawnTimer = 3.0;
    this.deathAnimTimer = 0.55;
    this.respawnHudAccum = 0;
    const killerName = this.formatBotName(this.lastDamageBotId);
    this.lastKillerName = killerName;
    this.lastKillerHeadshot = false;
    this.lastKillerAirshot = false;
    this.lastKillerGrapple = false;
    this.pushKillFeedEntry(
      killerName,
      'YOU',
      false,
      false,
      false,
      false
    );
    this.lastDamageBotId = null;
    this.sound.playMatchEnd(false);
    this.setPhase('respawn');
    this.emitHud();
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number): void {
    let slot = this.tracers.find((t) => t.life <= 0);
    if (!slot) {
      slot = this.tracers.reduce((oldest, curr) =>
        curr.life < oldest.life ? curr : oldest
      );
    }
    const dist = start.distanceTo(end);
    if (dist < 0.25) return;

    slot.start.copy(start);
    slot.end.copy(end);
    slot.dir.copy(end).sub(start).divideScalar(dist);
    slot.dist = dist;

    // Static fading vapor trail + bright inner beam
    slot.coreMesh.position.copy(start).lerp(end, 0.5);
    slot.coreMesh.lookAt(end);
    slot.coreMesh.scale.set(1, 1, dist);
    const coreMat = slot.coreMesh.material as THREE.MeshBasicMaterial;
    coreMat.opacity = 0.95;
    slot.coreMesh.visible = true;

    slot.trailMesh.position.copy(start).lerp(end, 0.5);
    slot.trailMesh.lookAt(end);
    slot.trailMesh.scale.set(1, 1, dist);
    const trailMat = slot.trailMesh.material as THREE.MeshBasicMaterial;
    trailMat.color.setHex(colorHex);
    trailMat.opacity = 0.78;
    slot.trailMesh.visible = true;

    // Fast visible bullet bolt that rockets along the tracer path
    slot.bulletLength = Math.min(2.8, Math.max(0.75, dist * 0.28));
    slot.bulletDuration = Math.max(0.035, Math.min(0.16, dist / 320));
    slot.bulletProgress = 0;
    slot.bulletMesh.position
      .copy(start)
      .addScaledVector(slot.dir, Math.min(dist * 0.5, slot.bulletLength * 0.5));
    slot.bulletMesh.lookAt(end);
    slot.bulletMesh.scale.set(1, 1, slot.bulletLength);
    (slot.bulletMesh.material as THREE.MeshBasicMaterial).color.setHex(
      colorHex === 0xfbbf24 ? 0xfef08a : 0xffffff
    );
    slot.bulletMesh.visible = true;

    slot.life = slot.maxLife;
  }

  private spawnBurst(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    speed: number
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.active = true;
      p.pos.copy(origin);
      p.vel.set(
        (Math.random() - 0.5) * speed * 2,
        Math.random() * speed * 1.4,
        (Math.random() - 0.5) * speed * 2
      );
      p.maxLife = 0.28 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.size = 0.65 + Math.random() * 0.85;
      p.color.setHex(colorHex);
    }
  }

  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    const dt = Math.min(rawDt, 0.05);

    this.fpsFrames += 1;
    this.fpsAccumSec += rawDt;
    if (this.currentFps === 0) {
      this.currentFps = computeFpsValue(1, rawDt);
    }
    if (this.fpsAccumSec >= 0.4) {
      this.currentFps = computeFpsValue(this.fpsFrames, this.fpsAccumSec);
      this.fpsFrames = 0;
      this.fpsAccumSec = 0;
    }

    if (this.phase === 'title' || this.phase === 'playing' || this.phase === 'ended') {
      for (let i = 0; i < this.arenaRefs.grappleRings.length; i++) {
        this.arenaRefs.grappleRings[i].rotation.z += dt * 1.25;
        this.arenaRefs.grappleRings[i].rotation.y += dt * 0.7;
      }

      if (this.phase === 'title' || this.phase === 'ended') {
        this.updateTitleTour(dt);
        if (this.matchMode === 'multiplayer') {
          this.updateRemotePlayers(dt);
        }
      } else {
        this.updateGameplay(dt);
      }

      this.updateParticlesAndTracers(dt);
    } else if (this.phase === 'respawn') {
      this.updateRespawnPhase(dt);
      if (this.matchMode === 'multiplayer') {
        this.updateRemotePlayers(dt);
      }
      this.updateParticlesAndTracers(dt);
    } else if (this.phase === 'paused' && this.matchMode === 'multiplayer') {
      this.updateMultiplayerPaused(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateMultiplayerPaused(dt: number): void {
    this.elapsedSeconds += dt;
    if (this.spawnAnimTimer > 0) {
      this.spawnAnimTimer = Math.max(0, this.spawnAnimTimer - dt);
    }
    if (this.respawnShieldTimer > 0) {
      this.respawnShieldTimer = Math.max(0, this.respawnShieldTimer - dt);
    }
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
      if (this.hitmarkerTimer === 0) this.hitmarkerType = 'none';
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer = Math.max(0, this.calloutTimer - dt);
      if (this.calloutTimer === 0) {
        this.calloutText = '';
        this.calloutType = null;
      }
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      this.arenaRefs.sniperMuzzleFlash.visible = this.muzzleFlashTimer > 0;
    }
    if (this.cameraShakeTrauma > 0) {
      this.cameraShakeTrauma = Math.max(0, this.cameraShakeTrauma - dt * 2.4);
    }
    if (this.landingDip > 0) {
      this.landingDip = Math.max(0, this.landingDip - dt * 0.55);
    }
    if (this.killFeed.length > 0) {
      for (let i = this.killFeed.length - 1; i >= 0; i--) {
        this.killFeed[i].ttl -= dt;
        if (this.killFeed[i].ttl <= 0) {
          this.killFeed.splice(i, 1);
        }
      }
    }

    if (this.mpRole === 'duelist' && this.prevLocalMpAlive) {
      // Keep gravity, collisions, and deceleration running so paused players fall to the floor instead of floating
      const prevVelY = this.player.vel.y;
      stepPlayerPhysics(
        this.player,
        this.input,
        ARENA_BOXES,
        ARENA_RAMPS,
        GRAPPLE_POINTS,
        dt
      );
      if (!this.wasGrounded && this.player.grounded) {
        if (prevVelY < -4.5) {
          this.sound.playLanding();
        }
        if (prevVelY < -6) {
          this.landingDip = Math.min(0.14, Math.abs(prevVelY) * 0.005);
        }
      }
      this.wasGrounded = this.player.grounded;
      this.input.jumpJustPressed = false;
      this.input.jumpJustReleased = false;
      this.input.crouchJustPressed = false;
      tickWeaponAndVitals(this.player, dt);

      this.mpStateSendAccum += dt;
      if (this.mpStateSendAccum >= 0.04) {
        this.mpStateSendAccum = 0;
        this.mpClient?.sendPlayerState({
          pos: this.player.pos,
          vel: this.player.vel,
          yaw: this.player.yaw,
          pitch: this.player.pitch,
          scoped: false,
          crouching: this.player.crouching,
          sliding: this.player.sliding,
          grappleActive: false,
          grapplePoint: null,
          paused: true,
        });
      }

      this.updateCameraRig(dt);
      this.updateGrappleCable();
    } else if (this.mpRole === 'spectator') {
      this.updateSpectatorCamera(dt);
      this.arenaRefs.sniperViewmodel.visible = false;
      this.arenaRefs.grappleLine.visible = false;
      this.arenaRefs.grappleTip.visible = false;
    }

    this.updateRemotePlayers(dt);
    this.updateParticlesAndTracers(dt);
  }

  private updateRespawnPhase(dt: number): void {
    if (this.deathAnimTimer > 0) {
      this.deathAnimTimer = Math.max(0, this.deathAnimTimer - dt);
      const t = 1 - this.deathAnimTimer / 0.55;
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.set(
        this.player.pos.x,
        this.player.pos.y + this.player.eyeHeight - ease * 1.05,
        this.player.pos.z
      );
      _euler.set(
        THREE.MathUtils.clamp(this.player.pitch + ease * 0.22, -Math.PI / 2 + 0.08, Math.PI / 2 - 0.08),
        this.player.yaw,
        ease * 0.28,
        'YXZ'
      );
      this.camera.quaternion.setFromEuler(_euler);
      this.arenaRefs.sniperViewmodel.visible = false;
      this.arenaRefs.grappleLine.visible = false;
      this.arenaRefs.grappleTip.visible = false;
    }

    if (this.respawnTimer > 0) {
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      this.respawnHudAccum += dt;
      if (this.respawnTimer === 0 || this.respawnHudAccum >= 0.08) {
        this.respawnHudAccum = 0;
        this.emitHud();
      }
    }
  }

  private updateTitleTour(dt: number): void {
    this.titleTourAngle += dt * 0.14;
    const radius = 58;
    this.camera.position.set(
      Math.cos(this.titleTourAngle) * radius,
      26 + Math.sin(this.titleTourAngle * 1.5) * 4,
      Math.sin(this.titleTourAngle) * radius
    );
    this.camera.lookAt(0, 10, 0);
    const prevFov = this.camera.fov;
    this.camera.fov = THREE.MathUtils.damp(prevFov, 64, 6, dt);
    if (Math.abs(this.camera.fov - prevFov) > 1e-4) {
      this.camera.updateProjectionMatrix();
    }
    this.arenaRefs.sniperViewmodel.visible = false;
    this.arenaRefs.grappleLine.visible = false;
    this.arenaRefs.grappleTip.visible = false;
  }

  private updateGameplay(dt: number): void {
    this.elapsedSeconds += dt;
    const wasSpawnActive = this.spawnAnimTimer > 0;
    if (this.spawnAnimTimer > 0) {
      this.spawnAnimTimer = Math.max(0, this.spawnAnimTimer - dt);
      if (wasSpawnActive && this.spawnAnimTimer === 0) {
        this.emitHud();
      }
    }
    const wasShieldActive = this.respawnShieldTimer > 0;
    if (this.respawnShieldTimer > 0) {
      this.respawnShieldTimer = Math.max(0, this.respawnShieldTimer - dt);
      if (wasShieldActive && this.respawnShieldTimer === 0) {
        this.emitHud();
      }
    }

    // Decay visual timers even during hitstop
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
      if (this.hitmarkerTimer === 0) this.hitmarkerType = 'none';
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer = Math.max(0, this.calloutTimer - dt);
      if (this.calloutTimer === 0) {
        this.calloutText = '';
        this.calloutType = null;
      }
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      this.arenaRefs.sniperMuzzleFlash.visible = this.muzzleFlashTimer > 0;
    }
    if (this.cameraShakeTrauma > 0) {
      this.cameraShakeTrauma = Math.max(0, this.cameraShakeTrauma - dt * 2.4);
    }
    if (this.landingDip > 0) {
      this.landingDip = Math.max(0, this.landingDip - dt * 0.55);
    }
    if (this.killFeed.length > 0) {
      for (let i = this.killFeed.length - 1; i >= 0; i--) {
        this.killFeed[i].ttl -= dt;
        if (this.killFeed[i].ttl <= 0) {
          this.killFeed.splice(i, 1);
        }
      }
    }

    // Sim-level hitstop freeze for punchy sniper kills
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      if (this.matchMode === 'multiplayer') {
        this.updateRemotePlayers(dt);
      }
      this.updateCameraRig(dt);
      return;
    }

    // Spectator camera path for queued players 3-8 in multiplayer 1v1 rooms
    if (this.matchMode === 'multiplayer' && this.mpRole === 'spectator') {
      this.updateRemotePlayers(dt);
      this.updateSpectatorCamera(dt);
      this.arenaRefs.sniperViewmodel.visible = false;
      this.arenaRefs.grappleLine.visible = false;
      this.arenaRefs.grappleTip.visible = false;
      this.hudSyncAccumulator += dt;
      if (this.hudSyncAccumulator >= 0.08) {
        this.hudSyncAccumulator = 0;
        this.emitHud();
      }
      return;
    }

    // Step player movement + Space jump / air grapple physics
    const prevVelY = this.player.vel.y;
    this.input.grappleMinDot = this.mobileControlsActive ? 0.9 : undefined;
    if (
      this.touchJumpHeld &&
      this.touchAirGrappleArmed &&
      !this.player.grapple.active &&
      this.player.grapple.cooldown <= 0 &&
      !this.player.grounded &&
      this.player.coyoteTimer <= 0
    ) {
      this.input.jumpJustPressed = true;
    }
    const physRes = stepPlayerPhysics(
      this.player,
      this.input,
      ARENA_BOXES,
      ARENA_RAMPS,
      GRAPPLE_POINTS,
      dt
    );
    if (physRes.grappleAttached || this.player.grounded) {
      this.touchAirGrappleArmed = false;
    }
    if (!this.wasGrounded && this.player.grounded) {
      if (prevVelY < -4.5) {
        this.sound.playLanding();
      }
      if (prevVelY < -6) {
        this.landingDip = Math.min(0.14, Math.abs(prevVelY) * 0.005);
      }
    }
    this.wasGrounded = this.player.grounded;

    this.input.jumpJustPressed = false;
    this.input.jumpJustReleased = false;
    this.input.crouchJustPressed = false;

    if (physRes.jumped) {
      if (this.touchCrouchLatched) {
        this.touchCrouchLatched = false;
        this.touchSlideTriggered = false;
        this.input.crouchHeld = false;
      }
      this.sound.playJump();
    }
    if (this.touchSlideTriggered && !this.player.sliding) {
      this.touchCrouchLatched = false;
      this.touchSlideTriggered = false;
      this.input.crouchHeld = false;
    }
    if (physRes.slid) {
      this.sound.playSlide();
      this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.08);
    }
    if (physRes.grappleAttached) {
      this.sound.playGrappleAttach();
      if (this.player.grapple.point) {
        _v1.set(
          this.player.grapple.point.x,
          this.player.grapple.point.y,
          this.player.grapple.point.z
        );
        this.spawnBurst(_v1, 10, 0x38bdf8, 8);
      }
    }
    if (physRes.grappleDetached) this.sound.playGrappleRelease();

    const wasReloading = this.player.reloading;
    tickWeaponAndVitals(this.player, dt);
    if (wasReloading && !this.player.reloading) {
      this.ammoRefillSeq += 1;
      this.emitHud();
    }
    this.syncScopeState();

    // Update weapon inspection & 5s idle auto-trigger
    if (this.inspectTimer > 0) {
      if (
        this.player.scoped ||
        this.player.reloading ||
        this.player.boltTimer > 0 ||
        this.player.grapple.active
      ) {
        this.inspectTimer = 0;
        this.sound.stopInspect();
        this.emitHud();
      } else {
        this.inspectTimer = Math.max(0, this.inspectTimer - dt);
        if (this.inspectTimer === 0) {
          this.emitHud();
        }
      }
    }

    const isPlayerIdle =
      this.player.grounded &&
      !this.input.forward &&
      !this.input.backward &&
      !this.input.left &&
      !this.input.right &&
      !this.input.jumpHeld &&
      !this.player.crouching &&
      !this.player.sliding &&
      !this.player.scoped &&
      !this.player.reloading &&
      !this.player.grapple.active &&
      this.player.boltTimer <= 0 &&
      this.inspectTimer <= 0 &&
      Math.hypot(this.player.vel.x, this.player.vel.z) < 0.25;

    if (isPlayerIdle) {
      this.idleTimer += dt;
      if (this.idleTimer >= 5.0 && !this.idleInspectTriggered) {
        this.idleInspectTriggered = true;
        this.triggerWeaponInspect();
      }
    } else if (this.inspectTimer <= 0) {
      this.idleTimer = 0;
      this.idleInspectTriggered = false;
    }

    if (this.matchMode === 'singleplayer') {
      this.updateBots(dt);
    } else {
      this.updateRemotePlayers(dt);
      this.mpStateSendAccum += dt;
      if (this.mpStateSendAccum >= 0.04) {
        this.mpStateSendAccum = 0;
        this.mpClient?.sendPlayerState({
          pos: this.player.pos,
          vel: this.player.vel,
          yaw: this.player.yaw,
          pitch: this.player.pitch,
          scoped: this.player.scoped,
          crouching: this.player.crouching,
          sliding: this.player.sliding,
          grappleActive: this.player.grapple.active,
          grapplePoint: this.player.grapple.point,
        });
      }
    }

    if (
      this.aimAssist &&
      (this.matchMode === 'singleplayer' || this.mobileControlsActive) &&
      this.inspectTimer <= 0 &&
      this.player.scoped
    ) {
      const eyeOrigin: Vec3 = {
        x: this.player.pos.x,
        y: this.player.pos.y + this.player.eyeHeight,
        z: this.player.pos.z,
      };
      const assist = computeAimAssistStep(
        this.player.yaw,
        this.player.pitch,
        this.player.scoped,
        eyeOrigin,
        this.getAimAssistTargets(),
        ARENA_BOXES,
        dt
      );
      if (assist.nearTarget) {
        this.player.yaw += assist.yawDelta;
        this.player.pitch = THREE.MathUtils.clamp(
          this.player.pitch + assist.pitchDelta,
          -Math.PI / 2 + 0.08,
          Math.PI / 2 - 0.08
        );
      }
    }

    this.updateCameraRig(dt);
    this.updateGrappleCable();

    // Check player death in singleplayer (multiplayer death is server-authoritative)
    if (this.matchMode === 'singleplayer' && getHealth(this.player) <= 0) {
      this.handlePlayerDeath();
      return;
    }

    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.08) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  private updateCameraRig(dt: number): void {
    const speed = Math.hypot(this.player.vel.x, this.player.vel.z);
    const spawnEase =
      this.spawnAnimTimer > 0
        ? 1 - Math.pow(1 - (1 - this.spawnAnimTimer / 0.65), 3)
        : 1;
    const spawnDropY = (1 - spawnEase) * 3.4;
    const spawnFovBoost = (1 - spawnEase) * 18;

    const slideFovBoost = this.player.sliding ? 5.5 : 0;
    const targetFov = this.player.scoped
      ? 44
      : (this.player.grapple.active
          ? 93
          : 84 + Math.min(6, speed * 0.2) + slideFovBoost) + spawnFovBoost;

    const prevFov = this.camera.fov;
    this.camera.fov = THREE.MathUtils.damp(prevFov, targetFov, 14, dt);
    if (Math.abs(this.camera.fov - prevFov) > 1e-4) {
      this.camera.updateProjectionMatrix();
    }

    const shake = this.cameraShakeTrauma * this.cameraShakeTrauma * 0.035;
    const shakeX = (Math.random() - 0.5) * shake;
    const shakeY = (Math.random() - 0.5) * shake;
    const landOffset = this.landingDip > 0 ? -Math.sin((this.landingDip / 0.14) * Math.PI) * 0.14 : 0;

    this.camera.position.set(
      this.player.pos.x,
      this.player.pos.y + this.player.eyeHeight + spawnDropY + landOffset,
      this.player.pos.z
    );

    const strafeRoll =
      (this.input.left ? 0.016 : 0) + (this.input.right ? -0.016 : 0);
    const targetRoll = strafeRoll + (this.player.sliding ? -0.048 : 0);
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 12, dt);
    _euler.set(
      THREE.MathUtils.clamp(
        this.player.pitch + this.player.recoilPitch + shakeY,
        -Math.PI / 2 + 0.05,
        Math.PI / 2 - 0.05
      ),
      this.player.yaw + shakeX,
      this.cameraRoll,
      'YXZ'
    );
    this.camera.quaternion.setFromEuler(_euler);

    // Hide viewmodel immediately when scoped so the optic lens stays 100% clear
    const vm = this.arenaRefs.sniperViewmodel;
    vm.visible = !this.player.scoped;
    if (vm.visible) {
      const inspectActive =
        this.inspectTimer > 0 && !this.player.reloading && !this.player.scoped;
      let inspectEnv = 0;
      let inspectP = 0;
      if (inspectActive) {
        inspectP = 1 - this.inspectTimer / WEAPON_INSPECT_DURATION;
        const tIn = Math.min(1, inspectP / 0.14);
        const tOut = Math.min(1, (1 - inspectP) / 0.16);
        const smoothIn = tIn * tIn * (3 - 2 * tIn);
        const smoothOut = tOut * tOut * (3 - 2 * tOut);
        inspectEnv = Math.min(smoothIn, smoothOut);
      }

      const smoothRange = (edge0: number, edge1: number, x: number): number => {
        const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return t * t * (3 - 2 * t);
      };

      const reloadProgress = this.player.reloading
        ? THREE.MathUtils.clamp(1 - this.player.reloadTimer / SNIPER_RELOAD_TIME, 0, 1)
        : 0;
      const reloadEnv = this.player.reloading
        ? Math.min(smoothRange(0.0, 0.12, reloadProgress), 1 - smoothRange(0.84, 1.0, reloadProgress))
        : 0;

      // Determine active bolt cycle normalized progress [0..1] across shot cycling, reload chamber, or inspect
      let boltCycleU = -1;
      if (this.player.reloading) {
        if (reloadProgress >= 0.78 && reloadProgress <= 0.98) {
          boltCycleU = (reloadProgress - 0.78) / 0.20;
        }
      } else if (this.player.boltTimer > 0 && this.player.boltTimer < 0.60) {
        boltCycleU = (0.60 - this.player.boltTimer) / 0.60;
      } else if (inspectActive && inspectP >= 0.18 && inspectP <= 0.46) {
        boltCycleU = (inspectP - 0.18) / 0.28;
      }

      let boltGrabBlend = 0;
      let boltRotZ = 0;
      let boltPullZ = 0;
      if (boltCycleU >= 0 && boltCycleU <= 1) {
        boltGrabBlend =
          smoothRange(0.0, 0.22, boltCycleU) *
          (1 - smoothRange(0.78, 1.0, boltCycleU));
        const liftOpen =
          smoothRange(0.12, 0.30, boltCycleU) *
          (1 - smoothRange(0.70, 0.88, boltCycleU));
        const pullBack =
          smoothRange(0.26, 0.50, boltCycleU) *
          (1 - smoothRange(0.54, 0.76, boltCycleU));
        boltRotZ = 0.68 * liftOpen;
        boltPullZ = 0.092 * pullBack;
      }

      const spawnOffsetVm = (1 - spawnEase) * -0.32;
      const bob =
        this.player.grounded && !this.player.sliding
          ? Math.sin(this.elapsedSeconds * 11) * Math.min(1, speed / 14) * 0.014
          : 0;
      const crouchDip = this.player.sliding ? -0.045 : this.player.crouching ? -0.024 : 0;
      const slideRoll = this.player.sliding ? -0.18 : 0;
      const recoilZ = this.player.boltTimer > 0.56 ? 0.085 : 0;
      const boltCantBlend = this.player.reloading || inspectActive ? 0 : boltGrabBlend;

      const targetX =
        0.28 +
        (0.06 - 0.28) * inspectEnv -
        0.075 * reloadEnv -
        0.04 * boltCantBlend;
      const targetY =
        -0.25 +
        0.055 * reloadEnv +
        0.03 * boltCantBlend +
        spawnOffsetVm +
        landOffset * 0.5 +
        crouchDip +
        0.13 * inspectEnv;
      const targetZ = -0.54 + recoilZ + 0.04 * reloadEnv + 0.11 * inspectEnv;

      vm.position.x = THREE.MathUtils.damp(vm.position.x, targetX, 16, dt);
      vm.position.y = THREE.MathUtils.damp(vm.position.y, targetY + bob, 16, dt);
      vm.position.z = THREE.MathUtils.damp(vm.position.z, targetZ, 16, dt);

      if (inspectActive) {
        vm.rotation.x = inspectEnv * (0.15 + Math.sin(inspectP * Math.PI * 2) * 0.09);
        vm.rotation.y = inspectEnv * (0.8 + Math.sin(inspectP * Math.PI * 2) * 0.2);
        vm.rotation.z = inspectEnv * (-0.38 + Math.sin(inspectP * Math.PI) * 0.56);
      } else if (this.player.reloading) {
        vm.rotation.x = 0.09 * reloadEnv;
        vm.rotation.y = THREE.MathUtils.damp(vm.rotation.y, 0.16 * reloadEnv, 12, dt);
        vm.rotation.z = THREE.MathUtils.damp(vm.rotation.z, -0.18 * reloadEnv, 12, dt);
      } else {
        vm.rotation.x = this.player.recoilPitch * 1.4;
        vm.rotation.y = THREE.MathUtils.damp(vm.rotation.y, -0.09 * boltCantBlend, 14, dt);
        vm.rotation.z = THREE.MathUtils.damp(
          vm.rotation.z,
          strafeRoll * 2.4 + slideRoll + 0.13 * boltCantBlend,
          12,
          dt
        );
      }

      // Left hand + Magazine coupled choreography (rest -> grab mag -> pull/swap/seat -> forend)
      const mag = this.arenaRefs.sniperMag;
      const magGrabX = -0.036;
      const magGrabY = -0.125;
      const magGrabZ = -0.015;
      const magGrabRx = 0.08;
      const magGrabRy = -0.25;
      const magGrabRz = -1.15;

      let lWristX = VM_LEFT_WRIST_REST.x;
      let lWristY = VM_LEFT_WRIST_REST.y;
      let lWristZ = VM_LEFT_WRIST_REST.z;
      let lHandRx = 0;
      let lHandRy = 0;
      let lHandRz = 0;

      let magPosX = 0;
      let magPosY = -0.095;
      let magPosZ = -0.06;
      let magRotZ = 0;
      let magVisible = true;

      if (this.player.reloading) {
        if (reloadProgress < 0.12) {
          const t = smoothRange(0.0, 0.12, reloadProgress);
          lWristX = THREE.MathUtils.lerp(VM_LEFT_WRIST_REST.x, magGrabX, t);
          lWristY = THREE.MathUtils.lerp(VM_LEFT_WRIST_REST.y, magGrabY, t);
          lWristZ = THREE.MathUtils.lerp(VM_LEFT_WRIST_REST.z, magGrabZ, t);
          lHandRx = magGrabRx * t;
          lHandRy = magGrabRy * t;
          lHandRz = magGrabRz * t;
        } else if (reloadProgress < 0.36) {
          const pull = smoothRange(0.12, 0.36, reloadProgress);
          lWristX = THREE.MathUtils.lerp(magGrabX, -0.068, pull);
          lWristY = THREE.MathUtils.lerp(magGrabY, -0.35, pull);
          lWristZ = THREE.MathUtils.lerp(magGrabZ, -0.005, pull);
          lHandRx = magGrabRx;
          lHandRy = magGrabRy;
          lHandRz = magGrabRz;
          magPosX = lWristX + 0.036;
          magPosY = lWristY + 0.030;
          magPosZ = lWristZ - 0.045;
          magRotZ = -0.16 * pull;
        } else if (reloadProgress < 0.50) {
          const dip = Math.sin(((reloadProgress - 0.36) / 0.14) * Math.PI);
          lWristX = -0.068;
          lWristY = -0.35 - 0.11 * dip;
          lWristZ = -0.005;
          lHandRx = magGrabRx;
          lHandRy = magGrabRy;
          lHandRz = magGrabRz;
          magPosX = lWristX + 0.036;
          magPosY = lWristY + 0.030;
          magPosZ = lWristZ - 0.045;
          magRotZ = -0.16;
          magVisible = reloadProgress < 0.40 || reloadProgress > 0.46;
        } else if (reloadProgress < 0.70) {
          const ins = smoothRange(0.50, 0.70, reloadProgress);
          lWristX = THREE.MathUtils.lerp(-0.068, magGrabX, ins);
          lWristY = THREE.MathUtils.lerp(-0.35, magGrabY, ins);
          lWristZ = THREE.MathUtils.lerp(-0.005, magGrabZ, ins);
          lHandRx = magGrabRx;
          lHandRy = magGrabRy;
          lHandRz = magGrabRz;
          magPosX = lWristX + 0.036;
          magPosY = lWristY + 0.030;
          magPosZ = lWristZ - 0.045;
          magRotZ = -0.16 * (1 - ins);
        } else if (reloadProgress < 0.80) {
          const slap =
            reloadProgress < 0.74
              ? 0.010 * Math.sin(((reloadProgress - 0.70) / 0.04) * Math.PI)
              : 0;
          const ret = smoothRange(0.72, 0.80, reloadProgress);
          lWristX = THREE.MathUtils.lerp(magGrabX, VM_LEFT_WRIST_REST.x, ret);
          lWristY = THREE.MathUtils.lerp(magGrabY + slap, VM_LEFT_WRIST_REST.y, ret);
          lWristZ = THREE.MathUtils.lerp(magGrabZ, VM_LEFT_WRIST_REST.z, ret);
          lHandRx = magGrabRx * (1 - ret);
          lHandRy = magGrabRy * (1 - ret);
          lHandRz = magGrabRz * (1 - ret);
          magPosY = -0.095 + slap * 0.5;
        }
      } else if (inspectActive && inspectP >= 0.52 && inspectP <= 0.85) {
        const reach = smoothRange(0.52, 0.60, inspectP) * (1 - smoothRange(0.78, 0.85, inspectP));
        const pullOut =
          smoothRange(0.60, 0.68, inspectP) * (1 - smoothRange(0.72, 0.78, inspectP));
        lWristX = THREE.MathUtils.lerp(VM_LEFT_WRIST_REST.x, magGrabX - 0.012 * pullOut, reach);
        lWristY = THREE.MathUtils.lerp(VM_LEFT_WRIST_REST.y, magGrabY - 0.115 * pullOut, reach);
        lWristZ = THREE.MathUtils.lerp(VM_LEFT_WRIST_REST.z, magGrabZ + 0.006 * pullOut, reach);
        lHandRx = magGrabRx * reach;
        lHandRy = magGrabRy * reach;
        lHandRz = magGrabRz * reach;
        if (pullOut > 0.001) {
          magPosX = lWristX + 0.036;
          magPosY = lWristY + 0.030;
          magPosZ = lWristZ - 0.045;
          magRotZ = -0.08 * pullOut;
        }
      }

      mag.visible = magVisible;
      mag.position.set(magPosX, magPosY, magPosZ);
      mag.rotation.z = magRotZ;

      // Apply live bolt transform and compute right wrist target directly on the bolt knob
      const bolt = this.arenaRefs.sniperBolt;
      bolt.position.z = 0.02 + boltPullZ;
      bolt.rotation.z = boltRotZ;

      const knobX = 0.034 + 0.058 * Math.cos(boltRotZ);
      const knobY = 0.025 + 0.058 * Math.sin(boltRotZ);
      const knobZ = 0.02 + boltPullZ;
      const boltWristX = knobX + 0.024;
      const boltWristY = knobY - 0.026;
      const boltWristZ = knobZ + 0.056;

      const rWristX = THREE.MathUtils.lerp(VM_RIGHT_WRIST_REST.x, boltWristX, boltGrabBlend);
      const rWristY = THREE.MathUtils.lerp(VM_RIGHT_WRIST_REST.y, boltWristY, boltGrabBlend);
      const rWristZ = THREE.MathUtils.lerp(VM_RIGHT_WRIST_REST.z, boltWristZ, boltGrabBlend);
      const rHandRx = -0.25 * boltGrabBlend;
      const rHandRy = 0.22 * boltGrabBlend;
      const rHandRz = 0.42 * boltGrabBlend;

      updateViewmodelArmLimb(
        this.arenaRefs.armRig.left,
        lWristX,
        lWristY,
        lWristZ,
        lHandRx,
        lHandRy,
        lHandRz
      );
      updateViewmodelArmLimb(
        this.arenaRefs.armRig.right,
        rWristX,
        rWristY,
        rWristZ,
        rHandRx,
        rHandRy,
        rHandRz
      );
    }
  }

  private updateGrappleCable(): void {
    const line = this.arenaRefs.grappleLine;
    const tip = this.arenaRefs.grappleTip;
    if (!this.player.grapple.active || !this.player.grapple.point) {
      line.visible = false;
      tip.visible = false;
      return;
    }

    const gp = this.player.grapple.point;
    // Start slightly below-left of camera so it reads like a wrist/rail launcher
    _v1.set(-0.34, -0.26, -0.45).applyMatrix4(this.camera.matrixWorld);
    _v2.set(gp.x, gp.y, gp.z);
    const dist = _v1.distanceTo(_v2);

    line.visible = true;
    line.position.copy(_v1).lerp(_v2, 0.5);
    _v3.copy(_v2).sub(_v1).normalize();
    line.quaternion.setFromUnitVectors(_up, _v3);
    line.scale.set(1, dist, 1);

    tip.visible = true;
    tip.position.copy(_v2);
    tip.quaternion.setFromUnitVectors(_up, _v3);
  }

  private updateBots(dt: number): void {
    const playerEye: Vec3 = {
      x: this.player.pos.x,
      y: this.player.pos.y + this.player.eyeHeight,
      z: this.player.pos.z,
    };

    // Count currently telegraphing bots (attack token pool <= 2)
    let activeAttackers = 0;
    for (let i = 0; i < this.bots.length; i++) {
      if (this.bots[i].alive && this.bots[i].telegraphTimer > 0) {
        activeAttackers++;
      }
    }

    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      const rig = this.botRigs.get(bot.id);
      if (!rig) continue;

      if (!bot.alive) {
        rig.hitboxGroup.visible = false;
        if (bot.koTimer > 0) {
          bot.koTimer = Math.max(0, bot.koTimer - dt);
          rig.group.rotation.x += dt * 4.5;
          rig.group.scale.setScalar(Math.max(0.05, bot.koTimer / 0.42));
          rig.telegraphBeam.visible = false;
        } else {
          rig.group.visible = false;
        }

        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          const sp = BOT_SPAWNS[i];
          bot.pos = { x: sp.x, y: sp.y, z: sp.z };
          setHealth(bot, bot.maxHp);
          bot.alive = true;
          bot.telegraphTimer = 0;
          bot.spawnAnimTimer = 0.45;
          bot.attackCooldown = 5.0 + Math.random() * 2.0;
          rig.group.visible = true;
          rig.hitboxGroup.visible = this.showHitboxes;
          rig.group.rotation.set(0, 0, 0);
          rig.group.scale.setScalar(0.2);
          _v1.set(sp.x, sp.y + 1.0, sp.z);
          this.spawnBurst(_v1, 12, 0x38bdf8, 7);
        }
        continue;
      }
      rig.hitboxGroup.visible = this.showHitboxes;

      // Hit flash decay
      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer = Math.max(0, bot.hitFlashTimer - dt);
        for (const part of rig.bodyParts) {
          (part.material as THREE.MeshStandardMaterial).emissive.setHex(
            bot.hitFlashTimer > 0 ? 0xffffff : 0x000000
          );
          (part.material as THREE.MeshStandardMaterial).emissiveIntensity =
            bot.hitFlashTimer > 0 ? 0.85 : 0;
        }
      }

      // === 3 DISTINCT AI MOVEMENT POLICIES ===
      if (bot.archetype === 'overwatch') {
        // Policy 1: High tower sniper — tight lateral peek-strafe on tower perch
        const target = bot.patrolTargets[bot.patrolIndex];
        const dx = target.x - bot.pos.x;
        const dz = target.z - bot.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.6) {
          bot.patrolIndex = (bot.patrolIndex + 1) % bot.patrolTargets.length;
        } else {
          bot.pos.x += (dx / dist) * 4.2 * dt;
          bot.pos.z += (dz / dist) * 4.2 * dt;
        }
      } else if (bot.archetype === 'marksman') {
        // Policy 2: Catwalk / bridge strafer — broad tactical patrol & dodge cadence
        const target = bot.patrolTargets[bot.patrolIndex];
        const dx = target.x - bot.pos.x;
        const dz = target.z - bot.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.8) {
          bot.patrolIndex = (bot.patrolIndex + 1) % bot.patrolTargets.length;
        } else {
          bot.pos.x += (dx / dist) * 6.8 * dt;
          bot.pos.z += (dz / dist) * 6.8 * dt;
        }
      } else {
        // Policy 3: Flank Rusher — closes toward mid/south angles + weaves laterally
        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeDir *= -1;
          bot.strafeTimer = 1.1 + Math.random() * 0.9;
        }
        const toPlayerX = this.player.pos.x - bot.pos.x;
        const toPlayerZ = this.player.pos.z - bot.pos.z;
        const pDist = Math.hypot(toPlayerX, toPlayerZ);
        if (pDist > 16) {
          const nx = toPlayerX / pDist;
          const nz = toPlayerZ / pDist;
          const perpX = -nz * bot.strafeDir;
          const perpZ = nx * bot.strafeDir;
          const nextX = THREE.MathUtils.clamp(
            bot.pos.x + (nx * 4.8 + perpX * 4.4) * dt,
            -ARENA_HALF_SIZE + 4,
            ARENA_HALF_SIZE - 4
          );
          const nextZ = THREE.MathUtils.clamp(
            bot.pos.z + (nz * 4.8 + perpZ * 4.4) * dt,
            -ARENA_HALF_SIZE + 4,
            ARENA_HALF_SIZE - 4
          );
          // Keep rushers out of solid monolith boxes
          if (!this.pointInsideAnyBox(nextX, bot.pos.y + 0.8, nextZ)) {
            bot.pos.x = nextX;
            bot.pos.z = nextZ;
          } else {
            bot.strafeDir *= -1;
          }
        }
      }

      // Check bot aim range & line of sight
      const aimCheck = checkBotAimLineOfSight(
        bot.pos,
        playerEye,
        ARENA_BOXES,
        BOT_AIM_MAX_RANGE
      );
      bot.hasLineOfSight = aimCheck.hasLineOfSight;

      // Face player when within aim range, otherwise face patrol direction or south
      if (aimCheck.inRange) {
        const lookX = this.player.pos.x - bot.pos.x;
        const lookZ = this.player.pos.z - bot.pos.z;
        bot.yaw = Math.atan2(lookX, lookZ);
      } else if (bot.patrolTargets.length > 0) {
        const pt = bot.patrolTargets[bot.patrolIndex];
        const px = pt.x - bot.pos.x;
        const pz = pt.z - bot.pos.z;
        if (Math.hypot(px, pz) > 0.2) {
          bot.yaw = Math.atan2(px, pz);
        }
      }

      let botSpawnDropY = 0;
      if (bot.spawnAnimTimer > 0) {
        bot.spawnAnimTimer = Math.max(0, bot.spawnAnimTimer - dt);
        const sProg = 1 - bot.spawnAnimTimer / 0.45;
        const sEase = 1 - Math.pow(1 - sProg, 3);
        rig.group.scale.setScalar(0.2 + 0.8 * sEase);
        botSpawnDropY = (1 - sEase) * 1.5;
      } else {
        rig.group.scale.setScalar(1);
      }
      rig.group.position.set(bot.pos.x, bot.pos.y + botSpawnDropY, bot.pos.z);
      rig.group.rotation.y = bot.yaw;

      if (bot.telegraphTimer > 0) {
        bot.telegraphTimer -= dt;
        rig.telegraphBeam.visible = bot.hasLineOfSight;
        rig.telegraphBeam.lookAt(playerEye.x, playerEye.y, playerEye.z);
        rig.telegraphBeam.scale.set(1, 1, Math.min(aimCheck.distance, BOT_AIM_MAX_RANGE));

        if (bot.telegraphTimer <= 0) {
          rig.telegraphBeam.visible = false;
          bot.attackCooldown =
            bot.archetype === 'overwatch'
              ? 7.2
              : bot.archetype === 'marksman'
                ? 6.4
                : 5.5;

          if (bot.hasLineOfSight) {
            // Bot rifle muzzle in world space
            const sinY = Math.sin(bot.yaw);
            const cosY = Math.cos(bot.yaw);
            _v1.set(
              bot.pos.x + (cosY * 0.36 + sinY * 0.68) * CHARACTER_SCALE,
              bot.pos.y + 1.08 * CHARACTER_SCALE,
              bot.pos.z + (-sinY * 0.36 + cosY * 0.68) * CHARACTER_SCALE
            );
            const botTracerHex = bot.archetype === 'overwatch' ? 0xa855f7 : 0xf43f5e;

            // Player speed makes shots harder to land for bots! (Rewards grappling & movement!)
            const playerSpeed = Math.hypot(this.player.vel.x, this.player.vel.z);
            const dodgeChance = Math.min(0.72, playerSpeed * 0.022 + (this.player.grounded ? 0.1 : 0.28));
            if (Math.random() > dodgeChance) {
              _v2.set(playerEye.x, playerEye.y - 0.16, playerEye.z);
              this.spawnTracer(_v1, _v2, botTracerHex);
              const dmg = bot.archetype === 'overwatch' ? 50 : 35;
              const hitRes = applyDamageWithShield(
                this.player,
                dmg,
                this.respawnShieldTimer
              );
              if (hitRes.blocked) {
                this.sound.playShieldBlock();
                this.calloutText = 'SHIELDED';
                this.calloutType = 'normal';
                this.calloutTimer = 0.45;
              } else {
                this.lastDamageBotId = bot.id;
                this.cameraShakeTrauma = Math.min(1, this.cameraShakeTrauma + 0.45);
                this.sound.playPlayerHurt();
                this.calloutText = `HIT -${dmg} HP`;
                this.calloutType = 'damage';
                this.calloutTimer = 0.9;
              }
            } else {
              // Dodged shot: trace a visible near-miss bullet past the player to the arena wall
              const missSpreadX = (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.4);
              const missSpreadY = (Math.random() - 0.3) * 1.3;
              const missAim: Vec3 = {
                x: playerEye.x + missSpreadX - _v1.x,
                y: playerEye.y + missSpreadY - _v1.y,
                z: playerEye.z + (Math.random() - 0.5) * 1.6 - _v1.z,
              };
              const mLen = Math.hypot(missAim.x, missAim.y, missAim.z) || 1;
              const missDir: Vec3 = {
                x: missAim.x / mLen,
                y: missAim.y / mLen,
                z: missAim.z / mLen,
              };
              const missOrigin: Vec3 = { x: _v1.x, y: _v1.y, z: _v1.z };
              const wallHit = raycastBoxes(missOrigin, missDir, ARENA_BOXES, 180, false);
              const missDist = wallHit ? wallHit.distance : 120;
              _v2.set(
                missOrigin.x + missDir.x * missDist,
                missOrigin.y + missDir.y * missDist,
                missOrigin.z + missDir.z * missDist
              );
              this.spawnTracer(_v1, _v2, botTracerHex);
              if (wallHit) {
                this.spawnBurst(_v2, 6, botTracerHex, 6);
              }
            }
          }
        }
      } else {
        rig.telegraphBeam.visible = false;
        bot.attackCooldown -= dt;
        if (bot.attackCooldown <= 0 && bot.hasLineOfSight && activeAttackers < 1) {
          bot.telegraphTimer = bot.archetype === 'overwatch' ? 1.45 : 1.2;
          activeAttackers += 1;
        }
      }
    }
  }

  private updateRemotePlayers(dt: number): void {
    const posAlpha = 1 - Math.exp(-18 * dt);
    const rotAlpha = 1 - Math.exp(-20 * dt);

    for (const [id, remote] of this.remoteStates) {
      const rig = this.remoteRigs.get(id);
      if (!rig) continue;

      if (!remote.alive) {
        rig.hitboxGroup.visible = false;
        rig.scopeGlint.visible = false;
        rig.shieldAura.visible = false;
        rig.grappleLine.visible = false;
        rig.grappleTip.visible = false;
        if (remote.koTimer > 0) {
          remote.koTimer = Math.max(0, remote.koTimer - dt);
          rig.group.rotation.x += dt * 4.5;
          rig.group.scale.setScalar(Math.max(0.05, remote.koTimer / 0.42));
        } else {
          rig.group.visible = false;
        }
        continue;
      }

      rig.group.visible = true;
      rig.group.rotation.x = 0;
      rig.group.scale.setScalar(1);
      rig.hitboxGroup.visible = this.showHitboxes;
      rig.scopeGlint.visible = remote.scoped;
      rig.shieldAura.visible = remote.respawnShieldTimer > 0;
      if (rig.shieldAura.visible) {
        rig.shieldAura.rotation.y += dt * 3.0;
      }

      if (remote.hitFlashTimer > 0) {
        remote.hitFlashTimer = Math.max(0, remote.hitFlashTimer - dt);
        for (const part of rig.bodyParts) {
          const mat = part.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(remote.hitFlashTimer > 0 ? 0xffffff : 0x000000);
          mat.emissiveIntensity = remote.hitFlashTimer > 0 ? 0.85 : 0;
        }
      }

      const prevX = remote.pos.x;
      const prevZ = remote.pos.z;
      remote.pos.lerp(remote.targetPos, posAlpha);
      const dyaw = Math.atan2(
        Math.sin(remote.targetYaw - remote.yaw),
        Math.cos(remote.targetYaw - remote.yaw)
      );
      remote.yaw += dyaw * rotAlpha;
      remote.pitch += (remote.targetPitch - remote.pitch) * rotAlpha;

      // Articulated stride, crouch, slide, & airborne grapple pose
      remote.crouchBlend = THREE.MathUtils.damp(
        remote.crouchBlend,
        remote.crouching ? 1 : 0,
        16,
        dt
      );
      remote.slideBlend = THREE.MathUtils.damp(
        remote.slideBlend,
        remote.sliding ? 1 : 0,
        18,
        dt
      );
      const moveSpeed = Math.hypot(remote.pos.x - prevX, remote.pos.z - prevZ) / Math.max(dt, 0.001);
      if (remote.slideBlend > 0.2) {
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.05, 18, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.65, 18, dt);
      } else if (remote.crouchBlend > 0.2) {
        if (moveSpeed > 0.4) {
          remote.stridePhase += dt * Math.min(10, 4 + moveSpeed * 0.7);
          const swing = Math.sin(remote.stridePhase) * 0.28;
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.36 + swing, 16, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.36 - swing, 16, dt);
        } else {
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.38, 14, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.38, 14, dt);
        }
      } else if (remote.grappleActive || remote.pos.y > 0.35) {
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.35, 12, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.25, 12, dt);
      } else if (moveSpeed > 0.5) {
        remote.stridePhase += dt * Math.min(14, 5 + moveSpeed * 0.7);
        const swing = Math.sin(remote.stridePhase) * 0.52;
        rig.leftLeg.rotation.x = swing;
        rig.rightLeg.rotation.x = -swing;
      } else {
        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 14, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 14, dt);
      }

      rig.bodyRoot.position.y =
        (-0.42 * remote.crouchBlend - 0.16 * remote.slideBlend) * CHARACTER_SCALE;
      rig.bodyRoot.rotation.x = 0.38 * remote.slideBlend;
      const dims = getTargetHitboxDimensions(remote.crouching, remote.sliding);
      rig.bodyHitboxMesh.scale.y = dims.bodyHeight / BOT_BODY_HEIGHT;
      rig.bodyHitboxMesh.position.y = dims.bodyHeight / 2;
      rig.headHitboxMesh.position.y = dims.headCenterY;

      rig.markerMesh.rotation.y += dt * 2.4;
      rig.group.position.copy(remote.pos);
      rig.group.rotation.y = remote.yaw;
      rig.upperBody.rotation.x = remote.pitch * 0.65 - 0.24 * remote.slideBlend;

      if (remote.grappleActive && remote.grapplePoint) {
        _v1.set(
          remote.pos.x,
          remote.pos.y + 1.25 * CHARACTER_SCALE,
          remote.pos.z
        );
        _v2.set(remote.grapplePoint.x, remote.grapplePoint.y, remote.grapplePoint.z);
        const dist = _v1.distanceTo(_v2);
        if (dist > 0.3) {
          rig.grappleLine.visible = true;
          rig.grappleLine.position.copy(_v1).lerp(_v2, 0.5);
          _v3.copy(_v2).sub(_v1).normalize();
          rig.grappleLine.quaternion.setFromUnitVectors(_up, _v3);
          rig.grappleLine.scale.set(1, dist, 1);
          rig.grappleTip.visible = true;
          rig.grappleTip.position.copy(_v2);
          rig.grappleTip.quaternion.setFromUnitVectors(_up, _v3);
        } else {
          rig.grappleLine.visible = false;
          rig.grappleTip.visible = false;
        }
      } else {
        rig.grappleLine.visible = false;
        rig.grappleTip.visible = false;
      }
    }
  }

  private getSpectatedDuelist(): RemoteInterpolatedPlayer | null {
    const list = Array.from(this.remoteStates.values());
    if (list.length === 0) return null;
    const aliveList = list.filter((p) => p.alive);
    const pool = aliveList.length > 0 ? aliveList : list;
    return pool[this.mpSpectatorIndex % pool.length];
  }

  private updateSpectatorCamera(dt: number): void {
    const target = this.getSpectatedDuelist();
    if (!target) {
      this.updateTitleTour(dt);
      return;
    }
    const backX = Math.sin(target.yaw) * 4.2;
    const backZ = Math.cos(target.yaw) * 4.2;
    _v1.set(
      THREE.MathUtils.clamp(target.pos.x + backX, -ARENA_HALF_SIZE + 2, ARENA_HALF_SIZE - 2),
      target.pos.y + 2.8 * CHARACTER_SCALE,
      THREE.MathUtils.clamp(target.pos.z + backZ, -ARENA_HALF_SIZE + 2, ARENA_HALF_SIZE - 2)
    );
    this.camera.position.lerp(_v1, 1 - Math.exp(-10 * dt));
    _v2.set(
      target.pos.x - Math.sin(target.yaw) * 6,
      target.pos.y + 1.5 * CHARACTER_SCALE + Math.sin(target.pitch) * 4,
      target.pos.z - Math.cos(target.yaw) * 6
    );
    this.camera.lookAt(_v2);
    const prevFov = this.camera.fov;
    this.camera.fov = THREE.MathUtils.damp(prevFov, 76, 8, dt);
    if (Math.abs(this.camera.fov - prevFov) > 1e-4) {
      this.camera.updateProjectionMatrix();
    }
  }

  private pointInsideAnyBox(x: number, y: number, z: number): boolean {
    for (let i = 0; i < ARENA_BOXES.length; i++) {
      const b = ARENA_BOXES[i];
      if (b.id === 'floor-main') continue;
      if (
        x > b.minX - 0.7 &&
        x < b.maxX + 0.7 &&
        z > b.minZ - 0.7 &&
        z < b.maxZ + 0.7 &&
        y >= b.minY &&
        y <= b.maxY
      ) {
        return true;
      }
    }
    return false;
  }

  private updateParticlesAndTracers(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vel.y -= 18 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.size * (p.life / p.maxLife);
      _scale.set(s, s, s);
      _mat4.compose(p.pos, _quat.identity(), _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }

    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.coreMesh.visible = false;
        t.trailMesh.visible = false;
        t.bulletMesh.visible = false;
      } else {
        const lifeRatio = Math.max(0, t.life / t.maxLife);
        (t.coreMesh.material as THREE.MeshBasicMaterial).opacity =
          Math.pow(lifeRatio, 1.45) * 0.95;
        (t.trailMesh.material as THREE.MeshBasicMaterial).opacity = lifeRatio * 0.72;
        const vaporExpand = 1 + (1 - lifeRatio) * 0.75;
        t.trailMesh.scale.set(vaporExpand, vaporExpand, t.dist);

        if (t.bulletMesh.visible) {
          t.bulletProgress += dt;
          const travelAlpha = t.bulletProgress / t.bulletDuration;
          if (travelAlpha >= 1) {
            t.bulletMesh.visible = false;
          } else {
            const travelDist = Math.min(
              t.dist - t.bulletLength * 0.4,
              Math.max(t.bulletLength * 0.4, travelAlpha * t.dist)
            );
            t.bulletMesh.position.copy(t.start).addScaledVector(t.dir, travelDist);
          }
        }
      }
    }
  }

  private emitHud(): void {
    const eye: Vec3 = {
      x: this.player.pos.x,
      y: this.player.pos.y + this.player.eyeHeight,
      z: this.player.pos.z,
    };
    const dir = getLookDirection(this.player.yaw, this.player.pitch);
    const grappleCanAttach =
      !this.player.grounded &&
      !this.player.grapple.active &&
      findGrappleTarget(
        eye,
        dir,
        GRAPPLE_POINTS,
        ARENA_BOXES,
        undefined,
        this.mobileControlsActive ? 0.9 : 0.965
      ) !== null;

    const speed = Math.hypot(
      this.player.vel.x,
      this.player.vel.y,
      this.player.vel.z
    );

    let duelOpponentName = '';
    let duelOpponentKills = 0;
    let duelOpponentHp = MAX_HEALTH;
    let duelOpponentMaxHp = MAX_HEALTH;
    let duelKillLimit = DUEL_KILL_LIMIT;
    let duelTimeRemaining = DUEL_DURATION_SEC;
    let duelWinnerId: string | null = null;
    let duelWinnerName = '';
    let duelWinReason: 'kills' | 'timer' | 'forfeit' | null = null;
    let duelIsWinner: boolean | null = null;
    let spectatorTargetName = '';
    let multiplayerMode: '1v1' | 'tdm' | 'ffa' = '1v1';
    let localTeam: TeamId | null = null;
    let blueTeamKills = 0;
    let redTeamKills = 0;
    let leaderboard: LeaderboardEntry[] = [];
    const takenPlayerColors: Partial<Record<PlayerColorId, string>> = {};

    if (this.matchMode === 'multiplayer' && this.mpRoom) {
      for (const p of this.mpRoom.players) {
        if (p.id !== this.mpLocalPlayerId) {
          takenPlayerColors[p.playerColorId] = p.name;
        }
      }
      multiplayerMode = this.mpRoom.mode;
      duelKillLimit = this.mpRoom.killLimit;
      duelTimeRemaining = this.mpRoom.timeRemainingSec;
      duelWinnerId = this.mpRoom.winnerId;
      duelWinReason = this.mpRoom.winReason;
      blueTeamKills = this.mpRoom.blueScore;
      redTeamKills = this.mpRoom.redScore;
      const localSummary = this.mpRoom.players.find((p) => p.id === this.mpLocalPlayerId);
      localTeam = localSummary?.team ?? null;

      leaderboard = this.mpRoom.players
        .filter((p) => p.role === 'duelist')
        .map((p) => ({
          id: p.id,
          name: p.name,
          team: p.team,
          kills: p.kills,
          deaths: p.deaths,
          headshots: p.headshots,
          airshots: p.airshots,
          streak: p.streak,
          alive: p.alive,
          isLocal: p.id === this.mpLocalPlayerId,
        }))
        .sort(
          (a, b) =>
            b.kills - a.kills ||
            a.deaths - b.deaths ||
            b.headshots - a.headshots ||
            a.name.localeCompare(b.name)
        );

      if (this.mpRoom.mode === 'tdm') {
        duelOpponentName = localTeam === 'red' ? 'Blue Squad' : 'Red Squad';
        duelOpponentKills = localTeam === 'red' ? blueTeamKills : redTeamKills;
        if (this.mpRoom.winnerTeam) {
          duelWinnerName =
            this.mpRoom.winnerTeam === 'blue' ? 'Blue Squad' : 'Red Squad';
          duelIsWinner = localTeam ? localTeam === this.mpRoom.winnerTeam : null;
        } else if (this.mpRoom.status === 'ended') {
          duelIsWinner = null;
        }
      } else {
        if (duelWinnerId) {
          duelWinnerName =
            this.mpRoom.players.find((p) => p.id === duelWinnerId)?.name ?? '';
          duelIsWinner = duelWinnerId === this.mpLocalPlayerId;
        } else if (this.mpRoom.status === 'ended') {
          duelIsWinner = null;
        }
      }

      if (this.mpRole === 'spectator') {
        const duelists = this.mpRoom.players.filter((p) => p.role === 'duelist');
        const d0 = duelists[0];
        const d1 = duelists[1];
        if (d0) {
          this.eliminations = d0.kills;
        }
        if (d1) {
          duelOpponentName = d1.name;
          duelOpponentKills = d1.kills;
          duelOpponentHp = d1.hp;
          duelOpponentMaxHp = d1.maxHp;
        }
        spectatorTargetName = this.getSpectatedDuelist()?.name ?? '';
      } else if (this.mpRoom.mode === 'ffa') {
        const rivals = this.mpRoom.players
          .filter((p) => p.id !== this.mpLocalPlayerId && p.role === 'duelist')
          .sort((a, b) => b.kills - a.kills);
        const topRival = rivals[0];
        if (topRival) {
          duelOpponentName = topRival.name;
          duelOpponentKills = topRival.kills;
          duelOpponentHp = topRival.hp;
          duelOpponentMaxHp = topRival.maxHp;
        }
      } else if (this.mpRoom.mode === '1v1') {
        const opp = this.mpRoom.players.find(
          (p) => p.role === 'duelist' && p.id !== this.mpLocalPlayerId
        );
        if (opp) {
          duelOpponentName = opp.name;
          duelOpponentKills = opp.kills;
          duelOpponentHp = opp.hp;
          duelOpponentMaxHp = opp.maxHp;
        }
      }
    }

    this.onHudUpdate({
      phase: this.phase,
      hp: getHealth(this.player),
      maxHp: this.player.maxHp,
      ammo: this.player.ammo,
      maxAmmo: this.player.maxAmmo,
      reloading: this.player.reloading,
      reloadProgress: this.player.reloading
        ? 1 - this.player.reloadTimer / SNIPER_RELOAD_TIME
        : 1,
      boltReady: this.player.boltTimer <= 0 && !this.player.reloading,
      scoped: this.player.scoped,
      grappleActive: this.player.grapple.active,
      grappleCanAttach,
      grappleCooldown: this.player.grapple.cooldown,
      speed: Math.round(speed),
      grounded: this.player.grounded,
      crouching: this.player.crouching,
      sliding: this.player.sliding,
      eliminations: this.eliminations,
      deaths: this.deaths,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      headshots: this.headshots,
      airshots: this.airshots,
      streak: this.streak,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      calloutText: this.calloutText,
      calloutType: this.calloutType,
      hitmarkerType: this.hitmarkerType,
      pointerLocked: this.pointerLocked,
      muted: this.sound.isMuted(),
      soundSettings: this.sound.getSoundSettings(),
      sensitivity: this.sensitivity,
      toggleSniper: this.toggleSniper,
      showHitboxes: this.showHitboxes,
      aimAssist: this.matchMode === 'multiplayer' && !this.mobileControlsActive ? false : this.aimAssist,
      mobileUiMode: this.mobileUiMode,
      mobileControlsActive: this.mobileControlsActive,
      devicePlatform: this.getDevicePlatform(),
      touchAutoFire: false,
      controls: { ...this.controls },
      respawnCooldown: Math.round(this.respawnTimer * 10) / 10,
      respawnShieldTimer: Math.round(this.respawnShieldTimer * 100) / 100,
      spawnAnimActive: this.spawnAnimTimer > 0,
      ammoRefillSeq: this.ammoRefillSeq,
      healSeq: this.healSeq,
      inspecting: this.inspectTimer > 0,
      killFeed: this.killFeed.map((entry) => ({ ...entry })),
      lastKillerName: this.lastKillerName,
      lastKillerHeadshot: this.lastKillerHeadshot,
      lastKillerAirshot: this.lastKillerAirshot,
      lastKillerGrapple: this.lastKillerGrapple,
      playerColorId: this.playerColorId,
      takenPlayerColors,
      sniperColorId: this.sniperColorId,
      mapColorId: this.mapColorId,
      matchMode: this.matchMode,
      multiplayerMode,
      multiplayerRole: this.mpRole,
      localTeam,
      blueTeamKills,
      redTeamKills,
      duelRoomCode: this.mpRoom?.code ?? '',
      duelOpponentName,
      duelOpponentKills,
      duelOpponentHp,
      duelOpponentMaxHp,
      duelKillLimit,
      duelTimeRemaining,
      duelWinnerId,
      duelWinnerName,
      duelWinReason,
      duelIsWinner,
      spectatorTargetName,
      leaderboard,
      scoreboardOpen: this.scoreboardHeld,
      fps: this.currentFps || 60,
      pingMs:
        this.matchMode === 'multiplayer'
          ? (this.mpClient?.getPingMs() ?? null)
          : null,
    });
  }

  public dispose(): void {
    this.destroyed = true;
    this.stopMpPauseBackgroundLoop();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('pointerdown', this.handleGlobalPointerDown, true);
    window.removeEventListener('touchstart', this.handleGlobalTouchStart, true);
    window.removeEventListener('resize', this.handleWindowResize);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
