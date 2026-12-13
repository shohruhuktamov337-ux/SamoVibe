import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  accretionFragmentShader,
  accretionVertexShader,
  atmosphereFragmentShader,
  atmosphereVertexShader,
  galaxyFragmentShader,
  galaxyVertexShader,
  nebulaVeilFragmentShader,
  nebulaVeilVertexShader,
  starFragmentShader,
  starVertexShader,
} from './shaders';
import {
  COSMIC_PALETTES,
  type AudioAnalysisData,
  type CameraViewId,
  type CosmicPalette,
  type CosmicPaletteId,
} from '../types/universe';

// Pre-allocated math helpers (Zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

interface PlanetAnchor {
  name: string;
  center: THREE.Vector3;
  cameraOffset: THREE.Vector3;
  exclusionRadius: number;
}

// Placed far from the central galactic core light (~88-98 units out) in serene deep space
const PLANET_ANCHORS: PlanetAnchor[] = [
  {
    name: 'Halqali Gigant',
    center: new THREE.Vector3(74.0, 9.0, 48.0),
    cameraOffset: new THREE.Vector3(-13.5, 5.8, 17.0),
    exclusionRadius: 19.0,
  },
  {
    name: 'Moviy Sayyora',
    center: new THREE.Vector3(-82.0, 11.5, 44.0),
    cameraOffset: new THREE.Vector3(11.5, 4.6, 13.0),
    exclusionRadius: 16.0,
  },
  {
    name: 'Alvon Toshsayyora',
    center: new THREE.Vector3(32.0, -9.0, -86.0),
    cameraOffset: new THREE.Vector3(-10.5, 4.8, -12.0),
    exclusionRadius: 16.0,
  },
  {
    name: 'Zumrad Muz Giganti',
    center: new THREE.Vector3(-48.0, -10.5, -78.0),
    cameraOffset: new THREE.Vector3(11.5, 5.0, -13.0),
    exclusionRadius: 16.5,
  },
  {
    name: 'Qizil Mars',
    center: new THREE.Vector3(90.0, -7.0, -24.0),
    cameraOffset: new THREE.Vector3(-10.0, 4.0, 10.5),
    exclusionRadius: 14.5,
  },
  {
    name: 'Oltin Kristall',
    center: new THREE.Vector3(-94.0, 6.0, -20.0),
    cameraOffset: new THREE.Vector3(11.0, 4.8, 12.5),
    exclusionRadius: 16.0,
  },
  {
    name: 'Binafsha Gigant',
    center: new THREE.Vector3(10.0, 14.0, 96.0),
    cameraOffset: new THREE.Vector3(-12.0, 5.4, -14.0),
    exclusionRadius: 17.0,
  },
];

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const GALAXY_CORE_PRESET: CameraPreset = {
  position: new THREE.Vector3(0, 54, 124),
  target: new THREE.Vector3(0, 0, 0),
};

const CORE_PRESET: CameraPreset = {
  position: new THREE.Vector3(0, 9.5, 28.0),
  target: new THREE.Vector3(0, 0, 0),
};

interface MeteorItem {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

export class UniverseSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private isSoftwareGl: boolean;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Materials & uniforms
  private starMaterial!: THREE.ShaderMaterial;
  private galaxyMaterial!: THREE.ShaderMaterial;
  private veilMaterial!: THREE.ShaderMaterial;
  private accretionMaterial!: THREE.ShaderMaterial;
  private giantAtmoMaterial!: THREE.ShaderMaterial;
  private oceanAtmoMaterial!: THREE.ShaderMaterial;
  private volcanicAtmoMaterial!: THREE.ShaderMaterial;
  private coreHaloMaterial!: THREE.ShaderMaterial;
  private coreSphereMaterial!: THREE.MeshBasicMaterial;
  private giantPlanetMaterial!: THREE.MeshStandardMaterial;
  private innerRingMaterial!: THREE.MeshStandardMaterial;
  private outerRingMaterial!: THREE.MeshStandardMaterial;
  private volcanicRingMaterial!: THREE.MeshStandardMaterial;
  private iceRingMaterial!: THREE.MeshStandardMaterial;
  private goldRingMaterial!: THREE.MeshStandardMaterial;
  private innerRingMesh!: THREE.Mesh;
  private outerRingMesh!: THREE.Mesh;
  private ringDebrisMesh!: THREE.InstancedMesh;
  private planetRingLine!: THREE.LineLoop;
  private planetRingGeometry!: THREE.BufferGeometry;
  private planetRingPositions!: Float32Array;
  private planetRingMaterial!: THREE.LineBasicMaterial;
  private spectrumLine!: THREE.LineLoop;
  private spectrumGeometry!: THREE.BufferGeometry;
  private spectrumPositions!: Float32Array;
  private spectrumMaterial!: THREE.LineBasicMaterial;

  // Scene groups & celestial bodies
  private starPoints!: THREE.Points;
  private galaxyPoints!: THREE.Points;
  private galaxySwirlPhase = 0;
  private coreGroup = new THREE.Group();
  private veilGroup = new THREE.Group();
  private giantSystemGroup = new THREE.Group();
  private giantBodyGroup = new THREE.Group();
  private giantMoon1Pivot = new THREE.Group();
  private giantMoon2Pivot = new THREE.Group();

  private oceanSystemGroup = new THREE.Group();
  private oceanBodyGroup = new THREE.Group();
  private oceanCloudMesh!: THREE.Mesh;
  private oceanMoonPivot = new THREE.Group();

  private volcanicSystemGroup = new THREE.Group();
  private volcanicBodyGroup = new THREE.Group();

  private iceGiantSystemGroup = new THREE.Group();
  private iceGiantBodyGroup = new THREE.Group();
  private iceGiantMoonPivot = new THREE.Group();

  private marsSystemGroup = new THREE.Group();
  private marsBodyGroup = new THREE.Group();
  private marsMoon1Pivot = new THREE.Group();
  private marsMoon2Pivot = new THREE.Group();

  private goldCrystalSystemGroup = new THREE.Group();
  private goldCrystalBodyGroup = new THREE.Group();

  private amethystSystemGroup = new THREE.Group();
  private amethystBodyGroup = new THREE.Group();
  private amethystMoonPivot = new THREE.Group();

  private clickablePlanets: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private pointerDownPos = new THREE.Vector2();
  private pointerNdc = new THREE.Vector2();

  private keyLight!: THREE.PointLight;
  private planetKeyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private meteors: MeteorItem[] = [];
  private meteorCooldown = 0;

  // Palette & Camera state
  private currentPalette: CosmicPalette = COSMIC_PALETTES.somoni;
  private targetPalette: CosmicPalette = COSMIC_PALETTES.somoni;
  private activeView: CameraViewId = 'galaxy';
  private activePlanetIndex = 0;
  private cameraTransitioning = false;
  private desiredCamPos = new THREE.Vector3().copy(GALAXY_CORE_PRESET.position);
  private desiredCamTarget = new THREE.Vector3().copy(GALAXY_CORE_PRESET.target);
  private voyageAngle = 0;
  private cinemaTimer = 0;
  private cinemaStage = 0;

  private sampleAudio: (delta: number) => AudioAnalysisData;
  private onContextLostCallback?: (lost: boolean) => void;
  private onPlanetClickCallback?: (planetIndex: number) => void;
  private disposableTextures: THREE.Texture[] = [];
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  constructor(
    container: HTMLElement,
    sampleAudio: (delta: number) => AudioAnalysisData,
    initialPalette: CosmicPaletteId,
    initialView: CameraViewId,
    onContextLost?: (lost: boolean) => void,
    onPlanetClick?: (planetIndex: number) => void,
    preAcquired?: {
      canvas: HTMLCanvasElement;
      context: WebGL2RenderingContext | WebGLRenderingContext;
      antialias: boolean;
    },
  ) {
    this.container = container;
    this.sampleAudio = sampleAudio;
    this.onContextLostCallback = onContextLost;
    this.onPlanetClickCallback = onPlanetClick;
    this.currentPalette = COSMIC_PALETTES[initialPalette];
    this.targetPalette = COSMIC_PALETTES[initialPalette];
    this.activeView = initialView;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const acquired = preAcquired ?? UniverseSceneController.acquireWebGLContext();
    if (!acquired) {
      throw new Error('WebGL context unavailable');
    }

    this.renderer = new THREE.WebGLRenderer({
      canvas: acquired.canvas,
      context: acquired.context,
      antialias: acquired.antialias,
      powerPreference: 'high-performance',
    });
    this.isSoftwareGl = UniverseSceneController.isSoftwareRenderer(
      this.renderer.getContext(),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const bgColor = new THREE.Color(this.currentPalette.backgroundHex);
    this.scene.background = bgColor;
    this.scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.0014);

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 1600);
    this.camera.position.copy(GALAXY_CORE_PRESET.position);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(envScene, 0.04).texture;
    this.scene.environment = envTex;
    this.disposableTextures.push(envTex);
    envScene.dispose();
    pmremGenerator.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.05;
    this.controls.enablePan = true;
    this.controls.minDistance = 6.0;
    this.controls.maxDistance = 300;
    this.controls.autoRotate = false;
    this.controls.addEventListener('start', () => {
      this.cameraTransitioning = false;
    });

