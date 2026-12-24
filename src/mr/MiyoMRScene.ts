import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { curriculumRepository, getLevelDefinitions } from '../data/CurriculumRepository';
import { buildMeasurePlaybackEvents } from '../data/timeSignatureBank';
import { formatPercent, getLanguage, isEn } from '../i18n';
import {
  buildWrongChoiceExplanation,
  buildWrongDictationExplanation,
  buildWrongMultiNoteExplanation,
  buildWrongRhythmExplanation,
} from '../data/wrongAnswerExplainer';
import {
  clefDiatonicStepToMidi,
  ClefType,
  EarQuestion,
  ExerciseMode,
  getClefDisplayName,
  isBlackKey,
  LevelId,
  MAX_LEVEL_ID,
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
  getMRExerciseCatalog,
  getMRStaffSteps,
  MR_MAX_STAFF_STEP,
  MR_MIN_STAFF_STEP,
  MRBoardPlacementMode,
  MRExerciseId,
  MRExerciseMenuEntry,
  MRNotePaletteItem,
  MRSceneStateSnapshot,
} from './mrMusicData';
import {
  createBrushedMetalRoughnessMap,
  createHingedPianoKeyGeo,
  createMicroFrostedRoughnessMap,
  createProximityAura,
  createRoundedPlateGeo,
  createRoundedRimGeo,
  createSoftBacklightGlowMaterial,
  ProximityAuraHandle,
} from './mrSpatialGlass';
import {
  applyDynamicColorTextureSettings,
  applyUltraSharpColorTextureSettings,
  configureMRQuality,
  getMRQualityProfile,
} from './mrQualityConfig';

type SpatialButtonAction = 'menu' | 'mode' | 'board' | 'listen' | 'slow' | 'check' | 'clear' | 'next';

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
  hingePivot?: THREE.Object3D;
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
  hingePivot: THREE.Group;
  mat: THREE.MeshPhysicalMaterial;
  ledMat: THREE.MeshBasicMaterial;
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
const _vec3D = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();
const _upVec = new THREE.Vector3(0, 1, 0);
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _dragPlane = new THREE.Plane();
const _planeNormal = new THREE.Vector3();
const _planePoint = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _box3 = new THREE.Box3();
const _invMat4 = new THREE.Matrix4();

// Staff geometry constants (scaled cleanly by staffBoardRoot for panoramic whiteboard legibility)
const STAFF_WIDTH = 0.48;
const STAFF_LINE_STEP_Y = 0.0128; // distance between adjacent diatonic steps
const STAFF_BOTTOM_LINE_Y = -0.046; // Line 1 (Treble: E4=0, Bass: G2=0)
const STAFF_SLOT_X = [-0.085, -0.015, 0.055, 0.125];

