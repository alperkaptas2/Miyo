import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { curriculumRepository, LEVEL_DEFINITIONS } from '../data/CurriculumRepository';
import { buildMeasurePlaybackEvents } from '../data/timeSignatureBank';
import {
  buildWrongChoiceExplanation,
  buildWrongDictationExplanation,
  buildWrongMultiNoteExplanation,
  buildWrongRhythmExplanation,
} from '../data/wrongAnswerExplainer';
import {
  ClefType,
  diatonicStepToMidi,
  EarQuestion,
  ExerciseMode,
  getClefDisplayName,
  isBlackKey,
  LevelId,
  midiToSolfege,
  midiToStaffPosition,
  MiyoMood,
  SkillCategory,
  StaffAccidental,
} from '../types/music';
import {
  createAccidentalCanvasTexture,
  createBadgeCanvasTexture,
  createChoicePadTexture,
  createClefCanvasTexture,
  createEaselHeaderTexture,
  MiyoSpeechBubbleTexture,
} from './miyoCanvasTexture';
import { MRAcousticFX } from './mrAcousticFX';
import { MRCelebrationFX } from './mrCelebrationFX';
import { MRConservatoryStage } from './mrConservatoryStage';
import { MRHologramRhythmPanel } from './mrHologramRhythmCanvas';
import {
  createHumanHandSharedAssets,
  MRHumanHandSharedAssets,
  MRHumanHandVisual,
} from './mrHumanHand';
import { MiyoCat3D } from './mrMiyoCat3D';
import {
  MR_EXERCISE_CATALOG,
  MR_MAX_STAFF_STEP,
  MR_MIN_STAFF_STEP,
  MR_STAFF_STEPS,
  MRExerciseId,
  MRNotePaletteItem,
  MRSceneStateSnapshot,
} from './mrMusicData';

type SpatialButtonAction = 'menu' | 'mode' | 'listen' | 'slow' | 'check' | 'clear' | 'next';

export interface MRProgressionCallbacks {
  initialUnlockedLevel: LevelId;
  onRecordAttempt?: (
    levelId: LevelId,
    category: SkillCategory,
    isCorrect: boolean,
    mode: ExerciseMode
  ) => void;
  onRecordExamComplete?: (
    levelId: LevelId,
    score: number,
    total: number
  ) => { passed: boolean; newlyUnlockedLevel: LevelId | null };
}

interface PokableTarget {
  id: string;
  mesh: THREE.Mesh;
  visualGroup: THREE.Object3D;
  restLocalY: number;
  kind: 'action' | 'menu_item' | 'choice' | 'piano_key' | 'drum_pad' | 'drum_start' | 'miyo';
  payload: unknown;
  cooldownMs: number;
  lastTriggeredAt: number;
}

interface HandTrackerState {
  hand: THREE.XRHandSpace;
  pinching: boolean;
  cursorMesh: THREE.Mesh;
  cursorMat: THREE.MeshBasicMaterial;
  humanHand: MRHumanHandVisual;
  heldNote: DraggedNoteState | null;
  activePokeId: string | null;
}

interface DraggedNoteState {
  source: 'mouse' | 'hand0' | 'hand1' | 'ctrl0' | 'ctrl1';
  paletteItem: MRNotePaletteItem;
  mesh: THREE.Group;
  snappedSlot: number | null;
  snappedStep: number | null;
  lastPreviewStep: number | null;
}

interface PlacedNoteVisual {
  slotIndex: number;
  diatonicStep: number;
  midi: number;
  locked: boolean;
  group: THREE.Group;
  headMat: THREE.MeshPhysicalMaterial;
}

interface PianoKeyEntry {
  midi: number;
  isBlack: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
  restY: number;
}

interface ChoicePadVisual {
  optionId: string;
  group: THREE.Group;
  faceMat: THREE.MeshBasicMaterial;
  label: string;
  sublabel?: string;
  badge?: string;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _dragPlane = new THREE.Plane();
const _planeNormal = new THREE.Vector3();
const _planePoint = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _box3 = new THREE.Box3();
const _invMat4 = new THREE.Matrix4();

// Staff geometry constants (comfortable Quest 3S tabletop scale in meters)
const STAFF_WIDTH = 0.48;
const STAFF_LINE_STEP_Y = 0.0128; // distance between adjacent diatonic steps
const STAFF_BOTTOM_LINE_Y = -0.046; // Line 1 (Treble: E4=0, Bass: G2=0)
const STAFF_SLOT_X = [-0.085, -0.015, 0.055, 0.125];

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class MiyoMRScene {
  private readonly container: HTMLElement;
  private readonly onStateChange: (snapshot: MRSceneStateSnapshot) => void;
  private readonly isSoftwareGl: boolean;
  private readonly maxAniso: number;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly clock = new THREE.Clock();

  // Virtual preview room elements (hidden during real Quest 3S passthrough AR)
  private readonly virtualEnvGroup = new THREE.Group();
  private virtualTableHitMesh!: THREE.Mesh;

  // Anchored Tabletop Stage (Miyo + Easel + Menu + Active Workbench + 3D Fireworks)
  private readonly stageRoot = new THREE.Group();
  private readonly stageTargetPos = new THREE.Vector3(0, 0, 0);
  private readonly stageTargetQuat = new THREE.Quaternion();
  private readonly celebrationFX: MRCelebrationFX;
  private conservatoryStage!: MRConservatoryStage;
  private acousticFX!: MRAcousticFX;
  private hologramRhythm!: MRHologramRhythmPanel;
  private stageAtmosphere: 'concert' | 'passthrough' = 'concert';

  // Staff Easel & Dual Clef
  private readonly staffFrame = new THREE.Group();
  private readonly pitchStaffElementsGroup = new THREE.Group();
  private readonly placedNotesGroup = new THREE.Group();
  private readonly displayNotesGroup = new THREE.Group();
  private readonly slotGuideMeshes: THREE.Mesh[] = [];
  private clefPlaneMat!: THREE.MeshBasicMaterial;
  private trebleClefTex!: THREE.CanvasTexture;
  private altoClefTex!: THREE.CanvasTexture;
  private tenorClefTex!: THREE.CanvasTexture;
  private bassClefTex!: THREE.CanvasTexture;
  private accTextures!: Record<'sharp' | 'flat' | 'natural', THREE.CanvasTexture>;
  private headerBannerMat!: THREE.MeshBasicMaterial;
  private currentHeaderTex: THREE.CanvasTexture | null = null;
  private rhythmPlaybackHitIndex = 0;

  // Ghost snap preview for grab-and-drop notes
  private ghostNoteGroup!: THREE.Group;
  private ghostLedgerMesh!: THREE.Mesh;
  private ghostBadgeMesh!: THREE.Mesh;
  private ghostBadgeMat!: THREE.MeshBasicMaterial;
  private lastGhostLabel = '';

  // Full 3D Animated Scottish Fold Miyo Sculpture & live 3D speech bubble
  private readonly miyoGroup = new THREE.Group();
  private miyoCat3D!: MiyoCat3D;
  private speechBubbleTexture!: MiyoSpeechBubbleTexture;
  private speechBubbleMesh!: THREE.Mesh;
  private miyoHitMesh!: THREE.Mesh;
  private speechScale = 1;
  private speechBounceVel = 0;

  // 3D Spatial Exercise Selector Panel (all 9 levels + Serbest)
  private readonly exerciseMenuGroup = new THREE.Group();
  private readonly menuTileVisuals = new Map<
    MRExerciseId,
    { faceMat: THREE.MeshBasicMaterial; entry: (typeof MR_EXERCISE_CATALOG)[number] }
  >();
  private isMenuOpen = false;

  // Dynamic Foreground Workbenches (auto-switched per exercise kind)
  private readonly choiceDeckGroup = new THREE.Group();
  private readonly pianoDeckGroup = new THREE.Group();
  private readonly noteTrayGroup = new THREE.Group();
  private readonly rhythmDeckGroup = new THREE.Group();

  // Dynamic choice pads (Levels 1, 2, 3, 4, 6, 7)
  private choicePadVisuals: ChoicePadVisual[] = [];
  private dynamicChoiceTextures: THREE.Texture[] = [];

  // Interactive 3D Piano Keys (Level 5: Çoklu Ses)
  private readonly pianoKeys: PianoKeyEntry[] = [];
  private selectedPianoMidis: number[] = [];

  // Interactive 3D Note Tray (Level 8: Ezgi Diktesi & Serbest Dizek)
  private readonly trayNoteHitMeshes: THREE.Mesh[] = [];
  private readonly trayNoteGroups: THREE.Group[] = [];
  private readonly placedNoteVisuals: Array<PlacedNoteVisual | null> = [null, null, null, null];
  private placedSteps: Array<number | null> = [null, null, null, null];

  // Interactive 3D Rhythm Drum Pad (Level 9: Ritim Tekrarı)
  private drumHeadMesh!: THREE.Mesh;
  private drumRimMat!: THREE.MeshStandardMaterial;
  private drumStatusMat!: THREE.MeshBasicMaterial;
  private currentDrumStatusTex: THREE.CanvasTexture | null = null;
  private rhythmPhase: 'idle' | 'countin' | 'recording' = 'idle';
  private rhythmRecordStartMs = 0;
  private rhythmRecordedBeats: number[] = [];
  private rhythmTimers: number[] = [];
  private drumPulse = 0;

  // Pokable 3D targets registry (index-finger touch + mouse click + controller trigger)
  private staticPokables: PokableTarget[] = [];
  private dynamicPokables: PokableTarget[] = [];

  // Table placement reticle
  private readonly reticleGroup = new THREE.Group();
  private reticleHasHit = false;

  // WebXR & Bare-Hand Tracking state
  private xrSession: XRSession | null = null;
  private hitTestSource: XRHitTestSource | null = null;
  private hitTestSourceRequested = false;
  private isXRSupported = false;
  private handTrackingActive = false;
  private readonly handTrackers: HandTrackerState[] = [];
  private humanHandAssets: MRHumanHandSharedAssets | null = null;
  private readonly controllers: THREE.XRTargetRaySpace[] = [];
  private readonly controllerDragged: Array<DraggedNoteState | null> = [null, null];

  // Pointer drag state (desktop mouse / mobile touch)
  private activePointerDrag: DraggedNoteState | null = null;
  private activePointerId: number | null = null;
  private lastPointerMoveTs = 0;

  // Curriculum, Progression & Exam State (synced with main 2D MİYO app)
  private exerciseId: MRExerciseId = 1;
  private mode: ExerciseMode = 'practice';
  private unlockedLevel: LevelId = 4;
  private readonly onRecordAttempt?: MRProgressionCallbacks['onRecordAttempt'];
  private readonly onRecordExamComplete?: MRProgressionCallbacks['onRecordExamComplete'];
  private modeButtonFaceMat: THREE.MeshBasicMaterial | null = null;
  private questionIndex = 0;
  private examQuestionIndex = 0;
  private examCorrectCount = 0;
  private examFinished = false;
  private examPassed: boolean | null = null;
  private examNewlyUnlockedLevel: LevelId | null = null;
  private currentQuestion: EarQuestion | null = null;
  private answeredCurrent = false;
  private dictationTargetSteps: number[] = [];
  private miyoMood: MiyoMood = 'talking';
  private miyoSpeech = '';
  private isAnchoredOnTable = true;
  private isPlacementMode = false;
  private solvedCount = 0;
  private streakCount = 0;
  private speechTimer: number | null = null;

  // Render loop & disposal
  private disposed = false;
  private softwareTimerId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private envTexture: THREE.Texture | null = null;
  private readonly disposableTextures: THREE.Texture[] = [];
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];

  // Shared PBR materials
  private brassMat!: THREE.MeshPhysicalMaterial;
  private walnutMat!: THREE.MeshStandardMaterial;
  private ebonyMat!: THREE.MeshPhysicalMaterial;
  private frostedGlassMat!: THREE.MeshPhysicalMaterial;