    this.setupLighting();
    this.buildDeepStarfield();
    this.buildSpiralGalaxyAndNebula();
    this.buildCosmicAuroraVeils();
    this.buildGalacticCore();
    this.buildHarmonicSpectrumRing();
    this.buildHeroRingedGiant();
    this.buildOceanPlanet();
    this.buildVolcanicPlanet();
    this.buildExtraOuterPlanets();
    this.buildMeteorPool();

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.22,
        0.36,
        0.92,
      );
      this.composer.addPass(this.bloomPass);
      this.renderer.compile(this.scene, this.camera);
    }

    this.setCameraView(initialView, true);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.startLoop();
  }

  public static acquireWebGLContext(): {
    canvas: HTMLCanvasElement;
    context: WebGL2RenderingContext | WebGLRenderingContext;
    antialias: boolean;
  } | null {
    const attempts: Array<{
      type: 'webgl2' | 'webgl';
      attrs: WebGLContextAttributes;
      antialias: boolean;
    }> = [
      {
        type: 'webgl2',
        attrs: { antialias: true, powerPreference: 'high-performance' },
        antialias: true,
      },
      {
        type: 'webgl2',
        attrs: { antialias: false, failIfMajorPerformanceCaveat: false },
        antialias: false,
      },
      {
        type: 'webgl',
        attrs: { antialias: false, failIfMajorPerformanceCaveat: false },
        antialias: false,
      },
    ];

    for (const attempt of attempts) {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext(attempt.type, attempt.attrs) as
          | WebGL2RenderingContext
          | WebGLRenderingContext
          | null;
        if (ctx && !ctx.isContextLost()) {
          return { canvas, context: ctx, antialias: attempt.antialias };
        }
      } catch {
        // Try next context profile silently
      }
    }
    return null;
  }

  private static isSoftwareRenderer(
    gl: WebGLRenderingContext | WebGL2RenderingContext | null,
  ): boolean {
    if (!gl) return true;
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) ?? '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private setupLighting(): void {
    // 1. Central galactic core point light (gentle range so outer planets sit far from its glare)
    this.keyLight = new THREE.PointLight(0xffdfad, 58, 190, 1.25);
    this.keyLight.position.set(0, 3, 0);
    this.scene.add(this.keyLight);

    // 2. Crisp directional stellar key light illuminating outer planets evenly
    this.planetKeyLight = new THREE.DirectionalLight(0xfff1dc, 1.95);
    this.planetKeyLight.position.set(28, 38, 52);
    if (!this.isSoftwareGl) {
      this.planetKeyLight.castShadow = true;
      this.planetKeyLight.shadow.bias = -0.0005;
      this.planetKeyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.planetKeyLight);

    // 3. Cool cosmic rim light
    this.rimLight = new THREE.DirectionalLight(0x7ca8ff, 0.9);
    this.rimLight.position.set(-60, -18, -48);
    this.scene.add(this.rimLight);

    // 4. Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0xa3bcff, 0x1a1730, 0.65);
    this.scene.add(this.hemiLight);
  }

  private buildDeepStarfield(): void {
    const count = 25000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const starTints = [
      new THREE.Color('#cad8ff'),
      new THREE.Color('#eef2ff'),
      new THREE.Color('#fff5e4'),
      new THREE.Color('#ffd9a0'),
      new THREE.Color('#ffb085'),
      new THREE.Color('#b8d4ff'),
    ];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const isJewelStar = i < 240;
      const isMilkyWayBand = !isJewelStar && i < count * 0.45;

      if (isMilkyWayBand) {
        const theta = Math.random() * Math.PI * 2;
        const r = 180 + Math.random() * 360;
        const bandSpread = (Math.random() - 0.5) * (Math.random() * 76);
        positions[i3] = Math.cos(theta) * r;
        positions[i3 + 1] = bandSpread + Math.sin(theta * 2.0) * 22;
        positions[i3 + 2] = Math.sin(theta) * r;
      } else {
        const u = Math.random();
        const v = Math.random();
        const theta = u * 2.0 * Math.PI;
        const phi = Math.acos(2.0 * v - 1.0);
        const r = isJewelStar ? 140 + Math.random() * 240 : 195 + Math.random() * 340;
        positions[i3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = r * Math.cos(phi);
        positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }

      const tint = starTints[Math.floor(Math.pow(Math.random(), 1.1) * starTints.length)];
      colors[i3] = tint.r;
      colors[i3 + 1] = tint.g;
      colors[i3 + 2] = tint.b;

      sizes[i] = isJewelStar
        ? 3.2 + Math.random() * 3.0
        : Math.pow(Math.random(), 3.2) * 3.8 + 0.6;
      phases[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTreble: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
      },
      vertexShader: starVertexShader,
      fragmentShader: starFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const stars = new THREE.Points(geometry, this.starMaterial);
    stars.frustumCulled = false;
    this.starPoints = stars;
    this.scene.add(stars);

    this.disposableGeometries.push(geometry);
    this.disposableMaterials.push(this.starMaterial);
  }

  private buildSpiralGalaxyAndNebula(): void {
    const count = 38000;
    const branches = 4;
    const maxRadius = 125;

    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const randoms = new Float32Array(count);
    const radii = new Float32Array(count);
    const angles = new Float32Array(count);
    const isNebula = new Float32Array(count);

    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 3) {
      attempts += 1;
      const nebulaFlag = placed % 6 === 0 ? 1.0 : 0.0;
      const r = Math.pow(Math.random(), nebulaFlag > 0.5 ? 1.15 : 1.52) * maxRadius;
      const branchAngle = ((placed % branches) / branches) * Math.PI * 2;
      const spinAngle = r * 0.135;

      const scatterPower = nebulaFlag > 0.5 ? 1.6 : 2.5;
      const spreadScale = nebulaFlag > 0.5 ? 0.52 : 0.32;
      const randomX =
        Math.pow(Math.random(), scatterPower) *
        (Math.random() < 0.5 ? 1 : -1) *
        spreadScale *
        (r * 0.6 + 3.4);
      const randomZ =
        Math.pow(Math.random(), scatterPower) *
        (Math.random() < 0.5 ? 1 : -1) *
        spreadScale *
        (r * 0.6 + 3.4);
      const randomY =
        Math.pow(Math.random(), 2.6) *
        (Math.random() < 0.5 ? 1 : -1) *
        (nebulaFlag > 0.5 ? 4.8 : 2.6) *
        (1.0 - (r / maxRadius) * 0.55);

      const angle = branchAngle + spinAngle;
      const px = Math.cos(angle) * r + randomX;
      const pz = Math.sin(angle) * r + randomZ;

      let tooCloseToPlanet = false;
      for (const anchor of PLANET_ANCHORS) {
        const dx = px - anchor.center.x;
        const dy = randomY - anchor.center.y;
        const dz = pz - anchor.center.z;
        if (dx * dx + dy * dy + dz * dz < anchor.exclusionRadius * anchor.exclusionRadius) {
          tooCloseToPlanet = true;
          break;
        }
      }
      if (tooCloseToPlanet) continue;

      const i3 = placed * 3;
      const actualR = Math.sqrt(px * px + pz * pz);
      const actualAngle = Math.atan2(pz, px);

      positions[i3] = px;
      positions[i3 + 1] = randomY;
      positions[i3 + 2] = pz;

      radii[placed] = actualR;
      angles[placed] = actualAngle;
      randoms[placed] = Math.random();
      isNebula[placed] = nebulaFlag;
      sizes[placed] =
        nebulaFlag > 0.5
          ? 9.0 + Math.random() * 14.5
          : 1.0 + Math.pow(Math.random(), 2.2) * 3.6;

      placed += 1;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));
    geometry.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
    geometry.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
    geometry.setAttribute('aIsNebula', new THREE.BufferAttribute(isNebula, 1));

    this.galaxyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSwirlPhase: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeat: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uCoreColor: { value: new THREE.Color(this.currentPalette.coreColor) },
        uInnerColor: { value: new THREE.Color(this.currentPalette.innerArmColor) },
        uOuterColor: { value: new THREE.Color(this.currentPalette.outerArmColor) },
        uNebulaColor: { value: new THREE.Color(this.currentPalette.nebulaAccent) },
      },
      vertexShader: galaxyVertexShader,
      fragmentShader: galaxyFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const galaxy = new THREE.Points(geometry, this.galaxyMaterial);
    galaxy.frustumCulled = false;
    this.galaxyPoints = galaxy;
    this.scene.add(galaxy);

    this.disposableGeometries.push(geometry);
    this.disposableMaterials.push(this.galaxyMaterial);
  }

  /**
   * Two sweeping, translucent iridescent cosmic aurora ribbons arching through space.
   */
  private buildCosmicAuroraVeils(): void {
    this.veilMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeat: { value: 0 },
        uColorA: { value: new THREE.Color(this.currentPalette.innerArmColor) },
        uColorB: { value: new THREE.Color(this.currentPalette.nebulaAccent) },
      },
      vertexShader: nebulaVeilVertexShader,
      fragmentShader: nebulaVeilFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const createVeilArc = (radius: number, height: number, tiltX: number, tiltZ: number) => {
      const geo = new THREE.CylinderGeometry(radius, radius * 1.08, height, 128, 12, true);
      const mesh = new THREE.Mesh(geo, this.veilMaterial);
      mesh.rotation.x = tiltX;
      mesh.rotation.z = tiltZ;
      this.veilGroup.add(mesh);
      this.disposableGeometries.push(geo);
    };

    createVeilArc(48, 18, 0.22, 0.14);
    createVeilArc(66, 22, -0.26, -0.18);
    this.scene.add(this.veilGroup);
    this.disposableMaterials.push(this.veilMaterial);
  }

  private buildGalacticCore(): void {
    const coreGeo = new THREE.SphereGeometry(2.6, 48, 48);
    this.coreSphereMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.currentPalette.coreColor),
    });
    const coreSphere = new THREE.Mesh(coreGeo, this.coreSphereMaterial);
    this.coreGroup.add(coreSphere);

    const haloGeo = new THREE.SphereGeometry(4.4, 48, 48);
    this.coreHaloMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(this.currentPalette.coreColor) },
        uIntensity: { value: 0.42 },
        uBass: { value: 0 },
      },
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    const haloMesh = new THREE.Mesh(haloGeo, this.coreHaloMaterial);
    this.coreGroup.add(haloMesh);

    const diskGeo = new THREE.PlaneGeometry(24.0, 24.0, 1, 1);
    this.accretionMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uBeat: { value: 0 },
        uCoreColor: { value: new THREE.Color(this.currentPalette.coreColor) },
        uAccentColor: { value: new THREE.Color(this.currentPalette.innerArmColor) },
      },
      vertexShader: accretionVertexShader,
      fragmentShader: accretionFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const diskMesh = new THREE.Mesh(diskGeo, this.accretionMaterial);
    diskMesh.rotation.x = -Math.PI / 2 + 0.14;
    this.coreGroup.add(diskMesh);

    const disk2Mesh = new THREE.Mesh(diskGeo, this.accretionMaterial);
    disk2Mesh.rotation.x = -Math.PI / 2 - 0.18;
    disk2Mesh.rotation.y = 0.7;
    disk2Mesh.scale.setScalar(0.76);
    this.coreGroup.add(disk2Mesh);

    this.scene.add(this.coreGroup);
    this.disposableGeometries.push(coreGeo, haloGeo, diskGeo);
    this.disposableMaterials.push(this.coreSphereMaterial, this.coreHaloMaterial, this.accretionMaterial);
  }

  private buildHarmonicSpectrumRing(): void {
    const segments = 128;
    this.spectrumPositions = new Float32Array(segments * 3);
    const radius = 15.8;

    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      this.spectrumPositions[i * 3] = Math.cos(a) * radius;
      this.spectrumPositions[i * 3 + 1] = 0;
      this.spectrumPositions[i * 3 + 2] = Math.sin(a) * radius;
    }

    this.spectrumGeometry = new THREE.BufferGeometry();
    this.spectrumGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.spectrumPositions, 3),
    );

    this.spectrumMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(this.currentPalette.atmosphereColor),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });

    this.spectrumLine = new THREE.LineLoop(this.spectrumGeometry, this.spectrumMaterial);
    this.spectrumLine.rotation.x = 0.08;
    this.scene.add(this.spectrumLine);

    this.disposableGeometries.push(this.spectrumGeometry);
    this.disposableMaterials.push(this.spectrumMaterial);
  }

  private buildHeroRingedGiant(): void {
    const anchor = PLANET_ANCHORS[0];
    this.giantSystemGroup.position.copy(anchor.center);
    this.giantBodyGroup.rotation.z = THREE.MathUtils.degToRad(22);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const planetTex = this.createPlanetBandTexture(
      this.currentPalette.planetPrimary,
      this.currentPalette.planetSecondary,
    );
    planetTex.anisotropy = maxAniso;
    this.disposableTextures.push(planetTex);

    const planetGeo = new THREE.SphereGeometry(4.5, 64, 64);
    this.giantPlanetMaterial = new THREE.MeshStandardMaterial({
      map: planetTex,
      roughness: 0.72,
      metalness: 0.06,
      emissive: new THREE.Color(this.currentPalette.planetPrimary),
      emissiveIntensity: 0.07,
    });
    const planetMesh = new THREE.Mesh(planetGeo, this.giantPlanetMaterial);
    planetMesh.castShadow = !this.isSoftwareGl;
    planetMesh.receiveShadow = !this.isSoftwareGl;
    planetMesh.userData.planetIndex = 0;
    this.clickablePlanets.push(planetMesh);
    this.giantBodyGroup.add(planetMesh);

    const atmoGeo = new THREE.SphereGeometry(4.78, 48, 48);
    this.giantAtmoMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(this.currentPalette.atmosphereColor) },
        uIntensity: { value: 0.56 },
        uBass: { value: 0 },
      },
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, this.giantAtmoMaterial);
    atmoMesh.renderOrder = 2;
    this.giantBodyGroup.add(atmoMesh);

    const ringTex = this.createPlanetaryRingTexture(this.currentPalette.ringColor);
    ringTex.anisotropy = maxAniso;
    this.disposableTextures.push(ringTex);

    const innerRingGeo = new THREE.RingGeometry(5.6, 8.7, 96, 1);
    this.innerRingMaterial = new THREE.MeshStandardMaterial({
      map: ringTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      roughness: 0.4,
      metalness: 0.35,
      depthWrite: false,
      emissive: new THREE.Color(this.currentPalette.ringColor),
      emissiveIntensity: 0.1,
    });
    const innerRingMesh = new THREE.Mesh(innerRingGeo, this.innerRingMaterial);
    innerRingMesh.rotation.x = Math.PI / 2;
    innerRingMesh.receiveShadow = !this.isSoftwareGl;
    innerRingMesh.renderOrder = 3;
    this.innerRingMesh = innerRingMesh;
    this.giantBodyGroup.add(innerRingMesh);

    const outerRingGeo = new THREE.RingGeometry(9.0, 10.6, 96, 1);
    this.outerRingMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.currentPalette.atmosphereColor),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25,
      roughness: 0.85,
      metalness: 0.1,
      depthWrite: false,
    });
    const outerRingMesh = new THREE.Mesh(outerRingGeo, this.outerRingMaterial);
    outerRingMesh.rotation.x = Math.PI / 2;
    outerRingMesh.renderOrder = 4;
    this.outerRingMesh = outerRingMesh;
    this.giantBodyGroup.add(outerRingMesh);

    // Planetary audio equalizer ring around Hero Giant
    const eqSegs = 96;
    this.planetRingPositions = new Float32Array(eqSegs * 3);
    for (let i = 0; i < eqSegs; i++) {
      const a = (i / eqSegs) * Math.PI * 2;
      this.planetRingPositions[i * 3] = Math.cos(a) * 10.9;
      this.planetRingPositions[i * 3 + 1] = 0;
      this.planetRingPositions[i * 3 + 2] = Math.sin(a) * 10.9;
    }
    this.planetRingGeometry = new THREE.BufferGeometry();
    this.planetRingGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.planetRingPositions, 3),
    );
    this.planetRingMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(this.currentPalette.ringColor),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
    });
    this.planetRingLine = new THREE.LineLoop(this.planetRingGeometry, this.planetRingMaterial);
    this.giantBodyGroup.add(this.planetRingLine);
    this.disposableGeometries.push(this.planetRingGeometry);
    this.disposableMaterials.push(this.planetRingMaterial);

    const debrisCount = 180;
    const debrisGeo = new THREE.IcosahedronGeometry(0.085, 0);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2ff,
      roughness: 0.35,
      metalness: 0.62,
    });
    const ringDebris = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
    this.ringDebrisMesh = ringDebris;
    const tint = new THREE.Color();
    for (let i = 0; i < debrisCount; i++) {
      const a = (i / debrisCount) * Math.PI * 2 + Math.random() * 0.2;
      const rad = 8.55 + (Math.random() - 0.5) * 0.65;
      _vec3A.set(Math.cos(a) * rad, (Math.random() - 0.5) * 0.16, Math.sin(a) * rad);
      _euler.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      _quat.setFromEuler(_euler);
      const s = 0.7 + Math.random() * 0.9;
      _scale.set(s, s * 0.75, s * 1.2);
      _mat4.compose(_vec3A, _quat, _scale);
      ringDebris.setMatrixAt(i, _mat4);
      tint.setHSL(0.58 + Math.random() * 0.1, 0.35, 0.72 + Math.random() * 0.2);
      ringDebris.setColorAt(i, tint);
    }
    ringDebris.instanceMatrix.needsUpdate = true;
    if (ringDebris.instanceColor) ringDebris.instanceColor.needsUpdate = true;
    ringDebris.computeBoundingSphere();
    this.giantBodyGroup.add(ringDebris);

    this.giantSystemGroup.add(this.giantBodyGroup);

    const moonTex = this.createCraterTexture();
    moonTex.anisotropy = maxAniso;
    this.disposableTextures.push(moonTex);

    const moon1Geo = new THREE.SphereGeometry(0.68, 32, 32);
    const moon1Mat = new THREE.MeshStandardMaterial({
      map: moonTex,
      color: 0xdbe6ff,
      roughness: 0.86,
      metalness: 0.1,
    });
    const moon1 = new THREE.Mesh(moon1Geo, moon1Mat);
    moon1.position.set(12.2, 0.65, 0);
    moon1.castShadow = !this.isSoftwareGl;
    moon1.receiveShadow = !this.isSoftwareGl;
    this.giantMoon1Pivot.add(moon1);
    this.giantMoon1Pivot.rotation.z = 0.12;
    this.giantSystemGroup.add(this.giantMoon1Pivot);

    const moon2Geo = new THREE.SphereGeometry(0.45, 28, 28);
    const moon2Mat = new THREE.MeshStandardMaterial({
      map: moonTex,
      color: 0xffd7b8,
      roughness: 0.78,
      metalness: 0.18,
    });
    const moon2 = new THREE.Mesh(moon2Geo, moon2Mat);
    moon2.position.set(-14.4, -0.7, 3.2);
    this.giantMoon2Pivot.add(moon2);
    this.giantMoon2Pivot.rotation.x = -0.18;
    this.giantSystemGroup.add(this.giantMoon2Pivot);

    this.scene.add(this.giantSystemGroup);
    this.disposableGeometries.push(
      planetGeo,
      atmoGeo,
      innerRingGeo,
      outerRingGeo,
      debrisGeo,
      moon1Geo,
      moon2Geo,
    );
    this.disposableMaterials.push(
      this.giantPlanetMaterial,
      this.giantAtmoMaterial,
      this.innerRingMaterial,
      this.outerRingMaterial,
      debrisMat,
      moon1Mat,
      moon2Mat,
    );
  }

  private buildOceanPlanet(): void {
    const anchor = PLANET_ANCHORS[1];
    this.oceanSystemGroup.position.copy(anchor.center);
    this.oceanBodyGroup.rotation.z = THREE.MathUtils.degToRad(-14);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const oceanTex = this.createOceanContinentTexture();
    oceanTex.anisotropy = maxAniso;
    this.disposableTextures.push(oceanTex);

    const sphereGeo = new THREE.SphereGeometry(3.4, 64, 64);
    const sphereMat = new THREE.MeshStandardMaterial({
      map: oceanTex,
      roughness: 0.56,
      metalness: 0.12,
    });
    const planetMesh = new THREE.Mesh(sphereGeo, sphereMat);
    planetMesh.castShadow = !this.isSoftwareGl;
    planetMesh.receiveShadow = !this.isSoftwareGl;
    planetMesh.userData.planetIndex = 1;
    this.clickablePlanets.push(planetMesh);
    this.oceanBodyGroup.add(planetMesh);

    const cloudTex = this.createCloudLayerTexture();
    cloudTex.anisotropy = maxAniso;
    this.disposableTextures.push(cloudTex);
    const cloudGeo = new THREE.SphereGeometry(3.47, 48, 48);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.62,
      roughness: 0.9,
      depthWrite: false,
    });
    this.oceanCloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    this.oceanCloudMesh.renderOrder = 2;
    this.oceanBodyGroup.add(this.oceanCloudMesh);

    const atmoGeo = new THREE.SphereGeometry(3.66, 48, 48);
    this.oceanAtmoMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#66b8ff') },
        uIntensity: { value: 0.65 },
        uBass: { value: 0 },
      },
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, this.oceanAtmoMaterial);
    atmoMesh.renderOrder = 3;
    this.oceanBodyGroup.add(atmoMesh);

    this.oceanSystemGroup.add(this.oceanBodyGroup);

    const moonTex = this.createCraterTexture();
    this.disposableTextures.push(moonTex);
    const moonGeo = new THREE.SphereGeometry(0.58, 32, 32);
    const moonMat = new THREE.MeshStandardMaterial({
      map: moonTex,
      color: 0xe2e8f5,
      roughness: 0.88,
      metalness: 0.08,
    });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(7.2, 0.4, 0);
    this.oceanMoonPivot.add(moon);
    this.oceanMoonPivot.rotation.z = 0.2;
    this.oceanSystemGroup.add(this.oceanMoonPivot);

    this.scene.add(this.oceanSystemGroup);
    this.disposableGeometries.push(sphereGeo, cloudGeo, atmoGeo, moonGeo);
    this.disposableMaterials.push(sphereMat, cloudMat, this.oceanAtmoMaterial, moonMat);
  }

  private buildVolcanicPlanet(): void {
    const anchor = PLANET_ANCHORS[2];
    this.volcanicSystemGroup.position.copy(anchor.center);
    this.volcanicBodyGroup.rotation.z = THREE.MathUtils.degToRad(18);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const { colorMap, emissiveMap } = this.createVolcanicTextures();
    colorMap.anisotropy = maxAniso;
    emissiveMap.anisotropy = maxAniso;
    this.disposableTextures.push(colorMap, emissiveMap);

    const sphereGeo = new THREE.SphereGeometry(3.1, 64, 64);
    const sphereMat = new THREE.MeshStandardMaterial({
      map: colorMap,
      emissiveMap,
      emissive: new THREE.Color('#ff6a33'),
      emissiveIntensity: 0.72,
      roughness: 0.82,
      metalness: 0.22,
    });
    const planetMesh = new THREE.Mesh(sphereGeo, sphereMat);
    planetMesh.userData.planetIndex = 2;
    this.clickablePlanets.push(planetMesh);
    this.volcanicBodyGroup.add(planetMesh);

    const atmoGeo = new THREE.SphereGeometry(3.32, 48, 48);
    this.volcanicAtmoMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#ff8c5a') },
        uIntensity: { value: 0.55 },
        uBass: { value: 0 },
      },
      vertexShader: atmosphereVertexShader,
      fragmentShader: atmosphereFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, this.volcanicAtmoMaterial);
    atmoMesh.renderOrder = 2;
    this.volcanicBodyGroup.add(atmoMesh);

    const ringGeo = new THREE.RingGeometry(4.3, 5.7, 72, 1);
    this.volcanicRingMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f7b58d'),
      emissive: new THREE.Color('#ff6a33'),
      emissiveIntensity: 0.08,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.34,
      roughness: 0.75,
      metalness: 0.25,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, this.volcanicRingMaterial);
    ringMesh.rotation.x = Math.PI / 2 + 0.1;
    this.volcanicBodyGroup.add(ringMesh);

    this.volcanicSystemGroup.add(this.volcanicBodyGroup);
    this.scene.add(this.volcanicSystemGroup);
    this.disposableGeometries.push(sphereGeo, atmoGeo, ringGeo);
    this.disposableMaterials.push(sphereMat, this.volcanicAtmoMaterial, this.volcanicRingMaterial);
  }

  /**
   * Builds Planets 4–7: Emerald Ice Giant, Red Mars World, Golden Crystal World, and Amethyst Giant.
   */
  private buildExtraOuterPlanets(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const moonTex = this.createCraterTexture();
    moonTex.anisotropy = maxAniso;
    this.disposableTextures.push(moonTex);

    // --- Planet 4: Zumrad Muz Giganti (Emerald-Cyan Ice Giant with vertical ice ring) ---
    {
      const anchor = PLANET_ANCHORS[3];
      this.iceGiantSystemGroup.position.copy(anchor.center);
      this.iceGiantBodyGroup.rotation.z = THREE.MathUtils.degToRad(68); // Uranus-like steep axial tilt

      const iceTex = this.createPlanetBandTexture('#1b7f8c', '#74f0dc');
      iceTex.anisotropy = maxAniso;
      this.disposableTextures.push(iceTex);

      const sphereGeo = new THREE.SphereGeometry(3.75, 56, 56);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: iceTex,
        roughness: 0.45,
        metalness: 0.14,
      });
      const mesh = new THREE.Mesh(sphereGeo, sphereMat);
      mesh.userData.planetIndex = 3;
      this.clickablePlanets.push(mesh);
      this.iceGiantBodyGroup.add(mesh);

      const atmoGeo = new THREE.SphereGeometry(4.02, 40, 40);
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#5ef5e0') },
          uIntensity: { value: 0.58 },
          uBass: { value: 0 },
        },
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });
      this.iceGiantBodyGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

      const ringTex = this.createPlanetaryRingTexture('#bffcf2');
      ringTex.anisotropy = maxAniso;
      this.disposableTextures.push(ringTex);
      const ringGeo = new THREE.RingGeometry(4.8, 6.8, 84, 1);
      this.iceRingMaterial = new THREE.MeshStandardMaterial({
        map: ringTex,
        emissive: new THREE.Color('#5ef5e0'),
        emissiveIntensity: 0.08,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
        roughness: 0.3,
        metalness: 0.4,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, this.iceRingMaterial);
      ringMesh.rotation.x = Math.PI / 2;
      this.iceGiantBodyGroup.add(ringMesh);

      this.iceGiantSystemGroup.add(this.iceGiantBodyGroup);

      const moonGeo = new THREE.SphereGeometry(0.5, 24, 24);
      const moonMat = new THREE.MeshStandardMaterial({
        map: moonTex,
        color: 0xcffcf6,
        roughness: 0.8,
      });
      const moon = new THREE.Mesh(moonGeo, moonMat);
      moon.position.set(8.2, 0.5, 0);
      this.iceGiantMoonPivot.add(moon);
      this.iceGiantSystemGroup.add(this.iceGiantMoonPivot);

      this.scene.add(this.iceGiantSystemGroup);
      this.disposableGeometries.push(sphereGeo, atmoGeo, ringGeo, moonGeo);
      this.disposableMaterials.push(sphereMat, atmoMat, this.iceRingMaterial, moonMat);
    }

    // --- Planet 5: Qizil Mars Sayyorasi (Rust-crimson desert planet + polar caps + 2 moons) ---
    {
      const anchor = PLANET_ANCHORS[4];
      this.marsSystemGroup.position.copy(anchor.center);
      this.marsBodyGroup.rotation.z = THREE.MathUtils.degToRad(24);

      const marsTex = this.createMarsTexture();
      marsTex.anisotropy = maxAniso;
      this.disposableTextures.push(marsTex);

      const sphereGeo = new THREE.SphereGeometry(2.85, 56, 56);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: marsTex,
        roughness: 0.88,
        metalness: 0.06,
      });
      const mesh = new THREE.Mesh(sphereGeo, sphereMat);
      mesh.userData.planetIndex = 4;
      this.clickablePlanets.push(mesh);
      this.marsBodyGroup.add(mesh);

      const atmoGeo = new THREE.SphereGeometry(3.04, 40, 40);
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#ff9d78') },
          uIntensity: { value: 0.45 },
          uBass: { value: 0 },
        },
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });
      this.marsBodyGroup.add(new THREE.Mesh(atmoGeo, atmoMat));
      this.marsSystemGroup.add(this.marsBodyGroup);

      const m1Geo = new THREE.DodecahedronGeometry(0.32, 1);
      const m1Mat = new THREE.MeshStandardMaterial({ map: moonTex, color: 0xd9c2b8, roughness: 0.9 });
      const m1 = new THREE.Mesh(m1Geo, m1Mat);
      m1.position.set(5.2, 0.35, 0);
      this.marsMoon1Pivot.add(m1);
      this.marsSystemGroup.add(this.marsMoon1Pivot);

      const m2Geo = new THREE.DodecahedronGeometry(0.22, 1);
      const m2 = new THREE.Mesh(m2Geo, m1Mat);
      m2.position.set(-6.5, -0.4, 1.4);
      this.marsMoon2Pivot.add(m2);
      this.marsSystemGroup.add(this.marsMoon2Pivot);

      this.scene.add(this.marsSystemGroup);
      this.disposableGeometries.push(sphereGeo, atmoGeo, m1Geo, m2Geo);
      this.disposableMaterials.push(sphereMat, atmoMat, m1Mat);
    }

    // --- Planet 6: Oltin Kristall (Golden-amber super-Earth with crisp double rings) ---
    {
      const anchor = PLANET_ANCHORS[5];
      this.goldCrystalSystemGroup.position.copy(anchor.center);
      this.goldCrystalBodyGroup.rotation.z = THREE.MathUtils.degToRad(-19);

      const goldTex = this.createPlanetBandTexture('#a86825', '#ffd782');
      goldTex.anisotropy = maxAniso;
      this.disposableTextures.push(goldTex);

      const sphereGeo = new THREE.SphereGeometry(3.35, 56, 56);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: goldTex,
        roughness: 0.52,
        metalness: 0.22,
      });
      const mesh = new THREE.Mesh(sphereGeo, sphereMat);
      mesh.userData.planetIndex = 5;
      this.clickablePlanets.push(mesh);
      this.goldCrystalBodyGroup.add(mesh);

      const atmoGeo = new THREE.SphereGeometry(3.58, 40, 40);
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#ffd98c') },
          uIntensity: { value: 0.52 },
          uBass: { value: 0 },
        },
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });
      this.goldCrystalBodyGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

      const ringTex = this.createPlanetaryRingTexture('#ffe4a8');
      ringTex.anisotropy = maxAniso;
      this.disposableTextures.push(ringTex);
      const ringGeo = new THREE.RingGeometry(4.4, 6.4, 84, 1);
      this.goldRingMaterial = new THREE.MeshStandardMaterial({
        map: ringTex,
        emissive: new THREE.Color('#ffd98c'),
        emissiveIntensity: 0.08,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        roughness: 0.36,
        metalness: 0.44,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, this.goldRingMaterial);
      ringMesh.rotation.x = Math.PI / 2;
      this.goldCrystalBodyGroup.add(ringMesh);

      this.goldCrystalSystemGroup.add(this.goldCrystalBodyGroup);
      this.scene.add(this.goldCrystalSystemGroup);
      this.disposableGeometries.push(sphereGeo, atmoGeo, ringGeo);
      this.disposableMaterials.push(sphereMat, atmoMat, this.goldRingMaterial);
    }

    // --- Planet 7: Binafsha Tumanli Gigant (Amethyst & rose-pearl gas giant + moon) ---
    {
      const anchor = PLANET_ANCHORS[6];
      this.amethystSystemGroup.position.copy(anchor.center);
      this.amethystBodyGroup.rotation.z = THREE.MathUtils.degToRad(14);

      const amethystTex = this.createPlanetBandTexture('#5c348f', '#e89cd8');
      amethystTex.anisotropy = maxAniso;
      this.disposableTextures.push(amethystTex);

      const sphereGeo = new THREE.SphereGeometry(4.05, 56, 56);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: amethystTex,
        roughness: 0.65,
        metalness: 0.08,
      });
      const mesh = new THREE.Mesh(sphereGeo, sphereMat);
      mesh.userData.planetIndex = 6;
      this.clickablePlanets.push(mesh);
      this.amethystBodyGroup.add(mesh);

      const atmoGeo = new THREE.SphereGeometry(4.32, 40, 40);
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color('#d29cff') },
          uIntensity: { value: 0.56 },
          uBass: { value: 0 },
        },
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });
      this.amethystBodyGroup.add(new THREE.Mesh(atmoGeo, atmoMat));
      this.amethystSystemGroup.add(this.amethystBodyGroup);

      const moonGeo = new THREE.SphereGeometry(0.62, 28, 28);
      const moonMat = new THREE.MeshStandardMaterial({
        map: moonTex,
        color: 0xf4dcf8,
        roughness: 0.82,
      });
      const moon = new THREE.Mesh(moonGeo, moonMat);
      moon.position.set(8.6, -0.5, 1.2);
      this.amethystMoonPivot.add(moon);
      this.amethystSystemGroup.add(this.amethystMoonPivot);

      this.scene.add(this.amethystSystemGroup);
      this.disposableGeometries.push(sphereGeo, atmoGeo, moonGeo);
      this.disposableMaterials.push(sphereMat, atmoMat, moonMat);
    }
  }

  private createMarsTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#f4ede8'); // North polar ice cap
    grad.addColorStop(0.1, '#a8472e');
    grad.addColorStop(0.5, '#c95c38');
    grad.addColorStop(0.9, '#9c3e26');
    grad.addColorStop(1, '#f4ede8'); // South polar ice cap
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 60; i++) {
      const x = Math.random() * 512;
      const y = 26 + Math.random() * 204;
      const r = 8 + Math.random() * 28;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 28, 18, 0.35)' : 'rgba(224, 128, 86, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.4, r * 0.7, (Math.random() - 0.5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  private buildMeteorPool(): void {
    const geo = new THREE.CylinderGeometry(0.012, 0.09, 7.2, 6);
    geo.rotateX(Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.meteors.push({
        mesh,
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        active: false,
      });
    }

    this.disposableGeometries.push(geo);
    this.disposableMaterials.push(mat);
  }

  private spawnMeteor(speedBoost = 1): void {
    const slot = this.meteors.find((m) => !m.active);
    if (!slot) return;

    const angle = Math.random() * Math.PI * 2;
    const radius = 72 + Math.random() * 96;
    const startY = (Math.random() - 0.5) * 56 + 16;

    slot.mesh.position.set(Math.cos(angle) * radius, startY, Math.sin(angle) * radius);

    _vec3A
      .set(
        -Math.sin(angle) + (Math.random() - 0.5) * 0.6,
        -0.35 - Math.random() * 0.4,
        Math.cos(angle) + (Math.random() - 0.5) * 0.6,
      )
      .normalize()
      .multiplyScalar((38 + Math.random() * 24) * speedBoost);

    slot.velocity.copy(_vec3A);
    _vec3B.copy(slot.mesh.position).add(slot.velocity);
    slot.mesh.lookAt(_vec3B);
    slot.mesh.scale.set(1, 1, 0.9 + speedBoost * 0.5);
    slot.life = 0;
    slot.maxLife = 1.0 + Math.random() * 0.75;
    slot.active = true;
    slot.mesh.visible = true;
  }

  private createPlanetBandTexture(primaryHex: string, secondaryHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
    baseGrad.addColorStop(0, '#181c36');
    baseGrad.addColorStop(0.25, primaryHex);
    baseGrad.addColorStop(0.5, secondaryHex);
    baseGrad.addColorStop(0.75, primaryHex);
    baseGrad.addColorStop(1, '#14172b');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 256);

    for (let y = 0; y < 256; y += 3) {
      const wave = Math.sin(y * 0.14) * 0.5 + 0.5;
      ctx.fillStyle =
        y % 2 === 0
          ? `rgba(255, 255, 255, ${0.04 + wave * 0.12})`
          : `rgba(10, 12, 28, ${0.05 + (1 - wave) * 0.14})`;
      ctx.fillRect(0, y, 512, 2 + Math.random() * 3);
    }

    for (let i = 0; i < 6; i++) {
      const sx = 60 + Math.random() * 390;
      const sy = 50 + Math.random() * 156;
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 24);
      grad.addColorStop(0, 'rgba(255, 240, 220, 0.36)');
      grad.addColorStop(1, 'rgba(255, 240, 220, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  private createOceanContinentTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const oceanGrad = ctx.createLinearGradient(0, 0, 0, 256);
    oceanGrad.addColorStop(0, '#d8ecff');
    oceanGrad.addColorStop(0.12, '#164d8f');
    oceanGrad.addColorStop(0.5, '#0c356e');
    oceanGrad.addColorStop(0.88, '#164d8f');
    oceanGrad.addColorStop(1, '#d8ecff');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 24; i++) {
      const x = Math.random() * 512;
      const y = 36 + Math.random() * 184;
      const rx = 20 + Math.random() * 44;
      const ry = 14 + Math.random() * 28;
      const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
      g.addColorStop(0, '#4f8f5c');
      g.addColorStop(0.65, '#3b7349');
      g.addColorStop(0.88, '#9c8c62');
      g.addColorStop(1, 'rgba(59, 115, 73, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  private createCloudLayerTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 512, 256);
    for (let i = 0; i < 65; i++) {
      const x = Math.random() * 512;
      const y = 20 + Math.random() * 216;
      const rx = 22 + Math.random() * 52;
      const ry = 6 + Math.random() * 14;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, (Math.random() - 0.5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  private createVolcanicTextures(): {
    colorMap: THREE.CanvasTexture;
    emissiveMap: THREE.CanvasTexture;
  } {
    const cCanvas = document.createElement('canvas');
    cCanvas.width = 512;
    cCanvas.height = 256;
    const cCtx = cCanvas.getContext('2d')!;

    const eCanvas = document.createElement('canvas');
    eCanvas.width = 512;
    eCanvas.height = 256;
    const eCtx = eCanvas.getContext('2d')!;

    cCtx.fillStyle = '#26181c';
    cCtx.fillRect(0, 0, 512, 256);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 85; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const r = 10 + Math.random() * 34;
      cCtx.fillStyle = i % 2 === 0 ? 'rgba(66, 38, 42, 0.5)' : 'rgba(22, 14, 18, 0.55)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();
    }

    for (let i = 0; i < 28; i++) {
      let x = Math.random() * 512;
      let y = 20 + Math.random() * 216;
      eCtx.strokeStyle = 'rgba(255, 130, 55, 0.85)';
      eCtx.lineWidth = 1.6 + Math.random() * 2.2;
      eCtx.beginPath();
      eCtx.moveTo(x, y);
      for (let seg = 0; seg < 5; seg++) {
        x += (Math.random() - 0.5) * 40;
        y += (Math.random() - 0.5) * 28;
        eCtx.lineTo(x, y);
      }
      eCtx.stroke();
    }

    const colorMap = new THREE.CanvasTexture(cCanvas);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    const emissiveMap = new THREE.CanvasTexture(eCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    return { colorMap, emissiveMap };
  }

  private createPlanetaryRingTexture(ringHex: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const cx = 256;
    const cy = 256;

    ctx.clearRect(0, 0, 512, 512);
    for (let r = 138; r < 250; r += 1) {
      const norm = (r - 138) / (250 - 138);
      const gap = norm > 0.61 && norm < 0.69 ? 0.08 : 1.0;
      const ripple = 0.55 + 0.45 * Math.sin(norm * 48.0);
      const alpha = Math.sin(norm * Math.PI) * ripple * gap * 0.82;
      ctx.strokeStyle = ringHex;
      ctx.globalAlpha = Math.max(0.03, alpha);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createCraterTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#9aa3b8';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 42; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 4 + Math.random() * 16;
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, 'rgba(40, 44, 60, 0.55)');
      g.addColorStop(0.75, 'rgba(70, 76, 94, 0.35)');
      g.addColorStop(1, 'rgba(220, 226, 240, 0.22)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public setPalette(paletteId: CosmicPaletteId): void {
    this.targetPalette = COSMIC_PALETTES[paletteId];
  }

  public focusPlanet(index: number, immediate = false): void {
    const safeIdx = ((index % PLANET_ANCHORS.length) + PLANET_ANCHORS.length) % PLANET_ANCHORS.length;
    this.activePlanetIndex = safeIdx;
    this.activeView = 'planet';

    const anchor = PLANET_ANCHORS[safeIdx];
    this.desiredCamTarget.copy(anchor.center);
    this.desiredCamPos.copy(anchor.center).add(anchor.cameraOffset);

    if (immediate) {
      this.camera.position.copy(this.desiredCamPos);
      this.controls.target.copy(this.desiredCamTarget);
      this.controls.update();
      this.cameraTransitioning = false;
    } else {
      this.cameraTransitioning = true;
    }
  }

  public setCameraView(viewId: CameraViewId, immediate = false): void {
    this.activeView = viewId;
    if (viewId === 'voyage') {
      this.cinemaTimer = 0;
      this.cinemaStage = 0;
      this.cameraTransitioning = false;
      return;
    }
    if (viewId === 'planet') {
      this.focusPlanet(this.activePlanetIndex, immediate);
      return;
    }
    const preset = viewId === 'core' ? CORE_PRESET : GALAXY_CORE_PRESET;
    this.desiredCamPos.copy(preset.position);
    this.desiredCamTarget.copy(preset.target);

    if (immediate) {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
      this.controls.update();
      this.cameraTransitioning = false;
    } else {
      this.cameraTransitioning = true;
    }
  }

  private lerpPaletteUniforms(delta: number): void {
    const factor = 1 - Math.exp(-3.2 * delta);

    const lerpColorUniform = (uniformColor: THREE.Color, targetHex: string) => {
      _colorA.set(targetHex);
      uniformColor.lerp(_colorA, factor);
    };

    lerpColorUniform(this.galaxyMaterial.uniforms.uCoreColor.value, this.targetPalette.coreColor);
    lerpColorUniform(this.galaxyMaterial.uniforms.uInnerColor.value, this.targetPalette.innerArmColor);
    lerpColorUniform(this.galaxyMaterial.uniforms.uOuterColor.value, this.targetPalette.outerArmColor);
    lerpColorUniform(this.galaxyMaterial.uniforms.uNebulaColor.value, this.targetPalette.nebulaAccent);

    lerpColorUniform(this.veilMaterial.uniforms.uColorA.value, this.targetPalette.innerArmColor);
    lerpColorUniform(this.veilMaterial.uniforms.uColorB.value, this.targetPalette.nebulaAccent);

    lerpColorUniform(this.accretionMaterial.uniforms.uCoreColor.value, this.targetPalette.coreColor);
    lerpColorUniform(this.accretionMaterial.uniforms.uAccentColor.value, this.targetPalette.innerArmColor);

    lerpColorUniform(this.coreSphereMaterial.color, this.targetPalette.coreColor);
    lerpColorUniform(this.coreHaloMaterial.uniforms.uColor.value, this.targetPalette.coreColor);
    lerpColorUniform(this.giantAtmoMaterial.uniforms.uColor.value, this.targetPalette.atmosphereColor);
    lerpColorUniform(this.spectrumMaterial.color, this.targetPalette.atmosphereColor);
    lerpColorUniform(this.planetRingMaterial.color, this.targetPalette.ringColor);
    lerpColorUniform(this.outerRingMaterial.color, this.targetPalette.atmosphereColor);
    lerpColorUniform(this.innerRingMaterial.emissive, this.targetPalette.ringColor);
    lerpColorUniform(this.giantPlanetMaterial.emissive, this.targetPalette.planetPrimary);
    lerpColorUniform(this.keyLight.color, this.targetPalette.coreColor);

    if (this.scene.background instanceof THREE.Color) {
      _colorB.set(this.targetPalette.backgroundHex);
      this.scene.background.lerp(_colorB, factor);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this.scene.background);
      }
    }
  }

  private updateAudioVisuals(elapsed: number, delta: number, audio: AudioAnalysisData): void {
    this.starMaterial.uniforms.uTime.value = elapsed;
    this.starMaterial.uniforms.uTreble.value = audio.treble;
    this.starPoints.rotation.y += delta * (0.004 + audio.treble * 0.014 + audio.beat * 0.008);

    this.galaxySwirlPhase +=
      delta * (0.38 + audio.mid * 1.45 + audio.bass * 0.85 + audio.beat * 0.9);
    this.galaxyMaterial.uniforms.uTime.value = elapsed;
    this.galaxyMaterial.uniforms.uSwirlPhase.value = this.galaxySwirlPhase;
    this.galaxyMaterial.uniforms.uBass.value = audio.bass;
    this.galaxyMaterial.uniforms.uMid.value = audio.mid;
    this.galaxyMaterial.uniforms.uTreble.value = audio.treble;
    this.galaxyMaterial.uniforms.uBeat.value = audio.beat;

    const tiltAmp = 0.012 + audio.mid * 0.068 + audio.bass * 0.045;
    const targetTiltX = Math.sin(elapsed * 1.15) * tiltAmp;
    const targetTiltZ = Math.cos(elapsed * 0.92) * tiltAmp;
    this.galaxyPoints.rotation.x = THREE.MathUtils.damp(
      this.galaxyPoints.rotation.x,
      targetTiltX,
      4.5,
      delta
    );
    this.galaxyPoints.rotation.z = THREE.MathUtils.damp(
      this.galaxyPoints.rotation.z,
      targetTiltZ,
      4.5,
      delta
    );
    const galaxyScale = THREE.MathUtils.damp(
      this.galaxyPoints.scale.x,
      1.0 + audio.bass * 0.045 + audio.beat * 0.032,
      6.0,
      delta
    );
    this.galaxyPoints.scale.setScalar(galaxyScale);

    this.veilMaterial.uniforms.uTime.value = elapsed;
    this.veilMaterial.uniforms.uBass.value = audio.bass;
    this.veilMaterial.uniforms.uMid.value = audio.mid;
    this.veilMaterial.uniforms.uTreble.value = audio.treble;
    this.veilMaterial.uniforms.uBeat.value = audio.beat;
    this.veilGroup.rotation.y += delta * (0.025 + audio.mid * 0.075 + audio.beat * 0.04);
    this.veilGroup.rotation.x = THREE.MathUtils.damp(
      this.veilGroup.rotation.x,
      -targetTiltX * 1.25,
      4.0,
      delta
    );
    this.veilGroup.rotation.z = THREE.MathUtils.damp(
      this.veilGroup.rotation.z,
      targetTiltZ * 1.25,
      4.0,
      delta
    );

    this.accretionMaterial.uniforms.uTime.value = elapsed;
    this.accretionMaterial.uniforms.uBass.value = audio.bass;
    this.accretionMaterial.uniforms.uMid.value = audio.mid;
    this.accretionMaterial.uniforms.uBeat.value = audio.beat;

    const corePulse = 1.0 + audio.bass * 0.14 + audio.beat * 0.1;
    this.coreGroup.scale.setScalar(corePulse);
    this.coreHaloMaterial.uniforms.uBass.value = audio.bass * 0.45 + audio.beat * 0.25;
    this.keyLight.intensity = 32 + audio.bass * 18 + audio.beat * 12;

    // Harmonic 3D Spectrum Ring
    const segments = 128;
    const baseRadius = 15.8;
    const bins = audio.bins;
    for (let i = 0; i < segments; i++) {
      const mirrorIdx = i < 64 ? i : 127 - i;
      const amp = bins[mirrorIdx] || 0;
      const angle = (i / segments) * Math.PI * 2 + elapsed * 0.1;
      const idleWave = Math.sin(angle * 6 + elapsed * 1.4) * 0.24;
      const r = baseRadius + amp * 5.6 + idleWave;
      const y = (amp * 3.2 - 0.35) * Math.sin(angle * 4 + elapsed * 1.8);
      this.spectrumPositions[i * 3] = Math.cos(angle) * r;
      this.spectrumPositions[i * 3 + 1] = y;
      this.spectrumPositions[i * 3 + 2] = Math.sin(angle) * r;
    }
    this.spectrumGeometry.attributes.position.needsUpdate = true;
    this.spectrumMaterial.opacity = 0.28 + audio.energy * 0.54;

    // Planet 1: Ringed Gas Giant + Equalizer Ring Waves
    const ringScalePulse = 1.0 + audio.bass * 0.065 + audio.beat * 0.045;
    this.giantBodyGroup.rotation.y += delta * (0.12 + audio.mid * 0.26);
    this.giantAtmoMaterial.uniforms.uBass.value = audio.bass + audio.beat * 0.35;
    this.innerRingMaterial.emissiveIntensity = 0.12 + audio.treble * 0.55 + audio.beat * 0.3;
    this.innerRingMesh.scale.setScalar(ringScalePulse);
    this.outerRingMesh.scale.setScalar(1.0 + audio.mid * 0.08 + audio.beat * 0.04);
    this.outerRingMaterial.opacity = 0.24 + audio.treble * 0.28;
    this.ringDebrisMesh.rotation.y += delta * (0.08 + audio.treble * 0.35);

    const eqSegs = 96;
    for (let i = 0; i < eqSegs; i++) {
      const binIdx = Math.floor((i / eqSegs) * 48);
      const amp = bins[binIdx] || 0;
      const angle = (i / eqSegs) * Math.PI * 2 + elapsed * 0.25;
      const rad = 10.9 + amp * 1.45 + Math.sin(angle * 8 + elapsed * 2.2) * 0.12;
      this.planetRingPositions[i * 3] = Math.cos(angle) * rad;
      this.planetRingPositions[i * 3 + 1] = (amp * 0.9 - 0.1) * Math.sin(angle * 6 + elapsed * 2.5);
      this.planetRingPositions[i * 3 + 2] = Math.sin(angle) * rad;
    }
    this.planetRingGeometry.attributes.position.needsUpdate = true;
    this.planetRingMaterial.opacity = 0.22 + audio.energy * 0.58;

    this.giantMoon1Pivot.rotation.y += delta * (0.3 + audio.energy * 0.24);
    this.giantMoon2Pivot.rotation.y -= delta * (0.2 + audio.energy * 0.18);
    this.giantSystemGroup.position.y =
      PLANET_ANCHORS[0].center.y + Math.sin(elapsed * 0.45) * (0.45 + audio.bass * 0.4);

    // Planet 2: Ocean World
    this.oceanBodyGroup.rotation.y += delta * (0.16 + audio.mid * 0.22);
    this.oceanCloudMesh.rotation.y += delta * (0.06 + audio.treble * 0.08);
    this.oceanAtmoMaterial.uniforms.uBass.value = audio.bass + audio.beat * 0.3;
    this.oceanMoonPivot.rotation.y += delta * (0.28 + audio.energy * 0.15);
    this.oceanSystemGroup.position.y =
      PLANET_ANCHORS[1].center.y + Math.cos(elapsed * 0.5) * (0.4 + audio.bass * 0.35);

    // Planet 3: Volcanic World
    this.volcanicBodyGroup.rotation.y += delta * (0.14 + audio.bass * 0.25);
    this.volcanicAtmoMaterial.uniforms.uBass.value = audio.bass + audio.beat * 0.4;
    this.volcanicRingMaterial.emissiveIntensity = 0.08 + audio.bass * 0.45 + audio.beat * 0.3;
    this.volcanicSystemGroup.position.y =
      PLANET_ANCHORS[2].center.y + Math.sin(elapsed * 0.4 + 1.2) * (0.4 + audio.bass * 0.35);

    // Planet 4: Emerald Ice Giant
    this.iceGiantBodyGroup.rotation.y += delta * (0.15 + audio.mid * 0.22);
    this.iceRingMaterial.emissiveIntensity = 0.08 + audio.treble * 0.48 + audio.beat * 0.25;
    this.iceGiantMoonPivot.rotation.y += delta * (0.26 + audio.energy * 0.15);
    this.iceGiantSystemGroup.position.y =
      PLANET_ANCHORS[3].center.y + Math.cos(elapsed * 0.42 + 0.8) * (0.4 + audio.bass * 0.35);

    // Planet 5: Red Mars
    this.marsBodyGroup.rotation.y += delta * (0.17 + audio.mid * 0.18);
    this.marsMoon1Pivot.rotation.y += delta * 0.42;
    this.marsMoon2Pivot.rotation.y -= delta * 0.31;
    this.marsSystemGroup.position.y =
      PLANET_ANCHORS[4].center.y + Math.sin(elapsed * 0.48 + 2.1) * (0.35 + audio.bass * 0.3);

    // Planet 6: Golden Crystal
    this.goldCrystalBodyGroup.rotation.y += delta * (0.14 + audio.treble * 0.24);
    this.goldRingMaterial.emissiveIntensity = 0.08 + audio.treble * 0.52 + audio.beat * 0.28;
    this.goldCrystalSystemGroup.position.y =
      PLANET_ANCHORS[5].center.y + Math.cos(elapsed * 0.38 + 1.5) * (0.4 + audio.bass * 0.35);

    // Planet 7: Amethyst Giant
    this.amethystBodyGroup.rotation.y += delta * (0.11 + audio.bass * 0.22);
    this.amethystMoonPivot.rotation.y += delta * (0.24 + audio.energy * 0.14);
    this.amethystSystemGroup.position.y =
      PLANET_ANCHORS[6].center.y + Math.sin(elapsed * 0.44 + 3.0) * (0.45 + audio.bass * 0.35);

    // Shooting star bursts on strong beats
    this.meteorCooldown -= delta;
    if ((audio.beat > 0.42 && this.meteorCooldown <= 0) || this.meteorCooldown < -2.6) {
      const burstCount = audio.beat > 0.62 ? 3 : audio.beat > 0.48 ? 2 : 1;
      for (let b = 0; b < burstCount; b++) {
        this.spawnMeteor(1.05 + audio.energy * 0.9);
      }
      this.meteorCooldown = audio.isActive ? 0.18 : 1.4;
    }

    for (let i = 0; i < this.meteors.length; i++) {
      const m = this.meteors[i];
      if (!m.active) continue;
      m.life += delta;
      if (m.life >= m.maxLife) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }
      _vec3A.copy(m.velocity).multiplyScalar(delta);
      m.mesh.position.add(_vec3A);
    }

    if (this.bloomPass) {
      this.bloomPass.strength = 0.2 + Math.min(0.12, audio.bass * 0.08 + audio.beat * 0.06);
    }
  }

  private updateCamera(delta: number, audio: AudioAnalysisData): void {
    if (this.activeView === 'voyage') {
      this.voyageAngle += delta * (0.14 + audio.mid * 0.1 + audio.energy * 0.08);
      this.cinemaTimer += delta * (1.0 + audio.energy * 0.35);
      if (this.cinemaTimer >= 9.5) {
        this.cinemaTimer = 0;
        this.cinemaStage = (this.cinemaStage + 1) % (PLANET_ANCHORS.length + 1);
      }

      if (this.cinemaStage === PLANET_ANCHORS.length) {
        // Grand galaxy sweep over core
        const r = 82 + Math.sin(this.voyageAngle * 0.6) * 20;
        const targetX = Math.cos(this.voyageAngle) * r;
        const targetZ = Math.sin(this.voyageAngle) * r;
        const targetY = 34.0 + Math.sin(this.voyageAngle * 0.9) * 14.0;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 1.8, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 1.8, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 1.8, delta);

        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, 0, 2.2, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, 0, 2.2, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, 0, 2.2, delta);
      } else {
        // Smooth orbital glide from planet to planet
        const anchor = PLANET_ANCHORS[this.cinemaStage];
        const baseDist = anchor.cameraOffset.length();
        const orbitAngle = this.voyageAngle * 1.15;
        const targetX = anchor.center.x + Math.cos(orbitAngle) * baseDist * 0.92;
        const targetZ = anchor.center.z + Math.sin(orbitAngle) * baseDist * 0.92;
        const targetY = anchor.center.y + 5.2 + Math.sin(orbitAngle * 0.8) * 3.4;

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 1.65, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 1.65, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 1.65, delta);

        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, anchor.center.x, 2.1, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, anchor.center.y, 2.1, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, anchor.center.z, 2.1, delta);
      }
    } else if (this.cameraTransitioning) {
      const lambda = 4.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.desiredCamPos.x, lambda, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.desiredCamPos.y, lambda, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desiredCamPos.z, lambda, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.desiredCamTarget.x, lambda, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.desiredCamTarget.y, lambda, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.desiredCamTarget.z, lambda, delta);

      if (
        this.camera.position.distanceToSquared(this.desiredCamPos) < 0.04 &&
        this.controls.target.distanceToSquared(this.desiredCamTarget) < 0.04
      ) {
        this.cameraTransitioning = false;
      }
    }

    this.controls.update();
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.set(e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 25) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickablePlanets, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.planetIndex;
      if (typeof idx === 'number') {
        this.focusPlanet(idx, false);
        this.onPlanetClickCallback?.(idx);
      }
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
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

      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.getElapsedTime();
      const audio = this.sampleAudio(delta);

      this.lerpPaletteUniforms(delta);
      this.updateAudioVisuals(elapsed, delta, audio);
      this.updateCamera(delta, audio);

      if (this.isSoftwareGl || !this.composer) {
        this.renderer.render(this.scene, this.camera);
        this.afterDraw(tick);
      } else {
        this.composer.render();
        this.frameId = window.requestAnimationFrame(tick);
      }
    };
    tick();
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);

    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }

    this.starMaterial.uniforms.uPixelRatio.value = pixelRatio;
    this.galaxyMaterial.uniforms.uPixelRatio.value = pixelRatio;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.onContextLostCallback?.(true);
  };

  private handleContextRestored = (): void => {
    this.onContextLostCallback?.(false);
    this.startLoop();
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    this.composer?.dispose();

    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    for (const t of this.disposableTextures) t.dispose();

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
