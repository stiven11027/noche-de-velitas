import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CANDLE_COLORS,
  CANDLE_SHAPES,
  CandleColorId,
  CandleData,
  CandleShape,
  ScenePhase,
  getColorOption,
  getShapeOption,
} from '../types/candle';
import {
  TOTAL_CANDLES_3D,
  buildAngelGuideGroup,
  buildHeroCandleGroup,
  createCobblestoneTexture,
  createGlowSpriteTexture,
  createLongPathCurve,
  createSnowflakeTexture,
  createTeardropFlameProfile,
} from './three/candle3dFactory';
import { soundEngine } from '../utils/sound';

interface VelitasStage3DProps {
  candles: CandleData[];
  scenePhase: ScenePhase;
  lightingProgress: number; // 0..1 wave progress when lighting, -1 when idle
  isCameraTouring: boolean;
  selectedCandleInfo: {
    id: string;
    name: string;
    wish: string;
    shape: CandleShape;
    color: CandleColorId;
    isMine: boolean;
    isLit: boolean;
  } | null;
  onSelectCandleInfo: (
    info: {
      id: string;
      name: string;
      wish: string;
      shape: CandleShape;
      color: CandleColorId;
      isMine: boolean;
      isLit: boolean;
    } | null
  ) => void;
  onToggleHeroLight: () => void;
  onElevateTree: () => void;
  onStopCameraTour: () => void;
}

interface CrowdCandleMeta {
  id: string;
  name: string;
  wish: string;
  shape: CandleShape;
  color: CandleColorId;
  pathPos: THREE.Vector3;
  treePos: THREE.Vector3;
  baseScale: number;
  followFrac: number;
  phaseOffset: number;
  isLit: boolean;
}

interface FireworkRocket3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetY: number;
  color: THREE.Color;
  secondaryColor: THREE.Color;
  delay: number;
}

interface FireworkParticle3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

const SAMPLE_FIRST_NAMES = [
  'Sofía', 'Mateo', 'Valentina', 'Sebastián', 'Lucía', 'Santiago', 'Camila', 'Nicolás',
  'Mariana', 'Andrés', 'Daniela', 'Emiliano', 'Isabella', 'Tomás', 'Valeria', 'Samuel',
  'Gabriela', 'Alejandro', 'Salomé', 'Jerónimo', 'Sara', 'Martín', 'Elena', 'Diego',
  'Familia Gómez', 'Familia Rojas', 'Familia Morales', 'Familia Díaz', 'Familia Castro',
];

const SAMPLE_WISHES = [
  'Paz y unión en cada hogar',
  'Mucha salud para toda la familia',
  'Que la luz guíe cada paso',
  'Alegría y gratitud este 7 de diciembre',
  'Esperanza y prosperidad',
  'Amor y abrazos sinceros',
  'Estrellas brillantes en el nuevo año',
];

const FIREWORK_HEX_PALETTES: Array<[number, number]> = [
  [0xfde68a, 0xf59e0b],
  [0xfda4af, 0xf43f5e],
  [0x6ee7b7, 0x10b981],
  [0xbae6fd, 0x38bdf8],
  [0xe9d5ff, 0xa855f7],
  [0xfed7aa, 0xf97316],
  [0xfef9c3, 0xfacc15],
];

// Reusable math objects outside render loop (Zero GC)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _tourCamPos = new THREE.Vector3();
const _tourLookPos = new THREE.Vector3();
const _tourTangent = new THREE.Vector3();
const _angelPt = new THREE.Vector3();
const _angelTan = new THREE.Vector3();
const _heroTargetPos = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

const MAX_FIREWORK_POINTS = 4200;

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function getResponsiveFov(aspect: number): number {
  return aspect < 1.1 ? Math.min(70, 54 + (1.1 - aspect) * 26) : 54;
}

function getResponsiveDistMul(aspect: number): number {
  return aspect < 1.05 ? 1 + (1.05 - aspect) * 0.68 : 1;
}

function createCrowdCandles(serverOthers: CandleData[]): CrowdCandleMeta[] {
  const count = TOTAL_CANDLES_3D - 1; // 999 instanced candles + 1 Hero Center Candle = 1000
  const curve = createLongPathCurve();
  const list: CrowdCandleMeta[] = [];

  // Precompute 10-turn equal-arc-length spiral slots matching the Angelito's 10 turns
  const trunkCount = 36; // 3 clean rings of 12 candles at the base
  const bodyCount = count - trunkCount; // 963 candles evenly spaced across 10 conical turns
  const r0 = 15.8;
  const r1 = 1.8;
  const rDiff = r0 - r1;
  const totalArea = 0.5 * (r0 + r1);

  const treeSlots: Array<{ pos: THREE.Vector3; followFrac: number }> = [];
  for (let i = 0; i < trunkCount; i++) {
    const ring = Math.floor(i / 12);
    const idxInRing = i % 12;
    const ang = Math.PI * 0.5 + (idxInRing / 12) * Math.PI * 2 + ring * 0.26;
    const rad = 2.6;
    treeSlots.push({
      pos: new THREE.Vector3(Math.cos(ang) * rad, 0.1 + ring * 0.95, Math.sin(ang) * rad),
      followFrac: (i / trunkCount) * 0.03,
    });
  }

  for (let k = 0; k < bodyCount; k++) {
    const s = (k / Math.max(1, bodyCount - 1)) * totalArea;
    const f = (r0 - Math.sqrt(Math.max(0, r0 * r0 - 2 * rDiff * s))) / rDiff;
    const y = 3.2 + f * 29.6;
    const radius = r0 - rDiff * f;
    const ang = Math.PI * 0.5 + f * Math.PI * 2 * 10;
    treeSlots.push({
      pos: new THREE.Vector3(Math.cos(ang) * radius, y, Math.sin(ang) * radius),
      followFrac: 0.03 + f * 0.97,
    });
  }

  const numStations = Math.ceil(count / 4); // 4 clean symmetrical lanes (2 inner, 2 outer)

  for (let i = 0; i < count; i++) {
    const station = Math.floor(i / 4);
    const laneIdx = i % 4; // 0: left inner, 1: right inner, 2: left outer, 3: right outer
    const t = (station / Math.max(1, numStations - 1)) * 0.945; // leave clear plaza around center hero candle
    const curvePt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const perpX = -tangent.z;
    const perpZ = tangent.x;

    const side = laneIdx % 2 === 0 ? -1 : 1;
    const isOuter = laneIdx >= 2;
    const roadOffset = side * (isOuter ? 7.2 : 4.8);

    const px = curvePt.x + perpX * roadOffset;
    const pz = curvePt.z + perpZ * roadOffset;
    const pathPos = new THREE.Vector3(px, 0.04, pz);

    // Pair foreground path candles (i near count-1) with base of the 10-turn spiral so they chase behind the Angelito immediately
    const slotIdx = count - 1 - i;
    const slot = treeSlots[slotIdx] ?? { pos: new THREE.Vector3(0, 10, 0), followFrac: 0.5 };

    const fromServer = i < serverOthers.length ? serverOthers[i] : null;
    const shape = fromServer
      ? fromServer.shape
      : CANDLE_SHAPES[i % CANDLE_SHAPES.length].id;
    const color = fromServer
      ? fromServer.color
      : CANDLE_COLORS[(i * 3) % CANDLE_COLORS.length].id;
    const name = fromServer
      ? fromServer.name
      : `${SAMPLE_FIRST_NAMES[i % SAMPLE_FIRST_NAMES.length]} #${i + 1}`;
    const wish = fromServer
      ? fromServer.wish
      : SAMPLE_WISHES[i % SAMPLE_WISHES.length];

    list.push({
      id: fromServer ? fromServer.id : `crowd_${i}`,
      name,
      wish,
      shape,
      color,
      pathPos,
      treePos: slot.pos,
      baseScale: 0.92 + (isOuter ? 0.08 : 0),
      followFrac: slot.followFrac,
      phaseOffset: (i * 0.73) % (Math.PI * 2),
      isLit: fromServer ? fromServer.isLit : false,
    });
  }

  return list;
}

