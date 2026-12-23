import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArenaId,
  ArenaPreset,
  BattleResult,
  ClockUpAuraId,
  CombatBanner,
  EnemyKind,
  FloatingDamage,
  HudSnapshot,
  PlayableRiderId,
  RiderFormId,
  StoryChapter,
  WaveDefinition,
} from './types';
import { ArenaTheme, buildArena, BuiltArena } from './arenas';
import {
  buildFlyingZecter,
  buildRiderModel,
  buildWormModel,
  CharacterRig,
  setRigOpacity,
  spawnAfterimageFromRig,
} from './models';
import { ClockUpAuraConfig, getClockUpAura } from './progression';
import { soundEngine } from './audio';

// Reusable module-scope math objects (zero GC in loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _colorBg = new THREE.Color();
const _colorFog = new THREE.Color();
const _colorTarget = new THREE.Color();

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  rig: CharacterRig;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  isBoss: boolean;
  canClockUp: boolean;
  inClockUp: boolean;
  clockUpTimer: number;
  clockUpCd: number;
  attackCooldown: number;
  telegraphTimer: number;
  isTelegraphing: boolean;
  stunTimer: number;
  afterimageTimer: number;
  animTime: number;
  vx: number;
  vz: number;
  knockVx: number;
  knockVz: number;
  // In-place Worm molting transformation (zero camera switch!)
  moltState: 'none' | 'waiting' | 'shaking' | 'splitting';
  moltTimer: number;
  moltTargetKind: EnemyKind | null;
  moltAdultRig: CharacterRig | null;
  moltSparkTimer: number;
}

interface AllyEntity {
  rig: CharacterRig;
  name: string;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  animTime: number;
  afterimageTimer: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  rotSpeed: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface Afterimage {
  group: THREE.Group;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onBattleEnd: (result: BattleResult) => void;
}

export interface ActiveMissionConfig {
  mode: 'story' | 'arena';
  chapter?: StoryChapter;
  arenaPreset?: ArenaPreset;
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

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private builtArena: BuiltArena | null = null;
  private arenaTheme: ArenaTheme | null = null;
  private rainGroup: THREE.Group | null = null;
  private rainDrops: Array<{ mesh: THREE.Mesh; baseSpeed: number }> = [];

  private playerRig: CharacterRig | null = null;
  private ally: AllyEntity | null = null;
  private previewMode: 'orbit' | 'henshin_front' = 'orbit';
  private previewHasAlly = false;
  private previewHuman = false;
  private previewAllyRig: CharacterRig | null = null;
  private henshinFlashActive = false;
  private henshinPhase: 'idle' | 'orbit' | 'catch' | 'dock' | 'fade' | 'done' = 'idle';
  private henshinTimer = 0;
  private henshinSparkAccum = 0;
  private henshinZecters: Array<{
    mesh: THREE.Group;
    centerX: number;
    color: number;
    isGatack: boolean;
    phaseOffset: number;
  }> = [];
  private henshinArmorRig: CharacterRig | null = null;
  private henshinArmorAllyRig: CharacterRig | null = null;
  private enemies: EnemyEntity[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private afterimages: Afterimage[] = [];
  private slashArcMesh: THREE.Mesh;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private hudEmitTimer = 0;
  private nextId = 1;
  private floatingDamages: Array<FloatingDamage & { ttl: number }> = [];
  private activeBanner: (CombatBanner & { ttl: number }) | null = null;
  private flashTone: 'none' | 'cyan' | 'crimson' | 'gold' = 'none';
  private flashTimer = 0;

  // Mission state
  private running = false;
  private paused = false;
  private battleEnded = false;
  private mode: 'story' | 'arena' = 'story';
  private currentChapterId?: number;
  private arenaPresetName?: string;
  private waves: WaveDefinition[] = [];
  private waveIndex = 0;
  private waveClearDelay = 0;
  private victoryPhase: 'none' | 'slowmo' | 'pose' = 'none';
  private victoryTimer = 0;
  private victorySparkTimer = 0;
  private riderId: PlayableRiderId = 'kabuto';
  private hasAllyCompanion = false;
  private hyperUnlocked = false;
  private playableRadius = 15;

  // Player state
  private playerHp = 1000;
  private playerMaxHp = 1000;
  private isMasked = false;
  private isHyper = false;
  private clockEnergy = 100;
  private maxClockEnergy = 100;
  private isClockUp = false;
  private clockUpBlend = 0; // 0 normal -> 1 full Clock Up dilation
  private clockUpUses = 0;
  private clockAfterimageTimer = 0;
  private clockAura: ClockUpAuraConfig = getClockUpAura('cyan');
  private camYaw = Math.PI; // Behind-the-character chase camera yaw (PI looks down -Z)
  private camDragActive = false;
  private camDragLastX = 0;
  private camManualTimer = 0;

  private comboCount = 0;
  private maxCombo = 0;
  private comboResetTimer = 0;
  private attackStep = 0;
  private attackTimer = 0;
  private attackCooldown = 0;
  private score = 0;
  private elapsedSec = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeMag = 0;

  private skill1Cd = 0;
  private readonly skill1MaxCd = 4.2;
  private kickCd = 0;
  private readonly kickMaxCd = 0.45;
  private kickTimer = 0;
  private punchVariant: 'jab' | 'cross' | 'uppercut' | 'hook' | 'shoulder_ram' | 'air_hammer' = 'jab';
  private kickVariant: 'front' | 'roundhouse' | 'spin_heel' | 'knee' | 'side_thrust' | 'dropkick' = 'front';
  private jumpVariant: 'power' | 'frontflip' | 'tuck' | 'corkscrew' = 'power';
  private dodgeVariant: 'side_left' | 'side_right' | 'backflip' | 'low_slide' | 'weave' = 'side_right';
  private riderKickCd = 0;
  private readonly riderKickMaxCd = 10.0;
  private dashCd = 0;
  private readonly dashMaxCd = 1.6;
  private hyperCd = 0;
  private readonly hyperMaxCd = 20.0;
  private hyperDuration = 0;

  // Vertical jump & guard state
  private playerY = 0;
  private playerVy = 0;
  private jumpCount = 0;
  private isGuarding = false;
  private playerSquash = 1.0;
  private playerTurnBank = 0;

  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirZ = 1;
  private invulnTimer = 0;

  private isChargingKick = false;
  private kickChargeTimer = 0;
  private riderKickStep: 0 | 1 | 2 | 3 = 0;
  private isBeltOpen = false;
  private beltStep: 0 | 1 | 2 | 3 = 0;
  private riderKickMode: 'none' | 'close' | 'far' = 'none';
  private clockKickCombo = false;
  private isExecutingKick = false;
  private kickExecTimer = 0;
  private kickExecDuration = 0.56;
  private kickStartX = 0;
  private kickStartZ = 0;
  private kickTargetX = 0;
  private kickTargetZ = 0;
  private kickTargetDist = 0;
  private kickDirX = 0;
  private kickDirZ = 1;
  private kickHitIds = new Set<number>();
  private playerAnimTime = 0;
  private slashArcTimer = 0;

  // Input state
  private keys = new Set<string>();
  private joystickX = 0;
  private joystickY = 0;

  // Context loss guard
  private contextLost = false;
  private maxAniso = 4;

  // Shared geometries/materials for FX pooling
  private sparkGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private shardGeo = new THREE.BoxGeometry(0.36, 0.24, 0.12);
  private ringGeo = new THREE.RingGeometry(0.65, 1.0, 32);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    // WebGL context listeners
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d14);
    this.scene.fog = new THREE.FogExp2(0x090d14, 0.015);

    // Studio RoomEnvironment reflection map for gleaming Kamen Rider armor
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Behind-the-character heroic third-person camera
    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.2, 260);
    this.camera.position.set(0, 3.2, 13.0);
    this.camera.lookAt(0, 1.5, 0);

