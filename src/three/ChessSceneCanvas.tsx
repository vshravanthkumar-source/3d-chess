import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Chess, Square } from 'chess.js';
import {
  AnimSpeed,
  BoardMaterial,
  ChessSetStyle,
  GraphicsQuality,
  LightingPreset,
  PieceColor,
  PieceType,
} from '../types/chess';
import { ChessMaterialBundle, createChessMaterialBundle } from './materials';
import {
  createChessPieceMesh,
  createSharedPieceGeometries,
} from './pieceFactory';
import {
  createContactShadowTexture,
  createCoordLabelTexture,
} from './proceduralTextures';

const TILE_SIZE = 1.0;
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

// Fixed locked camera geometry (never rotates, pans, or orbits)
const LOCKED_TARGET = new THREE.Vector3(0, 0.12, 0.05);
const LOCKED_DIR = new THREE.Vector3(0, 9.4, 8.3).normalize();
const BASE_CAM_DIST = 12.25;

// Pre-allocated math helpers (zero GC inside render loop)
const _vStart = new THREE.Vector3();
const _vEnd = new THREE.Vector3();
const _vDragHit = new THREE.Vector3();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function applyLockedCameraFraming(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number
) {
  const aspect = Math.max(0.45, width / Math.max(1, height));
  camera.aspect = width / Math.max(1, height);
  // Keep viewing angle locked along LOCKED_DIR; pull straight back along the same ray on narrow portrait screens so the full board fits cleanly inside mobile viewports
  const widthCompensation = aspect < 1.15 ? 1.15 / Math.max(aspect, 0.56) : 1.0;
  const dist = BASE_CAM_DIST * Math.min(1.95, Math.max(1.0, widthCompensation * 0.96));
  camera.position.copy(LOCKED_TARGET).addScaledVector(LOCKED_DIR, dist);
  camera.lookAt(LOCKED_TARGET);
  camera.updateProjectionMatrix();
}

function squareToWorld(square: string, out = new THREE.Vector3()): THREE.Vector3 {
  const col = square.charCodeAt(0) - 97;
  const row = Number(square[1]) - 1;
  const x = (col - 3.5) * TILE_SIZE;
  const z = (3.5 - row) * TILE_SIZE;
  return out.set(x, 0, z);
}

function worldToSquare(x: number, z: number): Square | null {
  const col = Math.round(x / TILE_SIZE + 3.5);
  const row = Math.round(3.5 - z / TILE_SIZE);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return `${FILES[col]}${row + 1}` as Square;
}

function capturedSlotWorld(
  color: PieceColor,
  index: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const col = index % 2;
  const row = Math.floor(index / 2);
  const sideX = color === 'w' ? -5.35 - col * 0.66 : 5.35 + col * 0.66;
  const z = color === 'w' ? 2.6 - row * 0.72 : -2.6 + row * 0.72;
  return out.set(sideX, -0.2, z);
}

export interface LastMoveAnimInfo {
  from: Square;
  to: Square;
  isCastle?: boolean;
  isCapture?: boolean;
  isEnPassant?: boolean;
  isPromotion?: boolean;
}

interface ActiveMoveAnimation {
  mesh: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  elapsed: number;
  delay: number;
  duration: number;
  arcHeight: number;
  targetScale: number;
  startScale: number;
  tiltDirectionX: number;
  tiltDirectionZ: number;
  isDropIn?: boolean;
  spinY?: number;
}

interface ParticleSpark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

export interface ChessSceneCanvasProps {
  fen: string;
  turn: PieceColor;
  selectedSquare: Square | null;
  legalTargets: { to: Square; isCapture: boolean }[];
  lastMove: LastMoveAnimInfo | null;
  hintMove: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  isCheckmate: boolean;
  interactive: boolean;
  boardMaterial: BoardMaterial;
  chessSet: ChessSetStyle;
  lighting: LightingPreset;
  graphicsQuality?: GraphicsQuality;
  animSpeed: AnimSpeed;
  showCoordinates: boolean;
  reducedMotion?: boolean;
  darkMode: boolean;
  boardResetTrigger: number;
  onSquareClick: (square: Square) => void;
  onDragMove?: (from: Square, to: Square) => void;
}