export const VelitasStage3D: React.FC<VelitasStage3DProps> = ({
  candles,
  scenePhase,
  lightingProgress,
  isCameraTouring,
  selectedCandleInfo,
  onSelectCandleInfo,
  onToggleHeroLight,
  onElevateTree,
  onStopCameraTour,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const heroCandle = candles.find((c) => c.isMine) ?? candles[candles.length - 1];
  const serverOthers = candles.filter((c) => c.id !== heroCandle?.id);

  // Crowd state ref (999 instanced candles)
  const crowdRef = useRef<CrowdCandleMeta[]>([]);
  if (crowdRef.current.length === 0) {
    crowdRef.current = createCrowdCandles(serverOthers);
  }

  // Track lit count, tree formation turn (1..10), and Feliz Navidad finale overlay
  const [litCountDisplay, setLitCountDisplay] = useState<number>(1);
  const [treeTurnDisplay, setTreeTurnDisplay] = useState<number>(0);
  const [showFelizNavidad, setShowFelizNavidad] = useState<boolean>(false);
  const lastReportedTurnRef = useRef<number>(0);
  const lastFelizNavidadRef = useRef<boolean>(false);

  // Sync serverOthers changes & heroCandle changes into refs
  const propsRef = useRef({
    heroCandle,
    scenePhase,
    lightingProgress,
    isCameraTouring,
    onSelectCandleInfo,
    onToggleHeroLight,
    onStopCameraTour,
    onElevateTree,
  });
  propsRef.current = {
    heroCandle,
    scenePhase,
    lightingProgress,
    isCameraTouring,
    onSelectCandleInfo,
    onToggleHeroLight,
    onStopCameraTour,
    onElevateTree,
  };

  // Camera preset & path tour refs
  const cameraPresetRef = useRef<{ active: boolean; targetPhase: ScenePhase }>({
    active: false,
    targetPhase: scenePhase,
  });
  const tourProgressRef = useRef<number>(0);
  const tourEndDispatchedRef = useRef<boolean>(false);
  const lightingCamFollowRef = useRef<boolean>(false);
  const lightingCamSnappedRef = useRef<boolean>(false);
  const prevPhaseRef = useRef<ScenePhase>(scenePhase);
  const prevLightingProgressRef = useRef<number>(-1);
  const lastSoundWaveIdxRef = useRef<number>(-1);
  const heroRebuildFlagRef = useRef<string>('');

  // Reset path camera tour when toggled on
  useEffect(() => {
    if (isCameraTouring) {
      tourProgressRef.current = 0;
      tourEndDispatchedRef.current = false;
      cameraPresetRef.current.active = false;
    }
  }, [isCameraTouring]);

  // React to phase changes
  useEffect(() => {
    const prev = prevPhaseRef.current;
    if (prev !== scenePhase) {
      prevPhaseRef.current = scenePhase;
      if (scenePhase === 'tree') {
        // Light all 999 crowd candles for the glowing 1,000-candle Christmas tree
        crowdRef.current.forEach((c) => {
          c.isLit = true;
        });
        setLitCountDisplay(TOTAL_CANDLES_3D);
        lightingCamFollowRef.current = false;
        cameraPresetRef.current = { active: true, targetPhase: 'tree' };
      } else if (scenePhase === 'path') {
        lightingCamFollowRef.current = false;
        if (!isCameraTouring) {
          cameraPresetRef.current = { active: true, targetPhase: 'path' };
        }
      } else if (scenePhase === 'lighting') {
        // Reset crowd candles at start of lighting wave & follow spark along the path
        crowdRef.current.forEach((c) => {
          c.isLit = false;
        });
        lastSoundWaveIdxRef.current = -1;
        setLitCountDisplay(0);
        lightingCamFollowRef.current = true;
        lightingCamSnappedRef.current = false;
        cameraPresetRef.current.active = false;
      }
    }
  }, [scenePhase, isCameraTouring]);

  // React to lightingProgress wave (0 -> 1 across 999 crowd candles + hero)
  useEffect(() => {
    if (scenePhase !== 'lighting' || lightingProgress < 0) {
      prevLightingProgressRef.current = lightingProgress;
      return;
    }

    const total = crowdRef.current.length;
    const cutoff = Math.min(total, Math.floor(lightingProgress * (total + 15)));
    let litNow = propsRef.current.heroCandle?.isLit ? 1 : 0;

    for (let i = 0; i < total; i++) {
      if (i < cutoff) {
        if (!crowdRef.current[i].isLit) {
          crowdRef.current[i].isLit = true;
        }
        litNow += 1;
      }
    }
    setLitCountDisplay(litNow);

    // Musical chime cascade every ~45 candles
    const bucket = Math.floor(cutoff / 45);
    if (bucket > lastSoundWaveIdxRef.current && cutoff > 0) {
      lastSoundWaveIdxRef.current = bucket;
      soundEngine.playSparkIgnite(bucket, false);
    }

    prevLightingProgressRef.current = lightingProgress;
  }, [lightingProgress, scenePhase]);

  // Update crowd metadata when server candles update
  useEffect(() => {
    const others = candles.filter((c) => c.id !== heroCandle?.id);
    crowdRef.current.forEach((item, idx) => {
      if (idx < others.length) {
        item.id = others[idx].id;
        item.name = others[idx].name;
        item.wish = others[idx].wish;
        item.shape = others[idx].shape;
        item.color = others[idx].color;
        if (scenePhase !== 'lighting') {
          item.isLit = others[idx].isLit || item.isLit;
        }
      }
    });
    const crowdLit = crowdRef.current.filter((c) => c.isLit).length;
    setLitCountDisplay(crowdLit + (heroCandle?.isLit ? 1 : 0));
  }, [candles, heroCandle?.id, heroCandle?.isLit, scenePhase]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL Guard (per Three.js skill)
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a14);
    scene.fog = new THREE.FogExp2(0x060a14, 0.0036);

    const initWidth = Math.max(1, container.clientWidth);
    const initHeight = Math.max(1, container.clientHeight);
    const initAspect = initWidth / initHeight;
    const initDistMul = getResponsiveDistMul(initAspect);

    const camera = new THREE.PerspectiveCamera(
      getResponsiveFov(initAspect),
      initAspect,
      0.2,
      620
    );
    camera.position.set(0, 12.5 * (initAspect < 1 ? 1.08 : 1), 34 * initDistMul);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 8;
    controls.maxDistance = 240;
    controls.target.set(0, 3.5, -34);
    controls.update();

    let userHasInteracted = false;
    controls.addEventListener('start', () => {
      userHasInteracted = true;
      cameraPresetRef.current.active = false;
      lightingCamFollowRef.current = false;
      if (propsRef.current.isCameraTouring) {
        propsRef.current.onStopCameraTour();
      }
    });

    // Studio Environment Map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const glowTexture = createGlowSpriteTexture();
    const snowTexture = createSnowflakeTexture();

    // Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x3b4d7a, 0x111827, 0.9);
    scene.add(hemiLight);

    const moonKeyLight = new THREE.DirectionalLight(0xc7d2fe, 1.0);
    moonKeyLight.position.set(35, 55, -60);
    if (!isSoftwareGl) {
      moonKeyLight.castShadow = true;
      moonKeyLight.shadow.mapSize.set(1024, 1024);
      moonKeyLight.shadow.camera.left = -35;
      moonKeyLight.shadow.camera.right = 35;
      moonKeyLight.shadow.camera.top = 35;
      moonKeyLight.shadow.camera.bottom = -35;
      moonKeyLight.shadow.bias = -0.0005;
    }
    scene.add(moonKeyLight);

    const treeWarmLight = new THREE.PointLight(0xf59e0b, 0, 85, 1.3);
    treeWarmLight.position.set(0, 16, 0);
    scene.add(treeWarmLight);

    // 1. Expansive Ground Terrain + Natural Andean Mountain Perimeter
    const groundGeo = new THREE.PlaneGeometry(720, 720, 32, 32);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0b101d,
      roughness: 0.92,
      metalness: 0.04,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Distant Mountain Ring
    const mountainGeo = new THREE.CylinderGeometry(300, 330, 68, 64, 1, true);
    const posAttr = mountainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      if (y > 0) {
        const ang = Math.atan2(posAttr.getZ(i), posAttr.getX(i));
        const ridge = Math.sin(ang * 7) * 10 + Math.cos(ang * 13) * 8 + Math.sin(ang * 3) * 9;
        posAttr.setY(i, y + ridge);
      }
    }
    mountainGeo.computeVertexNormals();
    const mountainMat = new THREE.MeshStandardMaterial({
      color: 0x090e1c,
      roughness: 0.95,
      side: THREE.BackSide,
    });
    const mountainMesh = new THREE.Mesh(mountainGeo, mountainMat);
    mountainMesh.position.y = 14;
    scene.add(mountainMesh);

    // 2. Long Winding 3D Cobblestone Road + Central Plaza Dais
    const roadCurve = createLongPathCurve();
    const roadSegments = 260;
    const roadPts = roadCurve.getSpacedPoints(roadSegments);
    const roadPositions: number[] = [];
    const roadUvs: number[] = [];
    const roadIndices: number[] = [];
    const roadHalfW = 4.0;

    roadPts.forEach((pt, i) => {
      const tan = roadCurve.getTangentAt(i / roadSegments);
      const px = -tan.z;
      const pz = tan.x;
      roadPositions.push(pt.x - px * roadHalfW, 0.025, pt.z - pz * roadHalfW);
      roadPositions.push(pt.x + px * roadHalfW, 0.025, pt.z + pz * roadHalfW);
      roadUvs.push(0, i / 4);
      roadUvs.push(1, i / 4);
      if (i < roadPts.length - 1) {
        const a = i * 2;
        const b = i * 2 + 1;
        const c = (i + 1) * 2;
        const d = (i + 1) * 2 + 1;
        roadIndices.push(a, b, c, b, d, c);
      }
    });
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const cobbleTex = createCobblestoneTexture(maxAniso);
    const roadMat = new THREE.MeshStandardMaterial({
      map: cobbleTex,
      roughness: 0.8,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    // Spacious Central Foreground Dais for the Hero Candle
    const daisGeo = new THREE.CylinderGeometry(4.0, 4.6, 0.18, 42);
    const daisMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.4,
    });
    const daisMesh = new THREE.Mesh(daisGeo, daisMat);
    daisMesh.position.set(0, 0.09, 12);
    daisMesh.receiveShadow = true;
    scene.add(daisMesh);

    // 3. Starry Night Sky
    const starCount = 1400;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 230 + Math.random() * 80;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 20;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.85,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    // 4. 999 Instanced Realistic Candles (4 batched draw calls!)
    const crowdCount = TOTAL_CANDLES_3D - 1;
    const saucerProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.3, 0),
      new THREE.Vector2(0.34, 0.05),
      new THREE.Vector2(0.27, 0.08),
      new THREE.Vector2(0, 0.06),
    ];
    const saucerGeo = new THREE.LatheGeometry(saucerProfile, 12);
    const saucerMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      metalness: 0.78,
      roughness: 0.28,
    });
    const saucerInst = new THREE.InstancedMesh(saucerGeo, saucerMat, crowdCount);
    saucerInst.frustumCulled = false;
    scene.add(saucerInst);

    const crowdWaxProfile = [
      new THREE.Vector2(0, 0.06),
      new THREE.Vector2(0.21, 0.06),
      new THREE.Vector2(0.195, 0.5),
      new THREE.Vector2(0.185, 0.88),
      new THREE.Vector2(0.155, 0.91),
      new THREE.Vector2(0.12, 0.86),
      new THREE.Vector2(0, 0.86),
    ];
    const waxGeo = new THREE.LatheGeometry(crowdWaxProfile, 12);
    const waxMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.38,
      clearcoatRoughness: 0.3,
      emissive: 0x261204,
      emissiveIntensity: 0.35,
    });
    const waxInst = new THREE.InstancedMesh(waxGeo, waxMat, crowdCount);
    waxInst.frustumCulled = false;

    const teardropPts = createTeardropFlameProfile();
    const flameGeo = new THREE.LatheGeometry(teardropPts, 10);
    flameGeo.scale(0.54, 0.42, 0.54);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
    });
    const flameInst = new THREE.InstancedMesh(flameGeo, flameMat, crowdCount);
    flameInst.frustumCulled = false;

    const haloGeo = new THREE.PlaneGeometry(1.5, 1.5);
    const haloMat = new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haloInst = new THREE.InstancedMesh(haloGeo, haloMat, crowdCount);
    haloInst.frustumCulled = false;

    // Assign per-instance wax colors
    const tmpCol = new THREE.Color();
    crowdRef.current.forEach((c, idx) => {
      const opt = getColorOption(c.color);
      tmpCol.set(opt.waxHex);
      waxInst.setColorAt(idx, tmpCol);
      tmpCol.set(opt.glowHex);
      haloInst.setColorAt(idx, tmpCol);
    });
    if (waxInst.instanceColor) waxInst.instanceColor.needsUpdate = true;
    if (haloInst.instanceColor) haloInst.instanceColor.needsUpdate = true;

    scene.add(waxInst);
    scene.add(flameInst);
    scene.add(haloInst);

    // 4b. Gentle Floating Warm Ember Sparks Rising Above Candles
    const emberCount = 150;
    const emberPositions = new Float32Array(emberCount * 3);
    const emberSeeds = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberSeeds[i * 3] = (Math.random() - 0.5) * 18;
      emberSeeds[i * 3 + 1] = Math.random() * 12;
      emberSeeds[i * 3 + 2] = 16 - Math.random() * 110;
      emberPositions[i * 3] = emberSeeds[i * 3];
      emberPositions[i * 3 + 1] = 1.5 + emberSeeds[i * 3 + 1];
      emberPositions[i * 3 + 2] = emberSeeds[i * 3 + 2];
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xfcd34d,
      size: 0.42,
      map: glowTexture,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    emberPoints.frustumCulled = false;
    scene.add(emberPoints);

    // 4c. Gentle Falling 3D Christmas Snowfall (Camera-wrapped across all phases, zero GC)
    const snowCount = 1600;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowBase = new Float32Array(snowCount * 3);
    const snowParams = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      const i3 = i * 3;
      const bx = (Math.random() - 0.5) * 130;
      const by = Math.random() * 52;
      const bz = (Math.random() - 0.5) * 130;
      snowBase[i3] = bx;
      snowBase[i3 + 1] = by;
      snowBase[i3 + 2] = bz;
      snowPositions[i3] = camera.position.x + bx;
      snowPositions[i3 + 1] = 0.2 + by;
      snowPositions[i3 + 2] = camera.position.z + bz;

      snowParams[i3] = 2.1 + Math.random() * 2.5; // fall speed
      snowParams[i3 + 1] = 0.65 + Math.random() * 1.25; // sway amplitude
      snowParams[i3 + 2] = Math.random() * Math.PI * 2; // sway phase
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xf1f6ff,
      size: 0.56,
      map: snowTexture,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.frustumCulled = false;
    scene.add(snowPoints);

    // 5. Hero Center Candle (Composite 3D Group)
    const initialHero = propsRef.current.heroCandle;
    let heroObj = buildHeroCandleGroup(
      initialHero?.shape ?? 'square',
      initialHero?.color ?? 'amber',
      initialHero?.name ?? 'Mi Vela Principal',
      initialHero?.wish ?? '',
      initialHero?.isLit ?? true,
      glowTexture,
      maxAniso
    );
    heroObj.group.position.set(0, 0.18, 12);
    scene.add(heroObj.group);
    heroRebuildFlagRef.current = `${initialHero?.name}|${initialHero?.wish}|${initialHero?.shape}|${initialHero?.color}`;

    // 6. Tree Apex Golden 3D Star (fades/scales in when tree forms)
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 2.1 : 0.86;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const crownGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.09,
      bevelSegments: 2,
    });
    crownGeo.center();
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      metalness: 0.8,
      roughness: 0.2,
    });
    const crownStarMesh = new THREE.Mesh(crownGeo, crownMat);
    crownStarMesh.position.set(0, 35.0, 0);
    crownStarMesh.scale.setScalar(0.001);
    crownStarMesh.visible = false;
    scene.add(crownStarMesh);

    // 7. Luminous Golden Garland Spirals around the 3D Tree
    const garlandPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 220; i++) {
      const f = i / 220;
      const y = 3.2 + f * 29.4;
      const r = 15.8 - f * 13.9;
      const ang = f * Math.PI * 14;
      garlandPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
    }
    const garlandGeo = new THREE.BufferGeometry().setFromPoints(garlandPts);
    const garlandMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
    });
    const garlandLine = new THREE.Line(garlandGeo, garlandMat);
    scene.add(garlandLine);

    // 8. 3D Angelito Guide (Replaces Sphere Orb — leads path ignition, tours, circles tree, then approaches camera)
    const angelObj = buildAngelGuideGroup(glowTexture);
    angelObj.group.position.set(2.4, 3.2, 12.2);
    scene.add(angelObj.group);

    // 9. 3D Fireworks Particle System (Points buffer, zero per-frame allocation)
    const fwPositions = new Float32Array(MAX_FIREWORK_POINTS * 3);
    const fwColors = new Float32Array(MAX_FIREWORK_POINTS * 3);
    const fwGeo = new THREE.BufferGeometry();
    fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPositions, 3));
    fwGeo.setAttribute('color', new THREE.BufferAttribute(fwColors, 3));
    fwGeo.setDrawRange(0, 0);

    const fwMat = new THREE.PointsMaterial({
      size: 1.85,
      vertexColors: true,
      map: glowTexture,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const fwPoints = new THREE.Points(fwGeo, fwMat);
    fwPoints.frustumCulled = false;
    scene.add(fwPoints);

    const rockets: FireworkRocket3D[] = [];
    const fwParticles: FireworkParticle3D[] = [];
    let treeCelebrated = false;
    let nextAmbientFwTime = 0;

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster Click Inspection
    const onCanvasClick = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);

      const heroHits = _raycaster.intersectObject(heroObj.group, true);
      if (heroHits.length > 0) {
        const h = propsRef.current.heroCandle;
        if (h) {
          const nextLit = !h.isLit;
          if (nextLit) {
            soundEngine.playSparkIgnite(7, true);
          }
          propsRef.current.onSelectCandleInfo({
            id: h.id,
            name: h.name,
            wish: h.wish,
            shape: h.shape,
            color: h.color,
            isMine: true,
            isLit: nextLit,
          });
          propsRef.current.onToggleHeroLight();
        }
        return;
      }

      const crowdHits = _raycaster.intersectObject(waxInst, false);
      if (crowdHits.length > 0 && crowdHits[0].instanceId !== undefined) {
        const idx = crowdHits[0].instanceId;
        const item = crowdRef.current[idx];
        if (item) {
          item.isLit = !item.isLit;
          if (item.isLit) {
            soundEngine.playSparkIgnite(idx, false);
          }
          const crowdLit = crowdRef.current.filter((c) => c.isLit).length;
          setLitCountDisplay(crowdLit + (propsRef.current.heroCandle?.isLit ? 1 : 0));
          propsRef.current.onSelectCandleInfo({
            id: item.id,
            name: item.name,
            wish: item.wish,
            shape: item.shape,
            color: item.color,
            isMine: false,
            isLit: item.isLit,
          });
        }
      } else {
        propsRef.current.onSelectCandleInfo(null);
      }
    };
    renderer.domElement.addEventListener('click', onCanvasClick);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = getResponsiveFov(aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (!userHasInteracted && propsRef.current.scenePhase === 'path' && !propsRef.current.isCameraTouring) {
        cameraPresetRef.current = { active: true, targetPhase: 'path' };
      }
    };
    window.addEventListener('resize', onResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    // Animation state
    const clock = new THREE.Clock();
    let treeMorph = propsRef.current.scenePhase === 'tree' ? 1 : 0;
    let angelCrownAngle = 0;
    let angelApproachT = 0;
    let frameId = 0;
    let disposed = false;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const spawnFireworkRocket = (tx: number, ty: number, tz: number, delaySec: number) => {
      const pal = FIREWORK_HEX_PALETTES[Math.floor(Math.random() * FIREWORK_HEX_PALETTES.length)];
      const sx = tx + (Math.random() - 0.5) * 6;
      const sy = 1.0;
      const sz = tz + (Math.random() - 0.5) * 4;
      const flightTime = 0.65 + Math.random() * 0.25;
      rockets.push({
        x: sx,
        y: sy,
        z: sz,
        vx: (tx - sx) / flightTime,
        vy: (ty - sy) / flightTime,
        vz: (tz - sz) / flightTime,
        targetY: ty,
        color: new THREE.Color(pal[0]),
        secondaryColor: new THREE.Color(pal[1]),
        delay: delaySec,
      });
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const { heroCandle: currHero, scenePhase: currPhase, lightingProgress: currLightProg } = propsRef.current;

      // Rebuild hero candle if user edited Name / Wish / Shape / Color
      const nextKey = currHero
        ? `${currHero.name}|${currHero.wish}|${currHero.shape}|${currHero.color}`
        : 'default';
      if (nextKey !== heroRebuildFlagRef.current && currHero) {
        heroRebuildFlagRef.current = nextKey;
        const prevPos = heroObj.group.position.clone();
        scene.remove(heroObj.group);
        heroObj.dispose();
        heroObj = buildHeroCandleGroup(
          currHero.shape,
          currHero.color,
          currHero.name,
          currHero.wish,
          currHero.isLit,
          glowTexture,
          maxAniso
        );
        heroObj.group.position.copy(prevPos);
        scene.add(heroObj.group);

        // Also update crowd colors for any server candles
        crowdRef.current.forEach((c, idx) => {
          const opt = getColorOption(c.color);
          tmpCol.set(opt.waxHex);
          waxInst.setColorAt(idx, tmpCol);
          tmpCol.set(opt.glowHex);
          haloInst.setColorAt(idx, tmpCol);
        });
        if (waxInst.instanceColor) waxInst.instanceColor.needsUpdate = true;
        if (haloInst.instanceColor) haloInst.instanceColor.needsUpdate = true;
      }

      // Steady 10-turn treeMorph progression (~12.5s rise so each of the 10 turns is clear & rhythmic)
      const targetMorph = currPhase === 'tree' ? 1 : 0;
      if (prefersReducedMotion) {
        treeMorph = targetMorph;
      } else if (targetMorph === 1) {
        treeMorph = Math.min(1, treeMorph + dt / 12.5);
      } else {
        treeMorph = THREE.MathUtils.damp(treeMorph, 0, 2.4, dt);
        if (treeMorph < 0.002) treeMorph = 0;
      }
      const easedTree = easeInOutCubic(treeMorph);

      // Update HUD turn indicator (1..10) only when integer turn changes
      const nextTurn =
        currPhase === 'tree' && treeMorph < 1
          ? Math.min(10, Math.max(1, Math.floor(easedTree * 10) + 1))
          : 0;
      if (nextTurn !== lastReportedTurnRef.current) {
        lastReportedTurnRef.current = nextTurn;
        setTreeTurnDisplay(nextTurn);
      }

      // Hero candle scale & position are synchronized with the Angelito flight below

      // Hero Flame realistic multi-harmonic dance & warm breathing light
      const heroIsLit = currHero ? currHero.isLit : true;
      heroObj.flameGroup.visible = heroIsLit;
      heroObj.haloSprite.visible = heroIsLit;
      const heroFlicker = prefersReducedMotion
        ? 0
        : Math.sin(elapsed * 12.5) * 0.5 +
          Math.sin(elapsed * 21.3) * 0.3 +
          Math.cos(elapsed * 7.1) * 0.2;
      heroObj.pointLight.intensity = heroIsLit ? 24 + heroFlicker * 3.4 : 0;
      if (heroIsLit && !prefersReducedMotion) {
        heroObj.flameGroup.scale.set(
          1 + Math.sin(elapsed * 11) * 0.055,
          1 + heroFlicker * 0.11,
          1 + Math.cos(elapsed * 9.5) * 0.055
        );
        heroObj.flameGroup.rotation.z = Math.sin(elapsed * 6.5) * 0.075 + Math.cos(elapsed * 13) * 0.025;
        heroObj.flameGroup.rotation.x = Math.cos(elapsed * 5.8) * 0.04;
        const haloPulse = 5.2 + heroFlicker * 0.45;
        heroObj.haloSprite.scale.set(haloPulse, haloPulse, 1);
      }

      // Advance gentle rising warm ember sparks
      if (!prefersReducedMotion) {
        const emberPosAttr = emberGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < emberCount; i++) {
          const baseY = emberSeeds[i * 3 + 1];
          const riseSpeed = 0.85 + (i % 5) * 0.22;
          const yCycle = ((baseY + elapsed * riseSpeed) % (16 + easedTree * 20)) + (easedTree * 4);
          const swayX = Math.sin(elapsed * 1.4 + i) * 0.7;
          const swayZ = Math.cos(elapsed * 1.1 + i * 0.7) * 0.7;
          emberPosAttr.setXYZ(
            i,
            emberSeeds[i * 3] * (1 - easedTree * 0.25) + swayX,
            1.2 + yCycle,
            emberSeeds[i * 3 + 2] * (1 - easedTree * 0.75) + swayZ
          );
        }
        emberPosAttr.needsUpdate = true;
        emberMat.opacity = heroIsLit || currPhase === 'tree' ? 0.72 : 0.25;

        // Advance gentle falling Christmas snow wrapped cleanly around active camera view
        const snowPosAttr = snowGeo.attributes.position as THREE.BufferAttribute;
        const camX = camera.position.x;
        const camZ = camera.position.z;
        for (let i = 0; i < snowCount; i++) {
          const i3 = i * 3;
          const speed = snowParams[i3];
          const amp = snowParams[i3 + 1];
          const phase = snowParams[i3 + 2];

          const rawX = snowBase[i3] + Math.sin(elapsed * 0.65 + phase) * amp + elapsed * 0.45;
          const rawZ = snowBase[i3 + 2] + Math.cos(elapsed * 0.52 + phase * 1.3) * amp;
          const rawY = snowBase[i3 + 1] - elapsed * speed;

          const wx = camX + ((((rawX - camX + 65) % 130) + 130) % 130) - 65;
          const wy = 0.2 + (((rawY % 52) + 52) % 52);
          const wz = camZ + ((((rawZ - camZ + 65) % 130) + 130) % 130) - 65;
          snowPosAttr.setXYZ(i, wx, wy, wz);
        }
        snowPosAttr.needsUpdate = true;
      }

      // Compute Angelito's current wake point so rising candles stream directly behind the Angelito
      const wakeT = Math.max(0, easedTree - 0.025);
      const wakeAng = Math.PI * 0.5 + wakeT * Math.PI * 2 * 10;
      const wakeRad = 16.0 * (1 - wakeT) + 3.8 * wakeT;
      const wakeX = Math.cos(wakeAng) * wakeRad;
      const wakeZ = Math.sin(wakeAng) * wakeRad;
      const wakeY = 2.4 + wakeT * 31.4;

      // Update 999 Instanced Candles (streaming into the Angelito's 10-turn spiral wake)
      const crowd = crowdRef.current;
      for (let i = 0; i < crowd.length; i++) {
        const c = crowd[i];
        const arriveT = 0.05 + c.followFrac * 0.95;
        const departT = Math.max(0, arriveT - 0.18);
        const localMorph =
          easedTree <= 0
            ? 0
            : easedTree >= 1
              ? 1
              : Math.max(0, Math.min(1, (easedTree - departT) / Math.max(0.001, arriveT - departT)));

        if (localMorph <= 0) {
          _pos.copy(c.pathPos);
        } else if (localMorph >= 1) {
          _pos.copy(c.treePos);
        } else {
          const e = easeInOutCubic(localMorph);
          const oneMinusE = 1 - e;
          const b0 = oneMinusE * oneMinusE;
          const b1 = 2 * oneMinusE * e;
          const b2 = e * e;
          _pos.set(
            b0 * c.pathPos.x + b1 * wakeX + b2 * c.treePos.x,
            b0 * c.pathPos.y + b1 * wakeY + b2 * c.treePos.y,
            b0 * c.pathPos.z + b1 * wakeZ + b2 * c.treePos.z
          );
        }
        _quat.identity();
        _scale.setScalar(c.baseScale);

        _mat4.compose(_pos, _quat, _scale);
        saucerInst.setMatrixAt(i, _mat4);
        waxInst.setMatrixAt(i, _mat4);

        if (c.isLit) {
          const flick = prefersReducedMotion
            ? 1
            : 0.94 +
              Math.sin(elapsed * 10.5 + c.phaseOffset) * 0.1 +
              Math.cos(elapsed * 17.3 + c.phaseOffset * 1.7) * 0.06;
          _pos.y += 0.87 * c.baseScale;
          _euler.set(
            prefersReducedMotion ? 0 : Math.cos(elapsed * 5.4 + c.phaseOffset) * 0.05,
            0,
            prefersReducedMotion ? 0 : Math.sin(elapsed * 6.8 + c.phaseOffset) * 0.09
          );
          _quat.setFromEuler(_euler);
          _scale.set(c.baseScale * (0.96 + flick * 0.04), c.baseScale * flick, c.baseScale * (0.96 + flick * 0.04));
          _mat4.compose(_pos, _quat, _scale);
          flameInst.setMatrixAt(i, _mat4);

          _pos.y += 0.22 * c.baseScale;
          _quat.copy(camera.quaternion);
          _scale.setScalar(c.baseScale * (0.94 + flick * 0.2));
          _mat4.compose(_pos, _quat, _scale);
          haloInst.setMatrixAt(i, _mat4);
        } else {
          _scale.setScalar(0.0001);
          _mat4.compose(_pos, _quat, _scale);
          flameInst.setMatrixAt(i, _mat4);
          haloInst.setMatrixAt(i, _mat4);
        }
      }
      saucerInst.instanceMatrix.needsUpdate = true;
      waxInst.instanceMatrix.needsUpdate = true;
      flameInst.instanceMatrix.needsUpdate = true;
      haloInst.instanceMatrix.needsUpdate = true;

      // Tree Apex Star & Garlands & Warm Tree Light
      treeWarmLight.intensity = easedTree * 36;
      garlandMat.opacity = Math.max(0, (easedTree - 0.25) * 0.55);
      if (easedTree > 0.4) {
        crownStarMesh.visible = true;
        const starScale = (easedTree - 0.4) * 1.67;
        crownStarMesh.scale.setScalar(starScale);
        if (!prefersReducedMotion) {
          crownStarMesh.rotation.y += dt * 0.65;
        }
      } else {
        crownStarMesh.visible = false;
      }

      // Animated 3D Angelito Guide (flies along path during ignition/tour, circles tree crown, hovers by Hero Candle)
      const { isCameraTouring: currTouring } = propsRef.current;
      const wingFlap = prefersReducedMotion ? 0.25 : Math.sin(elapsed * 10.5) * 0.48;
      angelObj.leftWing.rotation.y = wingFlap;
      angelObj.rightWing.rotation.y = -wingFlap;
      angelObj.haloMesh.rotation.z = prefersReducedMotion ? 0 : Math.sin(elapsed * 2.5) * 0.12;
      const angelHover = prefersReducedMotion ? 0 : Math.sin(elapsed * 3.2) * 0.24;

      let heroTargetScale = 1.0;
      let heroTargetYaw = 0;

      if (currPhase === 'lighting' && currLightProg >= 0 && currLightProg <= 1) {
        const u = Math.min(1, currLightProg);
        roadCurve.getPointAt(u, _angelPt);
        roadCurve.getTangentAt(u, _angelTan);
        angelObj.group.position.set(_angelPt.x, _angelPt.y + 1.35 + angelHover, _angelPt.z);
        angelObj.group.rotation.y = Math.atan2(_angelTan.x, _angelTan.z);
        angelObj.group.scale.setScalar(2.65);
        angelObj.pointLight.intensity = 20;
        angelCrownAngle = 0;
        angelApproachT = 0;

        _heroTargetPos.set(0, 0.18, 12.0);
        heroTargetYaw = 0;
        heroTargetScale = 1.0;
      } else if (currTouring && currPhase === 'path') {
        const u = Math.min(1, tourProgressRef.current + 0.025);
        roadCurve.getPointAt(u, _angelPt);
        roadCurve.getTangentAt(u, _angelTan);
        angelObj.group.position.set(_angelPt.x, _angelPt.y + 1.65 + angelHover, _angelPt.z);
        angelObj.group.rotation.y = Math.atan2(_angelTan.x, _angelTan.z);
        angelObj.group.scale.setScalar(2.65);
        angelObj.pointLight.intensity = 16;
        angelCrownAngle = 0;
        angelApproachT = 0;

        _heroTargetPos.set(0, 0.18, 12.0);
        heroTargetYaw = 0;
        heroTargetScale = 1.0;
      } else if (currPhase === 'tree' && treeMorph >= 0.985) {
        // When the camera pulls back after the 10-turn tree finishes, Angelito (larger) + Personalized Candle come forward together
        if (prefersReducedMotion) {
          angelApproachT = 1;
        } else {
          angelApproachT = Math.min(1, angelApproachT + dt / 2.2);
        }
        const appEase = easeInOutCubic(angelApproachT);
        const startAng = Math.PI * 0.5 + easedTree * Math.PI * 2 * 10;
        const startRad = 16.0 * (1 - easedTree) + 3.8 * easedTree;
        const startX = Math.cos(startAng) * startRad;
        const startZ = Math.sin(startAng) * startRad;
        const startY = 2.4 + easedTree * 31.4;

        const isPortrait = camera.aspect < 1.0;
        const distMul = getResponsiveDistMul(camera.aspect);
        const pullbackCamZ = 70.0 * distMul;
        const fgZ = isPortrait ? pullbackCamZ - 22.5 : pullbackCamZ - 19.5;

        const endX = isPortrait
          ? Math.min(3.1, Math.max(1.85, 4.1 * camera.aspect))
          : Math.min(8.2, Math.max(2.6, 4.6 * camera.aspect));
        const endY = isPortrait ? 9.2 : 13.6;
        const endZ = fgZ;
        const endAngelScale = isPortrait ? 2.45 : 3.25;

        const ax = THREE.MathUtils.lerp(startX, endX, appEase);
        const az = THREE.MathUtils.lerp(startZ, endZ, appEase);
        const ay =
          THREE.MathUtils.lerp(startY, endY, appEase) +
          Math.sin(appEase * Math.PI) * 2.2 +
          angelHover;

        angelObj.group.position.set(ax, ay, az);
        const faceCamYaw = Math.atan2(camera.position.x - ax, camera.position.z - az);
        angelObj.group.rotation.y =
          faceCamYaw + (prefersReducedMotion ? 0 : Math.sin(elapsed * 1.4) * 0.08 * appEase);
        angelObj.group.scale.setScalar(THREE.MathUtils.lerp(3.0, endAngelScale, appEase));
        angelObj.pointLight.intensity = 24;

        // Personalized Hero Candle leaves the tree center to accompany the larger Angelito right beside it facing the camera
        const heroEndX = isPortrait
          ? -endX * 0.85
          : endX - Math.min(4.6, Math.max(2.7, 2.75 * camera.aspect));
        const heroEndY = isPortrait ? 9.6 : 14.0;
        const heroEndZ = fgZ;

        const hx = THREE.MathUtils.lerp(0, heroEndX, appEase);
        const hz = THREE.MathUtils.lerp(0, heroEndZ, appEase);
        const hy =
          THREE.MathUtils.lerp(14.5, heroEndY, appEase) +
          Math.sin(appEase * Math.PI) * 2.4 +
          angelHover * 0.75;

        _heroTargetPos.set(hx, hy, hz);
        heroTargetYaw = Math.atan2(camera.position.x - hx, camera.position.z - hz);
        heroTargetScale = THREE.MathUtils.lerp(1.45, isPortrait ? 0.68 : 0.78, appEase);
      } else if (currPhase === 'tree' || easedTree > 0.02) {
        // Exact 10 turns spiraling upward while Hero Candle rises gracefully to the center of the tree
        const formationAngle = Math.PI * 0.5 + easedTree * Math.PI * 2 * 10;
        angelCrownAngle = 0;
        angelApproachT = 0;
        const totalAng = formationAngle + angelCrownAngle;
        const orbitRad = 16.0 * (1 - easedTree) + 3.8 * easedTree;
        const ax = Math.cos(totalAng) * orbitRad;
        const az = Math.sin(totalAng) * orbitRad;
        const ay = 2.4 + easedTree * 31.4 + angelHover;
        angelObj.group.position.set(ax, ay, az);
        angelObj.group.rotation.y = -totalAng;
        angelObj.group.scale.setScalar(3.0);
        angelObj.pointLight.intensity = 22;

        const heroPathY = 0.18;
        const heroPathZ = 12.0;
        const heroTreeY = 14.5;
        const heroTreeZ = 0.0;
        const heroArc = Math.sin(easedTree * Math.PI) * 3.8;
        _heroTargetPos.set(
          0,
          heroPathY + (heroTreeY - heroPathY) * easedTree + heroArc,
          heroPathZ + (heroTreeZ - heroPathZ) * easedTree
        );
        heroTargetYaw = 0;
        heroTargetScale = 1 + easedTree * 0.45;
      } else {
        angelCrownAngle = 0;
        angelApproachT = 0;
        const isPortrait = camera.aspect < 1.0;
        angelObj.group.position.set(isPortrait ? 2.8 : 3.6, 0.8 + angelHover, 12.2);
        angelObj.group.rotation.y = -0.35 + (prefersReducedMotion ? 0 : Math.sin(elapsed * 0.9) * 0.18);
        angelObj.group.scale.setScalar(isPortrait ? 2.6 : 3.25);
        angelObj.pointLight.intensity = 16;

        _heroTargetPos.set(0, 0.18, 12.0);
        heroTargetYaw = 0;
        heroTargetScale = 1.0;
      }

      // Trigger smooth centered "¡Feliz Navidad!" overlay once the angel stops in front of the viewer
      const shouldShowOverlay = currPhase === 'tree' && treeMorph >= 0.985 && angelApproachT >= 0.92;
      if (shouldShowOverlay !== lastFelizNavidadRef.current) {
        lastFelizNavidadRef.current = shouldShowOverlay;
        setShowFelizNavidad(shouldShowOverlay);
      }

      if (prefersReducedMotion) {
        heroObj.group.position.copy(_heroTargetPos);
        heroObj.group.rotation.y = heroTargetYaw;
        heroObj.group.scale.setScalar(heroTargetScale);
      } else {
        heroObj.group.position.x = THREE.MathUtils.damp(heroObj.group.position.x, _heroTargetPos.x, 7.5, dt);
        heroObj.group.position.y = THREE.MathUtils.damp(heroObj.group.position.y, _heroTargetPos.y, 7.5, dt);
        heroObj.group.position.z = THREE.MathUtils.damp(heroObj.group.position.z, _heroTargetPos.z, 7.5, dt);
        heroObj.group.rotation.y = dampAngle(heroObj.group.rotation.y, heroTargetYaw, 8.0, dt);
        const nextScale = THREE.MathUtils.damp(heroObj.group.scale.x, heroTargetScale, 7.5, dt);
        heroObj.group.scale.setScalar(nextScale);
      }

      // Smooth Camera Choreography (Path Fly-Through Tour, Spark Follow, & Phase Presets; yields on OrbitControls drag)

      const distMul = getResponsiveDistMul(camera.aspect);
      const isPortraitCam = camera.aspect < 1.0;

      const computePathFlightTargets = (u: number) => {
        const clampedU = Math.max(0, Math.min(1, u));
        roadCurve.getPointAt(clampedU, _tourCamPos);
        roadCurve.getTangentAt(clampedU, _tourTangent);
        const lookU = Math.min(1, clampedU + 0.085);
        roadCurve.getPointAt(lookU, _tourLookPos);

        // Smooth steadied gimbal follow behind the Angelito without harsh lateral curve whip
        const backOffset = 8.5 * distMul;
        _tourCamPos.x = THREE.MathUtils.lerp(_tourCamPos.x, 0, 0.28) - _tourTangent.x * backOffset;
        _tourCamPos.z -= _tourTangent.z * backOffset;
        _tourCamPos.y = (isPortraitCam ? 6.5 : 5.2) + Math.sin(clampedU * Math.PI) * 1.5;
        _tourLookPos.x = THREE.MathUtils.lerp(_tourLookPos.x, 0, 0.25);
        _tourLookPos.y = 1.85;

        // Near the foreground plaza (u > 0.8), rise smoothly to frame the grand Hero Candle
        if (clampedU > 0.8) {
          const endMix = easeInOutCubic((clampedU - 0.8) / 0.2);
          _camTargetPos.set(0, isPortraitCam ? 10.2 : 9.2, 12.0 + 21.0 * distMul);
          _camTargetLook.set(0, 3.2, 10.0);
          _tourCamPos.lerp(_camTargetPos, endMix);
          _tourLookPos.lerp(_camTargetLook, endMix);
        }
      };

      if (currTouring && currPhase === 'path') {
        if (prefersReducedMotion) {
          tourProgressRef.current = 1;
        } else {
          tourProgressRef.current = Math.min(1, tourProgressRef.current + dt / 7.5);
        }
        const u = tourProgressRef.current;
        computePathFlightTargets(u);

        if (u < 0.015 && camera.position.distanceTo(_tourCamPos) > 35) {
          camera.position.copy(_tourCamPos);
          controls.target.copy(_tourLookPos);
        } else if (prefersReducedMotion) {
          camera.position.set(0, isPortraitCam ? 10.2 : 9.2, 12.0 + 21.0 * distMul);
          controls.target.set(0, 3.2, 10.0);
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _tourCamPos.x, 4.0, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _tourCamPos.y, 4.0, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _tourCamPos.z, 4.0, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _tourLookPos.x, 4.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _tourLookPos.y, 4.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _tourLookPos.z, 4.5, dt);
        }

        if (u >= 1 && !tourEndDispatchedRef.current) {
          tourEndDispatchedRef.current = true;
          queueMicrotask(() => {
            propsRef.current.onStopCameraTour();
            propsRef.current.onElevateTree();
          });
        }
      } else if (
        currPhase === 'lighting' &&
        currLightProg >= 0 &&
        lightingCamFollowRef.current &&
        !prefersReducedMotion
      ) {
        computePathFlightTargets(currLightProg);
        if (!lightingCamSnappedRef.current) {
          lightingCamSnappedRef.current = true;
          camera.position.copy(_tourCamPos);
          controls.target.copy(_tourLookPos);
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _tourCamPos.x, 4.2, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _tourCamPos.y, 4.2, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _tourCamPos.z, 4.2, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _tourLookPos.x, 4.8, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _tourLookPos.y, 4.8, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _tourLookPos.z, 4.8, dt);
        }
      } else if (cameraPresetRef.current.active) {
        if (cameraPresetRef.current.targetPhase === 'tree') {
          if (prefersReducedMotion || treeMorph >= 0.985) {
            // Pull straight back cleanly along +Z and stay steadily framed on the full celebration
            _camTargetPos.set(0, isPortraitCam ? 21.8 : 20.5, 70.0 * distMul);
            _camTargetLook.set(0, 18.5, 0);
            if (prefersReducedMotion) {
              camera.position.copy(_camTargetPos);
              controls.target.copy(_camTargetLook);
              cameraPresetRef.current.active = false;
            } else {
              camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 2.4, dt);
              camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 2.4, dt);
              camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 2.4, dt);
              controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, 3.0, dt);
              controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, 3.0, dt);
              controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, 3.0, dt);
            }
          } else {
            // One majestic, silky-smooth 360° crane orbit starting and ending straight in front (+Z)
            const closeAng = easedTree * Math.PI * 2;
            const closeDist = (33.0 + Math.sin(easedTree * Math.PI) * 5.0) * distMul;
            const camY = (8.5 + easedTree * 14.5) * (isPortraitCam ? 1.08 : 1);
            _camTargetPos.set(
              Math.sin(closeAng) * closeDist,
              camY,
              Math.cos(closeAng) * closeDist
            );
            const lookCenterY = 3.5 + easedTree * 14.5;
            _camTargetLook.set(0, lookCenterY, 0);
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 4.2, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 4.2, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 4.2, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, 4.8, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, 4.8, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, 4.8, dt);
          }
        } else {
          _camTargetPos.set(0, 12.5 * (isPortraitCam ? 1.08 : 1), 34 * distMul);
          _camTargetLook.set(0, 3.5, -34);
          if (prefersReducedMotion) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            cameraPresetRef.current.active = false;
          } else {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 2.8, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 2.8, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 2.8, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, 3.2, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, 3.2, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, 3.2, dt);
            if (camera.position.distanceTo(_camTargetPos) < 0.15) {
              cameraPresetRef.current.active = false;
            }
          }
        }
      }
      controls.update();

      // Abundant 3D Fireworks Grand Finale when Transition to 'tree' Completes!
      if (currPhase !== 'tree' || treeMorph < 0.4) {
        treeCelebrated = false;
      } else if (currPhase === 'tree' && treeMorph >= 0.93 && !treeCelebrated) {
        treeCelebrated = true;
        if (!prefersReducedMotion) {
          const salvo: Array<[number, number, number, number]> = [
            [-26, 35, -18, 0.0],
            [26, 34, -16, 0.12],
            [-14, 42, -22, 0.28],
            [16, 41, -20, 0.42],
            [-32, 27, -24, 0.62],
            [32, 28, -22, 0.78],
            [0, 44, -26, 0.98],
            [-22, 37, -14, 1.2],
            [24, 38, -15, 1.38],
            [-34, 32, -26, 1.62],
            [34, 31, -25, 1.82],
            [-12, 39, -28, 2.08],
            [14, 40, -27, 2.28],
            [0, 46, -22, 2.55],
          ];
          salvo.forEach(([x, y, z, d]) => spawnFireworkRocket(x, y, z, d));
          nextAmbientFwTime = elapsed + 2.6;
        }
      } else if (
        currPhase === 'tree' &&
        treeCelebrated &&
        !prefersReducedMotion &&
        elapsed >= nextAmbientFwTime
      ) {
        const waveCount = 2 + (Math.random() < 0.45 ? 1 : 0);
        for (let w = 0; w < waveCount; w++) {
          const side = w % 2 === 0 ? -1 : 1;
          spawnFireworkRocket(
            side * (12 + Math.random() * 22),
            26 + Math.random() * 17,
            -12 - Math.random() * 20,
            w * 0.22
          );
        }
        nextAmbientFwTime = elapsed + 0.85 + Math.random() * 0.7;
      }

      // Advance 3D Rockets & Firework Particles
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        if (r.delay > 0) {
          r.delay -= dt;
          continue;
        }
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.z += r.vz * dt;

        // Rocket spark trail particle
        if (fwParticles.length < MAX_FIREWORK_POINTS) {
          fwParticles.push({
            x: r.x,
            y: r.y,
            z: r.z,
            vx: (Math.random() - 0.5) * 1.8,
            vy: -2.2 - Math.random() * 2.4,
            vz: (Math.random() - 0.5) * 1.8,
            life: 1,
            maxLife: 0.34,
            r: r.color.r,
            g: r.color.g,
            b: r.color.b,
          });
        }

        if (r.y >= r.targetY) {
          soundEngine.playFireworkBurst();
          const burstCount = 96;
          for (let p = 0; p < burstCount; p++) {
            if (fwParticles.length >= MAX_FIREWORK_POINTS) break;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const isInnerShell = p % 4 === 0;
            const speed = isInnerShell ? 4.5 + Math.random() * 5.5 : 8.5 + Math.random() * 12;
            const useMain = p % 3 !== 0;
            const col = useMain ? r.color : r.secondaryColor;
            fwParticles.push({
              x: r.x,
              y: r.y,
              z: r.z,
              vx: Math.sin(phi) * Math.cos(theta) * speed,
              vy: Math.cos(phi) * speed,
              vz: Math.sin(phi) * Math.sin(theta) * speed,
              life: 1,
              maxLife: 1.3 + Math.random() * 0.8,
              r: col.r,
              g: col.g,
              b: col.b,
            });
          }
          rockets.splice(i, 1);
        }
      }

      const posBuf = fwGeo.attributes.position as THREE.BufferAttribute;
      const colBuf = fwGeo.attributes.color as THREE.BufferAttribute;
      let activeCount = 0;
      for (let i = fwParticles.length - 1; i >= 0; i--) {
        const fp = fwParticles[i];
        const drag = Math.pow(0.28, dt);
        fp.vx *= drag;
        fp.vy = fp.vy * drag - 4.8 * dt;
        fp.vz *= drag;
        fp.x += fp.vx * dt;
        fp.y += fp.vy * dt;
        fp.z += fp.vz * dt;
        fp.life -= dt / fp.maxLife;

        if (fp.life <= 0) {
          fwParticles.splice(i, 1);
          continue;
        }

        if (activeCount < MAX_FIREWORK_POINTS) {
          posBuf.setXYZ(activeCount, fp.x, fp.y, fp.z);
          const fade = Math.max(0, fp.life);
          colBuf.setXYZ(activeCount, fp.r * fade, fp.g * fade, fp.b * fade);
          activeCount += 1;
        }
      }
      posBuf.needsUpdate = true;
      colBuf.needsUpdate = true;
      fwGeo.setDrawRange(0, activeCount);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('click', onCanvasClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      heroObj.dispose();
      envTex.dispose();
      glowTexture.dispose();
      snowTexture.dispose();
      cobbleTex.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      mountainGeo.dispose();
      mountainMat.dispose();
      roadGeo.dispose();
      roadMat.dispose();
      daisGeo.dispose();
      daisMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      saucerGeo.dispose();
      saucerMat.dispose();
      waxGeo.dispose();
      waxMat.dispose();
      flameGeo.dispose();
      flameMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      crownGeo.dispose();
      crownMat.dispose();
      garlandGeo.dispose();
      garlandMat.dispose();
      angelObj.dispose();
      fwGeo.dispose();
      fwMat.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="flex-1 flex flex-col bg-[#060A14] overflow-hidden">
      <div className="relative flex-1 min-h-0">
        {/* Dedicated empty WebGL mount container */}
        <div ref={mountRef} className="w-full h-full absolute inset-0" />

        {webglError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090D16] p-6 text-center z-20">
            <p className="text-sm font-semibold text-amber-200">
              No se pudo iniciar la escena 3D WebGL
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Activa la aceleración por hardware en tu navegador y recarga la página.
            </p>
          </div>
        )}

        {/* High-Contrast Centered "¡Feliz 7 de Velitas!" Overlay when Angelito stops facing viewer */}
        <div
          aria-live="polite"
          className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-36 sm:pb-0 [@media(max-height:520px)]:pb-10 px-3.5 sm:px-4 text-center z-10 transition-all duration-1000 ease-out ${
            showFelizNavidad
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-4 scale-95'
          }`}
        >
            <div className="bg-[#0d111b]/95 border border-amber-300/30 rounded-2xl px-5 py-4 sm:px-10 sm:py-6 lg:px-12 lg:py-7 [@media(max-height:520px)]:px-6 [@media(max-height:520px)]:py-3 w-full max-w-[92vw] sm:max-w-xl lg:max-w-2xl">
            <div className="flex items-center justify-center gap-2.5 sm:gap-3 mb-1.5 sm:mb-2 [@media(max-height:520px)]:mb-1">
              <span className="h-px w-6 sm:w-14 bg-gradient-to-r from-transparent to-amber-300/80" />
              <span className="text-[10px] sm:text-xs font-medium text-amber-300">
                7 de Diciembre
              </span>
              <span className="h-px w-6 sm:w-14 bg-gradient-to-l from-transparent to-amber-300/80" />
            </div>
            <h2 className="font-serif italic font-bold text-2xl sm:text-5xl lg:text-6xl [@media(max-height:520px)]:text-2xl tracking-tight text-[#FFFDF5] drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)] leading-tight">
              Feliz 7 de Velitas
            </h2>
            {heroCandle && (
              <p className="mt-2 sm:mt-2.5 [@media(max-height:520px)]:mt-1 font-serif italic text-sm sm:text-xl [@media(max-height:520px)]:text-sm text-amber-200">
                Que tu luz nunca se apague, <span className="font-semibold text-amber-100">{heroCandle.name}</span>
              </p>
            )}
          </div>
        </div>

        {/* Minimal Quiet Phase Caption (Hidden once Feliz 7 de Velitas finale is on screen) */}
        {!showFelizNavidad && (
          <div className="pointer-events-none absolute top-4 left-4 sm:top-5 sm:left-6 max-w-[calc(100vw-32px)] z-10">
            <div className="bg-[#0d111b]/92 border border-white/[.10] rounded-xl px-4 py-3 sm:px-4 sm:py-3">
              <p className="text-[11px] sm:text-xs font-medium text-amber-200 leading-snug">
                {scenePhase === 'tree'
                  ? treeTurnDisplay > 0 && treeTurnDisplay <= 10
                    ? `Formando Árbol 3D · Vuelta ${treeTurnDisplay} de 10`
                    : 'Árbol de Navidad · 1.000 velitas'
                  : scenePhase === 'lighting'
                    ? 'El ángel está encendiendo el camino'
                    : 'Camino de luz · 1.000 velitas'}
              </p>
              <p className="mt-1 text-[10px] sm:text-[11px] text-slate-400 tabular-nums">
                {litCountDisplay.toLocaleString('es-CO')} de {TOTAL_CANDLES_3D.toLocaleString('es-CO')} encendidas
              </p>
            </div>
          </div>
        )}

        {/* Selected Candle Tooltip (bottom on mobile to avoid overlapping phase badge, top-right on tablet/PC) */}
        {selectedCandleInfo && (
          <div className="pointer-events-auto absolute bottom-3 left-3 right-3 sm:bottom-auto sm:left-auto sm:top-4 sm:right-4 sm:max-w-xs bg-[#0B1120]/95 border border-amber-400/40 rounded-lg px-3.5 py-2.5 z-10">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-amber-100 truncate">
                {selectedCandleInfo.name}
              </span>
              <span className="text-[11px] font-medium text-amber-300 whitespace-nowrap shrink-0">
                {selectedCandleInfo.isLit ? 'Encendida' : 'Apagada'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {getShapeOption(selectedCandleInfo.shape).label} · {getColorOption(selectedCandleInfo.color).label}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