  constructor(
    container: HTMLElement,
    onStateChange: (snapshot: MRSceneStateSnapshot) => void,
    progression?: MRProgressionCallbacks
  ) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.unlockedLevel = progression?.initialUnlockedLevel ?? 4;
    this.onRecordAttempt = progression?.onRecordAttempt;
    this.onRecordExamComplete = progression?.onRecordExamComplete;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1221);
    this.scene.fog = new THREE.FogExp2(0x0b1221, 0.22);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(
      this.computeResponsiveFov(aspect),
      aspect,
      0.03,
      25
    );
    if (aspect < 0.95) {
      this.camera.position.set(0.02, 0.5, 0.96);
    } else {
      this.camera.position.set(0.02, 0.46, 0.84);
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Studio reflections (RoomEnvironment) for gleaming brass & lacquered piano keys
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // OrbitControls for desktop/mobile 3D preview
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 0.16, 0.02);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.42;
    this.controls.maxDistance = 1.65;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.update();

    this.initMaterials();
    this.initLights();
    this.buildVirtualConservatoryTable();
    this.conservatoryStage = new MRConservatoryStage();
    this.scene.add(this.conservatoryStage.root);
    this.buildPlacementReticle();
    this.celebrationFX = new MRCelebrationFX(this.stageRoot, this.maxAniso);
    this.buildTabletopStage();
    this.acousticFX = new MRAcousticFX(
      this.stageRoot,
      this.staffFrame,
      STAFF_WIDTH,
      STAFF_BOTTOM_LINE_Y,
      STAFF_LINE_STEP_Y
    );
    this.setupXRInputs();
    this.bindDOMEvents();

    // Start on Level 01 (Nota Okuma) so all 9 exercises are immediately ready
    this.selectExercise(1, false);

    // Check WebXR AR support (Meta Quest 3S)
    void this.checkXRSupport();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
      this.renderer.setAnimationLoop(this.renderFrame);
    } else {
      this.scheduleSoftwareTick();
    }

    this.emitSnapshot();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTextures.push(t);
    return t;
  }

  private initMaterials(): void {
    this.brassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7c352,
        metalness: 0.94,
        roughness: 0.16,
        clearcoat: 0.45,
        clearcoatRoughness: 0.12,
        anisotropy: 0.85,
      })
    );

    this.walnutMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b261b,
        roughness: 0.52,
        metalness: 0.08,
      })
    );

    this.ebonyMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.14,
        metalness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );

    this.frostedGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e3a5f,
        roughness: 0.18,
        metalness: 0.08,
        clearcoat: 0.95,
        clearcoatRoughness: 0.1,
        iridescence: 0.28,
        transparent: true,
        opacity: 0.82,
      })
    );

    this.trebleClefTex = this.trackTex(createClefCanvasTexture('treble', this.maxAniso));
    this.altoClefTex = this.trackTex(createClefCanvasTexture('alto', this.maxAniso));
    this.tenorClefTex = this.trackTex(createClefCanvasTexture('tenor', this.maxAniso));
    this.bassClefTex = this.trackTex(createClefCanvasTexture('bass', this.maxAniso));
    this.accTextures = {
      sharp: this.trackTex(createAccidentalCanvasTexture('sharp', this.maxAniso)),
      flat: this.trackTex(createAccidentalCanvasTexture('flat', this.maxAniso)),
      natural: this.trackTex(createAccidentalCanvasTexture('natural', this.maxAniso)),
    };
  }

  private initLights(): void {
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.88);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.9);
    keyLight.position.set(1.2, 2.2, 1.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -1.0;
      keyLight.shadow.camera.right = 1.0;
      keyLight.shadow.camera.top = 1.0;
      keyLight.shadow.camera.bottom = -1.0;
      keyLight.shadow.camera.near = 0.2;
      keyLight.shadow.camera.far = 5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.015;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.78);
    rimLight.position.set(-1.3, 1.3, -1.2);
    this.scene.add(rimLight);
  }

  private buildVirtualConservatoryTable(): void {
    const tableCanvas = document.createElement('canvas');
    tableCanvas.width = 512;
    tableCanvas.height = 512;
    const tctx = tableCanvas.getContext('2d');
    if (tctx) {
      tctx.fillStyle = '#241812';
      tctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 90; i++) {
        const y = (i / 90) * 512;
        tctx.strokeStyle = i % 3 === 0 ? 'rgba(120, 74, 42, 0.26)' : 'rgba(18, 11, 8, 0.28)';
        tctx.lineWidth = 2 + (i % 4);
        tctx.beginPath();
        tctx.moveTo(0, y);
        tctx.bezierCurveTo(170, y + Math.sin(i) * 8, 340, y - Math.cos(i) * 8, 512, y);
        tctx.stroke();
      }
      tctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
      tctx.lineWidth = 4;
      tctx.strokeRect(24, 24, 464, 464);
    }
    const tableTex = this.trackTex(new THREE.CanvasTexture(tableCanvas));
    tableTex.colorSpace = THREE.SRGBColorSpace;
    tableTex.wrapS = THREE.RepeatWrapping;
    tableTex.wrapT = THREE.RepeatWrapping;
    tableTex.repeat.set(2, 1.2);
    tableTex.anisotropy = this.maxAniso;

    const tabletopMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tableTex,
        roughness: 0.52,
        metalness: 0.08,
      })
    );

    const tableSlab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.9, 0.045, 1.15)), tabletopMat);
    tableSlab.position.set(0, -0.0225, 0.02);
    tableSlab.receiveShadow = true;
    this.virtualEnvGroup.add(tableSlab);

    const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.91, 0.012, 1.16)), this.brassMat);
    trim.position.set(0, -0.008, 0.02);
    this.virtualEnvGroup.add(trim);

    this.virtualTableHitMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.86, 1.12)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    this.virtualTableHitMesh.rotation.x = -Math.PI / 2;
    this.virtualTableHitMesh.position.set(0, 0.001, 0.02);
    this.virtualEnvGroup.add(this.virtualTableHitMesh);

    this.scene.add(this.virtualEnvGroup);
  }

  private buildPlacementReticle(): void {
    const outerRing = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.11, 0.132, 48)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
        })
      )
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.004;

    const innerDot = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.022, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      )
    );
    innerDot.rotation.x = -Math.PI / 2;
    innerDot.position.y = 0.005;

    this.reticleGroup.add(outerRing, innerDot);
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);
  }

  private buildTabletopStage(): void {
    // 1. Soft radial contact shadow plane
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 22, 128, 128, 126);
      grad.addColorStop(0, 'rgba(4, 8, 18, 0.56)');
      grad.addColorStop(0.65, 'rgba(4, 8, 18, 0.22)');
      grad.addColorStop(1, 'rgba(4, 8, 18, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = this.trackTex(new THREE.CanvasTexture(shadowCanvas));
    const contactShadow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.06, 0.66)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.72,
        })
      )
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.0015, 0.04);
    this.stageRoot.add(contactShadow);

    // 2. Sculpted Stage Mat / Plinth Frame
    const matBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.94, 0.01, 0.54)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x111a2e,
          roughness: 0.78,
          metalness: 0.1,
        })
      )
    );
    matBase.position.set(0, 0.005, 0.045);
    matBase.receiveShadow = true;
    this.stageRoot.add(matBase);

    const matBorder = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.948, 0.006, 0.548)),
      this.brassMat
    );
    matBorder.position.set(0, 0.003, 0.045);
    this.stageRoot.add(matBorder);

    // 3. Miyo Standee Pedestal & 3D Speech Bubble (Left Wing)
    this.buildMiyoPedestalAndBubble();

    // 4. 3D Dual-Clef Musical Staff Easel & Marquee Header (Center-Right Back)
    this.buildStaffEasel();

    // 5. Always-Reachable 3D Spatial Action Bar on Easel Ledge
    this.buildSpatialActionBar();

    // 6. Floating 3D Spatial Exercise Selector Panel (All 9 Levels + Serbest)
    this.buildExerciseMenuPanel();

    // 7. Foreground Workbenches (Choice Pads, 3D Piano, Grab-and-Drop Note Tray, 3D Rhythm Drum)
    this.choiceDeckGroup.position.set(0.05, 0.014, 0.185);
    this.stageRoot.add(this.choiceDeckGroup);

    this.buildPianoWorkbench();
    this.buildNoteTrayWorkbench();
    this.buildRhythmDrumWorkbench();

    this.scene.add(this.stageRoot);
  }

  private buildMiyoPedestalAndBubble(): void {
    this.miyoGroup.position.set(-0.33, 0.01, -0.055);
    this.miyoGroup.rotation.y = 0.26;

    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.088, 0.104, 0.022, 36)),
      this.walnutMat
    );
    plinth.position.y = 0.011;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.miyoGroup.add(plinth);

    const brassCollar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.089, 0.0045, 14, 48)),
      this.brassMat
    );
    brassCollar.rotation.x = Math.PI / 2;
    brassCollar.position.y = 0.022;
    this.miyoGroup.add(brassCollar);

    // Full 3D Sculpted Animated Scottish Fold Miyo Sculpture seated atop the plinth!
    this.miyoCat3D = new MiyoCat3D(this.maxAniso);
    this.miyoCat3D.root.position.set(0, 0.022, 0);
    this.miyoGroup.add(this.miyoCat3D.root);

    this.miyoHitMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.26, 0.16)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    this.miyoHitMesh.position.set(0, 0.145, 0);
    this.miyoHitMesh.userData = { kind: 'miyo' };
    this.miyoGroup.add(this.miyoHitMesh);

    this.staticPokables.push({
      id: 'miyo-pet',
      mesh: this.miyoHitMesh,
      visualGroup: this.miyoGroup,
      restLocalY: 0.01,
      kind: 'miyo',
      payload: null,
      cooldownMs: 600,
      lastTriggeredAt: 0,
    });

    this.speechBubbleTexture = new MiyoSpeechBubbleTexture(this.maxAniso);
    this.speechBubbleMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.37, 0.146)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.speechBubbleTexture.texture,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    this.speechBubbleMesh.position.set(0.02, 0.365, 0.02);
    this.speechBubbleMesh.renderOrder = 10;
    this.miyoGroup.add(this.speechBubbleMesh);

    this.stageRoot.add(this.miyoGroup);
  }

  private buildStaffEasel(): void {
    const easelGroup = new THREE.Group();
    easelGroup.position.set(0.11, 0.01, -0.095);

    // Weighted walnut stand base
    const baseFoot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.54, 0.024, 0.15)),
      this.walnutMat
    );
    baseFoot.position.set(0, 0.012, 0.01);
    baseFoot.castShadow = true;
    baseFoot.receiveShadow = true;
    easelGroup.add(baseFoot);

    // Rear angled brass support struts
    for (const sx of [-0.18, 0.18]) {
      const strut = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.006, 0.007, 0.22, 14)),
        this.brassMat
      );
      strut.position.set(sx, 0.115, -0.048);
      strut.rotation.x = 0.34;
      strut.castShadow = true;
      easelGroup.add(strut);
    }

    // Slanted Staff Frame
    this.staffFrame.position.set(0, 0.165, 0.015);
    this.staffFrame.rotation.x = -0.16;
    easelGroup.add(this.staffFrame);

    // Walnut outer frame & midnight velvet backing board
    const outerFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.54, 0.285, 0.018)),
      this.walnutMat
    );
    outerFrame.position.z = -0.012;
    outerFrame.castShadow = true;
    outerFrame.receiveShadow = true;
    this.staffFrame.add(outerFrame);

    const innerBoard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.506, 0.254, 0.012)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f1a2e,
          roughness: 0.84,
          metalness: 0.06,
        })
      )
    );
    innerBoard.position.z = -0.004;
    innerBoard.receiveShadow = true;
    this.staffFrame.add(innerBoard);

    for (const ty of [-0.132, 0.132]) {
      const bar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.525, 0.009, 0.02)),
        this.brassMat
      );
      bar.position.set(0, ty, -0.004);
      this.staffFrame.add(bar);
    }

    // Floating 3D Easel Header Marquee right on top of the frame
    this.headerBannerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
      })
    );
    const headerMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.5, 0.082)),
      this.headerBannerMat
    );
    headerMesh.position.set(0, 0.188, 0.006);
    this.staffFrame.add(headerMesh);

    // 5 Brushed-Gold Cylindrical Staff Lines + Clef grouped so Hologram Rhythm Board can swap cleanly
    this.staffFrame.add(this.pitchStaffElementsGroup);

    const lineGeo = this.trackGeo(new THREE.CylinderGeometry(0.0017, 0.0017, STAFF_WIDTH - 0.02, 12));
    for (let i = 0; i < 5; i++) {
      const step = i * 2;
      const lineMesh = new THREE.Mesh(lineGeo, this.brassMat);
      lineMesh.rotation.z = Math.PI / 2;
      lineMesh.position.set(0, this.stepToLocalY(step), 0.006);
      this.pitchStaffElementsGroup.add(lineMesh);
    }

    // Dynamic Treble / Bass Clef Plane
    this.clefPlaneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.trebleClefTex,
        transparent: true,
        depthWrite: false,
      })
    );
    // Exact height = 16 diatonic steps centered on Line 3 (step = 4)
    const clefPlaneHeight = STAFF_LINE_STEP_Y * 16; // 0.2048m (steps -4 .. +12)
    const clefPlaneWidth = clefPlaneHeight * 0.5; // matches 512x1024 aspect ratio (0.1024m)
    const clefPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(clefPlaneWidth, clefPlaneHeight)),
      this.clefPlaneMat
    );
    clefPlane.position.set(-0.18, this.stepToLocalY(4), 0.012);
    this.pitchStaffElementsGroup.add(clefPlane);

    // Holographic 3D Rhythm & Time-Signature Engraving Board (Level 02)
    this.hologramRhythm = new MRHologramRhythmPanel(this.maxAniso);
    this.staffFrame.add(this.hologramRhythm.mesh);

    // 4 Vertical Slot Guides (shown in Dictation & Free Sandbox)
    const slotGuideGeo = this.trackGeo(new THREE.PlaneGeometry(0.056, 0.195));
    for (let s = 0; s < STAFF_SLOT_X.length; s++) {
      const guideMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.07,
          depthWrite: false,
        })
      );
      const guide = new THREE.Mesh(slotGuideGeo, guideMat);
      guide.position.set(STAFF_SLOT_X[s], this.stepToLocalY(3.5), 0.004);
      this.staffFrame.add(guide);
      this.slotGuideMeshes.push(guide);
    }

    // Magnetic Snap Ghost Preview for grab-and-drop notes
    this.ghostNoteGroup = new THREE.Group();
    const ghostHead = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.0135, 18, 12)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.55,
        })
      )
    );
    ghostHead.scale.set(1.22, 0.9, 0.65);
    ghostHead.rotation.z = 0.25;
    this.ghostNoteGroup.add(ghostHead);

    const ghostRing = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.019, 0.025, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        })
      )
    );
    this.ghostNoteGroup.add(ghostRing);

    this.ghostLedgerMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0017, 0.0017, 0.05, 10)),
      this.brassMat
    );
    this.ghostLedgerMesh.rotation.z = Math.PI / 2;
    this.ghostNoteGroup.add(this.ghostLedgerMesh);

    this.ghostBadgeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
      })
    );
    this.ghostBadgeMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.062, 0.026)),
      this.ghostBadgeMat
    );
    this.ghostBadgeMesh.position.set(0, 0.035, 0.012);
    this.ghostNoteGroup.add(this.ghostBadgeMesh);
    this.ghostNoteGroup.visible = false;
    this.staffFrame.add(this.ghostNoteGroup);

    this.staffFrame.add(this.placedNotesGroup);
    this.staffFrame.add(this.displayNotesGroup);

    this.stageRoot.add(easelGroup);
  }

  private buildSpatialActionBar(): void {
    const buttonConfigs: Array<{ action: SpatialButtonAction; label: string; bg: string; border: string }> = [
      { action: 'menu', label: '☰ Seviyeler', bg: '#312E81', border: '#818CF8' },
      { action: 'mode', label: '🎓 Test', bg: '#1E293B', border: '#F59E0B' },
      { action: 'listen', label: '▶ Dinle', bg: '#78350F', border: '#F59E0B' },
      { action: 'slow', label: '♪ Yavaş', bg: '#152036', border: '#38BDF8' },
      { action: 'check', label: '✓ Kontrol', bg: '#064E3B', border: '#34D399' },
      { action: 'clear', label: '↺ Sil', bg: '#1E293B', border: '#94A3B8' },
      { action: 'next', label: '→ Sonraki', bg: '#3B0764', border: '#C084FC' },
    ];

    const strip = new THREE.Group();
    strip.position.set(0.06, 0.036, 0.038);

    const spacing = 0.098;
    const startX = -((buttonConfigs.length - 1) * spacing) / 2;

    buttonConfigs.forEach((cfg, idx) => {
      const x = startX + idx * spacing;
      const btnGroup = new THREE.Group();
      btnGroup.position.set(x, 0, 0);

      const keyCap = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.09, 0.018, 0.044)),
        this.ebonyMat
      );
      keyCap.castShadow = true;
      btnGroup.add(keyCap);

      const labelTex = this.trackTex(
        createBadgeCanvasTexture(cfg.label, cfg.bg, '#F8F6F1', cfg.border, 260, 96, this.maxAniso)
      );
      const topFaceMat = this.trackMat(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }));
      if (cfg.action === 'mode') {
        this.modeButtonFaceMat = topFaceMat;
      }
      const topFace = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.084, 0.04)),
        topFaceMat
      );
      topFace.rotation.x = -Math.PI / 2;
      topFace.position.y = 0.0096;
      btnGroup.add(topFace);

      // Generous collider for bare-hand fingertip poke & controller ray
      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.094, 0.044, 0.052)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      btnGroup.add(hitMesh);

      this.staticPokables.push({
        id: `action-${cfg.action}`,
        mesh: hitMesh,
        visualGroup: btnGroup,
        restLocalY: 0,
        kind: 'action',
        payload: cfg.action,
        cooldownMs: 320,
        lastTriggeredAt: 0,
      });

      strip.add(btnGroup);
    });

    this.stageRoot.add(strip);
  }

  /**
   * Curved Floating 3D Exercise Selector Panel containing ALL 9 MİYO curriculum levels + Serbest Dizek.
   * Reach out and poke any tile with your bare hand inside VR to switch exercises immediately!
   */
  private buildExerciseMenuPanel(): void {
    this.exerciseMenuGroup.position.set(0.06, 0.255, 0.055);
    this.exerciseMenuGroup.rotation.x = -0.12;
    this.exerciseMenuGroup.visible = false;

    // Sculpted frosted-glass & brushed-brass floating console backing
    const panelFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.764, 0.344, 0.012)),
      this.brassMat
    );
    panelFrame.position.z = -0.016;
    this.exerciseMenuGroup.add(panelFrame);

    const panelInner = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.742, 0.322, 0.012)),
      this.frostedGlassMat
    );
    panelInner.position.z = -0.007;
    this.exerciseMenuGroup.add(panelInner);

    // Header title strip
    const titleTex = this.trackTex(
      createBadgeCanvasTexture(
        'MİYO · TÜM EGZERSİZLER (PARMAĞINLA SEÇ)',
        '#15223D',
        '#FCD34D',
        '#F59E0B',
        680,
        72,
        this.maxAniso
      )
    );
    const titlePlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.68, 0.055)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: titleTex, transparent: true }))
    );
    titlePlane.position.set(0, 0.122, 0.005);
    this.exerciseMenuGroup.add(titlePlane);

    // 6 columns × 2 rows of 3D tactile hand-pokable exercise tiles (10 levels + Serbest Dizek)
    const cols = 6;
    const tileW = 0.112;
    const tileH = 0.088;
    const gapX = 0.01;
    const gapY = 0.016;
    const totalW = cols * tileW + (cols - 1) * gapX;

    MR_EXERCISE_CATALOG.forEach((entry, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = -totalW / 2 + tileW / 2 + col * (tileW + gapX);
      const y = 0.032 - row * (tileH + gapY);

      const tileGroup = new THREE.Group();
      tileGroup.position.set(x, y, 0.012);

      const body = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(tileW, tileH, 0.016)),
        this.ebonyMat
      );
      tileGroup.add(body);

      const unlocked = this.isExerciseUnlocked(entry.id);
      const tex = this.trackTex(
        createChoicePadTexture(
          entry.label,
          unlocked ? entry.subtitle : 'Test ile açılır',
          unlocked ? entry.shortCode : '🔒',
          !unlocked ? 'locked' : entry.id === this.exerciseId ? 'active' : 'idle',
          this.maxAniso,
          280,
          172
        )
      );
      const faceMat = this.trackMat(
        new THREE.MeshBasicMaterial({ map: tex, transparent: true })
      );
      const face = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(tileW - 0.006, tileH - 0.006)),
        faceMat
      );
      face.position.z = 0.009;
      tileGroup.add(face);

      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(tileW + 0.004, tileH + 0.004, 0.044)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      tileGroup.add(hitMesh);

      this.menuTileVisuals.set(entry.id, { faceMat, entry });
      this.staticPokables.push({
        id: `menu-${entry.id}`,
        mesh: hitMesh,
        visualGroup: tileGroup,
        restLocalY: y,
        kind: 'menu_item',
        payload: entry.id,
        cooldownMs: 380,
        lastTriggeredAt: 0,
      });

      this.exerciseMenuGroup.add(tileGroup);
    });

    this.stageRoot.add(this.exerciseMenuGroup);
  }

  /**
   * Workbench B: Sculpted 3D Playable Piano Keyboard (C4–C6) for Level 05 (Çoklu Ses İşitme).
   * Poke keys directly with your bare index finger!
   */
  private buildPianoWorkbench(): void {
    this.pianoDeckGroup.position.set(0.05, 0.012, 0.185);
    this.pianoDeckGroup.visible = false;

    const frame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.68, 0.022, 0.155)),
      this.walnutMat
    );
    frame.position.y = 0.011;
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.pianoDeckGroup.add(frame);

    const rail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.686, 0.006, 0.16)),
      this.brassMat
    );
    rail.position.y = 0.022;
    this.pianoDeckGroup.add(rail);

    // Build 15 white keys (C4=60 to C6=84) + 10 black keys
    const startMidi = 60;
    const endMidi = 84;
    const whiteMidis: number[] = [];
    for (let m = startMidi; m <= endMidi; m++) {
      if (!isBlackKey(m)) whiteMidis.push(m);
    }

    const whiteKeyW = 0.04;
    const whiteGap = 0.0028;
    const totalW = whiteMidis.length * (whiteKeyW + whiteGap) - whiteGap;
    const startX = -totalW / 2 + whiteKeyW / 2;

    const whiteGeo = this.trackGeo(new THREE.BoxGeometry(whiteKeyW, 0.018, 0.125));
    const blackGeo = this.trackGeo(new THREE.BoxGeometry(0.025, 0.022, 0.076));

    const whiteXByMidi = new Map<number, number>();
    whiteMidis.forEach((midi, idx) => {
      const x = startX + idx * (whiteKeyW + whiteGap);
      whiteXByMidi.set(midi, x);

      const mat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xfbf8f1,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.14,
          metalness: 0.02,
          clearcoat: 0.96,
          clearcoatRoughness: 0.08,
        })
      );
      const mesh = new THREE.Mesh(whiteGeo, mat);
      mesh.position.set(x, 0.031, 0.006);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.pianoDeckGroup.add(mesh);

      // Add subtle Do label on C4 / C5 / C6
      if (midi % 12 === 0) {
        const lblTex = this.trackTex(
          createBadgeCanvasTexture(
            midi === 60 ? 'Do4' : midi === 72 ? 'Do5' : 'Do6',
            '#E2E8F0',
            '#0F172A',
            '#CBD5E1',
            96,
            48,
            this.maxAniso
          )
        );
        const lbl = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(0.032, 0.016)),
          this.trackMat(new THREE.MeshBasicMaterial({ map: lblTex }))
        );
        lbl.rotation.x = -Math.PI / 2;
        lbl.position.set(0, 0.0095, 0.046);
        mesh.add(lbl);
      }

      this.pianoKeys.push({ midi, isBlack: false, mesh, mat, restY: 0.031 });
      this.staticPokables.push({
        id: `piano-${midi}`,
        mesh,
        visualGroup: mesh,
        restLocalY: 0.031,
        kind: 'piano_key',
        payload: midi,
        cooldownMs: 180,
        lastTriggeredAt: 0,
      });
    });

    for (let m = startMidi; m <= endMidi; m++) {
      if (!isBlackKey(m)) continue;
      const leftX = whiteXByMidi.get(m - 1);
      const rightX = whiteXByMidi.get(m + 1);
      if (leftX === undefined || rightX === undefined) continue;
      const x = (leftX + rightX) * 0.5;

      const mat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x111827,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.2,
          metalness: 0.14,
          clearcoat: 0.88,
        })
      );
      const mesh = new THREE.Mesh(blackGeo, mat);
      mesh.position.set(x, 0.044, -0.02);
      mesh.castShadow = true;
      this.pianoDeckGroup.add(mesh);

      this.pianoKeys.push({ midi: m, isBlack: true, mesh, mat, restY: 0.044 });
      this.staticPokables.push({
        id: `piano-${m}`,
        mesh,
        visualGroup: mesh,
        restLocalY: 0.044,
        kind: 'piano_key',
        payload: m,
        cooldownMs: 180,
        lastTriggeredAt: 0,
      });
    }

    this.stageRoot.add(this.pianoDeckGroup);
  }

  /**
   * Workbench C: Front Grab-and-Drop 3D Note Tray for Level 08 (Ezgi Diktesi) & Serbest Dizek.
   */
  private buildNoteTrayWorkbench(): void {
    this.noteTrayGroup.position.set(0.05, 0.012, 0.185);
    this.noteTrayGroup.visible = false;

    const trayBed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.68, 0.018, 0.1)),
      this.walnutMat
    );
    trayBed.position.y = 0.009;
    trayBed.castShadow = true;
    trayBed.receiveShadow = true;
    this.noteTrayGroup.add(trayBed);

    const trayRail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.688, 0.006, 0.104)),
      this.brassMat
    );
    trayRail.position.y = 0.018;
    this.noteTrayGroup.add(trayRail);

    const count = MR_STAFF_STEPS.length;
    const span = 0.58;

    MR_STAFF_STEPS.forEach((item, index) => {
      const t = index / (count - 1);
      const x = -span / 2 + t * span;

      const noteHolder = new THREE.Group();
      noteHolder.position.set(x, 0.024, 0);

      const sculpture = this.create3DNoteSculpture(item, true);
      noteHolder.add(sculpture);

      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.038, 12, 10)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.y = 0.024;
      hitMesh.userData = { kind: 'tray_note', item };
      noteHolder.add(hitMesh);

      this.trayNoteHitMeshes.push(hitMesh);
      this.trayNoteGroups.push(noteHolder);
      this.noteTrayGroup.add(noteHolder);
    });

    this.stageRoot.add(this.noteTrayGroup);
  }

  /**
   * Workbench D: Sculpted 3D Conservatory Woodblock Rhythm Drum Pad for Level 09 (Ritim Tekrarı).
   * Poke/slap the glowing drum head with your bare hand in time with the metronome!
   */
  private buildRhythmDrumWorkbench(): void {
    this.rhythmDeckGroup.position.set(0.05, 0.012, 0.185);
    this.rhythmDeckGroup.visible = false;

    // Walnut acoustic drum base
    const base = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.115, 0.13, 0.034, 40)),
      this.walnutMat
    );
    base.position.set(0.07, 0.017, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    this.rhythmDeckGroup.add(base);

    // Glowing brass rim (flashes on metronome beats & taps!)
    this.drumRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        metalness: 0.78,
        roughness: 0.22,
      })
    );
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.114, 0.008, 16, 48)),
      this.drumRimMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0.07, 0.036, 0);
    this.rhythmDeckGroup.add(rim);

    // Tactile ivory-parchment drum head
    this.drumStatusMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
      })
    );
    this.drumHeadMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.106, 0.106, 0.014, 36)),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x16233d,
          roughness: 0.35,
          metalness: 0.08,
          clearcoat: 0.4,
        })
      )
    );
    this.drumHeadMesh.position.set(0.07, 0.034, 0);
    this.rhythmDeckGroup.add(this.drumHeadMesh);

    const drumLabelPlane = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.098, 36)),
      this.drumStatusMat
    );
    drumLabelPlane.rotation.x = -Math.PI / 2;
    drumLabelPlane.position.y = 0.008;
    this.drumHeadMesh.add(drumLabelPlane);

    const drumHit = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    drumHit.position.set(0.07, 0.04, 0);
    this.rhythmDeckGroup.add(drumHit);

    this.staticPokables.push({
      id: 'rhythm-drum-hit',
      mesh: drumHit,
      visualGroup: this.drumHeadMesh,
      restLocalY: 0.034,
      kind: 'drum_pad',
      payload: null,
      cooldownMs: 110,
      lastTriggeredAt: 0,
    });

    // Dedicated "🥁 Tekrarla" start button beside the drum pad
    const startBtnGroup = new THREE.Group();
    startBtnGroup.position.set(-0.15, 0.022, 0);
    const startCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 0.026, 0.082)),
      this.ebonyMat
    );
    startCap.castShadow = true;
    startBtnGroup.add(startCap);

    const startTex = this.trackTex(
      createChoicePadTexture('Tekrarla', 'Sayım + Vuruş', '🥁', 'active', this.maxAniso, 320, 148)
    );
    const startFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.152, 0.076)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: startTex, transparent: true }))
    );
    startFace.rotation.x = -Math.PI / 2;
    startFace.position.y = 0.0138;
    startBtnGroup.add(startFace);

    const startHit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.168, 0.056, 0.09)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    startBtnGroup.add(startHit);

    this.staticPokables.push({
      id: 'rhythm-start-btn',
      mesh: startHit,
      visualGroup: startBtnGroup,
      restLocalY: 0.022,
      kind: 'drum_start',
      payload: null,
      cooldownMs: 450,
      lastTriggeredAt: 0,
    });

    this.rhythmDeckGroup.add(startBtnGroup);
    this.stageRoot.add(this.rhythmDeckGroup);
    this.updateDrumHeadLabel('VURUŞ PEDİ', '#FCD34D');
  }

  private updateDrumHeadLabel(text: string, borderColor: string): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = '#0F1A2E';
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(128, 128, 118, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8F6F1';
      ctx.font = '800 32px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 128, 200);
    }
    if (this.currentDrumStatusTex) {
      this.currentDrumStatusTex.dispose();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.maxAniso);
    this.currentDrumStatusTex = tex;
    this.drumStatusMat.map = tex;
    this.drumStatusMat.needsUpdate = true;
  }

  private create3DNoteSculpture(item: MRNotePaletteItem, includeLabel: boolean): THREE.Group {
    const group = new THREE.Group();

    const headMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x172033,
        emissive: item.accentHex,
        emissiveIntensity: 0.22,
        roughness: 0.2,
        metalness: 0.15,
        clearcoat: 0.9,
      })
    );
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.016, 20, 14)), headMat);
    head.scale.set(1.24, 0.88, 0.72);
    head.rotation.z = 0.28;
    head.position.y = 0.018;
    head.castShadow = true;
    group.add(head);

    const ring = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.02, 0.0022, 10, 26)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: item.accentHex,
          emissive: item.accentHex,
          emissiveIntensity: 0.35,
          metalness: 0.65,
          roughness: 0.25,
        })
      )
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.004;
    group.add(ring);

    const stem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.002, 0.002, 0.044, 10)),
      this.brassMat
    );
    stem.position.set(0.016, 0.04, 0);
    stem.castShadow = true;
    group.add(stem);

    if (includeLabel) {
      const labelTex = this.trackTex(
        createBadgeCanvasTexture(
          item.shortName,
          '#0F172A',
          '#F8F6F1',
          `#${item.accentHex.toString(16).padStart(6, '0')}`,
          160,
          76,
          this.maxAniso
        )
      );
      const labelPlane = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.048, 0.023)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }))
      );
      labelPlane.position.set(0, 0.006, 0.03);
      labelPlane.rotation.x = -0.68;
      group.add(labelPlane);
    }

    return group;
  }

  private setupXRInputs(): void {
    // 1. Sculpted Anatomical 3D Human Hands (deforming palm, contoured fingers, knuckles & fingernails)
    this.humanHandAssets = createHumanHandSharedAssets();
    const cursorHaloGeo = this.trackGeo(new THREE.TorusGeometry(0.0105, 0.0012, 8, 24));

    for (let i = 0; i < 2; i++) {
      const hand = this.renderer.xr.getHand(i);

      // Subtle golden fingertip halo ring (brightens on pinch/touch without obscuring the human fingertip)
      const cursorMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
        })
      );
      const cursorMesh = new THREE.Mesh(cursorHaloGeo, cursorMat);
      cursorMesh.visible = false;
      this.scene.add(cursorMesh);

      const humanHand = new MRHumanHandVisual(this.humanHandAssets);
      this.scene.add(humanHand.root);
      this.scene.add(hand);

      this.handTrackers.push({
        hand,
        pinching: false,
        cursorMesh,
        cursorMat,
        humanHand,
        heldNote: null,
        activePokeId: null,
      });
    }

    // 2. Fallback XR Controllers (still works seamlessly if user picks up Quest Touch controllers)
    for (let i = 0; i < 2; i++) {
      const controller = this.renderer.xr.getController(i);
      const rayGeo = this.trackGeo(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, -1.6),
        ])
      );
      const rayLine = new THREE.Line(
        rayGeo,
        this.trackMat(
          new THREE.LineBasicMaterial({
            color: 0xf59e0b,
            transparent: true,
            opacity: 0.65,
          })
        )
      );
      controller.add(rayLine);
      controller.addEventListener('selectstart', () => this.onXRControllerSelectStart(i));
      controller.addEventListener('selectend', () => this.onXRControllerSelectEnd(i));
      this.scene.add(controller);
      this.controllers.push(controller);
    }
  }

  private async checkXRSupport(): Promise<void> {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      this.isXRSupported = false;
      this.emitSnapshot();
      return;
    }
    try {
      this.isXRSupported = await navigator.xr.isSessionSupported('immersive-ar');
    } catch {
      this.isXRSupported = false;
    }
    this.emitSnapshot();
  }

  public async startQuestMRSession(domOverlayRoot?: HTMLElement | null): Promise<boolean> {
    if (!navigator.xr || this.xrSession) return false;

    try {
      const sessionInit: XRSessionInit = {
        optionalFeatures: ['hit-test', 'local-floor', 'hand-tracking', 'anchors', 'dom-overlay'],
      };
      if (domOverlayRoot) {
        (sessionInit as XRSessionInit & { domOverlay?: { root: HTMLElement } }).domOverlay = {
          root: domOverlayRoot,
        };
      }

      const session = await navigator.xr.requestSession('immersive-ar', sessionInit);
      this.xrSession = session;
      this.hitTestSource = null;
      this.hitTestSourceRequested = false;

      this.setStageAtmosphere('passthrough', false);

      this.isPlacementMode = true;
      this.isAnchoredOnTable = false;
      this.stageRoot.visible = false;
      this.setMiyoFeedback(
        'talking',
        'Masana bak; altın halka görününce başparmak ve işaret parmağını birleştir, stüdyoyu masana koyayım!'
      );

      session.addEventListener('end', () => {
        this.xrSession = null;
        this.hitTestSource = null;
        this.hitTestSourceRequested = false;
        this.handTrackingActive = false;
        this.reticleGroup.visible = false;
        this.setStageAtmosphere('concert', false);
        this.isPlacementMode = false;
        this.isAnchoredOnTable = true;
        this.stageRoot.visible = true;
        this.stageRoot.position.set(0, 0, 0);
        this.stageRoot.quaternion.identity();
        this.stageTargetPos.set(0, 0, 0);
        this.stageTargetQuat.identity();
        this.handTrackers.forEach((ht) => {
          ht.cursorMesh.visible = false;
          ht.humanHand.setVisible(false);
        });
        this.emitSnapshot();
      });

      this.renderer.xr.setReferenceSpaceType('local-floor');

      // Boost WebXR clarity on Meta Quest 3S: use native supersampled framebuffer scale
      // and near-zero foveation so staff lines, clefs, and 3D text stay razor-sharp edge-to-edge.
      const nativeScale =
        typeof XRWebGLLayer !== 'undefined' &&
        typeof XRWebGLLayer.getNativeFramebufferScaleFactor === 'function'
          ? XRWebGLLayer.getNativeFramebufferScaleFactor(session)
          : 1.35;
      const targetScale = THREE.MathUtils.clamp(nativeScale, 1.25, 1.5);
      this.renderer.xr.setFramebufferScaleFactor(targetScale);
      if (typeof this.renderer.xr.setFoveation === 'function') {
        this.renderer.xr.setFoveation(0.15);
      }

      await this.renderer.xr.setSession(session);
      this.emitSnapshot();
      return true;
    } catch {
      return false;
    }
  }

  public async endQuestMRSession(): Promise<void> {
    if (this.xrSession) {
      await this.xrSession.end();
    }
  }

  /**
   * Switches between the full VR Conservatory Concert Hall Atmosphere and clean MR / Passthrough tabletop mode.
   */
  public setStageAtmosphere(mode: 'concert' | 'passthrough', emit = true): void {
    this.stageAtmosphere = mode;
    const isConcert = mode === 'concert';

    if (this.xrSession) {
      this.virtualEnvGroup.visible = isConcert;
      this.conservatoryStage.setVisible(isConcert);
      this.scene.background = isConcert ? new THREE.Color(0x0b1221) : null;
      this.scene.fog = isConcert ? new THREE.FogExp2(0x0b1221, 0.19) : null;
      this.renderer.setClearColor(isConcert ? 0x0b1221 : 0x000000, isConcert ? 1 : 0);
    } else {
      this.virtualEnvGroup.visible = true;
      this.conservatoryStage.setVisible(isConcert);
      this.scene.background = new THREE.Color(isConcert ? 0x091020 : 0x0b1221);
      this.scene.fog = new THREE.FogExp2(isConcert ? 0x091020 : 0x0b1221, isConcert ? 0.16 : 0.22);
      this.renderer.setClearColor(isConcert ? 0x091020 : 0x0b1221, 1);
    }

    if (emit) {
      this.setMiyoFeedback(
        'talking',
        isConcert
          ? 'Konservatuvar Sahne atmosferi açıldı! Akustik ahşap salon ve sahne spotları hazır.'
          : 'Sade MR Masa görünümüne geçildi.'
      );
      this.emitSnapshot();
    }
  }

  public toggleStageAtmosphere(): void {
    this.setStageAtmosphere(this.stageAtmosphere === 'concert' ? 'passthrough' : 'concert', true);
  }

  public togglePlacementMode(): void {
    this.isPlacementMode = !this.isPlacementMode;
    if (this.isPlacementMode) {
      this.setMiyoFeedback(
        'talking',
        this.xrSession
          ? 'Yeni masa yüzeyine bak ve altın halka görününce parmağını birleştir.'
          : 'Masada beni ve dizeği koymak istediğin noktaya tıkla!'
      );
    } else {
      this.reticleGroup.visible = false;
      this.stageRoot.visible = true;
      this.setMiyoFeedback('idle', 'Yerimiz sabitlendi! Tüm egzersizleri elinle kullanabilirsin.');
    }
    this.emitSnapshot();
  }

  public toggleExerciseMenu(force?: boolean): void {
    this.isMenuOpen = force !== undefined ? force : !this.isMenuOpen;
    this.exerciseMenuGroup.visible = this.isMenuOpen;
    if (this.isMenuOpen) {
      this.refreshMenuHighlight();
      this.setMiyoFeedback(
        'talking',
        'Tüm 9 egzersiz ve Serbest Dizek önünde! İstediğin bölüme parmağınla dokun.'
      );
    }
    this.emitSnapshot();
  }

  private isExerciseUnlocked(id: MRExerciseId): boolean {
    if (id === 'free') return true;
    const def = LEVEL_DEFINITIONS.find((l) => l.id === id);
    return Boolean(def?.alwaysUnlocked) || id <= this.unlockedLevel;
  }

  public setUnlockedLevel(level: LevelId): void {
    if (this.unlockedLevel === level) return;
    this.unlockedLevel = level;
    this.refreshMenuHighlight();
    if (!this.isExerciseUnlocked(this.exerciseId)) {
      this.selectExercise(1, false, 'practice');
      return;
    }
    this.emitSnapshot();
  }

  private refreshModeButtonVisual(): void {
    if (!this.modeButtonFaceMat) return;
    const oldMap = this.modeButtonFaceMat.map;
    const isExam = this.mode === 'exam';
    const nextTex = createBadgeCanvasTexture(
      isExam ? '★ Testte' : '🎓 Test',
      isExam ? '#78350F' : '#1E293B',
      isExam ? '#FEF3C7' : '#F8F6F1',
      isExam ? '#FBBF24' : '#F59E0B',
      260,
      96,
      this.maxAniso
    );
    this.modeButtonFaceMat.map = nextTex;
    this.modeButtonFaceMat.needsUpdate = true;
    if (oldMap) oldMap.dispose();
  }

  private refreshMenuHighlight(): void {
    this.menuTileVisuals.forEach(({ faceMat, entry }, id) => {
      const unlocked = this.isExerciseUnlocked(id);
      const oldMap = faceMat.map;
      const nextTex = createChoicePadTexture(
        entry.label,
        unlocked ? entry.subtitle : 'Test ile açılır',
        unlocked ? entry.shortCode : '🔒',
        !unlocked ? 'locked' : id === this.exerciseId ? 'active' : 'idle',
        this.maxAniso,
        280,
        172
      );
      faceMat.map = nextTex;
      faceMat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    });
  }

  /**
   * Switches the entire 3D tabletop studio to ANY unlocked MİYO curriculum level or Serbest Dizek.
   */
  public selectExercise(nextId: MRExerciseId, autoPlay = true, nextMode: ExerciseMode = 'practice'): void {
    if (!this.isExerciseUnlocked(nextId)) {
      pianoSynth.playSpatialPokeClick(360);
      const prevLevelNum = String(Math.max(4, Number(nextId) - 1)).padStart(2, '0');
      this.setMiyoFeedback(
        'hint',
        `Seviye ${String(nextId).padStart(2, '0')} henüz kilitli! Önce Seviye ${prevLevelNum} testini en az %80 ile geçerek kilidi açabilirsin.`
      );
      return;
    }

    this.stopRhythmTimers();
    pianoSynth.stopAll();
    this.exerciseId = nextId;
    this.mode = nextId === 'free' ? 'practice' : nextMode;
    this.questionIndex = 0;
    this.examQuestionIndex = 0;
    this.examCorrectCount = 0;
    this.examFinished = false;
    this.examPassed = null;
    this.examNewlyUnlockedLevel = null;
    this.isMenuOpen = false;
    this.exerciseMenuGroup.visible = false;
    this.refreshMenuHighlight();
    this.refreshModeButtonVisual();
    this.loadNextQuestion(autoPlay);
  }

  public setMode(nextMode: ExerciseMode): void {
    if (this.exerciseId === 'free' && nextMode === 'exam') {
      this.setMiyoFeedback(
        'hint',
        'Serbest Dizek özgür beste alanıdır! Bölüm Sonu Testi için açık seviyelerden birini seç.'
      );
      return;
    }
    this.selectExercise(this.exerciseId, true, nextMode);
  }

  public toggleMode(): void {
    if (this.exerciseId === 'free') {
      this.setMiyoFeedback(
        'hint',
        'Serbest Dizek özgür beste alanıdır! Test yapmak için ☰ Seviyeler menüsünden bir seviye seç.'
      );
      return;
    }
    this.setMode(this.mode === 'exam' ? 'practice' : 'exam');
  }

  private finishExam(): void {
    if (this.exerciseId === 'free') return;
    const levelId = this.exerciseId;
    const levelDef = LEVEL_DEFINITIONS.find((l) => l.id === levelId) ?? LEVEL_DEFINITIONS[0];
    const total = levelDef.examQuestionCount;
    const score = this.examCorrectCount;
    const pct = Math.round((score / total) * 100);

    let passed = score / total >= levelDef.examPassThreshold;
    let newlyUnlockedLevel: LevelId | null = null;

    if (this.onRecordExamComplete) {
      const outcome = this.onRecordExamComplete(levelId, score, total);
      passed = outcome.passed;
      newlyUnlockedLevel = outcome.newlyUnlockedLevel;
    } else if (passed && levelId < 11 && this.unlockedLevel <= levelId) {
      newlyUnlockedLevel = (levelId + 1) as LevelId;
    }

    if (passed && levelId < 11) {
      this.unlockedLevel = Math.max(this.unlockedLevel, levelId + 1) as LevelId;
    }

    this.examFinished = true;
    this.examPassed = passed;
    this.examNewlyUnlockedLevel = newlyUnlockedLevel;
    this.refreshMenuHighlight();

    this.updateEaselHeader(
      `TEST SONUCU · %${pct} (${score}/${total})`,
      passed
        ? newlyUnlockedLevel
          ? `Seviye ${String(newlyUnlockedLevel).padStart(2, '0')} Kilidi Açıldı!`
          : 'Bölüm Sonu Testi Başarıyla Geçildi!'
        : 'Başarı için en az %80 gerekiyor'
    );

    if (passed) {
      const msg = newlyUnlockedLevel
        ? `Tebrikler! %${pct} başarıyla testi geçtin ve Seviye ${String(newlyUnlockedLevel).padStart(2, '0')} açıldı!`
        : `Harika! %${pct} başarıyla ${levelDef.numberLabel} testini ustalıkla tamamladın!`;
      this.triggerCelebrationShow(msg);
    } else {
      pianoSynth.playCrowdAww(0.02);
      this.setMiyoFeedback(
        'hint',
        `Bu testte %${pct} (${score}/${total}) yaptın. Başarı için %80 gerekiyor; biraz egzersiz yapıp testi tekrar deneyelim!`
      );
      this.emitSnapshot();
    }
  }

  public skipCurrentQuestion(): void {
    // Strictly allowed ONLY in Note Reading Practice mode before answering (never in Exam mode)
    if (this.mode !== 'practice' || this.answeredCurrent || !this.currentQuestion) return;
    if (this.currentQuestion.kind !== 'note_reading') return;
    this.stopRhythmTimers();
    pianoSynth.stopAll();
    this.questionIndex += 1;
    this.loadNextQuestion(true);
  }

  public retryCurrentQuestion(): void {
    // Strictly allowed ONLY in Ritim & Ölçü Practice mode after answering (never in Exam mode)
    if (this.mode !== 'practice' || !this.answeredCurrent || !this.currentQuestion) return;
    const q = this.currentQuestion;
    if (q.kind !== 'rhythm' && q.kind !== 'time_signature') return;

    this.stopRhythmTimers();
    pianoSynth.stopAll();
    this.answeredCurrent = false;
    this.rhythmPhase = 'idle';
    this.rhythmRecordedBeats = [];

    if (q.kind === 'time_signature' && q.timeSignatureData) {
      this.hologramRhythm.showTimeSignature(q.timeSignatureData, false);
      this.buildChoicePadsForQuestion(q);
      this.setMiyoFeedback(
        'talking',
        'Haydi aynı ölçüyü tekrar deneyelim! Nota değerlerini toplayıp 2/4, 3/4 veya 4/4 seç.'
      );
    } else if (q.kind === 'rhythm' && q.rhythm) {
      this.hologramRhythm.showRhythmPattern(q.rhythm, false);
      this.updateDrumHeadLabel(`${q.rhythm.timeSignature} PED`, '#F59E0B');
      this.setMiyoFeedback(
        'talking',
        'Haydi aynı tartımı tekrar deneyelim! İstersen önce Dinle, istersen hemen 🥁 Tekrarla’ya bas.'
      );
    }
    this.emitSnapshot();
  }

  public nextQuestion(): void {
    this.stopRhythmTimers();
    pianoSynth.stopAll();

    if (this.mode === 'exam' && this.exerciseId !== 'free') {
      if (this.examFinished) {
        this.selectExercise(this.exerciseId, true, 'exam');
        return;
      }
      if (!this.answeredCurrent) {
        this.setMiyoFeedback('hint', 'Test modunda soruyu atlayamazsın! Önce bu soruyu yanıtla.');
        return;
      }
      const levelDef = LEVEL_DEFINITIONS.find((l) => l.id === this.exerciseId) ?? LEVEL_DEFINITIONS[0];
      if (this.examQuestionIndex + 1 >= levelDef.examQuestionCount) {
        this.finishExam();
        return;
      }
      this.examQuestionIndex += 1;
    }

    this.questionIndex += 1;
    this.loadNextQuestion(true);
  }

  private recordAnswerOutcome(q: EarQuestion, isCorrect: boolean): void {
    this.onRecordAttempt?.(q.levelId, q.category, isCorrect, this.mode);
    if (this.mode === 'exam' && isCorrect) {
      this.examCorrectCount += 1;
    }
  }

  private loadNextQuestion(autoPlay: boolean): void {
    this.answeredCurrent = false;
    this.selectedPianoMidis = [];
    this.rhythmPhase = 'idle';
    this.rhythmRecordedBeats = [];
    this.clearDynamicChoices();
    this.clearDisplayNotes();
    for (let i = 0; i < 4; i++) this.removePlacedNote(i);
    this.resetPianoVisuals();

    // Hide all workbenches first, then enable the exact instrument for this exercise
    this.choiceDeckGroup.visible = false;
    this.pianoDeckGroup.visible = false;
    this.noteTrayGroup.visible = false;
    this.rhythmDeckGroup.visible = false;
    this.slotGuideMeshes.forEach((m) => (m.visible = false));
    this.hologramRhythm.hide();
    this.pitchStaffElementsGroup.visible = true;

    if (this.exerciseId === 'free') {
      this.currentQuestion = null;
      this.setClefVisual('treble');
      this.noteTrayGroup.visible = true;
      this.slotGuideMeshes.forEach((m) => (m.visible = true));
      this.updateEaselHeader('Serbest 3D Dizek', 'Notaları elinle tutup dizeğe bırak');
      this.setMiyoFeedback(
        'talking',
        'Tepsiden istediğin notayı elinle tutup dizeğe bırak! Dinle tuşuyla kendi ezgini çal.'
      );
      this.emitSnapshot();
      return;
    }

    const levelId = this.exerciseId;
    const prevKey = this.currentQuestion?.correctOptionId;
    const q = curriculumRepository.generateQuestion(levelId, this.questionIndex, prevKey);
    this.currentQuestion = q;

    const levelDef = LEVEL_DEFINITIONS.find((l) => l.id === levelId) ?? LEVEL_DEFINITIONS[0];
    const headerTitle =
      this.mode === 'exam'
        ? `TEST ${this.examQuestionIndex + 1}/${levelDef.examQuestionCount} · ${levelDef.title}`
        : `${levelDef.numberLabel} · ${levelDef.title}`;
    this.updateEaselHeader(headerTitle, q.presentationBadge);

    if (q.kind === 'note_reading') {
      this.setClefVisual(q.clef ?? 'treble');
      if (q.spelledNote) {
        this.renderSpelledNoteOnStaff(q.spelledNote.diatonicStep, q.spelledNote.accidental);
        this.setMiyoFeedback(
          'talking',
          `${getClefDisplayName(q.clef ?? 'treble')} üzerindeki notayı oku ve doğru A, B, C, D tuşuna parmağınla dokun!`
        );
      } else {
        this.setMiyoFeedback(
          'talking',
          'Dizekteki müzik anahtarının şekline ve çizgisine bak; doğru A, B, C, D tuşuna parmağınla dokun!'
        );
      }
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
    } else if (q.kind === 'consonance_dissonance') {
      this.setClefVisual(q.clef ?? 'treble');
      this.renderMidiNotesOnStaff(q.notes, 0x38bdf8);
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      this.setMiyoFeedback(
        'talking',
        'Dizekteki iki notaya bak ve tınıyı dinle! Uyumluysa Konsonans, gerilimliyse Disonans tuşuna dokun.'
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 260);
      }
    } else if (q.kind === 'interval' || q.kind === 'chord' || q.kind === 'cadence') {
      this.setClefVisual('treble');
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      this.setMiyoFeedback(
        'talking',
        q.kind === 'cadence'
          ? 'Akor yürüyüşünü dinle ve bitiş kadansına elinle dokun!'
          : q.kind === 'chord'
            ? 'Akoru dinle; istersen Yavaş ile arpejini duy ve doğru seçeneğe dokun!'
            : 'Aralığı dinle ve doğru seçeneğe parmağınla dokun!'
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 260);
      }
    } else if (q.kind === 'multi_note') {
      this.setClefVisual('treble');
      this.pianoDeckGroup.visible = true;
      this.setMiyoFeedback(
        'talking',
        `Aynı anda çalınan ${q.targetNoteCount ?? 2} sesi 3D piyano tuşlarına parmağınla dokunarak seç ve Kontrol'e bas!`
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 260);
      }
    } else if (q.kind === 'dictation') {
      this.setClefVisual('treble');
      this.noteTrayGroup.visible = true;
      // Ensure clean natural diatonic 4-note melody matching the grab-and-drop 3D note tray (Do4..Do5)
      const naturalScale = [-2, -1, 0, 1, 2, 3, 4, 5]; // Do4 .. Do5
      const startCandidates = [-2, 0, 2];
      const steps: number[] = [startCandidates[Math.floor(Math.random() * startCandidates.length)]];
      for (let i = 1; i < 4; i++) {
        const prev = steps[i - 1];
        const choices = naturalScale.filter((s) => s !== prev && Math.abs(s - prev) <= 3);
        steps.push(choices[Math.floor(Math.random() * choices.length)]);
      }
      this.dictationTargetSteps = steps;
      const midis = steps.map((s) => diatonicStepToMidi(s));
      this.currentQuestion = {
        ...q,
        notes: midis,
        targetNoteCount: 4,
        answerTitle: midis.map((m) => midiToSolfege(m, false)).join(' – '),
        miyoHintText: `Doğru ezgi ${midis.map((m) => midiToSolfege(m, false)).join(' – ')} idi. Tekrar dinleyip notaları dizeğe yerleştir!`,
      };
      this.slotGuideMeshes.forEach((m) => (m.visible = true));
      // Lock the first reference note on slot 0 so student hears & sees the anchor
      this.placeNoteOnStaff(0, steps[0], true, false);
      this.setMiyoFeedback(
        'talking',
        `İlk nota ${midiToSolfege(midis[0], false)} dizekte hazır! Ezgiyi dinle, kalan 3 notayı tepsiden elinle tutup dizeğe bırak.`
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 280);
      }
    } else if (q.kind === 'time_signature' && q.timeSignatureData) {
      this.pitchStaffElementsGroup.visible = false;
      this.hologramRhythm.showTimeSignature(q.timeSignatureData, false);
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      this.updateEaselHeader(
        this.mode === 'exam'
          ? `TEST ${this.examQuestionIndex + 1}/${levelDef.examQuestionCount} · Ölçü Sayısı`
          : `${levelDef.numberLabel} · Ölçü Sayısı (${q.timeSignatureData.difficultyLabel})`,
        q.timeSignatureData.formulaText
      );
      this.setMiyoFeedback(
        'talking',
        `Holografik ölçüye bak! Nota değerlerini topla veya Dinle'ye basıp 2/4, 3/4 ya da 4/4 seç!`
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 280);
      }
    } else if (q.kind === 'rhythm' && q.rhythm) {
      this.pitchStaffElementsGroup.visible = false;
      this.hologramRhythm.showRhythmPattern(q.rhythm, false);
      this.rhythmDeckGroup.visible = true;
      this.updateDrumHeadLabel(`${q.rhythm.timeSignature} PED`, '#F59E0B');
      this.setMiyoFeedback(
        'talking',
        `Önce ${q.rhythm.timeSignature} tartımını dinle; sonra 🥁 Tekrarla tuşuna dokunup vuruş pedine elinle vur!`
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 280);
      }
    }

    this.emitSnapshot();
  }

  private setClefVisual(clef: ClefType): void {
    this.clefPlaneMat.map =
      clef === 'bass'
        ? this.bassClefTex
        : clef === 'alto'
          ? this.altoClefTex
          : clef === 'tenor'
            ? this.tenorClefTex
            : this.trebleClefTex;
    this.clefPlaneMat.needsUpdate = true;
  }

  private updateEaselHeader(title: string, subtitle: string): void {
    if (this.currentHeaderTex) {
      this.currentHeaderTex.dispose();
    }
    const tex = createEaselHeaderTexture(title, subtitle, this.solvedCount, this.maxAniso);
    this.currentHeaderTex = tex;
    this.headerBannerMat.map = tex;
    this.headerBannerMat.needsUpdate = true;
  }

  private clearDisplayNotes(): void {
    while (this.displayNotesGroup.children.length > 0) {
      this.displayNotesGroup.remove(this.displayNotesGroup.children[0]);
    }
  }

  private renderSpelledNoteOnStaff(diatonicStep: number, accidental: StaffAccidental): void {
    this.clearDisplayNotes();
    const noteObj = this.createStaffNoteVisual(0.025, diatonicStep, accidental, 0xf59e0b);
    this.displayNotesGroup.add(noteObj);
  }

  private renderMidiNotesOnStaff(midis: number[], accentHex: number): void {
    this.clearDisplayNotes();
    midis.forEach((midi, idx) => {
      const pos = midiToStaffPosition(midi);
      const xOffset = midis.length <= 2 ? 0.015 + idx * 0.055 : -0.04 + idx * 0.052;
      const noteObj = this.createStaffNoteVisual(xOffset, pos.diatonicStep, pos.accidental, accentHex);
      this.displayNotesGroup.add(noteObj);
    });
  }

  private createStaffNoteVisual(
    x: number,
    diatonicStep: number,
    accidental: StaffAccidental,
    emissiveHex: number
  ): THREE.Group {
    const group = new THREE.Group();
    const y = this.stepToLocalY(diatonicStep);
    group.position.set(x, y, 0.015);

    const headMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x111827,
        emissive: emissiveHex,
        emissiveIntensity: 0.42,
        roughness: 0.2,
        metalness: 0.14,
        clearcoat: 0.9,
      })
    );
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.0135, 20, 14)), headMat);
    head.scale.set(1.26, 0.9, 0.62);
    head.rotation.z = 0.28;
    group.add(head);

    const stemDir = diatonicStep >= 4 ? -1 : 1;
    const stem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0017, 0.0017, 0.054, 10)),
      this.brassMat
    );
    stem.position.set(stemDir * 0.014, stemDir * 0.027, 0);
    group.add(stem);

    // Lower ledger lines (step <= -2) and Upper ledger lines (step >= 10)
    if (diatonicStep <= -2) {
      for (let ls = -2; ls >= diatonicStep; ls -= 2) {
        const ledger = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.0017, 0.0017, 0.046, 10)),
          this.brassMat
        );
        ledger.rotation.z = Math.PI / 2;
        ledger.position.set(0, (ls - diatonicStep) * STAFF_LINE_STEP_Y, -0.005);
        group.add(ledger);
      }
    } else if (diatonicStep >= 10) {
      for (let ls = 10; ls <= diatonicStep; ls += 2) {
        const ledger = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.0017, 0.0017, 0.046, 10)),
          this.brassMat
        );
        ledger.rotation.z = Math.PI / 2;
        ledger.position.set(0, (ls - diatonicStep) * STAFF_LINE_STEP_Y, -0.005);
        group.add(ledger);
      }
    }

    // Crisp 3D accidental emblem (♯, ♭, ♮) beside the notehead
    if (accidental) {
      const accPlane = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.032, 0.04)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            map: this.accTextures[accidental],
            transparent: true,
            depthWrite: false,
          })
        )
      );
      accPlane.position.set(-0.032, 0.002, 0.006);
      group.add(accPlane);
    }

    return group;
  }

  private clearDynamicChoices(): void {
    while (this.choiceDeckGroup.children.length > 0) {
      this.choiceDeckGroup.remove(this.choiceDeckGroup.children[0]);
    }
    this.dynamicChoiceTextures.forEach((t) => t.dispose());
    this.dynamicChoiceTextures = [];
    this.choicePadVisuals = [];
    this.dynamicPokables = [];
  }

  private buildChoicePadsForQuestion(q: EarQuestion): void {
    this.clearDynamicChoices();
    const opts = q.options ?? [];
    if (opts.length === 0) return;

    const cols = opts.length <= 4 ? 2 : opts.length <= 6 ? 3 : 4;
    const rows = Math.ceil(opts.length / cols);
    const padW = cols === 2 ? 0.25 : cols === 3 ? 0.21 : 0.172;
    const padD = rows === 1 ? 0.072 : 0.062;
    const gapX = 0.016;
    const gapZ = 0.016;
    const totalW = cols * padW + (cols - 1) * gapX;
    const totalD = rows * padD + (rows - 1) * gapZ;

    // Sculpted translucent frosted-glass console tray with brushed-brass trim beneath choice pads
    const bed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(totalW + 0.044, 0.014, totalD + 0.04)),
      this.frostedGlassMat
    );
    bed.position.y = 0.007;
    bed.receiveShadow = true;
    this.choiceDeckGroup.add(bed);

    const bedTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(totalW + 0.048, 0.005, totalD + 0.044)),
      this.brassMat
    );
    bedTrim.position.y = 0.0025;
    this.choiceDeckGroup.add(bedTrim);

    opts.forEach((opt, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = -totalW / 2 + padW / 2 + col * (padW + gapX);
      const z = -totalD / 2 + padD / 2 + row * (padD + gapZ);

      const padGroup = new THREE.Group();
      padGroup.position.set(x, 0.022, z);

      const body = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(padW, 0.018, padD)),
        this.frostedGlassMat
      );
      body.castShadow = true;
      padGroup.add(body);

      const tex = createChoicePadTexture(
        opt.label,
        opt.sublabel,
        opt.letter,
        'idle',
        this.maxAniso,
        320,
        124
      );
      this.dynamicChoiceTextures.push(tex);
      const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      const face = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(padW - 0.006, padD - 0.006)),
        faceMat
      );
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.0096;
      padGroup.add(face);

      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(padW + 0.004, 0.052, padD + 0.004)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      padGroup.add(hitMesh);

      this.choicePadVisuals.push({
        optionId: opt.id,
        group: padGroup,
        faceMat,
        label: opt.label,
        sublabel: opt.sublabel,
        badge: opt.letter,
      });

      this.dynamicPokables.push({
        id: `choice-${opt.id}`,
        mesh: hitMesh,
        visualGroup: padGroup,
        restLocalY: 0.022,
        kind: 'choice',
        payload: opt.id,
        cooldownMs: 360,
        lastTriggeredAt: 0,
      });

      this.choiceDeckGroup.add(padGroup);
    });
  }

  public playCurrentAudio(style: 'default' | 'slow' = 'default'): void {
    if (this.exerciseId === 'free') {
      this.playUserPlacedNotes();
      return;
    }
    const q = this.currentQuestion;
    if (!q) return;

    pianoSynth.stopAll();
    if (q.kind === 'note_reading' && q.notes[0] !== undefined) {
      pianoSynth.playNote(q.notes[0], 1.15, 0, 0.72);
      this.acousticFX.triggerStaffWave(1.0, 0xfbbf24);
      return;
    }

    if (q.kind === 'time_signature' && q.timeSignatureData) {
      const bpm =
        style === 'slow'
          ? Math.round(q.timeSignatureData.bpm * 0.75)
          : q.timeSignatureData.bpm;
      const events = buildMeasurePlaybackEvents(q.timeSignatureData);
      const durMs = pianoSynth.playRhythmMeasure(events, bpm, {
        onNoteIndex: (idx) => {
          if (this.disposed) return;
          this.hologramRhythm.setActiveNoteIndex(idx);
          this.acousticFX.triggerStaffWave(0.85, 0x38bdf8);
        },
      });
      window.setTimeout(() => {
        if (!this.disposed) this.hologramRhythm.setActiveNoteIndex(-1);
      }, durMs + 120);
      return;
    }

    if (q.kind === 'rhythm' && q.rhythm) {
      const bpm = style === 'slow' ? Math.round(q.rhythm.bpm * 0.76) : q.rhythm.bpm;
      this.rhythmPlaybackHitIndex = 0;
      const durMs = pianoSynth.playRhythmPattern(q.rhythm.beatsPerMeasure, q.rhythm.hitBeats, bpm, {
        withCountIn: true,
        onCountInBeat: (b) => {
          if (b >= 0) {
            this.drumPulse = 0.7;
            this.updateDrumHeadLabel(`SAYIM ${b + 1}`, '#38BDF8');
          }
        },
        onPatternHit: () => {
          this.drumPulse = 1.0;
          this.hologramRhythm.setActiveNoteIndex(this.rhythmPlaybackHitIndex);
          this.rhythmPlaybackHitIndex += 1;
          this.acousticFX.triggerStaffWave(0.95, 0x2dd4bf);
          this.updateDrumHeadLabel('DİNLE ♪', '#F59E0B');
        },
      });
      window.setTimeout(() => {
        if (!this.disposed) this.hologramRhythm.setActiveNoteIndex(-1);
      }, durMs + 140);
      return;
    }

    if (q.kind === 'cadence' && q.progression) {
      pianoSynth.playProgression(q.progression, {
        slowMelodic: style === 'slow',
        chordStepSec: style === 'slow' ? 1.3 : 0.94,
        onChordHighlight: (_midis, idx) => {
          if (this.disposed) return;
          this.acousticFX.triggerStaffWave(1.05, idx === 3 ? 0x34d399 : 0xfbbf24);
          this.acousticFX.triggerNoteBeam(
            new THREE.Vector3(-0.08 + idx * 0.1, 0.04, 0.14),
            new THREE.Vector3(-0.02 + idx * 0.09, 0.18, -0.07),
            idx === 3 ? 0x34d399 : 0xfbbf24
          );
        },
      });
      return;
    }

    if (q.kind === 'note_reading' && q.notes.length === 0 && q.referenceMidi !== undefined) {
      pianoSynth.playMelodic([q.referenceMidi], {
        stepSec: 0.5,
        noteDurationSec: 1.0,
      });
      return;
    }

    if (q.kind === 'dictation' || style === 'slow' || q.defaultPlayback === 'melodic') {
      pianoSynth.playMelodic(q.notes, {
        stepSec: style === 'slow' ? 0.74 : 0.54,
        noteDurationSec: style === 'slow' ? 1.25 : 1.0,
        onHighlight: (midis) => {
          if (this.disposed || midis.length === 0) return;
          const norm = THREE.MathUtils.clamp((midis[0] - 60) / 24, 0, 1);
          this.acousticFX.triggerNoteBeam(
            new THREE.Vector3(-0.14 + norm * 0.36, 0.04, 0.15),
            new THREE.Vector3(-0.06 + norm * 0.28, 0.16 + norm * 0.07, -0.07),
            0x38bdf8
          );
        },
      });
    } else {
      pianoSynth.playHarmonic(q.notes, {
        durationSec: 1.85,
        onHighlight: (midis) => {
          if (this.disposed) return;
          this.acousticFX.triggerStaffWave(1.15, 0xfbbf24);
          midis.slice(0, 3).forEach((m, idx) => {
            const norm = THREE.MathUtils.clamp((m - 60) / 24, 0, 1);
            this.acousticFX.triggerNoteBeam(
              new THREE.Vector3(-0.12 + norm * 0.32, 0.04, 0.16),
              new THREE.Vector3(-0.04 + idx * 0.09, 0.16 + norm * 0.06, -0.07),
              0xfbbf24
            );
          });
        },
      });
    }
  }

  public playUserPlacedNotes(): void {
    pianoSynth.stopAll();
    const notes: Array<{ slot: number; midi: number }> = [];
    for (let i = 0; i < 4; i++) {
      const step = this.placedSteps[i];
      if (step !== null) notes.push({ slot: i, midi: diatonicStepToMidi(step) });
    }
    if (notes.length === 0) {
      this.setMiyoFeedback('hint', 'Dizekte henüz nota yok. Tepsiden bir notayı elinle tutup dizeğe bırak!');
      return;
    }
    notes.forEach((entry, idx) => {
      pianoSynth.playNote(entry.midi, 0.95, idx * 0.48, 0.76);
      window.setTimeout(() => {
        if (this.disposed) return;
        const visual = this.placedNoteVisuals[entry.slot];
        if (visual) visual.group.scale.setScalar(1.28);
      }, idx * 480);
    });
  }

  public clearCurrentWork(): void {
    if (this.exerciseId === 7) {
      this.selectedPianoMidis = [];
      this.resetPianoVisuals();
      this.clearDisplayNotes();
      this.setMiyoFeedback('idle', 'Piyano seçimini temizledim! Duyduğun seslere tekrar dokun.');
      this.emitSnapshot();
      return;
    }
    if (this.exerciseId === 8 || this.exerciseId === 'free') {
      for (let i = 0; i < 4; i++) {
        if (this.exerciseId === 8 && i === 0) continue;
        this.removePlacedNote(i);
      }
      this.setMiyoFeedback('idle', 'Dizeği temizledim! Notaları tekrar elinle yerleştirebilirsin.');
      this.emitSnapshot();
      return;
    }
    if (this.exerciseId === 2 && this.currentQuestion?.kind === 'rhythm') {
      this.stopRhythmTimers();
      this.rhythmPhase = 'idle';
      this.rhythmRecordedBeats = [];
      this.updateDrumHeadLabel('VURUŞ PEDİ', '#F59E0B');
      this.emitSnapshot();
    }
  }

  /**
   * Triggers Miyo's meow + full 3D Fireworks + 3D Pop-Up Stars & Banners!
   */
  public triggerCelebrationShow(speechText: string, notePitchForLevel1?: number): void {
    this.solvedCount += 1;
    this.streakCount += 1;

    if (notePitchForLevel1 !== undefined) {
      pianoSynth.playNote(notePitchForLevel1, 0.95, 0, 0.56);
      pianoSynth.playCrowdApplause(0.14);
    } else {
      pianoSynth.playCrowdApplause(0.02);
    }
    pianoSynth.playFireworkCelebration();

    this.setMiyoFeedback('happy', speechText);
    if (!this.examFinished) {
      const levelDef =
        this.exerciseId === 'free'
          ? null
          : LEVEL_DEFINITIONS.find((l) => l.id === this.exerciseId) ?? null;
      const title =
        levelDef && this.mode === 'exam'
          ? `TEST ${this.examQuestionIndex + 1}/${levelDef.examQuestionCount} · ${levelDef.title}`
          : levelDef
            ? `${levelDef.numberLabel} · ${levelDef.title}`
            : 'Serbest 3D Dizek';
      this.updateEaselHeader(title, this.currentQuestion?.presentationBadge ?? 'Harika!');
    }

    // Launch 3D Fireworks, 3D Pop-Up Stars, Confetti & "MİYAV! ★" Banner right above the easel!
    this.celebrationFX.triggerFullCelebration(new THREE.Vector3(0.08, 0.2, -0.05), this.streakCount);
    this.emitSnapshot();
  }

  private handleChoiceOptionSelected(optionId: string): void {
    const q = this.currentQuestion;
    if (!q || this.answeredCurrent) return;

    this.answeredCurrent = true;
    const isCorrect = optionId === q.correctOptionId;
    this.recordAnswerOutcome(q, isCorrect);

    // Colorize 3D choice pads (emerald correct, rose wrong)
    this.choicePadVisuals.forEach((pad) => {
      const state =
        pad.optionId === q.correctOptionId
          ? 'correct'
          : pad.optionId === optionId && !isCorrect
            ? 'wrong'
            : 'idle';
      const oldMap = pad.faceMat.map;
      const nextTex = createChoicePadTexture(
        pad.label,
        pad.sublabel,
        pad.badge,
        state,
        this.maxAniso,
        320,
        124
      );
      this.dynamicChoiceTextures.push(nextTex);
      pad.faceMat.map = nextTex;
      pad.faceMat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    });

    // Reveal notes on 3D staff for consonance_dissonance/interval/chord or holographic breakdown for time_signature
    if (q.kind === 'consonance_dissonance' || q.kind === 'interval' || q.kind === 'chord') {
      this.renderMidiNotesOnStaff(q.notes, isCorrect ? 0x34d399 : 0xf59e0b);
    } else if (q.kind === 'time_signature') {
      this.hologramRhythm.setRevealed(true);
    }

    if (isCorrect) {
      const l1Pitch = q.kind === 'note_reading' ? q.notes[0] : undefined;
      this.triggerCelebrationShow(`Miyav! Doğru cevap: ${q.answerTitle}! Yeni soru için → Yeni'ye dokun.`, l1Pitch);
    } else {
      this.streakCount = 0;
      pianoSynth.playCrowdAww(0.02);
      this.setMiyoFeedback('hint', buildWrongChoiceExplanation(q, optionId));
      if (q.kind !== 'note_reading') {
        window.setTimeout(() => {
          if (!this.disposed) {
            this.playCurrentAudio(q.kind === 'consonance_dissonance' ? 'default' : 'slow');
          }
        }, 1400);
      }
      this.emitSnapshot();
    }
  }

  private handlePianoKeyPoke(midi: number): void {
    pianoSynth.playNote(midi, 0.95, 0, 0.68);
    // Launch a rising luminous golden beam from the pressed 3D piano key straight up to the staff!
    const pressedKey = this.pianoKeys.find((k) => k.midi === midi);
    if (pressedKey) {
      const origin = new THREE.Vector3(
        this.pianoDeckGroup.position.x + pressedKey.mesh.position.x,
        this.pianoDeckGroup.position.y + pressedKey.restY + 0.015,
        this.pianoDeckGroup.position.z + pressedKey.mesh.position.z
      );
      const norm = THREE.MathUtils.clamp((midi - 60) / 24, 0, 1);
      const target = new THREE.Vector3(
        -0.06 + norm * 0.34,
        0.145 + norm * 0.085,
        -0.075
      );
      this.acousticFX.triggerNoteBeam(origin, target, pressedKey.isBlack ? 0x38bdf8 : 0xfbbf24);
    }
    if (this.exerciseId !== 7 || !this.currentQuestion || this.answeredCurrent) return;

    const maxCount = this.currentQuestion.targetNoteCount ?? 2;
    if (this.selectedPianoMidis.includes(midi)) {
      this.selectedPianoMidis = this.selectedPianoMidis.filter((m) => m !== midi);
    } else if (this.selectedPianoMidis.length >= maxCount) {
      this.selectedPianoMidis = [...this.selectedPianoMidis.slice(1), midi].sort((a, b) => a - b);
    } else {
      this.selectedPianoMidis = [...this.selectedPianoMidis, midi].sort((a, b) => a - b);
    }

    this.refreshPianoKeyHighlights();
    this.renderMidiNotesOnStaff(this.selectedPianoMidis, 0x38bdf8);
    this.setMiyoFeedback(
      'idle',
      `Seçilen sesler (${this.selectedPianoMidis.length}/${maxCount}): ${this.selectedPianoMidis
        .map((m) => midiToSolfege(m, false))
        .join(' – ') || 'Henüz yok'}`
    );
  }

  private refreshPianoKeyHighlights(): void {
    const selectedSet = new Set(this.selectedPianoMidis);
    for (const key of this.pianoKeys) {
      const sel = selectedSet.has(key.midi);
      key.mat.emissive.setHex(sel ? 0xf59e0b : 0x000000);
      key.mat.emissiveIntensity = sel ? 0.55 : 0;
    }
  }

  private resetPianoVisuals(): void {
    for (const key of this.pianoKeys) {
      key.mat.emissive.setHex(0x000000);
      key.mat.emissiveIntensity = 0;
    }
  }

  public checkCurrentAnswer(): void {
    if (this.exerciseId === 'free') {
      this.playUserPlacedNotes();
      this.triggerCelebrationShow('Miyav! Harika bir beste oldu, çok beğendim!');
      return;
    }

    const q = this.currentQuestion;
    if (!q || this.answeredCurrent) return;

    if (q.kind === 'multi_note') {
      const target = [...q.notes].sort((a, b) => a - b);
      const user = [...this.selectedPianoMidis].sort((a, b) => a - b);
      if (user.length < target.length) {
        this.setMiyoFeedback('hint', `Önce piyanodan ${target.length} ses seçmelisin!`);
        return;
      }
      this.answeredCurrent = true;
      const isCorrect = target.every((m, idx) => m === user[idx]);
      this.recordAnswerOutcome(q, isCorrect);
      this.renderMidiNotesOnStaff(target, isCorrect ? 0x34d399 : 0xf43f5e);
      if (isCorrect) {
        this.triggerCelebrationShow(`Miyav! Mükemmel kulak! ${q.answerTitle} seslerini tam buldun!`);
      } else {
        this.streakCount = 0;
        pianoSynth.playCrowdAww(0.02);
        this.setMiyoFeedback('hint', buildWrongMultiNoteExplanation(user, target, false));
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('slow');
        }, 1400);
      }
      this.emitSnapshot();
      return;
    }

    if (q.kind === 'dictation') {
      const missing = this.placedSteps.some((s) => s === null);
      if (missing) {
        this.setMiyoFeedback('hint', 'Önce boş kutulara da tepsiden nota tutup bırakmalısın!');
        return;
      }
      this.answeredCurrent = true;
      let allCorrect = true;
      for (let i = 0; i < 4; i++) {
        const right = this.placedSteps[i] === this.dictationTargetSteps[i];
        if (!right) allCorrect = false;
        const vis = this.placedNoteVisuals[i];
        if (vis) {
          vis.headMat.emissive.setHex(right ? 0x10b981 : 0xf43f5e);
          vis.headMat.emissiveIntensity = 0.7;
        }
      }
      this.recordAnswerOutcome(q, allCorrect);
      if (allCorrect) {
        this.triggerCelebrationShow(`Miyav! Kusursuz dikte: ${q.answerTitle}!`);
      } else {
        this.streakCount = 0;
        pianoSynth.playCrowdAww(0.02);
        const userMidis = this.placedSteps.map((s) => diatonicStepToMidi(s ?? 0));
        this.setMiyoFeedback('hint', buildWrongDictationExplanation(userMidis, q.notes, false));
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('slow');
        }, 1400);
      }
      this.emitSnapshot();
      return;
    }

    if (q.kind === 'rhythm') {
      this.startRhythmRecording();
    }
  }

  private stopRhythmTimers(): void {
    this.rhythmTimers.forEach((id) => window.clearTimeout(id));
    this.rhythmTimers = [];
  }

  public startRhythmRecording(): void {
    const q = this.currentQuestion;
    if (!q || q.kind !== 'rhythm' || !q.rhythm) return;

    this.stopRhythmTimers();
    const { beatsPerMeasure, bpm } = q.rhythm;

    this.rhythmPhase = 'countin';
    this.rhythmRecordedBeats = [];
    this.setMiyoFeedback('talking', 'Sayım başlıyor... Hazır ol, sayım bitince pedi elinle vur!');
    this.emitSnapshot();

    // Schedule BOTH count-in bar and recording bar on one continuous Web Audio clock at exact bpm
    const timeline = pianoSynth.scheduleMetronomeTimeline(beatsPerMeasure, bpm, 0.85, 0.36);
    const audioNow = pianoSynth.getAudioTime();
    const leadInMs = Math.max(0, (timeline.countInStartAudioSec - audioNow) * 1000);
    const beatMs = timeline.beatSec * 1000;
    this.rhythmRecordStartMs = timeline.recordStartAudioSec * 1000;

    for (let b = 0; b < beatsPerMeasure; b++) {
      const tId = window.setTimeout(() => {
        if (this.disposed) return;
        this.drumPulse = 0.85;
        this.updateDrumHeadLabel(`SAYIM ${b + 1}`, '#38BDF8');
      }, Math.round(leadInMs + b * beatMs));
      this.rhythmTimers.push(tId);
    }

    const recordStartDelay = Math.round(leadInMs + beatsPerMeasure * beatMs);
    const startTimer = window.setTimeout(() => {
      if (this.disposed) return;
      this.rhythmPhase = 'recording';
      this.updateDrumHeadLabel('SIRA SENDE!', '#34D399');
      this.setMiyoFeedback('talking', 'Sıra sende! Şimdi tartımı vuruş pedine vurarak tekrarla!');
      this.emitSnapshot();
    }, recordStartDelay);
    this.rhythmTimers.push(startTimer);

    const endTimer = window.setTimeout(() => {
      if (this.disposed) return;
      this.finishRhythmRecording();
    }, recordStartDelay + Math.round((beatsPerMeasure + 0.45) * beatMs));
    this.rhythmTimers.push(endTimer);
  }

  private handleDrumPadTap(): void {
    this.drumPulse = 1.0;
    pianoSynth.playRhythmTap(true);
    this.celebrationFX.triggerMiniSpark(new THREE.Vector3(0.12, 0.08, 0.185), 0xfbbf24);

    if (!this.currentQuestion?.rhythm) return;

    const audioNowMs = pianoSynth.getAudioTime() * 1000;
    const elapsedMs = audioNowMs - this.rhythmRecordStartMs;
    if (this.rhythmPhase === 'countin' && elapsedMs >= -110) {
      this.rhythmPhase = 'recording';
      this.updateDrumHeadLabel('SIRA SENDE!', '#34D399');
    } else if (this.rhythmPhase !== 'recording') {
      if (this.rhythmPhase === 'idle' && this.exerciseId === 2 && this.currentQuestion?.kind === 'rhythm') {
        this.setMiyoFeedback('talking', 'Harika vuruş! Tartımı kaydetmek için soldaki 🥁 Tekrarla tuşuna dokun.');
      }
      return;
    }

    const beatMs = (60 / this.currentQuestion.rhythm.bpm) * 1000;
    const elapsedBeat = Math.max(0, elapsedMs / beatMs);
    this.rhythmRecordedBeats.push(elapsedBeat);
  }

  private finishRhythmRecording(): void {
    const q = this.currentQuestion;
    this.rhythmPhase = 'idle';
    if (!q || !q.rhythm) return;

    const expected = q.rhythm.hitBeats;
    const taps = this.rhythmRecordedBeats;
    const toleranceBeats = 0.28;

    const used = new Set<number>();
    let matched = 0;
    let totalErr = 0;

    for (const exp of expected) {
      let bestIdx = -1;
      let bestDiff = Infinity;
      taps.forEach((tap, i) => {
        if (used.has(i)) return;
        const diff = Math.abs(tap - exp);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      });
      if (bestIdx !== -1 && bestDiff <= toleranceBeats) {
        used.add(bestIdx);
        matched += 1;
        totalErr += bestDiff;
      }
    }

    const extraPenalty = Math.max(0, taps.length - expected.length) * 0.15;
    const matchRatio = expected.length > 0 ? matched / expected.length : 0;
    const avgErr = matched > 0 ? totalErr / matched : toleranceBeats;
    const score = Math.max(0, Math.min(1, matchRatio * (1 - avgErr * 0.9) - extraPenalty));
    const accuracyPct = Math.round(score * 100);
    const isCorrect = matched >= expected.length && accuracyPct >= 68;

    this.answeredCurrent = true;
    this.recordAnswerOutcome(q, isCorrect);
    this.hologramRhythm.setRevealed(true);

    if (isCorrect) {
      this.updateDrumHeadLabel(`%${accuracyPct} ★`, '#34D399');
      this.triggerCelebrationShow(
        `Miyav! Harika ritim! %${accuracyPct} uyumla ${q.rhythm.name} tartımını yakaladın!`
      );
    } else {
      this.streakCount = 0;
      pianoSynth.playCrowdAww(0.02);
      this.updateDrumHeadLabel(`%${accuracyPct}`, '#FB7185');
      this.setMiyoFeedback(
        'hint',
        buildWrongRhythmExplanation(q, taps.length, matched, expected.length, accuracyPct)
      );
      this.emitSnapshot();
    }
  }

  private computeResponsiveFov(aspect: number): number {
    const baseFov = 44;
    if (aspect >= 1.12) return baseFov;
    const baseHalfRad = THREE.MathUtils.degToRad(baseFov / 2);
    const expanded = THREE.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(baseHalfRad) * (1.12 / Math.max(0.45, aspect)))
    );
    return THREE.MathUtils.clamp(expanded, baseFov, 72);
  }

  public resetCameraView(): void {
    if (this.xrSession) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.fov = this.computeResponsiveFov(aspect);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    if (aspect < 0.95) {
      this.camera.position.set(0.02, 0.5, 0.96);
    } else {
      this.camera.position.set(0.02, 0.46, 0.84);
    }
    this.controls.target.set(0, 0.16, 0.02);
    this.controls.update();
  }

  private stepToLocalY(diatonicStep: number): number {
    return STAFF_BOTTOM_LINE_Y + diatonicStep * STAFF_LINE_STEP_Y;
  }

  private localYToStep(localY: number): number {
    const raw = Math.round((localY - STAFF_BOTTOM_LINE_Y) / STAFF_LINE_STEP_Y);
    return Math.max(MR_MIN_STAFF_STEP, Math.min(MR_MAX_STAFF_STEP, raw));
  }

  private removePlacedNote(slotIndex: number): void {
    const existing = this.placedNoteVisuals[slotIndex];
    if (existing) {
      this.placedNotesGroup.remove(existing.group);
      this.placedNoteVisuals[slotIndex] = null;
    }
    this.placedSteps[slotIndex] = null;
  }

  private placeNoteOnStaff(
    slotIndex: number,
    diatonicStep: number,
    locked: boolean,
    withFeedback: boolean
  ): void {
    if (slotIndex < 0 || slotIndex >= 4) return;
    if (this.exerciseId === 8 && slotIndex === 0 && !locked) return;

    this.removePlacedNote(slotIndex);

    const midi = diatonicStepToMidi(diatonicStep);
    const group = new THREE.Group();
    group.position.set(STAFF_SLOT_X[slotIndex], this.stepToLocalY(diatonicStep), 0.015);

    const headMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: locked ? 0x263248 : 0x111827,
        emissive: locked ? 0xf59e0b : 0x38bdf8,
        emissiveIntensity: locked ? 0.38 : 0.28,
        roughness: 0.2,
        metalness: 0.15,
        clearcoat: 0.9,
      })
    );
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.0135, 20, 14)), headMat);
    head.scale.set(1.26, 0.9, 0.62);
    head.rotation.z = 0.28;
    group.add(head);

    const stemDir = diatonicStep >= 4 ? -1 : 1;
    const stem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0017, 0.0017, 0.054, 10)),
      this.brassMat
    );
    stem.position.set(stemDir * 0.014, stemDir * 0.027, 0);
    group.add(stem);

    if (diatonicStep <= -2) {
      const ledger = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0017, 0.0017, 0.046, 10)),
        this.brassMat
      );
      ledger.rotation.z = Math.PI / 2;
      ledger.position.z = -0.004;
      group.add(ledger);
    }

    if (withFeedback) {
      group.scale.setScalar(1.36);
      pianoSynth.playNote(midi, 0.85, 0, 0.75);
      this.celebrationFX.triggerMiniSpark(
        new THREE.Vector3(0.11 + STAFF_SLOT_X[slotIndex], 0.165 + this.stepToLocalY(diatonicStep), -0.08),
        0x38bdf8
      );
    }

    this.placedNotesGroup.add(group);
    this.placedSteps[slotIndex] = diatonicStep;
    this.placedNoteVisuals[slotIndex] = {
      slotIndex,
      diatonicStep,
      midi,
      locked,
      group,
      headMat,
    };

    if (withFeedback) {
      this.setMiyoFeedback(
        'idle',
        `${slotIndex + 1}. sıraya ${midiToSolfege(midi, false)} koydun! Hazır olunca Kontrol'e dokun.`
      );
      this.emitSnapshot();
    }
  }

  private setMiyoFeedback(mood: MiyoMood, text: string): void {
    this.miyoMood = mood;
    this.miyoSpeech = text;
    this.miyoCat3D.setMood(mood);
    this.speechBubbleTexture.setText(text, mood);
    this.speechScale = 0.84;
    this.speechBounceVel = 4.2;

    if (this.speechTimer !== null) {
      window.clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    if (mood === 'talking') {
      this.speechTimer = window.setTimeout(() => {
        if (!this.disposed && this.miyoMood === 'talking') {
          this.miyoMood = 'idle';
          this.miyoCat3D.setMood('idle');
        }
      }, 3600);
    }
    this.emitSnapshot();
  }

  private petMiyo(): void {
    pianoSynth.playMiyoPurr(0);
    this.miyoCat3D.triggerPurrBounce();
    this.setMiyoFeedback('happy', 'Mırrr... Beni sevdiğin için çok mutlu oldum, harika gidiyorsun!');
    this.celebrationFX.triggerMiniSpark(new THREE.Vector3(-0.33, 0.24, -0.04), 0xfbbf24);
    this.acousticFX.triggerTouchRipple(new THREE.Vector3(-0.33, 0.04, -0.055), 0xfbbf24, false, 4.2);
  }

  private triggerPokable(target: PokableTarget): void {
    const now = performance.now();
    if (now - target.lastTriggeredAt < target.cooldownMs) return;
    target.lastTriggeredAt = now;

    // Tactile spring depression + luminous expanding touch ripple ring on the touched 3D control!
    if (target.kind !== 'miyo') {
      target.visualGroup.position.y = target.restLocalY - 0.008;
      target.mesh.getWorldPosition(_vec3C);
      this.stageRoot.worldToLocal(_vec3C);
      const rippleColor =
        target.kind === 'piano_key'
          ? 0x38bdf8
          : target.kind === 'drum_pad' || target.kind === 'drum_start'
            ? 0x2dd4bf
            : target.kind === 'menu_item'
              ? 0x818cf8
              : 0xfbbf24;
      this.acousticFX.triggerTouchRipple(
        _vec3C,
        rippleColor,
        target.kind === 'menu_item',
        target.kind === 'drum_pad' ? 5.0 : 2.8
      );
    }

    switch (target.kind) {
      case 'action': {
        pianoSynth.playSpatialPokeClick(880);
        const action = target.payload as SpatialButtonAction;
        if (action === 'menu') this.toggleExerciseMenu();
        else if (action === 'mode') this.toggleMode();
        else if (action === 'listen') this.playCurrentAudio('default');
        else if (action === 'slow') {
          if (this.exerciseId === 8 || this.exerciseId === 'free') this.playUserPlacedNotes();
          else this.playCurrentAudio('slow');
        } else if (action === 'check') this.checkCurrentAnswer();
        else if (action === 'clear') this.clearCurrentWork();
        else if (action === 'next') this.nextQuestion();
        break;
      }
      case 'menu_item': {
        pianoSynth.playSpatialPokeClick(1040);
        this.selectExercise(target.payload as MRExerciseId, true);
        break;
      }
      case 'choice': {
        pianoSynth.playSpatialPokeClick(940);
        this.handleChoiceOptionSelected(target.payload as string);
        break;
      }
      case 'piano_key': {
        this.handlePianoKeyPoke(target.payload as number);
        break;
      }
      case 'drum_pad': {
        this.handleDrumPadTap();
        break;
      }
      case 'drum_start': {
        pianoSynth.playSpatialPokeClick(980);
        this.startRhythmRecording();
        break;
      }
      case 'miyo': {
        this.petMiyo();
        break;
      }
    }
  }

  private getActivePokables(): PokableTarget[] {
    const list: PokableTarget[] = [];
    const pushIfVisible = (t: PokableTarget) => {
      // Walk up visibility hierarchy
      let obj: THREE.Object3D | null = t.mesh;
      while (obj) {
        if (!obj.visible) return;
        obj = obj.parent;
      }
      list.push(t);
    };
    this.staticPokables.forEach(pushIfVisible);
    this.dynamicPokables.forEach(pushIfVisible);
    return list;
  }

  private beginNoteDrag(
    source: DraggedNoteState['source'],
    item: MRNotePaletteItem,
    startWorldPos: THREE.Vector3
  ): DraggedNoteState {
    const mesh = this.create3DNoteSculpture(item, false);
    mesh.position.copy(startWorldPos);
    mesh.scale.setScalar(1.18);
    this.scene.add(mesh);

    pianoSynth.playNote(item.midi, 0.7, 0, 0.68);
    this.setMiyoFeedback(
      'talking',
      `${item.shortName} notasını tuttun! Şimdi dizekte istediğin çizgiye götürüp bırak.`
    );

    return {
      source,
      paletteItem: item,
      mesh,
      snappedSlot: null,
      snappedStep: null,
      lastPreviewStep: item.diatonicStep,
    };
  }

  private updateDraggedNotePosition(drag: DraggedNoteState, worldPos: THREE.Vector3): void {
    drag.mesh.position.copy(worldPos);
    _localPos.copy(worldPos);
    this.staffFrame.worldToLocal(_localPos);

    const nearStaff =
      Math.abs(_localPos.z) < 0.2 &&
      _localPos.x > -0.17 &&
      _localPos.x < 0.21 &&
      _localPos.y > -0.14 &&
      _localPos.y < 0.16;

    if (nearStaff) {
      let bestSlot = 0;
      let bestDist = Infinity;
      for (let s = 0; s < 4; s++) {
        if (this.exerciseId === 8 && s === 0) continue;
        const d = Math.abs(_localPos.x - STAFF_SLOT_X[s]);
        if (d < bestDist) {
          bestDist = d;
          bestSlot = s;
        }
      }
      const step = this.localYToStep(_localPos.y);
      drag.snappedSlot = bestSlot;
      drag.snappedStep = step;

      this.ghostNoteGroup.visible = true;
      this.ghostNoteGroup.position.set(STAFF_SLOT_X[bestSlot], this.stepToLocalY(step), 0.016);
      this.ghostLedgerMesh.visible = step <= -2;

      const label = midiToSolfege(diatonicStepToMidi(step), false);
      if (label !== this.lastGhostLabel) {
        this.lastGhostLabel = label;
        const oldMap = this.ghostBadgeMat.map;
        this.ghostBadgeMat.map = createBadgeCanvasTexture(
          label,
          '#78350F',
          '#FEF3C7',
          '#F59E0B',
          140,
          64,
          this.maxAniso
        );
        this.ghostBadgeMat.needsUpdate = true;
        if (oldMap) oldMap.dispose();
      }

      if (drag.lastPreviewStep !== step) {
        drag.lastPreviewStep = step;
        pianoSynth.playNote(diatonicStepToMidi(step), 0.34, 0, 0.45);
      }
    } else {
      drag.snappedSlot = null;
      drag.snappedStep = null;
      this.ghostNoteGroup.visible = false;
    }
  }

  private finishNoteDrag(drag: DraggedNoteState): void {
    this.scene.remove(drag.mesh);
    this.ghostNoteGroup.visible = false;

    if (drag.snappedSlot !== null && drag.snappedStep !== null) {
      this.placeNoteOnStaff(drag.snappedSlot, drag.snappedStep, false, true);
    } else {
      this.setMiyoFeedback(
        'idle',
        'Notayı dizeğin biraz daha yakınına bırakırsan altın çizgiye mıknatıs gibi oturur!'
      );
    }
  }

  private anchorStageAt(worldPos: THREE.Vector3, faceCamera: boolean): void {
    this.stageTargetPos.copy(worldPos);
    if (faceCamera) {
      this.camera.getWorldPosition(_vec3B);
      const dx = _vec3B.x - worldPos.x;
      const dz = _vec3B.z - worldPos.z;
      const yaw = Math.atan2(dx, dz);
      this.stageTargetQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    } else {
      this.stageTargetQuat.identity();
    }

    if (!this.stageRoot.visible) {
      this.stageRoot.position.copy(this.stageTargetPos);
      this.stageRoot.quaternion.copy(this.stageTargetQuat);
    }

    this.stageRoot.visible = true;
    this.isAnchoredOnTable = true;
    this.isPlacementMode = false;
    this.reticleGroup.visible = false;
    pianoSynth.playMiyoMeow(0, 'happy');
    this.setMiyoFeedback(
      'happy',
      'Miyav! Masana yerleştik! Parmağınla ☰ Egzersizler tuşuna dokunup tüm 9 egzersizi seçebilirsin!'
    );
    this.emitSnapshot();
  }

  /**
   * Hand-First WebXR Tracking:
   * - Renders glowing articulated 25-joint bare hand meshes
   * - Supports direct index-finger POKE on all 3D buttons, menu tiles, A/B/C/D pads, 3D piano keys, 3D drum pad, and Miyo!
   * - Supports thumb-index PINCH to grab 3D notes onto the staff or confirm table placement!
   */
  private updateXRHandTracking(): void {
    let anyHandVisible = false;
    const pokables = this.getActivePokables();

    for (let i = 0; i < this.handTrackers.length; i++) {
      const tracker = this.handTrackers[i];
      const joints = tracker.hand.joints as Record<string, THREE.Object3D | undefined> | undefined;
      const indexTip = joints?.['index-finger-tip'];
      const thumbTip = joints?.['thumb-tip'];

      if (!indexTip || !thumbTip || !indexTip.visible || !thumbTip.visible) {
        tracker.cursorMesh.visible = false;
        tracker.humanHand.setVisible(false);
        tracker.activePokeId = null;
        continue;
      }

      anyHandVisible = true;

      // Update sculpted 3D human hand geometry (palm, fingers, knuckles, fingernails — zero GC)
      if (joints) {
        tracker.humanHand.updateFromJoints(joints);
      }

      indexTip.getWorldPosition(_vec3A);
      thumbTip.getWorldPosition(_vec3B);
      const pinchDist = _vec3A.distanceTo(_vec3B);

      // Subtle touch halo ring on fingertip (brightens when pinching or poking, stays unobtrusive otherwise)
      _vec3C.copy(_vec3A).add(_vec3B).multiplyScalar(0.5);
      const isActiveTouch = Boolean(tracker.heldNote || tracker.pinching || tracker.activePokeId);
      tracker.cursorMesh.visible = isActiveTouch || pinchDist < 0.055;
      if (tracker.cursorMesh.visible) {
        tracker.cursorMesh.position.copy(tracker.heldNote || tracker.pinching ? _vec3C : _vec3A);
        tracker.cursorMesh.quaternion.copy(this.camera.quaternion);
        tracker.cursorMesh.scale.setScalar(isActiveTouch ? 1.15 : 0.85);
        tracker.cursorMat.opacity = isActiveTouch ? 0.88 : 0.34;
      }

      // 1. Direct Index-Finger POKE detection when not dragging a note & not in table placement
      if (!this.isPlacementMode && !tracker.heldNote) {
        let pokedTarget: PokableTarget | null = null;
        for (const target of pokables) {
          // Convert fingertip world position into the button's local bounding box!
          target.mesh.updateWorldMatrix(true, false);
          _invMat4.copy(target.mesh.matrixWorld).invert();
          _localPos.copy(_vec3A).applyMatrix4(_invMat4);
          if (!target.mesh.geometry.boundingBox) {
            target.mesh.geometry.computeBoundingBox();
          }
          const bb = target.mesh.geometry.boundingBox;
          if (bb) {
            _box3.copy(bb).expandByScalar(0.012); // comfortable 1.2cm touch forgiveness
            if (_box3.containsPoint(_localPos)) {
              pokedTarget = target;
              break;
            }
          }
        }

        if (pokedTarget) {
          if (tracker.activePokeId !== pokedTarget.id) {
            tracker.activePokeId = pokedTarget.id;
            this.triggerPokable(pokedTarget);
          }
        } else {
          tracker.activePokeId = null;
        }
      }

      // 2. Thumb-Index PINCH detection (table placement + note tray grab-and-drop)
      const wasPinching = tracker.pinching;
      if (!wasPinching && pinchDist < 0.026) {
        tracker.pinching = true;
        this.onHandPinchStart(i, tracker, _vec3C);
      } else if (wasPinching && pinchDist > 0.038) {
        tracker.pinching = false;
        if (tracker.heldNote) {
          this.finishNoteDrag(tracker.heldNote);
          tracker.heldNote = null;
        }
      } else if (tracker.pinching && tracker.heldNote) {
        this.updateDraggedNotePosition(tracker.heldNote, _vec3C);
      }
    }

    if (anyHandVisible !== this.handTrackingActive) {
      this.handTrackingActive = anyHandVisible;
      this.emitSnapshot();
    }
  }

  private onHandPinchStart(handIdx: number, tracker: HandTrackerState, pinchWorldPos: THREE.Vector3): void {
    if (this.isPlacementMode && this.reticleHasHit) {
      this.reticleGroup.getWorldPosition(_vec3A);
      this.anchorStageAt(_vec3A, true);
      return;
    }

    // Grab nearest 3D note from the tray when Note Tray is active
    if (this.noteTrayGroup.visible && !this.isMenuOpen) {
      let closestItem: MRNotePaletteItem | null = null;
      let closestDist = 0.085;
      for (const hitMesh of this.trayNoteHitMeshes) {
        hitMesh.getWorldPosition(_vec3A);
        const d = _vec3A.distanceTo(pinchWorldPos);
        if (d < closestDist) {
          closestDist = d;
          closestItem = (hitMesh.userData as { item: MRNotePaletteItem }).item;
        }
      }
      if (closestItem) {
        tracker.heldNote = this.beginNoteDrag(
          handIdx === 0 ? 'hand0' : 'hand1',
          closestItem,
          pinchWorldPos
        );
      }
    }
  }

  private onXRControllerSelectStart(idx: number): void {
    if (this.isPlacementMode && this.reticleHasHit) {
      this.reticleGroup.getWorldPosition(_vec3A);
      this.anchorStageAt(_vec3A, true);
      return;
    }

    const controller = this.controllers[idx];
    _mat4.identity().extractRotation(controller.matrixWorld);
    _raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    _raycaster.ray.direction.set(0, 0, -1).applyMatrix4(_mat4);

    // 1. Check active pokable 3D targets (menu, action bar, choices, piano, drum, Miyo)
    const pokables = this.getActivePokables();
    const hitMeshes = pokables.map((p) => p.mesh);
    const hits = _raycaster.intersectObjects(hitMeshes, false);
    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      const target = pokables.find((p) => p.mesh === hitMesh);
      if (target) {
        this.triggerPokable(target);
        return;
      }
    }

    // 2. Check grab-and-drop note tray
    if (this.noteTrayGroup.visible && !this.isMenuOpen) {
      const noteHits = _raycaster.intersectObjects(this.trayNoteHitMeshes, false);
      if (noteHits.length > 0) {
        const { item } = noteHits[0].object.userData as { item: MRNotePaletteItem };
        this.controllerDragged[idx] = this.beginNoteDrag(
          idx === 0 ? 'ctrl0' : 'ctrl1',
          item,
          noteHits[0].point
        );
      }
    }
  }

  private onXRControllerSelectEnd(idx: number): void {
    const drag = this.controllerDragged[idx];
    if (drag) {
      this.finishNoteDrag(drag);
      this.controllerDragged[idx] = null;
    }
  }

  private updateXRControllerDrag(): void {
    for (let i = 0; i < 2; i++) {
      const drag = this.controllerDragged[i];
      if (!drag) continue;
      const controller = this.controllers[i];
      _mat4.identity().extractRotation(controller.matrixWorld);
      _raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
      _raycaster.ray.direction.set(0, 0, -1).applyMatrix4(_mat4);

      this.computeStaffDragPlane();
      if (_raycaster.ray.intersectPlane(_dragPlane, _hitPoint)) {
        this.updateDraggedNotePosition(drag, _hitPoint);
      }
    }
  }

  private computeStaffDragPlane(): void {
    this.staffFrame.getWorldPosition(_planePoint);
    _planeNormal.set(0, 0, 1).applyQuaternion(this.staffFrame.getWorldQuaternion(_quat)).normalize();
    _dragPlane.setFromNormalAndCoplanarPoint(_planeNormal, _planePoint);
  }

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.xrSession) return;
    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_pointerNdc, this.camera);

    if (this.isPlacementMode) {
      const tableHits = _raycaster.intersectObject(this.virtualTableHitMesh, false);
      if (tableHits.length > 0) {
        _vec3A.copy(tableHits[0].point);
        _vec3A.x = THREE.MathUtils.clamp(_vec3A.x, -0.42, 0.42);
        _vec3A.z = THREE.MathUtils.clamp(_vec3A.z, -0.24, 0.24);
        _vec3A.y = 0;
        this.anchorStageAt(_vec3A, false);
      }
      return;
    }

    // 1. Check all visible pokable 3D targets (Menu, Choices, Piano, Drum, Actions, Miyo)
    const pokables = this.getActivePokables();
    const hitMeshes = pokables.map((p) => p.mesh);
    const hits = _raycaster.intersectObjects(hitMeshes, false);
    if (hits.length > 0) {
      const target = pokables.find((p) => p.mesh === hits[0].object);
      if (target) {
        this.triggerPokable(target);
        return;
      }
    }

    // 2. Check grab-and-drop note tray
    if (this.noteTrayGroup.visible && !this.isMenuOpen) {
      const noteHits = _raycaster.intersectObjects(this.trayNoteHitMeshes, false);
      if (noteHits.length > 0) {
        const { item } = noteHits[0].object.userData as { item: MRNotePaletteItem };
        this.controls.enabled = false;
        this.activePointerId = e.pointerId;
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture error
        }
        this.activePointerDrag = this.beginNoteDrag('mouse', item, noteHits[0].point);
      }
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.xrSession) return;
    const now = performance.now();
    if (!this.activePointerDrag && now - this.lastPointerMoveTs < 36) return;
    this.lastPointerMoveTs = now;

    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_pointerNdc, this.camera);

    if (this.isPlacementMode) {
      const tableHits = _raycaster.intersectObject(this.virtualTableHitMesh, false);
      if (tableHits.length > 0) {
        this.reticleGroup.visible = true;
        this.reticleGroup.position.set(
          THREE.MathUtils.clamp(tableHits[0].point.x, -0.42, 0.42),
          0.002,
          THREE.MathUtils.clamp(tableHits[0].point.z, -0.24, 0.24)
        );
        this.reticleHasHit = true;
      }
      return;
    }

    if (this.activePointerDrag && e.pointerId === this.activePointerId) {
      this.computeStaffDragPlane();
      if (_raycaster.ray.intersectPlane(_dragPlane, _hitPoint)) {
        this.updateDraggedNotePosition(this.activePointerDrag, _hitPoint);
      }
      return;
    }

    const pokables = this.getActivePokables();
    const hoverTargets: THREE.Object3D[] = pokables.map((p) => p.mesh);
    if (this.noteTrayGroup.visible && !this.isMenuOpen) {
      hoverTargets.push(...this.trayNoteHitMeshes);
    }
    const hoverHits = _raycaster.intersectObjects(hoverTargets, false);
    this.renderer.domElement.style.cursor = hoverHits.length > 0 ? 'pointer' : 'grab';
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (!this.activePointerDrag || e.pointerId !== this.activePointerId) return;
    this.finishNoteDrag(this.activePointerDrag);
    this.activePointerDrag = null;
    this.activePointerId = null;
    this.controls.enabled = true;
    try {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  private readonly handleResize = (): void => {
    if (this.disposed || this.xrSession) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = this.computeResponsiveFov(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindDOMEvents(): void {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  private readonly renderFrame = (_time?: number, xrFrame?: XRFrame): void => {
    if (this.disposed) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // 1. WebXR Hit-Test (Real Table Detection on Quest 3S)
    if (xrFrame && this.xrSession) {
      const refSpace = this.renderer.xr.getReferenceSpace();
      if (!this.hitTestSourceRequested) {
        this.hitTestSourceRequested = true;
        void this.xrSession.requestReferenceSpace('viewer').then((viewerSpace) => {
          const sessionWithHit = this.xrSession as XRSession & {
            requestHitTestSource?: (opts: { space: XRReferenceSpace }) => Promise<XRHitTestSource>;
          };
          if (sessionWithHit?.requestHitTestSource) {
            return sessionWithHit.requestHitTestSource({ space: viewerSpace })?.then((source) => {
              if (source) {
                this.hitTestSource = source;
              }
            });
          }
          return undefined;
        }).catch(() => {});
      }

      if (this.isPlacementMode && this.hitTestSource && refSpace) {
        const hitResults = xrFrame.getHitTestResults(this.hitTestSource);
        if (hitResults.length > 0) {
          const pose = hitResults[0].getPose(refSpace);
          if (pose) {
            this.reticleGroup.visible = true;
            this.reticleGroup.position.set(
              pose.transform.position.x,
              pose.transform.position.y,
              pose.transform.position.z
            );
            this.reticleHasHit = true;
          }
        } else {
          this.reticleGroup.visible = false;
          this.reticleHasHit = false;
        }
      }

      this.updateXRHandTracking();
      this.updateXRControllerDrag();
    } else {
      this.controls.update();
    }

    // 2. Smoothly glide stageRoot to anchored table pose
    if (this.stageRoot.visible) {
      const k = 1 - Math.exp(-8 * dt);
      this.stageRoot.position.lerp(this.stageTargetPos, k);
      this.stageRoot.quaternion.slerp(this.stageTargetQuat, k);
    }

    // 3. Animate 3D Scottish Fold Miyo Sculpture, Conservatory Dust Motes & Acoustic FX
    this.miyoCat3D.update(elapsed, dt);
    this.conservatoryStage.update(elapsed);
    this.acousticFX.update(elapsed, dt);
    const springF = (1 - this.speechScale) * 48 - this.speechBounceVel * 7;
    this.speechBounceVel += springF * dt;
    this.speechScale = THREE.MathUtils.clamp(this.speechScale + this.speechBounceVel * dt, 0.72, 1.18);
    this.speechBubbleMesh.scale.setScalar(this.speechScale);
    this.speechBubbleMesh.position.y = 0.365 + Math.sin(elapsed * 2.4) * 0.004;

    // 4. Gentle idle float on note tray sculptures & placed notes
    if (this.noteTrayGroup.visible) {
      this.trayNoteGroups.forEach((grp, idx) => {
        grp.position.y = 0.024 + Math.sin(elapsed * 2.4 + idx * 0.65) * 0.003;
      });
    }
    this.placedNoteVisuals.forEach((v) => {
      if (v) {
        const s = THREE.MathUtils.damp(v.group.scale.x, 1, 9, dt);
        v.group.scale.setScalar(s);
      }
    });

    // 5. Spring recovery on all poked 3D buttons, choice pads, piano keys, & rhythm drum
    const allPokables = [...this.staticPokables, ...this.dynamicPokables];
    for (const p of allPokables) {
      if (p.kind !== 'miyo') {
        p.visualGroup.position.y = THREE.MathUtils.damp(p.visualGroup.position.y, p.restLocalY, 14, dt);
      }
    }

    // 6. Drum rim beat pulse glow
    if (this.rhythmDeckGroup.visible) {
      this.drumPulse = Math.max(0, this.drumPulse - dt * 3.5);
      this.drumRimMat.emissiveIntensity = 0.3 + this.drumPulse * 1.4;
    }

    // 7. Reticle shimmer
    if (this.reticleGroup.visible) {
      const s = 1 + Math.sin(elapsed * 4.5) * 0.06;
      this.reticleGroup.scale.set(s, 1, s);
    }

    // 8. Update 3D Fireworks, Pop-Up Stars, Confetti & Banners!
    this.camera.getWorldPosition(_vec3A);
    this.celebrationFX.update(dt, _vec3A);

    this.renderer.render(this.scene, this.camera);
  };

  private scheduleSoftwareTick(): void {
    if (this.disposed) return;
    this.renderFrame();
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.softwareTimerId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.softwareTimerId = window.setTimeout(() => this.scheduleSoftwareTick(), 80);
      }
    };
    this.softwareTimerId = window.setTimeout(poll, 8);
  }

  private emitSnapshot(): void {
    const entry =
      MR_EXERCISE_CATALOG.find((e) => e.id === this.exerciseId) ?? MR_EXERCISE_CATALOG[0];
    const levelDef =
      this.exerciseId === 'free'
        ? null
        : LEVEL_DEFINITIONS.find((l) => l.id === this.exerciseId) ?? null;
    const canSkipQuestion =
      this.mode === 'practice' &&
      !this.answeredCurrent &&
      this.currentQuestion?.kind === 'note_reading';
    const canRetryQuestion =
      this.mode === 'practice' &&
      this.answeredCurrent &&
      (this.currentQuestion?.kind === 'rhythm' || this.currentQuestion?.kind === 'time_signature');

    this.onStateChange({
      exerciseId: this.exerciseId,
      mode: this.mode,
      unlockedLevel: this.unlockedLevel,
      questionKind: this.currentQuestion?.kind,
      exerciseTitle:
        this.exerciseId === 'free'
          ? 'Serbest 3D Dizek'
          : `Seviye ${entry.shortCode} · ${entry.label}`,
      exerciseSubtitle: this.currentQuestion?.presentationBadge ?? entry.subtitle,
      questionPrompt: this.currentQuestion?.prompt ?? 'Notaları elinle tutup dizeğe bırak',
      miyoMood: this.miyoMood,
      miyoSpeech: this.miyoSpeech,
      isAnchoredOnTable: this.isAnchoredOnTable,
      isPlacementMode: this.isPlacementMode,
      isMenuOpen: this.isMenuOpen,
      isXRSessionActive: Boolean(this.xrSession),
      isXRSupported: this.isXRSupported,
      handTrackingActive: this.handTrackingActive,
      solvedCount: this.solvedCount,
      streakCount: this.streakCount,
      answeredCurrent: this.answeredCurrent,
      canSkipQuestion,
      canRetryQuestion,
      examQuestionNumber: this.examQuestionIndex + 1,
      examTotalQuestions: levelDef?.examQuestionCount ?? 10,
      examCorrectCount: this.examCorrectCount,
      examFinished: this.examFinished,
      examPassed: this.examPassed,
      examNewlyUnlockedLevel: this.examNewlyUnlockedLevel,
      rhythmPhase: this.rhythmPhase,
      stageAtmosphere: this.stageAtmosphere,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopRhythmTimers();
    this.renderer.setAnimationLoop(null);
    window.clearTimeout(this.softwareTimerId);
    if (this.speechTimer !== null) {
      window.clearTimeout(this.speechTimer);
    }

    if (this.xrSession) {
      void this.xrSession.end().catch(() => {});
      this.xrSession = null;
    }

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.controls.dispose();
    this.celebrationFX.dispose();
    this.conservatoryStage.dispose();
    this.acousticFX.dispose();
    this.hologramRhythm.dispose();
    this.miyoCat3D.dispose();
    this.handTrackers.forEach((ht) => ht.humanHand.dispose());
    if (this.humanHandAssets) {
      this.humanHandAssets.dispose();
      this.humanHandAssets = null;
    }
    this.speechBubbleTexture.dispose();
    if (this.currentHeaderTex) this.currentHeaderTex.dispose();
    if (this.currentDrumStatusTex) this.currentDrumStatusTex.dispose();
    this.dynamicChoiceTextures.forEach((t) => t.dispose());
    this.disposableTextures.forEach((t) => t.dispose());
    this.disposableGeometries.forEach((g) => g.dispose());
    this.disposableMaterials.forEach((m) => m.dispose());
    if (this.envTexture) this.envTexture.dispose();

    this.renderer.dispose();
    if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }
}
