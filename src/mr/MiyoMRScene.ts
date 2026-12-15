import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { pianoSynth } from '../audio/PianoSynthEngine';
import { diatonicStepToMidi, midiToSolfege, MiyoMood } from '../types/music';
import {
  createBadgeCanvasTexture,
  MiyoAvatarTexture,
  MiyoSpeechBubbleTexture,
} from './miyoCanvasTexture';
import {
  generateMRChallenge,
  MR_MAX_STAFF_STEP,
  MR_MIN_STAFF_STEP,
  MR_STAFF_STEPS,
  MRChallenge,
  MRGameMode,
  MRNotePaletteItem,
  MRSceneStateSnapshot,
} from './mrMusicData';

type SpatialButtonAction = 'listen' | 'play_user' | 'check' | 'clear' | 'next' | 'reanchor';

interface HandTrackerState {
  hand: THREE.XRHandSpace;
  pinching: boolean;
  cursorMesh: THREE.Mesh;
  heldNote: DraggedNoteState | null;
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
  ringMesh: THREE.Mesh;
}

interface ParticleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

// Reusable scratch math objects (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _dragPlane = new THREE.Plane();
const _planeNormal = new THREE.Vector3();
const _planePoint = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();

// Staff geometry constants (in meters — comfortable Quest 3S tabletop scale)
const STAFF_WIDTH = 0.46;
const STAFF_LINE_STEP_Y = 0.0135; // distance between adjacent diatonic steps (line-to-space)
const STAFF_E4_LOCAL_Y = -0.048;  // bottom staff line (E4 / Mi4, diatonicStep = 0)
const STAFF_SLOT_X = [-0.088, -0.018, 0.052, 0.122];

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

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly clock = new THREE.Clock();

  // Virtual preview room elements (hidden during real Quest 3S passthrough AR)
  private readonly virtualEnvGroup = new THREE.Group();
  private virtualTableHitMesh!: THREE.Mesh;

  // Anchored Tabletop Stage (Miyo + Speech Bubble + 3D Staff Easel + Note Tray)
  private readonly stageRoot = new THREE.Group();
  private readonly stageTargetPos = new THREE.Vector3(0, 0, 0);
  private readonly stageTargetQuat = new THREE.Quaternion();

  // Staff local container (tilted easel plane for clean local-coordinate snapping)
  private readonly staffFrame = new THREE.Group();
  private readonly placedNotesGroup = new THREE.Group();
  private readonly slotGuideMeshes: THREE.Mesh[] = [];
  private ghostNoteGroup!: THREE.Group;
  private ghostLedgerMesh!: THREE.Mesh;
  private ghostBadgeMesh!: THREE.Mesh;
  private ghostBadgeMat!: THREE.MeshBasicMaterial;
  private lastGhostLabel = '';

  // Miyo & speech bubble
  private readonly miyoGroup = new THREE.Group();
  private miyoAvatarTexture!: MiyoAvatarTexture;
  private speechBubbleTexture!: MiyoSpeechBubbleTexture;
  private speechBubbleMesh!: THREE.Mesh;
  private miyoHitMesh!: THREE.Mesh;
  private speechScale = 1;
  private speechBounceVel = 0;

  // Interactive tray notes & 3D spatial easel buttons
  private readonly trayNoteHitMeshes: THREE.Mesh[] = [];
  private readonly trayNoteGroups: THREE.Group[] = [];
  private readonly spatialButtonHitMeshes: THREE.Mesh[] = [];
  private readonly placedNoteVisuals: Array<PlacedNoteVisual | null> = [null, null, null, null];
  private readonly activeBursts: ParticleBurst[] = [];

  // Table placement reticle (WebXR hit-test & desktop preview placement)
  private readonly reticleGroup = new THREE.Group();
  private reticleHasHit = false;

  // WebXR state
  private xrSession: XRSession | null = null;
  private hitTestSource: XRHitTestSource | null = null;
  private hitTestSourceRequested = false;
  private isXRSupported = false;
  private readonly handTrackers: HandTrackerState[] = [];
  private readonly controllers: THREE.XRTargetRaySpace[] = [];
  private readonly controllerDragged: Array<DraggedNoteState | null> = [null, null];

  // Pointer drag state (desktop mouse / mobile touch)
  private activePointerDrag: DraggedNoteState | null = null;
  private activePointerId: number | null = null;
  private lastPointerMoveTs = 0;

  // Gameplay & Miyo state
  private mode: MRGameMode = 'interval';
  private challenge: MRChallenge = generateMRChallenge('interval');
  private placedSteps: Array<number | null> = [null, null, null, null];
  private miyoMood: MiyoMood = 'talking';
  private miyoSpeech = '';
  private isAnchoredOnTable = true;
  private isPlacementMode = false;
  private solvedCount = 0;
  private speechTimer: number | null = null;

  // Render loop management
  private disposed = false;
  private softwareTimerId = 0;
  private envTexture: THREE.Texture | null = null;
  private readonly disposableTextures: THREE.Texture[] = [];
  private readonly disposableGeometries: THREE.BufferGeometry[] = [];
  private readonly disposableMaterials: THREE.Material[] = [];

  // Shared materials
  private brassMat!: THREE.MeshPhysicalMaterial;
  private walnutMat!: THREE.MeshStandardMaterial;
  private ebonyMat!: THREE.MeshPhysicalMaterial;

  constructor(container: HTMLElement, onStateChange: (snapshot: MRSceneStateSnapshot) => void) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1221);
    this.scene.fog = new THREE.FogExp2(0x0b1221, 0.24);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.03, 25);
    this.camera.position.set(0.02, 0.44, 0.78);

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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Studio reflections (RoomEnvironment) for gleaming brass & lacquered notes
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // OrbitControls for desktop/mobile 3D preview
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.0, 0.17, -0.02);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.42;
    this.controls.maxDistance = 1.55;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.update();

    this.initMaterials();
    this.initLights();
    this.buildVirtualConservatoryTable();
    this.buildPlacementReticle();
    this.buildTabletopStage();
    this.setupXRInputs();
    this.bindDOMEvents();

    // Load initial challenge
    this.loadChallenge(this.challenge, false);

    // Check WebXR AR support (Meta Quest 3S / WebXR AR devices)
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
        color: 0xf5b942,
        metalness: 0.9,
        roughness: 0.2,
        clearcoat: 0.35,
      })
    );

    this.walnutMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b261b,
        roughness: 0.56,
        metalness: 0.06,
      })
    );

    this.ebonyMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x111827,
        roughness: 0.22,
        metalness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
    );
  }

  private initLights(): void {
    // Warm/cool conservatory 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4df, 1.9);
    keyLight.position.set(1.2, 2.1, 1.4);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -0.9;
      keyLight.shadow.camera.right = 0.9;
      keyLight.shadow.camera.top = 0.9;
      keyLight.shadow.camera.bottom = -0.9;
      keyLight.shadow.camera.near = 0.2;
      keyLight.shadow.camera.far = 5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.015;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
    rimLight.position.set(-1.3, 1.2, -1.2);
    this.scene.add(rimLight);
  }

  private buildVirtualConservatoryTable(): void {
    // Procedural walnut grain texture for virtual desktop preview table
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
      // Subtle brass inlay border
      tctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
      tctx.lineWidth = 4;
      tctx.strokeRect(24, 24, 464, 464);
    }
    const tableTex = this.trackTex(new THREE.CanvasTexture(tableCanvas));
    tableTex.colorSpace = THREE.SRGBColorSpace;
    tableTex.wrapS = THREE.RepeatWrapping;
    tableTex.wrapT = THREE.RepeatWrapping;
    tableTex.repeat.set(2, 1.2);
    tableTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const tabletopMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tableTex,
        roughness: 0.52,
        metalness: 0.08,
      })
    );

    const tableSlab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.75, 0.045, 1.05)), tabletopMat);
    tableSlab.position.set(0, -0.0225, 0);
    tableSlab.receiveShadow = true;
    this.virtualEnvGroup.add(tableSlab);

    // Subtle brass edge trim around virtual desk
    const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.76, 0.012, 1.06)), this.brassMat);
    trim.position.set(0, -0.008, 0);
    this.virtualEnvGroup.add(trim);

    // Invisible surface collider for clicking a new table anchor point in preview mode
    this.virtualTableHitMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.72, 1.02)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    this.virtualTableHitMesh.rotation.x = -Math.PI / 2;
    this.virtualTableHitMesh.position.y = 0.001;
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
    // 1. Soft radial contact shadow plane right at y = 0.001 so stage sits firmly grounded on real or virtual table
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 22, 128, 128, 126);
      grad.addColorStop(0, 'rgba(4, 8, 18, 0.55)');
      grad.addColorStop(0.65, 'rgba(4, 8, 18, 0.22)');
      grad.addColorStop(1, 'rgba(4, 8, 18, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = this.trackTex(new THREE.CanvasTexture(shadowCanvas));
    const contactShadow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.92, 0.56)),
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
    contactShadow.position.set(0, 0.0015, 0.02);
    this.stageRoot.add(contactShadow);

    // 2. Sculpted Stage Mat / Plinth Frame (keeps Miyo, Easel, and Note Tray unified on the chosen desk)
    const matBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.8, 0.01, 0.42)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x111a2e,
          roughness: 0.78,
          metalness: 0.1,
        })
      )
    );
    matBase.position.set(0, 0.005, 0.025);
    matBase.receiveShadow = true;
    this.stageRoot.add(matBase);

    const matBorder = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.808, 0.006, 0.428)),
      this.brassMat
    );
    matBorder.position.set(0, 0.003, 0.025);
    this.stageRoot.add(matBorder);

    // 3. Build Miyo Figurine Pedestal + Live Speech Bubble (Left of the Staff)
    this.buildMiyoPedestalAndBubble();

    // 4. Build 3D Sculpted Conservatory Staff Easel (Right-Center)
    this.buildStaffEasel();

    // 5. Build Front Grab-and-Drop 3D Note Tray
    this.buildNoteTray();

    // 6. Build In-Scene 3D Spatial Buttons on the Easel Ledge
    this.buildSpatialButtons();

    this.scene.add(this.stageRoot);
  }

  private buildMiyoPedestalAndBubble(): void {
    this.miyoGroup.position.set(-0.265, 0.01, -0.025);
    this.miyoGroup.rotation.y = 0.22; // gently angled toward the staff and viewer

    // Composite 3-part pedestal (walnut disc + brass ring + velvet pad)
    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.088, 0.102, 0.022, 36)),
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

    // Animated Illustrated Miyo Cutout Standee
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.miyoAvatarTexture = new MiyoAvatarTexture(maxAniso);

    const miyoPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.21, 0.246)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.miyoAvatarTexture.texture,
          transparent: true,
          alphaTest: 0.05,
          side: THREE.DoubleSide,
        })
      )
    );
    miyoPlane.position.set(0, 0.142, 0);
    this.miyoGroup.add(miyoPlane);

    // Hitbox for petting Miyo
    this.miyoHitMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.08)),
      this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
    );
    this.miyoHitMesh.position.set(0, 0.14, 0);
    this.miyoHitMesh.userData = { kind: 'miyo' };
    this.miyoGroup.add(this.miyoHitMesh);

    // 3D Speech Bubble emerging right above Miyo's head!
    this.speechBubbleTexture = new MiyoSpeechBubbleTexture(maxAniso);
    this.speechBubbleMesh = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.36, 0.142)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.speechBubbleTexture.texture,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    this.speechBubbleMesh.position.set(0.02, 0.345, 0.02);
    this.speechBubbleMesh.renderOrder = 10;
    this.miyoGroup.add(this.speechBubbleMesh);

    this.stageRoot.add(this.miyoGroup);
  }

  private buildStaffEasel(): void {
    const easelGroup = new THREE.Group();
    easelGroup.position.set(0.09, 0.01, -0.055);

    // Walnut weighted stand base
    const baseFoot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.5, 0.024, 0.15)),
      this.walnutMat
    );
    baseFoot.position.set(0, 0.012, 0.01);
    baseFoot.castShadow = true;
    baseFoot.receiveShadow = true;
    easelGroup.add(baseFoot);

    // Rear angled brass support struts
    for (const sx of [-0.17, 0.17]) {
      const strut = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.006, 0.007, 0.21, 14)),
        this.brassMat
      );
      strut.position.set(sx, 0.11, -0.048);
      strut.rotation.x = 0.34;
      strut.castShadow = true;
      easelGroup.add(strut);
    }

    // Slanted Staff Frame (local coordinate system for notes & snapping)
    this.staffFrame.position.set(0, 0.155, 0.015);
    this.staffFrame.rotation.x = -0.18;
    easelGroup.add(this.staffFrame);

    // Midnight-navy velvet backing board with walnut frame
    const outerFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.51, 0.275, 0.018)),
      this.walnutMat
    );
    outerFrame.position.z = -0.012;
    outerFrame.castShadow = true;
    outerFrame.receiveShadow = true;
    this.staffFrame.add(outerFrame);

    const innerBoard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.478, 0.244, 0.012)),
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

    // Brass top & bottom trim bars
    for (const ty of [-0.126, 0.126]) {
      const bar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.495, 0.009, 0.02)),
        this.brassMat
      );
      bar.position.set(0, ty, -0.004);
      this.staffFrame.add(bar);
    }

    // 5 Taut Brushed-Gold Cylindrical Staff Lines (steps 0, 2, 4, 6, 8)
    const lineGeo = this.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, STAFF_WIDTH - 0.03, 12));
    for (let i = 0; i < 5; i++) {
      const step = i * 2;
      const lineMesh = new THREE.Mesh(lineGeo, this.brassMat);
      lineMesh.rotation.z = Math.PI / 2;
      lineMesh.position.set(0, this.stepToLocalY(step), 0.006);
      this.staffFrame.add(lineMesh);
    }

    // Golden Treble Clef (𝄞) Emblem on the left side of the 3D staff
    const clefCanvas = document.createElement('canvas');
    clefCanvas.width = 192;
    clefCanvas.height = 384;
    const cctx = clefCanvas.getContext('2d');
    if (cctx) {
      cctx.fillStyle = '#FCD34D';
      cctx.font = 'bold 260px Georgia, serif';
      cctx.textAlign = 'center';
      cctx.textBaseline = 'middle';
      cctx.fillText('𝄞', 96, 198);
    }
    const clefTex = this.trackTex(new THREE.CanvasTexture(clefCanvas));
    clefTex.colorSpace = THREE.SRGBColorSpace;
    const clefPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.088, 0.176)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: clefTex,
          transparent: true,
          depthWrite: false,
        })
      )
    );
    clefPlane.position.set(-0.185, this.stepToLocalY(3.6), 0.01);
    this.staffFrame.add(clefPlane);

    // 4 Vertical Slot Guides
    const slotGuideGeo = this.trackGeo(new THREE.PlaneGeometry(0.056, 0.195));
    for (let s = 0; s < STAFF_SLOT_X.length; s++) {
      const guideMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.06,
          depthWrite: false,
        })
      );
      const guide = new THREE.Mesh(slotGuideGeo, guideMat);
      guide.position.set(STAFF_SLOT_X[s], this.stepToLocalY(3), 0.004);
      this.staffFrame.add(guide);
      this.slotGuideMeshes.push(guide);
    }

    // Magnetic Snap Ghost Preview (shows where a dragged note will land!)
    this.ghostNoteGroup = new THREE.Group();
    const ghostHead = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.014, 20, 14)),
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
      this.trackGeo(new THREE.RingGeometry(0.02, 0.026, 28)),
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
      this.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.052, 10)),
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
      this.trackGeo(new THREE.PlaneGeometry(0.064, 0.028)),
      this.ghostBadgeMat
    );
    this.ghostBadgeMesh.position.set(0, 0.036, 0.012);
    this.ghostNoteGroup.add(this.ghostBadgeMesh);

    this.ghostNoteGroup.visible = false;
    this.staffFrame.add(this.ghostNoteGroup);

    // Container for placed notes on the 3D staff
    this.staffFrame.add(this.placedNotesGroup);

    this.stageRoot.add(easelGroup);
  }

  private buildNoteTray(): void {
    const trayGroup = new THREE.Group();
    trayGroup.position.set(0.04, 0.01, 0.145);

    // Sculpted walnut tray bed
    const trayBed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.66, 0.018, 0.095)),
      this.walnutMat
    );
    trayBed.position.y = 0.009;
    trayBed.castShadow = true;
    trayBed.receiveShadow = true;
    trayGroup.add(trayBed);

    const trayRail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.668, 0.006, 0.098)),
      this.brassMat
    );
    trayRail.position.y = 0.018;
    trayGroup.add(trayRail);

    // 8 Tactile Grab-and-Drop 3D Note Sculptures (Do4 .. Do5)
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const count = MR_STAFF_STEPS.length;
    const span = 0.56;

    MR_STAFF_STEPS.forEach((item, index) => {
      const t = index / (count - 1);
      const x = -span / 2 + t * span;

      const noteHolder = new THREE.Group();
      noteHolder.position.set(x, 0.024, 0);

      const sculpture = this.create3DNoteSculpture(item, maxAniso, true);
      noteHolder.add(sculpture);

      // Generous invisible grab sphere (comfortable for Quest 3S hand pinch & mouse drag)
      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.036, 12, 10)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.y = 0.024;
      hitMesh.userData = { kind: 'tray_note', item };
      noteHolder.add(hitMesh);

      this.trayNoteHitMeshes.push(hitMesh);
      this.trayNoteGroups.push(noteHolder);
      trayGroup.add(noteHolder);
    });

    this.stageRoot.add(trayGroup);
  }

  private create3DNoteSculpture(
    item: MRNotePaletteItem,
    maxAniso: number,
    includeLabel: boolean
  ): THREE.Group {
    const group = new THREE.Group();

    // Sculpted beveled notehead
    const headMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x172033,
        emissive: item.accentHex,
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.15,
        clearcoat: 0.9,
      })
    );
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.0165, 22, 16)), headMat);
    head.scale.set(1.24, 0.88, 0.72);
    head.rotation.z = 0.28;
    head.position.y = 0.018;
    head.castShadow = true;
    group.add(head);

    // Accent metallic collar ring
    const ring = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.021, 0.0022, 10, 28)),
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

    // Brass musical stem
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
          maxAniso
        )
      );
      const labelPlane = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.048, 0.023)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            map: labelTex,
            transparent: true,
          })
        )
      );
      labelPlane.position.set(0, 0.006, 0.03);
      labelPlane.rotation.x = -0.68;
      group.add(labelPlane);
    }

    return group;
  }

  private buildSpatialButtons(): void {
    const buttonConfigs: Array<{ action: SpatialButtonAction; label: string; bg: string; border: string }> = [
      { action: 'listen', label: '▶ Dinle', bg: '#78350F', border: '#F59E0B' },
      { action: 'play_user', label: '♪ Çal', bg: '#152036', border: '#38BDF8' },
      { action: 'check', label: '✓ Kontrol', bg: '#064E3B', border: '#34D399' },
      { action: 'clear', label: '↺ Sil', bg: '#1E293B', border: '#94A3B8' },
      { action: 'next', label: '→ Yeni', bg: '#1E1B4B', border: '#A78BFA' },
    ];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const buttonStrip = new THREE.Group();
    buttonStrip.position.set(0.09, 0.036, 0.042);

    const spacing = 0.098;
    const startX = -((buttonConfigs.length - 1) * spacing) / 2;

    buttonConfigs.forEach((cfg, idx) => {
      const x = startX + idx * spacing;
      const btnGroup = new THREE.Group();
      btnGroup.position.set(x, 0, 0);

      const keyCap = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.088, 0.016, 0.038)),
        this.ebonyMat
      );
      keyCap.castShadow = true;
      btnGroup.add(keyCap);

      const labelTex = this.trackTex(
        createBadgeCanvasTexture(cfg.label, cfg.bg, '#F8F6F1', cfg.border, 220, 92, maxAniso)
      );
      const topFace = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.084, 0.035)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }))
      );
      topFace.rotation.x = -Math.PI / 2;
      topFace.position.y = 0.0085;
      btnGroup.add(topFace);

      // Generous collider for hand poke & controller ray
      const hitMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.092, 0.036, 0.046)),
        this.trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.userData = { kind: 'spatial_button', action: cfg.action, group: btnGroup };
      btnGroup.add(hitMesh);

      this.spatialButtonHitMeshes.push(hitMesh);
      buttonStrip.add(btnGroup);
    });

    this.stageRoot.add(buttonStrip);
  }

  private setupXRInputs(): void {
    // 1. Hand Tracking (Meta Quest 3S native pinch-to-grab!)
    for (let i = 0; i < 2; i++) {
      const hand = this.renderer.xr.getHand(i);
      const cursorMesh = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.011, 16, 12)),
        this.trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            transparent: true,
            opacity: 0.78,
          })
        )
      );
      cursorMesh.visible = false;
      this.scene.add(cursorMesh);
      this.scene.add(hand);

      this.handTrackers.push({
        hand,
        pinching: false,
        cursorMesh,
        heldNote: null,
      });
    }

    // 2. XR Controllers (Quest Touch Plus triggers & laser rays)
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
            opacity: 0.72,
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

  /**
   * Launches native Meta Quest 3S WebXR Mixed Reality (Color Passthrough + Hit-Test + Hand Tracking).
   */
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

      // Switch to transparent passthrough background and hide the virtual preview table
      this.virtualEnvGroup.visible = false;
      this.scene.background = null;
      this.scene.fog = null;
      this.renderer.setClearColor(0x000000, 0);

      // Start in table-selection placement mode so the user can pick their real desk!
      this.isPlacementMode = true;
      this.isAnchoredOnTable = false;
      this.stageRoot.visible = false;
      this.setMiyoFeedback(
        'talking',
        'Kameranı masana doğru çevir; altın halka görününce parmağını birleştir (veya tetiğe bas) ve beni masana yerleştir!'
      );

      session.addEventListener('end', () => {
        this.xrSession = null;
        this.hitTestSource = null;
        this.hitTestSourceRequested = false;
        this.reticleGroup.visible = false;
        this.virtualEnvGroup.visible = true;
        this.scene.background = new THREE.Color(0x0b1221);
        this.scene.fog = new THREE.FogExp2(0x0b1221, 0.24);
        this.renderer.setClearColor(0x0b1221, 1);
        this.isPlacementMode = false;
        this.isAnchoredOnTable = true;
        this.stageRoot.visible = true;
        this.stageRoot.position.set(0, 0, 0);
        this.stageRoot.quaternion.identity();
        this.stageTargetPos.set(0, 0, 0);
        this.stageTargetQuat.identity();
        this.emitSnapshot();
      });

      this.renderer.xr.setReferenceSpaceType('local-floor');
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

  public togglePlacementMode(): void {
    this.isPlacementMode = !this.isPlacementMode;
    if (this.isPlacementMode) {
      this.setMiyoFeedback(
        'talking',
        this.xrSession
          ? 'Yeni masa yüzeyine bak ve altın halka görününce dokun.'
          : 'Masada beni ve dizeği koymak istediğin noktaya tıkla!'
      );
    } else {
      this.reticleGroup.visible = false;
      this.stageRoot.visible = true;
      this.setMiyoFeedback('idle', 'Yerimiz sabitlendi! Şimdi notaları tutup dizeğe bırakabilirsin.');
    }
    this.emitSnapshot();
  }

  public setMode(nextMode: MRGameMode): void {
    this.mode = nextMode;
    const next = generateMRChallenge(nextMode);
    this.loadChallenge(next, true);
  }

  public nextChallenge(): void {
    const next = generateMRChallenge(this.mode);
    this.loadChallenge(next, true);
  }

  public playChallengeAudio(): void {
    if (this.mode === 'free') {
      this.playUserPlacedNotes();
      return;
    }
    pianoSynth.stopAll();
    const midis = this.challenge.targetMidis;
    if (midis.length === 0) return;

    this.setMiyoFeedback('talking', 'Dikkatlice dinle! Duyduğun notaları tepsiden tutup dizeğe bırak.');
    midis.forEach((midi, idx) => {
      pianoSynth.playNote(midi, 1.05, idx * 0.56, 0.78);
    });
  }

  public playUserPlacedNotes(): void {
    pianoSynth.stopAll();
    const activeCount = this.getActiveSlotCount();
    const notes: Array<{ slot: number; midi: number }> = [];
    for (let i = 0; i < activeCount; i++) {
      const step = this.placedSteps[i];
      if (step !== null) {
        notes.push({ slot: i, midi: diatonicStepToMidi(step) });
      }
    }
    if (notes.length === 0) {
      this.setMiyoFeedback('hint', 'Dizekte henüz nota yok. Önce tepsiden bir notayı tutup dizeğe bırak!');
      return;
    }

    this.setMiyoFeedback('talking', 'Dizeğe yerleştirdiğin notaları çalıyorum...');
    notes.forEach((entry, idx) => {
      pianoSynth.playNote(entry.midi, 0.95, idx * 0.48, 0.76);
      window.setTimeout(() => {
        if (this.disposed) return;
        const visual = this.placedNoteVisuals[entry.slot];
        if (visual) {
          visual.group.scale.setScalar(1.28);
        }
      }, idx * 480);
    });
  }

  public clearPlacedNotes(): void {
    const activeCount = this.getActiveSlotCount();
    for (let i = 0; i < activeCount; i++) {
      if (this.challenge.lockedFirstSlot && i === 0) continue;
      this.removePlacedNote(i);
    }
    this.setMiyoFeedback('idle', 'Dizeği temizledim! Notaları tekrar elinle yerleştir.');
    this.emitSnapshot();
  }

  public checkAnswer(): void {
    if (this.mode === 'free') {
      this.playUserPlacedNotes();
      this.setMiyoFeedback('happy', this.challenge.successSpeech);
      return;
    }

    const activeCount = this.getActiveSlotCount();
    const missing = this.placedSteps.slice(0, activeCount).some((s) => s === null);
    if (missing) {
      this.setMiyoFeedback('hint', 'Önce boş kalan kutulara da tepsiden nota tutup bırakmalısın!');
      pianoSynth.playNote(58, 0.35, 0, 0.45);
      return;
    }

    let allCorrect = true;
    for (let i = 0; i < activeCount; i++) {
      const isRight = this.placedSteps[i] === this.challenge.targetSteps[i];
      if (!isRight) allCorrect = false;
      const visual = this.placedNoteVisuals[i];
      if (visual) {
        visual.headMat.emissive.setHex(isRight ? 0x10b981 : 0xf43f5e);
        visual.headMat.emissiveIntensity = 0.65;
      }
    }

    if (allCorrect) {
      this.solvedCount += 1;
      pianoSynth.playMiyoPurrChime();
      this.setMiyoFeedback('happy', this.challenge.successSpeech);
      // Celebrate with golden particle burst above the staff
      this.staffFrame.getWorldPosition(_vec3A);
      _vec3A.y += 0.05;
      this.spawnBurst(_vec3A, 0xfbbf24);
    } else {
      pianoSynth.playNote(53, 0.4, 0, 0.4);
      this.setMiyoFeedback('hint', `Çok yaklaştın! İpucu: ${this.challenge.hintSpeech}`);
    }
    this.emitSnapshot();
  }

  public resetCameraView(): void {
    if (this.xrSession) return;
    this.camera.position.set(0.02, 0.44, 0.78);
    this.controls.target.set(0, 0.17, -0.02);
    this.controls.update();
  }

  private getActiveSlotCount(): number {
    return this.mode === 'interval' ? 2 : 4;
  }

  private loadChallenge(next: MRChallenge, autoPlay: boolean): void {
    this.challenge = next;
    for (let i = 0; i < 4; i++) {
      this.removePlacedNote(i);
    }

    const activeCount = this.getActiveSlotCount();
    this.slotGuideMeshes.forEach((mesh, idx) => {
      mesh.visible = idx < activeCount;
    });

    if (next.lockedFirstSlot && next.targetSteps.length > 0) {
      this.placeNoteOnStaff(0, next.targetSteps[0], true, false);
    }

    this.setMiyoFeedback('talking', next.miyoPrompt);
    this.emitSnapshot();

    if (autoPlay && next.mode !== 'free') {
      window.setTimeout(() => {
        if (!this.disposed) this.playChallengeAudio();
      }, 280);
    }
  }

  private stepToLocalY(diatonicStep: number): number {
    return STAFF_E4_LOCAL_Y + diatonicStep * STAFF_LINE_STEP_Y;
  }

  private localYToStep(localY: number): number {
    const raw = Math.round((localY - STAFF_E4_LOCAL_Y) / STAFF_LINE_STEP_Y);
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
    if (slotIndex < 0 || slotIndex >= this.getActiveSlotCount()) return;
    if (this.challenge.lockedFirstSlot && slotIndex === 0 && !locked) return;

    this.removePlacedNote(slotIndex);

    const midi = diatonicStepToMidi(diatonicStep);
    const group = new THREE.Group();
    group.position.set(STAFF_SLOT_X[slotIndex], this.stepToLocalY(diatonicStep), 0.015);

    const headMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: locked ? 0x263248 : 0x111827,
        emissive: locked ? 0xf59e0b : 0x38bdf8,
        emissiveIntensity: locked ? 0.35 : 0.25,
        roughness: 0.2,
        metalness: 0.15,
        clearcoat: 0.9,
      })
    );
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.014, 20, 14)), headMat);
    head.scale.set(1.28, 0.9, 0.62);
    head.rotation.z = 0.28;
    group.add(head);

    // Stem goes up for low notes, down for high notes (step >= 4 / Si4)
    const stemDir = diatonicStep >= 4 ? -1 : 1;
    const stem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.056, 10)),
      this.brassMat
    );
    stem.position.set(stemDir * 0.0145, stemDir * 0.028, 0);
    group.add(stem);

    // Ledger line for Middle C (Do4, step = -2)
    if (diatonicStep <= -2) {
      const ledger = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.048, 10)),
        this.brassMat
      );
      ledger.rotation.z = Math.PI / 2;
      ledger.position.z = -0.004;
      group.add(ledger);
    }

    const ringMesh = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(0.019, 0.023, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: locked ? 0xf59e0b : 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: locked ? 0.72 : 0.45,
        })
      )
    );
    ringMesh.position.z = -0.002;
    group.add(ringMesh);

    if (withFeedback) {
      group.scale.setScalar(1.38);
      pianoSynth.playNote(midi, 0.85, 0, 0.75);
      group.getWorldPosition(_vec3A);
      this.spawnBurst(_vec3A, 0x38bdf8);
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
      ringMesh,
    };

    if (withFeedback) {
      const noteLabel = midiToSolfege(midi, true);
      this.setMiyoFeedback(
        'idle',
        `${slotIndex + 1}. sıraya ${noteLabel} koydun! Hazır olunca Kontrol tuşuna bas.`
      );
      this.emitSnapshot();
    }
  }

  private setMiyoFeedback(mood: MiyoMood, text: string): void {
    this.miyoMood = mood;
    this.miyoSpeech = text;
    this.miyoAvatarTexture.setMood(mood);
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
          this.miyoAvatarTexture.setMood('idle');
        }
      }, 3400);
    }
    this.emitSnapshot();
  }

  private spawnBurst(worldPos: THREE.Vector3, hexColor: number): void {
    const count = 20;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = worldPos.x;
      positions[i * 3 + 1] = worldPos.y;
      positions[i * 3 + 2] = worldPos.z;
      const angle = (i / count) * Math.PI * 2;
      const speed = 0.14 + Math.random() * 0.16;
      velocities[i * 3] = Math.cos(angle) * speed;
      velocities[i * 3 + 1] = 0.12 + Math.random() * 0.22;
      velocities[i * 3 + 2] = Math.sin(angle) * speed;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: hexColor,
      size: 0.014,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.activeBursts.push({ points, velocities, age: 0, maxAge: 0.65 });
  }

  private beginNoteDrag(
    source: DraggedNoteState['source'],
    item: MRNotePaletteItem,
    startWorldPos: THREE.Vector3
  ): DraggedNoteState {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const mesh = this.create3DNoteSculpture(item, maxAniso, false);
    mesh.position.copy(startWorldPos);
    mesh.scale.setScalar(1.18);
    this.scene.add(mesh);

    pianoSynth.playNote(item.midi, 0.7, 0, 0.68);
    this.setMiyoFeedback(
      'talking',
      `${item.fullName} notasını tuttun! Şimdi dizekte istediğin çizginin üzerine götürüp bırak.`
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
    drag.mesh.position.lerp(worldPos, 0.42);

    // Convert dragged world position into staffFrame local coordinates for magnetic snapping
    _localPos.copy(worldPos);
    this.staffFrame.worldToLocal(_localPos);

    const inBoundsX = _localPos.x >= -0.15 && _localPos.x <= 0.19;
    const inBoundsY = _localPos.y >= -0.12 && _localPos.y <= 0.125;
    const inBoundsZ = Math.abs(_localPos.z) <= 0.16;

    if (inBoundsX && inBoundsY && inBoundsZ) {
      const activeCount = this.getActiveSlotCount();
      let bestSlot = 0;
      let bestDist = Infinity;
      for (let s = 0; s < activeCount; s++) {
        if (this.challenge.lockedFirstSlot && s === 0) continue;
        const d = Math.abs(_localPos.x - STAFF_SLOT_X[s]);
        if (d < bestDist) {
          bestDist = d;
          bestSlot = s;
        }
      }

      const snappedStep = this.localYToStep(_localPos.y);
      drag.snappedSlot = bestSlot;
      drag.snappedStep = snappedStep;

      // Update magnetic ghost preview right on the 3D staff!
      this.ghostNoteGroup.visible = true;
      this.ghostNoteGroup.position.set(STAFF_SLOT_X[bestSlot], this.stepToLocalY(snappedStep), 0.015);
      this.ghostLedgerMesh.visible = snappedStep <= -2;

      const label = midiToSolfege(diatonicStepToMidi(snappedStep), true);
      if (label !== this.lastGhostLabel) {
        this.lastGhostLabel = label;
        const nextTex = createBadgeCanvasTexture(label, '#0F172A', '#FCD34D', '#F59E0B', 160, 72, 4);
        if (this.ghostBadgeMat.map) {
          this.ghostBadgeMat.map.dispose();
        }
        this.ghostBadgeMat.map = nextTex;
        this.ghostBadgeMat.needsUpdate = true;
      }

      // Soft pitch preview when moving up/down across staff lines
      if (drag.lastPreviewStep !== snappedStep) {
        drag.lastPreviewStep = snappedStep;
        pianoSynth.playNote(diatonicStepToMidi(snappedStep), 0.32, 0, 0.42);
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
      this.setMiyoFeedback('idle', 'Notayı dizeğin içine bırakarak yerleştirebilirsin!');
    }
  }

  private triggerSpatialButton(action: SpatialButtonAction, group?: THREE.Object3D): void {
    if (group) {
      group.position.y = -0.005;
      window.setTimeout(() => {
        if (!this.disposed) group.position.y = 0;
      }, 140);
    }

    switch (action) {
      case 'listen':
        this.playChallengeAudio();
        break;
      case 'play_user':
        this.playUserPlacedNotes();
        break;
      case 'check':
        this.checkAnswer();
        break;
      case 'clear':
        this.clearPlacedNotes();
        break;
      case 'next':
        this.nextChallenge();
        break;
      case 'reanchor':
        this.togglePlacementMode();
        break;
    }
  }

  private petMiyo(): void {
    pianoSynth.playMiyoPurrChime();
    this.miyoGroup.getWorldPosition(_vec3A);
    _vec3A.y += 0.24;
    this.spawnBurst(_vec3A, 0xfbbf24);
    this.setMiyoFeedback('happy', 'Mırrr! Beni sevdiğin için teşekkürler! Hadi bir nota daha yakalayalım.');
  }

  private anchorStageAt(position: THREE.Vector3, faceCamera: boolean): void {
    this.stageTargetPos.copy(position);
    if (faceCamera) {
      this.camera.getWorldPosition(_vec3B);
      const dx = _vec3B.x - position.x;
      const dz = _vec3B.z - position.z;
      const yaw = Math.atan2(dx, dz);
      _euler.set(0, yaw, 0);
      this.stageTargetQuat.setFromEuler(_euler);
    }
    this.stageRoot.visible = true;
    if (this.xrSession) {
      this.stageRoot.position.copy(this.stageTargetPos);
      this.stageRoot.quaternion.copy(this.stageTargetQuat);
    }
    this.isAnchoredOnTable = true;
    this.isPlacementMode = false;
    this.reticleGroup.visible = false;
    pianoSynth.playMiyoPurrChime();
    this.setMiyoFeedback('happy', 'Masanın üstüne yerleştik! Şimdi notaları elinle tutup dizeğe bırakabilirsin.');
    this.emitSnapshot();
  }

  private onXRControllerSelectStart(idx: number): void {
    const controller = this.controllers[idx];

    if (this.isPlacementMode && this.reticleHasHit) {
      this.reticleGroup.getWorldPosition(_vec3A);
      this.anchorStageAt(_vec3A, true);
      return;
    }

    _mat4.identity().extractRotation(controller.matrixWorld);
    _raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    _raycaster.ray.direction.set(0, 0, -1).applyMatrix4(_mat4);

    // 1. Check 3D Spatial Buttons
    const btnHits = _raycaster.intersectObjects(this.spatialButtonHitMeshes, false);
    if (btnHits.length > 0) {
      const { action, group } = btnHits[0].object.userData as {
        action: SpatialButtonAction;
        group: THREE.Object3D;
      };
      this.triggerSpatialButton(action, group);
      return;
    }

    // 2. Check Miyo pet
    const miyoHits = _raycaster.intersectObject(this.miyoHitMesh, false);
    if (miyoHits.length > 0) {
      this.petMiyo();
      return;
    }

    // 3. Check Tray Notes to grab
    const noteHits = _raycaster.intersectObjects(this.trayNoteHitMeshes, false);
    if (noteHits.length > 0) {
      const { item } = noteHits[0].object.userData as { item: MRNotePaletteItem };
      const drag = this.beginNoteDrag(idx === 0 ? 'ctrl0' : 'ctrl1', item, noteHits[0].point);
      this.controllerDragged[idx] = drag;
    }
  }

  private onXRControllerSelectEnd(idx: number): void {
    const drag = this.controllerDragged[idx];
    if (drag) {
      this.finishNoteDrag(drag);
      this.controllerDragged[idx] = null;
    }
  }

  private updateXRHandTracking(): void {
    for (let i = 0; i < this.handTrackers.length; i++) {
      const tracker = this.handTrackers[i];
      const joints = tracker.hand.joints as Record<string, THREE.Object3D | undefined> | undefined;
      const indexTip = joints?.['index-finger-tip'];
      const thumbTip = joints?.['thumb-tip'];

      if (!indexTip || !thumbTip || !indexTip.visible || !thumbTip.visible) {
        tracker.cursorMesh.visible = false;
        continue;
      }

      indexTip.getWorldPosition(_vec3A);
      thumbTip.getWorldPosition(_vec3B);
      const pinchDist = _vec3A.distanceTo(_vec3B);

      // Pinch midpoint
      _vec3C.copy(_vec3A).add(_vec3B).multiplyScalar(0.5);
      tracker.cursorMesh.visible = true;
      tracker.cursorMesh.position.copy(_vec3C);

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
  }

  private onHandPinchStart(handIdx: number, tracker: HandTrackerState, pinchWorldPos: THREE.Vector3): void {
    if (this.isPlacementMode && this.reticleHasHit) {
      this.reticleGroup.getWorldPosition(_vec3A);
      this.anchorStageAt(_vec3A, true);
      return;
    }

    // 1. Direct spatial button touch/pinch
    for (const btnMesh of this.spatialButtonHitMeshes) {
      btnMesh.getWorldPosition(_vec3A);
      if (_vec3A.distanceTo(pinchWorldPos) < 0.055) {
        const { action, group } = btnMesh.userData as {
          action: SpatialButtonAction;
          group: THREE.Object3D;
        };
        this.triggerSpatialButton(action, group);
        return;
      }
    }

    // 2. Pet Miyo
    this.miyoHitMesh.getWorldPosition(_vec3A);
    if (_vec3A.distanceTo(pinchWorldPos) < 0.13) {
      this.petMiyo();
      return;
    }

    // 3. Grab nearest note from the tray
    let closestItem: MRNotePaletteItem | null = null;
    let closestDist = 0.075;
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

    // Table surface selection mode in desktop/mobile 3D preview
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

    // 1. Check 3D spatial easel buttons
    const btnHits = _raycaster.intersectObjects(this.spatialButtonHitMeshes, false);
    if (btnHits.length > 0) {
      const { action, group } = btnHits[0].object.userData as {
        action: SpatialButtonAction;
        group: THREE.Object3D;
      };
      this.triggerSpatialButton(action, group);
      return;
    }

    // 2. Check Miyo pet
    const miyoHits = _raycaster.intersectObject(this.miyoHitMesh, false);
    if (miyoHits.length > 0) {
      this.petMiyo();
      return;
    }

    // 3. Grab a 3D note from the front tray!
    const noteHits = _raycaster.intersectObjects(this.trayNoteHitMeshes, false);
    if (noteHits.length > 0) {
      const { item } = noteHits[0].object.userData as { item: MRNotePaletteItem };
      this.activePointerId = e.pointerId;
      this.controls.enabled = false;
      this.renderer.domElement.setPointerCapture(e.pointerId);
      this.activePointerDrag = this.beginNoteDrag('mouse', item, noteHits[0].point);
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.xrSession) return;
    const now = performance.now();
    if (!this.activePointerDrag && !this.isPlacementMode && now - this.lastPointerMoveTs < 40) {
      return;
    }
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
      } else {
        this.reticleGroup.visible = false;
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

    // Subtle pointer hover cursor feedback
    const hoverable = [
      ...this.trayNoteHitMeshes,
      ...this.spatialButtonHitMeshes,
      this.miyoHitMesh,
    ];
    const hits = _raycaster.intersectObjects(hoverable, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'grab' : 'default';
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerDrag && e.pointerId === this.activePointerId) {
      this.finishNoteDrag(this.activePointerDrag);
      this.activePointerDrag = null;
      this.activePointerId = null;
      this.controls.enabled = true;
      try {
        this.renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
    }
  };

  private readonly handleResize = (): void => {
    if (this.disposed || this.xrSession) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private bindDOMEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('resize', this.handleResize);
  }

  private readonly renderFrame = (_time?: number, xrFrame?: XRFrame): void => {
    if (this.disposed) return;

    const delta = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    // 1. WebXR Hit-Test (Quest 3S table/desk detection)
    if (xrFrame && this.xrSession) {
      const refSpace = this.renderer.xr.getReferenceSpace();
      if (!this.hitTestSourceRequested) {
        this.hitTestSourceRequested = true;
        void this.xrSession.requestReferenceSpace('viewer').then((viewerSpace) => {
          return this.xrSession?.requestHitTestSource?.({ space: viewerSpace });
        }).then((source) => {
          if (source) this.hitTestSource = source;
        }).catch(() => {});
      }

      if (this.isPlacementMode && this.hitTestSource && refSpace) {
        const hitResults = xrFrame.getHitTestResults(this.hitTestSource);
        if (hitResults.length > 0) {
          const pose = hitResults[0].getPose(refSpace);
          if (pose) {
            this.reticleHasHit = true;
            this.reticleGroup.visible = true;
            this.reticleGroup.position.set(
              pose.transform.position.x,
              pose.transform.position.y,
              pose.transform.position.z
            );
          }
        } else {
          this.reticleHasHit = false;
          this.reticleGroup.visible = false;
        }
      }

      this.updateXRHandTracking();
      this.updateXRControllerDrag();
    } else {
      // Desktop / mobile smooth table sliding + orbit damping
      this.stageRoot.position.x = THREE.MathUtils.damp(this.stageRoot.position.x, this.stageTargetPos.x, 8, delta);
      this.stageRoot.position.z = THREE.MathUtils.damp(this.stageRoot.position.z, this.stageTargetPos.z, 8, delta);
      this.controls.update();
    }

    // 2. Animate Miyo's live 2D canvas & speech bubble spring
    this.miyoAvatarTexture.update(elapsed);
    const springForce = (1 - this.speechScale) * 58 - this.speechBounceVel * 9.5;
    this.speechBounceVel += springForce * delta;
    this.speechScale = Math.max(0.5, this.speechScale + this.speechBounceVel * delta);
    this.speechBubbleMesh.scale.setScalar(this.speechScale);
    this.speechBubbleMesh.position.y = 0.345 + Math.sin(elapsed * 2.1) * 0.006;

    // 3. Gentle levitation of tray notes
    for (let i = 0; i < this.trayNoteGroups.length; i++) {
      this.trayNoteGroups[i].position.y = 0.024 + Math.sin(elapsed * 2.2 + i * 0.65) * 0.0025;
    }

    // 4. Smoothly settle placed notes back to scale 1.0 after pop/play animation
    for (const visual of this.placedNoteVisuals) {
      if (visual) {
        const s = THREE.MathUtils.damp(visual.group.scale.x, 1, 9, delta);
        visual.group.scale.setScalar(s);
      }
    }

    // 5. Update golden celebratory bursts
    for (let i = this.activeBursts.length - 1; i >= 0; i--) {
      const burst = this.activeBursts[i];
      burst.age += delta;
      if (burst.age >= burst.maxAge) {
        this.scene.remove(burst.points);
        burst.points.geometry.dispose();
        (burst.points.material as THREE.Material).dispose();
        this.activeBursts.splice(i, 1);
        continue;
      }
      const posAttr = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let p = 0; p < posAttr.count; p++) {
        posAttr.setXYZ(
          p,
          posAttr.getX(p) + burst.velocities[p * 3] * delta,
          posAttr.getY(p) + burst.velocities[p * 3 + 1] * delta,
          posAttr.getZ(p) + burst.velocities[p * 3 + 2] * delta
        );
        burst.velocities[p * 3 + 1] -= 0.45 * delta;
      }
      posAttr.needsUpdate = true;
      (burst.points.material as THREE.PointsMaterial).opacity = 1 - burst.age / burst.maxAge;
    }

    this.renderer.render(this.scene, this.camera);
  };

  private scheduleSoftwareTick(): void {
    if (this.disposed) return;
    this.renderFrame();
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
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
    this.onStateChange({
      mode: this.mode,
      challenge: this.challenge,
      placedSteps: [...this.placedSteps],
      miyoMood: this.miyoMood,
      miyoSpeech: this.miyoSpeech,
      isAnchoredOnTable: this.isAnchoredOnTable,
      isPlacementMode: this.isPlacementMode,
      isXRSessionActive: Boolean(this.xrSession),
      isXRSupported: this.isXRSupported,
      solvedCount: this.solvedCount,
    });
  }

  public dispose(): void {
    this.disposed = true;
    window.clearTimeout(this.softwareTimerId);
    if (this.speechTimer !== null) {
      window.clearTimeout(this.speechTimer);
    }
    this.renderer.setAnimationLoop(null);

    if (this.xrSession) {
      void this.xrSession.end().catch(() => {});
    }

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('resize', this.handleResize);

    this.controls.dispose();
    this.miyoAvatarTexture.dispose();
    this.speechBubbleTexture.dispose();
    if (this.ghostBadgeMat?.map) {
      this.ghostBadgeMat.map.dispose();
    }
    this.envTexture?.dispose();

    for (const burst of this.activeBursts) {
      burst.points.geometry.dispose();
      (burst.points.material as THREE.Material).dispose();
    }
    this.disposableTextures.forEach((t) => t.dispose());
    this.disposableGeometries.forEach((g) => g.dispose());
    this.disposableMaterials.forEach((m) => m.dispose());

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