export const ChessSceneCanvas: React.FC<ChessSceneCanvasProps> = ({
  fen,
  turn,
  selectedSquare,
  legalTargets,
  lastMove,
  hintMove,
  checkSquare,
  isCheckmate,
  interactive,
  boardMaterial,
  chessSet,
  lighting,
  graphicsQuality = 'high',
  animSpeed,
  showCoordinates,
  reducedMotion = false,
  darkMode,
  boardResetTrigger,
  onSquareClick,
  onDragMove,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const onSquareClickRef = useRef(onSquareClick);
  onSquareClickRef.current = onSquareClick;
  const onDragMoveRef = useRef(onDragMove);
  onDragMoveRef.current = onDragMove;
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const animSpeedRef = useRef(animSpeed);
  animSpeedRef.current = animSpeed;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const selectedSqRef = useRef<Square | null>(selectedSquare);
  selectedSqRef.current = selectedSquare;
  const legalTargetsRef = useRef(legalTargets);
  legalTargetsRef.current = legalTargets;

  const ctrlRef = useRef<{
    requestRender: () => void;
    syncBoard: (
      fenStr: string,
      animateFrom?: LastMoveAnimInfo | null,
      cascadeEntrance?: boolean
    ) => void;
    syncHighlights: (
      sel: Square | null,
      targets: { to: Square; isCapture: boolean }[],
      last: LastMoveAnimInfo | null,
      hint: { from: Square; to: Square } | null,
      checkSq: Square | null,
      checkmate: boolean
    ) => void;
    updateMaterials: (bMat: BoardMaterial, setStyle: ChessSetStyle) => void;
    updateLighting: (preset: LightingPreset, isDark: boolean) => void;
    updateCoordinates: (visible: boolean) => void;
    updateGraphicsQuality: (quality: GraphicsQuality) => void;
    spawnVictoryBurst: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const initDpr =
      isSoftwareGl || graphicsQuality === 'low'
        ? 1
        : graphicsQuality === 'medium'
          ? Math.min(window.devicePixelRatio, 1.5)
          : Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(initDpr);
    renderer.shadowMap.enabled = !isSoftwareGl && graphicsQuality !== 'low';
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const initW = container.clientWidth || 800;
    const initH = container.clientHeight || 600;
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080b14);
    scene.fog = new THREE.FogExp2(0x080b14, 0.02);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Completely fixed & locked PerspectiveCamera (no OrbitControls, no rotation, no tilt, no zoom)
    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 100);
    applyLockedCameraFraming(camera, initW, initH);

    const hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x101c38, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4dc, 2.3);
    keyLight.position.set(6.5, 11.5, 6.5);
    keyLight.castShadow = !isSoftwareGl && graphicsQuality !== 'low';
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const d = 7.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4ea3f0, 1.0);
    rimLight.position.set(-7, 6, -7);
    scene.add(rimLight);

    let rectLight1: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      rectLight1 = new THREE.RectAreaLight(0xfff5e0, 2.3, 8, 3);
      rectLight1.position.set(0, 8.5, -5.5);
      rectLight1.lookAt(0, 0, 0);
      scene.add(rectLight1);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let matBundle: ChessMaterialBundle = createChessMaterialBundle(
      boardMaterial,
      chessSet,
      isSoftwareGl,
      maxAniso
    );
    const pieceGeos = createSharedPieceGeometries();

    // Royal Tabletop & Contact shadow grounding
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.78,
      metalness: 0.16,
    });
    const tableGeo = new THREE.CylinderGeometry(18, 18, 0.2, 64);
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.y = -0.56;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    const contactTex = createContactShadowTexture();
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    });
    const contactPlane = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5), contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -0.452;
    scene.add(contactPlane);

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const frameGeo = new THREE.BoxGeometry(9.2, 0.38, 9.2);
    const frameMesh = new THREE.Mesh(frameGeo, matBundle.boardFrame);
    frameMesh.position.y = -0.26;
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    boardGroup.add(frameMesh);

    const trimGeo = new THREE.BoxGeometry(8.18, 0.08, 8.18);
    const trimMesh = new THREE.Mesh(trimGeo, matBundle.boardTrim);
    trimMesh.position.y = -0.045;
    trimMesh.receiveShadow = true;
    boardGroup.add(trimMesh);

    const trayGeo = new THREE.BoxGeometry(1.65, 0.22, 6.4);
    const leftTray = new THREE.Mesh(trayGeo, matBundle.boardFrame);
    leftTray.position.set(-5.68, -0.32, 0);
    leftTray.receiveShadow = true;
    leftTray.castShadow = true;
    boardGroup.add(leftTray);

    const rightTray = new THREE.Mesh(trayGeo, matBundle.boardFrame);
    rightTray.position.set(5.68, -0.32, 0);
    rightTray.receiveShadow = true;
    rightTray.castShadow = true;
    boardGroup.add(rightTray);

    // 64 tiles + raycast pads
    const tileMeshes = new Map<Square, THREE.Mesh>();
    const tileColliders: THREE.Mesh[] = [];
    const tileGeo = new THREE.BoxGeometry(0.985, 0.14, 0.985);
    const colliderGeo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
    const colliderMat = new THREE.MeshBasicMaterial({ visible: false });

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = `${FILES[c]}${r + 1}` as Square;
        const isLight = (r + c) % 2 === 1;
        const tile = new THREE.Mesh(
          tileGeo,
          isLight ? matBundle.lightTile : matBundle.darkTile
        );
        const pos = squareToWorld(sq);
        tile.position.set(pos.x, -0.07, pos.z);
        tile.receiveShadow = true;
        tile.userData.square = sq;
        tile.userData.isLight = isLight;
        boardGroup.add(tile);
        tileMeshes.set(sq, tile);

        const pad = new THREE.Mesh(colliderGeo, colliderMat);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(pos.x, 0.002, pos.z);
        pad.layers.set(1);
        pad.userData.square = sq;
        boardGroup.add(pad);
        tileColliders.push(pad);
      }
    }

    // Perimeter coordinate labels
    const coordGroup = new THREE.Group();
    const coordTextures: THREE.Texture[] = [];
    const coordMaterials: THREE.MeshBasicMaterial[] = [];
    const coordGeo = new THREE.PlaneGeometry(0.42, 0.42);
    for (let i = 0; i < 8; i++) {
      const fTex = createCoordLabelTexture(FILES[i].toUpperCase(), '#d4af37', maxAniso);
      const rTex = createCoordLabelTexture(String(i + 1), '#d4af37', maxAniso);
      coordTextures.push(fTex, rTex);

      const fMat = new THREE.MeshBasicMaterial({
        map: fTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const rMat = new THREE.MeshBasicMaterial({
        map: rTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      coordMaterials.push(fMat, rMat);

      const fileLabel = new THREE.Mesh(coordGeo, fMat);
      fileLabel.rotation.x = -Math.PI / 2;
      fileLabel.position.set((i - 3.5) * TILE_SIZE, -0.062, 4.35);
      coordGroup.add(fileLabel);

      const rankLabel = new THREE.Mesh(coordGeo, rMat);
      rankLabel.rotation.x = -Math.PI / 2;
      rankLabel.position.set(-4.35, -0.062, (3.5 - i) * TILE_SIZE);
      coordGroup.add(rankLabel);
    }
    coordGroup.visible = showCoordinates;
    boardGroup.add(coordGroup);

    // Highlight & tactical feedback layers
    const highlightGroup = new THREE.Group();
    scene.add(highlightGroup);

    const sqOverlayGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const selectedOverlayMat = new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const selHaloGeo = new THREE.RingGeometry(0.36, 0.44, 4);
    const selHaloMat = new THREE.MeshBasicMaterial({
      color: 0xf6d365,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const lastFromMat = new THREE.MeshBasicMaterial({
      color: 0x087ccb,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const lastToMat = new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const hoverMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const checkRingGeo = new THREE.RingGeometry(0.33, 0.46, 32);
    const checkRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const selectedOverlay = new THREE.Mesh(sqOverlayGeo, selectedOverlayMat);
    selectedOverlay.rotation.x = -Math.PI / 2;
    selectedOverlay.position.y = 0.006;
    selectedOverlay.visible = false;
    highlightGroup.add(selectedOverlay);

    const selectedHalo = new THREE.Mesh(selHaloGeo, selHaloMat);
    selectedHalo.rotation.x = -Math.PI / 2;
    selectedHalo.position.y = 0.015;
    selectedHalo.visible = false;
    highlightGroup.add(selectedHalo);

    const lastFromOverlay = new THREE.Mesh(sqOverlayGeo, lastFromMat);
    lastFromOverlay.rotation.x = -Math.PI / 2;
    lastFromOverlay.position.y = 0.004;
    lastFromOverlay.visible = false;
    highlightGroup.add(lastFromOverlay);

    const lastToOverlay = new THREE.Mesh(sqOverlayGeo, lastToMat);
    lastToOverlay.rotation.x = -Math.PI / 2;
    lastToOverlay.position.y = 0.004;
    lastToOverlay.visible = false;
    highlightGroup.add(lastToOverlay);

    const hoverOverlay = new THREE.Mesh(sqOverlayGeo, hoverMat);
    hoverOverlay.rotation.x = -Math.PI / 2;
    hoverOverlay.position.y = 0.005;
    hoverOverlay.visible = false;
    highlightGroup.add(hoverOverlay);

    const checkOverlay = new THREE.Mesh(checkRingGeo, checkRingMat);
    checkOverlay.rotation.x = -Math.PI / 2;
    checkOverlay.position.y = 0.011;
    checkOverlay.visible = false;
    highlightGroup.add(checkOverlay);

    const dotGeo = new THREE.CircleGeometry(0.15, 24);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0x5ca4ff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const capRingGeo = new THREE.RingGeometry(0.31, 0.41, 28);
    const capRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const legalMarkersGroup = new THREE.Group();
    highlightGroup.add(legalMarkersGroup);

    const hintGroup = new THREE.Group();
    const hintMat = new THREE.MeshStandardMaterial({
      color: 0xf5c36c,
      emissive: 0xd4af37,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.65,
    });
    const hintOrbGeo = new THREE.SphereGeometry(0.1, 14, 12);
    const hintOrbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    let activeHintCurve: THREE.QuadraticBezierCurve3 | null = null;
    let activeHintOrb: THREE.Mesh | null = null;
    highlightGroup.add(hintGroup);

    // Pooled 3D particle sparks
    const particleGroup = new THREE.Group();
    scene.add(particleGroup);
    const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    const sparkPool: ParticleSpark[] = [];
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xd4af37 : 0x38bdf8,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      particleGroup.add(mesh);
      sparkPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.6,
        active: false,
      });
    }

    function spawnBurstAt(worldPos: THREE.Vector3, count: number, goldOnly = false) {
      if (reducedMotionRef.current) return;
      let spawned = 0;
      for (const sp of sparkPool) {
        if (sp.active) continue;
        sp.active = true;
        sp.life = 0;
        sp.maxLife = 0.55 + Math.random() * 0.35;
        sp.mesh.visible = true;
        sp.mesh.position.set(worldPos.x, 0.35, worldPos.z);
        sp.mesh.scale.setScalar(1);
        const mat = sp.mesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(
          goldOnly
            ? Math.random() > 0.35
              ? 0xd4af37
              : 0xfff1c9
            : Math.random() > 0.5
              ? 0xd4af37
              : 0x38bdf8
        );
        mat.opacity = 1;

        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 2.8;
        sp.vel.set(Math.cos(ang) * spd, 2.4 + Math.random() * 2.8, Math.sin(ang) * spd);

        spawned++;
        if (spawned >= count) break;
      }
      requestRender();
    }

    // Pooled expanding 3D VFX shockwave rings
    const vfxRingGeo = new THREE.RingGeometry(0.32, 0.48, 36);
    const vfxPool: {
      mesh: THREE.Mesh;
      life: number;
      maxLife: number;
      maxScale: number;
      active: boolean;
    }[] = [];
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xd4af37,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(vfxRingGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      highlightGroup.add(ring);
      vfxPool.push({
        mesh: ring,
        life: 0,
        maxLife: 0.65,
        maxScale: 2.4,
        active: false,
      });
    }

    function spawnVfxRing(
      worldPos: THREE.Vector3,
      colorHex: number,
      maxScale = 2.4,
      maxLife = 0.65
    ) {
      if (reducedMotionRef.current) return;
      for (const fx of vfxPool) {
        if (fx.active) continue;
        fx.active = true;
        fx.life = 0;
        fx.maxLife = maxLife;
        fx.maxScale = maxScale;
        fx.mesh.visible = true;
        fx.mesh.position.set(worldPos.x, 0.025, worldPos.z);
        fx.mesh.scale.setScalar(0.8);
        const m = fx.mesh.material as THREE.MeshBasicMaterial;
        m.color.setHex(colorHex);
        m.opacity = 0.92;
        requestRender();
        break;
      }
    }

    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);
    const activePieceMap = new Map<
      Square,
      { group: THREE.Group; type: PieceType; color: PieceColor }
    >();
    const capturedMeshes: { group: THREE.Group; color: PieceColor; type: PieceType }[] = [];
    const activeAnimations: ActiveMoveAnimation[] = [];

    let hoveredPieceSquare: Square | null = null;
    let draggingSquare: Square | null = null;
    let dragMesh: THREE.Group | null = null;
    let dragStarted = false;

    const timer = new THREE.Timer();
    timer.connect(document);
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function stepAndRender() {
      if (disposed) return;
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.08);
      const elapsed = timer.getElapsed();
      let keepAnimating = false;

      // 1. Piece movement & entrance animations
      const animatedMeshesSet = new Set<THREE.Group>();
      for (let i = activeAnimations.length - 1; i >= 0; i--) {
        const anim = activeAnimations[i];
        animatedMeshesSet.add(anim.mesh);

        if (anim.delay > 0) {
          anim.delay -= dt;
          keepAnimating = true;
          continue;
        }

        anim.elapsed += dt;
        const rawT = reducedMotionRef.current
          ? 1
          : Math.min(1, anim.elapsed / anim.duration);
        const t =
          rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        anim.mesh.position.lerpVectors(anim.start, anim.end, t);

        if (anim.isDropIn && !reducedMotionRef.current) {
          const bounce = rawT > 0.7 ? Math.sin(((rawT - 0.7) / 0.3) * Math.PI) * 0.08 : 0;
          anim.mesh.position.y += bounce;
        } else if (anim.arcHeight > 0 && !reducedMotionRef.current) {
          anim.mesh.position.y += Math.sin(rawT * Math.PI) * anim.arcHeight;
        }

        const tiltWave = reducedMotionRef.current ? 0 : Math.sin(rawT * Math.PI) * 0.14;
        anim.mesh.rotation.x = anim.tiltDirectionZ * tiltWave;
        anim.mesh.rotation.z = -anim.tiltDirectionX * tiltWave;
        if (anim.spinY && !reducedMotionRef.current) {
          anim.mesh.rotation.y = anim.spinY * (1 - t);
        }

        const sc = THREE.MathUtils.lerp(anim.startScale, anim.targetScale, t);
        anim.mesh.scale.setScalar(sc);

        if (rawT >= 1) {
          anim.mesh.position.copy(anim.end);
          anim.mesh.rotation.set(0, 0, 0);
          anim.mesh.scale.setScalar(anim.targetScale);
          if (!anim.isDropIn && anim.targetScale === 1) {
            spawnVfxRing(anim.end, 0xd4af37, 1.5, 0.36);
          }
          activeAnimations.splice(i, 1);
        } else {
          keepAnimating = true;
        }
      }

      // 2. Smooth levitation for selected piece & hover lift
      activePieceMap.forEach((entry, sq) => {
        if (animatedMeshesSet.has(entry.group) || entry.group === dragMesh) return;
        let goalY = 0;
        if (selectedSqRef.current === sq && interactiveRef.current) {
          goalY = reducedMotionRef.current ? 0.24 : 0.28 + Math.sin(elapsed * 3.6) * 0.035;
          if (!reducedMotionRef.current) keepAnimating = true;
        } else if (hoveredPieceSquare === sq && interactiveRef.current) {
          goalY = 0.09;
        }
        const curY = entry.group.position.y;
        if (Math.abs(curY - goalY) > 0.002 && !reducedMotionRef.current) {
          entry.group.position.y = THREE.MathUtils.damp(curY, goalY, 14, dt);
          keepAnimating = true;
        } else {
          entry.group.position.y = goalY;
        }
      });

      // 3. Highlight feedback
      if (selectedOverlay.visible && !reducedMotionRef.current) {
        selectedHalo.rotation.z = elapsed * 0.9;
        const sScale = 1 + Math.sin(elapsed * 4) * 0.05;
        selectedHalo.scale.setScalar(sScale);
        keepAnimating = true;
      }
      if (legalMarkersGroup.children.length > 0 && !reducedMotionRef.current) {
        const pulseScale = 1 + Math.sin(elapsed * 4.5) * 0.08;
        for (const m of legalMarkersGroup.children) {
          m.scale.setScalar(pulseScale);
        }
        keepAnimating = true;
      }
      if (checkOverlay.visible && !reducedMotionRef.current) {
        checkRingMat.opacity = 0.55 + Math.sin(elapsed * 6.5) * 0.35;
        const cScale = 1 + Math.sin(elapsed * 6.5) * 0.07;
        checkOverlay.scale.setScalar(cScale);
        keepAnimating = true;
      }
      if (activeHintCurve && activeHintOrb) {
        const u = reducedMotionRef.current ? 0.5 : (elapsed * 0.75) % 1;
        activeHintCurve.getPoint(u, _vStart);
        activeHintOrb.position.copy(_vStart);
        if (!reducedMotionRef.current) keepAnimating = true;
      }

      // 4. Particle bursts
      for (const sp of sparkPool) {
        if (!sp.active) continue;
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          sp.mesh.visible = false;
          continue;
        }
        sp.vel.y -= 7.8 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.x += 6 * dt;
        sp.mesh.rotation.y += 5 * dt;
        const rem = 1 - sp.life / sp.maxLife;
        sp.mesh.scale.setScalar(rem);
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = rem;
        keepAnimating = true;
      }

      // 4b. Expanding 3D VFX shockwave rings
      for (const fx of vfxPool) {
        if (!fx.active) continue;
        fx.life += dt;
        if (fx.life >= fx.maxLife) {
          fx.active = false;
          fx.mesh.visible = false;
          continue;
        }
        const p = fx.life / fx.maxLife;
        const ease = 1 - Math.pow(1 - p, 3);
        fx.mesh.scale.setScalar(THREE.MathUtils.lerp(0.8, fx.maxScale, ease));
        (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
        keepAnimating = true;
      }

      // Camera stays 100% locked at all times — zero rotation, zero orbit, zero pan
      renderer.render(scene, camera);

      const done = () => {
        renderBusy = false;
        if (renderDirty || keepAnimating) {
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterDraw(done);
      } else {
        done();
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        stepAndRender();
      });
    }

    function clearAllPieces() {
      activePieceMap.forEach(({ group }) => piecesGroup.remove(group));
      activePieceMap.clear();
      capturedMeshes.forEach(({ group }) => piecesGroup.remove(group));
      capturedMeshes.length = 0;
      activeAnimations.length = 0;
    }

    function computeCapturedPieces(boardChess: Chess): { w: PieceType[]; b: PieceType[] } {
      const startCounts: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
      const curW: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
      const curB: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
      const b = boardChess.board();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = b[r][c];
          if (!p) continue;
          if (p.color === 'w') curW[p.type]++;
          else curB[p.type]++;
        }
      }
      const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
      const lostW: PieceType[] = [];
      const lostB: PieceType[] = [];
      for (const t of order) {
        for (let i = 0; i < Math.max(0, startCounts[t] - curW[t]); i++) lostW.push(t);
        for (let i = 0; i < Math.max(0, startCounts[t] - curB[t]); i++) lostB.push(t);
      }
      return { w: lostW, b: lostB };
    }

    function syncBoard(
      fenStr: string,
      animateFrom?: LastMoveAnimInfo | null,
      cascadeEntrance = false
    ) {
      const chess = new Chess(fenStr);
      const board = chess.board();

      const speedMult = animSpeedRef.current === 1 ? 1.55 : animSpeedRef.current === 3 ? 0.55 : 1.0;
      const moveDuration = 0.3 * speedMult;

      let animatedMesh: THREE.Group | null = null;
      let startOverride: THREE.Vector3 | null = null;
      let capturedVictimInfo: { group: THREE.Group; color: PieceColor; type: PieceType } | null = null;
      let captureOriginSq: Square | null = null;
      let rookAnimMesh: THREE.Group | null = null;
      let rookFromSq: Square | null = null;
      let rookToSq: Square | null = null;

      if (animateFrom && !cascadeEntrance) {
        const movingEntry = activePieceMap.get(animateFrom.from);
        const destCell = chess.get(animateFrom.to);
        if (
          movingEntry &&
          destCell &&
          movingEntry.type === destCell.type &&
          movingEntry.color === destCell.color
        ) {
          animatedMesh = movingEntry.group;
          startOverride = animatedMesh.position.clone();
          activePieceMap.delete(animateFrom.from);
        }

        const victimSq: Square = animateFrom.isEnPassant
          ? (`${animateFrom.to[0]}${animateFrom.from[1]}` as Square)
          : animateFrom.to;
        const victimEntry = activePieceMap.get(victimSq);
        if (victimEntry) {
          capturedVictimInfo = victimEntry;
          captureOriginSq = victimSq;
          activePieceMap.delete(victimSq);
          squareToWorld(victimSq, _vStart);
          spawnBurstAt(_vStart, 18, false);
        }

        if (animateFrom.isPromotion) {
          squareToWorld(animateFrom.to, _vStart);
          spawnBurstAt(_vStart, 20, true);
        }

        if (animateFrom.isCastle) {
          const rank = animateFrom.to[1];
          if (animateFrom.to[0] === 'g') {
            rookFromSq = `h${rank}` as Square;
            rookToSq = `f${rank}` as Square;
          } else if (animateFrom.to[0] === 'c') {
            rookFromSq = `a${rank}` as Square;
            rookToSq = `d${rank}` as Square;
          }
          squareToWorld(animateFrom.to, _vStart);
          spawnVfxRing(_vStart, 0xd4af37, 2.5, 0.72);
          spawnBurstAt(_vStart, 14, true);
          if (rookToSq) {
            squareToWorld(rookToSq, _vEnd);
            spawnVfxRing(_vEnd, 0xd4af37, 2.1, 0.65);
          }
          if (rookFromSq) {
            const rEntry = activePieceMap.get(rookFromSq);
            if (rEntry) {
              rookAnimMesh = rEntry.group;
              activePieceMap.delete(rookFromSq);
            }
          }
        }
      }

      activePieceMap.forEach(({ group }) => {
        if (group !== animatedMesh && group !== rookAnimMesh) {
          piecesGroup.remove(group);
        }
      });
      activePieceMap.clear();

      capturedMeshes.forEach(({ group }) => {
        if (!capturedVictimInfo || group !== capturedVictimInfo.group) {
          piecesGroup.remove(group);
        }
      });
      capturedMeshes.length = 0;
      activeAnimations.length = 0;

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r][c];
          if (!p) continue;
          const sq = `${FILES[c]}${8 - r}` as Square;
          const worldPos = squareToWorld(sq);

          if (animateFrom && !cascadeEntrance && sq === animateFrom.to && animatedMesh) {
            animatedMesh.userData.square = sq;
            animatedMesh.traverse((obj) => {
              obj.userData.square = sq;
            });
            piecesGroup.add(animatedMesh);
            activePieceMap.set(sq, { group: animatedMesh, type: p.type, color: p.color });

            const startPos = startOverride ?? squareToWorld(animateFrom.from);
            const dx = worldPos.x - startPos.x;
            const dz = worldPos.z - startPos.z;
            const len = Math.max(0.01, Math.hypot(dx, dz));
            const isKnight = p.type === 'n';
            activeAnimations.push({
              mesh: animatedMesh,
              start: startPos,
              end: worldPos,
              elapsed: 0,
              delay: 0,
              duration: isKnight ? moveDuration * 1.15 : moveDuration,
              arcHeight: isKnight ? 1.25 : 0.22,
              startScale: 1,
              targetScale: 1,
              tiltDirectionX: dx / len,
              tiltDirectionZ: dz / len,
            });
          } else if (rookAnimMesh && rookFromSq && rookToSq && sq === rookToSq) {
            rookAnimMesh.userData.square = sq;
            rookAnimMesh.traverse((obj) => {
              obj.userData.square = sq;
            });
            piecesGroup.add(rookAnimMesh);
            activePieceMap.set(sq, { group: rookAnimMesh, type: p.type, color: p.color });

            const rStart = squareToWorld(rookFromSq);
            const dx = worldPos.x - rStart.x;
            activeAnimations.push({
              mesh: rookAnimMesh,
              start: rStart,
              end: worldPos,
              elapsed: 0,
              delay: 0,
              duration: moveDuration * 1.1,
              arcHeight: 0.16,
              startScale: 1,
              targetScale: 1,
              tiltDirectionX: Math.sign(dx),
              tiltDirectionZ: 0,
            });
          } else {
            const mesh = createChessPieceMesh(p.type, p.color, pieceGeos, matBundle);
            mesh.userData.square = sq;
            mesh.traverse((obj) => {
              obj.userData.square = sq;
            });
            piecesGroup.add(mesh);
            activePieceMap.set(sq, { group: mesh, type: p.type, color: p.color });

            if (cascadeEntrance && !reducedMotionRef.current) {
              const dropStart = worldPos.clone();
              dropStart.y = 1.6;
              mesh.position.copy(dropStart);
              mesh.scale.setScalar(0.01);
              activeAnimations.push({
                mesh,
                start: dropStart,
                end: worldPos,
                elapsed: 0,
                delay: (r * 0.018 + c * 0.014) * speedMult,
                duration: 0.26 * speedMult,
                arcHeight: 0,
                startScale: 0.5,
                targetScale: 1,
                tiltDirectionX: 0,
                tiltDirectionZ: 0,
                isDropIn: true,
              });
            } else if (animateFrom?.isPromotion && sq === animateFrom.to && !reducedMotionRef.current) {
              mesh.position.copy(worldPos);
              mesh.scale.setScalar(0.4);
              activeAnimations.push({
                mesh,
                start: worldPos.clone(),
                end: worldPos,
                elapsed: 0,
                delay: 0,
                duration: 0.35 * speedMult,
                arcHeight: 0.35,
                startScale: 0.4,
                targetScale: 1,
                tiltDirectionX: 0,
                tiltDirectionZ: 0,
                spinY: Math.PI * 2,
              });
            } else {
              mesh.position.copy(worldPos);
            }
          }
        }
      }

      const lost = computeCapturedPieces(chess);
      let animatedVictimPlaced = false;
      (['w', 'b'] as PieceColor[]).forEach((col) => {
        lost[col].forEach((t, idx) => {
          const slot = capturedSlotWorld(col, idx);
          if (
            capturedVictimInfo &&
            !animatedVictimPlaced &&
            captureOriginSq &&
            col === capturedVictimInfo.color &&
            t === capturedVictimInfo.type
          ) {
            capturedVictimInfo.group.traverse((obj) => {
              obj.userData.square = undefined;
            });
            piecesGroup.add(capturedVictimInfo.group);
            capturedMeshes.push({ group: capturedVictimInfo.group, color: col, type: t });
            activeAnimations.push({
              mesh: capturedVictimInfo.group,
              start: squareToWorld(captureOriginSq),
              end: slot,
              elapsed: 0,
              delay: 0,
              duration: moveDuration * 1.25,
              arcHeight: 1.55,
              startScale: 1,
              targetScale: 0.7,
              tiltDirectionX: 0,
              tiltDirectionZ: 0,
              spinY: Math.PI,
            });
            animatedVictimPlaced = true;
          } else {
            const mesh = createChessPieceMesh(t, col, pieceGeos, matBundle);
            mesh.scale.setScalar(0.7);
            mesh.position.copy(slot);
            mesh.traverse((obj) => {
              obj.userData.square = undefined;
            });
            piecesGroup.add(mesh);
            capturedMeshes.push({ group: mesh, color: col, type: t });
          }
        });
      });

      if (capturedVictimInfo && !animatedVictimPlaced) {
        piecesGroup.remove(capturedVictimInfo.group);
      }

      requestRender();
    }

    function syncHighlights(
      sel: Square | null,
      targets: { to: Square; isCapture: boolean }[],
      last: LastMoveAnimInfo | null,
      hint: { from: Square; to: Square } | null,
      checkSq: Square | null,
      checkmate: boolean
    ) {
      if (sel) {
        squareToWorld(sel, _vStart);
        selectedOverlay.position.set(_vStart.x, 0.006, _vStart.z);
        selectedOverlay.visible = true;
        selectedHalo.position.set(_vStart.x, 0.015, _vStart.z);
        selectedHalo.visible = true;
      } else {
        selectedOverlay.visible = false;
        selectedHalo.visible = false;
      }

      if (last) {
        squareToWorld(last.from, _vStart);
        lastFromOverlay.position.set(_vStart.x, 0.004, _vStart.z);
        lastFromOverlay.visible = true;
        squareToWorld(last.to, _vEnd);
        lastToOverlay.position.set(_vEnd.x, 0.004, _vEnd.z);
        lastToOverlay.visible = true;
      } else {
        lastFromOverlay.visible = false;
        lastToOverlay.visible = false;
      }

      const wasCheckVisible = checkOverlay.visible;
      if (checkSq) {
        squareToWorld(checkSq, _vStart);
        checkOverlay.position.set(_vStart.x, 0.011, _vStart.z);
        checkOverlay.visible = true;
        if (!wasCheckVisible) {
          spawnVfxRing(_vStart, checkmate ? 0xd4af37 : 0xef4444, checkmate ? 3.2 : 2.3, 0.78);
        }
        if (checkmate) {
          spawnBurstAt(_vStart, 28, true);
        }
      } else {
        checkOverlay.visible = false;
      }

      while (legalMarkersGroup.children.length > 0) {
        legalMarkersGroup.remove(legalMarkersGroup.children[0]);
      }
      for (const t of targets) {
        const pos = squareToWorld(t.to);
        const marker = new THREE.Mesh(
          t.isCapture ? capRingGeo : dotGeo,
          t.isCapture ? capRingMat : dotMat
        );
        marker.rotation.x = -Math.PI / 2;
        marker.position.set(pos.x, 0.012, pos.z);
        legalMarkersGroup.add(marker);
      }

      while (hintGroup.children.length > 0) {
        const child = hintGroup.children[0] as THREE.Mesh;
        if (child !== activeHintOrb) {
          child.geometry.dispose();
        }
        hintGroup.remove(child);
      }
      activeHintCurve = null;
      activeHintOrb = null;

      if (hint) {
        const fromPos = squareToWorld(hint.from);
        const toPos = squareToWorld(hint.to);
        const mid = new THREE.Vector3().addVectors(fromPos, toPos).multiplyScalar(0.5);
        mid.y = 1.45;
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(fromPos.x, 0.25, fromPos.z),
          mid,
          new THREE.Vector3(toPos.x, 0.25, toPos.z)
        );
        activeHintCurve = curve;
        const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.045, 8, false);
        const tubeMesh = new THREE.Mesh(tubeGeo, hintMat);
        hintGroup.add(tubeMesh);

        const tipRing = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 28), hintMat);
        tipRing.rotation.x = -Math.PI / 2;
        tipRing.position.set(toPos.x, 0.014, toPos.z);
        hintGroup.add(tipRing);

        activeHintOrb = new THREE.Mesh(hintOrbGeo, hintOrbMat);
        hintGroup.add(activeHintOrb);
      }

      requestRender();
    }

    function updateMaterials(bMat: BoardMaterial, setStyle: ChessSetStyle) {
      const nextBundle = createChessMaterialBundle(bMat, setStyle, isSoftwareGl, maxAniso);
      const oldBundle = matBundle;
      matBundle = nextBundle;

      frameMesh.material = matBundle.boardFrame;
      leftTray.material = matBundle.boardFrame;
      rightTray.material = matBundle.boardFrame;
      trimMesh.material = matBundle.boardTrim;

      tileMeshes.forEach((tile) => {
        tile.material = tile.userData.isLight ? matBundle.lightTile : matBundle.darkTile;
      });

      clearAllPieces();
      syncBoard(currentFenRef.current, null, false);
      oldBundle.dispose();
      requestRender();
    }

    function updateLighting(preset: LightingPreset, isDark: boolean) {
      if (preset === 'Royal Palace') {
        const bgHex = isDark ? 0x080b14 : 0xe9e4d8;
        scene.background = new THREE.Color(bgHex);
        scene.fog = new THREE.FogExp2(bgHex, 0.02);
        keyLight.color.setHex(0xfff1d4);
        keyLight.intensity = 2.35;
        hemiLight.color.setHex(0xdce8ff);
        hemiLight.groundColor.setHex(0x101c38);
        hemiLight.intensity = 0.9;
        rimLight.color.setHex(0x087ccb);
        rimLight.intensity = 1.05;
        tableMat.color.setHex(isDark ? 0x0b1222 : 0xd4ccbd);
      } else if (preset === 'Midnight') {
        scene.background = new THREE.Color(isDark ? 0x060912 : 0x1a2636);
        scene.fog = new THREE.FogExp2(isDark ? 0x060912 : 0x1a2636, 0.024);
        keyLight.color.setHex(0xd4e5ff);
        keyLight.intensity = 2.1;
        hemiLight.color.setHex(0x88b4f2);
        hemiLight.groundColor.setHex(0x0c1424);
        hemiLight.intensity = 0.78;
        rimLight.color.setHex(0x087ccb);
        rimLight.intensity = 1.2;
        tableMat.color.setHex(0x09101d);
      } else if (preset === 'Sunset') {
        scene.background = new THREE.Color(isDark ? 0x1a1218 : 0xdcc6bc);
        scene.fog = new THREE.FogExp2(isDark ? 0x1a1218 : 0xdcc6bc, 0.02);
        keyLight.color.setHex(0xffb478);
        keyLight.intensity = 2.35;
        hemiLight.color.setHex(0xffcf9e);
        hemiLight.groundColor.setHex(0x2a1c28);
        hemiLight.intensity = 0.85;
        rimLight.color.setHex(0xd4af37);
        rimLight.intensity = 0.95;
        tableMat.color.setHex(isDark ? 0x1f161d : 0xc9b0a6);
      } else {
        // Studio
        const bgHex = isDark ? 0x0d1522 : 0xd9e0e8;
        scene.background = new THREE.Color(bgHex);
        scene.fog = new THREE.FogExp2(bgHex, 0.02);
        keyLight.color.setHex(0xfff6ea);
        keyLight.intensity = 2.2;
        hemiLight.color.setHex(0xd4e6ff);
        hemiLight.groundColor.setHex(0x1e2b3c);
        hemiLight.intensity = 0.9;
        rimLight.color.setHex(0x5299e0);
        rimLight.intensity = 0.9;
        tableMat.color.setHex(isDark ? 0x101b2a : 0xc8d2de);
      }
      requestRender();
    }

    function updateCoordinates(visible: boolean) {
      coordGroup.visible = visible;
      requestRender();
    }

    function updateGraphicsQuality(quality: GraphicsQuality) {
      const nextDpr =
        isSoftwareGl || quality === 'low'
          ? 1
          : quality === 'medium'
            ? Math.min(window.devicePixelRatio, 1.5)
            : Math.min(window.devicePixelRatio, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.shadowMap.enabled = !isSoftwareGl && quality !== 'low';
      keyLight.castShadow = !isSoftwareGl && quality !== 'low';
      if (rectLight1) {
        rectLight1.visible = quality !== 'low';
      }
      requestRender();
    }

    const victoryTimers: number[] = [];

    function spawnVictoryBurst() {
      if (reducedMotionRef.current) return;
      spawnBurstAt(_vStart.set(0, 0.5, 0), 28, true);
      spawnVfxRing(_vStart.set(0, 0.02, 0), 0xd4af37, 4.4, 1.0);
      const offsets: [number, number, number][] = [
        [320, -2.2, -1.8],
        [620, 2.2, 1.8],
        [950, 0, 0],
      ];
      for (const [delayMs, ox, oz] of offsets) {
        const tid = window.setTimeout(() => {
          if (disposed) return;
          spawnBurstAt(_vStart.set(ox, 0.5, oz), 20, true);
          spawnVfxRing(_vStart.set(ox, 0.02, oz), 0xd4af37, 3.0, 0.8);
        }, delayMs);
        victoryTimers.push(tid);
      }
    }

    const currentFenRef = { current: fen };
    ctrlRef.current = {
      requestRender,
      syncBoard: (fenStr, anim, cascade) => {
        currentFenRef.current = fenStr;
        syncBoard(fenStr, anim, cascade);
      },
      syncHighlights,
      updateMaterials,
      updateLighting,
      updateCoordinates,
      updateGraphicsQuality,
      spawnVictoryBurst,
    };

    syncBoard(fen, null, true);
    updateLighting(lighting, darkMode);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting: Click-to-Move + Drag-and-Drop 3D Pieces ONLY (camera NEVER moves or rotates)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverRaycast = 0;

    function updatePointerNdc(clientX: number, clientY: number) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      dragStarted = false;
      draggingSquare = null;
      dragMesh = null;

      if (!interactiveRef.current || (e.pointerType === 'mouse' && e.button !== 0)) return;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(pointerNdc, camera);
      const intersects = raycaster.intersectObjects(
        [...piecesGroup.children, ...tileColliders],
        true
      );
      if (intersects.length > 0) {
        const hitSq = intersects[0].object.userData.square as Square | undefined;
        if (hitSq) {
          const entry = activePieceMap.get(hitSq);
          if (entry && entry.color === turnRef.current) {
            draggingSquare = hitSq;
            dragMesh = entry.group;
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (draggingSquare && dragMesh && interactiveRef.current) {
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (!dragStarted && dist > 6) {
          dragStarted = true;
          if (selectedSqRef.current !== draggingSquare) {
            onSquareClickRef.current(draggingSquare);
          }
        }
        if (dragStarted) {
          updatePointerNdc(e.clientX, e.clientY);
          raycaster.setFromCamera(pointerNdc, camera);
          if (raycaster.ray.intersectPlane(_dragPlane, _vDragHit)) {
            dragMesh.position.set(
              THREE.MathUtils.clamp(_vDragHit.x, -4.1, 4.1),
              0.38,
              THREE.MathUtils.clamp(_vDragHit.z, -4.1, 4.1)
            );
            const hoverSq = worldToSquare(dragMesh.position.x, dragMesh.position.z);
            if (hoverSq) {
              squareToWorld(hoverSq, _vStart);
              hoverOverlay.position.set(_vStart.x, 0.005, _vStart.z);
              hoverOverlay.visible = true;
            }
            renderer.domElement.style.cursor = 'grabbing';
            requestRender();
          }
          return;
        }
      }

      if (!interactiveRef.current) {
        hoverOverlay.visible = false;
        hoveredPieceSquare = null;
        renderer.domElement.style.cursor = 'default';
        return;
      }

      const now = performance.now();
      if (now - lastHoverRaycast < 40) return;
      lastHoverRaycast = now;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(pointerNdc, camera);
      const intersects = raycaster.intersectObjects(
        [...piecesGroup.children, ...tileColliders],
        true
      );
      if (intersects.length > 0) {
        const hitSq = intersects[0].object.userData.square as Square | undefined;
        if (hitSq) {
          squareToWorld(hitSq, _vStart);
          hoverOverlay.position.set(_vStart.x, 0.005, _vStart.z);
          hoverOverlay.visible = true;
          const entry = activePieceMap.get(hitSq);
          const nextHoverPiece =
            entry && entry.color === turnRef.current ? hitSq : null;
          if (nextHoverPiece !== hoveredPieceSquare) {
            hoveredPieceSquare = nextHoverPiece;
          }
          const isLegalDest = legalTargetsRef.current.some((t) => t.to === hitSq);
          renderer.domElement.style.cursor =
            nextHoverPiece || isLegalDest ? 'pointer' : 'default';
          requestRender();
          return;
        }
      }
      if (hoverOverlay.visible || hoveredPieceSquare) {
        hoverOverlay.visible = false;
        hoveredPieceSquare = null;
        renderer.domElement.style.cursor = 'default';
        requestRender();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragStarted && draggingSquare && dragMesh) {
        const dropSq = worldToSquare(dragMesh.position.x, dragMesh.position.z);
        const fromSq = draggingSquare;
        const isLegal =
          dropSq &&
          dropSq !== fromSq &&
          legalTargetsRef.current.some((t) => t.to === dropSq);

        if (!isLegal) {
          squareToWorld(fromSq, _vStart);
          dragMesh.position.copy(_vStart);
          requestRender();
        } else if (dropSq && onDragMoveRef.current) {
          onDragMoveRef.current(fromSq, dropSq);
        }

        draggingSquare = null;
        dragMesh = null;
        dragStarted = false;
        renderer.domElement.style.cursor = 'pointer';
        return;
      }

      draggingSquare = null;
      dragMesh = null;
      dragStarted = false;

      if (!interactiveRef.current) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 10) return;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.layers.set(1);
      raycaster.setFromCamera(pointerNdc, camera);
      const intersects = raycaster.intersectObjects(
        [...tileColliders, ...piecesGroup.children],
        true
      );
      if (intersects.length > 0) {
        const hitSq = intersects[0].object.userData.square as Square | undefined;
        if (hitSq) {
          onSquareClickRef.current(hitSq);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      applyLockedCameraFraming(camera, w, h);
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      victoryTimers.forEach((tid) => clearTimeout(tid));
      timer.dispose();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      matBundle.dispose();
      pieceGeos.dispose();
      tileGeo.dispose();
      colliderGeo.dispose();
      colliderMat.dispose();
      frameGeo.dispose();
      trimGeo.dispose();
      trayGeo.dispose();
      tableGeo.dispose();
      tableMat.dispose();
      contactTex.dispose();
      contactMat.dispose();
      coordGeo.dispose();
      coordTextures.forEach((t) => t.dispose());
      coordMaterials.forEach((m) => m.dispose());
      sqOverlayGeo.dispose();
      selectedOverlayMat.dispose();
      selHaloGeo.dispose();
      selHaloMat.dispose();
      lastFromMat.dispose();
      lastToMat.dispose();
      hoverMat.dispose();
      checkRingGeo.dispose();
      checkRingMat.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      capRingGeo.dispose();
      capRingMat.dispose();
      hintMat.dispose();
      hintOrbGeo.dispose();
      hintOrbMat.dispose();
      sparkGeo.dispose();
      sparkPool.forEach((s) => (s.mesh.material as THREE.Material).dispose());
      vfxRingGeo.dispose();
      vfxPool.forEach((fx) => (fx.mesh.material as THREE.Material).dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const prevFenRef = useRef(fen);
  const prevResetRef = useRef(boardResetTrigger);
  useEffect(() => {
    const isReset = prevResetRef.current !== boardResetTrigger;
    prevResetRef.current = boardResetTrigger;
    if (prevFenRef.current !== fen || isReset) {
      prevFenRef.current = fen;
      ctrlRef.current?.syncBoard(fen, isReset ? null : lastMove, isReset);
    }
  }, [fen, lastMove, boardResetTrigger]);

  useEffect(() => {
    ctrlRef.current?.syncHighlights(
      selectedSquare,
      legalTargets,
      lastMove,
      hintMove,
      checkSquare,
      isCheckmate
    );
  }, [selectedSquare, legalTargets, lastMove, hintMove, checkSquare, isCheckmate]);

  const prevCheckmateRef = useRef(isCheckmate);
  useEffect(() => {
    if (!prevCheckmateRef.current && isCheckmate) {
      ctrlRef.current?.spawnVictoryBurst();
    }
    prevCheckmateRef.current = isCheckmate;
  }, [isCheckmate]);

  const prevMatRef = useRef({ boardMaterial, chessSet });
  useEffect(() => {
    if (
      prevMatRef.current.boardMaterial !== boardMaterial ||
      prevMatRef.current.chessSet !== chessSet
    ) {
      prevMatRef.current = { boardMaterial, chessSet };
      ctrlRef.current?.updateMaterials(boardMaterial, chessSet);
    }
  }, [boardMaterial, chessSet]);

  useEffect(() => {
    ctrlRef.current?.updateLighting(lighting, darkMode);
  }, [lighting, darkMode]);

  useEffect(() => {
    ctrlRef.current?.updateCoordinates(showCoordinates);
  }, [showCoordinates]);

  useEffect(() => {
    ctrlRef.current?.updateGraphicsQuality(graphicsQuality);
  }, [graphicsQuality]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#080B14] text-[#F5F0E2] p-6 text-center">
          <div className="text-4xl mb-3 text-[#D4AF37]">♔</div>
          <h3 className="font-display text-lg font-semibold mb-1">
            3D Viewport Unavailable
          </h3>
          <p className="text-sm text-slate-400 max-w-sm">
            WebGL graphics context could not be initialized. Please enable hardware acceleration or reload the page.
          </p>
        </div>
      )}
    </div>
  );
};