// Giant whiteboard placement constants (desk stays compact under hands; whiteboard sits large & farther away)
const BOARD_FLOAT_SCALE = 2.65; // ~1.47m wide × 0.80m tall ceramic conservatory whiteboard
const BOARD_WALL_DEFAULT_SCALE = 2.95; // ~1.64m wide when mounted on the conservatory wall
const BOARD_WALL_MIN_SCALE = 2.35;
const BOARD_WALL_MAX_SCALE = 3.45;
const BOARD_FLOAT_OFFSET = new THREE.Vector3(0.0, 0.56, -1.62); // 1.62m behind desk center, eye level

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
  private virtualWallHitMesh!: THREE.Mesh;

  // Anchored Tabletop Stage (Desk under hands: Miyo + Menu + Action Bar + Active Workbench + 3D Fireworks)
  private readonly stageRoot = new THREE.Group();
  private readonly stageTargetPos = new THREE.Vector3(0, 0, 0);
  private readonly stageTargetQuat = new THREE.Quaternion();
  private readonly celebrationFX: MRCelebrationFX;
  private conservatoryStage!: MRConservatoryStage;
  private acousticFX!: MRAcousticFX;
  private hologramRhythm!: MRHologramRhythmPanel;
  private stageAtmosphere: 'concert' | 'passthrough' = 'concert';

  // Decoupled Giant Conservatory Whiteboard (Floats farther behind desk OR mounts flush to a room wall!)
  private readonly staffBoardRoot = new THREE.Group();
  private readonly boardTargetPos = new THREE.Vector3();
  private readonly boardTargetQuat = new THREE.Quaternion();
  private boardTargetScale = BOARD_FLOAT_SCALE;
  private boardMode: MRBoardPlacementMode = 'floating';
  private boardHoverGlowMesh!: THREE.Mesh;
  private boardWallBracketsGroup!: THREE.Group;

  // Staff Whiteboard Frame & Dual/Four Clef
  private readonly staffFrame = new THREE.Group();
  private readonly pitchStaffElementsGroup = new THREE.Group();
  private readonly placedNotesGroup = new THREE.Group();
  private readonly displayNotesGroup = new THREE.Group();
  private readonly slotGuideMeshes: THREE.Mesh[] = [];
  private clefPlaneMat!: THREE.MeshBasicMaterial;
  private trebleClefTex!: THREE.CanvasTexture;
  private altoClefTex: THREE.CanvasTexture | null = null;
  private tenorClefTex: THREE.CanvasTexture | null = null;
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

  // 3D Spatial Exercise Selector Panel (all 11 levels + Free Staff)
  private readonly exerciseMenuGroup = new THREE.Group();
  private menuTitleFaceMat: THREE.MeshBasicMaterial | null = null;
  private readonly menuTileVisuals = new Map<
    MRExerciseId,
    { faceMat: THREE.MeshBasicMaterial; entry: MRExerciseMenuEntry }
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

  // Interactive 3D Piano Keys (Level 7: Multi-Note)
  private readonly pianoKeys: PianoKeyEntry[] = [];
  private readonly pianoCLabelMats: Array<{ midi: number; mat: THREE.MeshBasicMaterial }> = [];
  private selectedPianoMidis: number[] = [];
  private readonly selectedMidiSet = new Set<number>();

  // Interactive 3D Note Tray (Level 8: Melodic Dictation & Free Staff)
  private readonly trayNoteHitMeshes: THREE.Mesh[] = [];
  private readonly trayNoteGroups: THREE.Group[] = [];
  private readonly trayLabelEntries: Array<{
    index: number;
    accentHex: number;
    mat: THREE.MeshBasicMaterial;
    hitMesh: THREE.Mesh;
  }> = [];
  private readonly placedNoteVisuals: Array<PlacedNoteVisual | null> = [null, null, null, null];
  private placedSteps: Array<number | null> = [null, null, null, null];

  // Interactive 3D Rhythm Drum Pad (Level 2: Rhythm Echo)
  private drumHeadMesh!: THREE.Mesh;
  private drumRimMat!: THREE.MeshStandardMaterial;
  private drumStatusMat!: THREE.MeshBasicMaterial;
  private drumStartFaceMat: THREE.MeshBasicMaterial | null = null;
  private currentDrumStatusTex: THREE.CanvasTexture | null = null;
  private rhythmPhase: 'idle' | 'countin' | 'recording' = 'idle';
  private rhythmRecordStartMs = 0;
  private rhythmRecordedBeats: number[] = [];
  private rhythmTimers: number[] = [];
  private cancelPendingNext: (() => void) | null = null;
  private cancelWrongReplay: (() => void) | null = null;
  private drumPulse = 0;

  // Pokable 3D targets registry (index-finger touch + mouse click + controller trigger)
  private staticPokables: PokableTarget[] = [];
  private dynamicPokables: PokableTarget[] = [];

  // Table & Wall placement reticles
  private readonly reticleGroup = new THREE.Group();
  private reticleHasHit = false;
  private readonly wallReticleGroup = new THREE.Group();
  private wallReticleHasHit = false;
  private wallReticleTargetScale = BOARD_FLOAT_SCALE;

  // Subtle golden aim ray when dragging a note from the desk tray onto a distant/wall-mounted board
  private handAimRayLine!: THREE.Line;
  private handAimRayPositions!: Float32Array;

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
  private readonly actionButtonFaceMats = new Map<
    SpatialButtonAction,
    { mat: THREE.MeshBasicMaterial; bg: string; border: string }
  >();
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
  private placementTarget: 'none' | 'table' | 'board' = 'none';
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

  // Shared PBR materials (with procedural brushed-metal & micro-frosted roughness maps)
  private brassMat!: THREE.MeshPhysicalMaterial;
  private walnutMat!: THREE.MeshPhysicalMaterial;
  private ebonyMat!: THREE.MeshPhysicalMaterial;
  private frostedGlassMat!: THREE.MeshPhysicalMaterial;
  private glassRimMat!: THREE.MeshStandardMaterial;
  private staffInkMat!: THREE.MeshStandardMaterial;
  private microFrostedRoughTex!: THREE.CanvasTexture;
  private showMiyo = true;
  private readonly handProximityAuras: ProximityAuraHandle[] = [];
  private desktopHoverAura!: ProximityAuraHandle;
  private pianoKeybedGlowMat!: THREE.MeshBasicMaterial;
  private pianoKeybedPulse = 0;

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
    this.scene.fog = new THREE.FogExp2(0x0b1221, 0.095);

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
      this.camera.position.set(0.0, 0.56, 1.12);
    } else {
      this.camera.position.set(0.0, 0.52, 0.98);
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.xr.enabled = true;
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    configureMRQuality({
      isSoftwareGl: this.isSoftwareGl,
      maxTextureSize: this.renderer.capabilities.maxTextureSize,
      maxAnisotropy: this.maxAniso,
    });

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Studio reflections (RoomEnvironment) for gleaming brass & lacquered piano keys (zero LTC shader overhead)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 1.2;
    pmrem.dispose();

    // OrbitControls for desktop/mobile 3D preview (frames both close tabletop controls & giant far whiteboard)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 0.27, -0.18);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.42;
    this.controls.maxDistance = 3.2;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.update();

    this.initMaterials();
    this.initLights();
    this.buildVirtualConservatoryTable();
    this.conservatoryStage = new MRConservatoryStage(this.maxAniso);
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
    const brushedRoughTex = this.trackTex(createBrushedMetalRoughnessMap(this.maxAniso));
    this.microFrostedRoughTex = this.trackTex(createMicroFrostedRoughnessMap(this.maxAniso));

    // Refined Satin Champagne-Titanium architectural trim (fast mobile-VR PBR)
    this.brassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdcc59e,
        metalness: 0.92,
        roughness: 0.24,
        roughnessMap: brushedRoughTex,
        clearcoat: 0.35,
        clearcoatRoughness: 0.14,
      })
    );

    // Brushed Anodized Obsidian-Graphite hardware body (PianoVision / Steinway slimline finish)
    this.walnutMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x131926,
        roughness: 0.34,
        roughnessMap: brushedRoughTex,
        metalness: 0.62,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
      })
    );

    // Mirror-gloss Steinway Ebony Piano Lacquer
    this.ebonyMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x090d16,
        roughness: 0.1,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      })
    );

    // VisionOS / PianoVision Translucent Sapphire-Tinted Spatial Glass (optimized for stereo 72-90 FPS)
    this.frostedGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1a3b66,
        emissive: 0x0b2340,
        emissiveIntensity: 0.2,
        roughness: 0.12,
        roughnessMap: this.microFrostedRoughTex,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.45,
        transparent: true,
        opacity: 0.48,
      })
    );

    // Hairline Luminous Tinted-Glass Bezel Rim (tempered glass edge light-catch)
    this.glassRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.42,
        metalness: 0.35,
        roughness: 0.14,
      })
    );

    this.staffInkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.32,
        metalness: 0.25,
      })
    );

    this.trebleClefTex = this.trackTex(createClefCanvasTexture('treble', this.maxAniso));
    this.bassClefTex = this.trackTex(createClefCanvasTexture('bass', this.maxAniso));
    this.accTextures = {
      sharp: this.trackTex(createAccidentalCanvasTexture('sharp', this.maxAniso)),
      flat: this.trackTex(createAccidentalCanvasTexture('flat', this.maxAniso)),
      natural: this.trackTex(createAccidentalCanvasTexture('natural', this.maxAniso)),
    };
  }

  private initLights(): void {
    const q = getMRQualityProfile();
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.92);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ea, 2.05);
    keyLight.position.set(1.15, 2.3, 1.45);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
      keyLight.shadow.camera.left = -0.95;
      keyLight.shadow.camera.right = 0.95;
      keyLight.shadow.camera.top = 0.95;
      keyLight.shadow.camera.bottom = -0.95;
      keyLight.shadow.camera.near = 0.2;
      keyLight.shadow.camera.far = 4.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.016;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
    rimLight.position.set(-1.35, 1.4, -1.25);
    this.scene.add(rimLight);
  }

  private buildVirtualConservatoryTable(): void {
    const q = getMRQualityProfile();
    const tSize = q.surfaceMapSize; // 4096×4096 (4K) on GPU, 512 on software GL
    const half = tSize * 0.5;
    const tableCanvas = document.createElement('canvas');
    tableCanvas.width = tSize;
    tableCanvas.height = tSize;
    const tctx = tableCanvas.getContext('2d');
    if (tctx) {
      // Sleek matte obsidian-slate architectural desk finish at 4K UHD
      const grad = tctx.createRadialGradient(half, half, tSize * 0.06, half, half, tSize * 0.66);
      grad.addColorStop(0, '#171e2d');
      grad.addColorStop(0.65, '#0f1420');
      grad.addColorStop(1, '#090d16');
      tctx.fillStyle = grad;
      tctx.fillRect(0, 0, tSize, tSize);
      const lineCount = q.supports4K ? 256 : 64;
      tctx.strokeStyle = 'rgba(255, 255, 255, 0.018)';
      tctx.lineWidth = Math.max(1, tSize / 2048);
      for (let i = 0; i < lineCount; i++) {
        const y = (i / lineCount) * tSize;
        tctx.beginPath();
        tctx.moveTo(0, y);
        tctx.lineTo(tSize, y);
        tctx.stroke();
      }
    }
    const tableTex = this.trackTex(new THREE.CanvasTexture(tableCanvas));
    applyUltraSharpColorTextureSettings(tableTex, this.maxAniso);

    const tabletopMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: tableTex,
        color: 0x25639a,
        emissive: 0x0c2d4d,
        emissiveIntensity: 0.22,
        roughness: 0.09,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.6,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );

    const tableSlab = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(1.92, 1.16, 0.036, 0.06, 0.004, 'xz')),
      tabletopMat
    );
    tableSlab.position.set(0, -0.018, 0.02);
    tableSlab.receiveShadow = true;
    tableSlab.renderOrder = 3;
    this.virtualEnvGroup.add(tableSlab);

    const trim = new THREE.Mesh(
      this.trackGeo(createRoundedRimGeo(1.922, 1.162, 0.06, 0.0024, 'xz')),
      this.glassRimMat
    );
    trim.position.set(0, -0.001, 0.02);
    this.virtualEnvGroup.add(trim);

    this.virtualTableHitMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.86, 1.12)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    this.virtualTableHitMesh.rotation.x = -Math.PI / 2;
    this.virtualTableHitMesh.position.set(0, 0.001, 0.02);
    this.virtualEnvGroup.add(this.virtualTableHitMesh);

    // Invisible curved wall collider matching the Conservatory Stage rear wall arc for desktop wall-mounting
    this.virtualWallHitMesh = new THREE.Mesh(
      this.trackGeo(
        new THREE.CylinderGeometry(2.26, 2.26, 2.25, 36, 1, true, Math.PI * 0.72, Math.PI * 0.56)
      ),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false, side: THREE.BackSide }))
    );
    this.virtualWallHitMesh.position.set(0, 0.65, 0.15);
    this.virtualEnvGroup.add(this.virtualWallHitMesh);

    this.scene.add(this.virtualEnvGroup);
  }

  private buildPlacementReticle(): void {
    // 1. Horizontal golden table ring reticle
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

    // 2. Vertical rectangular golden wall-mount preview frame for placing the giant whiteboard
    const rw = 0.556;
    const rh = 0.302;
    const frameFill = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(rw, rh)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    const borderThick = 0.011;
    const borderMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
      })
    );
    const topBar = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(rw + borderThick, borderThick)), borderMat);
    topBar.position.y = rh * 0.5;
    const botBar = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(rw + borderThick, borderThick)), borderMat);
    botBar.position.y = -rh * 0.5;
    const leftBar = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(borderThick, rh)), borderMat);
    leftBar.position.x = -rw * 0.5;
    const rightBar = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(borderThick, rh)), borderMat);
    rightBar.position.x = rw * 0.5;

    this.wallReticleGroup.add(frameFill, topBar, botBar, leftBar, rightBar);
    this.wallReticleGroup.visible = false;
    this.scene.add(this.wallReticleGroup);

    // 3. Distant hand-pinch aim laser line (connects hand at desk to giant whiteboard during dictation drag)
    this.handAimRayPositions = new Float32Array(6);
    const aimGeo = this.trackGeo(new THREE.BufferGeometry());
    aimGeo.setAttribute('position', new THREE.BufferAttribute(this.handAimRayPositions, 3));
    this.handAimRayLine = new THREE.Line(
      aimGeo,
      this.trackMat(
        new THREE.LineBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.78,
        })
      )
    );
    this.handAimRayLine.frustumCulled = false;
    this.handAimRayLine.visible = false;
    this.scene.add(this.handAimRayLine);
  }

  private buildTabletopStage(): void {
    // 1. Soft radial contact shadow plane (512×512 on GPU for clean gradient & minimal VRAM)
    const q = getMRQualityProfile();
    const sSize = q.supports4K ? 512 : 256;
    const sHalf = sSize * 0.5;
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = sSize;
    shadowCanvas.height = sSize;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(sHalf, sHalf, sSize * 0.086, sHalf, sHalf, sHalf * 0.98);
      grad.addColorStop(0, 'rgba(4, 8, 18, 0.56)');
      grad.addColorStop(0.65, 'rgba(4, 8, 18, 0.22)');
      grad.addColorStop(1, 'rgba(4, 8, 18, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, sSize, sSize);
    }
    const shadowTex = this.trackTex(new THREE.CanvasTexture(shadowCanvas));
    applyUltraSharpColorTextureSettings(shadowTex, this.maxAniso);
    const contactShadow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.06, 0.66)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.26,
        })
      )
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.0015, 0.04);
    this.stageRoot.add(contactShadow);

    // 2. Crystal-Clear Colored Tinted-Glass Floating Console Desk Plate (sapphire-aqua architectural glass)
    const coloredDeskGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e6091,
        emissive: 0x0e3b5c,
        emissiveIntensity: 0.26,
        roughness: 0.07,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        reflectivity: 1.0,
        envMapIntensity: 1.75,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    const matBase = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.92, 0.46, 0.006, 0.036, 0.0018, 'xz')),
      coloredDeskGlassMat
    );
    matBase.position.set(0.01, 0.004, 0.075);
    matBase.receiveShadow = true;
    matBase.renderOrder = 4;
    this.stageRoot.add(matBase);

    const deskGlassEdgeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.68,
        metalness: 0.25,
        roughness: 0.1,
        transparent: true,
        opacity: 0.86,
      })
    );
    const matBorder = new THREE.Mesh(
      this.trackGeo(createRoundedRimGeo(0.922, 0.462, 0.036, 0.0016, 'xz')),
      deskGlassEdgeMat
    );
    matBorder.position.set(0.01, 0.0072, 0.075);
    this.stageRoot.add(matBorder);

    // 3. Miyo Standee Pedestal & 3D Speech Bubble (Left Wing — optional toggle for pure PianoVision mode)
    this.buildMiyoPedestalAndBubble();

    // 4. Frameless Architectural Gallery Giant Music Whiteboard (Decoupled in staffBoardRoot)
    this.buildStaffEasel();

    // 5. Monochrome Smoked-Glass Spatial Action Bar
    this.buildSpatialActionBar();

    // 6. Floating Rounded Smoked-Glass 3D Exercise Selector Panel
    this.buildExerciseMenuPanel();

    // 7. Foreground Workbenches (Choice Pads, Hinged 3D Piano, Grab-and-Drop Note Tray, Rhythm Pad)
    this.choiceDeckGroup.position.set(0.05, 0.012, 0.185);
    this.stageRoot.add(this.choiceDeckGroup);

    this.buildPianoWorkbench();
    this.buildNoteTrayWorkbench();
    this.buildRhythmDrumWorkbench();

    // 8. PianoVision Fingertip & Hover Proximity Glow Auras
    this.desktopHoverAura = createProximityAura();
    this.scene.add(this.desktopHoverAura.mesh);
    for (let i = 0; i < 2; i++) {
      const aura = createProximityAura();
      this.scene.add(aura.mesh);
      this.handProximityAuras.push(aura);
    }

    this.scene.add(this.stageRoot);
  }

  private buildMiyoPedestalAndBubble(): void {
    this.miyoGroup.position.set(-0.34, 0.009, -0.055);
    this.miyoGroup.rotation.y = 0.28;

    // Sleek smoked-obsidian glass pedestal disc + hairline satin champagne ring
    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.084, 0.092, 0.012, 64)),
      this.ebonyMat
    );
    plinth.position.y = 0.006;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.miyoGroup.add(plinth);

    const brassCollar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.085, 0.0018, 16, 72)),
      this.brassMat
    );
    brassCollar.rotation.x = Math.PI / 2;
    brassCollar.position.y = 0.012;
    this.miyoGroup.add(brassCollar);

    // Full 3D Sculpted Animated Scottish Fold Miyo Sculpture seated atop the sleek glass plinth
    this.miyoCat3D = new MiyoCat3D(this.maxAniso);
    this.miyoCat3D.root.position.set(0, 0.012, 0);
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
    // Decoupled ultra-slim Architectural Gallery Music Whiteboard mounted in top-level staffBoardRoot
    // so it floats grandly across the room OR mounts flush onto any real room wall!
    this.staffFrame.position.set(0, 0, 0);
    this.staffFrame.rotation.set(0, 0, 0);
    this.staffBoardRoot.add(this.staffFrame);

    // 1. Soft Architectural Ambient Backlight Halo (subtle museum display glow behind the floating/wall board)
    const backlightPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.68, 0.41)),
      this.trackMat(createSoftBacklightGlowMaterial(0xf8fafc, 0.2))
    );
    backlightPlane.position.z = -0.02;
    backlightPlane.renderOrder = 1;
    this.staffFrame.add(backlightPlane);

    // 2. Ultra-Slim Rounded Beveled Satin-Obsidian Aluminum Backing Chassis
    const outerFrame = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.556, 0.302, 0.011, 0.022, 0.0024, 'xy')),
      this.walnutMat
    );
    outerFrame.position.z = -0.009;
    outerFrame.castShadow = false;
    outerFrame.receiveShadow = false;
    this.staffFrame.add(outerFrame);

    // 3. Rounded Pure-Ivory Micro-Ceramic Conservatory Whiteboard Surface
    const innerBoard = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.534, 0.28, 0.007, 0.017, 0.0014, 'xy')),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xfaf9f5,
          roughness: 0.36,
          roughnessMap: this.microFrostedRoughTex,
          metalness: 0.02,
          clearcoat: 0.22,
          clearcoatRoughness: 0.26,
        })
      )
    );
    innerBoard.position.z = -0.0025;
    innerBoard.receiveShadow = true;
    this.staffFrame.add(innerBoard);

    // 4. Continuous Hairline Satin-Champagne Perimeter Bezel Rim (zero boxy corner seams)
    const bezelRim = new THREE.Mesh(
      this.trackGeo(createRoundedRimGeo(0.557, 0.303, 0.022, 0.0018, 'xy')),
      this.brassMat
    );
    bezelRim.position.z = -0.003;
    this.staffFrame.add(bezelRim);

    // 5. Minimalist Floating Hover-Light Strip beneath bottom edge (shown when floating; hidden on wall)
    this.boardHoverGlowMesh = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.26, 0.004, 0.004, 0.002, 0.0008, 'xy')),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0.78,
        })
      )
    );
    this.boardHoverGlowMesh.position.set(0, -0.162, -0.001);
    this.staffFrame.add(this.boardHoverGlowMesh);

    // 6. Architectural Brushed-Metal Wall-Mount Standoff Cylinders (shown when pinned flush to a wall)
    this.boardWallBracketsGroup = new THREE.Group();
    const standoffGeo = this.trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.016, 18));
    for (const bx of [-0.215, 0.215]) {
      for (const by of [-0.112, 0.112]) {
        const bracket = new THREE.Mesh(standoffGeo, this.brassMat);
        bracket.rotation.x = Math.PI / 2;
        bracket.position.set(bx, by, -0.019);
        this.boardWallBracketsGroup.add(bracket);
      }
    }
    this.boardWallBracketsGroup.visible = false;
    this.staffFrame.add(this.boardWallBracketsGroup);

    // 7. Sleek Floating VisionOS Smoked-Glass Header Capsule crowning the top of the whiteboard
    this.headerBannerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
      })
    );
    const headerMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.48, 0.07)),
      this.headerBannerMat
    );
    headerMesh.position.set(0, 0.2, 0.004);
    this.staffFrame.add(headerMesh);

    // 8. 5 Crisp Dark-Ink Cylindrical Staff Lines + Clef grouped so Level 02 Rhythm Board can swap cleanly
    this.staffFrame.add(this.pitchStaffElementsGroup);

    const lineGeo = this.trackGeo(new THREE.CylinderGeometry(0.002, 0.002, STAFF_WIDTH - 0.016, 20));
    for (let i = 0; i < 5; i++) {
      const step = i * 2;
      const lineMesh = new THREE.Mesh(lineGeo, this.staffInkMat);
      lineMesh.rotation.z = Math.PI / 2;
      lineMesh.position.set(0, this.stepToLocalY(step), 0.0055);
      this.pitchStaffElementsGroup.add(lineMesh);
    }

    // Dynamic Treble / Alto / Tenor / Bass Clef Plane in dark conservatory ink
    this.clefPlaneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.trebleClefTex,
        transparent: true,
        depthWrite: false,
      })
    );
    // Exact height = 16 diatonic steps centered on Line 3 (step = 4)
    const clefPlaneHeight = STAFF_LINE_STEP_Y * 16; // 0.2048m local (scales with staffBoardRoot!)
    const clefPlaneWidth = clefPlaneHeight * 0.5;
    const clefPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(clefPlaneWidth, clefPlaneHeight)),
      this.clefPlaneMat
    );
    clefPlane.position.set(-0.18, this.stepToLocalY(4), 0.011);
    this.pitchStaffElementsGroup.add(clefPlane);

    // Crisp Whiteboard Rhythm & Time-Signature Engraving Board (Level 02)
    this.hologramRhythm = new MRHologramRhythmPanel(this.maxAniso);
    this.staffFrame.add(this.hologramRhythm.mesh);

    // 4 Vertical Slot Guides (shown in Dictation & Free Sandbox)
    const slotGuideGeo = this.trackGeo(new THREE.PlaneGeometry(0.056, 0.195));
    for (let s = 0; s < STAFF_SLOT_X.length; s++) {
      const guideMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xd97706,
          transparent: true,
          opacity: 0.13,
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
          color: 0xd97706,
          transparent: true,
          opacity: 0.65,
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
          color: 0xb45309,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      )
    );
    this.ghostNoteGroup.add(ghostRing);

    this.ghostLedgerMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0019, 0.0019, 0.05, 10)),
      this.staffInkMat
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

    // Initialize floating whiteboard pose behind the tabletop stage and attach to scene root
    this.computeFloatingBoardPose(this.boardTargetPos, this.boardTargetQuat);
    this.boardTargetScale = BOARD_FLOAT_SCALE;
    this.staffBoardRoot.position.copy(this.boardTargetPos);
    this.staffBoardRoot.quaternion.copy(this.boardTargetQuat);
    this.staffBoardRoot.scale.setScalar(this.boardTargetScale);
    this.scene.add(this.staffBoardRoot);
  }

  private getActionButtonLabel(action: SpatialButtonAction): string {
    const en = isEn();
    switch (action) {
      case 'menu':
        return en ? '☰ Levels' : '☰ Seviyeler';
      case 'mode':
        return this.mode === 'exam'
          ? en
            ? '★ In Exam'
            : '★ Testte'
          : en
            ? '🎓 Exam'
            : '🎓 Test';
      case 'board':
        if (this.placementTarget === 'board') {
          return en ? '✕ Cancel' : '✕ İptal';
        }
        return this.boardMode === 'wall'
          ? en
            ? '☁ Float'
            : '☁ Havada'
          : en
            ? '🪧 Wall'
            : '🪧 Duvar';
      case 'listen':
        return en ? '▶ Listen' : '▶ Dinle';
      case 'slow':
        return en ? '♪ Slow' : '♪ Yavaş';
      case 'check':
        return en ? '✓ Check' : '✓ Kontrol';
      case 'clear':
        return en ? '↺ Clear' : '↺ Sil';
      case 'next':
        return en ? '→ Next' : '→ Sonraki';
    }
  }

  private buildSpatialActionBar(): void {
    // Cohesive VisionOS / PianoVision Monochrome Smoked Spatial Glass palette
    // (restrained champagne/emerald accent rim ONLY on primary musical actions — zero arcade rainbow clutter!)
    const buttonConfigs: Array<{ action: SpatialButtonAction; bg: string; border: string }> = [
      { action: 'menu', bg: 'rgba(22, 30, 46, 0.90)', border: 'rgba(255, 255, 255, 0.26)' },
      { action: 'mode', bg: 'rgba(22, 30, 46, 0.90)', border: 'rgba(255, 255, 255, 0.24)' },
      { action: 'board', bg: 'rgba(22, 30, 46, 0.90)', border: 'rgba(125, 211, 252, 0.42)' },
      { action: 'listen', bg: 'rgba(34, 38, 52, 0.92)', border: 'rgba(226, 192, 125, 0.78)' },
      { action: 'slow', bg: 'rgba(22, 30, 46, 0.90)', border: 'rgba(255, 255, 255, 0.24)' },
      { action: 'check', bg: 'rgba(14, 42, 40, 0.90)', border: 'rgba(52, 211, 153, 0.68)' },
      { action: 'clear', bg: 'rgba(22, 30, 46, 0.90)', border: 'rgba(255, 255, 255, 0.20)' },
      { action: 'next', bg: 'rgba(22, 30, 46, 0.90)', border: 'rgba(255, 255, 255, 0.28)' },
    ];

    const strip = new THREE.Group();
    strip.position.set(0.05, 0.028, 0.038);

    const spacing = 0.09;
    const startX = -((buttonConfigs.length - 1) * spacing) / 2;
    const keyCapGeo = this.trackGeo(createRoundedPlateGeo(0.083, 0.044, 0.012, 0.011, 0.002, 'xz'));

    buttonConfigs.forEach((cfg, idx) => {
      const x = startX + idx * spacing;
      const btnGroup = new THREE.Group();
      btnGroup.position.set(x, 0, 0);

      const keyCap = new THREE.Mesh(keyCapGeo, this.frostedGlassMat);
      keyCap.castShadow = true;
      btnGroup.add(keyCap);

      const labelTex = createBadgeCanvasTexture(
        this.getActionButtonLabel(cfg.action),
        cfg.bg,
        '#F8FAFC',
        cfg.border,
        260,
        96,
        this.maxAniso
      );
      const topFaceMat = this.trackMat(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }));
      this.actionButtonFaceMats.set(cfg.action, { mat: topFaceMat, bg: cfg.bg, border: cfg.border });
      if (cfg.action === 'mode') {
        this.modeButtonFaceMat = topFaceMat;
      }
      const topFace = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.08, 0.042)),
        topFaceMat
      );
      topFace.rotation.x = -Math.PI / 2;
      topFace.position.y = 0.0066;
      btnGroup.add(topFace);

      // Generous collider for bare-hand fingertip poke & controller ray
      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.085, 0.042, 0.05)),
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
   * Floating Rounded Smoked-Glass 3D Exercise Selector Panel containing ALL 18 MİYO curriculum levels + Free Staff.
   */
  private buildExerciseMenuPanel(): void {
    this.exerciseMenuGroup.position.set(0.06, 0.295, 0.055);
    this.exerciseMenuGroup.rotation.x = -0.12;
    this.exerciseMenuGroup.visible = false;

    // Rounded beveled smoked-glass console backing + continuous hairline pearlescent edge rim
    const panelInner = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.758, 0.468, 0.011, 0.028, 0.0024, 'xy')),
      this.frostedGlassMat
    );
    panelInner.position.z = -0.009;
    this.exerciseMenuGroup.add(panelInner);

    const panelRim = new THREE.Mesh(
      this.trackGeo(createRoundedRimGeo(0.76, 0.47, 0.028, 0.0018, 'xy')),
      this.glassRimMat
    );
    panelRim.position.z = -0.003;
    this.exerciseMenuGroup.add(panelRim);

    // Header title strip
    const titleTex = createBadgeCanvasTexture(
      isEn()
        ? 'MİYO · ALL 18 LEVELS + FREE STAVE'
        : 'MİYO · TÜM 18 SEVİYE + SERBEST DİZEK',
      'rgba(20, 28, 44, 0.90)',
      '#F8FAFC',
      'rgba(226, 192, 125, 0.48)',
      680,
      72,
      this.maxAniso
    );
    this.menuTitleFaceMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: titleTex, transparent: true })
    );
    const titlePlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.68, 0.05)),
      this.menuTitleFaceMat
    );
    titlePlane.position.set(0, 0.19, 0.005);
    this.exerciseMenuGroup.add(titlePlane);

    // 5 columns × 4 rows of rounded beveled 3D tactile hand-pokable exercise tiles
    const cols = 5;
    const tileW = 0.132;
    const tileH = 0.072;
    const gapX = 0.012;
    const gapY = 0.012;
    const totalW = cols * tileW + (cols - 1) * gapX;
    const tileGeo = this.trackGeo(createRoundedPlateGeo(tileW, tileH, 0.011, 0.011, 0.0018, 'xy'));

    getMRExerciseCatalog().forEach((entry, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = -totalW / 2 + tileW / 2 + col * (tileW + gapX);
      const y = 0.116 - row * (tileH + gapY);

      const tileGroup = new THREE.Group();
      tileGroup.position.set(x, y, 0.01);

      const body = new THREE.Mesh(tileGeo, this.ebonyMat);
      tileGroup.add(body);

      const unlocked = this.isExerciseUnlocked(entry.id);
      const tex = createChoicePadTexture(
        entry.label,
        unlocked ? entry.subtitle : isEn() ? 'Pass exam to unlock' : 'Test ile açılır',
        unlocked ? entry.shortCode : '🔒',
        !unlocked ? 'locked' : entry.id === this.exerciseId ? 'active' : 'idle',
        this.maxAniso,
        280,
        172
      );
      const faceMat = this.trackMat(
        new THREE.MeshBasicMaterial({ map: tex, transparent: true })
      );
      const face = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(tileW - 0.002, tileH - 0.002)),
        faceMat
      );
      face.position.z = 0.0064;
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
   * Workbench B: Steinway / PianoVision Sculpted Hinged 3D Piano Keyboard (C4–C6)
   * with glossy lacquered beveled keys, rear-hinge pivot action, and glowing keybed LED guide bar!
   */
  private buildPianoWorkbench(): void {
    this.pianoDeckGroup.position.set(0.05, 0.01, 0.185);
    this.pianoDeckGroup.visible = false;

    // Rounded Steinway obsidian-lacquer slimline piano chassis
    const frame = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.692, 0.164, 0.022, 0.018, 0.0032, 'xz')),
      this.ebonyMat
    );
    frame.position.y = 0.011;
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.pianoDeckGroup.add(frame);

    // Hairline brushed champagne-titanium trim along top bezel
    const rail = new THREE.Mesh(
      this.trackGeo(createRoundedRimGeo(0.694, 0.166, 0.018, 0.0014, 'xz')),
      this.brassMat
    );
    rail.position.y = 0.021;
    this.pianoDeckGroup.add(rail);

    // Subtle dark crimson felt keybed damper strip + PianoVision luminous ambient keybed light bar
    const feltStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.642, 0.003, 0.007)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.92, metalness: 0.0 }))
    );
    feltStrip.position.set(0, 0.024, -0.057);
    this.pianoDeckGroup.add(feltStrip);

    this.pianoKeybedGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.32,
      })
    );
    const keybedLightBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.642, 0.0022, 0.004)),
      this.pianoKeybedGlowMat
    );
    keybedLightBar.position.set(0, 0.0255, -0.064);
    this.pianoDeckGroup.add(keybedLightBar);

    // Build 15 hinged beveled white keys (C4=60 to C6=84) + 10 hinged beveled Steinway black keys
    const startMidi = 60;
    const endMidi = 84;
    const whiteMidis: number[] = [];
    for (let m = startMidi; m <= endMidi; m++) {
      if (!isBlackKey(m)) whiteMidis.push(m);
    }

    const whiteKeyW = 0.04;
    const whiteKeyLen = 0.126;
    const whiteGap = 0.0028;
    const totalW = whiteMidis.length * (whiteKeyW + whiteGap) - whiteGap;
    const startX = -totalW / 2 + whiteKeyW / 2;
    const hingeZ = -0.056;

    const whiteGeo = this.trackGeo(createHingedPianoKeyGeo(whiteKeyW, 0.017, whiteKeyLen, false));
    const blackKeyLen = 0.078;
    const blackGeo = this.trackGeo(createHingedPianoKeyGeo(0.025, 0.021, blackKeyLen, true));
    const whiteLedGeo = this.trackGeo(new THREE.BoxGeometry(whiteKeyW * 0.72, 0.002, 0.006));
    const blackLedGeo = this.trackGeo(new THREE.BoxGeometry(0.018, 0.002, 0.005));

    const whiteXByMidi = new Map<number, number>();
    whiteMidis.forEach((midi, idx) => {
      const x = startX + idx * (whiteKeyW + whiteGap);
      whiteXByMidi.set(midi, x);

      const hingePivot = new THREE.Group();
      hingePivot.position.set(x, 0.031, hingeZ);
      this.pianoDeckGroup.add(hingePivot);

      const mat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xf9f8f4,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.11,
          metalness: 0.02,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        })
      );
      const mesh = new THREE.Mesh(whiteGeo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      hingePivot.add(mesh);

      // PianoVision-style per-key luminous LED guide indicator right at the key hinge
      const ledMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.08,
        })
      );
      const led = new THREE.Mesh(whiteLedGeo, ledMat);
      led.position.set(x, 0.041, hingeZ - 0.005);
      this.pianoDeckGroup.add(led);

      // Clean minimalist C4 / C5 / C6 (Do4 / Do5 / Do6) engraving near key lip
      if (midi % 12 === 0) {
        const lblText = isEn()
          ? midi === 60
            ? 'C4'
            : midi === 72
              ? 'C5'
              : 'C6'
          : midi === 60
            ? 'Do4'
            : midi === 72
              ? 'Do5'
              : 'Do6';
        const lblTex = createBadgeCanvasTexture(
          lblText,
          'rgba(226, 232, 240, 0.85)',
          '#0F172A',
          'rgba(148, 163, 184, 0.45)',
          96,
          48,
          this.maxAniso
        );
        const lblMat = this.trackMat(new THREE.MeshBasicMaterial({ map: lblTex, transparent: true }));
        this.pianoCLabelMats.push({ midi, mat: lblMat });
        const lbl = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.03, 0.015)), lblMat);
        lbl.rotation.x = -Math.PI / 2;
        lbl.position.set(0, 0.009, whiteKeyLen - 0.018);
        mesh.add(lbl);
      }

      this.pianoKeys.push({ midi, isBlack: false, mesh, hingePivot, mat, ledMat, restY: 0.031 });
      this.staticPokables.push({
        id: `piano-${midi}`,
        mesh,
        visualGroup: hingePivot,
        restLocalY: 0.031,
        hingePivot,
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

      const hingePivot = new THREE.Group();
      hingePivot.position.set(x, 0.043, hingeZ);
      this.pianoDeckGroup.add(hingePivot);

      const mat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0b0f18,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.16,
          metalness: 0.14,
          clearcoat: 0.95,
          clearcoatRoughness: 0.08,
        })
      );
      const mesh = new THREE.Mesh(blackGeo, mat);
      mesh.castShadow = true;
      hingePivot.add(mesh);

      const ledMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.08,
        })
      );
      const led = new THREE.Mesh(blackLedGeo, ledMat);
      led.position.set(x, 0.055, hingeZ - 0.004);
      this.pianoDeckGroup.add(led);

      this.pianoKeys.push({ midi: m, isBlack: true, mesh, hingePivot, mat, ledMat, restY: 0.043 });
      this.staticPokables.push({
        id: `piano-${m}`,
        mesh,
        visualGroup: hingePivot,
        restLocalY: 0.043,
        hingePivot,
        kind: 'piano_key',
        payload: m,
        cooldownMs: 180,
        lastTriggeredAt: 0,
      });
    }

    this.stageRoot.add(this.pianoDeckGroup);
  }

  /**
   * Workbench C: Sleek Rounded Smoked-Glass Grab-and-Drop 3D Note Tray for Dictation & Free Staff.
   */
  private buildNoteTrayWorkbench(): void {
    this.noteTrayGroup.position.set(0.05, 0.01, 0.185);
    this.noteTrayGroup.visible = false;

    const trayBed = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.68, 0.104, 0.014, 0.022, 0.0024, 'xz')),
      this.frostedGlassMat
    );
    trayBed.position.y = 0.007;
    trayBed.castShadow = true;
    trayBed.receiveShadow = true;
    this.noteTrayGroup.add(trayBed);

    const trayRail = new THREE.Mesh(
      this.trackGeo(createRoundedRimGeo(0.682, 0.106, 0.022, 0.0014, 'xz')),
      this.glassRimMat
    );
    trayRail.position.y = 0.014;
    this.noteTrayGroup.add(trayRail);

    const staffSteps = getMRStaffSteps();
    const count = staffSteps.length;
    const span = 0.58;

    staffSteps.forEach((item, index) => {
      const t = index / (count - 1);
      const x = -span / 2 + t * span;

      const noteHolder = new THREE.Group();
      noteHolder.position.set(x, 0.022, 0);

      const { group: sculpture, labelMat } = this.create3DNoteSculptureWithMat(item, true);
      noteHolder.add(sculpture);

      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.038, 12, 10)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.y = 0.024;
      hitMesh.userData = { kind: 'tray_note', item };
      noteHolder.add(hitMesh);

      if (labelMat) {
        this.trayLabelEntries.push({
          index,
          accentHex: item.accentHex,
          mat: labelMat,
          hitMesh,
        });
      }

      this.trayNoteHitMeshes.push(hitMesh);
      this.trayNoteGroups.push(noteHolder);
      this.noteTrayGroup.add(noteHolder);
    });

    this.stageRoot.add(this.noteTrayGroup);
  }

  /**
   * Workbench D: Sleek Obsidian-Glass Acoustic Rhythm Tap Pad with Luminous LED Pulse Ring.
   */
  private buildRhythmDrumWorkbench(): void {
    this.rhythmDeckGroup.position.set(0.05, 0.01, 0.185);
    this.rhythmDeckGroup.visible = false;

    const base = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.114, 0.124, 0.024, 72)),
      this.ebonyMat
    );
    base.position.set(0.07, 0.012, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    this.rhythmDeckGroup.add(base);

    // Crisp luminous champagne-gold acoustic beat ring (pulses on metronome & taps)
    this.drumRimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2c07d,
        emissive: 0xe2c07d,
        emissiveIntensity: 0.42,
        metalness: 0.72,
        roughness: 0.2,
      })
    );
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.114, 0.0042, 18, 96)),
      this.drumRimMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0.07, 0.026, 0);
    this.rhythmDeckGroup.add(rim);

    this.drumStatusMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        transparent: true,
      })
    );
    this.drumHeadMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.106, 0.106, 0.01, 72)),
      this.frostedGlassMat
    );
    this.drumHeadMesh.position.set(0.07, 0.026, 0);
    this.rhythmDeckGroup.add(this.drumHeadMesh);

    const drumLabelPlane = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(0.1, 72)),
      this.drumStatusMat
    );
    drumLabelPlane.rotation.x = -Math.PI / 2;
    drumLabelPlane.position.y = 0.0058;
    this.drumHeadMesh.add(drumLabelPlane);

    const drumHit = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    drumHit.position.set(0.07, 0.036, 0);
    this.rhythmDeckGroup.add(drumHit);

    this.staticPokables.push({
      id: 'rhythm-drum-hit',
      mesh: drumHit,
      visualGroup: this.drumHeadMesh,
      restLocalY: 0.026,
      kind: 'drum_pad',
      payload: null,
      cooldownMs: 110,
      lastTriggeredAt: 0,
    });

    // Sleek rounded smoked-glass "🥁 Repeat / Tekrarla" button beside the drum pad
    const startBtnGroup = new THREE.Group();
    startBtnGroup.position.set(-0.15, 0.018, 0);
    const startCap = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(0.16, 0.082, 0.016, 0.016, 0.0024, 'xz')),
      this.frostedGlassMat
    );
    startCap.castShadow = true;
    startBtnGroup.add(startCap);

    const startTex = createChoicePadTexture(
      isEn() ? 'Repeat' : 'Tekrarla',
      isEn() ? 'Count-In + Tap' : 'Sayım + Vuruş',
      '🥁',
      'active',
      this.maxAniso,
      320,
      148
    );
    this.drumStartFaceMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: startTex, transparent: true })
    );
    const startFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.156, 0.078)),
      this.drumStartFaceMat
    );
    startFace.rotation.x = -Math.PI / 2;
    startFace.position.y = 0.0086;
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
      restLocalY: 0.018,
      kind: 'drum_start',
      payload: null,
      cooldownMs: 450,
      lastTriggeredAt: 0,
    });

    this.rhythmDeckGroup.add(startBtnGroup);
    this.stageRoot.add(this.rhythmDeckGroup);
    this.updateDrumHeadLabel(isEn() ? 'TAP PAD' : 'VURUŞ PEDİ', '#E2C07D');
  }

  private updateDrumHeadLabel(text: string, borderColor: string): void {
    const q = getMRQualityProfile();
    const scale = q.supports4K ? 2 : 1; // 512×512 on GPU (instant zero-hitch beat count-in), 256×256 on software GL
    const canvas = document.createElement('canvas');
    canvas.width = 256 * scale;
    canvas.height = 256 * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(scale, scale);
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
    applyDynamicColorTextureSettings(tex, this.maxAniso);
    this.currentDrumStatusTex = tex;
    this.drumStatusMat.map = tex;
    this.drumStatusMat.needsUpdate = true;
  }

  private create3DNoteSculpture(item: MRNotePaletteItem, includeLabel: boolean): THREE.Group {
    return this.create3DNoteSculptureWithMat(item, includeLabel).group;
  }

  private create3DNoteSculptureWithMat(
    item: MRNotePaletteItem,
    includeLabel: boolean
  ): { group: THREE.Group; labelMat: THREE.MeshBasicMaterial | null } {
    const group = new THREE.Group();
    let labelMat: THREE.MeshBasicMaterial | null = null;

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
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.016, 32, 24)), headMat);
    head.scale.set(1.24, 0.88, 0.72);
    head.rotation.z = 0.28;
    head.position.y = 0.018;
    head.castShadow = true;
    group.add(head);

    const ring = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.02, 0.0022, 14, 40)),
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
      this.trackGeo(new THREE.CylinderGeometry(0.002, 0.002, 0.044, 16)),
      this.brassMat
    );
    stem.position.set(0.016, 0.04, 0);
    stem.castShadow = true;
    group.add(stem);

    if (includeLabel) {
      const labelTex = createBadgeCanvasTexture(
        item.shortName,
        '#0F172A',
        '#F8F6F1',
        `#${item.accentHex.toString(16).padStart(6, '0')}`,
        160,
        76,
        this.maxAniso
      );
      labelMat = this.trackMat(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }));
      const labelPlane = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.048, 0.023)),
        labelMat
      );
      labelPlane.position.set(0, 0.006, 0.03);
      labelPlane.rotation.x = -0.68;
      group.add(labelPlane);
    }

    return { group, labelMat };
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

      this.placementTarget = 'table';
      this.isAnchoredOnTable = false;
      this.stageRoot.visible = false;
      this.staffBoardRoot.visible = false;
      this.wallReticleGroup.visible = false;
      this.setMiyoFeedback(
        'talking',
        isEn()
          ? 'Look at your table; once the golden ring appears, pinch thumb and index finger to place the desk!'
          : 'Masana bak; altın halka görününce başparmak ve işaret parmağını birleştir, kumanda masasını yerleştireyim!'
      );

      session.addEventListener('end', () => {
        this.xrSession = null;
        this.hitTestSource = null;
        this.hitTestSourceRequested = false;
        this.handTrackingActive = false;
        this.reticleGroup.visible = false;
        this.wallReticleGroup.visible = false;
        this.handAimRayLine.visible = false;
        this.setStageAtmosphere('concert', false);
        this.placementTarget = 'none';
        this.isAnchoredOnTable = true;
        this.stageRoot.visible = true;
        this.stageRoot.position.set(0, 0, 0);
        this.stageRoot.quaternion.identity();
        this.stageTargetPos.set(0, 0, 0);
        this.stageTargetQuat.identity();

        this.boardMode = 'floating';
        this.boardHoverGlowMesh.visible = true;
        this.boardWallBracketsGroup.visible = false;
        this.computeFloatingBoardPose(this.boardTargetPos, this.boardTargetQuat);
        this.boardTargetScale = BOARD_FLOAT_SCALE;
        this.staffBoardRoot.position.copy(this.boardTargetPos);
        this.staffBoardRoot.quaternion.copy(this.boardTargetQuat);
        this.staffBoardRoot.scale.setScalar(this.boardTargetScale);
        this.staffBoardRoot.visible = true;
        this.refreshBoardButtonVisual();

        this.handTrackers.forEach((ht) => {
          ht.cursorMesh.visible = false;
          ht.humanHand.setVisible(false);
        });
        this.emitSnapshot();
      });

      this.renderer.xr.setReferenceSpaceType('local-floor');

      // Balanced WebXR stereo clarity & locked 72–90 FPS on Meta Quest 3 / 3S:
      // Use a mild 1.12–1.30x framebuffer supersample (avoids mobile GPU fill-rate overload & ASW double-frame blur)
      // paired with gentle fixed foveation (0.45) that keeps the entire central viewing zone 100% razor-sharp.
      const nativeScale =
        typeof XRWebGLLayer !== 'undefined' &&
        typeof XRWebGLLayer.getNativeFramebufferScaleFactor === 'function'
          ? XRWebGLLayer.getNativeFramebufferScaleFactor(session)
          : 1.0;
      const targetScale = THREE.MathUtils.clamp(nativeScale * 1.12, 1.0, 1.3);
      this.renderer.xr.setFramebufferScaleFactor(targetScale);
      if (typeof this.renderer.xr.setFoveation === 'function') {
        this.renderer.xr.setFoveation(0.45);
      }

      await this.renderer.xr.setSession(session);
      if (typeof this.renderer.xr.setFoveation === 'function') {
        this.renderer.xr.setFoveation(0.45);
      }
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
      this.scene.fog = isConcert ? new THREE.FogExp2(0x0b1221, 0.085) : null;
      this.renderer.setClearColor(isConcert ? 0x0b1221 : 0x000000, isConcert ? 1 : 0);
    } else {
      this.virtualEnvGroup.visible = true;
      this.conservatoryStage.setVisible(isConcert);
      this.scene.background = new THREE.Color(isConcert ? 0x091020 : 0x0b1221);
      this.scene.fog = new THREE.FogExp2(isConcert ? 0x091020 : 0x0b1221, isConcert ? 0.08 : 0.095);
      this.renderer.setClearColor(isConcert ? 0x091020 : 0x0b1221, 1);
    }

    if (emit) {
      this.setMiyoFeedback(
        'talking',
        isConcert
          ? isEn()
            ? 'Conservatory Concert Hall mode is on! Acoustic wood hall and stage spotlights are ready.'
            : 'Konservatuvar Sahne atmosferi açıldı! Akustik ahşap salon ve sahne spotları hazır.'
          : isEn()
            ? 'Switched to Clean MR Tabletop view.'
            : 'Sade MR Masa görünümüne geçildi.'
      );
      this.emitSnapshot();
    }
  }

  public toggleStageAtmosphere(): void {
    this.setStageAtmosphere(this.stageAtmosphere === 'concert' ? 'passthrough' : 'concert', true);
  }

  private computeFloatingBoardPose(outPos: THREE.Vector3, outQuat: THREE.Quaternion): void {
    outPos.copy(BOARD_FLOAT_OFFSET).applyQuaternion(this.stageTargetQuat).add(this.stageTargetPos);
    outQuat.copy(this.stageTargetQuat);
  }

  private refreshBoardButtonVisual(): void {
    const info = this.actionButtonFaceMats.get('board');
    if (!info) return;
    const oldMap = info.mat.map;
    const isPlacing = this.placementTarget === 'board';
    const isWall = this.boardMode === 'wall';
    const bg = isPlacing
      ? 'rgba(46, 36, 22, 0.92)'
      : isWall
        ? 'rgba(14, 42, 40, 0.90)'
        : 'rgba(22, 30, 46, 0.90)';
    const border = isPlacing
      ? 'rgba(226, 192, 125, 0.88)'
      : isWall
        ? 'rgba(52, 211, 153, 0.78)'
        : 'rgba(125, 211, 252, 0.42)';
    info.mat.map = createBadgeCanvasTexture(
      this.getActionButtonLabel('board'),
      bg,
      '#F8FAFC',
      border,
      260,
      96,
      this.maxAniso
    );
    info.mat.needsUpdate = true;
    if (oldMap) oldMap.dispose();
  }

  public toggleMiyo(): void {
    this.showMiyo = !this.showMiyo;
    this.miyoGroup.visible = this.showMiyo;
    pianoSynth.playSpatialPokeClick(this.showMiyo ? 880 : 620);
    this.emitSnapshot();
  }

  public setBoardFloating(): void {
    this.placementTarget = 'none';
    this.reticleGroup.visible = false;
    this.wallReticleGroup.visible = false;
    this.boardMode = 'floating';
    this.boardHoverGlowMesh.visible = true;
    this.boardWallBracketsGroup.visible = false;
    this.computeFloatingBoardPose(this.boardTargetPos, this.boardTargetQuat);
    this.boardTargetScale = BOARD_FLOAT_SCALE;
    this.staffBoardRoot.visible = true;
    this.refreshBoardButtonVisual();
    pianoSynth.playSpatialPokeClick(740);
    this.setMiyoFeedback(
      'happy',
      isEn()
        ? 'The giant music whiteboard is now floating cleanly in mid-air ahead of your desk!'
        : 'Büyük müzik tahtası artık masanın ilerisinde, havada genişçe duruyor!'
    );
    this.emitSnapshot();
  }

  public toggleBoardPlacementMode(): void {
    if (this.placementTarget === 'board') {
      this.placementTarget = 'none';
      this.wallReticleGroup.visible = false;
      this.refreshBoardButtonVisual();
      this.setMiyoFeedback(
        'idle',
        isEn()
          ? 'Board placement canceled. Your giant whiteboard stays right where it is.'
          : 'Tahta yerleşimi iptal edildi. Büyük beyaz tahta olduğu yerde kaldı.'
      );
      this.emitSnapshot();
      return;
    }

    this.placementTarget = 'board';
    this.reticleGroup.visible = false;
    this.wallReticleHasHit = false;
    this.isMenuOpen = false;
    this.exerciseMenuGroup.visible = false;
    this.refreshBoardButtonVisual();

    this.setMiyoFeedback(
      'talking',
      this.xrSession
        ? isEn()
          ? 'Look at any wall in your room (or open air); once the golden frame lines up, pinch to mount the giant whiteboard!'
          : 'Odandaki bir duvara (veya istediğin boşluğa) bak; altın çerçeve yerleşince parmaklarını birleştir, büyük tahtayı oraya asayım!'
        : isEn()
          ? 'Click anywhere on the conservatory wall behind the desk to mount the giant whiteboard!'
          : 'Masanın arkasındaki duvarda büyük beyaz tahtayı asmak istediğin noktaya tıkla!'
    );
    this.emitSnapshot();
  }

  private mountBoardAt(worldPos: THREE.Vector3, worldQuat: THREE.Quaternion, scale: number): void {
    this.boardMode = 'wall';
    this.placementTarget = 'none';
    this.wallReticleGroup.visible = false;
    this.reticleGroup.visible = false;
    this.boardHoverGlowMesh.visible = false;
    this.boardWallBracketsGroup.visible = true;
    this.boardTargetPos.copy(worldPos);
    this.boardTargetQuat.copy(worldQuat);
    this.boardTargetScale = THREE.MathUtils.clamp(scale, BOARD_WALL_MIN_SCALE, BOARD_WALL_MAX_SCALE);
    this.staffBoardRoot.visible = true;
    this.refreshBoardButtonVisual();
    pianoSynth.playMiyoMeow(0, 'happy');
    this.setMiyoFeedback(
      'happy',
      isEn()
        ? 'Mounted! Your giant whiteboard is locked on the wall while your controls stay right under your hands!'
        : 'Harika! Büyük beyaz tahta duvara yerleşti, kumanda masası ise tam elinin altında kaldı!'
    );
    this.emitSnapshot();
  }

  private getStaffPointInStageLocal(
    localX: number,
    localY: number,
    localZ: number,
    out = new THREE.Vector3()
  ): THREE.Vector3 {
    out.set(localX, localY, localZ);
    this.staffFrame.updateMatrixWorld(true);
    this.stageRoot.updateMatrixWorld(true);
    this.staffFrame.localToWorld(out);
    this.stageRoot.worldToLocal(out);
    return out;
  }

  public togglePlacementMode(): void {
    const entering = this.placementTarget !== 'table';
    this.placementTarget = entering ? 'table' : 'none';
    this.wallReticleGroup.visible = false;
    this.refreshBoardButtonVisual();

    if (entering) {
      this.setMiyoFeedback(
        'talking',
        this.xrSession
          ? isEn()
            ? 'Look at the new table surface and pinch your fingers when the golden ring appears.'
            : 'Yeni masa yüzeyine bak ve altın halka görününce parmağını birleştir.'
          : isEn()
            ? 'Click the spot on the table where you want to place the control desk!'
            : 'Masada kumanda ünitesini koymak istediğin noktaya tıkla!'
      );
    } else {
      this.reticleGroup.visible = false;
      this.stageRoot.visible = true;
      this.staffBoardRoot.visible = true;
      this.setMiyoFeedback(
        'idle',
        isEn()
          ? 'All anchored! You can interact with every exercise using your hands.'
          : 'Yerimiz sabitlendi! Tüm egzersizleri elinle kullanabilirsin.'
      );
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
        isEn()
          ? 'All 18 levels and Free Stave are right in front of you! Tap any level with your finger.'
          : 'Tüm 18 seviye ve Serbest Dizek önünde! İstediğin bölüme parmağınla dokun.'
      );
    }
    this.emitSnapshot();
  }

  private isExerciseUnlocked(id: MRExerciseId): boolean {
    if (id === 'free') return true;
    const def = getLevelDefinitions().find((l) => l.id === id);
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

  public refreshLanguage(): void {
    const en = isEn();
    // 1. Refresh all 3D spatial action bar buttons
    this.actionButtonFaceMats.forEach((info, action) => {
      if (action === 'mode' || action === 'board') return;
      const oldMap = info.mat.map;
      info.mat.map = createBadgeCanvasTexture(
        this.getActionButtonLabel(action),
        info.bg,
        '#F8F6F1',
        info.border,
        260,
        96,
        this.maxAniso
      );
      info.mat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    });
    this.refreshModeButtonVisual();
    this.refreshBoardButtonVisual();

    // 2. Refresh 3D exercise menu header & tiles
    if (this.menuTitleFaceMat) {
      const oldMap = this.menuTitleFaceMat.map;
      this.menuTitleFaceMat.map = createBadgeCanvasTexture(
        en ? 'MİYO  ·  ALL EXERCISES' : 'MİYO  ·  TÜM EGZERSİZLER',
        '#111622',
        '#E2C07D',
        '#E2C07D',
        680,
        72,
        this.maxAniso
      );
      this.menuTitleFaceMat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    }
    this.refreshMenuHighlight();

    // 3. Refresh 3D Piano C4 / C5 / C6 key labels
    this.pianoCLabelMats.forEach(({ midi, mat }) => {
      const oldMap = mat.map;
      const lblText = en
        ? midi === 60
          ? 'C4'
          : midi === 72
            ? 'C5'
            : 'C6'
        : midi === 60
          ? 'Do4'
          : midi === 72
            ? 'Do5'
            : 'Do6';
      mat.map = createBadgeCanvasTexture(
        lblText,
        '#F5F3EE',
        '#1E293B',
        '#E2DFD7',
        96,
        48,
        this.maxAniso
      );
      mat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    });

    // 4. Refresh 3D Note Tray badges & userData items
    const steps = getMRStaffSteps();
    this.trayLabelEntries.forEach((entry) => {
      const item = steps[entry.index];
      if (!item) return;
      entry.hitMesh.userData = { kind: 'tray_note', item };
      const oldMap = entry.mat.map;
      entry.mat.map = createBadgeCanvasTexture(
        item.shortName,
        '#121824',
        '#F8F6F1',
        `#${entry.accentHex.toString(16).padStart(6, '0')}`,
        160,
        76,
        this.maxAniso
      );
      entry.mat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    });

    // 5. Refresh Rhythm Drum start button & hologram board
    if (this.drumStartFaceMat) {
      const oldMap = this.drumStartFaceMat.map;
      this.drumStartFaceMat.map = createChoicePadTexture(
        en ? 'Repeat' : 'Tekrarla',
        en ? 'Count-In + Tap' : 'Sayım + Vuruş',
        '▶',
        'active',
        this.maxAniso,
        320,
        148
      );
      this.drumStartFaceMat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    }
    this.hologramRhythm.refreshLanguage();
    this.lastGhostLabel = '';

    // 6. Reload active question in new language if not mid-exam-finished
    if (!this.examFinished) {
      this.loadNextQuestion(false);
    } else {
      this.emitSnapshot();
    }
  }

  private refreshModeButtonVisual(): void {
    if (!this.modeButtonFaceMat) return;
    const oldMap = this.modeButtonFaceMat.map;
    const isExam = this.mode === 'exam';
    const nextTex = createBadgeCanvasTexture(
      this.getActionButtonLabel('mode'),
      isExam ? 'rgba(46, 36, 22, 0.92)' : 'rgba(22, 30, 46, 0.90)',
      isExam ? '#FEF3C7' : '#F8FAFC',
      isExam ? 'rgba(226, 192, 125, 0.88)' : 'rgba(255, 255, 255, 0.24)',
      260,
      96,
      this.maxAniso
    );
    this.modeButtonFaceMat.map = nextTex;
    this.modeButtonFaceMat.needsUpdate = true;
    if (oldMap) oldMap.dispose();
  }

  private refreshMenuHighlight(): void {
    const catalog = getMRExerciseCatalog();
    this.menuTileVisuals.forEach((tile, id) => {
      const latestEntry = catalog.find((c) => c.id === id) ?? tile.entry;
      tile.entry = latestEntry;
      const unlocked = this.isExerciseUnlocked(id);
      const oldMap = tile.faceMat.map;
      const nextTex = createChoicePadTexture(
        latestEntry.label,
        unlocked ? latestEntry.subtitle : isEn() ? 'Pass exam to unlock' : 'Test ile açılır',
        unlocked ? latestEntry.shortCode : '🔒',
        !unlocked ? 'locked' : id === this.exerciseId ? 'active' : 'idle',
        this.maxAniso,
        280,
        172
      );
      tile.faceMat.map = nextTex;
      tile.faceMat.needsUpdate = true;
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
        isEn()
          ? `Level ${String(nextId).padStart(2, '0')} is locked! Pass the Level ${prevLevelNum} exam with at least 80% first to unlock it.`
          : `Seviye ${String(nextId).padStart(2, '0')} henüz kilitli! Önce Seviye ${prevLevelNum} testini en az %80 ile geçerek kilidi açabilirsin.`
      );
      return;
    }

    this.stopRhythmTimers();
    pianoSynth.stopAll();
    pianoSynth.stopCrowdReaction();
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
        isEn()
          ? 'Free Stave is an open composing sandbox! Choose an unlocked level to take a Level Exam.'
          : 'Serbest Dizek özgür beste alanıdır! Bölüm Sonu Testi için açık seviyelerden birini seç.'
      );
      return;
    }
    this.selectExercise(this.exerciseId, true, nextMode);
  }

  public toggleMode(): void {
    if (this.exerciseId === 'free') {
      this.setMiyoFeedback(
        'hint',
        isEn()
          ? 'Free Stave is an open composing sandbox! Pick a level from the ☰ Levels menu to take an exam.'
          : 'Serbest Dizek özgür beste alanıdır! Test yapmak için ☰ Seviyeler menüsünden bir seviye seç.'
      );
      return;
    }
    this.setMode(this.mode === 'exam' ? 'practice' : 'exam');
  }

  private finishExam(): void {
    if (this.exerciseId === 'free') return;
    const lang = getLanguage();
    const en = lang === 'en';
    const levelId = this.exerciseId;
    const allLevels = getLevelDefinitions(lang);
    const levelDef = allLevels.find((l) => l.id === levelId) ?? allLevels[0];
    const total = levelDef.examQuestionCount;
    const score = this.examCorrectCount;
    const pct = Math.round((score / total) * 100);
    const pctStr = formatPercent(pct, lang);

    let passed = score / total >= levelDef.examPassThreshold;
    let newlyUnlockedLevel: LevelId | null = null;

    if (this.onRecordExamComplete) {
      const outcome = this.onRecordExamComplete(levelId, score, total);
      passed = outcome.passed;
      newlyUnlockedLevel = outcome.newlyUnlockedLevel;
    } else if (passed && levelId < MAX_LEVEL_ID && this.unlockedLevel <= levelId) {
      newlyUnlockedLevel = (levelId + 1) as LevelId;
    }

    if (passed && levelId < MAX_LEVEL_ID) {
      this.unlockedLevel = Math.max(this.unlockedLevel, levelId + 1) as LevelId;
    }

    this.examFinished = true;
    this.examPassed = passed;
    this.examNewlyUnlockedLevel = newlyUnlockedLevel;
    this.refreshMenuHighlight();

    this.updateEaselHeader(
      en ? `EXAM RESULT · ${pctStr} (${score}/${total})` : `TEST SONUCU · ${pctStr} (${score}/${total})`,
      passed
        ? newlyUnlockedLevel
          ? en
            ? `Level ${String(newlyUnlockedLevel).padStart(2, '0')} Unlocked!`
            : `Seviye ${String(newlyUnlockedLevel).padStart(2, '0')} Kilidi Açıldı!`
          : en
            ? 'Level Exam Passed!'
            : 'Bölüm Sonu Testi Başarıyla Geçildi!'
        : en
          ? 'At least 80% is required to pass'
          : 'Başarı için en az %80 gerekiyor'
    );

    if (passed) {
      const msg = newlyUnlockedLevel
        ? en
          ? `Congratulations! You passed with ${pctStr} and unlocked Level ${String(newlyUnlockedLevel).padStart(2, '0')}!`
          : `Tebrikler! ${pctStr} başarıyla testi geçtin ve Seviye ${String(newlyUnlockedLevel).padStart(2, '0')} açıldı!`
        : en
          ? `Amazing! You mastered the ${levelDef.numberLabel} exam with ${pctStr}!`
          : `Harika! ${pctStr} başarıyla ${levelDef.numberLabel} testini ustalıkla tamamladın!`;
      this.triggerCelebrationShow(msg);
    } else {
      pianoSynth.playCrowdAww(0.02);
      this.setMiyoFeedback(
        'hint',
        en
          ? `You scored ${pctStr} (${score}/${total}). You need 80% to pass—let’s practice a little more and try again!`
          : `Bu testte ${pctStr} (${score}/${total}) yaptın. Başarı için %80 gerekiyor; biraz egzersiz yapıp testi tekrar deneyelim!`
      );
      this.emitSnapshot();
    }
  }

  public skipCurrentQuestion(): void {
    // Strictly allowed ONLY in visual reading Practice mode before answering (never in Exam mode)
    if (this.mode !== 'practice' || this.answeredCurrent || !this.currentQuestion) return;
    const isSkippable =
      this.currentQuestion.kind === 'note_reading' ||
      this.currentQuestion.kind === 'key_signature' ||
      (this.currentQuestion.kind === 'dynamics_articulation' &&
        Boolean(this.currentQuestion.expressivePhrase?.visualOnly));
    if (!isSkippable) return;
    this.stopRhythmTimers();
    pianoSynth.stopAll();
    this.questionIndex += 1;
    this.loadNextQuestion(true);
  }

  public retryCurrentQuestion(): void {
    // Strictly allowed ONLY in Rhythm & Meter Practice mode after answering (never in Exam mode)
    if (this.mode !== 'practice' || !this.answeredCurrent || !this.currentQuestion) return;
    const q = this.currentQuestion;
    if (q.kind !== 'rhythm' && q.kind !== 'time_signature') return;
    const en = isEn();

    this.stopRhythmTimers();
    pianoSynth.stopAll();
    pianoSynth.stopCrowdReaction();
    this.answeredCurrent = false;
    this.rhythmPhase = 'idle';
    this.rhythmRecordedBeats = [];

    if (q.kind === 'time_signature' && q.timeSignatureData) {
      this.hologramRhythm.showTimeSignature(q.timeSignatureData, false);
      this.buildChoicePadsForQuestion(q);
      this.setMiyoFeedback(
        'talking',
        en
          ? 'Let’s try the same bar again! Add up the note values and pick 2/4, 3/4, or 4/4.'
          : 'Haydi aynı ölçüyü tekrar deneyelim! Nota değerlerini toplayıp 2/4, 3/4 veya 4/4 seç.'
      );
    } else if (q.kind === 'rhythm' && q.rhythm) {
      this.hologramRhythm.showRhythmPattern(q.rhythm, false);
      this.updateDrumHeadLabel(en ? `${q.rhythm.timeSignature} PAD` : `${q.rhythm.timeSignature} PED`, '#F59E0B');
      this.setMiyoFeedback(
        'talking',
        en
          ? 'Let’s try the same rhythm again! Listen first or tap 🥁 Repeat right away.'
          : 'Haydi aynı tartımı tekrar deneyelim! İstersen önce Dinle, istersen hemen 🥁 Tekrarla’ya bas.'
      );
    }
    this.emitSnapshot();
  }

  public nextQuestion(): void {
    if (this.cancelWrongReplay) {
      this.cancelWrongReplay();
      this.cancelWrongReplay = null;
    }
    if (this.cancelPendingNext) return;

    if (pianoSynth.isCrowdReactionPlaying()) {
      this.cancelPendingNext = pianoSynth.whenCrowdReactionEnds(() => {
        this.cancelPendingNext = null;
        if (!this.disposed) {
          this.performNextQuestion();
        }
      });
      return;
    }
    this.performNextQuestion();
  }

  private performNextQuestion(): void {
    this.stopRhythmTimers();
    pianoSynth.stopAll();

    if (this.mode === 'exam' && this.exerciseId !== 'free') {
      if (this.examFinished) {
        this.selectExercise(this.exerciseId, true, 'exam');
        return;
      }
      if (!this.answeredCurrent) {
        this.setMiyoFeedback(
          'hint',
          isEn()
            ? 'You can’t skip questions in Exam mode! Answer this question first.'
            : 'Test modunda soruyu atlayamazsın! Önce bu soruyu yanıtla.'
        );
        return;
      }
      const allLevels = getLevelDefinitions();
      const levelDef = allLevels.find((l) => l.id === this.exerciseId) ?? allLevels[0];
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

    const lang = getLanguage();
    const en = lang === 'en';

    if (this.exerciseId === 'free') {
      this.currentQuestion = null;
      this.setClefVisual('treble');
      this.noteTrayGroup.visible = true;
      this.slotGuideMeshes.forEach((m) => (m.visible = true));
      this.updateEaselHeader(
        en ? 'Free 3D Stave' : 'Serbest 3D Dizek',
        en ? 'Grab notes and drop them onto the stave' : 'Notaları elinle tutup dizeğe bırak'
      );
      this.setMiyoFeedback(
        'talking',
        en
          ? 'Grab any note from the tray and drop it onto the stave! Press Listen to play your melody.'
          : 'Tepsiden istediğin notayı elinle tutup dizeğe bırak! Dinle tuşuyla kendi ezgini çal.'
      );
      this.emitSnapshot();
      return;
    }

    const levelId = this.exerciseId;
    const prevKey = this.currentQuestion?.correctOptionId;
    const q = curriculumRepository.generateQuestion(levelId, this.questionIndex, prevKey, lang);
    this.currentQuestion = q;

    const allLevels = getLevelDefinitions(lang);
    const levelDef = allLevels.find((l) => l.id === levelId) ?? allLevels[0];
    const headerTitle =
      this.mode === 'exam'
        ? `${en ? 'EXAM' : 'TEST'} ${this.examQuestionIndex + 1}/${levelDef.examQuestionCount} · ${levelDef.title}`
        : `${levelDef.numberLabel} · ${levelDef.title}`;
    this.updateEaselHeader(headerTitle, q.presentationBadge);

    if (q.kind === 'note_reading') {
      this.setClefVisual(q.clef ?? 'treble');
      if (q.spelledNote) {
        this.renderSpelledNoteOnStaff(q.spelledNote.diatonicStep, q.spelledNote.accidental);
        this.setMiyoFeedback(
          'talking',
          en
            ? `Read the note on the ${getClefDisplayName(q.clef ?? 'treble', lang)} and tap the right A, B, C, or D pad!`
            : `${getClefDisplayName(q.clef ?? 'treble', lang)} üzerindeki notayı oku ve doğru A, B, C, D tuşuna parmağınla dokun!`
        );
      } else {
        this.setMiyoFeedback(
          'talking',
          en
            ? 'Look at the clef’s shape and anchor line on the stave, then tap the matching A, B, C, or D pad!'
            : 'Dizekteki müzik anahtarının şekline ve çizgisine bak; doğru A, B, C, D tuşuna parmağınla dokun!'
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
        en
          ? 'Look at the two notes on the stave and listen! Tap Consonance if stable, or Dissonance if tense.'
          : 'Dizekteki iki notaya bak ve tınıyı dinle! Uyumluysa Konsonans, gerilimliyse Disonans tuşuna dokun.'
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 260);
      }
    } else if (q.kind === 'key_signature' && q.keySignature) {
      this.setClefVisual(q.clef ?? 'treble');
      this.renderKeySignatureOnStaff(
        q.clef === 'bass' ? 'bass' : 'treble',
        q.keySignature.accidentals,
        q.keySignature.count
      );
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      this.setMiyoFeedback(
        'talking',
        en
          ? `Count the sharps or flats in the key signature and tap the ${q.keySignature.mode === 'minor' ? 'relative minor' : 'major'} key!`
          : `Donanımdaki diyez veya bemolleri say ve doğru ${q.keySignature.mode === 'minor' ? 'ilgili minör' : 'majör'} tona dokun!`
      );
    } else if (q.kind === 'scale') {
      this.setClefVisual('treble');
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      this.setMiyoFeedback(
        'talking',
        q.category === 'modes'
          ? en
            ? 'Listen to the church mode and tap the matching answer pad!'
            : 'Kilise modunu dinle ve doğru seçeneğe parmağınla dokun!'
          : en
            ? 'Listen to the scale and tap the matching answer pad!'
            : 'Gamı dinle ve doğru seçeneğe parmağınla dokun!'
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 260);
      }
    } else if (q.kind === 'dynamics_articulation' && q.expressivePhrase) {
      this.setClefVisual('treble');
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      this.renderExpressionBadgeOnStaff(q.expressivePhrase.symbol, 0xfbbf24);
      this.setMiyoFeedback(
        'talking',
        en
          ? 'Look at the musical expression symbol on the easel and tap the matching term! Tap Listen anytime to hear the example.'
          : 'Dizekteki dinamik veya artikülasyon sembolüne bakıp doğru terime dokun! İstersen Dinle’ye basıp örneği duyabilirsin.'
      );
    } else if (q.kind === 'abrsm_theory') {
      this.setClefVisual(q.clef ?? 'treble');
      if (q.spelledNote) {
        this.renderSpelledNoteOnStaff(q.spelledNote.diatonicStep, q.spelledNote.accidental);
      } else if (q.keySignature) {
        this.renderKeySignatureOnStaff(
          q.clef === 'bass' ? 'bass' : 'treble',
          q.keySignature.accidentals,
          q.keySignature.count
        );
      } else if (q.visualBadgeSymbol) {
        this.renderExpressionBadgeOnStaff(q.visualBadgeSymbol, 0xe2c07d);
      }
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      const speechPrompt = q.statementText ? `${q.prompt} ${q.statementText}` : q.prompt;
      this.setMiyoFeedback('talking', speechPrompt);
    } else if (
      q.kind === 'interval' ||
      q.kind === 'chord' ||
      q.kind === 'cadence' ||
      q.kind === 'progression'
    ) {
      const isVisualInterval = q.kind === 'interval' && Boolean(q.visualOnly);
      this.setClefVisual(q.clef ?? 'treble');
      this.choiceDeckGroup.visible = true;
      this.buildChoicePadsForQuestion(q);
      if (isVisualInterval && q.spelledNotes && q.spelledNotes.length > 0) {
        this.renderSpelledNotesOnStaff(q.spelledNotes, 0xf59e0b, q.defaultPlayback === 'melodic');
      }
      this.setMiyoFeedback(
        'talking',
        isVisualInterval
          ? en
            ? 'Look at the two notes on the stave and tap the matching interval! Tap Listen anytime to hear it.'
            : 'Dizekteki iki notaya bak ve doğru aralığa parmağınla dokun! İstersen Dinle’ye basıp tınısını da duyabilirsin.'
          : q.kind === 'cadence'
            ? en
              ? 'Listen to the chord progression and tap the closing cadence!'
              : 'Akor yürüyüşünü dinle ve bitiş kadansına elinle dokun!'
            : q.kind === 'progression'
              ? en
                ? 'Listen to all four chords and tap the matching Roman numeral progression!'
                : 'Dört akorluk yürüyüşü dinle ve Romen rakamlı doğru seçeneğe dokun!'
              : q.kind === 'chord'
                ? en
                  ? 'Listen to the chord; tap Slow for its arpeggio, then choose the right answer!'
                  : 'Akoru dinle; istersen Yavaş ile arpejini duy ve doğru seçeneğe dokun!'
                : en
                  ? 'Listen to the interval and tap the matching answer pad!'
                  : 'Aralığı dinle ve doğru seçeneğe parmağınla dokun!'
      );
      if (autoPlay && !isVisualInterval) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 260);
      }
    } else if (q.kind === 'multi_note') {
      this.setClefVisual('treble');
      this.pianoDeckGroup.visible = true;
      this.setMiyoFeedback(
        'talking',
        en
          ? `Select the ${q.targetNoteCount ?? 2} simultaneous notes on the 3D piano keys and tap Check!`
          : `Aynı anda çalınan ${q.targetNoteCount ?? 2} sesi 3D piyano tuşlarına parmağınla dokunarak seç ve Kontrol'e bas!`
      );
      if (autoPlay) {
        window.setTimeout(() => {
          if (!this.disposed) this.playCurrentAudio('default');
        }, 260);
      }
    } else if (q.kind === 'dictation') {
      const dictationClef: 'treble' | 'bass' = q.clef === 'bass' ? 'bass' : 'treble';
      this.setClefVisual(dictationClef);
      this.noteTrayGroup.visible = true;
      // Clean natural diatonic 4-note melody matching the grab-and-drop 3D staff (Treble C4..C5 or Bass E2..E3/G2..G3)
      const naturalScale = dictationClef === 'bass' ? [0, 1, 2, 3, 4, 5, 6, 7] : [-2, -1, 0, 1, 2, 3, 4, 5];
      const startCandidates = dictationClef === 'bass' ? [0, 3, 5] : [-2, 0, 2];
      const steps: number[] = [startCandidates[Math.floor(Math.random() * startCandidates.length)]];
      for (let i = 1; i < 4; i++) {
        const prev = steps[i - 1];
        const choices = naturalScale.filter((s) => s !== prev && Math.abs(s - prev) <= 3);
        steps.push(choices[Math.floor(Math.random() * choices.length)]);
      }
      this.dictationTargetSteps = steps;
      const midis = steps.map((s) => clefDiatonicStepToMidi(dictationClef, s));
      const answerStr = midis.map((m) => midiToSolfege(m, false, lang)).join(' – ');
      this.currentQuestion = {
        ...q,
        clef: dictationClef,
        notes: midis,
        targetNoteCount: 4,
        answerTitle: answerStr,
        miyoHintText: en
          ? `The melody was ${answerStr}. Listen again and drop the notes onto the stave!`
          : `Doğru ezgi ${answerStr} idi. Tekrar dinleyip notaları dizeğe yerleştir!`,
      };
      this.slotGuideMeshes.forEach((m) => (m.visible = true));
      // Lock the first reference note on slot 0 so student hears & sees the anchor
      this.placeNoteOnStaff(0, steps[0], true, false);
      const firstNoteName = midiToSolfege(midis[0], false, lang);
      this.setMiyoFeedback(
        'talking',
        en
          ? `First note ${firstNoteName} is locked on the ${dictationClef === 'bass' ? 'Bass' : 'Treble'} stave! Listen and drop the remaining 3 notes from the tray.`
          : `İlk nota ${firstNoteName} ${dictationClef === 'bass' ? 'Fa' : 'Sol'} dizeğinde hazır! Ezgiyi dinle, kalan 3 notayı tepsiden tutup dizeğe bırak.`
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
          ? `${en ? 'EXAM' : 'TEST'} ${this.examQuestionIndex + 1}/${levelDef.examQuestionCount} · ${en ? 'Time Signature' : 'Ölçü Sayısı'}`
          : `${levelDef.numberLabel} · ${en ? 'Time Signature' : 'Ölçü Sayısı'} (${q.timeSignatureData.difficultyLabel})`,
        q.timeSignatureData.formulaText
      );
      this.setMiyoFeedback(
        'talking',
        en
          ? 'Look at the holographic bar! Add up the beats or tap Listen, then pick 2/4, 3/4, or 4/4!'
          : `Holografik ölçüye bak! Nota değerlerini topla veya Dinle'ye basıp 2/4, 3/4 ya da 4/4 seç!`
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
      this.updateDrumHeadLabel(en ? `${q.rhythm.timeSignature} PAD` : `${q.rhythm.timeSignature} PED`, '#F59E0B');
      this.setMiyoFeedback(
        'talking',
        en
          ? `Listen to the ${q.rhythm.timeSignature} rhythm first, then tap 🥁 Repeat and strike the drum pad!`
          : `Önce ${q.rhythm.timeSignature} tartımını dinle; sonra 🥁 Tekrarla tuşuna dokunup vuruş pedine elinle vur!`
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
          ? (this.altoClefTex ??= this.trackTex(createClefCanvasTexture('alto', this.maxAniso)))
          : clef === 'tenor'
            ? (this.tenorClefTex ??= this.trackTex(createClefCanvasTexture('tenor', this.maxAniso)))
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

  private renderSpelledNotesOnStaff(
    spelledNotes: Array<{ diatonicStep: number; accidental: StaffAccidental }>,
    accentHex: number,
    melodic: boolean
  ): void {
    this.clearDisplayNotes();
    spelledNotes.forEach((sn, idx) => {
      let xOffset = 0.025;
      if (melodic && spelledNotes.length > 1) {
        xOffset = -0.015 + idx * 0.085;
      } else if (!melodic && idx > 0) {
        const prevStep = spelledNotes[idx - 1].diatonicStep;
        if (Math.abs(sn.diatonicStep - prevStep) <= 1) {
          xOffset = 0.056;
        }
      }
      const noteObj = this.createStaffNoteVisual(xOffset, sn.diatonicStep, sn.accidental, accentHex);
      this.displayNotesGroup.add(noteObj);
    });
  }

  private renderKeySignatureOnStaff(
    clef: 'treble' | 'bass',
    accidentals: 'sharp' | 'flat' | 'none',
    count: number
  ): void {
    this.clearDisplayNotes();
    if (accidentals === 'none' || count === 0) {
      const badgeTex = createBadgeCanvasTexture(
        isEn() ? 'No ♯ / ♭' : 'Donanımsız',
        '#15223D',
        '#FCD34D',
        '#F59E0B',
        260,
        74,
        this.maxAniso
      );
      this.dynamicChoiceTextures.push(badgeTex);
      const plane = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.16, 0.046)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true }))
      );
      plane.position.set(0.03, 0, 0.018);
      this.displayNotesGroup.add(plane);
      return;
    }

    const steps =
      clef === 'bass'
        ? accidentals === 'sharp'
          ? [6, 3, 7, 4, 1, 5, 2]
          : [2, 5, 1, 4, 0, 3, -1]
        : accidentals === 'sharp'
          ? [8, 5, 9, 6, 3, 7, 4]
          : [4, 7, 3, 6, 2, 5, 1];

    const clamped = Math.min(count, steps.length);
    for (let i = 0; i < clamped; i++) {
      const accPlane = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.034, 0.044)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            map: this.accTextures[accidentals],
            transparent: true,
            depthWrite: false,
          })
        )
      );
      accPlane.position.set(-0.088 + i * 0.032, this.stepToLocalY(steps[i]), 0.018);
      this.displayNotesGroup.add(accPlane);
    }
  }

  private renderExpressionBadgeOnStaff(symbol: string, borderHex: number): void {
    this.clearDisplayNotes();
    const borderCss = `#${borderHex.toString(16).padStart(6, '0')}`;
    const tex = createBadgeCanvasTexture(
      symbol,
      '#15223D',
      '#FEF3C7',
      borderCss,
      260,
      96,
      this.maxAniso
    );
    this.dynamicChoiceTextures.push(tex);
    const plane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.18, 0.068)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: tex, transparent: true }))
    );
    plane.position.set(0.035, 0.005, 0.02);
    this.displayNotesGroup.add(plane);
  }

  private renderMidiNotesOnStaff(midis: number[], accentHex: number): void {
    this.clearDisplayNotes();
    const count = midis.length;
    midis.forEach((midi, idx) => {
      const pos = midiToStaffPosition(midi);
      const xOffset =
        count <= 2
          ? 0.015 + idx * 0.055
          : count <= 4
            ? -0.045 + idx * 0.052
            : -0.095 + (idx / Math.max(1, count - 1)) * 0.27;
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
        color: 0x0f172a,
        emissive: emissiveHex,
        emissiveIntensity: 0.22,
        roughness: 0.18,
        metalness: 0.12,
        clearcoat: 0.92,
      })
    );
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.0138, 20, 14)), headMat);
    head.scale.set(1.26, 0.9, 0.62);
    head.rotation.z = 0.28;
    group.add(head);

    // Subtle colored status halo around notehead so amber/emerald/sky/rose feedback pops on the whiteboard
    const halo = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0175, 0.0022, 10, 26)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: emissiveHex,
          transparent: true,
          opacity: 0.85,
        })
      )
    );
    halo.scale.set(1.16, 0.86, 1);
    halo.rotation.z = 0.28;
    halo.position.z = -0.004;
    group.add(halo);

    const stemDir = diatonicStep >= 4 ? -1 : 1;
    const stem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0019, 0.0019, 0.056, 10)),
      this.staffInkMat
    );
    stem.position.set(stemDir * 0.014, stemDir * 0.028, 0);
    group.add(stem);

    // Lower ledger lines (step <= -2) and Upper ledger lines (step >= 10)
    if (diatonicStep <= -2) {
      for (let ls = -2; ls >= diatonicStep; ls -= 2) {
        const ledger = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.0019, 0.0019, 0.048, 10)),
          this.staffInkMat
        );
        ledger.rotation.z = Math.PI / 2;
        ledger.position.set(0, (ls - diatonicStep) * STAFF_LINE_STEP_Y, -0.005);
        group.add(ledger);
      }
    } else if (diatonicStep >= 10) {
      for (let ls = 10; ls <= diatonicStep; ls += 2) {
        const ledger = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.0019, 0.0019, 0.048, 10)),
          this.staffInkMat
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

    // Rounded beveled smoked spatial glass console bed + hairline pearlescent perimeter rim
    const bedW = totalW + 0.044;
    const bedD = totalD + 0.04;
    const bed = new THREE.Mesh(
      this.trackGeo(createRoundedPlateGeo(bedW, bedD, 0.01, 0.022, 0.002, 'xz')),
      this.frostedGlassMat
    );
    bed.position.y = 0.005;
    bed.receiveShadow = true;
    this.choiceDeckGroup.add(bed);

    const bedTrim = new THREE.Mesh(
      this.trackGeo(createRoundedRimGeo(bedW + 0.002, bedD + 0.002, 0.022, 0.0012, 'xz')),
      this.glassRimMat
    );
    bedTrim.position.y = 0.01;
    this.choiceDeckGroup.add(bedTrim);

    const padGeo = this.trackGeo(createRoundedPlateGeo(padW, padD, 0.013, 0.014, 0.0022, 'xz'));

    opts.forEach((opt, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = -totalW / 2 + padW / 2 + col * (padW + gapX);
      const z = -totalD / 2 + padD / 2 + row * (padD + gapZ);

      const padGroup = new THREE.Group();
      padGroup.position.set(x, 0.018, z);

      const body = new THREE.Mesh(padGeo, this.frostedGlassMat);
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
        this.trackGeo(new THREE.PlaneGeometry(padW - 0.002, padD - 0.002)),
        faceMat
      );
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.0072;
      padGroup.add(face);

      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(padW + 0.004, 0.048, padD + 0.004)),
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
        restLocalY: 0.018,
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
            this.updateDrumHeadLabel(isEn() ? `COUNT ${b + 1}` : `SAYIM ${b + 1}`, '#38BDF8');
          }
        },
        onPatternHit: () => {
          this.drumPulse = 1.0;
          this.hologramRhythm.setActiveNoteIndex(this.rhythmPlaybackHitIndex);
          this.rhythmPlaybackHitIndex += 1;
          this.acousticFX.triggerStaffWave(0.95, 0x2dd4bf);
          this.updateDrumHeadLabel(isEn() ? 'LISTEN ♪' : 'DİNLE ♪', '#F59E0B');
        },
      });
      window.setTimeout(() => {
        if (!this.disposed) this.hologramRhythm.setActiveNoteIndex(-1);
      }, durMs + 140);
      return;
    }

    if ((q.kind === 'cadence' || q.kind === 'progression') && q.progression) {
      pianoSynth.playProgression(q.progression, {
        slowMelodic: style === 'slow',
        chordStepSec: style === 'slow' ? 1.3 : 0.94,
        onChordHighlight: (_midis, idx) => {
          if (this.disposed) return;
          this.acousticFX.triggerStaffWave(1.05, idx === 3 ? 0x34d399 : 0xfbbf24);
          this.acousticFX.triggerNoteBeam(
            new THREE.Vector3(-0.08 + idx * 0.1, 0.04, 0.14),
            this.getStaffPointInStageLocal(-0.12 + idx * 0.08, 0.02, 0.015),
            idx === 3 ? 0x34d399 : 0xfbbf24
          );
        },
      });
      return;
    }

    if (q.kind === 'dynamics_articulation' && q.expressivePhrase) {
      pianoSynth.playExpressivePhrase(q.expressivePhrase.events, {
        speedScale: style === 'slow' ? 1.32 : 1,
        onHighlight: (midis) => {
          if (this.disposed || midis.length === 0) return;
          const norm = THREE.MathUtils.clamp((midis[0] - 60) / 24, 0, 1);
          this.acousticFX.triggerNoteBeam(
            new THREE.Vector3(-0.12 + norm * 0.32, 0.04, 0.15),
            this.getStaffPointInStageLocal(-0.12 + norm * 0.24, -0.04 + norm * 0.08, 0.015),
            0xf472b6
          );
        },
      });
      return;
    }

    if (q.kind === 'scale') {
      pianoSynth.playMelodic(q.notes, {
        stepSec: style === 'slow' ? 0.56 : 0.34,
        noteDurationSec: style === 'slow' ? 0.9 : 0.54,
        onHighlight: (midis) => {
          if (this.disposed || midis.length === 0) return;
          const norm = THREE.MathUtils.clamp((midis[0] - 58) / 24, 0, 1);
          this.acousticFX.triggerNoteBeam(
            new THREE.Vector3(-0.14 + norm * 0.36, 0.04, 0.15),
            this.getStaffPointInStageLocal(-0.14 + norm * 0.28, -0.04 + norm * 0.08, 0.015),
            0x22d3ee
          );
        },
      });
      return;
    }

    if (q.kind === 'key_signature') {
      pianoSynth.playMelodic(q.notes, {
        stepSec: style === 'slow' ? 0.5 : 0.28,
        noteDurationSec: style === 'slow' ? 1.0 : 0.72,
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
            this.getStaffPointInStageLocal(-0.14 + norm * 0.28, -0.04 + norm * 0.08, 0.015),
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
              this.getStaffPointInStageLocal(-0.1 + idx * 0.1, -0.04 + norm * 0.08, 0.015),
              0xfbbf24
            );
          });
        },
      });
    }
  }

  private getActiveStaffClef(): 'treble' | 'bass' {
    return this.currentQuestion?.kind === 'dictation' && this.currentQuestion.clef === 'bass'
      ? 'bass'
      : 'treble';
  }

  public playUserPlacedNotes(): void {
    pianoSynth.stopAll();
    const clef = this.getActiveStaffClef();
    const notes: Array<{ slot: number; midi: number }> = [];
    for (let i = 0; i < 4; i++) {
      const step = this.placedSteps[i];
      if (step !== null) notes.push({ slot: i, midi: clefDiatonicStepToMidi(clef, step) });
    }
    if (notes.length === 0) {
      this.setMiyoFeedback(
        'hint',
        isEn()
          ? 'No notes on the stave yet. Grab a note from the tray and drop it onto the stave!'
          : 'Dizekte henüz nota yok. Tepsiden bir notayı elinle tutup dizeğe bırak!'
      );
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
    const en = isEn();
    if (this.currentQuestion?.kind === 'multi_note') {
      this.selectedPianoMidis = [];
      this.resetPianoVisuals();
      this.clearDisplayNotes();
      this.setMiyoFeedback(
        'idle',
        en
          ? 'Cleared your piano selection! Tap the notes you heard again.'
          : 'Piyano seçimini temizledim! Duyduğun seslere tekrar dokun.'
      );
      this.emitSnapshot();
      return;
    }
    if (this.currentQuestion?.kind === 'dictation' || this.exerciseId === 'free') {
      const isDictation = this.currentQuestion?.kind === 'dictation';
      for (let i = 0; i < 4; i++) {
        if (isDictation && i === 0) continue;
        this.removePlacedNote(i);
      }
      this.setMiyoFeedback(
        'idle',
        en
          ? 'Cleared the stave! You can drop your notes back onto the lines.'
          : 'Dizeği temizledim! Notaları tekrar elinle yerleştirebilirsin.'
      );
      this.emitSnapshot();
      return;
    }
    if (this.exerciseId === 2 && this.currentQuestion?.kind === 'rhythm') {
      this.stopRhythmTimers();
      this.rhythmPhase = 'idle';
      this.rhythmRecordedBeats = [];
      this.updateDrumHeadLabel(en ? 'TAP PAD' : 'VURUŞ PEDİ', '#F59E0B');
      this.emitSnapshot();
    }
  }

  /**
   * Triggers Miyo's meow + full 3D Fireworks + 3D Pop-Up Stars & Banners!
   */
  public triggerCelebrationShow(
    speechText: string,
    notePitchForLevel1?: number,
    onApplauseEnded?: () => void
  ): () => void {
    this.solvedCount += 1;
    this.streakCount += 1;

    let cancelApplause: () => void;
    if (notePitchForLevel1 !== undefined) {
      pianoSynth.playNote(notePitchForLevel1, 0.95, 0, 0.56);
      cancelApplause = pianoSynth.playCrowdApplause(0.14, onApplauseEnded);
    } else {
      cancelApplause = pianoSynth.playCrowdApplause(0.02, onApplauseEnded);
    }
    pianoSynth.playFireworkCelebration();

    this.setMiyoFeedback('happy', speechText);
    if (!this.examFinished) {
      const lang = getLanguage();
      const en = lang === 'en';
      const levelDef =
        this.exerciseId === 'free'
          ? null
          : getLevelDefinitions(lang).find((l) => l.id === this.exerciseId) ?? null;
      const title =
        levelDef && this.mode === 'exam'
          ? `${en ? 'EXAM' : 'TEST'} ${this.examQuestionIndex + 1}/${levelDef.examQuestionCount} · ${levelDef.title}`
          : levelDef
            ? `${levelDef.numberLabel} · ${levelDef.title}`
            : en
              ? 'Free 3D Stave'
              : 'Serbest 3D Dizek';
      this.updateEaselHeader(title, this.currentQuestion?.presentationBadge ?? (en ? 'Great!' : 'Harika!'));
    }

    // Launch extravagant 3D Fireworks, Banner, Stars, Musical Notes & Confetti RIGHT IN FRONT OF THE USER'S EYES!
    let fireworkOrigin: THREE.Vector3;
    if (this.xrSession) {
      this.camera.getWorldPosition(_vec3A);
      this.camera.getWorldDirection(_vec3B);
      // Place hero burst ~0.68m directly ahead of the user's gaze (vivid stereo depth right in front of the eyes)
      _vec3C.copy(_vec3A).addScaledVector(_vec3B, 0.68);
      _vec3C.y += 0.04;
      this.stageRoot.updateWorldMatrix(true, false);
      fireworkOrigin = this.stageRoot.worldToLocal(_vec3C.clone());
    } else {
      // Desktop 3D preview: foreground directly above the front-center of the desk close to the camera
      fireworkOrigin = new THREE.Vector3(0.0, 0.3, 0.14);
    }
    this.celebrationFX.triggerFullCelebration(fireworkOrigin, this.streakCount);
    this.emitSnapshot();
    return cancelApplause;
  }

  /**
   * Triggers Option 1 + 3 wrong-answer VR feedback right in front of the user's eyes,
   * followed by a warm golden guiding spotlight illuminating the exact right pad, key, or staff!
   */
  private triggerWrongFeedbackFX(correctTargetLocal?: THREE.Vector3): void {
    let eyeOrigin: THREE.Vector3;
    if (this.xrSession) {
      this.camera.getWorldPosition(_vec3A);
      this.camera.getWorldDirection(_vec3B);
      _vec3C.copy(_vec3A).addScaledVector(_vec3B, 0.68);
      _vec3C.y += 0.03;
      this.stageRoot.updateWorldMatrix(true, false);
      eyeOrigin = this.stageRoot.worldToLocal(_vec3C.clone());
    } else {
      eyeOrigin = new THREE.Vector3(0.0, 0.29, 0.14);
    }
    this.celebrationFX.triggerWrongAnswerFeedback(eyeOrigin, correctTargetLocal);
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

    // Reveal notes/symbols on 3D staff after answering
    if (
      q.kind === 'consonance_dissonance' ||
      q.kind === 'interval' ||
      q.kind === 'chord' ||
      q.kind === 'scale'
    ) {
      if (q.spelledNotes && q.spelledNotes.length > 0) {
        this.renderSpelledNotesOnStaff(
          q.spelledNotes,
          isCorrect ? 0x34d399 : 0xf59e0b,
          q.defaultPlayback === 'melodic'
        );
      } else {
        this.renderMidiNotesOnStaff(q.notes, isCorrect ? 0x34d399 : 0xf59e0b);
      }
    } else if (q.kind === 'dynamics_articulation' && q.expressivePhrase) {
      this.renderExpressionBadgeOnStaff(
        q.expressivePhrase.symbol,
        isCorrect ? 0x34d399 : 0xf59e0b
      );
    } else if (q.kind === 'time_signature') {
      this.hologramRhythm.setRevealed(true);
    }

    if (isCorrect) {
      const l1Pitch = q.kind === 'note_reading' ? q.notes[0] : undefined;
      this.triggerCelebrationShow(
        isEn()
          ? `Meow! Correct answer: ${q.answerTitle}! Tap → Next for the next question.`
          : `Miyav! Doğru cevap: ${q.answerTitle}! Yeni soru için → Sonraki'ye dokun.`,
        l1Pitch
      );
    } else {
      this.streakCount = 0;
      this.cancelWrongReplay?.();
      this.setMiyoFeedback('hint', buildWrongChoiceExplanation(q, optionId, getLanguage()));
      // Locate the exact correct choice pad in stageLocal so the golden guiding spotlight illuminates it
      const correctPad = this.choicePadVisuals.find((p) => p.optionId === q.correctOptionId);
      let guideTarget: THREE.Vector3 | undefined;
      if (correctPad) {
        correctPad.group.getWorldPosition(_vec3D);
        this.stageRoot.updateWorldMatrix(true, false);
        guideTarget = this.stageRoot.worldToLocal(_vec3D.clone());
        guideTarget.y += 0.015;
      }
      this.triggerWrongFeedbackFX(guideTarget);
      if (q.kind !== 'note_reading' && q.kind !== 'key_signature') {
        const mode =
          q.kind === 'consonance_dissonance' || q.kind === 'dynamics_articulation'
            ? 'default'
            : 'slow';
        this.cancelWrongReplay = pianoSynth.playCrowdAww(0.02, () => {
          this.cancelWrongReplay = null;
          if (!this.disposed) {
            this.playCurrentAudio(mode);
          }
        });
      } else {
        pianoSynth.playCrowdAww(0.02);
      }
      this.emitSnapshot();
    }
  }

  private handlePianoKeyPoke(midi: number): void {
    pianoSynth.playNote(midi, 0.95, 0, 0.68);
    this.pianoKeybedPulse = 1.0;

    // Launch a rising luminous PianoVision light ribbon from the pressed hinged key up to the giant board
    const pressedKey = this.pianoKeys.find((k) => k.midi === midi);
    if (pressedKey) {
      const origin = new THREE.Vector3(
        this.pianoDeckGroup.position.x + pressedKey.hingePivot.position.x,
        this.pianoDeckGroup.position.y + pressedKey.restY + 0.015,
        this.pianoDeckGroup.position.z + pressedKey.hingePivot.position.z + (pressedKey.isBlack ? 0.04 : 0.068)
      );
      const norm = THREE.MathUtils.clamp((midi - 60) / 24, 0, 1);
      const target = this.getStaffPointInStageLocal(-0.16 + norm * 0.32, -0.05 + norm * 0.1, 0.015);
      this.acousticFX.triggerNoteBeam(origin, target, pressedKey.isBlack ? 0x7dd3fc : 0xe2c07d);
      pressedKey.ledMat.color.setHex(pressedKey.isBlack ? 0x7dd3fc : 0xfde68a);
      pressedKey.ledMat.opacity = 0.95;
    }
    if (this.currentQuestion?.kind !== 'multi_note' || this.answeredCurrent) return;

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
    const lang = getLanguage();
    const selectedText =
      this.selectedPianoMidis.map((m) => midiToSolfege(m, false, lang)).join(' – ') ||
      (lang === 'en' ? 'None yet' : 'Henüz yok');
    this.setMiyoFeedback(
      'idle',
      lang === 'en'
        ? `Selected notes (${this.selectedPianoMidis.length}/${maxCount}): ${selectedText}`
        : `Seçilen sesler (${this.selectedPianoMidis.length}/${maxCount}): ${selectedText}`
    );
  }

  private refreshPianoKeyHighlights(): void {
    const selectedSet = new Set(this.selectedPianoMidis);
    for (const key of this.pianoKeys) {
      const sel = selectedSet.has(key.midi);
      key.mat.emissive.setHex(sel ? 0x38bdf8 : 0x000000);
      key.mat.emissiveIntensity = sel ? 0.42 : 0;
      key.ledMat.color.setHex(sel ? 0x7dd3fc : 0x7dd3fc);
      key.ledMat.opacity = sel ? 0.96 : 0.08;
    }
  }

  private resetPianoVisuals(): void {
    for (const key of this.pianoKeys) {
      key.mat.emissive.setHex(0x000000);
      key.mat.emissiveIntensity = 0;
      key.ledMat.opacity = 0.08;
      key.hingePivot.rotation.x = 0;
    }
  }

  public checkCurrentAnswer(): void {
    const lang = getLanguage();
    const en = lang === 'en';
    if (this.exerciseId === 'free') {
      this.playUserPlacedNotes();
      this.triggerCelebrationShow(
        en
          ? 'Meow! What a wonderful melody—I loved it!'
          : 'Miyav! Harika bir beste oldu, çok beğendim!'
      );
      return;
    }

    const q = this.currentQuestion;
    if (!q || this.answeredCurrent) return;

    if (q.kind === 'multi_note') {
      const target = [...q.notes].sort((a, b) => a - b);
      const user = [...this.selectedPianoMidis].sort((a, b) => a - b);
      if (user.length < target.length) {
        this.setMiyoFeedback(
          'hint',
          en
            ? `Select ${target.length} notes on the piano first!`
            : `Önce piyanodan ${target.length} ses seçmelisin!`
        );
        return;
      }
      this.answeredCurrent = true;
      const isCorrect = target.every((m, idx) => m === user[idx]);
      this.recordAnswerOutcome(q, isCorrect);
      this.renderMidiNotesOnStaff(target, isCorrect ? 0x34d399 : 0xf43f5e);
      if (isCorrect) {
        this.triggerCelebrationShow(
          en
            ? `Meow! Fantastic ear! You nailed ${q.answerTitle}!`
            : `Miyav! Mükemmel kulak! ${q.answerTitle} seslerini tam buldun!`
        );
      } else {
        this.streakCount = 0;
        this.cancelWrongReplay?.();
        this.setMiyoFeedback('hint', buildWrongMultiNoteExplanation(user, target, false, lang));
        // Option 3: Illuminate the exact target piano keys in golden spotlight + guide halo!
        let sumX = 0;
        let hitCount = 0;
        const targetSet = new Set(target);
        for (const key of this.pianoKeys) {
          if (targetSet.has(key.midi)) {
            key.mat.emissive.setHex(0xe2c07d);
            key.mat.emissiveIntensity = 0.65;
            key.ledMat.color.setHex(0xfde047);
            key.ledMat.opacity = 1.0;
            sumX += this.pianoDeckGroup.position.x + key.hingePivot.position.x;
            hitCount += 1;
          }
        }
        const guideTarget = new THREE.Vector3(
          hitCount > 0 ? sumX / hitCount : this.pianoDeckGroup.position.x,
          this.pianoDeckGroup.position.y + 0.04,
          this.pianoDeckGroup.position.z + 0.05
        );
        this.triggerWrongFeedbackFX(guideTarget);
        this.cancelWrongReplay = pianoSynth.playCrowdAww(0.02, () => {
          this.cancelWrongReplay = null;
          if (!this.disposed) this.playCurrentAudio('slow');
        });
      }
      this.emitSnapshot();
      return;
    }

    if (q.kind === 'dictation') {
      const missing = this.placedSteps.some((s) => s === null);
      if (missing) {
        this.setMiyoFeedback(
          'hint',
          en
            ? 'Drop a note from the tray into every empty slot first!'
            : 'Önce boş kutulara da tepsiden nota tutup bırakmalısın!'
        );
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
        this.triggerCelebrationShow(
          en ? `Meow! Flawless dictation: ${q.answerTitle}!` : `Miyav! Kusursuz dikte: ${q.answerTitle}!`
        );
      } else {
        this.streakCount = 0;
        this.cancelWrongReplay?.();
        const clef = this.getActiveStaffClef();
        const userMidis = this.placedSteps.map((s) => clefDiatonicStepToMidi(clef, s ?? 0));
        this.setMiyoFeedback('hint', buildWrongDictationExplanation(userMidis, q.notes, false, lang));
        this.triggerWrongFeedbackFX(new THREE.Vector3(0.05, 0.06, 0.17));
        this.cancelWrongReplay = pianoSynth.playCrowdAww(0.02, () => {
          this.cancelWrongReplay = null;
          if (!this.disposed) this.playCurrentAudio('slow');
        });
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
    if (this.cancelPendingNext) {
      this.cancelPendingNext();
      this.cancelPendingNext = null;
    }
    if (this.cancelWrongReplay) {
      this.cancelWrongReplay();
      this.cancelWrongReplay = null;
    }
  }

  public startRhythmRecording(): void {
    const q = this.currentQuestion;
    if (!q || q.kind !== 'rhythm' || !q.rhythm) return;

    this.stopRhythmTimers();
    const { beatsPerMeasure, bpm } = q.rhythm;

    this.rhythmPhase = 'countin';
    this.rhythmRecordedBeats = [];
    this.setMiyoFeedback(
      'talking',
      isEn()
        ? 'Count-in starting... Get ready to strike the pad as soon as the count ends!'
        : 'Sayım başlıyor... Hazır ol, sayım bitince pedi elinle vur!'
    );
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
        this.updateDrumHeadLabel(isEn() ? `COUNT ${b + 1}` : `SAYIM ${b + 1}`, '#38BDF8');
      }, Math.round(leadInMs + b * beatMs));
      this.rhythmTimers.push(tId);
    }

    const recordStartDelay = Math.round(leadInMs + beatsPerMeasure * beatMs);
    const startTimer = window.setTimeout(() => {
      if (this.disposed) return;
      this.rhythmPhase = 'recording';
      this.updateDrumHeadLabel(isEn() ? 'YOUR TURN!' : 'SIRA SENDE!', '#34D399');
      this.setMiyoFeedback(
        'talking',
        isEn()
          ? 'Your turn! Tap the rhythm onto the drum pad now!'
          : 'Sıra sende! Şimdi tartımı vuruş pedine vurarak tekrarla!'
      );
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
      this.updateDrumHeadLabel(isEn() ? 'YOUR TURN!' : 'SIRA SENDE!', '#34D399');
    } else if (this.rhythmPhase !== 'recording') {
      if (this.rhythmPhase === 'idle' && this.exerciseId === 2 && this.currentQuestion?.kind === 'rhythm') {
        this.setMiyoFeedback(
          'talking',
          isEn()
            ? 'Nice tap! Press 🥁 Repeat on the left to record your rhythm.'
            : 'Harika vuruş! Tartımı kaydetmek için soldaki 🥁 Tekrarla tuşuna dokun.'
        );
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
    const lang = getLanguage();
    const pctStr = formatPercent(accuracyPct, lang);

    this.answeredCurrent = true;
    this.recordAnswerOutcome(q, isCorrect);
    this.hologramRhythm.setRevealed(true);

    if (isCorrect) {
      this.updateDrumHeadLabel(`${pctStr} ★`, '#34D399');
      this.triggerCelebrationShow(
        lang === 'en'
          ? `Meow! Awesome rhythm! You nailed "${q.rhythm.name}" with ${pctStr} accuracy!`
          : `Miyav! Harika ritim! ${pctStr} uyumla ${q.rhythm.name} tartımını yakaladın!`
      );
    } else {
      this.streakCount = 0;
      pianoSynth.playCrowdAww(0.02);
      this.updateDrumHeadLabel(pctStr, '#FB7185');
      this.setMiyoFeedback(
        'hint',
        buildWrongRhythmExplanation(q, taps.length, matched, expected.length, accuracyPct, lang)
      );
      this.triggerWrongFeedbackFX(new THREE.Vector3(0.12, 0.075, 0.185));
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
      this.camera.position.set(0.0, 0.56, 1.12);
    } else {
      this.camera.position.set(0.0, 0.52, 0.98);
    }
    this.controls.target.set(0.0, 0.27, -0.18);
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
    if (this.currentQuestion?.kind === 'dictation' && slotIndex === 0 && !locked) return;

    this.removePlacedNote(slotIndex);

    const midi = clefDiatonicStepToMidi(this.getActiveStaffClef(), diatonicStep);
    const group = new THREE.Group();
    group.position.set(STAFF_SLOT_X[slotIndex], this.stepToLocalY(diatonicStep), 0.015);

    const headMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        emissive: locked ? 0xf59e0b : 0x0284c7,
        emissiveIntensity: locked ? 0.34 : 0.26,
        roughness: 0.18,
        metalness: 0.14,
        clearcoat: 0.92,
      })
    );
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.0138, 20, 14)), headMat);
    head.scale.set(1.26, 0.9, 0.62);
    head.rotation.z = 0.28;
    group.add(head);

    const stemDir = diatonicStep >= 4 ? -1 : 1;
    const stem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0019, 0.0019, 0.056, 10)),
      this.staffInkMat
    );
    stem.position.set(stemDir * 0.014, stemDir * 0.028, 0);
    group.add(stem);

    if (diatonicStep <= -2) {
      const ledger = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0019, 0.0019, 0.048, 10)),
        this.staffInkMat
      );
      ledger.rotation.z = Math.PI / 2;
      ledger.position.z = -0.004;
      group.add(ledger);
    }

    if (withFeedback) {
      group.scale.setScalar(1.36);
      pianoSynth.playNote(midi, 0.85, 0, 0.75);
      this.celebrationFX.triggerMiniSpark(
        this.getStaffPointInStageLocal(STAFF_SLOT_X[slotIndex], this.stepToLocalY(diatonicStep), 0.02),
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
      const lang = getLanguage();
      const noteName = midiToSolfege(midi, false, lang);
      this.setMiyoFeedback(
        'idle',
        lang === 'en'
          ? `Placed ${noteName} in slot ${slotIndex + 1}! Tap Check when you’re ready.`
          : `${slotIndex + 1}. sıraya ${noteName} koydun! Hazır olunca Kontrol'e dokun.`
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
    this.setMiyoFeedback(
      'happy',
      isEn()
        ? 'Purrr... Thank you for petting me—you’re doing wonderfully!'
        : 'Mırrr... Beni sevdiğin için çok mutlu oldum, harika gidiyorsun!'
    );
    this.celebrationFX.triggerMiniSpark(new THREE.Vector3(-0.33, 0.24, -0.04), 0xfbbf24);
    this.acousticFX.triggerTouchRipple(new THREE.Vector3(-0.33, 0.04, -0.055), 0xfbbf24, false, 4.2);
  }

  private triggerPokable(target: PokableTarget): void {
    const now = performance.now();
    if (now - target.lastTriggeredAt < target.cooldownMs) return;
    target.lastTriggeredAt = now;

    // Tactile spring depression (rear-hinge tilt for real piano keys; vertical cushion press for glass pads)
    if (target.kind !== 'miyo') {
      if (target.hingePivot) {
        target.hingePivot.rotation.x = 0.088;
      } else {
        target.visualGroup.position.y = target.restLocalY - 0.0065;
      }
      target.mesh.getWorldPosition(_vec3C);
      this.stageRoot.worldToLocal(_vec3C);
      const rippleColor =
        target.kind === 'piano_key'
          ? 0x7dd3fc
          : target.kind === 'drum_pad' || target.kind === 'drum_start'
            ? 0x34d399
            : target.kind === 'menu_item'
              ? 0xe2e8f0
              : 0xe2c07d;
      this.acousticFX.triggerTouchRipple(
        _vec3C,
        rippleColor,
        target.kind === 'menu_item',
        target.kind === 'drum_pad' ? 5.0 : 2.6
      );
    }

    switch (target.kind) {
      case 'action': {
        pianoSynth.playSpatialPokeClick(880);
        const action = target.payload as SpatialButtonAction;
        if (action === 'menu') this.toggleExerciseMenu();
        else if (action === 'mode') this.toggleMode();
        else if (action === 'board') {
          if (this.placementTarget === 'board') {
            this.toggleBoardPlacementMode();
          } else if (this.boardMode === 'wall') {
            this.setBoardFloating();
          } else {
            this.toggleBoardPlacementMode();
          }
        } else if (action === 'listen') this.playCurrentAudio('default');
        else if (action === 'slow') {
          if (this.currentQuestion?.kind === 'dictation' || this.exerciseId === 'free') {
            this.playUserPlacedNotes();
          } else {
            this.playCurrentAudio('slow');
          }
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
      isEn()
        ? `Grabbed ${item.shortName}! Now carry it to any stave line or space and release.`
        : `${item.shortName} notasını tuttun! Şimdi dizekte istediğin çizgiye götürüp bırak.`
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
      Math.abs(_localPos.z) < 0.26 &&
      _localPos.x > -0.18 &&
      _localPos.x < 0.22 &&
      _localPos.y > -0.15 &&
      _localPos.y < 0.17;

    if (nearStaff) {
      drag.mesh.scale.setScalar(this.staffBoardRoot.scale.x * 0.92);
      let bestSlot = 0;
      let bestDist = Infinity;
      const isDictation = this.currentQuestion?.kind === 'dictation';
      const activeClef = this.getActiveStaffClef();
      for (let s = 0; s < 4; s++) {
        if (isDictation && s === 0) continue;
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
      this.ghostLedgerMesh.visible = step <= -2 || step >= 10;

      const previewMidi = clefDiatonicStepToMidi(activeClef, step);
      const label = midiToSolfege(previewMidi, false, getLanguage());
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
        pianoSynth.playNote(previewMidi, 0.34, 0, 0.45);
      }
    } else {
      drag.mesh.scale.setScalar(1.18);
      drag.snappedSlot = null;
      drag.snappedStep = null;
      this.ghostNoteGroup.visible = false;
    }
  }

  private finishNoteDrag(drag: DraggedNoteState): void {
    this.scene.remove(drag.mesh);
    this.ghostNoteGroup.visible = false;
    this.handAimRayLine.visible = false;

    if (drag.snappedSlot !== null && drag.snappedStep !== null) {
      this.placeNoteOnStaff(drag.snappedSlot, drag.snappedStep, false, true);
    } else {
      this.setMiyoFeedback(
        'idle',
        isEn()
          ? 'Point or bring the note onto the giant whiteboard and it will snap magnetically onto the stave!'
          : 'Notayı büyük beyaz tahtadaki dizeğe doğru tutup bırakırsan çizgiye mıknatıs gibi oturur!'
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
      this.stageTargetQuat.setFromAxisAngle(_upVec, yaw);
    } else {
      this.stageTargetQuat.identity();
    }

    const firstAnchor = !this.stageRoot.visible;
    if (firstAnchor) {
      this.stageRoot.position.copy(this.stageTargetPos);
      this.stageRoot.quaternion.copy(this.stageTargetQuat);
    }

    // If the giant whiteboard is in floating mode, smoothly position it farther behind the desk
    if (this.boardMode === 'floating') {
      this.computeFloatingBoardPose(this.boardTargetPos, this.boardTargetQuat);
      this.boardTargetScale = BOARD_FLOAT_SCALE;
      if (firstAnchor || !this.staffBoardRoot.visible) {
        this.staffBoardRoot.position.copy(this.boardTargetPos);
        this.staffBoardRoot.quaternion.copy(this.boardTargetQuat);
        this.staffBoardRoot.scale.setScalar(this.boardTargetScale);
      }
    }

    this.stageRoot.visible = true;
    this.staffBoardRoot.visible = true;
    this.isAnchoredOnTable = true;
    this.placementTarget = 'none';
    this.reticleGroup.visible = false;
    this.wallReticleGroup.visible = false;
    this.refreshBoardButtonVisual();
    pianoSynth.playMiyoMeow(0, 'happy');
    this.setMiyoFeedback(
      'happy',
      isEn()
        ? 'Meow! Desk is under your hands and the giant whiteboard floats ahead! Tap 🪧 Wall anytime to mount it on a wall.'
        : 'Miyav! Kumanda masası elinin altında, büyük beyaz tahta ise karşında! İstersen 🪧 Duvar tuşuyla tahtayı odanın duvarına asabilirsin.'
    );
    this.emitSnapshot();
  }

  /**
   * Hand-First WebXR Tracking:
   * - Renders glowing articulated 25-joint bare hand meshes
   * - Supports direct index-finger POKE on all 3D buttons, menu tiles, A/B/C/D pads, 3D piano keys, 3D drum pad, and Miyo!
   * - Supports thumb-index PINCH to grab 3D notes onto the giant whiteboard (including distant ray-aim!) or confirm table/wall placement!
   */
  private updateXRHandTracking(): void {
    let anyHandVisible = false;
    let anyDistantDrag = false;
    const pokables = this.getActivePokables();

    let anyPinching = false;

    for (let i = 0; i < this.handTrackers.length; i++) {
      const tracker = this.handTrackers[i];
      const aura = this.handProximityAuras[i];
      const joints = tracker.hand.joints as Record<string, THREE.Object3D | undefined> | undefined;
      const indexTip = joints?.['index-finger-tip'];
      const thumbTip = joints?.['thumb-tip'];

      if (!indexTip || !thumbTip || !indexTip.visible || !thumbTip.visible) {
        tracker.cursorMesh.visible = false;
        tracker.humanHand.setVisible(false);
        tracker.activePokeId = null;
        if (aura) aura.setProximity(0);
        continue;
      }

      anyHandVisible = true;

      // Update translucent Fresnel spatial glass hand mesh (zero GC)
      if (joints) {
        tracker.humanHand.updateFromJoints(joints);
      }

      indexTip.getWorldPosition(_vec3A);
      thumbTip.getWorldPosition(_vec3B);
      const pinchDist = _vec3A.distanceTo(_vec3B);
      if (tracker.pinching || pinchDist < 0.032) {
        anyPinching = true;
      }

      // Subtle touch halo ring on fingertip (brightens when pinching or poking, stays unobtrusive otherwise)
      _vec3C.copy(_vec3A).add(_vec3B).multiplyScalar(0.5);
      const isActiveTouch = Boolean(tracker.heldNote || tracker.pinching || tracker.activePokeId);
      tracker.cursorMesh.visible = isActiveTouch || pinchDist < 0.055;
      if (tracker.cursorMesh.visible) {
        tracker.cursorMesh.position.copy(tracker.heldNote || tracker.pinching ? _vec3C : _vec3A);
        tracker.cursorMesh.quaternion.copy(this.camera.quaternion);
        tracker.cursorMesh.scale.setScalar(isActiveTouch ? 1.1 : 0.8);
        tracker.cursorMat.opacity = isActiveTouch ? 0.82 : 0.28;
      }

      // 1. Direct Index-Finger POKE detection + PianoVision Proximity Surface Glow Aura!
      if (this.placementTarget === 'none' && !tracker.heldNote) {
        let pokedTarget: PokableTarget | null = null;
        let closestDist = 0.075; // 7.5cm PianoVision proximity glow range
        let closestTarget: PokableTarget | null = null;
        let closestLocalX = 0;
        let closestLocalY = 0;
        let closestLocalZ = 0;

        for (const target of pokables) {
          target.mesh.updateWorldMatrix(true, false);
          _invMat4.copy(target.mesh.matrixWorld).invert();
          _localPos.copy(_vec3A).applyMatrix4(_invMat4);
          if (!target.mesh.geometry.boundingBox) {
            target.mesh.geometry.computeBoundingBox();
          }
          const bb = target.mesh.geometry.boundingBox;
          if (bb) {
            // Compute shortest distance from fingertip to bounding box in local coordinates
            const cx = THREE.MathUtils.clamp(_localPos.x, bb.min.x, bb.max.x);
            const cy = THREE.MathUtils.clamp(_localPos.y, bb.min.y, bb.max.y);
            const cz = THREE.MathUtils.clamp(_localPos.z, bb.min.z, bb.max.z);
            const dx = _localPos.x - cx;
            const dy = _localPos.y - cy;
            const dz = _localPos.z - cz;
            const dist = Math.hypot(dx, dy, dz);

            if (dist < closestDist && target.kind !== 'miyo') {
              closestDist = dist;
              closestTarget = target;
              closestLocalX = cx;
              closestLocalY = target.kind === 'menu_item' ? cy : bb.max.y + 0.0025;
              closestLocalZ = target.kind === 'menu_item' ? bb.max.z + 0.0025 : cz;
            }

            _box3.copy(bb).expandByScalar(0.011); // comfortable 1.1cm touch forgiveness
            if (_box3.containsPoint(_localPos)) {
              pokedTarget = target;
              break;
            }
          }
        }

        // Update PianoVision shrinking proximity surface glow right under the approaching fingertip!
        if (aura) {
          if (closestTarget) {
            _vec3D.set(closestLocalX, closestLocalY, closestLocalZ).applyMatrix4(closestTarget.mesh.matrixWorld);
            aura.mesh.position.copy(_vec3D);
            closestTarget.mesh.getWorldQuaternion(_quat);
            aura.mesh.quaternion.copy(_quat);
            if (closestTarget.kind !== 'menu_item') {
              aura.mesh.rotateX(-Math.PI / 2);
            }
            const closeness = THREE.MathUtils.clamp(1 - closestDist / 0.075, 0, 1);
            const glowHex = closestTarget.kind === 'piano_key' ? 0x7dd3fc : 0xe2c07d;
            aura.setProximity(closeness, glowHex);
          } else {
            aura.setProximity(0);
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
      } else if (aura) {
        aura.setProximity(0);
      }

      // 2. Thumb-Index PINCH detection (table/wall placement + distant note tray grab-and-drop)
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
        // If giant whiteboard is across the room/wall, cast eye-through-hand ray onto the board plane
        this.staffFrame.getWorldPosition(_vec3D);
        const distToBoard = _vec3C.distanceTo(_vec3D);
        if (distToBoard > 0.52) {
          this.camera.getWorldPosition(_vec3A);
          _vec3B.subVectors(_vec3C, _vec3A).normalize();
          _raycaster.ray.origin.copy(_vec3A);
          _raycaster.ray.direction.copy(_vec3B);
          this.computeStaffDragPlane();
          if (_raycaster.ray.intersectPlane(_dragPlane, _hitPoint)) {
            this.updateDraggedNotePosition(tracker.heldNote, _hitPoint);
            this.handAimRayPositions[0] = _vec3C.x;
            this.handAimRayPositions[1] = _vec3C.y;
            this.handAimRayPositions[2] = _vec3C.z;
            this.handAimRayPositions[3] = _hitPoint.x;
            this.handAimRayPositions[4] = _hitPoint.y;
            this.handAimRayPositions[5] = _hitPoint.z;
            (this.handAimRayLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
            anyDistantDrag = true;
          } else {
            this.updateDraggedNotePosition(tracker.heldNote, _vec3C);
          }
        } else {
          this.updateDraggedNotePosition(tracker.heldNote, _vec3C);
        }
      }
    }

    this.handAimRayLine.visible = anyDistantDrag;
    if (this.humanHandAssets) {
      const targetGlow = anyPinching ? 1.0 : 0.0;
      const curGlow = this.humanHandAssets.skinMat.uniforms.uPinchGlow.value as number;
      this.humanHandAssets.skinMat.uniforms.uPinchGlow.value = curGlow + (targetGlow - curGlow) * 0.25;
    }

    if (anyHandVisible !== this.handTrackingActive) {
      this.handTrackingActive = anyHandVisible;
      this.emitSnapshot();
    }
  }

  private onHandPinchStart(handIdx: number, tracker: HandTrackerState, pinchWorldPos: THREE.Vector3): void {
    if (this.placementTarget === 'table' && this.reticleHasHit) {
      this.reticleGroup.getWorldPosition(_vec3A);
      this.anchorStageAt(_vec3A, true);
      return;
    }

    if (this.placementTarget === 'board' && this.wallReticleHasHit) {
      this.wallReticleGroup.getWorldPosition(_vec3A);
      this.wallReticleGroup.getWorldQuaternion(_quat);
      this.mountBoardAt(_vec3A, _quat, this.wallReticleTargetScale);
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
    if (this.placementTarget === 'table' && this.reticleHasHit) {
      this.reticleGroup.getWorldPosition(_vec3A);
      this.anchorStageAt(_vec3A, true);
      return;
    }

    if (this.placementTarget === 'board' && this.wallReticleHasHit) {
      this.wallReticleGroup.getWorldPosition(_vec3A);
      this.wallReticleGroup.getWorldQuaternion(_quat);
      this.mountBoardAt(_vec3A, _quat, this.wallReticleTargetScale);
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

  private computeDesktopWallHitPose(
    hitPoint: THREE.Vector3,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion
  ): number {
    // Curved conservatory rear wall is centered at (0, y, 0.15); face inward toward desk center
    const clampedY = THREE.MathUtils.clamp(hitPoint.y, 0.42, 1.08);
    const nx = -hitPoint.x;
    const nz = 0.15 - hitPoint.z;
    const len = Math.max(0.001, Math.hypot(nx, nz));
    const ux = nx / len;
    const uz = nz / len;
    outPos.set(hitPoint.x + ux * 0.04, clampedY, hitPoint.z + uz * 0.04);
    const yaw = Math.atan2(ux, uz);
    outQuat.setFromAxisAngle(_upVec, yaw);
    return BOARD_WALL_DEFAULT_SCALE;
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.xrSession) return;
    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_pointerNdc, this.camera);

    if (this.placementTarget === 'table') {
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

    if (this.placementTarget === 'board') {
      const wallHits = _raycaster.intersectObject(this.virtualWallHitMesh, false);
      if (wallHits.length > 0) {
        const scale = this.computeDesktopWallHitPose(wallHits[0].point, _vec3A, _quat);
        this.mountBoardAt(_vec3A, _quat, scale);
      } else {
        // Fallback: mount centered on the conservatory back wall
        _vec3A.set(0, 0.72, -2.14);
        _quat.identity();
        this.mountBoardAt(_vec3A, _quat, BOARD_WALL_DEFAULT_SCALE);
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

    if (this.placementTarget === 'table') {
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

    if (this.placementTarget === 'board') {
      const wallHits = _raycaster.intersectObject(this.virtualWallHitMesh, false);
      if (wallHits.length > 0) {
        const scale = this.computeDesktopWallHitPose(wallHits[0].point, _vec3A, _quat);
        this.wallReticleGroup.visible = true;
        this.wallReticleGroup.position.copy(_vec3A);
        this.wallReticleGroup.quaternion.copy(_quat);
        this.wallReticleGroup.scale.setScalar(scale);
        this.wallReticleTargetScale = scale;
        this.wallReticleHasHit = true;
        this.renderer.domElement.style.cursor = 'crosshair';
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

    // Desktop PianoVision hover proximity light glow right on hovered glass buttons & piano keys
    if (hoverHits.length > 0) {
      const hitObj = hoverHits[0].object;
      const hovered = pokables.find((p) => p.mesh === hitObj);
      if (hovered && hovered.kind !== 'miyo') {
        this.desktopHoverAura.mesh.position.copy(hoverHits[0].point);
        if (hovered.kind === 'menu_item') {
          hovered.mesh.getWorldQuaternion(_quat);
          this.desktopHoverAura.mesh.quaternion.copy(_quat);
          this.desktopHoverAura.mesh.position.z += 0.003;
        } else {
          this.stageRoot.getWorldQuaternion(_quat);
          this.desktopHoverAura.mesh.quaternion.copy(_quat);
          this.desktopHoverAura.mesh.rotateX(-Math.PI / 2);
          this.desktopHoverAura.mesh.position.y += 0.003;
        }
        this.desktopHoverAura.setProximity(0.76, hovered.kind === 'piano_key' ? 0x7dd3fc : 0xe2c07d);
      } else {
        this.desktopHoverAura.setProximity(0);
      }
    } else {
      this.desktopHoverAura.setProximity(0);
    }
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

      if (this.placementTarget === 'table' && this.hitTestSource && refSpace) {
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
      } else if (this.placementTarget === 'board') {
        // Scan for real vertical room walls via WebXR hit-test; fall back to crisp mid-air floating placement
        let matchedWall = false;
        if (this.hitTestSource && refSpace) {
          const hitResults = xrFrame.getHitTestResults(this.hitTestSource);
          for (let h = 0; h < hitResults.length; h++) {
            const pose = hitResults[h].getPose(refSpace);
            if (!pose) continue;
            _quat.set(
              pose.transform.orientation.x,
              pose.transform.orientation.y,
              pose.transform.orientation.z,
              pose.transform.orientation.w
            );
            // WebXR hit-test surface normal is local +Y; vertical wall => |normal.y| < 0.45
            _vec3A.set(0, 1, 0).applyQuaternion(_quat);
            if (Math.abs(_vec3A.y) < 0.45) {
              _vec3B.set(_vec3A.x, 0, _vec3A.z).normalize();
              _vec3C.set(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z);
              this.camera.getWorldPosition(_vec3D);
              if (_vec3D.sub(_vec3C).dot(_vec3B) < 0) {
                _vec3B.negate();
              }
              const yaw = Math.atan2(_vec3B.x, _vec3B.z);
              _quatB.setFromAxisAngle(_upVec, yaw);

              this.wallReticleGroup.visible = true;
              this.wallReticleGroup.position.copy(_vec3C).addScaledVector(_vec3B, 0.025);
              this.wallReticleGroup.quaternion.copy(_quatB);
              const distFromDesk = this.stageRoot.position.distanceTo(_vec3C);
              this.wallReticleTargetScale = THREE.MathUtils.clamp(
                distFromDesk * 1.45,
                BOARD_WALL_MIN_SCALE,
                BOARD_WALL_MAX_SCALE
              );
              this.wallReticleGroup.scale.setScalar(this.wallReticleTargetScale);
              this.wallReticleHasHit = true;
              matchedWall = true;
              break;
            }
          }
        }

        if (!matchedWall) {
          // Smooth mid-air room preview 1.9m ahead of the user's gaze so they can pin it anywhere in the room
          this.camera.getWorldPosition(_vec3A);
          this.camera.getWorldDirection(_vec3B);
          _vec3C.copy(_vec3A).addScaledVector(_vec3B, 1.9);
          _vec3C.y = Math.max(this.stageRoot.position.y + 0.42, _vec3C.y);
          const yaw = Math.atan2(_vec3A.x - _vec3C.x, _vec3A.z - _vec3C.z);
          _quatB.setFromAxisAngle(_upVec, yaw);
          this.wallReticleGroup.visible = true;
          this.wallReticleGroup.position.copy(_vec3C);
          this.wallReticleGroup.quaternion.copy(_quatB);
          this.wallReticleTargetScale = BOARD_FLOAT_SCALE;
          this.wallReticleGroup.scale.setScalar(this.wallReticleTargetScale);
          this.wallReticleHasHit = true;
        }
      }

      this.updateXRHandTracking();
      this.updateXRControllerDrag();
    } else {
      this.controls.update();
    }

    // 2. Smoothly glide stageRoot (desk under hands) & decoupled staffBoardRoot (giant wall/floating whiteboard)
    const glideK = 1 - Math.exp(-8 * dt);
    if (this.stageRoot.visible) {
      this.stageRoot.position.lerp(this.stageTargetPos, glideK);
      this.stageRoot.quaternion.slerp(this.stageTargetQuat, glideK);
    }
    if (this.staffBoardRoot.visible) {
      this.staffBoardRoot.position.lerp(this.boardTargetPos, glideK);
      this.staffBoardRoot.quaternion.slerp(this.boardTargetQuat, glideK);
      const nextScale = THREE.MathUtils.damp(this.staffBoardRoot.scale.x, this.boardTargetScale, 8, dt);
      this.staffBoardRoot.scale.setScalar(nextScale);
      if (this.boardMode === 'floating') {
        this.staffFrame.position.y = Math.sin(elapsed * 1.4) * 0.004;
      } else {
        this.staffFrame.position.y = THREE.MathUtils.damp(this.staffFrame.position.y, 0, 10, dt);
      }
    }

    // 3. Animate 3D Scottish Fold Miyo Sculpture, Conservatory Dust Motes & Acoustic FX
    if (this.showMiyo) {
      this.miyoCat3D.update(elapsed, dt);
      const springF = (1 - this.speechScale) * 48 - this.speechBounceVel * 7;
      this.speechBounceVel += springF * dt;
      this.speechScale = THREE.MathUtils.clamp(this.speechScale + this.speechBounceVel * dt, 0.72, 1.18);
      this.speechBubbleMesh.scale.setScalar(this.speechScale);
      this.speechBubbleMesh.position.y = 0.365 + Math.sin(elapsed * 2.4) * 0.004;
    }
    this.conservatoryStage.update(elapsed);
    this.acousticFX.update(elapsed, dt);

    // 4. Gentle idle float on note tray sculptures & placed notes
    if (this.noteTrayGroup.visible) {
      this.trayNoteGroups.forEach((grp, idx) => {
        grp.position.y = 0.022 + Math.sin(elapsed * 2.4 + idx * 0.65) * 0.003;
      });
    }
    this.placedNoteVisuals.forEach((v) => {
      if (v) {
        const s = THREE.MathUtils.damp(v.group.scale.x, 1, 9, dt);
        v.group.scale.setScalar(s);
      }
    });

    // 5. Spring recovery on all poked 3D buttons, choice pads, hinged piano keys, & rhythm drum (zero-GC)
    for (let i = 0; i < this.staticPokables.length; i++) {
      const p = this.staticPokables[i];
      if (p.hingePivot) {
        p.hingePivot.rotation.x = THREE.MathUtils.damp(p.hingePivot.rotation.x, 0, 15, dt);
      } else if (p.kind !== 'miyo') {
        p.visualGroup.position.y = THREE.MathUtils.damp(p.visualGroup.position.y, p.restLocalY, 14, dt);
      }
    }
    for (let i = 0; i < this.dynamicPokables.length; i++) {
      const p = this.dynamicPokables[i];
      if (p.hingePivot) {
        p.hingePivot.rotation.x = THREE.MathUtils.damp(p.hingePivot.rotation.x, 0, 15, dt);
      } else if (p.kind !== 'miyo') {
        p.visualGroup.position.y = THREE.MathUtils.damp(p.visualGroup.position.y, p.restLocalY, 14, dt);
      }
    }

    // 5b. Smooth PianoVision keybed ambient LED pulse decay (zero-GC)
    if (this.pianoDeckGroup.visible) {
      this.pianoKeybedPulse = Math.max(0, this.pianoKeybedPulse - dt * 2.4);
      this.pianoKeybedGlowMat.opacity = 0.28 + this.pianoKeybedPulse * 0.62;
      this.selectedMidiSet.clear();
      for (let i = 0; i < this.selectedPianoMidis.length; i++) {
        this.selectedMidiSet.add(this.selectedPianoMidis[i]);
      }
      for (let i = 0; i < this.pianoKeys.length; i++) {
        const key = this.pianoKeys[i];
        if (!this.selectedMidiSet.has(key.midi) && key.ledMat.opacity > 0.085) {
          key.ledMat.opacity = THREE.MathUtils.damp(key.ledMat.opacity, 0.08, 7, dt);
        }
      }
    }

    // 6. Drum rim beat pulse glow
    if (this.rhythmDeckGroup.visible) {
      this.drumPulse = Math.max(0, this.drumPulse - dt * 3.5);
      this.drumRimMat.emissiveIntensity = 0.36 + this.drumPulse * 1.4;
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
    const lang = getLanguage();
    const en = lang === 'en';
    const catalog = getMRExerciseCatalog(lang);
    const entry = catalog.find((e) => e.id === this.exerciseId) ?? catalog[0];
    const levelDef =
      this.exerciseId === 'free'
        ? null
        : getLevelDefinitions(lang).find((l) => l.id === this.exerciseId) ?? null;
    const canSkipQuestion =
      this.mode === 'practice' &&
      !this.answeredCurrent &&
      (this.currentQuestion?.kind === 'note_reading' ||
        this.currentQuestion?.kind === 'key_signature' ||
        (this.currentQuestion?.kind === 'dynamics_articulation' &&
          Boolean(this.currentQuestion.expressivePhrase?.visualOnly)));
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
          ? en
            ? 'Free 3D Stave'
            : 'Serbest 3D Dizek'
          : `${en ? 'Level' : 'Seviye'} ${entry.shortCode} · ${entry.label}`,
      exerciseSubtitle: this.currentQuestion?.presentationBadge ?? entry.subtitle,
      questionPrompt:
        this.currentQuestion?.prompt ??
        (en ? 'Grab notes and drop them onto the stave' : 'Notaları elinle tutup dizeğe bırak'),
      miyoMood: this.miyoMood,
      miyoSpeech: this.miyoSpeech,
      isAnchoredOnTable: this.isAnchoredOnTable,
      isPlacementMode: this.placementTarget === 'table',
      isBoardPlacementMode: this.placementTarget === 'board',
      boardMode: this.boardMode,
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
      examTotalQuestions: levelDef?.examQuestionCount ?? 20,
      examCorrectCount: this.examCorrectCount,
      examFinished: this.examFinished,
      examPassed: this.examPassed,
      examNewlyUnlockedLevel: this.examNewlyUnlockedLevel,
      rhythmPhase: this.rhythmPhase,
      stageAtmosphere: this.stageAtmosphere,
      showMiyo: this.showMiyo,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopRhythmTimers();
    pianoSynth.stopCrowdReaction();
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
    this.desktopHoverAura.dispose();
    this.handProximityAuras.forEach((a) => a.dispose());
    this.handTrackers.forEach((ht) => ht.humanHand.dispose());
    if (this.humanHandAssets) {
      this.humanHandAssets.dispose();
      this.humanHandAssets = null;
    }
    this.speechBubbleTexture.dispose();
    if (this.currentHeaderTex) this.currentHeaderTex.dispose();
    if (this.currentDrumStatusTex) this.currentDrumStatusTex.dispose();
    this.actionButtonFaceMats.forEach((info) => info.mat.map?.dispose());
    this.menuTitleFaceMat?.map?.dispose();
    this.menuTileVisuals.forEach((tile) => tile.faceMat.map?.dispose());
    this.pianoCLabelMats.forEach((entry) => entry.mat.map?.dispose());
    this.trayLabelEntries.forEach((entry) => entry.mat.map?.dispose());
    this.drumStartFaceMat?.map?.dispose();
    this.ghostBadgeMat?.map?.dispose();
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