    // 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x60a5fa, 0x1e293b, 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xe2efff, 2.2);
    this.keyLight.position.set(14, 24, 16);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 1024;
      this.keyLight.shadow.mapSize.height = 1024;
      const d = 19;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 65;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xef4444, 0.95);
    this.rimLight.position.set(-16, 12, -14);
    this.scene.add(this.rimLight);

    // Reusable slash arc FX ribbon attached to scene
    this.slashArcMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 2.15, 20, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.slashArcMesh.rotation.x = -Math.PI / 2;
    this.slashArcMesh.visible = false;
    this.scene.add(this.slashArcMesh);

    // Load default Shibuya showcase backdrop for Title Menu
    this.loadArena('shibuya');
    this.rebuildPlayerRig('kabuto_rider');
    if (this.playerRig) {
      this.playerRig.root.position.set(0, 0, 2);
      this.playerRig.root.rotation.y = Math.PI;
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCamPointerDown);
    window.addEventListener('pointermove', this.handleCamPointerMove);
    window.addEventListener('pointerup', this.handleCamPointerUp);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.add(code);
    if (!this.running || this.battleEnded) return;
    soundEngine.unlock();

    if (this.isBeltOpen || this.victoryPhase !== 'none') return;
    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return;
    }
    if (this.paused) return;

    if (code === 'KeyJ') this.triggerAttack();
    else if (code === 'KeyO' || code === 'KeyF') this.triggerKick();
    else if (code === 'Space' || code === 'KeyL') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'KeyR' || code === 'Digit5') {
      this.setGuarding(true);
    } else if (code === 'KeyU' || code === 'Digit1') this.triggerSkill1();
    else if (code === 'KeyC' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Digit2')
      this.toggleClockUp();
    else if (code === 'KeyI' || code === 'Digit3') {
      this.triggerRiderKick();
    } else if (code === 'KeyK' || code === 'Digit4') this.triggerDash();
    else if (code === 'KeyE' || code === 'KeyH') this.triggerHyper();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyR' || e.code === 'Digit5') {
      this.setGuarding(false);
    }
  };

  private handleCamPointerDown = (e: PointerEvent) => {
    if (!this.running || this.paused || this.isBeltOpen) return;
    this.camDragActive = true;
    const rotated = window.innerHeight > window.innerWidth;
    this.camDragLastX = rotated ? e.clientY : e.clientX;
  };

  private handleCamPointerMove = (e: PointerEvent) => {
    if (!this.camDragActive || !this.running) return;
    const rotated = window.innerHeight > window.innerWidth;
    const cur = rotated ? e.clientY : e.clientX;
    const dx = cur - this.camDragLastX;
    this.camDragLastX = cur;
    this.camYaw -= dx * 0.0065;
    this.camManualTimer = 1.6;
  };

  private handleCamPointerUp = () => {
    this.camDragActive = false;
  };

  public setClockUpAura(auraId: ClockUpAuraId, burstPreview = false) {
    this.clockAura = getClockUpAura(auraId);
    if (burstPreview && this.playerRig) {
      const p = this.playerRig.root.position;
      this.spawnShockwave(p.x, p.z, this.clockAura.colorNum, 7.6, 0.58);
      this.spawnSparks(p.x, 1.35, p.z, this.clockAura.colorNum, 16);
      this.spawnAfterimage(this.playerRig, this.clockAura.colorNum, 0.5);
    }
    if (this.running) {
      this.emitHud();
    }
  }

  public setJoystick(x: number, y: number) {
    this.joystickX = x;
    this.joystickY = y;
  }

  public togglePause() {
    if (!this.running || this.battleEnded) return;
    this.paused = !this.paused;
    this.emitHud();
  }

  public loadPreviewArena(
    arenaId: ArenaId,
    rider: PlayableRiderId,
    hasAlly = false,
    masked = false,
    human = false,
  ) {
    this.running = false;
    this.previewMode = 'orbit';
    this.previewHasAlly = hasAlly;
    this.previewHuman = human;
    this.henshinFlashActive = false;
    this.clearEntities();
    this.loadArena(arenaId);
    this.riderId = rider;
    this.isMasked = masked;

    const form: RiderFormId =
      rider === 'thebee'
        ? 'thebee'
        : rider === 'dark_kabuto'
          ? 'dark_kabuto'
          : human
            ? rider === 'gatack'
              ? 'kagami_human'
              : 'tendou_human'
            : rider === 'gatack'
              ? masked
                ? 'gatack_masked'
                : 'gatack_rider'
              : masked
                ? 'kabuto_masked'
                : 'kabuto_rider';
    this.rebuildPlayerRig(form);

    if (this.playerRig) {
      if (hasAlly) {
        // Place both characters side by side facing forward (+Z) so both fit cleanly in frame!
        this.playerRig.root.position.set(-1.15, 0, 0);
        this.playerRig.root.rotation.y = 0;

        const partnerForm: RiderFormId = human
          ? rider === 'gatack'
            ? 'tendou_human'
            : 'kagami_human'
          : rider === 'gatack'
            ? masked
              ? 'kabuto_masked'
              : 'kabuto_rider'
            : masked
              ? 'gatack_masked'
              : 'gatack_rider';
        const partnerColor = rider === 'gatack' ? '#EF4444' : '#3B82F6';
        this.previewAllyRig = buildRiderModel(partnerForm, partnerColor, 1.12);
        this.previewAllyRig.root.position.set(1.15, 0, 0);
        this.previewAllyRig.root.rotation.y = 0;
        this.scene.add(this.previewAllyRig.root);
      } else {
        this.playerRig.root.position.set(0, 0, 0);
        this.playerRig.root.rotation.y = 0;
      }
    }
  }

  private clearHenshinFX() {
    for (const z of this.henshinZecters) {
      this.scene.remove(z.mesh);
    }
    this.henshinZecters = [];
    if (this.henshinArmorRig) {
      this.scene.remove(this.henshinArmorRig.root);
      this.henshinArmorRig = null;
    }
    if (this.henshinArmorAllyRig) {
      this.scene.remove(this.henshinArmorAllyRig.root);
      this.henshinArmorAllyRig = null;
    }
    this.henshinPhase = 'idle';
    this.henshinTimer = 0;
    this.henshinSparkAccum = 0;
  }

  public setHenshinCamera(active: boolean) {
    this.previewMode = active ? 'henshin_front' : 'orbit';
    this.henshinFlashActive = false;
    this.clearHenshinFX();
    if (active && this.playerRig) {
      this.playerRig.root.rotation.y = 0;
      if (this.previewAllyRig) {
        this.previewAllyRig.root.rotation.y = 0;
      }
    }
  }

  public triggerHenshinBurst() {
    this.clearHenshinFX();
    this.henshinFlashActive = true;
    this.henshinPhase = 'orbit';
    this.henshinTimer = 0;
    this.henshinSparkAccum = 0;

    // Spawn flying 3D Zecter(s) that orbit around the human character(s)!
    const spawnZecterFor = (rig: CharacterRig, isGatack: boolean, phaseOffset: number) => {
      const mesh = buildFlyingZecter(isGatack ? 'gatack' : 'kabuto');
      mesh.position.set(rig.root.position.x + 1.8, 1.9, rig.root.position.z + 1.2);
      this.scene.add(mesh);
      this.henshinZecters.push({
        mesh,
        centerX: rig.root.position.x,
        color: isGatack ? 0x3b82f6 : 0xef4444,
        isGatack,
        phaseOffset,
      });
      this.spawnShockwave(rig.root.position.x, rig.root.position.z, isGatack ? 0x3b82f6 : 0xef4444, 5.2, 0.52);
    };

    if (this.playerRig) {
      spawnZecterFor(this.playerRig, this.riderId === 'gatack', 0);
    }
    if (this.previewAllyRig) {
      spawnZecterFor(this.previewAllyRig, this.riderId !== 'gatack', Math.PI);
    }
    this.triggerShake(0.16, 0.14);
  }

  private loadArena(arenaId: ArenaId) {
    if (this.builtArena) {
      this.scene.remove(this.builtArena.group);
      this.builtArena.disposables.forEach((d) => d.dispose());
      this.builtArena = null;
    }
    if (this.rainGroup) {
      this.scene.remove(this.rainGroup);
      this.rainGroup = null;
      this.rainDrops = [];
    }

    const built = buildArena(arenaId, this.maxAniso);
    this.builtArena = built;
    this.arenaTheme = built.theme;
    this.playableRadius = built.theme.playableRadius;
    this.scene.add(built.group);

    this.scene.background = new THREE.Color(built.theme.bgHex);
    this.scene.fog = new THREE.FogExp2(built.theme.fogHex, built.theme.fogDensity);
    this.keyLight.color.setHex(built.theme.keyColor);
    this.keyLight.intensity = built.theme.keyIntensity;
    this.hemiLight.color.setHex(built.theme.hemiSky);
    this.hemiLight.groundColor.setHex(built.theme.hemiGround);
    this.hemiLight.intensity = built.theme.hemiIntensity;
    this.rimLight.color.setHex(built.theme.rimColor);
    this.rimLight.intensity = built.theme.rimIntensity;

    // 3D stylized rain particles that FREEZE mid-air during Clock Up!
    if (built.theme.rainEnabled) {
      const rainGroup = new THREE.Group();
      const dropCount = this.isSoftwareGl ? 110 : 210;
      const dropGeo = new THREE.BoxGeometry(0.035, 0.95, 0.035);
      const dropMat = new THREE.MeshBasicMaterial({
        color: built.theme.rainColor,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      });
      for (let i = 0; i < dropCount; i++) {
        const drop = new THREE.Mesh(dropGeo, dropMat);
        drop.position.set(
          (Math.random() - 0.5) * 34,
          Math.random() * 20,
          (Math.random() - 0.5) * 34,
        );
        rainGroup.add(drop);
        this.rainDrops.push({ mesh: drop, baseSpeed: 18 + Math.random() * 12 });
      }
      this.rainGroup = rainGroup;
      this.scene.add(rainGroup);
    }
  }

  private rebuildPlayerRig(form: RiderFormId) {
    let prevPos = new THREE.Vector3(0, 0, 6);
    let prevRot = Math.PI;
    if (this.playerRig) {
      prevPos.copy(this.playerRig.root.position);
      prevRot = this.playerRig.root.rotation.y;
      this.scene.remove(this.playerRig.root);
    }
    const ringColor =
      form === 'gatack_rider' || form === 'gatack_masked' || form === 'kagami_human'
        ? '#3B82F6'
        : form === 'thebee'
          ? '#EAB308'
          : form === 'kabuto_hyper'
            ? '#F59E0B'
            : form === 'dark_kabuto'
              ? '#DC2626'
              : '#EF4444';
    this.playerRig = buildRiderModel(form, ringColor, 1.14);
    this.playerRig.root.position.copy(prevPos);
    this.playerRig.root.rotation.y = prevRot;
    this.scene.add(this.playerRig.root);
  }

  private clearEntities() {
    this.clearHenshinFX();
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      if (e.moltAdultRig) {
        this.scene.remove(e.moltAdultRig.root);
        e.moltAdultRig = null;
      }
    }
    this.enemies = [];

    if (this.previewAllyRig) {
      this.scene.remove(this.previewAllyRig.root);
      this.previewAllyRig = null;
    }
    if (this.ally) {
      this.scene.remove(this.ally.rig.root);
      this.ally = null;
    }
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
    for (const s of this.shockwaves) this.scene.remove(s.mesh);
    this.shockwaves = [];
    for (const a of this.afterimages) this.scene.remove(a.group);
    this.afterimages = [];
    this.floatingDamages = [];
    this.activeBanner = null;
    this.slashArcMesh.visible = false;
  }

  public startMission(config: ActiveMissionConfig) {
    soundEngine.unlock();
    this.clearEntities();

    this.mode = config.mode;
    this.battleEnded = false;
    this.paused = false;
    this.running = true;
    this.elapsedSec = 0;
    this.score = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.clockUpUses = 0;
    this.waveIndex = 0;
    this.waveClearDelay = 0;
    this.victoryPhase = 'none';
    this.victoryTimer = 0;
    this.victorySparkTimer = 0;
    this.isClockUp = false;
    this.clockUpBlend = 0;
    this.clockEnergy = 100;
    this.isHyper = false;
    this.hyperDuration = 0;
    this.skill1Cd = 0;
    this.kickCd = 0;
    this.kickTimer = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.jumpCount = 0;
    this.isGuarding = false;
    this.playerSquash = 1.0;
    this.playerTurnBank = 0;
    this.riderKickCd = 0;
    this.dashCd = 0;
    this.hyperCd = 0;
    this.isChargingKick = false;
    this.isExecutingKick = false;
    this.riderKickStep = 0;
    this.isBeltOpen = false;
    this.beltStep = 0;
    this.riderKickMode = 'none';
    this.clockKickCombo = false;
    this.kickTargetDist = 0;
    this.dashTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.invulnTimer = 0;

    if (config.mode === 'story' && config.chapter) {
      const ch = config.chapter;
      this.currentChapterId = ch.id;
      this.arenaPresetName = undefined;
      this.riderId = ch.playerRider;
      this.isMasked = true; // Always enter combat in Masked Form (Armor Form) right after Henshin!
      this.hyperUnlocked = ch.hyperUnlocked;
      this.hasAllyCompanion = ch.hasGatackAlly;
      this.waves = ch.waves;
      this.loadArena(ch.arena);
    } else if (config.mode === 'arena' && config.arenaPreset) {
      const pr = config.arenaPreset;
      this.currentChapterId = undefined;
      this.arenaPresetName = pr.name;
      this.riderId = pr.rider;
      this.isMasked = pr.rider === 'kabuto' || pr.rider === 'gatack';
      this.hyperUnlocked = pr.rider === 'kabuto';
      this.hasAllyCompanion = false;
      this.waves = [
        {
          title: `Duel Bebas · ${pr.opponentName}`,
          enemies: [
            {
              kind: pr.opponent,
              name: pr.opponentName,
              hp: pr.opponentHp,
              damage: 21,
              speed: 5.0,
              isBoss: true,
              canClockUp: true,
              spawnAngle: 0,
              spawnDist: 10.8,
            },
          ],
        },
      ];
      this.loadArena(pr.arena);
    }

    this.playerMaxHp = this.riderId === 'dark_kabuto' ? 1120 : this.riderId === 'thebee' ? 960 : 1000;
    this.playerHp = this.playerMaxHp;
    this.camYaw = Math.PI;
    this.camManualTimer = 0;

    const initialForm: RiderFormId =
      this.riderId === 'thebee'
        ? 'thebee'
        : this.riderId === 'dark_kabuto'
          ? 'dark_kabuto'
          : this.riderId === 'gatack'
            ? this.isMasked
              ? 'gatack_masked'
              : 'gatack_rider'
            : this.isMasked
              ? 'kabuto_masked'
              : 'kabuto_rider';
    this.rebuildPlayerRig(initialForm);
    if (this.playerRig) {
      this.playerRig.root.position.set(0, 0, 6.2);
      this.playerRig.root.rotation.y = Math.PI;
    }

    // Team-up companion also starts in Masked Form (Armor Form) and Casts Off with you!
    if (this.hasAllyCompanion) {
      const companionForm: RiderFormId =
        this.riderId === 'gatack'
          ? this.isMasked
            ? 'kabuto_masked'
            : 'kabuto_rider'
          : this.isMasked
            ? 'gatack_masked'
            : 'gatack_rider';
      const companionName = this.riderId === 'gatack' ? 'Kamen Rider Kabuto' : 'Kamen Rider Gatack';
      const companionRing = this.riderId === 'gatack' ? '#EF4444' : '#3B82F6';
      const rig = buildRiderModel(companionForm, companionRing, 1.12);
      rig.root.position.set(-4.2, 0, 6.4);
      rig.root.rotation.y = Math.PI;
      this.scene.add(rig.root);
      this.ally = {
        rig,
        name: companionName,
        hp: 750,
        maxHp: 750,
        attackCooldown: 0.5,
        animTime: 0,
        afterimageTimer: 0,
      };
    }

    this.spawnWave(0);
    this.showBanner(
      this.isMasked
        ? 'HENSHIN · MASKED FORM'
        : this.riderId === 'thebee'
          ? 'HENSHIN · THEBEE'
          : this.riderId === 'dark_kabuto'
            ? 'HENSHIN · DARK KABUTO'
            : 'CHANGE BEETLE',
      this.isMasked
        ? 'Armor Form aktif! Tekan Cast Off (1 / U) untuk berubah ke Rider Form!'
        : 'Aktifkan Clock Up (2 / C) untuk membekukan waktu!',
      this.riderId === 'gatack' ? 'cobalt' : this.riderId === 'thebee' ? 'gold' : 'crimson',
    );
    soundEngine.playCastOff();
    this.emitHud();
  }

  public stopMission() {
    this.running = false;
    this.paused = false;
    this.victoryPhase = 'none';
    this.victoryTimer = 0;
    this.isClockUp = false;
    soundEngine.playClockOver();
  }

  public skipVictoryCinematic() {
    if (this.victoryPhase === 'none' || this.battleEnded) return;
    this.victoryPhase = 'none';
    this.victoryTimer = 0;
    this.finishBattle(true);
  }

  private startVictoryCinematic() {
    if (this.victoryPhase !== 'none' || this.battleEnded) return;
    this.victoryPhase = 'slowmo';
    this.victoryTimer = 1.35;
    this.victorySparkTimer = 0;
    this.isBeltOpen = false;
    this.isChargingKick = false;
    this.isExecutingKick = false;
    this.isGuarding = false;
    this.dashTimer = 0;
    this.kickTimer = 0;
    this.attackTimer = 0;
    this.keys.clear();
    this.joystickX = 0;
    this.joystickY = 0;
    this.isClockUp = false;
    soundEngine.playClockOver();

    if (this.playerRig) {
      const p = this.playerRig.root.position;
      this.spawnShockwave(p.x, p.z, 0xf59e0b, 12.5, 0.78);
      this.spawnSparks(p.x, 1.45, p.z, 0xf59e0b, 22);
      this.spawnAfterimage(this.playerRig, this.isHyper ? 0xf59e0b : this.clockAura.colorNum, 0.55);
    }
    this.flashTone = 'gold';
    this.flashTimer = 0.45;
    this.showBanner('FINISHER!', 'Gerak lambat dramatis — Kemenangan di tanganmu!', 'gold');
    this.emitHud();
  }

  private getSeriesActScale(): { base: number; minVar: number; maxVar: number; label: string } {
    if (this.mode === 'arena') {
      return { base: 1.14, minVar: 0.9, maxVar: 1.32, label: 'Arena' };
    }
    const id = this.currentChapterId || 1;
    if (id === 106) return { base: 1.56, minVar: 0.95, maxVar: 1.38, label: 'Kabuto 20th Finale' };
    if (id >= 104) return { base: 1.36, minVar: 0.94, maxVar: 1.34, label: 'Kabuto 20th' };
    if (id === 103) return { base: 1.5, minVar: 0.94, maxVar: 1.36, label: 'God Speed Love Finale' };
    if (id >= 101) return { base: 1.3, minVar: 0.92, maxVar: 1.3, label: 'God Speed Love' };
    if (id >= 41) return { base: 1.34, minVar: 0.92, maxVar: 1.32, label: 'Arc Finale' };
    if (id >= 31) return { base: 1.22, minVar: 0.9, maxVar: 1.28, label: 'Arc Hyper' };
    if (id >= 21) return { base: 1.1, minVar: 0.88, maxVar: 1.24, label: 'Arc Gatack' };
    if (id >= 11) return { base: 0.98, minVar: 0.86, maxVar: 1.2, label: 'Arc ZECT' };
    return { base: 0.88, minVar: 0.84, maxVar: 1.14, label: 'Arc Awal' };
  }

  private spawnWave(index: number) {
    const wave = this.waves[index];
    if (!wave) return;
    this.waveIndex = index;
    const act = this.getSeriesActScale();
    let spawnedElite = false;

    for (const def of wave.enemies) {
      const shouldMolt =
        def.kind === 'worm_salis' || def.kind === 'worm_cassis' || def.kind === 'worm_gryllus';
      const isAlwaysCastOffRival = def.kind === 'thebee' || def.kind === 'dark_kabuto';
      const canClockUp = Boolean(def.canClockUp) || shouldMolt || isAlwaysCastOffRival;

      // Random strength roll scaled by episode/act in the series & movie!
      const randVar = act.minVar + Math.random() * (act.maxVar - act.minVar);
      const hpMult = act.base * (0.92 + randVar * 0.16) * (0.92 + Math.random() * 0.22);
      const dmgMult = act.base * (0.86 + randVar * 0.18);
      const speedMult = 0.92 + Math.min(0.45, (act.base - 0.8) * 0.35 + Math.random() * 0.18);

      const finalHp = Math.round(def.hp * hpMult);
      const finalDmg = Math.max(8, Math.round(def.damage * dmgMult));
      const finalSpeed = Number(Math.min(7.8, def.speed * speedMult).toFixed(2));

      const tierPower = act.base * randVar;
      const rankTag =
        tierPower >= 1.72
          ? ' (Overdrive)'
          : tierPower >= 1.38
            ? ' (Elit)'
            : tierPower >= 1.18 && Math.random() > 0.45
              ? ' (Ganas)'
              : '';
      if (rankTag && def.isBoss) spawnedElite = true;

      const rig = buildWormModel(shouldMolt ? 'worm_pupa' : def.kind);
      const sx = Math.sin(def.spawnAngle) * def.spawnDist;
      const sz = -Math.cos(def.spawnAngle) * (def.spawnDist * 0.65);
      rig.root.position.set(sx, 0, sz);
      rig.root.rotation.y = 0;
      this.scene.add(rig.root);
      this.spawnShockwave(sx, sz, rankTag ? 0xef4444 : def.isBoss ? 0xf59e0b : 0x84cc16, def.isBoss ? 4.8 : 2.8, 0.45);
      this.enemies.push({
        id: this.nextId++,
        kind: def.kind,
        name: `${def.name}${rankTag}`,
        rig,
        hp: finalHp,
        maxHp: finalHp,
        damage: finalDmg,
        speed: finalSpeed,
        isBoss: Boolean(def.isBoss),
        canClockUp,
        inClockUp: false,
        clockUpTimer: 0,
        clockUpCd: isAlwaysCastOffRival
          ? Math.max(1.8, (3.4 + Math.random() * 2.0) / Math.max(0.9, act.base * 0.88))
          : Math.max(2.2, (3.8 + Math.random() * 2.2) / Math.max(0.9, act.base * 0.88)),
        attackCooldown: Math.max(0.55, (1.1 + Math.random() * 0.6) / Math.max(0.9, act.base * 0.85)),
        telegraphTimer: 0,
        isTelegraphing: false,
        stunTimer: 0,
        afterimageTimer: 0,
        animTime: Math.random() * 4,
        vx: 0,
        vz: 0,
        knockVx: 0,
        knockVz: 0,
        moltState: shouldMolt ? 'waiting' : 'none',
        moltTimer: shouldMolt ? 0.55 + Math.random() * 0.35 : 0,
        moltTargetKind: shouldMolt ? def.kind : null,
        moltAdultRig: null,
        moltSparkTimer: 0,
      });
    }
    if (index > 0 || spawnedElite) {
      this.showBanner(
        wave.title,
        spawnedElite
          ? `Kekuatan lawan melonjak (${act.label})!`
          : 'Bersiaplah menghadapi lawan berikutnya!',
        spawnedElite ? 'crimson' : 'gold',
      );
    }
  }

  // ----- COMBAT ACTIONS -----
  private pickRandom<T>(pool: T[], avoid?: T): T {
    const filtered = avoid && pool.length > 1 ? pool.filter((item) => item !== avoid) : pool;
    return filtered[Math.floor(Math.random() * filtered.length)] ?? pool[0];
  }

  public triggerJump() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (this.isChargingKick || this.isExecutingKick || !this.playerRig) return;
    if (this.jumpCount >= 2) return;

    this.isGuarding = false;
    this.jumpCount++;
    const move = this.getMoveVector();
    const moveMag = Math.hypot(move.x, move.z);

    if (this.jumpCount === 2) {
      this.jumpVariant = 'corkscrew';
      this.playerVy = 10.6;
    } else if (moveMag > 0.35) {
      this.jumpVariant = this.pickRandom(['frontflip', 'tuck'], this.jumpVariant);
      this.playerVy = this.jumpVariant === 'frontflip' ? 11.8 : 11.2;
    } else {
      this.jumpVariant = this.pickRandom(['power', 'tuck'], this.jumpVariant);
      this.playerVy = this.jumpVariant === 'power' ? 12.1 : 11.2;
    }

    soundEngine.playDash();
    this.spawnShockwave(
      this.playerRig.root.position.x,
      this.playerRig.root.position.z,
      this.isClockUp ? this.clockAura.colorNum : this.jumpCount === 2 ? 0xf59e0b : 0x94a3b8,
      this.jumpCount === 2 ? 3.8 : 2.6,
      0.28,
    );
    if (this.jumpCount === 2 || this.jumpVariant === 'frontflip') {
      this.spawnAfterimage(this.playerRig, this.isHyper ? 0xf59e0b : this.clockAura.colorNum, 0.45);
    }
    this.emitHud();
  }

  public setGuarding(active: boolean) {
    if (!this.running || this.paused || this.battleEnded) {
      this.isGuarding = false;
      return;
    }
    if (this.isChargingKick || this.isExecutingKick) {
      this.isGuarding = false;
      return;
    }
    this.isGuarding = active;
    this.emitHud();
  }

  public triggerKick() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (this.isChargingKick || this.isExecutingKick || this.kickCd > 0) return;

    this.isGuarding = false;
    this.kickCd = this.isClockUp ? 0.3 : this.kickMaxCd;
    this.kickTimer = 0.29;
    soundEngine.playAttack(2, this.isClockUp);

    const playerPos = this.playerRig?.root.position;
    if (!playerPos || !this.playerRig) return;

    const target = this.findNearestEnemy(7.2);
    const nearestDist = target ? this.dist2D(playerPos, target.rig.root.position) : 99;
    const nearbyCount = this.enemies.filter(
      (e) => this.dist2D(playerPos, e.rig.root.position) <= 4.9,
    ).length;

    if (target) {
      this.playerRig.root.rotation.y = Math.atan2(
        target.rig.root.position.x - playerPos.x,
        target.rig.root.position.z - playerPos.z,
      );
    }

    const fwdX = Math.sin(this.playerRig.root.rotation.y);
    const fwdZ = Math.cos(this.playerRig.root.rotation.y);
    const isAirKick = this.playerY > 0.25;

    // Situational + randomized kick variety!
    if (isAirKick) {
      this.kickVariant = 'dropkick';
    } else if (nearestDist < 2.25) {
      this.kickVariant = this.pickRandom(['knee', 'roundhouse', 'front'], this.kickVariant);
    } else if (nearbyCount >= 2) {
      this.kickVariant = this.pickRandom(['spin_heel', 'side_thrust', 'roundhouse'], this.kickVariant);
    } else {
      this.kickVariant = this.pickRandom(
        ['front', 'roundhouse', 'spin_heel', 'side_thrust'],
        this.kickVariant,
      );
    }

    const lungeMap: Record<typeof this.kickVariant, number> = {
      dropkick: 1.65,
      knee: 0.45,
      front: 0.72,
      roundhouse: 0.85,
      spin_heel: 0.95,
      side_thrust: 1.05,
    };
    const lunge = lungeMap[this.kickVariant] * (this.isClockUp ? 1.25 : 1);
    playerPos.x += fwdX * lunge;
    playerPos.z += fwdZ * lunge;
    if (isAirKick && this.playerVy > -4) {
      this.playerVy = -6.8;
    }
    this.clampToArena(playerPos);

    this.slashArcMesh.visible = true;
    this.slashArcMesh.position.set(
      playerPos.x + fwdX * 0.95,
      (this.kickVariant === 'knee' ? 0.9 : this.kickVariant === 'spin_heel' ? 1.28 : 1.06) + this.playerY,
      playerPos.z + fwdZ * 0.95,
    );
    this.slashArcMesh.rotation.z =
      -this.playerRig.root.rotation.y +
      (this.kickVariant === 'spin_heel' ? Math.PI * 0.75 : Math.PI / 2);
    (this.slashArcMesh.material as THREE.MeshBasicMaterial).color.setHex(
      isAirKick || this.kickVariant === 'spin_heel'
        ? 0xf59e0b
        : this.isClockUp
          ? this.clockAura.colorNum
          : this.isMasked
            ? 0x94a3b8
            : 0xef4444,
    );
    this.slashArcTimer = 0.22;

    const variantBonus =
      this.kickVariant === 'dropkick'
        ? 26
        : this.kickVariant === 'spin_heel'
          ? 14
          : this.kickVariant === 'side_thrust'
            ? 10
            : this.kickVariant === 'knee'
              ? 6
              : 0;
    const baseDmg =
      (this.isMasked ? 46 : this.isHyper ? 78 : 58) + variantBonus;
    const reach =
      this.kickVariant === 'dropkick'
        ? 4.6
        : this.kickVariant === 'spin_heel'
          ? 4.4
          : 3.9;
    const knock =
      this.kickVariant === 'dropkick'
        ? 7.4
        : this.kickVariant === 'side_thrust'
          ? 6.6
          : this.kickVariant === 'spin_heel'
            ? 5.8
            : 4.6;

    let hitAny = false;
    for (const enemy of this.enemies) {
      if (this.dist2D(playerPos, enemy.rig.root.position) <= reach) {
        const dmg = Math.round(baseDmg * (this.isClockUp ? 1.18 : 1) * (0.95 + Math.random() * 0.12));
        this.damageEnemy(
          enemy,
          dmg,
          isAirKick || this.kickVariant === 'spin_heel' ? 'kick' : this.isClockUp ? 'clock' : 'crit',
          knock,
        );
        hitAny = true;
      }
    }

    if (hitAny) {
      this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + (isAirKick ? 12 : 8.5));
      this.hitstopTimer = isAirKick ? 0.05 : 0.032;
      this.triggerShake(isAirKick ? 0.22 : 0.14, isAirKick ? 0.24 : 0.16);
      if (isAirKick || this.kickVariant === 'side_thrust' || this.kickVariant === 'spin_heel') {
        this.spawnShockwave(
          playerPos.x + fwdX * 0.9,
          playerPos.z + fwdZ * 0.9,
          isAirKick ? 0xf59e0b : this.isMasked ? 0xcbd5e1 : 0xef4444,
          isAirKick ? 4.8 : 3.8,
          0.34,
        );
      }
    }
    this.emitHud();
  }

  public triggerAttack() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (this.isChargingKick || this.isExecutingKick || this.attackCooldown > 0) return;

    this.isGuarding = false;
    this.attackStep = (this.attackStep + 1) % 3;
    this.attackTimer = this.isClockUp ? 0.2 : 0.27;
    this.attackCooldown = this.isClockUp ? 0.15 : 0.22;
    soundEngine.playAttack(this.attackStep, this.isClockUp);

    const playerPos = this.playerRig?.root.position;
    if (!playerPos) return;

    // Auto-face nearest enemy inside assist cone
    const target = this.findNearestEnemy(6.5);
    const nearestDist = target ? this.dist2D(playerPos, target.rig.root.position) : 99;
    if (target && this.playerRig) {
      const dx = target.rig.root.position.x - playerPos.x;
      const dz = target.rig.root.position.z - playerPos.z;
      this.playerRig.root.rotation.y = Math.atan2(dx, dz);
    }

    // Situational + randomized punch variations!
    if (this.playerY > 0.35) {
      this.punchVariant = 'air_hammer';
    } else if (this.isMasked) {
      this.punchVariant = this.pickRandom(
        ['shoulder_ram', 'jab', 'cross', 'uppercut', 'hook'],
        this.punchVariant,
      );
    } else if (nearestDist < 2.3) {
      this.punchVariant = this.pickRandom(['uppercut', 'hook', 'jab'], this.punchVariant);
    } else {
      this.punchVariant = this.pickRandom(['jab', 'cross', 'hook', 'uppercut'], this.punchVariant);
    }

    const fwdX = Math.sin(this.playerRig!.root.rotation.y);
    const fwdZ = Math.cos(this.playerRig!.root.rotation.y);

    const lunge =
      this.punchVariant === 'shoulder_ram'
        ? 0.92
        : this.punchVariant === 'air_hammer'
          ? 0.8
          : this.isClockUp
            ? 0.68
            : 0.44;
    playerPos.x += fwdX * lunge;
    playerPos.z += fwdZ * lunge;
    if (this.punchVariant === 'air_hammer' && this.playerVy > -5) {
      this.playerVy = -5.8;
    }
    this.clampToArena(playerPos);

    // Stylized arc VFX aligned with the chosen punch variation
    this.slashArcMesh.visible = true;
    this.slashArcMesh.position.set(
      playerPos.x + fwdX * 0.85,
      (this.punchVariant === 'uppercut' ? 1.62 : this.punchVariant === 'shoulder_ram' ? 1.25 : 1.35) +
        this.playerY,
      playerPos.z + fwdZ * 0.85,
    );
    this.slashArcMesh.rotation.z =
      -this.playerRig!.root.rotation.y +
      (this.punchVariant === 'uppercut'
        ? Math.PI * 0.25
        : this.punchVariant === 'hook'
          ? Math.PI * 0.65
          : Math.PI / 2);
    (this.slashArcMesh.material as THREE.MeshBasicMaterial).color.setHex(
      this.isHyper
        ? 0xf59e0b
        : this.isClockUp
          ? this.clockAura.colorNum
          : this.punchVariant === 'shoulder_ram'
            ? 0xe2e8f0
            : this.riderId === 'gatack'
              ? 0x3b82f6
              : this.riderId === 'thebee'
                ? 0xeab308
                : 0xef4444,
    );
    this.slashArcTimer = 0.19;

    const variantDmg =
      this.punchVariant === 'air_hammer'
        ? 22
        : this.punchVariant === 'shoulder_ram'
          ? 18
          : this.punchVariant === 'uppercut'
            ? 14
            : this.punchVariant === 'hook'
              ? 10
              : 0;
    const baseDmg =
      (this.isMasked ? 30 : this.isHyper ? 62 : 42) + (this.attackStep === 2 ? 12 : 0) + variantDmg;
    const reach =
      this.isHyper
        ? 4.4
        : this.punchVariant === 'shoulder_ram' || this.punchVariant === 'air_hammer'
          ? 4.1
          : 3.5;
    const knock =
      this.punchVariant === 'shoulder_ram'
        ? 6.2
        : this.punchVariant === 'uppercut'
          ? 4.2
          : this.punchVariant === 'air_hammer'
            ? 5.6
            : 2.5;

    let hitAny = false;
    for (const enemy of this.enemies) {
      const dist = this.dist2D(playerPos, enemy.rig.root.position);
      if (dist <= reach) {
        const isCrit =
          this.attackStep === 2 ||
          this.punchVariant === 'uppercut' ||
          this.punchVariant === 'shoulder_ram' ||
          this.isClockUp ||
          this.isHyper;
        const dmg = Math.round(baseDmg * (this.isClockUp ? 1.18 : 1) * (0.94 + Math.random() * 0.14));
        this.damageEnemy(enemy, dmg, isCrit ? (this.isClockUp ? 'clock' : 'crit') : 'normal', knock);
        hitAny = true;
      }
    }

    if (hitAny) {
      this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + (this.isClockUp ? 3 : 7.5));
      if (this.punchVariant === 'shoulder_ram' || this.punchVariant === 'air_hammer') {
        this.spawnShockwave(playerPos.x + fwdX * 0.7, playerPos.z + fwdZ * 0.7, 0xcbd5e1, 3.6, 0.28);
        this.hitstopTimer = 0.04;
        this.triggerShake(0.16, 0.18);
      } else if (this.attackStep === 2 || this.punchVariant === 'uppercut') {
        this.hitstopTimer = 0.036;
        this.triggerShake(0.14, 0.18);
      }
    }
  }

  public triggerSkill1() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (this.isChargingKick || this.isExecutingKick) return;

    this.isGuarding = false;

    // Iconic CAST OFF! if currently in Masked Form (Armor Form) for BOTH Kabuto and Gatack!
    if (this.isMasked && this.playerRig) {
      this.isMasked = false;
      const riderForm: RiderFormId = this.riderId === 'gatack' ? 'gatack_rider' : 'kabuto_rider';
      this.rebuildPlayerRig(riderForm);
      soundEngine.playCastOff();
      this.flashTone = this.riderId === 'gatack' ? 'cyan' : 'crimson';
      this.flashTimer = 0.36;
      this.triggerShake(0.28, 0.35);
      this.showBanner(
        'CAST OFF!',
        this.riderId === 'gatack'
          ? 'CHANGE STAG BEETLE — Double Calibur siap!'
          : 'CHANGE BEETLE — Kecepatan meningkat drastis!',
        this.riderId === 'gatack' ? 'cobalt' : 'crimson',
      );

      const p = this.playerRig.root.position;
      this.spawnShockwave(p.x, p.z, this.riderId === 'gatack' ? 0x3b82f6 : 0xef4444, 7.6, 0.55);
      // Flying silver armor plates!
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const mat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
        const mesh = new THREE.Mesh(this.shardGeo, mat);
        mesh.position.set(p.x, 1.3 + Math.random() * 0.8, p.z);
        this.scene.add(mesh);
        this.particles.push({
          mesh,
          vx: Math.cos(a) * (10 + Math.random() * 5),
          vy: 5 + Math.random() * 6,
          vz: Math.sin(a) * (10 + Math.random() * 5),
          life: 0.85,
          maxLife: 0.85,
          gravity: 16,
          rotSpeed: 8 + Math.random() * 8,
        });
      }

      // Companion Rider also Casts Off into Rider Form together!
      if (this.ally) {
        const ap = this.ally.rig.root.position.clone();
        const aRot = this.ally.rig.root.rotation.y;
        this.scene.remove(this.ally.rig.root);
        const allyRiderForm: RiderFormId = this.riderId === 'gatack' ? 'kabuto_rider' : 'gatack_rider';
        const allyColor = this.riderId === 'gatack' ? '#EF4444' : '#3B82F6';
        this.ally.rig = buildRiderModel(allyRiderForm, allyColor, 1.12);
        this.ally.rig.root.position.copy(ap);
        this.ally.rig.root.rotation.y = aRot;
        this.scene.add(this.ally.rig.root);
        this.spawnShockwave(ap.x, ap.z, this.riderId === 'gatack' ? 0xef4444 : 0x3b82f6, 6.2, 0.48);
      }

      // AoE blast knocks back nearby Worms
      for (const e of this.enemies) {
        if (this.dist2D(p, e.rig.root.position) <= 7.5) {
          this.damageEnemy(e, 95, 'crit', 9.0);
        }
      }
      this.skill1Cd = 2.0;
      this.emitHud();
      return;
    }

    if (this.skill1Cd > 0 || !this.playerRig) return;
    this.skill1Cd = this.skill1MaxCd;

    // Bare-handed Avalanche Smash (Kabuto Rider), Double Calibur (Gatack), or Perfect Zecter (Hyper!)
    const p = this.playerRig.root.position;
    const target = this.findNearestEnemy(9.5);
    if (target) {
      this.playerRig.root.rotation.y = Math.atan2(
        target.rig.root.position.x - p.x,
        target.rig.root.position.z - p.z,
      );
    }
    const fwdX = Math.sin(this.playerRig.root.rotation.y);
    const fwdZ = Math.cos(this.playerRig.root.rotation.y);

    // Spawn rapid dash trail
    for (let i = 0; i < 4; i++) {
      this.spawnAfterimage(this.playerRig, this.isHyper ? 0xf59e0b : 0x22d3ee, 0.55);
      p.x += fwdX * 0.9;
      p.z += fwdZ * 0.9;
      this.clampToArena(p);
    }

    soundEngine.playCastOff();
    this.spawnShockwave(
      p.x,
      p.z,
      this.riderId === 'gatack' ? 0x3b82f6 : this.isHyper ? 0xf59e0b : 0xef4444,
      5.8,
      0.38,
    );
    this.triggerShake(0.2, 0.25);

    const skillName =
      this.riderId === 'gatack'
        ? 'CALIBUR SLASH!'
        : this.riderId === 'thebee'
          ? 'RIDER STING!'
          : this.riderId === 'dark_kabuto'
            ? 'DARK AVALANCHE!'
            : this.isHyper
              ? 'PERFECT ZECTER!'
              : 'HENTAKAN RIDER!';
    const skillSub =
      this.riderId === 'gatack'
        ? 'Tebasan pedang kembar Gatack!'
        : this.riderId === 'thebee'
          ? 'Tusukan jarum TheBee berkecepatan tinggi!'
          : this.riderId === 'dark_kabuto'
            ? 'Hentakan bayangan sirkuit merah!'
            : this.isHyper
              ? 'Tebasan maksimum pedang Hyper Zecter!'
              : 'Pukulan tangan kosong berkecepatan tinggi!';
    this.showBanner(
      skillName,
      skillSub,
      this.isHyper || this.riderId === 'thebee'
        ? 'gold'
        : this.riderId === 'gatack'
          ? 'cobalt'
          : 'crimson',
    );

    const dmgBase = this.isHyper ? 168 : this.isClockUp ? 132 : 112;
    for (const e of this.enemies) {
      if (this.dist2D(p, e.rig.root.position) <= 5.6) {
        this.damageEnemy(e, dmgBase, this.isClockUp ? 'clock' : 'crit', 6.5);
      }
    }
    this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + 12);
    this.emitHud();
  }

  public toggleClockUp() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (this.isMasked) {
      this.showBanner(
        'CLOCK UP TERKUNCI!',
        'Saat Armor Form, gunakan Tumbuk, Tendang, Lompat & Hindar — atau CAST OFF dulu!',
        'gold',
      );
      soundEngine.playHit(false, false);
      this.emitHud();
      return;
    }
    if (this.isClockUp) {
      this.deactivateClockUp();
      return;
    }
    if (this.clockEnergy < 22) {
      this.showBanner('Energi Belum Cukup', 'Serang atau hindari serangan untuk mengisi Clock Up!', 'cyan');
      return;
    }

    this.isClockUp = true;
    this.clockUpUses++;
    this.flashTone = 'cyan';
    this.flashTimer = 0.42;
    soundEngine.playClockUp();
    this.triggerShake(0.22, 0.28);

    if (this.playerRig) {
      this.spawnShockwave(
        this.playerRig.root.position.x,
        this.playerRig.root.position.z,
        this.clockAura.colorNum,
        20,
        0.72,
      );
      this.spawnSparks(
        this.playerRig.root.position.x,
        1.35,
        this.playerRig.root.position.z,
        this.clockAura.colorNum,
        18,
      );
    }
    this.showBanner(
      this.isHyper ? 'HYPER CLOCK UP!' : 'CLOCK UP!',
      'Waktu terhenti di sekelilingmu!',
      'cyan',
    );
    this.emitHud();
  }

  private deactivateClockUp() {
    if (!this.isClockUp) return;
    this.isClockUp = false;
    soundEngine.playClockOver();
    if (this.playerRig) {
      this.spawnShockwave(this.playerRig.root.position.x, this.playerRig.root.position.z, 0x94a3b8, 12, 0.45);
    }
    this.showBanner('CLOCK OVER', 'Waktu kembali berjalan normal.', 'cyan');
  }

  public triggerDash() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (this.dashCd > 0 || this.isChargingKick || this.isExecutingKick || !this.playerRig) return;

    const move = this.getMoveVector();
    const moveMag = Math.hypot(move.x, move.z);
    if (moveMag > 0.1) {
      this.dashDirX = move.x;
      this.dashDirZ = move.z;
    } else {
      this.dashDirX = Math.sin(this.playerRig.root.rotation.y);
      this.dashDirZ = Math.cos(this.playerRig.root.rotation.y);
    }

    const p = this.playerRig.root.position;
    const nearest = this.findNearestEnemy(10);
    const nearThreat = this.enemies.some(
      (e) => e.isTelegraphing && this.dist2D(p, e.rig.root.position) < 5.1,
    );

    // Situational + randomized dodge maneuvers!
    if (nearThreat) {
      this.dodgeVariant = 'weave';
    } else if (nearest && moveMag > 0.15) {
      const toEx = nearest.rig.root.position.x - p.x;
      const toEz = nearest.rig.root.position.z - p.z;
      const len = Math.hypot(toEx, toEz) || 1;
      const dot = (this.dashDirX * toEx + this.dashDirZ * toEz) / len;
      if (dot < -0.35) {
        this.dodgeVariant = 'backflip';
      } else if (Math.abs(dot) < 0.45) {
        const cross = this.dashDirX * toEz - this.dashDirZ * toEx;
        this.dodgeVariant = cross >= 0 ? 'side_right' : 'side_left';
      } else {
        this.dodgeVariant = this.pickRandom(['low_slide', 'side_left', 'side_right'], this.dodgeVariant);
      }
    } else {
      this.dodgeVariant = this.pickRandom(
        ['side_left', 'side_right', 'backflip', 'low_slide'],
        this.dodgeVariant,
      );
    }

    this.dashTimer = this.dodgeVariant === 'backflip' ? 0.28 : 0.23;
    this.dashCd = this.isClockUp ? 0.85 : this.isMasked ? 1.2 : this.dashMaxCd;
    this.invulnTimer = this.dodgeVariant === 'weave' ? 0.46 : 0.36;
    soundEngine.playDash();

    if (nearThreat) {
      soundEngine.playPerfectDodge();
      this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + 28);
      this.spawnDamageText(p.x, 2.5, p.z, 'HINDAR +28% CU', 'dodge');
      this.spawnShockwave(p.x, p.z, this.isMasked ? 0xf59e0b : this.clockAura.colorNum, 4.6, 0.32);
      this.hitstopTimer = 0.055;
      this.score += 120;
    } else if (this.dodgeVariant === 'low_slide') {
      this.spawnShockwave(p.x, p.z, 0x94a3b8, 2.6, 0.24);
    }
  }

  public triggerRiderKick() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (this.riderKickCd > 0 || this.isBeltOpen || this.isChargingKick || this.isExecutingKick || !this.playerRig) {
      return;
    }

    if (this.isMasked) {
      // Automatically trigger Cast Off first like the show!
      this.triggerSkill1();
      return;
    }

    // Open interactive Zecter Belt so player personally presses 1 -> 2 -> 3 -> Flip Horn!
    this.isBeltOpen = true;
    this.beltStep = 0;
    this.isGuarding = false;
    this.invulnTimer = 4.0;
    this.keys.clear();
    this.joystickX = 0;
    this.joystickY = 0;
    this.clockKickCombo = this.isClockUp;
    const nearest = this.findNearestEnemy(22);
    if (nearest) {
      const p = this.playerRig.root.position;
      this.playerRig.root.rotation.y = Math.atan2(
        nearest.rig.root.position.x - p.x,
        nearest.rig.root.position.z - p.z,
      );
    }
    this.showBanner(
      this.isClockUp ? 'CLOCK UP × BELT AKTIF' : 'KONTROL ZECTER BELT',
      'Tekan 1 · 2 · 3 lalu Geser Horn untuk Rider Kick!',
      this.isClockUp ? 'cyan' : this.isHyper ? 'gold' : this.riderId === 'gatack' ? 'cobalt' : 'crimson',
    );
    this.emitHud();
  }

  public pressBeltButton(step: 1 | 2 | 3) {
    if (!this.isBeltOpen || !this.playerRig) return;
    if (step !== this.beltStep + 1) return;

    this.beltStep = step;
    soundEngine.playRiderKickStep(step);
    const p = this.playerRig.root.position;
    const ringColor =
      step === 1
        ? this.isHyper
          ? 0xf59e0b
          : 0xef4444
        : step === 2
          ? 0x22d3ee
          : this.isHyper
            ? 0xfde047
            : 0xf97316;
    this.spawnShockwave(p.x, p.z, ringColor, 4.2 + step * 1.4, 0.34);
    this.triggerShake(0.12, 0.14 + step * 0.04);
    this.emitHud();
  }

  public executeBeltRiderKick() {
    if (!this.isBeltOpen || this.beltStep !== 3 || !this.playerRig) return;

    const rig = this.playerRig;
    const p = rig.root.position;
    const nearest = this.findNearestEnemy(22);
    const dist = nearest ? this.dist2D(p, nearest.rig.root.position) : 7.0;

    this.isBeltOpen = false;
    this.beltStep = 0;
    this.riderKickCd = this.isHyper ? 7.0 : this.riderKickMaxCd;
    this.clockKickCombo = this.isClockUp;
    this.riderKickMode = dist <= 5.5 ? 'close' : 'far';
    this.kickTargetDist = dist;
    this.kickStartX = p.x;
    this.kickStartZ = p.z;

    if (nearest) {
      this.kickTargetX = nearest.rig.root.position.x;
      this.kickTargetZ = nearest.rig.root.position.z;
      rig.root.rotation.y = Math.atan2(this.kickTargetX - p.x, this.kickTargetZ - p.z);
    } else {
      const fx = Math.sin(rig.root.rotation.y);
      const fz = Math.cos(rig.root.rotation.y);
      this.kickTargetX = p.x + fx * 6.5;
      this.kickTargetZ = p.z + fz * 6.5;
    }

    this.kickDirX = Math.sin(rig.root.rotation.y);
    this.kickDirZ = Math.cos(rig.root.rotation.y);
    this.kickExecDuration = this.riderKickMode === 'close' ? 0.44 : 0.72;
    this.kickExecTimer = this.kickExecDuration;
    this.isExecutingKick = true;
    this.invulnTimer = 1.25;
    this.kickHitIds.clear();

    this.flashTone = this.clockKickCombo ? 'cyan' : this.isHyper ? 'gold' : 'crimson';
    this.flashTimer = 0.3;
    this.triggerShake(0.28, 0.35);
    this.spawnShockwave(
      p.x,
      p.z,
      this.clockKickCombo ? 0x22d3ee : this.isHyper ? 0xf59e0b : 0xef4444,
      6.8,
      0.42,
    );

    const subtitle =
      this.riderKickMode === 'close'
        ? 'Tendangan Balik Jarak Dekat (Roundhouse)!'
        : 'Tendangan Terjang Udara Jarak Jauh!';
    this.showBanner(
      this.clockKickCombo
        ? 'CLOCK UP × RIDER KICK!'
        : this.isHyper
          ? '1·2·3 — HYPER KICK!'
          : this.riderKickMode === 'close'
            ? '1·2·3 — RIDER KICK (JARAK DEKAT)'
            : '1·2·3 — RIDER KICK (JARAK JAUH)',
      subtitle,
      this.clockKickCombo ? 'cyan' : this.isHyper ? 'gold' : this.riderId === 'gatack' ? 'cobalt' : 'crimson',
    );
    this.emitHud();
  }

  public cancelRiderKickBelt() {
    if (!this.isBeltOpen) return;
    this.isBeltOpen = false;
    this.beltStep = 0;
    this.invulnTimer = 0;
    this.emitHud();
  }

  public triggerHyper() {
    if (!this.running || this.paused || this.battleEnded) return;
    if (!this.hyperUnlocked || this.isHyper || this.hyperCd > 0) return;

    this.isMasked = false;
    this.isHyper = true;
    this.hyperDuration = 16.0;
    this.hyperCd = this.hyperMaxCd;
    this.clockEnergy = this.maxClockEnergy;
    this.rebuildPlayerRig('kabuto_hyper');
    soundEngine.playHyperActivate();
    this.flashTone = 'gold';
    this.flashTimer = 0.45;
    this.triggerShake(0.32, 0.36);

    if (this.playerRig) {
      this.spawnShockwave(this.playerRig.root.position.x, this.playerRig.root.position.z, 0xf59e0b, 14, 0.65);
    }
    this.showBanner('HYPER CAST OFF!', 'Sayap emas terbuka — MAXIMUM POWER!', 'gold');
    this.emitHud();
  }

  // ----- LOOP & UPDATE -----
  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 60);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.contextLost) {
      this.update(rawDt);
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextTick();
  }

  private update(rawDt: number) {
    // Showcase / Henshin Front Camera when not in active combat loop
    if (!this.running) {
      const t = performance.now() * 0.0014;

      // Advance multi-stage 3D Henshin choreography (orbit -> catch -> dock -> fade -> done)
      if (this.previewMode === 'henshin_front' && this.henshinPhase !== 'idle' && this.henshinPhase !== 'done') {
        this.henshinTimer += rawDt;
        const ht = this.henshinTimer;

        // Flap wings on orbiting flying Zecters
        for (const z of this.henshinZecters) {
          const flap = Math.sin(t * 42 + z.phaseOffset) * 0.72;
          const lw = z.mesh.userData.leftWing as THREE.Mesh | undefined;
          const rw = z.mesh.userData.rightWing as THREE.Mesh | undefined;
          if (lw) lw.rotation.z = flap;
          if (rw) rw.rotation.z = -flap;
        }

        if (this.henshinPhase === 'orbit') {
          // 0.0 -> 1.35s: Zecter orbits in glowing spiral around human character!
          const pNorm = Math.min(1, ht / 1.35);
          const angle = pNorm * Math.PI * 3.1 + 0.3;
          const radius = THREE.MathUtils.lerp(2.05, 0.92, pNorm);
          const height = 1.65 + Math.sin(pNorm * Math.PI * 2.5) * 0.42;
          this.henshinSparkAccum += rawDt;
          for (const z of this.henshinZecters) {
            const x = z.centerX + Math.cos(angle + z.phaseOffset * 0.2) * radius;
            const zz = Math.sin(angle + z.phaseOffset * 0.2) * radius;
            z.mesh.position.set(x, height, zz);
            z.mesh.rotation.y = -(angle + z.phaseOffset * 0.2);
            if (this.henshinSparkAccum >= 0.06) {
              this.spawnSparks(x, height, zz, z.color, 2);
            }
          }
          if (this.henshinSparkAccum >= 0.06) this.henshinSparkAccum = 0;

          if (ht >= 1.35) {
            this.henshinPhase = 'catch';
            this.henshinTimer = 0;
            soundEngine.playPerfectDodge();
            for (const z of this.henshinZecters) {
              this.spawnShockwave(z.centerX + 0.65, 0.4, 0xfde047, 4.2, 0.36);
              this.spawnSparks(z.centerX + 0.65, 1.58, 0.45, z.color, 14);
            }
            this.triggerShake(0.18, 0.16);
          }
        } else if (this.henshinPhase === 'catch') {
          // 0.0 -> 0.55s: Human grabs the Zecter firmly in their raised right hand!
          for (const z of this.henshinZecters) {
            z.mesh.position.x = THREE.MathUtils.damp(z.mesh.position.x, z.centerX + 0.66, 16, rawDt);
            z.mesh.position.y = THREE.MathUtils.damp(z.mesh.position.y, 1.62, 16, rawDt);
            z.mesh.position.z = THREE.MathUtils.damp(z.mesh.position.z, 0.46, 16, rawDt);
            z.mesh.rotation.set(0.15, 0, -0.3);
          }
          if (ht >= 0.55) {
            this.henshinPhase = 'dock';
            this.henshinTimer = 0;
            soundEngine.playCastOff();
          }
        } else if (this.henshinPhase === 'dock') {
          // 0.0 -> 0.45s: Pull caught Zecter swiftly down onto the waist Zecter Belt!
          const pNorm = Math.min(1, ht / 0.45);
          for (const z of this.henshinZecters) {
            z.mesh.position.set(
              THREE.MathUtils.lerp(z.centerX + 0.66, z.centerX, pNorm),
              THREE.MathUtils.lerp(1.62, 1.15, pNorm),
              THREE.MathUtils.lerp(0.46, 0.32, pNorm),
            );
            z.mesh.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.42, pNorm));
          }
          if (ht >= 0.45) {
            this.henshinPhase = 'fade';
            this.henshinTimer = 0;
            // Remove flying Zecters once locked into the belts
            for (const z of this.henshinZecters) {
              this.scene.remove(z.mesh);
              this.spawnShockwave(z.centerX, 0, z.color, 7.6, 0.72);
              this.spawnShockwave(z.centerX, 0, 0xfde047, 5.8, 0.55);
              this.spawnSparks(z.centerX, 1.35, 0.1, z.color, 22);
              this.spawnSparks(z.centerX, 1.25, 0.1, 0xe2e8f0, 16);
            }
            this.henshinZecters = [];
            this.triggerShake(0.32, 0.28);

            // Spawn Masked Form (Armor Form) rigs at opacity=0 for smooth Human -> Armor fade-in!
            if (this.playerRig) {
              const maskedForm: RiderFormId = this.riderId === 'gatack' ? 'gatack_masked' : 'kabuto_masked';
              const ringColor = this.riderId === 'gatack' ? '#3B82F6' : '#EF4444';
              this.henshinArmorRig = buildRiderModel(maskedForm, ringColor, 1.14);
              this.henshinArmorRig.root.position.copy(this.playerRig.root.position);
              this.henshinArmorRig.root.rotation.copy(this.playerRig.root.rotation);
              setRigOpacity(this.henshinArmorRig, 0);
              this.scene.add(this.henshinArmorRig.root);
            }
            if (this.previewAllyRig) {
              const partnerMasked: RiderFormId = this.riderId === 'gatack' ? 'kabuto_masked' : 'gatack_masked';
              const partnerColor = this.riderId === 'gatack' ? '#EF4444' : '#3B82F6';
              this.henshinArmorAllyRig = buildRiderModel(partnerMasked, partnerColor, 1.12);
              this.henshinArmorAllyRig.root.position.copy(this.previewAllyRig.root.position);
              this.henshinArmorAllyRig.root.rotation.copy(this.previewAllyRig.root.rotation);
              setRigOpacity(this.henshinArmorAllyRig, 0);
              this.scene.add(this.henshinArmorAllyRig.root);
            }
          }
        } else if (this.henshinPhase === 'fade') {
          // 0.0 -> 0.95s: Silky cross-fade Human (1->0) into Masked Form Armor (0->1)!
          const fadeT = Math.min(1, ht / 0.95);
          const smooth = fadeT * fadeT * (3 - 2 * fadeT);
          if (this.playerRig) setRigOpacity(this.playerRig, 1 - smooth);
          if (this.previewAllyRig) setRigOpacity(this.previewAllyRig, 1 - smooth);
          if (this.henshinArmorRig) setRigOpacity(this.henshinArmorRig, smooth);
          if (this.henshinArmorAllyRig) setRigOpacity(this.henshinArmorAllyRig, smooth);

          this.henshinSparkAccum += rawDt;
          if (this.henshinSparkAccum >= 0.09) {
            this.henshinSparkAccum = 0;
            if (this.henshinArmorRig) {
              const p = this.henshinArmorRig.root.position;
              this.spawnSparks(p.x + (Math.random() - 0.5) * 0.8, 0.5 + fadeT * 1.6, p.z + 0.3, 0xe2e8f0, 3);
            }
            if (this.henshinArmorAllyRig) {
              const ap = this.henshinArmorAllyRig.root.position;
              this.spawnSparks(ap.x + (Math.random() - 0.5) * 0.8, 0.5 + fadeT * 1.6, ap.z + 0.3, 0xe2e8f0, 3);
            }
          }

          if (ht >= 0.95) {
            // Complete swap cleanly!
            this.previewHuman = false;
            this.isMasked = true;
            if (this.henshinArmorRig) {
              if (this.playerRig) this.scene.remove(this.playerRig.root);
              this.playerRig = this.henshinArmorRig;
              setRigOpacity(this.playerRig, 1);
              this.henshinArmorRig = null;
            }
            if (this.henshinArmorAllyRig) {
              if (this.previewAllyRig) this.scene.remove(this.previewAllyRig.root);
              this.previewAllyRig = this.henshinArmorAllyRig;
              setRigOpacity(this.previewAllyRig, 1);
              this.henshinArmorAllyRig = null;
            }
            this.henshinPhase = 'done';
            this.henshinTimer = 0;
          }
        }
      }

      const animateHeroPose = (rig: CharacterRig, phaseShift = 0) => {
        const bs = rig.baseScale;
        const breath = Math.sin(t * 2.2 + phaseShift);
        rig.bodyPivot.position.y = breath * 0.045;
        rig.bodyPivot.scale.set(bs, bs * (1 + breath * 0.015), bs);
        if (this.previewMode === 'henshin_front') {
          if (this.henshinPhase === 'orbit') {
            // Head & raised right arm actively track the flying orbiting Zecter!
            rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.04, 8, rawDt);
            rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, Math.sin(t * 5.2) * 0.25, 10, rawDt);
            rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, Math.sin(t * 5.2) * 0.32, 10, rawDt);
            rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.65, 10, rawDt);
            rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.35 + Math.sin(t * 5.2) * 0.3, 10, rawDt);
            rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.55, 10, rawDt);
            rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.32, 10, rawDt);
          } else if (this.henshinPhase === 'catch') {
            // Iconic snatch & catch pose — right arm shoots out holding Zecter firmly!
            rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.1, 14, rawDt);
            rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, -0.28, 14, rawDt);
            rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, 0.16, 14, rawDt);
            rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.78, 16, rawDt);
            rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.42, 16, rawDt);
            rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.45, 12, rawDt);
            rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.45, 12, rawDt);
          } else if (this.henshinPhase === 'dock') {
            // Pulls caught Zecter firmly onto the waist belt buckle!
            rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.12, 16, rawDt);
            rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 16, rawDt);
            rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, 0, 14, rawDt);
            rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.62, 18, rawDt);
            rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.36, 18, rawDt);
            rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.58, 16, rawDt);
            rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.25, 16, rawDt);
          } else if (this.henshinPhase === 'fade' || this.henshinPhase === 'done' || this.henshinFlashActive) {
            // Dramatic chest-out armored Henshin reveal stance!
            rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.14, 10, rawDt);
            rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 10, rawDt);
            rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.42, 10, rawDt);
            rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.58, 10, rawDt);
            rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.42, 10, rawDt);
            rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.58, 10, rawDt);
            rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.06, 10, rawDt);
          } else {
            // Hand raised toward Zecter Belt ready to Henshin!
            rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.06, 8, rawDt);
            rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, Math.sin(t * 0.9 + phaseShift) * 0.08, 8, rawDt);
            rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.05 + breath * 0.05, 8, rawDt);
            rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.22, 8, rawDt);
            rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.35 + breath * 0.04, 8, rawDt);
            rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.18, 8, rawDt);
          }
        } else {
          rig.torso.rotation.y = Math.sin(t * 0.85 + phaseShift) * 0.16;
          rig.torso.rotation.x = 0.04 + breath * 0.025;
          rig.head.rotation.y = -Math.sin(t * 0.85 + phaseShift) * 0.1;
          rig.leftArm.rotation.x = -0.18 + breath * 0.06;
          rig.leftArm.rotation.z = -0.16;
          rig.rightArm.rotation.x = -0.26 - breath * 0.06;
          rig.rightArm.rotation.z = 0.16;
        }
      };

      if (this.playerRig) animateHeroPose(this.playerRig, 0);
      if (this.previewAllyRig) animateHeroPose(this.previewAllyRig, 0.9);
      if (this.henshinArmorRig) animateHeroPose(this.henshinArmorRig, 0);
      if (this.henshinArmorAllyRig) animateHeroPose(this.henshinArmorAllyRig, 0.9);

      if (this.previewMode === 'henshin_front') {
        // Low heroic front close-up camera! Wider & centered if 2 Riders are on screen!
        const twoRiders = this.previewHasAlly && Boolean(this.previewAllyRig);
        const targetFov = twoRiders ? 48 : this.henshinPhase === 'fade' || this.henshinPhase === 'done' ? 39 : 43;
        if (Math.abs(this.camera.fov - targetFov) > 0.1) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, rawDt);
          this.camera.updateProjectionMatrix();
        }
        const aspectFactor =
          this.camera.aspect < 1
            ? Math.min(2.1, 1.15 / Math.max(0.45, this.camera.aspect))
            : 1;
        const targetX = Math.sin(t * 0.55) * (twoRiders ? 0.5 : 0.42);
        const targetY = twoRiders ? 1.72 : 1.5;
        const targetZ = (twoRiders ? 7.6 : this.henshinPhase === 'fade' || this.henshinPhase === 'done' ? 4.4 : 5.3) * aspectFactor;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 6, rawDt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 6, rawDt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 6, rawDt);
        if (this.shakeTimer > 0) {
          this.shakeTimer -= rawDt;
          this.camera.position.x += (Math.random() - 0.5) * this.shakeMag;
          this.camera.position.y += (Math.random() - 0.5) * this.shakeMag * 0.6;
        }
        this.camera.lookAt(0, 1.24, 0);
      } else {
        // Closer, lower heroic orbit showcase for Title Screen & Customizer
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 6, rawDt);
        this.camera.updateProjectionMatrix();
        this.camera.position.set(Math.sin(t * 0.42) * 7.8, 3.6, Math.cos(t * 0.42) * 7.8);
        this.camera.lookAt(0, 1.35, 0);
      }

      this.updateShockwaves(rawDt);
      this.updateParticles(rawDt);
      this.updateRain(rawDt, 1.0);
      return;
    }

    if (this.paused) return;

    // Brief hitstop impact freeze for crisp juicy combat feel
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateCamera(rawDt);
      return;
    }

    // Dramatic bullet-time freeze while player controls the Zecter Belt!
    if (this.isBeltOpen) {
      this.invulnTimer = Math.max(this.invulnTimer, 0.5);
      if (this.playerRig) {
        const t = performance.now() * 0.005;
        this.playerRig.torso.rotation.x = -0.14;
        this.playerRig.rightArm.rotation.x = -1.15 + Math.sin(t) * 0.06;
        this.playerRig.leftArm.rotation.x = -0.55;
        this.playerRig.bodyPivot.position.y = 0.05 + Math.sin(t * 1.4) * 0.04;
      }
      if (this.activeBanner) {
        this.activeBanner.ttl -= rawDt;
        if (this.activeBanner.ttl <= 0) this.activeBanner = null;
      }
      this.updateClockVisualAtmosphere();
      this.updateRain(rawDt, 0.04);
      this.updateShockwaves(rawDt);
      this.updateAfterimages(rawDt);
      this.updateCamera(rawDt);
      this.hudEmitTimer += rawDt;
      if (this.hudEmitTimer >= 0.05) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.victoryPhase !== 'none') {
      // Slow-motion finish -> iconic victory pose -> battle end
      const inSlowMo = this.victoryPhase === 'slowmo';
      const fxScale = inSlowMo ? 0.22 : 0.75;
      this.victoryTimer -= rawDt;
      this.victorySparkTimer += rawDt;

      if (this.playerRig) {
        const p = this.playerRig.root.position;
        if (inSlowMo) {
          // Ease player safely to ground during slow-motion follow-through
          if (this.playerY > 0) {
            this.playerY = Math.max(0, this.playerY - rawDt * 4.5);
          }
          this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(
            this.playerRig.bodyPivot.position.y,
            this.playerY,
            10,
            rawDt,
          );
          if (this.victorySparkTimer >= 0.16) {
            this.victorySparkTimer = 0;
            this.spawnSparks(p.x, 1.25 + this.playerY, p.z, 0xfde047, 5);
          }
        } else {
          // Iconic Rider Victory Pose animation
          this.updateVictoryPose(rawDt);
        }
      }

      this.updateClockVisualAtmosphere();
      this.updateRain(rawDt, fxScale);
      this.updateParticles(rawDt * fxScale);
      this.updateShockwaves(rawDt * (inSlowMo ? 0.45 : 1.0));
      this.updateAfterimages(rawDt * fxScale);
      this.updateVictoryCamera(rawDt);

      if (this.victoryTimer <= 0) {
        if (this.victoryPhase === 'slowmo') {
          this.victoryPhase = 'pose';
          this.victoryTimer = 2.85;
          this.victorySparkTimer = 0;
          soundEngine.playVictory();
          if (this.playerRig) {
            const p = this.playerRig.root.position;
            const poseColor =
              this.riderId === 'gatack'
                ? 0x3b82f6
                : this.riderId === 'thebee'
                  ? 0xeab308
                  : this.riderId === 'dark_kabuto'
                    ? 0xa78bfa
                    : 0xf59e0b;
            this.spawnShockwave(p.x, p.z, poseColor, 14, 0.85);
            this.spawnSparks(p.x, 1.6, p.z, poseColor, 20);
          }
          const quoteBanner =
            this.riderId === 'gatack'
              ? { title: 'GATACK VICTORY!', sub: 'Tekad kumbang tanduk tak pernah padam!' }
              : this.riderId === 'thebee'
                ? { title: 'PERFECT HARMONY!', sub: 'Kemenangan dengan irama sempurna!' }
                : this.riderId === 'dark_kabuto'
                  ? { title: 'SHADOW SUPREMACY!', sub: 'Penguasa bayangan berdiri di puncak waktu.' }
                  : {
                      title: 'BERJALAN DI JALAN SURGA',
                      sub: '“Nenekku pernah berkata: Akulah penguasa segala sesuatu.”',
                    };
          this.showBanner(quoteBanner.title, quoteBanner.sub, 'gold');
          this.emitHud();
        } else {
          this.victoryPhase = 'none';
          this.finishBattle(true);
          return;
        }
      }

      this.hudEmitTimer += rawDt;
      if (this.hudEmitTimer >= 0.05) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (!this.battleEnded) {
      this.elapsedSec += rawDt;
    }

    // Cooldowns & timers
    if (this.skill1Cd > 0) this.skill1Cd = Math.max(0, this.skill1Cd - rawDt);
    if (this.kickCd > 0) this.kickCd = Math.max(0, this.kickCd - rawDt);
    if (this.kickTimer > 0) this.kickTimer = Math.max(0, this.kickTimer - rawDt);
    if (this.riderKickCd > 0) this.riderKickCd = Math.max(0, this.riderKickCd - rawDt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - rawDt);
    if (this.hyperCd > 0) this.hyperCd = Math.max(0, this.hyperCd - rawDt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - rawDt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - rawDt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - rawDt);
    if (this.flashTimer > 0) {
      this.flashTimer -= rawDt;
      if (this.flashTimer <= 0) this.flashTone = 'none';
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= rawDt;
      if (this.comboResetTimer <= 0) this.comboCount = 0;
    }
    if (this.slashArcTimer > 0) {
      this.slashArcTimer -= rawDt;
      const mat = this.slashArcMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (this.slashArcTimer / 0.18) * 0.85);
      if (this.slashArcTimer <= 0) this.slashArcMesh.visible = false;
    }

    // Hyper duration timer
    if (this.isHyper) {
      this.hyperDuration -= rawDt;
      if (this.hyperDuration <= 0) {
        this.isHyper = false;
        this.rebuildPlayerRig('kabuto_rider');
        this.showBanner('HYPER OVER', 'Kembali ke Rider Form.', 'crimson');
      }
    }

    // Clock Up energy drain / passive refill
    if (this.isClockUp) {
      const drainRate = this.isHyper ? 10.5 : 15.5;
      this.clockEnergy -= drainRate * rawDt;
      if (this.clockEnergy <= 0) {
        this.clockEnergy = 0;
        this.deactivateClockUp();
      }
    } else {
      this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + 6.5 * rawDt);
    }

    const anyEnemyClockUp = this.enemies.some((e) => e.inClockUp);
    const targetBlend = this.isClockUp ? 1.0 : anyEnemyClockUp ? 0.55 : 0.0;
    this.clockUpBlend = THREE.MathUtils.damp(this.clockUpBlend, targetBlend, 7.5, rawDt);

    // Real-time time dilation split!
    const worldScale = this.isClockUp ? 0.08 : anyEnemyClockUp ? 0.25 : 1.0;
    const playerScale = this.isClockUp ? (this.isHyper ? 1.65 : 1.42) : 1.0;

    this.updateClockVisualAtmosphere();
    this.updateRain(rawDt, worldScale);
    this.updatePlayer(rawDt * playerScale, rawDt);
    this.updateAlly(rawDt * (this.isClockUp ? 0.45 : 1.0));
    this.updateEnemies(rawDt, worldScale);
    this.updateParticles(rawDt * (this.isClockUp ? 0.35 : 1.0));
    this.updateShockwaves(rawDt);
    this.updateAfterimages(rawDt);
    this.updateCamera(rawDt);

    // Update floating damages & banner TTL
    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      this.floatingDamages[i].ttl -= rawDt;
      if (this.floatingDamages[i].ttl <= 0) this.floatingDamages.splice(i, 1);
    }
    if (this.activeBanner) {
      this.activeBanner.ttl -= rawDt;
      if (this.activeBanner.ttl <= 0) this.activeBanner = null;
    }

    // Wave progression & Victory check
    if (!this.battleEnded && this.victoryPhase === 'none' && this.enemies.length === 0) {
      if (this.waveIndex + 1 < this.waves.length) {
        this.waveClearDelay += rawDt;
        if (this.waveClearDelay >= 1.15) {
          this.waveClearDelay = 0;
          this.spawnWave(this.waveIndex + 1);
        }
      } else {
        this.startVictoryCinematic();
      }
    }

    // Emit HUD snapshot smoothly (~18-20 Hz)
    this.hudEmitTimer += rawDt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateClockVisualAtmosphere() {
    if (!this.arenaTheme) return;
    _colorBg.setHex(this.arenaTheme.bgHex);
    _colorTarget.setHex(this.clockAura.bgTintHex);
    _colorBg.lerp(_colorTarget, this.clockUpBlend);
    (this.scene.background as THREE.Color).copy(_colorBg);

    _colorFog.setHex(this.arenaTheme.fogHex);
    _colorTarget.setHex(this.clockAura.fogTintHex);
    _colorFog.lerp(_colorTarget, this.clockUpBlend);
    (this.scene.fog as THREE.FogExp2).color.copy(_colorFog);

    this.hemiLight.intensity = THREE.MathUtils.lerp(this.arenaTheme.hemiIntensity, 1.38, this.clockUpBlend);
    this.rimLight.color.setHex(this.clockUpBlend > 0.25 ? this.clockAura.colorNum : this.arenaTheme.rimColor);
    this.rimLight.intensity = THREE.MathUtils.lerp(this.arenaTheme.rimIntensity, 1.95, this.clockUpBlend);
  }

  private updateRain(dt: number, worldScale: number) {
    if (!this.rainGroup) return;
    for (const drop of this.rainDrops) {
      drop.mesh.position.y -= drop.baseSpeed * worldScale * dt;
      if (drop.mesh.position.y < -0.5) {
        drop.mesh.position.y = 18 + Math.random() * 4;
      }
      // Subtle shimmer when frozen in Clock Up!
      drop.mesh.scale.y = this.isClockUp ? 0.45 : 1.0;
    }
  }

  private getMoveVector(): { x: number; z: number } {
    let inX = this.joystickX;
    let inZ = this.joystickY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inZ += 1;
    const len = Math.hypot(inX, inZ);
    if (len > 1) {
      inX /= len;
      inZ /= len;
    }
    if (len < 0.01) return { x: 0, z: 0 };

    // Camera-relative movement for behind-the-character camera!
    const fwdX = Math.sin(this.camYaw);
    const fwdZ = Math.cos(this.camYaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const moveForward = -inZ;
    return {
      x: rightX * inX + fwdX * moveForward,
      z: rightZ * inX + fwdZ * moveForward,
    };
  }

  private updatePlayer(scaledDt: number, rawDt: number) {
    const rig = this.playerRig;
    if (!rig) return;
    const p = rig.root.position;

    // 1 - 2 - 3 Rider Kick charge cadence!
    if (this.isChargingKick) {
      this.kickChargeTimer += rawDt;
      const target = this.findNearestEnemy(16);
      if (target) {
        rig.root.rotation.y = Math.atan2(target.rig.root.position.x - p.x, target.rig.root.position.z - p.z);
      }
      rig.torso.rotation.x = -0.15;
      rig.rightArm.rotation.x = -1.2;
      rig.bodyPivot.position.y = 0.06;

      if (this.riderKickStep === 1 && this.kickChargeTimer >= 0.2) {
        this.riderKickStep = 2;
        soundEngine.playRiderKickStep(2);
        this.spawnShockwave(p.x, p.z, 0x22d3ee, 5.2, 0.3);
      } else if (this.riderKickStep === 2 && this.kickChargeTimer >= 0.4) {
        this.riderKickStep = 3;
        soundEngine.playRiderKickStep(3);
        this.spawnShockwave(p.x, p.z, this.isHyper ? 0xf59e0b : 0xef4444, 6.2, 0.32);
      } else if (this.kickChargeTimer >= 0.62) {
        // LAUNCH RIDER KICK!
        this.isChargingKick = false;
        this.isExecutingKick = true;
        this.kickExecTimer = 0.56;
        this.riderKickStep = 0;
        this.kickDirX = Math.sin(rig.root.rotation.y);
        this.kickDirZ = Math.cos(rig.root.rotation.y);
        this.flashTone = this.isHyper ? 'gold' : 'crimson';
        this.flashTimer = 0.26;
        this.triggerShake(0.24, 0.32);
      }
      return;
    }

    // Executing distance-adaptive RIDER KICK (Close Roundhouse vs Far Aerial Dive!)
    if (this.isExecutingKick) {
      this.kickExecTimer -= rawDt;
      const pNorm = Math.min(1, Math.max(0, 1 - this.kickExecTimer / Math.max(0.05, this.kickExecDuration)));
      const baseDmg = this.isHyper ? 395 : 265;
      const finalDmg = Math.round(baseDmg * (this.clockKickCombo ? 1.3 : 1.0));
      const mainColor = this.isHyper ? 0xf59e0b : this.riderId === 'gatack' ? 0x3b82f6 : 0xef4444;

      if (this.riderKickMode === 'close') {
        // Close-range iconic Roundhouse Counter Kick (stay close, spin 360°, high side kick!)
        const stepSpeed = pNorm < 0.45 ? 5.2 : 1.2;
        p.x += this.kickDirX * stepSpeed * rawDt;
        p.z += this.kickDirZ * stepSpeed * rawDt;
        this.clampToArena(p);

        rig.bodyPivot.position.y = Math.sin(pNorm * Math.PI) * 0.78;
        rig.torso.rotation.y = pNorm * Math.PI * 2;
        rig.torso.rotation.x = -0.25;
        rig.rightLeg.rotation.x = -1.62;
        rig.leftLeg.rotation.x = 0.35;
        this.spawnAfterimage(rig, this.clockKickCombo ? this.clockAura.colorNum : mainColor, 0.52);

        if (pNorm >= 0.32 && pNorm <= 0.78) {
          for (const enemy of this.enemies) {
            if (this.kickHitIds.has(enemy.id)) continue;
            if (this.dist2D(p, enemy.rig.root.position) <= 4.4) {
              this.kickHitIds.add(enemy.id);
              this.damageEnemy(enemy, finalDmg, 'kick', 12.5);
              soundEngine.playRiderKickImpact();
              this.spawnShockwave(enemy.rig.root.position.x, enemy.rig.root.position.z, mainColor, 9.6, 0.62);
              if (this.clockKickCombo) {
                this.spawnShockwave(enemy.rig.root.position.x, enemy.rig.root.position.z, this.clockAura.colorNum, 11.4, 0.72);
              }
              this.hitstopTimer = 0.115;
              this.triggerShake(0.4, 0.48);
              this.score += this.clockKickCombo ? 520 : 380;
            }
          }
        }
      } else {
        // Long-range Flying Leap Dive Kick (arc steeply into air, then dive onto target!)
        if (pNorm < 0.35) {
          const leapT = pNorm / 0.35;
          rig.bodyPivot.position.y = Math.sin(leapT * (Math.PI / 2)) * 4.4;
          rig.torso.rotation.x = -0.35;
          rig.rightLeg.rotation.x = -0.9;
          rig.leftLeg.rotation.x = 0.5;
          p.x = THREE.MathUtils.lerp(this.kickStartX, this.kickTargetX, leapT * 0.18);
          p.z = THREE.MathUtils.lerp(this.kickStartZ, this.kickTargetZ, leapT * 0.18);
          this.clampToArena(p);
          this.spawnAfterimage(rig, this.clockKickCombo ? this.clockAura.colorNum : mainColor, 0.44);
        } else {
          const diveT = (pNorm - 0.35) / 0.65;
          const eased = diveT * diveT * 0.4 + diveT * 0.6;
          p.x = THREE.MathUtils.lerp(this.kickStartX, this.kickTargetX, 0.18 + eased * 0.82);
          p.z = THREE.MathUtils.lerp(this.kickStartZ, this.kickTargetZ, 0.18 + eased * 0.82);
          this.clampToArena(p);
          rig.bodyPivot.position.y = (1 - eased) * 4.4;
          rig.torso.rotation.x = 0.85;
          rig.torso.rotation.y = 0;
          rig.rightLeg.rotation.x = -1.42;
          rig.leftLeg.rotation.x = 0.52;
          this.spawnAfterimage(rig, this.clockKickCombo ? this.clockAura.colorNum : mainColor, 0.62);

          // Crater impact on touchdown / passing through enemy!
          const nearHitRadius = diveT >= 0.85 ? 4.0 : 3.2;
          for (const enemy of this.enemies) {
            if (this.kickHitIds.has(enemy.id)) continue;
            if (this.dist2D(p, enemy.rig.root.position) <= nearHitRadius) {
              this.kickHitIds.add(enemy.id);
              this.damageEnemy(enemy, finalDmg, 'kick', 12.0);
              soundEngine.playRiderKickImpact();
              this.spawnShockwave(enemy.rig.root.position.x, enemy.rig.root.position.z, mainColor, 9.8, 0.64);
              if (this.clockKickCombo) {
                this.spawnShockwave(enemy.rig.root.position.x, enemy.rig.root.position.z, this.clockAura.colorNum, 12.0, 0.78);
              }
              this.hitstopTimer = 0.1;
              this.triggerShake(0.42, 0.5);
              this.score += this.clockKickCombo ? 540 : 400;
            }
          }
        }
      }

      if (this.kickExecTimer <= 0) {
        if (this.riderKickMode === 'far') {
          this.spawnShockwave(p.x, p.z, this.clockKickCombo ? this.clockAura.colorNum : mainColor, 7.6, 0.45);
          this.triggerShake(0.24, 0.3);
        }
        this.isExecutingKick = false;
        this.riderKickMode = 'none';
        this.clockKickCombo = false;
        this.playerSquash = 0.85;
        rig.bodyPivot.position.y = 0;
        rig.torso.rotation.x = 0;
        rig.torso.rotation.y = 0;
        rig.torso.rotation.z = 0;
        rig.head.rotation.x = 0;
        rig.head.rotation.y = 0;
        rig.rightLeg.rotation.x = 0;
        rig.leftLeg.rotation.x = 0;
      }
      return;
    }

    // Varied Evasive Dash / Dodge animations!
    if (this.dashTimer > 0) {
      this.dashTimer -= rawDt;
      const total = this.dodgeVariant === 'backflip' ? 0.28 : 0.23;
      const prog = Math.min(1, 1 - this.dashTimer / total);
      const speed = this.dodgeVariant === 'low_slide' ? 21.5 : this.dodgeVariant === 'weave' ? 23 : 19.5;
      p.x += this.dashDirX * speed * rawDt;
      p.z += this.dashDirZ * speed * rawDt;
      this.clampToArena(p);
      if (this.dodgeVariant !== 'backflip') {
        rig.root.rotation.y = Math.atan2(this.dashDirX, this.dashDirZ);
      }

      if (this.dodgeVariant === 'backflip') {
        rig.bodyPivot.rotation.x = -prog * Math.PI * 2;
        rig.bodyPivot.position.y = Math.sin(prog * Math.PI) * 1.35;
        rig.leftLeg.rotation.x = -0.6;
        rig.rightLeg.rotation.x = -0.9;
      } else if (this.dodgeVariant === 'low_slide') {
        rig.bodyPivot.rotation.x = -0.78 * Math.sin(prog * Math.PI);
        rig.bodyPivot.position.y = 0.05;
        rig.rightLeg.rotation.x = -1.25;
        rig.leftLeg.rotation.x = 0.65;
      } else if (this.dodgeVariant === 'side_left' || this.dodgeVariant === 'side_right') {
        const sign = this.dodgeVariant === 'side_right' ? -1 : 1;
        rig.bodyPivot.rotation.z = sign * Math.sin(prog * Math.PI) * 0.55;
        rig.bodyPivot.position.y = Math.sin(prog * Math.PI) * 0.35;
      } else {
        // Phantom weave dodge
        rig.torso.rotation.x = 0.45;
        rig.torso.rotation.z = Math.sin(prog * Math.PI * 2) * 0.42;
        rig.bodyPivot.position.y = 0.12;
      }

      this.spawnAfterimage(
        rig,
        this.isClockUp ? this.clockAura.colorNum : this.dodgeVariant === 'weave' ? 0xf59e0b : 0xef4444,
        0.44,
      );
      return;
    }

    // Smoothly reset bodyPivot rotation when grounded and not mid-flip/spin
    if (this.playerY <= 0.25 && this.kickTimer <= 0 && this.attackTimer <= 0) {
      rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0, 16, rawDt);
      rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, 0, 16, rawDt);
      rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, 0, 16, rawDt);
    }

    // Vertical 3D Jump Physics with subtle squash & stretch!
    const wasAirborne = this.playerY > 0.05;
    if (this.playerY > 0 || this.playerVy > 0) {
      this.playerVy -= 26.5 * rawDt;
      this.playerY += this.playerVy * rawDt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.jumpCount = 0;
        if (wasAirborne) {
          this.playerSquash = 0.84; // Impact compression on land
        }
        this.spawnShockwave(p.x, p.z, 0x94a3b8, 2.2, 0.22);
      }
    }
    this.playerSquash = THREE.MathUtils.damp(this.playerSquash, this.playerY > 0.15 ? 1.08 : 1.0, 13, rawDt);
    const bs = rig.baseScale;
    const invXZ = 1 / Math.sqrt(Math.max(0.75, this.playerSquash));
    rig.bodyPivot.scale.set(bs * invXZ, bs * this.playerSquash, bs * invXZ);

    // Normal / Clock Up fluid Mobile Legends locomotion
    const move = this.getMoveVector();
    const moveMag = Math.hypot(move.x, move.z);
    const guardSlow = this.isGuarding ? 0.45 : 1.0;
    const speedBase = (this.isMasked ? 5.6 : this.isHyper ? 9.4 : 7.6) * guardSlow;
    const nearestThreat = this.findNearestEnemy(12);

    if (moveMag > 0.08) {
      p.x += move.x * speedBase * scaledDt;
      p.z += move.z * speedBase * scaledDt;
      this.clampToArena(p);
      const targetAngle = Math.atan2(move.x, move.z);
      const turnDiff = this.shortestAngleDiff(rig.root.rotation.y, targetAngle);
      rig.root.rotation.y += turnDiff * Math.min(1, rawDt * 14);
      this.playerTurnBank = THREE.MathUtils.damp(
        this.playerTurnBank,
        THREE.MathUtils.clamp(-turnDiff * 0.42, -0.24, 0.24),
        11,
        rawDt,
      );

      this.playerAnimTime += scaledDt * (12.2 + moveMag * 2.2);
      const swing = Math.sin(this.playerAnimTime);
      const stride = 0.72 * moveMag;
      const bounce = Math.abs(Math.cos(this.playerAnimTime)) * 0.13 * moveMag;

      rig.leftLeg.rotation.x = THREE.MathUtils.damp(
        rig.leftLeg.rotation.x,
        this.playerY > 0.15 ? 0.5 : swing * stride,
        18,
        rawDt,
      );
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(
        rig.rightLeg.rotation.x,
        this.playerY > 0.15 ? -0.38 : -swing * stride,
        18,
        rawDt,
      );
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -swing * 0.62 - 0.18, 16, rawDt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, swing * 0.52 - 0.22, 16, rawDt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.18 - Math.abs(swing) * 0.08, 12, rawDt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.18 + Math.abs(swing) * 0.08, 12, rawDt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.2 * moveMag, 12, rawDt);
      rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, this.playerTurnBank, 12, rawDt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, swing * 0.22, 14, rawDt);
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, -swing * 0.16, 12, rawDt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.12, 10, rawDt);
      rig.bodyPivot.position.y = THREE.MathUtils.damp(
        rig.bodyPivot.position.y,
        this.playerY + (this.playerY > 0 ? 0 : bounce),
        20,
        rawDt,
      );
    } else {
      this.playerAnimTime += rawDt * 2.8;
      this.playerTurnBank = THREE.MathUtils.damp(this.playerTurnBank, 0, 10, rawDt);
      const breathe = Math.sin(this.playerAnimTime);

      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, this.playerY > 0.15 ? 0.42 : -0.06, 12, rawDt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, this.playerY > 0.15 ? -0.32 : 0.08, 12, rawDt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.22 + breathe * 0.06, 10, rawDt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.32 - breathe * 0.06, 10, rawDt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.16 - breathe * 0.03, 10, rawDt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.16 + breathe * 0.03, 10, rawDt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.06 + breathe * 0.03, 10, rawDt);
      rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, Math.sin(this.playerAnimTime * 0.5) * 0.03, 8, rawDt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.04, 10, rawDt);

      // Subtle heroic head tracking toward nearby threat
      let targetHeadY = 0;
      if (nearestThreat) {
        const threatAngle = Math.atan2(
          nearestThreat.rig.root.position.x - p.x,
          nearestThreat.rig.root.position.z - p.z,
        );
        targetHeadY = THREE.MathUtils.clamp(this.shortestAngleDiff(rig.root.rotation.y, threatAngle), -0.55, 0.55);
      }
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, targetHeadY, 9, rawDt);
      rig.bodyPivot.position.y = THREE.MathUtils.damp(
        rig.bodyPivot.position.y,
        this.playerY + (this.playerY > 0 ? 0 : breathe * 0.045),
        14,
        rawDt,
      );
    }

    // Varied Jump poses while airborne!
    if (this.playerY > 0.25 && this.kickTimer <= 0 && this.attackTimer <= 0) {
      if (this.jumpVariant === 'frontflip') {
        rig.bodyPivot.rotation.x += rawDt * 12.5;
        rig.leftLeg.rotation.x = -0.85;
        rig.rightLeg.rotation.x = -0.85;
      } else if (this.jumpVariant === 'corkscrew') {
        rig.bodyPivot.rotation.y += rawDt * 15.0;
        rig.leftArm.rotation.z = -1.25;
        rig.rightArm.rotation.z = 1.25;
      } else if (this.jumpVariant === 'tuck') {
        rig.leftLeg.rotation.x = -0.95;
        rig.rightLeg.rotation.x = -0.7;
        rig.torso.rotation.x = 0.28;
      } else {
        rig.leftArm.rotation.x = -1.1;
        rig.rightArm.rotation.x = -1.1;
        rig.leftLeg.rotation.x = 0.35;
        rig.rightLeg.rotation.x = -0.5;
      }
    }

    // Smooth curved combat pose overlays: Guard / Kick (6 variations!) / Punch (6 variations!)
    if (this.isGuarding) {
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.42, 20, rawDt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.42, 20, rawDt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.25, 18, rawDt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.25, 18, rawDt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.14, 16, rawDt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 14, rawDt);
    } else if (this.kickTimer > 0) {
      const kProg = Math.min(1, 1 - this.kickTimer / 0.29);
      const kCurve = Math.sin(kProg * Math.PI);
      if (this.kickVariant === 'dropkick') {
        rig.bodyPivot.rotation.x = -0.62 * kCurve;
        rig.rightLeg.rotation.x = -1.35 * Math.max(0.5, kCurve);
        rig.leftLeg.rotation.x = -1.18 * Math.max(0.5, kCurve);
        rig.leftArm.rotation.x = 0.55 * kCurve;
        rig.rightArm.rotation.x = 0.55 * kCurve;
      } else if (this.kickVariant === 'spin_heel') {
        rig.bodyPivot.rotation.y = kProg * Math.PI * 2;
        rig.rightLeg.rotation.x = -1.62 * Math.max(0.45, kCurve);
        rig.rightLeg.rotation.z = 0.35 * kCurve;
        rig.torso.rotation.x = -0.28 * kCurve;
      } else if (this.kickVariant === 'roundhouse') {
        rig.rightLeg.rotation.x = -1.45 * Math.max(0.4, kCurve);
        rig.rightLeg.rotation.z = 0.58 * kCurve;
        rig.torso.rotation.y = 0.72 * kCurve;
        rig.torso.rotation.z = -0.28 * kCurve;
        rig.leftArm.rotation.x = -0.7 * kCurve;
        rig.rightArm.rotation.x = 0.5 * kCurve;
      } else if (this.kickVariant === 'side_thrust') {
        rig.rightLeg.rotation.x = -1.25 * Math.max(0.4, kCurve);
        rig.rightLeg.rotation.z = 0.65 * kCurve;
        rig.torso.rotation.z = -0.45 * kCurve;
        rig.torso.rotation.y = 0.85 * kCurve;
      } else if (this.kickVariant === 'knee') {
        rig.rightLeg.rotation.x = -1.78 * Math.max(0.5, kCurve);
        rig.torso.rotation.x = 0.28 * kCurve;
        rig.leftArm.rotation.x = -1.05 * kCurve;
        rig.rightArm.rotation.x = -1.05 * kCurve;
      } else {
        // Snap Front Kick
        rig.rightLeg.rotation.x = -1.55 * Math.max(0.4, kCurve);
        rig.leftLeg.rotation.x = 0.42 * kCurve;
        rig.torso.rotation.x = -0.26 * kCurve;
        rig.torso.rotation.y = 0.5 * kCurve;
      }
    } else if (this.attackTimer > 0) {
      const aProg = Math.min(1, 1 - this.attackTimer / 0.27);
      const aCurve = Math.sin(aProg * Math.PI);
      if (this.punchVariant === 'uppercut') {
        rig.rightArm.rotation.x = -2.45 * Math.max(0.5, aCurve);
        rig.leftArm.rotation.x = 0.45 * aCurve;
        rig.torso.rotation.x = -0.25 * aCurve;
        rig.torso.rotation.y = 0.62 * aCurve;
        rig.bodyPivot.position.y = Math.max(rig.bodyPivot.position.y, this.playerY + 0.28 * aCurve);
      } else if (this.punchVariant === 'hook') {
        rig.leftArm.rotation.x = -1.35 * aCurve;
        rig.leftArm.rotation.z = -0.78 * aCurve;
        rig.rightArm.rotation.x = 0.25 * aCurve;
        rig.torso.rotation.y = -0.78 * aCurve;
        rig.torso.rotation.x = 0.22 * aCurve;
      } else if (this.punchVariant === 'shoulder_ram') {
        rig.torso.rotation.x = 0.44 * aCurve;
        rig.torso.rotation.y = 0.65 * aCurve;
        rig.rightArm.rotation.z = -0.45 * aCurve;
        rig.rightArm.rotation.x = -0.65 * aCurve;
        rig.leftArm.rotation.x = -0.45 * aCurve;
      } else if (this.punchVariant === 'air_hammer') {
        rig.leftArm.rotation.x = -2.1 * aCurve;
        rig.rightArm.rotation.x = -2.1 * aCurve;
        rig.torso.rotation.x = 0.42 * aCurve;
      } else if (this.punchVariant === 'cross') {
        rig.rightArm.rotation.x = -1.75 * Math.max(0.5, aCurve);
        rig.leftArm.rotation.x = 0.35 * aCurve;
        rig.torso.rotation.y = 0.56 * aCurve;
        rig.torso.rotation.x = 0.26 * aCurve;
      } else {
        // Crisp Left Jab
        rig.leftArm.rotation.x = -1.58 * Math.max(0.5, aCurve);
        rig.rightArm.rotation.x = 0.25 * aCurve;
        rig.torso.rotation.y = -0.48 * aCurve;
        rig.torso.rotation.x = 0.22 * aCurve;
      }
    } else if (moveMag <= 0.08) {
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, Math.sin(this.playerAnimTime * 0.6) * 0.08, 10, rawDt);
    }

    // Subtle heroic wing flutter when Hyper Form is active
    if (rig.hyperWings && this.isHyper) {
      rig.hyperWings.rotation.x = Math.sin(performance.now() * 0.009) * 0.1;
      rig.hyperWings.rotation.y = Math.cos(performance.now() * 0.005) * 0.06;
    }

    // Continuous Clock Up / Hyper holographic afterimage & aura particle trail!
    if ((this.isClockUp || this.isHyper) && moveMag > 0.15) {
      this.clockAfterimageTimer += rawDt;
      if (this.clockAfterimageTimer >= (this.isClockUp ? 0.065 : 0.1)) {
        this.clockAfterimageTimer = 0;
        const trailColor = this.isClockUp ? this.clockAura.colorNum : 0xf59e0b;
        this.spawnAfterimage(rig, trailColor, 0.42);
        if (this.isClockUp) {
          this.spawnSparks(p.x, 1.0 + this.playerY, p.z, trailColor, 2);
        }
      }
    } else if (this.isClockUp) {
      // Ambient swirling Clock Up aura sparks even while standing ready!
      this.clockAfterimageTimer += rawDt;
      if (this.clockAfterimageTimer >= 0.16) {
        this.clockAfterimageTimer = 0;
        this.spawnSparks(
          p.x + (Math.random() - 0.5) * 0.9,
          0.6 + Math.random() * 1.4,
          p.z + (Math.random() - 0.5) * 0.9,
          this.clockAura.colorNum,
          1,
        );
      }
    }
  }

  private shortestAngleDiff(current: number, target: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  private updateAlly(dt: number) {
    if (!this.ally || !this.playerRig || this.enemies.length === 0) return;
    const rig = this.ally.rig;
    const p = rig.root.position;
    const target = this.findNearestEnemyFrom(p);
    if (!target) return;

    const dx = target.rig.root.position.x - p.x;
    const dz = target.rig.root.position.z - p.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const targetYaw = Math.atan2(dx, dz);
    const turnDiff = this.shortestAngleDiff(rig.root.rotation.y, targetYaw);
    rig.root.rotation.y += turnDiff * Math.min(1, dt * 11);

    if (dist > 2.6) {
      p.x += (dx / dist) * 5.8 * dt;
      p.z += (dz / dist) * 5.8 * dt;
      this.ally.animTime += dt * 12.2;
      const s = Math.sin(this.ally.animTime);
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, s * 0.65, 16, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -s * 0.65, 16, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -s * 0.55 - 0.16, 14, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, s * 0.48 - 0.2, 14, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.16, 10, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.16, 10, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.18, 12, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, s * 0.2, 12, dt);
      rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, Math.abs(Math.cos(this.ally.animTime)) * 0.1, 16, dt);
    } else {
      this.ally.animTime += dt * 3.2;
      this.ally.attackCooldown -= dt;
      const atkPhase = this.ally.attackCooldown > 0.72 ? (this.ally.attackCooldown - 0.72) / 0.33 : 0;
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.08, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.08, 10, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, atkPhase > 0 ? 0.22 : 0.05, 12, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, atkPhase > 0 ? 0.45 * atkPhase : 0, 14, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, atkPhase > 0 ? -1.45 : -0.3 + Math.sin(this.ally.animTime) * 0.08, 18, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.22 - Math.sin(this.ally.animTime) * 0.08, 12, dt);
      rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, Math.sin(this.ally.animTime) * 0.04, 12, dt);
      if (this.ally.attackCooldown <= 0) {
        this.ally.attackCooldown = 1.05;
        this.damageEnemy(target, 28, 'normal', 2.0);
      }
    }
  }

  private updateEnemies(rawDt: number, worldScale: number) {
    if (!this.playerRig) return;
    const playerPos = this.playerRig.root.position;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const ep = e.rig.root.position;
      const rig = e.rig;

      // Enemy CLOCK UP -> CLOCK OVER cycle for molted adult Worms & always-Cast-Off Riders!
      if (e.canClockUp && e.moltState === 'none' && !this.battleEnded) {
        const isWorm = e.kind === 'worm_salis' || e.kind === 'worm_cassis' || e.kind === 'worm_gryllus';
        const cuColor = isWorm ? 0x84cc16 : 0xf59e0b;

        if (e.inClockUp) {
          e.clockUpTimer -= rawDt;
          e.afterimageTimer += rawDt;
          if (e.afterimageTimer >= 0.095) {
            e.afterimageTimer = 0;
            this.spawnAfterimage(rig, cuColor, 0.34);
            this.spawnSparks(ep.x, 1.0, ep.z, cuColor, 1);
          }
          if (e.clockUpTimer <= 0) {
            e.inClockUp = false;
            e.clockUpCd = 7.5 + Math.random() * 4.0;
            e.stunTimer = Math.max(e.stunTimer, 0.25); // Brief Clock Over recovery window!
            this.spawnShockwave(ep.x, ep.z, 0x94a3b8, e.isBoss ? 9.5 : 6.2, 0.42);
            this.spawnDamageText(ep.x, 2.55, ep.z, 'CLOCK OVER', 'clock');
            if (!this.isClockUp) {
              soundEngine.playClockOver();
            }
            if (e.isBoss || !this.enemies.some((other) => other.inClockUp)) {
              this.showBanner(`${e.name} — CLOCK OVER`, 'Waktu lawan kembali berjalan normal.', 'cyan');
            }
          }
        } else {
          e.clockUpCd -= rawDt;
          const activeClockCount = this.enemies.filter((other) => other.inClockUp).length;
          const canTriggerNow = e.isBoss || activeClockCount < 1;
          if (e.clockUpCd <= 0 && canTriggerNow) {
            e.inClockUp = true;
            e.clockUpTimer = 4.0 + Math.random() * 1.4; // 4-5.4 seconds then automatic Clock Over!
            this.spawnShockwave(ep.x, ep.z, cuColor, e.isBoss ? 10.5 : 7.0, 0.5);
            this.spawnSparks(ep.x, 1.35, ep.z, cuColor, 12);
            this.spawnDamageText(ep.x, 2.55, ep.z, 'CLOCK UP!', 'clock');
            if (!this.isClockUp) {
              soundEngine.playClockUp();
            }
            this.showBanner(
              `${e.name} — CLOCK UP!`,
              isWorm ? 'Worm dewasa mempercepat waktu!' : 'Lawan ikut mempercepat waktu!',
              isWorm ? 'cyan' : 'gold',
            );
          }
        }
      }

      // Enemy's own time-dilation speed
      const enemyScale = e.inClockUp ? 1.16 : worldScale;
      const dt = rawDt * enemyScale;

      // Knockback velocity decays smoothly
      ep.x += e.knockVx * rawDt;
      ep.z += e.knockVz * rawDt;
      e.knockVx *= Math.exp(-9 * rawDt);
      e.knockVz *= Math.exp(-9 * rawDt);
      this.clampToArena(ep);

      // In-place Worm Molting Transformation (no camera switch — transforms right where it stands!)
      if (e.moltState !== 'none' && e.moltTargetKind) {
        // Still allow death cleanup if killed mid-molt
        if (e.hp <= 0) {
          if (e.moltAdultRig) {
            this.scene.remove(e.moltAdultRig.root);
            e.moltAdultRig = null;
          }
          this.spawnExplosion(ep.x, 1.3, ep.z, e.isBoss ? 0xf59e0b : 0x84cc16, e.isBoss ? 24 : 14);
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
          this.score += e.isBoss ? 1000 : 250;
          this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + (e.isBoss ? 30 : 14));
          continue;
        }

        // Keep Worm facing toward player smoothly as it transforms
        const mdx = playerPos.x - ep.x;
        const mdz = playerPos.z - ep.z;
        const mYaw = Math.atan2(mdx, mdz);
        rig.root.rotation.y += this.shortestAngleDiff(rig.root.rotation.y, mYaw) * Math.min(1, rawDt * 6);

        e.moltTimer -= rawDt;
        e.moltSparkTimer += rawDt;

        const accentHex =
          e.moltTargetKind === 'worm_gryllus'
            ? 0xf59e0b
            : e.moltTargetKind === 'worm_cassis'
              ? 0x38bdf8
              : 0xa3e635;

        if (e.moltState === 'waiting') {
          // Brief tense crouch in Pupa form before breaking carapace
          e.animTime += rawDt * 3.5;
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.24, 10, rawDt);
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.55, 10, rawDt);
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.55, 10, rawDt);
          rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, -0.1, 10, rawDt);

          if (e.moltTimer <= 0) {
            e.moltState = 'shaking';
            e.moltTimer = 0.52;
            soundEngine.playWormMolt();
            this.spawnShockwave(ep.x, ep.z, 0x84cc16, e.isBoss ? 5.6 : 3.6, 0.42);
            if (e.isBoss) {
              this.showBanner('MOLTING!', `${e.name} melepaskan cangkang!`, 'gold');
            }
          }
          continue;
        }

        if (e.moltState === 'shaking') {
          // Intense shell tremor right on the spot!
          const prog = 1 - Math.max(0, e.moltTimer) / 0.52;
          const tremor = Math.sin(prog * 58) * (0.04 + prog * 0.08);
          rig.bodyPivot.position.x = tremor;
          rig.bodyPivot.position.y = -0.12 + prog * 0.16;
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.22 - prog * 0.18, 16, rawDt);
          rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.45 - prog * 0.55, 14, rawDt);
          rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.45 + prog * 0.55, 14, rawDt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.35, 14, rawDt);

          if (e.moltSparkTimer >= 0.09) {
            e.moltSparkTimer = 0;
            this.spawnSparks(ep.x, 1.1 + Math.random() * 0.7, ep.z, 0x84cc16, 4);
          }

          if (e.moltTimer <= 0) {
            // Spawn the adult Worm right where the Pupa stands and cross-fade!
            const adultRig = buildWormModel(e.moltTargetKind);
            adultRig.root.position.copy(ep);
            adultRig.root.rotation.y = rig.root.rotation.y;
            adultRig.root.scale.setScalar(0.86);
            setRigOpacity(adultRig, 0);
            this.scene.add(adultRig.root);
            e.moltAdultRig = adultRig;
            e.moltState = 'splitting';
            e.moltTimer = 0.95;
            this.spawnShockwave(ep.x, ep.z, accentHex, e.isBoss ? 7.2 : 4.8, 0.5);
            this.spawnSparks(ep.x, 1.35, ep.z, 0x84cc16, 12);
          }
          continue;
        }

        if (e.moltState === 'splitting') {
          const u = 1 - Math.max(0, e.moltTimer) / 0.95;
          const smooth = u * u * (3 - 2 * u);

          // Shedding green Pupa shell expands & fades out in place
          rig.bodyPivot.position.x = 0;
          rig.root.scale.setScalar(1 + smooth * 0.28);
          rig.leftArm.rotation.z = -0.95 - smooth * 0.35;
          rig.rightArm.rotation.z = 0.95 + smooth * 0.35;
          setRigOpacity(rig, 1 - smooth);

          // Adult Worm emerges & fades in at exact same position & facing
          const adultRig = e.moltAdultRig;
          if (adultRig) {
            adultRig.root.position.copy(ep);
            adultRig.root.rotation.y = rig.root.rotation.y;
            const popScale = 0.86 + smooth * 0.14 + Math.sin(u * Math.PI) * 0.06;
            adultRig.root.scale.setScalar(popScale);
            adultRig.torso.rotation.x = THREE.MathUtils.damp(adultRig.torso.rotation.x, -0.25 * (1 - u), 14, rawDt);
            adultRig.leftArm.rotation.z = THREE.MathUtils.damp(adultRig.leftArm.rotation.z, -0.65 * (1 - u) - 0.18, 12, rawDt);
            adultRig.rightArm.rotation.z = THREE.MathUtils.damp(adultRig.rightArm.rotation.z, 0.65 * (1 - u) + 0.18, 12, rawDt);
            adultRig.head.rotation.x = THREE.MathUtils.damp(adultRig.head.rotation.x, -0.2 * (1 - u), 12, rawDt);
            setRigOpacity(adultRig, smooth);
          }

          if (e.moltSparkTimer >= 0.08) {
            e.moltSparkTimer = 0;
            this.spawnSparks(ep.x, 0.9 + u * 1.1, ep.z, u > 0.5 ? accentHex : 0x84cc16, 5);
          }

          if (e.moltTimer <= 0) {
            // Complete molt: discard shed shell, keep adult Worm right where it stood!
            this.scene.remove(rig.root);
            if (adultRig) {
              adultRig.root.scale.setScalar(1);
              setRigOpacity(adultRig, 1);
              e.rig = adultRig;
            }
            e.moltAdultRig = null;
            e.moltState = 'none';
            e.attackCooldown = 0.65;
            e.clockUpCd = 2.0 + Math.random() * 1.6; // Molted adult Worm triggers Clock Up soon after transforming!
            this.spawnShockwave(ep.x, ep.z, accentHex, e.isBoss ? 8.2 : 5.2, 0.45);
            this.spawnSparks(ep.x, 1.35, ep.z, accentHex, 14);
          }
          continue;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        const recoil = Math.min(1, e.stunTimer * 3.5);
        rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.34 * recoil, 18, rawDt);
        rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, Math.sin(e.id * 2 + e.stunTimer * 18) * 0.12, 16, rawDt);
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.75 * recoil, 16, rawDt);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.55 * recoil, 16, rawDt);
        rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.25 * recoil, 16, rawDt);
        continue;
      }

      const dx = playerPos.x - ep.x;
      const dz = playerPos.z - ep.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;

      // Smooth damped facing toward player (never snaps!)
      const targetYaw = Math.atan2(dx, dz);
      const turnDiff = this.shortestAngleDiff(rig.root.rotation.y, targetYaw);
      rig.root.rotation.y += turnDiff * Math.min(1, dt * 9.5);

      if (e.isTelegraphing) {
        e.telegraphTimer -= dt;
        const windUp = Math.sin(Math.min(1, (0.65 - e.telegraphTimer) / 0.65) * Math.PI);
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.8 * windUp - 0.3, 18, rawDt);
        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -1.35 * windUp - 0.2, 18, rawDt);
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.28, 14, rawDt);
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.28, 14, rawDt);
        rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.26, 16, rawDt);
        rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, -0.28, 16, rawDt);
        rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0.14 * windUp, 14, rawDt);
        if (e.telegraphTimer <= 0) {
          e.isTelegraphing = false;
          e.attackCooldown = e.isBoss ? 1.55 : 2.1;
          rig.rightArm.rotation.x = 0.65;
          rig.torso.rotation.x = 0.42;
          rig.torso.rotation.y = 0.42;
          // Hit check against player
          if (dist <= (e.isBoss ? 3.5 : 2.9)) {
            this.damagePlayer(e.damage, e.name);
          }
        }
      } else {
        e.attackCooldown -= dt;
        if (dist > (e.isBoss ? 2.75 : 2.35)) {
          ep.x += nx * e.speed * dt;
          ep.z += nz * e.speed * dt;
          e.animTime += dt * (9.5 + e.speed * 0.65);
          const s = Math.sin(e.animTime);
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, s * 0.62, 15, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -s * 0.62, 15, dt);
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -s * 0.52 - 0.18, 14, dt);
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, s * 0.48 - 0.18, 14, dt);
          rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.18, 10, dt);
          rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.18, 10, dt);
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.15, 10, dt);
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, s * 0.18, 12, dt);
          rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, THREE.MathUtils.clamp(-turnDiff * 0.25, -0.15, 0.15), 10, dt);
          rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, -s * 0.12, 10, dt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.06, 10, dt);
          rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, Math.abs(Math.cos(e.animTime)) * 0.11, 16, dt);
        } else {
          // Smooth breathing idle crouch while closing/waiting to strike
          e.animTime += dt * 3.0;
          const b = Math.sin(e.animTime);
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.05, 10, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0.05, 10, dt);
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.35 + b * 0.08, 10, dt);
          rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.45 - b * 0.08, 10, dt);
          rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, 0.08 + b * 0.03, 10, dt);
          rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, Math.sin(e.animTime * 0.7) * 0.1, 8, dt);
          rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, 0, 10, dt);
          rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, b * 0.045, 10, dt);
          if (e.attackCooldown <= 0) {
            e.isTelegraphing = true;
            e.telegraphTimer = e.isBoss ? 0.52 : 0.65;
            // Subtle crimson ring flash telegraph so player can Perfect Dodge!
            this.spawnShockwave(ep.x, ep.z, 0xef4444, 3.2, 0.36);
          }
        }
      }

      // Remove dead enemy
      if (e.hp <= 0) {
        this.spawnExplosion(ep.x, 1.3, ep.z, e.isBoss ? 0xf59e0b : 0xef4444, e.isBoss ? 24 : 14);
        this.scene.remove(e.rig.root);
        this.enemies.splice(i, 1);
        if (e.inClockUp && !this.isClockUp && !this.enemies.some((other) => other.inClockUp)) {
          soundEngine.playClockOver();
        }
        this.score += e.isBoss ? 1000 : 250;
        this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + (e.isBoss ? 30 : 14));
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    dmg: number,
    kind: FloatingDamage['kind'],
    knockback: number,
  ) {
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.stunTimer = Math.max(enemy.stunTimer, kind === 'kick' ? 0.65 : 0.14);
    enemy.isTelegraphing = false;

    this.comboCount++;
    if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
    this.comboResetTimer = 3.2;
    this.score += dmg;

    if (this.playerRig) {
      const dx = enemy.rig.root.position.x - this.playerRig.root.position.x;
      const dz = enemy.rig.root.position.z - this.playerRig.root.position.z;
      const len = Math.hypot(dx, dz) || 1;
      enemy.knockVx = (dx / len) * knockback;
      enemy.knockVz = (dz / len) * knockback;
    }

    soundEngine.playHit(kind === 'kick' || kind === 'crit', this.isClockUp);
    this.spawnSparks(
      enemy.rig.root.position.x,
      1.35,
      enemy.rig.root.position.z,
      kind === 'clock' ? this.clockAura.colorNum : kind === 'kick' ? 0xf59e0b : 0xf87171,
      kind === 'kick' ? 14 : 6,
    );
    this.spawnDamageText(enemy.rig.root.position.x, 2.35, enemy.rig.root.position.z, `${dmg}`, kind);
  }

  private damagePlayer(amount: number, _attackerName: string) {
    if (this.invulnTimer > 0 || this.battleEnded) return;
    if (this.isGuarding) {
      const blockedDmg = Math.max(2, Math.round(amount * 0.25));
      this.playerHp = Math.max(1, this.playerHp - blockedDmg);
      this.clockEnergy = Math.min(this.maxClockEnergy, this.clockEnergy + 14);
      this.invulnTimer = 0.28;
      soundEngine.playPerfectDodge();
      if (this.playerRig) {
        const pp = this.playerRig.root.position;
        this.spawnSparks(pp.x, 1.4 + this.playerY, pp.z, 0x38bdf8, 8);
        this.spawnShockwave(pp.x, pp.z, 0x38bdf8, 3.2, 0.28);
        this.spawnDamageText(pp.x, 2.5 + this.playerY, pp.z, `TANGKIS -${blockedDmg}`, 'guard');
      }
      return;
    }

    const reduced = this.isMasked ? Math.round(amount * 0.7) : this.isHyper ? Math.round(amount * 0.65) : amount;
    this.playerHp = Math.max(0, this.playerHp - reduced);
    this.invulnTimer = 0.42;
    this.flashTone = 'crimson';
    this.flashTimer = 0.22;
    this.triggerShake(0.22, 0.26);
    soundEngine.playHit(true, false);

    if (this.playerRig) {
      this.spawnDamageText(
        this.playerRig.root.position.x,
        2.45 + this.playerY,
        this.playerRig.root.position.z,
        `-${reduced}`,
        'enemy',
      );
    }

    if (this.playerHp <= 0) {
      this.finishBattle(false);
    }
  }

  private finishBattle(victory: boolean) {
    if (this.battleEnded) return;
    this.battleEnded = true;
    this.isClockUp = false;
    if (victory) {
      soundEngine.playVictory();
    } else {
      soundEngine.playDefeat();
    }
    const hpPct = Math.round((this.playerHp / this.playerMaxHp) * 100);
    const stars: 1 | 2 | 3 = victory ? (hpPct >= 65 ? 3 : hpPct >= 35 ? 2 : 1) : 1;

    this.callbacks.onBattleEnd({
      victory,
      mode: this.mode,
      chapterId: this.currentChapterId,
      arenaPresetName: this.arenaPresetName,
      elapsedSec: Math.round(this.elapsedSec),
      maxCombo: this.maxCombo,
      clockUpUses: this.clockUpUses,
      score: this.score,
      hpRemainingPct: hpPct,
      stars,
    });
    this.emitHud();
  }

  // ----- FX HELPERS -----
  private spawnAfterimage(rig: CharacterRig, colorHex: number, opacity: number) {
    const ghost = spawnAfterimageFromRig(rig, colorHex, opacity);
    this.scene.add(ghost);
    this.afterimages.push({ group: ghost, life: 0.28, maxLife: 0.28 });
  }

  private updateAfterimages(dt: number) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life -= dt;
      const ratio = Math.max(0, a.life / a.maxLife);
      a.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mat = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = ratio * 0.42;
        }
      });
      if (a.life <= 0) {
        this.scene.remove(a.group);
        this.afterimages.splice(i, 1);
      }
    }
  }

  private spawnShockwave(x: number, z: number, colorHex: number, maxScale: number, duration: number) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.14, z);
    mesh.scale.setScalar(0.3);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, life: duration, maxLife: duration, maxScale });
  }

  private updateShockwaves(dt: number) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      const p = 1 - Math.max(0, s.life / s.maxLife);
      const scale = 0.35 + (s.maxScale - 0.35) * (1 - Math.pow(1 - p, 2));
      s.mesh.scale.setScalar(scale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.82);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: number, count: number) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 6;
      this.particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 3 + Math.random() * 5,
        vz: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        gravity: 14,
        rotSpeed: 10,
      });
    }
  }

  private spawnExplosion(x: number, y: number, z: number, colorHex: number, count: number) {
    this.spawnShockwave(x, z, colorHex, 6.4, 0.5);
    this.spawnSparks(x, y, z, colorHex, count);
    this.spawnSparks(x, y, z, 0xfef08a, Math.floor(count * 0.5));
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.08, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += pt.rotSpeed * dt;
      pt.mesh.rotation.y += pt.rotSpeed * dt;
      const scale = Math.max(0.05, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(scale);
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private spawnDamageText(
    wx: number,
    wy: number,
    wz: number,
    text: string,
    kind: FloatingDamage['kind'],
  ) {
    _v1.set(wx, wy, wz);
    _v1.project(this.camera);
    const sx = (_v1.x * 0.5 + 0.5) * 100;
    const sy = (-_v1.y * 0.5 + 0.5) * 100;
    if (sx < 2 || sx > 98 || sy < 2 || sy > 95) return;
    this.floatingDamages.push({
      id: this.nextId++,
      x: sx + (Math.random() - 0.5) * 3,
      y: sy,
      text,
      kind,
      ttl: 0.85,
    });
    if (this.floatingDamages.length > 14) {
      this.floatingDamages.shift();
    }
  }

  private showBanner(title: string, subtitle: string, tone: CombatBanner['tone']) {
    this.activeBanner = { id: this.nextId++, title, subtitle, tone, ttl: 1.5 };
  }

  private triggerShake(duration: number, magnitude: number) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMag = Math.max(this.shakeMag, magnitude);
  }

  private updateVictoryPose(dt: number) {
    const rig = this.playerRig;
    if (!rig) return;
    const p = rig.root.position;
    this.playerY = THREE.MathUtils.damp(this.playerY, 0, 12, dt);

    // Upright grounded heroic stance
    rig.bodyPivot.position.x = THREE.MathUtils.damp(rig.bodyPivot.position.x, 0, 12, dt);
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0, 12, dt);
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0, 12, dt);
    rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, 0, 12, dt);
    rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, 0, 12, dt);
    const bs = rig.baseScale;
    rig.bodyPivot.scale.set(bs, bs, bs);

    // Wide heroic leg stance
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.14, 10, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.18, 10, dt);

    if (this.riderId === 'gatack') {
      // Gatack Double-Arm / Sky Fist Triumph Pose
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -2.95, 11, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.22, 11, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.95, 10, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.55, 10, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.1, 10, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, -0.22, 10, dt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.18, 10, dt);
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, 0.16, 10, dt);
    } else if (this.riderId === 'thebee') {
      // TheBee Disciplined Harmony Stinger Sky Salute
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -2.55, 11, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.1, 11, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0.45, 10, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.18, 10, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.06, 10, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0.2, 10, dt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.1, 10, dt);
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, -0.12, 10, dt);
    } else if (this.riderId === 'dark_kabuto') {
      // Dark Kabuto Sky Point with sharp tilt
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -3.02, 11, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.1, 11, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.52, 10, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.36, 10, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.08, 10, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, -0.26, 10, dt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.15, 10, dt);
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, 0.2, 10, dt);
    } else {
      // Iconic Tendou Souji / Kamen Rider Kabuto: Right index finger pointing straight to the heavens!
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -3.06, 12, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.08, 12, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0.26, 10, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.44, 10, dt);
      rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, -0.1, 10, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, -0.16, 10, dt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.24, 10, dt);
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, 0.14, 10, dt);
    }

    if (rig.hyperWings && this.isHyper) {
      rig.hyperWings.rotation.x = Math.sin(performance.now() * 0.008) * 0.08;
    }

    // Also pose Gatack Ally gracefully beside the player when fighting together!
    if (this.ally) {
      const aRig = this.ally.rig;
      const sideX = Math.cos(rig.root.rotation.y) * 1.55;
      const sideZ = -Math.sin(rig.root.rotation.y) * 1.55;
      aRig.root.position.x = THREE.MathUtils.damp(aRig.root.position.x, p.x + sideX, 6, dt);
      aRig.root.position.z = THREE.MathUtils.damp(aRig.root.position.z, p.z + sideZ, 6, dt);
      const diff = this.shortestAngleDiff(aRig.root.rotation.y, rig.root.rotation.y);
      aRig.root.rotation.y += diff * Math.min(1, dt * 7);
      aRig.bodyPivot.position.y = THREE.MathUtils.damp(aRig.bodyPivot.position.y, 0, 10, dt);
      aRig.rightArm.rotation.x = THREE.MathUtils.damp(aRig.rightArm.rotation.x, -2.75, 10, dt);
      aRig.rightArm.rotation.z = THREE.MathUtils.damp(aRig.rightArm.rotation.z, 0.25, 10, dt);
      aRig.leftArm.rotation.x = THREE.MathUtils.damp(aRig.leftArm.rotation.x, -0.45, 10, dt);
      aRig.leftArm.rotation.z = THREE.MathUtils.damp(aRig.leftArm.rotation.z, -0.35, 10, dt);
      aRig.torso.rotation.x = THREE.MathUtils.damp(aRig.torso.rotation.x, -0.08, 10, dt);
      aRig.head.rotation.x = THREE.MathUtils.damp(aRig.head.rotation.x, -0.18, 10, dt);
    }

    if (this.victorySparkTimer >= 0.14) {
      this.victorySparkTimer = 0;
      const sparkColor =
        this.riderId === 'gatack'
          ? 0x38bdf8
          : this.riderId === 'dark_kabuto'
            ? 0xa78bfa
            : 0xfde047;
      this.spawnSparks(
        p.x + (Math.random() - 0.5) * 1.4,
        0.5 + Math.random() * 1.9,
        p.z + (Math.random() - 0.5) * 1.4,
        sparkColor,
        2,
      );
    }
  }

  private updateVictoryCamera(dt: number) {
    const rig = this.playerRig;
    if (!rig) return;
    const p = rig.root.position;
    const facing = rig.root.rotation.y;

    if (this.victoryPhase === 'slowmo') {
      // Dramatic low-angle side sweep during slow-motion finish
      const u = 1 - Math.max(0, this.victoryTimer) / 1.35;
      const orbitAngle = facing + Math.PI * 0.65 - u * Math.PI * 0.42;
      const dist = 4.6 - u * 0.55;
      const height = 1.65 - u * 0.42;
      if (Math.abs(this.camera.fov - 46) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 7, dt);
        this.camera.updateProjectionMatrix();
      }
      _v2.set(p.x + Math.sin(orbitAngle) * dist, Math.max(0.95, this.playerY + height), p.z + Math.cos(orbitAngle) * dist);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v2.x, 8, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v2.y, 8, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v2.z, 8, dt);
      this.camera.lookAt(p.x, this.playerY + 1.48, p.z);
      return;
    }

    // Iconic low-angle three-quarter hero push-in looking up at the sky-pointing Rider!
    const u = 1 - Math.max(0, this.victoryTimer) / 2.85;
    const angle = facing + 0.36 - u * 0.62;
    const dist = (this.ally ? 5.1 : 3.95) - u * 0.45;
    const height = 1.12 + u * 0.25;
    if (Math.abs(this.camera.fov - 41) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 41, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    let centerX = p.x;
    let centerZ = p.z;
    if (this.ally) {
      centerX = (p.x + this.ally.rig.root.position.x) * 0.5;
      centerZ = (p.z + this.ally.rig.root.position.z) * 0.5;
    }

    _v2.set(centerX + Math.sin(angle) * dist, height, centerZ + Math.cos(angle) * dist);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v2.x, 6.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v2.y, 6.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v2.z, 6.5, dt);
    this.camera.lookAt(centerX, 1.88, centerZ);
  }

  private updateCamera(dt: number) {
    if (!this.playerRig) return;
    const p = this.playerRig.root.position;
    const rig = this.playerRig;

    if (this.camManualTimer > 0) {
      this.camManualTimer -= dt;
    }

    // Soft-lock camera behind player looking forward toward nearest enemy!
    if (!this.camDragActive && this.camManualTimer <= 0) {
      const nearest = this.findNearestEnemy(26);
      if (nearest) {
        const targetYaw = Math.atan2(
          nearest.rig.root.position.x - p.x,
          nearest.rig.root.position.z - p.z,
        );
        const diff = this.shortestAngleDiff(this.camYaw, targetYaw);
        this.camYaw += diff * Math.min(1, dt * (this.isExecutingKick ? 7.5 : 3.2));
      } else {
        // Follow player back gently when roaming
        const diff = this.shortestAngleDiff(this.camYaw, rig.root.rotation.y);
        this.camYaw += diff * Math.min(1, dt * 1.4);
      }
    }

    const isCloseZoom = this.isBeltOpen || (this.isExecutingKick && this.riderKickMode === 'close') || this.isChargingKick;
    const isFarDive = this.isExecutingKick && this.riderKickMode === 'far';
    const targetFov = isCloseZoom ? 44 : isFarDive ? 60 : this.isClockUp ? 60 : 52;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Behind-the-character third-person chase offset (NOT overhead!)
    const dist = isCloseZoom ? 5.1 : isFarDive ? 8.4 : this.isClockUp ? 7.8 : 6.9;
    const height = isCloseZoom ? 2.35 : isFarDive ? 3.9 : 3.05;
    const fwdX = Math.sin(this.camYaw);
    const fwdZ = Math.cos(this.camYaw);

    _v2.set(
      p.x - fwdX * dist,
      Math.max(1.4, this.playerY + height),
      p.z - fwdZ * dist,
    );
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v2.x, 7.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v2.y, 7.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v2.z, 7.5, dt);

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeMag;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeMag * 0.65;
    }

    // Look past the character's shoulder straight toward the battle ahead
    const nearestLook = this.findNearestEnemy(20);
    let lookX = p.x + fwdX * 4.5;
    let lookY = this.playerY + 1.55;
    let lookZ = p.z + fwdZ * 4.5;
    if (nearestLook) {
      lookX = THREE.MathUtils.lerp(lookX, nearestLook.rig.root.position.x, 0.35);
      lookZ = THREE.MathUtils.lerp(lookZ, nearestLook.rig.root.position.z, 0.35);
    }
    this.camera.lookAt(lookX, lookY, lookZ);
  }

  private dist2D(a: THREE.Vector3, b: THREE.Vector3): number {
    return Math.hypot(a.x - b.x, a.z - b.z);
  }

  private findNearestEnemy(maxDist: number): EnemyEntity | null {
    if (!this.playerRig) return null;
    let best: EnemyEntity | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      const d = this.dist2D(this.playerRig.root.position, e.rig.root.position);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private findNearestEnemyFrom(pos: THREE.Vector3): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      const d = this.dist2D(pos, e.rig.root.position);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private clampToArena(pos: THREE.Vector3) {
    const d = Math.hypot(pos.x, pos.z);
    if (d > this.playableRadius) {
      const k = this.playableRadius / d;
      pos.x *= k;
      pos.z *= k;
    }
  }

  private emitHud() {
    const boss = this.enemies.find((e) => e.isBoss) || null;
    const cuEnemy = this.enemies.find((e) => e.inClockUp) || null;
    const currentWave = this.waves[this.waveIndex];
    const formLabel =
      this.riderId === 'thebee'
        ? 'TheBee Rider Form'
        : this.riderId === 'dark_kabuto'
          ? 'Dark Kabuto Form'
          : this.riderId === 'gatack'
            ? this.isMasked
              ? 'Gatack Masked Form'
              : 'Gatack Rider Form'
            : this.isHyper
              ? 'Kabuto Hyper Form'
              : this.isMasked
                ? 'Kabuto Masked Form'
                : 'Kabuto Rider Form';

    const nearest = this.findNearestEnemy(22);
    const targetDist =
      nearest && this.playerRig
        ? Number(this.dist2D(this.playerRig.root.position, nearest.rig.root.position).toFixed(1))
        : 0;

    this.callbacks.onHudUpdate({
      hp: Math.round(this.playerHp),
      maxHp: this.playerMaxHp,
      clockEnergy: Math.round(this.clockEnergy),
      maxClockEnergy: this.maxClockEnergy,
      isClockUp: this.isClockUp,
      clockAuraHex: this.clockAura.hex,
      enemyClockUpActive: Boolean(cuEnemy),
      enemyClockUpName: cuEnemy ? cuEnemy.name : '',
      isMasked: this.isMasked,
      isHyper: this.isHyper,
      hyperUnlocked: this.hyperUnlocked,
      riderId: this.riderId,
      formLabel,
      comboCount: this.comboCount,
      maxCombo: this.maxCombo,
      score: this.score,
      elapsedSec: Math.round(this.elapsedSec),
      clockUpUses: this.clockUpUses,
      waveIndex: this.waveIndex,
      waveTotal: this.waves.length,
      waveTitle: currentWave ? currentWave.title : '',
      enemiesRemaining: this.enemies.length,
      bossName: boss ? boss.name : '',
      bossHp: boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      bossClockUpReady: Boolean(boss && boss.canClockUp),
      kickCooldown: this.kickCd,
      kickMaxCd: this.kickMaxCd,
      isAirborne: this.playerY > 0.2,
      isGuarding: this.isGuarding,
      skill1Cooldown: this.skill1Cd,
      skill1MaxCd: this.skill1MaxCd,
      riderKickCooldown: this.riderKickCd,
      riderKickMaxCd: this.riderKickMaxCd,
      dashCooldown: this.dashCd,
      dashMaxCd: this.dashMaxCd,
      hyperCooldown: this.hyperCd,
      hyperMaxCd: this.hyperMaxCd,
      riderKickStep: this.riderKickStep,
      isChargingKick: this.isChargingKick,
      riderKickMode: this.riderKickMode,
      isBeltOpen: this.isBeltOpen,
      beltStep: this.beltStep,
      targetDist,
      clockKickCombo: this.clockKickCombo,
      isPaused: this.paused,
      isVictoryCinematic: this.victoryPhase !== 'none',
      victoryPhase: this.victoryPhase,
      floatingDamages: this.floatingDamages.map(({ ttl: _ttl, ...rest }) => rest),
      activeBanner: this.activeBanner
        ? {
            id: this.activeBanner.id,
            title: this.activeBanner.title,
            subtitle: this.activeBanner.subtitle,
            tone: this.activeBanner.tone,
          }
        : null,
      flashTone: this.flashTone,
      allyHpPct: this.ally ? Math.round((this.ally.hp / this.ally.maxHp) * 100) : null,
      allyName: this.ally ? this.ally.name : '',
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCamPointerDown);
    window.removeEventListener('pointermove', this.handleCamPointerMove);
    window.removeEventListener('pointerup', this.handleCamPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.clearEntities();
    this.sparkGeo.dispose();
    this.shardGeo.dispose();
    this.ringGeo.dispose();
    if (this.builtArena) {
      this.builtArena.disposables.forEach((d) => d.dispose());
    }
    soundEngine.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
