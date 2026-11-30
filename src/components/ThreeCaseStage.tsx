import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getCase3DModelUrl } from '../data/caseAssets';

interface ThreeCaseStageProps {
  caseId?: string;
  caseName: string;
  boxColor: string;
  emblemColor: string;
  emblemLabel: string;
  phase?: 'preview' | 'opening' | 'opened';
  isOpening?: boolean;
  wonRarityColor?: string;
  className?: string;
}

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 45, g: 55, b: 72 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function createBrushedMetalMaps(maxAniso: number): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, 512, 512);

  // Fine horizontal anisotropic brushed steel lines
  for (let i = 0; i < 1600; i++) {
    const y = Math.random() * 512;
    const x = Math.random() * 512;
    const len = 30 + Math.random() * 180;
    const shade = Math.floor(55 + Math.random() * 85);
    rCtx.strokeStyle = `rgba(${shade},${shade},${shade},0.28)`;
    rCtx.lineWidth = 0.6 + Math.random() * 1.4;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + len, y);
    rCtx.stroke();
  }

  // Micro-scratches & edge wear flecks
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const angle = (Math.random() - 0.5) * 0.7;
    const len = 8 + Math.random() * 28;
    rCtx.strokeStyle = 'rgba(205,205,205,0.22)';
    rCtx.lineWidth = 0.8;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    rCtx.stroke();
  }

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  bCtx.drawImage(rCanvas, 0, 0);

  // Machined panel seam lines on bump map
  bCtx.strokeStyle = 'rgba(20,20,20,0.65)';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(18, 18, 476, 476);
  bCtx.strokeRect(42, 42, 428, 428);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { roughnessMap, bumpMap };
}

function createBeamAlphaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  // Top of cylinder (y=0) fades smoothly to 0 alpha; bottom near lamp glows brightest
  grad.addColorStop(0.0, '#000000');
  grad.addColorStop(0.32, '#1e1e1e');
  grad.addColorStop(0.68, '#7a7a7a');
  grad.addColorStop(0.92, '#ededed');
  grad.addColorStop(1.0, '#383838');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createStonePedestalMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 512;
  cCanvas.height = 512;
  const ctx = cCanvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 260);
  grad.addColorStop(0, '#2c3340');
  grad.addColorStop(0.65, '#1d222b');
  grad.addColorStop(1, '#12151b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Basalt stone grain speckles & chiseled mineral veins
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const sz = 1 + Math.random() * 2.5;
    const lum = Math.floor(20 + Math.random() * 44);
    ctx.fillStyle = `rgba(${lum},${lum + 4},${lum + 10},0.45)`;
    ctx.fillRect(x, y, sz, sz);
  }

  ctx.strokeStyle = 'rgba(10,12,16,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    let x = Math.random() * 512;
    let y = Math.random() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 80;
      y += (Math.random() - 0.5) * 80;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(cCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createCaseHullAlbedoTexture(
  boxHex: string,
  emblemHex: string,
  emblemLabel: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich anodized metallic gradient painted in the case's exact color theme
  const baseGrad = ctx.createLinearGradient(0, 0, 1024, 512);
  baseGrad.addColorStop(0, boxHex);
  baseGrad.addColorStop(0.5, rgba(boxHex, 0.92));
  baseGrad.addColorStop(1, '#151922');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle colored radial sheen matching emblem accent
  const sheen = ctx.createRadialGradient(512, 240, 40, 512, 240, 480);
  sheen.addColorStop(0, rgba(emblemHex, 0.24));
  sheen.addColorStop(0.6, rgba(emblemHex, 0.06));
  sheen.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 1024, 512);

  // Brushed metal horizontal grain
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * 512;
    const x = Math.random() * 1024;
    const len = 40 + Math.random() * 240;
    ctx.strokeStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  // Machined outer border bevel lines
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 984, 472);
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, 968, 456);

  // Accent hazard stripe band along lower edge
  ctx.save();
  ctx.beginPath();
  ctx.rect(36, 424, 952, 24);
  ctx.clip();
  ctx.fillStyle = rgba(emblemHex, 0.22);
  ctx.fillRect(36, 424, 952, 24);
  ctx.fillStyle = rgba(emblemHex, 0.52);
  for (let x = -40; x < 1040; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 448);
    ctx.lineTo(x + 20, 448);
    ctx.lineTo(x + 44, 424);
    ctx.lineTo(x + 24, 424);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp tactical corner stencil markings
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.font = 'bold 18px JetBrains Mono, monospace';
  ctx.fillText(`SPEC // ${emblemLabel.slice(0, 12).toUpperCase()}`, 48, 64);
  ctx.textAlign = 'right';
  ctx.fillText('MIL-GRADE // CS2', 976, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createEmblemTexture(
  label: string,
  bgHex: string,
  fgHex: string,
  caseName: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#1e242e');
  grad.addColorStop(0.5, rgba(bgHex, 0.92));
  grad.addColorStop(1, '#10141b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Radial crest glow
  const glow = ctx.createRadialGradient(512, 210, 20, 512, 210, 320);
  glow.addColorStop(0, rgba(fgHex, 0.38));
  glow.addColorStop(0.6, rgba(fgHex, 0.1));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle brushed metal lines
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let y = 0; y < canvas.height; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Double metallic plate trim
  ctx.strokeStyle = rgba(fgHex, 0.5);
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 988, 476);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 30, 964, 452);

  // Corner hex bolts
  [
    [54, 54],
    [970, 54],
    [54, 458],
    [970, 458],
  ].forEach(([bx, by]) => {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - 5, by - 5);
    ctx.lineTo(bx + 5, by + 5);
    ctx.stroke();
  });

  // Geometric collection crest shield
  ctx.save();
  ctx.translate(512, 204);
  ctx.fillStyle = rgba(fgHex, 0.16);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.lineTo(116, -46);
  ctx.lineTo(92, 82);
  ctx.lineTo(0, 126);
  ctx.lineTo(-92, 82);
  ctx.lineTo(-116, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner metallic ring accent
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.lineTo(88, -34);
  ctx.lineTo(70, 64);
  ctx.lineTo(0, 98);
  ctx.lineTo(-70, 64);
  ctx.lineTo(-88, -34);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((label || caseName).slice(0, 16).toUpperCase(), 0, 2);
  ctx.restore();

  // BROWNBEAR embossed metallic nameplate
  ctx.fillStyle = '#e0533c';
  ctx.font = 'bold 54px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BROWNBEAR', 512, 422);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function ThreeCaseStage({
  caseId = '',
  caseName,
  boxColor,
  emblemColor,
  emblemLabel,
  phase,
  isOpening = false,
  wonRarityColor,
  className = '',
}: ThreeCaseStageProps) {
  const resolvedPhase: 'preview' | 'opening' | 'opened' =
    phase ?? (isOpening ? 'opened' : 'preview');

  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<'preview' | 'opening' | 'opened'>(resolvedPhase);
  const phaseStartRef = useRef<number>(performance.now());
  const rarityColorRef = useRef(wonRarityColor || emblemColor);
  const cratePropsRef = useRef({ caseId, caseName, boxColor, emblemColor, emblemLabel });
  const triggerRenderRef = useRef<(() => void) | null>(null);

  if (phaseRef.current !== resolvedPhase) {
    phaseRef.current = resolvedPhase;
    phaseStartRef.current = performance.now();
  }
  rarityColorRef.current = wonRarityColor || emblemColor;
  cratePropsRef.current = { caseId, caseName, boxColor, emblemColor, emblemLabel };

  const rebuildTextureRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildTextureRef.current?.();
  }, [caseId, boxColor, emblemColor, emblemLabel, caseName]);

  useEffect(() => {
    triggerRenderRef.current?.();
  }, [resolvedPhase, wonRarityColor]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(220, container.clientHeight);

    const scene = new THREE.Scene();

    const previewCamPos = new THREE.Vector3(2.85, 2.08, 3.85);
    const openingCamPos = new THREE.Vector3(2.15, 1.62, 2.95);
    const openedCamPos = new THREE.Vector3(2.35, 1.9, 3.25);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 50);
    camera.position.copy(previewCamPos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3-Point Studio Hangar Lighting + Cool/Warm Contrast
    const hemi = new THREE.HemisphereLight(0xbce3ff, 0x161b22, 0.96);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.55);
    keyLight.position.set(4.2, 6.8, 4.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -3.4;
    keyLight.shadow.camera.right = 3.4;
    keyLight.shadow.camera.top = 3.4;
    keyLight.shadow.camera.bottom = -3.4;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.65);
    rimLight.position.set(-4.2, 3.6, -3.8);
    scene.add(rimLight);

    const fillAccentLight = new THREE.PointLight(
      new THREE.Color(cratePropsRef.current.emblemColor),
      1.8,
      7.5
    );
    fillAccentLight.position.set(-1.9, 1.5, 2.2);
    scene.add(fillAccentLight);

    // Procedural PBR surface maps
    const metalMaps = createBrushedMetalMaps(maxAniso);
    const stoneMaps = createStonePedestalMaps(maxAniso);

    // Soft Contact Shadow Disc beneath pedestal
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(128, 128, 16, 128, 128, 124);
    grad.addColorStop(0, 'rgba(6, 9, 14, 0.85)');
    grad.addColorStop(0.58, 'rgba(6, 9, 14, 0.45)');
    grad.addColorStop(1, 'rgba(6, 9, 14, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 256, 256);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);

    const contactShadowGeo = new THREE.PlaneGeometry(4.6, 4.6);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.002;
    scene.add(contactShadow);

    // Track disposable geometries created in this scene
    const disposableGeometries: THREE.BufferGeometry[] = [contactShadowGeo];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeometries.push(g);
      return g;
    };

    // =========================================================================
    // 1. Octagonal Stone Arena Pedestal + 4 Angled Corner Floodlight Towers
    // =========================================================================
    const stageGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stoneMaps.map,
      bumpMap: stoneMaps.bumpMap,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.22,
    });
    const stoneRimMat = new THREE.MeshStandardMaterial({
      color: 0x333c4a,
      roughness: 0.36,
      metalness: 0.72,
      roughnessMap: metalMaps.roughnessMap,
    });
    const floorGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cratePropsRef.current.emblemColor),
      transparent: true,
      opacity: 0.72,
    });

    const baseGeo = trackGeo(new THREE.CylinderGeometry(2.14, 2.38, 0.22, 8));
    const stoneBase = new THREE.Mesh(baseGeo, stoneMat);
    stoneBase.position.y = 0.11;
    stoneBase.receiveShadow = true;
    stageGroup.add(stoneBase);

    const topGeo = trackGeo(new THREE.CylinderGeometry(1.88, 1.96, 0.05, 8));
    const stoneTop = new THREE.Mesh(topGeo, stoneRimMat);
    stoneTop.position.y = 0.245;
    stoneTop.receiveShadow = true;
    stageGroup.add(stoneTop);

    const ringGeo = trackGeo(new THREE.RingGeometry(1.81, 1.88, 48));
    const floorRing = new THREE.Mesh(ringGeo, floorGlowMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.273;
    stageGroup.add(floorRing);

    // Expanding impact shockwave ring for heavy crate slam
    const shockwaveGeo = trackGeo(new THREE.RingGeometry(0.95, 1.16, 48));
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cratePropsRef.current.emblemColor),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const shockwaveRing = new THREE.Mesh(shockwaveGeo, shockwaveMat);
    shockwaveRing.rotation.x = -Math.PI / 2;
    shockwaveRing.position.y = 0.276;
    stageGroup.add(shockwaveRing);

    const beamAlphaTex = createBeamAlphaTexture();

    const floodBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cratePropsRef.current.emblemColor),
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lampMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(cratePropsRef.current.emblemColor),
      emissive: new THREE.Color(cratePropsRef.current.emblemColor),
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.44, 6));
    const headGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 0.18, 8));
    const lampGeo = trackGeo(new THREE.SphereGeometry(0.068, 16, 16));
    const floodConeGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.06, 1.75, 16, 1, true));

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const px = Math.cos(angle) * 1.66;
      const pz = Math.sin(angle) * 1.66;

      const tower = new THREE.Group();
      tower.position.set(px, 0.25, pz);
      tower.lookAt(0, 0.72, 0);

      const pillar = new THREE.Mesh(pillarGeo, stoneRimMat);
      pillar.position.set(0, 0.14, 0);
      pillar.castShadow = true;

      const head = new THREE.Mesh(headGeo, stoneRimMat);
      head.rotation.x = Math.PI / 2.6;
      head.position.set(0, 0.34, 0.03);

      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(0, 0.37, 0.09);

      const cone = new THREE.Mesh(floodConeGeo, floodBeamMat);
      cone.rotation.x = Math.PI / 2.55;
      cone.position.set(0, 0.56, 0.85);

      tower.add(pillar, head, lamp, cone);
      stageGroup.add(tower);
    }
    scene.add(stageGroup);

    // =========================================================================
    // 2. Composite 4K Beveled Metallic Tactical Weapon Case (12+ Parts)
    // =========================================================================
    const crateGroup = new THREE.Group();
    const baseCrateY = 0.27;
    crateGroup.position.set(0, baseCrateY, 0);

    let hullTex = createCaseHullAlbedoTexture(
      cratePropsRef.current.boxColor,
      cratePropsRef.current.emblemColor,
      cratePropsRef.current.emblemLabel,
      maxAniso
    );
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: hullTex,
      roughness: 0.28,
      metalness: 0.78,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.016,
      clearcoat: 0.68,
      clearcoatRoughness: 0.15,
      anisotropy: 0.65,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x7b8798,
      roughness: 0.24,
      metalness: 0.9,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.012,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.96,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a437,
      roughness: 0.26,
      metalness: 0.92,
    });
    const darkRubberMat = new THREE.MeshStandardMaterial({
      color: 0x11151d,
      roughness: 0.84,
      metalness: 0.14,
    });

    // Extruded beveled lower hull (wide 1.98 x 1.28 footprint extruded up 0.66)
    const hullShape = createRoundedRectShape(1.94, 1.24, 0.14);
    const lowerHullGeo = trackGeo(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: 0.62,
        bevelEnabled: true,
        bevelThickness: 0.048,
        bevelSize: 0.048,
        bevelSegments: 3,
        curveSegments: 8,
      })
    );
    lowerHullGeo.rotateX(-Math.PI / 2);
    const lowerBody = new THREE.Mesh(lowerHullGeo, bodyMat);
    lowerBody.position.y = 0.09;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    crateGroup.add(lowerBody);

    // Vulcanized rubber protective base skirt (Extruded chamfered base)
    const skirtShape = createRoundedRectShape(2.04, 1.34, 0.16);
    const skirtGeo = trackGeo(
      new THREE.ExtrudeGeometry(skirtShape, {
        depth: 0.07,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      })
    );
    skirtGeo.rotateX(-Math.PI / 2);
    const lowerTrim = new THREE.Mesh(skirtGeo, darkRubberMat);
    lowerTrim.position.y = 0.02;
    lowerTrim.castShadow = true;
    crateGroup.add(lowerTrim);

    // Tactical horizontal structural steel armor ribs along front/back & sides
    const ribSideGeo = trackGeo(new THREE.BoxGeometry(2.08, 0.065, 0.055));
    [0.24, 0.56].forEach((ry) => {
      const frontRib = new THREE.Mesh(ribSideGeo, darkRubberMat);
      frontRib.position.set(0, ry, 0.665);
      const backRib = new THREE.Mesh(ribSideGeo, darkRubberMat);
      backRib.position.set(0, ry, -0.665);
      crateGroup.add(frontRib, backRib);
    });

    // Glowing rarity inner core + machined perimeter LED gasket
    const glowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(rarityColorRef.current),
      emissive: new THREE.Color(rarityColorRef.current),
      emissiveIntensity: 0.72,
      roughness: 0.2,
    });
    const innerCoreGeo = trackGeo(new THREE.BoxGeometry(1.82, 0.09, 1.12));
    const innerCore = new THREE.Mesh(innerCoreGeo, glowMat);
    innerCore.position.y = 0.74;
    crateGroup.add(innerCore);

    const seamShape = createRoundedRectShape(2.01, 1.31, 0.15);
    const seamGeo = trackGeo(
      new THREE.ExtrudeGeometry(seamShape, {
        depth: 0.022,
        bevelEnabled: false,
      })
    );
    seamGeo.rotateX(-Math.PI / 2);
    const seamGlow = new THREE.Mesh(seamGeo, glowMat);
    seamGlow.position.y = 0.748;
    crateGroup.add(seamGlow);

    // Volumetric Opening Light Cone inside crate
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(rarityColorRef.current),
      alphaMap: beamAlphaTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const lightBeamGeo = trackGeo(new THREE.CylinderGeometry(1.22, 0.48, 2.05, 28, 1, true));
    const lightBeam = new THREE.Mesh(lightBeamGeo, beamMat);
    lightBeam.position.set(0, 1.56, 0);
    crateGroup.add(lightBeam);

    // Floating 3D Spark Embers emitted when opening
    const particleCount = 56;
    const particleGeo = trackGeo(new THREE.BufferGeometry());
    const particlePositions = new Float32Array(particleCount * 3);
    const particleOffsets = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 1.55;
      particlePositions[i * 3 + 1] = 0.72 + Math.random() * 1.45;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 1.05;
      particleOffsets[i] = Math.random() * Math.PI * 2;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color(rarityColorRef.current),
      size: 0.072,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    crateGroup.add(particles);

    // Front brushed titanium emblem plaque + beveled steel bezel
    const plateFrameGeo = trackGeo(new THREE.BoxGeometry(1.36, 0.56, 0.048));
    const plateFrame = new THREE.Mesh(plateFrameGeo, steelMat);
    plateFrame.position.set(0, 0.42, 0.67);
    crateGroup.add(plateFrame);

    let emblemTex = createEmblemTexture(
      cratePropsRef.current.emblemLabel,
      cratePropsRef.current.boxColor,
      cratePropsRef.current.emblemColor,
      cratePropsRef.current.caseName,
      maxAniso
    );
    const emblemMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: emblemTex,
      roughness: 0.26,
      metalness: 0.48,
      roughnessMap: metalMaps.roughnessMap,
    });
    const frontPlateGeo = trackGeo(new THREE.PlaneGeometry(1.26, 0.48));
    const frontPlate = new THREE.Mesh(frontPlateGeo, emblemMat);
    frontPlate.position.set(0, 0.42, 0.696);
    crateGroup.add(frontPlate);

    // Recessed Side Carry Handles (TubeGeometry U-bars inside dark pockets)
    const pocketGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.24, 0.64));
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.05, -0.22),
      new THREE.Vector3(0.09, 0.02, -0.18),
      new THREE.Vector3(0.09, -0.02, 0.18),
      new THREE.Vector3(0, 0.05, 0.22),
    ]);
    const handleBarGeo = trackGeo(new THREE.TubeGeometry(handleCurve, 16, 0.028, 10, false));
    const leftHandleGroup = new THREE.Group();
    leftHandleGroup.position.set(-1.02, 0.42, 0);
    leftHandleGroup.rotation.y = Math.PI;
    leftHandleGroup.add(new THREE.Mesh(pocketGeo, darkRubberMat), new THREE.Mesh(handleBarGeo, steelMat));

    const rightHandleGroup = new THREE.Group();
    rightHandleGroup.position.set(1.02, 0.42, 0);
    rightHandleGroup.add(new THREE.Mesh(pocketGeo, darkRubberMat), new THREE.Mesh(handleBarGeo, steelMat));
    crateGroup.add(leftHandleGroup, rightHandleGroup);

    // Machined Steel Corner Armor Brackets + Instanced Chrome Rivet Bolts
    const cornerShape = createRoundedRectShape(0.2, 0.2, 0.04);
    const cornerGeo = trackGeo(
      new THREE.ExtrudeGeometry(cornerShape, {
        depth: 0.72,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      })
    );
    cornerGeo.rotateX(-Math.PI / 2);
    const capGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.24));

    const rivetGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 8));
    rivetGeo.rotateX(Math.PI / 2);
    const rivetInst = new THREE.InstancedMesh(rivetGeo, chromeMat, 16);
    const rDummy = new THREE.Object3D();
    let rIdx = 0;

    [
      [-0.96, -0.61],
      [0.96, -0.61],
      [-0.96, 0.61],
      [0.96, 0.61],
    ].forEach(([cx, cz]) => {
      const bumper = new THREE.Mesh(cornerGeo, steelMat);
      bumper.position.set(cx, 0.04, cz);
      bumper.castShadow = true;
      const topCap = new THREE.Mesh(capGeo, darkRubberMat);
      topCap.position.set(cx, 0.74, cz);
      crateGroup.add(bumper, topCap);

      // 4 rivets per corner bumper (2 front/back facing)
      [0.18, 0.62].forEach((ry) => {
        rDummy.position.set(cx, ry, cz + (cz > 0 ? 0.11 : -0.11));
        rDummy.rotation.set(0, 0, 0);
        rDummy.updateMatrix();
        rivetInst.setMatrixAt(rIdx++, rDummy.matrix);

        rDummy.position.set(cx + (cx > 0 ? 0.11 : -0.11), ry, cz);
        rDummy.rotation.set(0, Math.PI / 2, 0);
        rDummy.updateMatrix();
        rivetInst.setMatrixAt(rIdx++, rDummy.matrix);
      });
    });
    rivetInst.instanceMatrix.needsUpdate = true;
    crateGroup.add(rivetInst);

    // =========================================================================
    // 3. Hinged Beveled Armor Lid + Rear Hinges + Chrome Cam-Latches + Padlock
    // =========================================================================
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.76, -0.67);

    const lidShape = createRoundedRectShape(1.98, 1.28, 0.14);
    const lidGeo = trackGeo(
      new THREE.ExtrudeGeometry(lidShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.042,
        bevelSize: 0.042,
        bevelSegments: 3,
      })
    );
    lidGeo.rotateX(-Math.PI / 2);
    const lidMesh = new THREE.Mesh(lidGeo, bodyMat);
    lidMesh.position.set(0, 0.04, 0.67);
    lidMesh.castShadow = true;
    lidPivot.add(lidMesh);

    // Top brushed titanium armor deck + louver channels
    const deckShape = createRoundedRectShape(1.68, 1.0, 0.08);
    const deckGeo = trackGeo(
      new THREE.ExtrudeGeometry(deckShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2,
      })
    );
    deckGeo.rotateX(-Math.PI / 2);
    const lidBevel = new THREE.Mesh(deckGeo, steelMat);
    lidBevel.position.set(0, 0.23, 0.67);
    lidBevel.castShadow = true;
    lidPivot.add(lidBevel);

    // Louver ribs across top deck
    const louverGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.036, 0.14));
    [-0.28, 0, 0.28].forEach((lz) => {
      const louver = new THREE.Mesh(louverGeo, darkRubberMat);
      louver.position.set(0, 0.29, 0.67 + lz);
      lidPivot.add(louver);
    });

    // Rear heavy hinge barrels
    const hingeGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 12));
    hingeGeo.rotateZ(Math.PI / 2);
    [-0.64, 0, 0.64].forEach((hx) => {
      const hinge = new THREE.Mesh(hingeGeo, chromeMat);
      hinge.position.set(hx, 0, 0.02);
      lidPivot.add(hinge);
    });

    // Dual Front Chrome Cam-Latches
    const latchGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.23, 0.085));
    const latchPinGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.19, 10));
    latchPinGeo.rotateZ(Math.PI / 2);

    const makeLatch = (lx: number) => {
      const lg = new THREE.Group();
      lg.position.set(lx, 0.03, 1.36);
      const body = new THREE.Mesh(latchGeo, chromeMat);
      body.position.y = -0.08;
      const pin = new THREE.Mesh(latchPinGeo, darkRubberMat);
      pin.position.y = -0.02;
      lg.add(body, pin);
      return lg;
    };
    const latchL = makeLatch(-0.66);
    const latchR = makeLatch(0.66);
    lidPivot.add(latchL, latchR);

    // Center Brass/Steel Security Padlock hanging on front hasp
    const padlockGroup = new THREE.Group();
    padlockGroup.position.set(0.32, 0.67, 0.72);
    const shackleGeo = trackGeo(new THREE.TorusGeometry(0.052, 0.015, 10, 20, Math.PI));
    const shackle = new THREE.Mesh(shackleGeo, chromeMat);
    shackle.position.y = 0.05;
    const lockBodyGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.14, 0.058));
    const lockBody = new THREE.Mesh(lockBodyGeo, brassMat);
    lockBody.position.y = -0.02;
    padlockGroup.add(shackle, lockBody);
    crateGroup.add(padlockGroup);

    crateGroup.add(lidPivot);
    scene.add(crateGroup);

    // Optional custom .glb 3D model override configured in /src/data/caseAssets.ts
    const customGlbUrl = cratePropsRef.current.caseId
      ? getCase3DModelUrl(cratePropsRef.current.caseId)
      : null;
    if (customGlbUrl) {
      const loader = new GLTFLoader();
      loader.load(
        customGlbUrl,
        (gltf) => {
          if (disposed) return;
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const sizeVec = new THREE.Vector3();
          box.getSize(sizeVec);
          const maxDim = Math.max(sizeVec.x, sizeVec.y, sizeVec.z, 0.001);
          const normScale = 2.0 / maxDim;
          model.scale.setScalar(normScale);
          model.position.set(0, 0.02, 0);
          model.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          lowerBody.visible = false;
          lowerTrim.visible = false;
          lidPivot.visible = false;
          frontPlate.visible = false;
          plateFrame.visible = false;
          leftHandleGroup.visible = false;
          rightHandleGroup.visible = false;
          rivetInst.visible = false;
          padlockGroup.visible = false;
          crateGroup.add(model);
          requestRender();
        },
        undefined,
        () => {
          // Keep procedural PBR 3D crate on load error
        }
      );
    }

    const coreLight = new THREE.PointLight(new THREE.Color(rarityColorRef.current), 0, 8);
    coreLight.position.set(0, 1.25, 0);
    scene.add(coreLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.72, 0);
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.update();

    let userInteracted = false;
    const onControlStart = () => {
      userInteracted = true;
    };
    controls.addEventListener('start', onControlStart);

    rebuildTextureRef.current = () => {
      const { boxColor: bc, emblemColor: ec, emblemLabel: el, caseName: cn } =
        cratePropsRef.current;

      const nextHull = createCaseHullAlbedoTexture(bc, ec, el, maxAniso);
      bodyMat.map = nextHull;
      bodyMat.needsUpdate = true;
      hullTex.dispose();
      hullTex = nextHull;

      const nextTex = createEmblemTexture(el, bc, ec, cn, maxAniso);
      emblemMat.map = nextTex;
      emblemMat.needsUpdate = true;
      emblemTex.dispose();
      emblemTex = nextTex;

      fillAccentLight.color.set(ec);
      if (phaseRef.current === 'preview') {
        floorGlowMat.color.set(ec);
        lampMat.color.set(ec);
        lampMat.emissive.set(ec);
        floodBeamMat.color.set(ec);
        glowMat.color.set(ec);
        glowMat.emissive.set(ec);
      }
      requestRender();
    };

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lidAngle = 0;
    let lastTime = performance.now();
    const scratchCamTarget = new THREE.Vector3();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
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
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const curPhase = phaseRef.current;
        const elapsedPhase = (now - phaseStartRef.current) / 1000;
        const activeColor =
          curPhase === 'preview' ? cratePropsRef.current.emblemColor : rarityColorRef.current;

        // Camera cinematic framing & drop-slam trauma shake
        if (curPhase === 'opening') {
          scratchCamTarget.copy(openingCamPos);
          if (elapsedPhase > 0.24 && elapsedPhase < 0.72) {
            const impactTrauma = Math.exp(-(elapsedPhase - 0.24) * 6.5) * 0.055;
            scratchCamTarget.x += Math.sin(now * 0.08) * impactTrauma;
            scratchCamTarget.y += Math.cos(now * 0.09) * impactTrauma;
          }
          camera.position.lerp(scratchCamTarget, 1 - Math.exp(-5.4 * dt));
        } else if (curPhase === 'opened') {
          scratchCamTarget.copy(openedCamPos);
          camera.position.lerp(scratchCamTarget, 1 - Math.exp(-3.6 * dt));
        } else if (!userInteracted) {
          scratchCamTarget.copy(previewCamPos);
          camera.position.lerp(scratchCamTarget, 1 - Math.exp(-4.0 * dt));
        }

        // CASER-style heavy drop slam (0-0.28s) + impact shake (0.28s+)
        if (curPhase === 'opening') {
          if (elapsedPhase < 0.28) {
            const t = elapsedPhase / 0.28;
            const dropEase = t * t * t;
            crateGroup.position.y = baseCrateY + (1 - dropEase) * 1.35;
            crateGroup.position.x = 0;
            crateGroup.rotation.z = 0;
            crateGroup.scale.set(1, 1, 1);
            shockwaveMat.opacity = 0;
            shockwaveRing.scale.setScalar(0.6);
          } else {
            const postImpact = elapsedPhase - 0.28;
            const shakeAmp = Math.max(0.012, 0.095 * Math.exp(-postImpact * 2.2));
            const squash = Math.exp(-postImpact * 14) * 0.085;
            crateGroup.scale.set(1 + squash * 0.4, 1 - squash, 1 + squash * 0.4);
            crateGroup.position.x = Math.sin(now * 0.065) * shakeAmp;
            crateGroup.position.y =
              baseCrateY + Math.abs(Math.sin(now * 0.048)) * shakeAmp * 0.65;
            crateGroup.rotation.z = Math.cos(now * 0.055) * shakeAmp * 0.55;
            crateGroup.rotation.y = THREE.MathUtils.damp(crateGroup.rotation.y, 0.14, 5, dt);

            // Expanding floor shockwave ring across the stone arena
            const waveProgress = Math.min(1, postImpact / 0.65);
            shockwaveRing.scale.setScalar(0.85 + waveProgress * 1.45);
            shockwaveMat.color.set(activeColor);
            shockwaveMat.opacity = Math.max(0, (1 - waveProgress) * 0.85);
          }
        } else if (curPhase === 'opened') {
          crateGroup.scale.set(1, 1, 1);
          crateGroup.position.x = THREE.MathUtils.damp(crateGroup.position.x, 0, 8, dt);
          crateGroup.position.y = THREE.MathUtils.damp(crateGroup.position.y, baseCrateY, 8, dt);
          crateGroup.rotation.z = THREE.MathUtils.damp(crateGroup.rotation.z, 0, 8, dt);
          crateGroup.rotation.y = THREE.MathUtils.damp(crateGroup.rotation.y, 0.22, 4, dt);
          shockwaveMat.opacity = THREE.MathUtils.damp(shockwaveMat.opacity, 0, 8, dt);
        } else {
          crateGroup.scale.set(1, 1, 1);
          crateGroup.position.x = THREE.MathUtils.damp(crateGroup.position.x, 0, 6, dt);
          crateGroup.position.y = isSoftwareGl
            ? baseCrateY
            : baseCrateY + Math.sin(now * 0.0018) * 0.012;
          crateGroup.rotation.z = THREE.MathUtils.damp(crateGroup.rotation.z, 0, 6, dt);
          crateGroup.rotation.y = THREE.MathUtils.damp(
            crateGroup.rotation.y,
            isSoftwareGl ? 0 : Math.sin(now * 0.0008) * 0.08,
            3.5,
            dt
          );
          shockwaveMat.opacity = 0;
        }

        const targetAngle =
          curPhase === 'opened'
            ? -Math.PI * 0.48
            : curPhase === 'opening' && elapsedPhase > 0.42
            ? -0.14
            : 0;
        lidAngle = THREE.MathUtils.damp(lidAngle, targetAngle, 7.5, dt);
        lidPivot.rotation.x = lidAngle;

        const latchTilt = curPhase === 'preview' ? 0 : -0.72;
        latchL.rotation.x = THREE.MathUtils.damp(latchL.rotation.x, latchTilt, 12, dt);
        latchR.rotation.x = THREE.MathUtils.damp(latchR.rotation.x, latchTilt, 12, dt);

        padlockGroup.rotation.z =
          curPhase === 'preview'
            ? isSoftwareGl
              ? 0.04
              : Math.sin(now * 0.003) * 0.05
            : 0.45;
        padlockGroup.rotation.x = curPhase === 'preview' ? 0 : -0.35;

        const glowTarget =
          curPhase === 'opened' ? 3.8 : curPhase === 'opening' ? 2.5 : 0.72;
        glowMat.color.set(activeColor);
        glowMat.emissive.set(activeColor);
        glowMat.emissiveIntensity = THREE.MathUtils.damp(
          glowMat.emissiveIntensity,
          glowTarget,
          6,
          dt
        );

        floorGlowMat.color.set(activeColor);
        lampMat.color.set(activeColor);
        lampMat.emissive.set(activeColor);
        floodBeamMat.color.set(activeColor);
        floodBeamMat.opacity = curPhase === 'preview' ? 0.24 : 0.42;

        coreLight.color.set(activeColor);
        coreLight.intensity = THREE.MathUtils.damp(
          coreLight.intensity,
          curPhase === 'opened' ? 7.2 : curPhase === 'opening' ? 3.4 : 0.3,
          6,
          dt
        );

        beamMat.color.set(activeColor);
        beamMat.opacity = THREE.MathUtils.damp(
          beamMat.opacity,
          curPhase === 'opened' ? 0.34 : curPhase === 'opening' && elapsedPhase > 0.45 ? 0.14 : 0,
          5.5,
          dt
        );
        particleMat.color.set(activeColor);
        particleMat.opacity = THREE.MathUtils.damp(
          particleMat.opacity,
          curPhase === 'opened' ? 0.9 : curPhase === 'opening' ? 0.45 : 0,
          5.5,
          dt
        );

        if (curPhase !== 'preview') {
          const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < particleCount; i++) {
            let y = posAttr.getY(i) + dt * 0.85;
            if (y > 2.35) y = 0.76;
            posAttr.setY(i, y);
            posAttr.setX(
              i,
              posAttr.getX(i) + Math.sin(now * 0.0035 + particleOffsets[i]) * dt * 0.16
            );
          }
          posAttr.needsUpdate = true;
        }

        controls.update();
        renderer.render(scene, camera);

        const stillAnimating =
          curPhase === 'opening' ||
          curPhase === 'opened' ||
          Math.abs(lidAngle - targetAngle) > 0.01 ||
          Math.abs(beamMat.opacity) > 0.01 ||
          !isSoftwareGl;

        const done = () => {
          renderBusy = false;
          if (renderDirty || stillAnimating) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    triggerRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderBusy = false;
    };
    const onContextRestored = () => {
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    requestRender();

    const interval = window.setInterval(() => {
      if (phaseRef.current !== 'preview') requestRender();
    }, 120);

    return () => {
      disposed = true;
      triggerRenderRef.current = null;
      window.clearInterval(interval);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();

      for (const geo of disposableGeometries) {
        geo.dispose();
      }
      hullTex.dispose();
      emblemTex.dispose();
      shadowTex.dispose();
      beamAlphaTex.dispose();
      metalMaps.roughnessMap.dispose();
      metalMaps.bumpMap.dispose();
      stoneMaps.map.dispose();
      stoneMaps.bumpMap.dispose();

      particleMat.dispose();
      beamMat.dispose();
      floodBeamMat.dispose();
      lampMat.dispose();
      shockwaveMat.dispose();
      contactShadowMat.dispose();
      bodyMat.dispose();
      steelMat.dispose();
      chromeMat.dispose();
      brassMat.dispose();
      darkRubberMat.dispose();
      stoneMat.dispose();
      stoneRimMat.dispose();
      floorGlowMat.dispose();
      glowMat.dispose();
      emblemMat.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={`relative w-full h-[290px] md:h-[365px] overflow-hidden ${className}`}>
      <div
        ref={mountRef}
        data-testid="three-case-canvas"
        data-phase={resolvedPhase}
        className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing"
      />
      {resolvedPhase === 'preview' && (
        <div className="pointer-events-none absolute bottom-2.5 right-3 z-20 text-[11px] text-slate-300/90 bg-[#14181f]/90 px-2.5 py-1 rounded-[3px] border border-white/10">
          3D-модель кейса · Потяните для вращения
        </div>
      )}
    </div>
  );
}
