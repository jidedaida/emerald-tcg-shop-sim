import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Hand, Scissors } from 'lucide-react';
import type { SetDefinition } from '../data/catalog';
import { packSfx } from '../utils/sfx';
import { CARD_BACK_IMAGE } from './CardBack';

function loadOfficialCardBackTexture(anisotropy = 8, srgb = false): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(CARD_BACK_IMAGE);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

interface Props {
  setDef: SetDefinition;
  isBox: boolean;
  packCount: number;
  hasJackpot: boolean;
  onTearComplete: () => void;
}

const PACK_W = 2.75;
const PACK_H = 4.45;
const TEAR_V = 0.84; // Normalized V coordinate (0=bottom, 1=top) of the horizontal jagged tear seam

function jaggedOffset(u: number): number {
  // Subtle crisp serrated tear tooth line
  return Math.sin(u * Math.PI * 36) * 0.011 + Math.sin(u * Math.PI * 14) * 0.004;
}

function pillowHalfThickness(u: number, v: number): number {
  // Top flange [0.89..1.0] & bottom flange [0.0..0.09] are heat-sealed flat with crimped ridges
  const crimpTop = v > 0.885 ? Math.min(1, (v - 0.885) / 0.03) : 0;
  const crimpBot = v < 0.095 ? Math.min(1, (0.095 - v) / 0.03) : 0;
  const crimp = Math.max(crimpTop, crimpBot);

  if (crimp > 0.95) {
    // Physical 3D serrated crimp ridges on foil seal
    const ridge = Math.cos(u * Math.PI * 84) * 0.014;
    return 0.018 + Math.max(0, ridge);
  }

  // Smooth inflated pillow profile in main pouch body [0.09..0.89]
  const vNorm = Math.max(0, Math.min(1, (v - 0.08) / 0.82));
  const envX = Math.pow(Math.sin(Math.PI * Math.max(0.002, Math.min(0.998, u))), 0.58);
  const envY = Math.pow(Math.sin(Math.PI * Math.max(0.002, Math.min(0.998, vNorm))), 0.52);

  // Micro foil crinkles near the corners & seams for hyper-real metallic specular reflections
  const crinkle =
    Math.sin(u * 23 + v * 19) * 0.006 +
    Math.cos(u * 41 - v * 31) * 0.0035 +
    Math.sin(u * 11 + v * 47) * 0.004;

  const baseThick = 0.022 + 0.24 * envX * envY + crinkle * (1 - crimp);
  const ridge = crimp > 0 ? Math.cos(u * Math.PI * 84) * 0.012 * crimp : 0;
  return baseThick * (1 - crimp * 0.85) + 0.016 * crimp + ridge;
}

/**
 * Builds a closed high-poly double-sided 3D Pillow Pouch slice between vMin and vMax
 * (e.g. body: [0..TEAR_V], top strip: [TEAR_V..1.0]) with ~24,000 smooth triangles total.
 */
function buildHighPolyPouchSlice(
  segU: number,
  segV: number,
  vStart: number,
  vEnd: number,
  jaggedTop: boolean,
  jaggedBottom: boolean
): { geo: THREE.BufferGeometry; restPos: Float32Array; uvData: Float32Array } {
  const cols = segU + 1;
  const rows = segV + 1;
  const sideVerts = cols * rows;
  const totalVerts = sideVerts * 2; // front sheet + back sheet stitched on left/right edges

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  for (let side = 0; side < 2; side++) {
    const sign = side === 0 ? 1 : -1;
    const baseOffset = side * sideVerts;
    for (let j = 0; j < rows; j++) {
      const ty = j / segV;
      for (let i = 0; i < cols; i++) {
        const u = i / segU;
        let v = vStart + (vEnd - vStart) * ty;
        if (jaggedTop && j === rows - 1) v += jaggedOffset(u);
        if (jaggedBottom && j === 0) v += jaggedOffset(u);

        const x = (u - 0.5) * PACK_W;
        const y = (v - 0.5) * PACK_H;
        const z = sign * pillowHalfThickness(u, v);

        const idx = baseOffset + j * cols + i;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;

        uvs[idx * 2] = side === 0 ? u : 1 - u;
        uvs[idx * 2 + 1] = v;
      }
    }
  }

  const indices: number[] = [];
  // Front triangles
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  // Back triangles (reversed winding)
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = sideVerts + j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }
  // Stitch left & right foil side seams so pack is watertight
  for (let j = 0; j < segV; j++) {
    // Left edge (i = 0)
    const fl0 = j * cols;
    const fl1 = (j + 1) * cols;
    const bl0 = sideVerts + fl0;
    const bl1 = sideVerts + fl1;
    indices.push(fl0, fl1, bl1, fl0, bl1, bl0);
    // Right edge (i = segU)
    const fr0 = j * cols + segU;
    const fr1 = (j + 1) * cols + segU;
    const br0 = sideVerts + fr0;
    const br1 = sideVerts + fr1;
    indices.push(fr0, br1, fr1, fr0, br0, br1);
  }
  // Cap outer top or bottom flange
  if (!jaggedBottom) {
    for (let i = 0; i < segU; i++) {
      const f0 = i;
      const f1 = i + 1;
      const b0 = sideVerts + i;
      const b1 = sideVerts + i + 1;
      indices.push(f0, b1, f1, f0, b0, b1);
    }
  }
  if (!jaggedTop) {
    const rowOff = segV * cols;
    for (let i = 0; i < segU; i++) {
      const f0 = rowOff + i;
      const f1 = rowOff + i + 1;
      const b0 = sideVerts + rowOff + i;
      const b1 = sideVerts + rowOff + i + 1;
      indices.push(f0, f1, b1, f0, b1, b0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return { geo, restPos: new Float32Array(positions), uvData: new Float32Array(uvs) };
}

/** Generate high-res 1024x1664 printed metallic foil booster pack texture + roughness map */
async function buildPackTextures(setDef: SetDefinition, isBox: boolean, packCount: number) {
  const W = 1024;
  const H = 1664;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const themePalettes: Record<string, [string, string, string]> = {
    emerald: ['#042f2e', '#065f46', '#fbbf24'],
    sky: ['#082f49', '#1e3a8a', '#f43f5e'],
    rose: ['#431407', '#9f1239', '#fbbf24'],
    violet: ['#2e1065', '#4c1d95', '#f59e0b'],
    indigo: ['#0f172a', '#1d4ed8', '#f43f5e'],
    fuchsia: ['#3b0764', '#a21caf', '#fde047'],
    amber: ['#1c1917', '#78350f', '#fde047'],
  };
  const [c1, c2, accent] = themePalettes[setDef.themeColor] || themePalettes.emerald;

  // Base metallic foil gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.5, c2);
  grad.addColorStop(1, '#020617');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Load cover artwork cleanly onto pack front
  if (setDef.coverImage) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = setDef.coverImage;
      });
      ctx.save();
      ctx.globalAlpha = 0.82;
      const scale = Math.max(W / img.width, (H * 0.82) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (W - dw) / 2, H * 0.09 + (H * 0.82 - dh) / 2, dw, dh);
      ctx.restore();
    } catch {
      // Fallback gracefully to metallic foil pattern if external image CORS blocks canvas
    }
  }

  // Dramatic vignette & metallic holographic light bands
  const vig = ctx.createLinearGradient(0, 0, 0, H);
  vig.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  vig.addColorStop(0.24, 'rgba(2, 6, 23, 0.22)');
  vig.addColorStop(0.62, 'rgba(2, 6, 23, 0.28)');
  vig.addColorStop(0.92, 'rgba(2, 6, 23, 0.88)');
  vig.addColorStop(1, 'rgba(2, 6, 23, 0.96)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Diagonal prismatic foil rays
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const ray = ctx.createLinearGradient(0, 200, W, 1200);
  ray.addColorStop(0, 'rgba(255,255,255,0)');
  ray.addColorStop(0.35, 'rgba(52,211,153,0.18)');
  ray.addColorStop(0.5, 'rgba(253,224,71,0.28)');
  ray.addColorStop(0.65, 'rgba(56,189,248,0.18)');
  ray.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = ray;
  ctx.fillRect(0, 160, W, H - 320);
  ctx.restore();

  // Top & Bottom Metallic Silver Crimped Flanges (corresponding to v > 0.885 & v < 0.095)
  const drawCrimpBand = (y0: number, h: number) => {
    const cg = ctx.createLinearGradient(0, y0, W, y0);
    cg.addColorStop(0, '#64748b');
    cg.addColorStop(0.22, '#e2e8f0');
    cg.addColorStop(0.48, '#94a3b8');
    cg.addColorStop(0.75, '#f8fafc');
    cg.addColorStop(1, '#475569');
    ctx.fillStyle = cg;
    ctx.fillRect(0, y0, W, h);
    for (let x = 0; x < W; x += 12) {
      ctx.fillStyle = x % 24 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.25)';
      ctx.fillRect(x, y0, 6, h);
    }
  };
  drawCrimpBand(0, Math.round(H * 0.11));
  drawCrimpBand(Math.round(H * 0.905), Math.round(H * 0.095));

  // Dotted gold tear guide line at TEAR_V (canvas y = (1 - TEAR_V) * H)
  const tearY = Math.round((1 - TEAR_V) * H);
  ctx.save();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.moveTo(0, tearY);
  ctx.lineTo(W, tearY);
  ctx.stroke();
  ctx.restore();

  // Official-feeling TCG Pack Header & Title Plaque
  ctx.textAlign = 'center';
  // Top metallic ribbon
  ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
  ctx.beginPath();
  ctx.roundRect(140, 315, W - 280, 74, 37);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = '900 32px Inter, Arial, sans-serif';
  ctx.fillText(`POKÉMON EMERALD TCG · ${setDef.id}`, W / 2, 364);

  // Bottom dramatic title lockup
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  ctx.beginPath();
  ctx.roundRect(64, 1085, W - 128, 340, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px "Microsoft YaHei", Inter, sans-serif';
  const shortTitle = setDef.name.replace(/^[A-Z]+\d?\S*\s*·\s*/, '');
  ctx.fillText(shortTitle.slice(0, 12), W / 2, 1190);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '700 30px "Microsoft YaHei", Inter, sans-serif';
  ctx.fillText(isBox ? `官方整盒装 · ${packCount} 包入（含高罕保底）` : `强化扩充包 · ${setDef.cardsPerPack} 张随机封入`, W / 2, 1265);

  // Small gold foil spec pills
  ctx.fillStyle = accent;
  ctx.font = '800 24px monospace';
  ctx.fillText(
    setDef.id.startsWith('XY') ? 'XY-MEGA SERIES · KALOS & MEGA DEX' : 'SV-EMERALD SERIES · NATIONAL DEX',
    W / 2,
    1345
  );
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.font = '600 20px monospace';
  ctx.fillText('HOLO CARD STUDIO · FOIL SEALED PACK', W / 2, 1392);

  const colorTex = new THREE.CanvasTexture(c);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 8;

  // Procedural metallic roughness + subtle crinkle bump map
  const rc = document.createElement('canvas');
  rc.width = 512;
  rc.height = 512;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#484848'; // Shiny metallic satin foil
  rctx.fillRect(0, 0, 512, 512);
  // Extra shiny mirror metal on top/bottom crimped flanges
  rctx.fillStyle = '#1c1c1c';
  rctx.fillRect(0, 0, 512, 56);
  rctx.fillRect(0, 460, 512, 52);
  // Subtle micro foil grain
  for (let i = 0; i < 2400; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const v = 45 + Math.floor(Math.random() * 55);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(rx, ry, 3, 2);
  }
  const roughTex = new THREE.CanvasTexture(rc);
  roughTex.wrapS = THREE.RepeatWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;

  return { colorTex, roughTex };
}

export const ThreeBoosterPack: React.FC<Props> = ({
  setDef,
  isBox,
  packCount,
  hasJackpot,
  onTearComplete,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [ripProgress, setRipProgress] = useState(0);
  const [bursting, setBursting] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [tearTrackStyle, setTearTrackStyle] = useState<{ topPct: number; widthPx: number }>({
    topPct: 19,
    widthPx: 240,
  });

  const ripRef = useRef(0);
  const burstingRef = useRef(false);
  const burstStartRef = useRef(0);
  const pointerTiltRef = useRef({ rx: 0.06, ry: -0.14 });
  const isRippingRef = useRef(false);
  const lastSoundStepRef = useRef(0);
  const completedRef = useRef(false);

  const triggerBurst = () => {
    if (burstingRef.current) return;
    burstingRef.current = true;
    ripRef.current = 1;
    setRipProgress(1);
    setBursting(true);
    burstStartRef.current = performance.now();
    packSfx.playPackBurst(hasJackpot);
    if (webglFailed && !completedRef.current) {
      completedRef.current = true;
      window.setTimeout(() => onTearComplete(), 220);
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let animId = 0;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 100);
    camera.position.set(0, 0.12, 9.6);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Realistic studio reflections for aluminum foil sheen!
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envTex;

    // 3-point dramatic studio lighting
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(4, 6, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(hasJackpot ? 0xfde047 : 0x34d399, 2.2);
    rimLight.position.set(-5, 3, -3);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x38bdf8, 1.8, 18);
    fillLight.position.set(-3, -2, 6);
    scene.add(fillLight);

    // Master pack root group
    const packRoot = new THREE.Group();
    scene.add(packRoot);

    // Build High-Poly 3D Pillow Pouch (96x96 body + 96x28 top tear strip = ~24,000 smooth triangles!)
    const bodySlice = buildHighPolyPouchSlice(96, 88, 0.0, TEAR_V, true, false);
    const stripSlice = buildHighPolyPouchSlice(96, 26, TEAR_V, 1.0, false, true);

    const foilMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.72,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide,
    });

    const bodyMesh = new THREE.Mesh(bodySlice.geo, foilMat);
    const stripMesh = new THREE.Mesh(stripSlice.geo, foilMat);
    packRoot.add(bodyMesh, stripMesh);

    // Inner glowing light core inside the torn slit
    const slitGlowMat = new THREE.MeshBasicMaterial({
      color: hasJackpot ? 0xfde047 : 0x34d399,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const slitGlowGeo = new THREE.PlaneGeometry(PACK_W * 0.94, 0.34);
    const slitGlowMesh = new THREE.Mesh(slitGlowGeo, slitGlowMat);
    slitGlowMesh.position.set(0, (TEAR_V - 0.5) * PACK_H, 0.04);
    packRoot.add(slitGlowMesh);

    // 3D Face-Down Card Stack tucked INSIDE the booster pack (rises out when burst triggers!)
    const cardBackTex = loadOfficialCardBackTexture(8, true);
    const innerStackGroup = new THREE.Group();
    const cardBackMat = new THREE.MeshPhysicalMaterial({
      map: cardBackTex,
      roughness: 0.28,
      metalness: 0.3,
      clearcoat: 0.6,
    });
    const cardEdgeMat = new THREE.MeshStandardMaterial({
      color: hasJackpot ? 0xfbbf24 : 0x94a3b8,
      metalness: 0.85,
      roughness: 0.2,
    });
    const stackMats = [cardEdgeMat, cardEdgeMat, cardEdgeMat, cardEdgeMat, cardBackMat, cardBackMat];
    const innerStackGeo = new THREE.BoxGeometry(2.15, 3.22, 0.055);
    const innerStackMesh = new THREE.Mesh(innerStackGeo, stackMats);
    innerStackGroup.add(innerStackMesh);
    innerStackGroup.position.set(0, -0.22, 0);
    innerStackGroup.visible = false;
    packRoot.add(innerStackGroup);

    // Real 3D Spark & Foil Burst Particle System
    const SPARK_COUNT = 72;
    const sparkPos = new Float32Array(SPARK_COUNT * 3);
    const sparkVel: THREE.Vector3[] = [];
    const sparkLife = new Float32Array(SPARK_COUNT);
    for (let i = 0; i < SPARK_COUNT; i++) {
      sparkPos[i * 3 + 2] = -99;
      sparkVel.push(new THREE.Vector3());
      sparkLife[i] = 0;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: hasJackpot ? 0xfde047 : 0x6ee7b7,
      size: 0.14,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    packRoot.add(sparkPoints);

    let nextSparkIdx = 0;
    const spawnSparks = (originX: number, originY: number, count: number, speedScale: number) => {
      for (let k = 0; k < count; k++) {
        const i = nextSparkIdx % SPARK_COUNT;
        nextSparkIdx++;
        sparkPos[i * 3] = originX + (Math.random() - 0.5) * 0.15;
        sparkPos[i * 3 + 1] = originY + (Math.random() - 0.5) * 0.08;
        sparkPos[i * 3 + 2] = 0.22 + Math.random() * 0.15;
        sparkVel[i].set(
          (Math.random() - 0.5) * 3.8 * speedScale,
          (0.8 + Math.random() * 3.6) * speedScale,
          (0.6 + Math.random() * 2.4) * speedScale
        );
        sparkLife[i] = 0.55 + Math.random() * 0.5;
      }
    };

    let loadedColorTex: THREE.CanvasTexture | null = null;
    let loadedRoughTex: THREE.CanvasTexture | null = null;

    // Load pack print texture asynchronously
    buildPackTextures(setDef, isBox, packCount).then(({ colorTex, roughTex }) => {
      if (disposed) {
        colorTex.dispose();
        roughTex.dispose();
        return;
      }
      loadedColorTex = colorTex;
      loadedRoughTex = roughTex;
      foilMat.map = colorTex;
      foilMat.roughnessMap = roughTex;
      foilMat.bumpMap = roughTex;
      foilMat.bumpScale = 0.015;
      foilMat.needsUpdate = true;
    });

    const tearWorldY = (TEAR_V - 0.5) * PACK_H;
    const leftSeamVec = new THREE.Vector3();
    const rightSeamVec = new THREE.Vector3();

    const resize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      // Project the 3D tear seam endpoints to 2D CSS coords so the drag track stays pixel-aligned
      leftSeamVec.set(-PACK_W / 2, tearWorldY, 0.2).project(camera);
      rightSeamVec.set(PACK_W / 2, tearWorldY, 0.2).project(camera);
      const topPct = ((1 - leftSeamVec.y) * 0.5) * 100 - 6;
      const widthPx = Math.max(170, Math.min(w - 24, Math.abs(rightSeamVec.x - leftSeamVec.x) * 0.5 * w * 1.12));
      setTearTrackStyle({ topPct, widthPx });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Real-time 3D Vertex Deformation for authentic aluminum foil peeling & curling!
    let lastRipSpawn = 0;
    let lastDeformedRip = -1;
    let lastDeformedBurst = -1;

    const deformTearMeshes = (rip: number, burstT: number) => {
      // 1. Deform top strip: everything to the left of rip curls upward & rolls backward in 3D!
      const sPos = stripSlice.geo.attributes.position as THREE.BufferAttribute;
      const sRest = stripSlice.restPos;
      const countS = sPos.count;

      for (let i = 0; i < countS; i++) {
        const rx = sRest[i * 3];
        const ry = sRest[i * 3 + 1];
        const rz = sRest[i * 3 + 2];
        // u in [0..1] along pack width
        const u = (rx / PACK_W) + 0.5;
        const distLeft = rip - u; // > 0 means this slice is already torn open!
        const dyFromSeam = Math.max(0, ry - tearWorldY);

        if (distLeft > 0) {
          const peel = Math.min(1.3, distLeft * 1.65);
          // Smooth spiral curl back & upward like real aluminum strip
          const curlAngle = peel * 1.45;
          const liftY = Math.sin(curlAngle) * (0.28 + peel * 0.42) + dyFromSeam * (1 - Math.cos(curlAngle) * 0.35);
          const pullX = peel * 0.32;
          const curlZ = -Math.sin(peel * 1.8) * 0.45 + Math.cos(curlAngle) * rz;
          sPos.setXYZ(i, rx + pullX, ry + liftY, rz + curlZ * 0.75);
        } else {
          // Slight tension pull right at the tear frontier
          const near = Math.exp(-Math.pow((u - rip) * 14, 2)) * rip * 0.06;
          sPos.setXYZ(i, rx, ry + near, rz + near * 0.6);
        }
      }
      sPos.needsUpdate = true;
      stripSlice.geo.computeVertexNormals();

      // 2. Deform body pouch top lip: open slightly forward/backward as tear advances!
      const bPos = bodySlice.geo.attributes.position as THREE.BufferAttribute;
      const bRest = bodySlice.restPos;
      const bUv = bodySlice.uvData;
      const countB = bPos.count;
      const sideVertsB = countB / 2;

      for (let i = 0; i < countB; i++) {
        const rx = bRest[i * 3];
        const ry = bRest[i * 3 + 1];
        const rz = bRest[i * 3 + 2];
        const u = (rx / PACK_W) + 0.5;
        const v = bUv[i * 2 + 1];
        const isFront = i < sideVertsB;

        const nearLip = Math.max(0, 1 - (TEAR_V - v) / 0.16);
        if (nearLip > 0 && u < rip + 0.06) {
          const openFactor = Math.min(1, (rip + 0.06 - u) * 3.5) * nearLip * nearLip;
          const extraBurst = burstT > 0 ? Math.min(1, burstT * 2.4) * 0.32 : 0;
          const spreadZ = (isFront ? 1 : -1) * (0.14 + extraBurst) * openFactor;
          const droopY = -0.05 * openFactor;
          bPos.setXYZ(i, rx, ry + droopY, rz + spreadZ);
        } else {
          bPos.setXYZ(i, rx, ry, rz);
        }
      }
      bPos.needsUpdate = true;
      bodySlice.geo.computeVertexNormals();
    };

    let lastTime = performance.now();
    let curRx = 0.06;
    let curRy = -0.14;
    let burstSparksFired = false;

    const animate = (now: number) => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const rip = ripRef.current;
      const isBurst = burstingRef.current;
      const burstElapsed = isBurst ? (now - burstStartRef.current) / 1000 : 0;

      // Subtle floating breath when sealed
      const floatY = isBurst ? 0 : Math.sin(now * 0.0022) * 0.08;
      const targetRx = isBurst ? 0.16 : pointerTiltRef.current.rx;
      const targetRy = isBurst ? 0 : pointerTiltRef.current.ry + Math.sin(now * 0.0014) * 0.08;
      curRx += (targetRx - curRx) * Math.min(1, dt * 7);
      curRy += (targetRy - curRy) * Math.min(1, dt * 7);

      packRoot.rotation.set(curRx, curRy, 0);
      packRoot.position.y = floatY;

      // Only recompute 22k+ vertex deformations & normals when tear progress or burst state actually changes!
      if (rip !== lastDeformedRip || (isBurst && burstElapsed !== lastDeformedBurst)) {
        lastDeformedRip = rip;
        lastDeformedBurst = burstElapsed;
        deformTearMeshes(rip, burstElapsed);
      }

      // Emit tiny metallic sparks at moving tear tip while dragging
      if (!isBurst && rip > 0.04 && rip - lastRipSpawn > 0.035) {
        lastRipSpawn = rip;
        const tipX = (rip - 0.5) * PACK_W;
        spawnSparks(tipX, tearWorldY, 4, 0.75);
      }

      // Slit glow intensity
      if (!isBurst) {
        slitGlowMesh.scale.x = Math.max(0.01, rip);
        slitGlowMesh.position.x = ((rip - 1) * PACK_W) / 2;
        slitGlowMat.opacity = rip > 0.03 ? Math.min(0.95, rip * 1.15) : 0;
      }

      // Burst choreography (0.0s -> 1.05s)
      if (isBurst) {
        if (!burstSparksFired) {
          burstSparksFired = true;
          spawnSparks(0, tearWorldY, 55, 1.5);
        }
        // Top strip tumbles flying off to top-right in real 3D space
        stripMesh.position.set(
          burstElapsed * 4.2,
          burstElapsed * 4.8 - burstElapsed * burstElapsed * 2.4,
          burstElapsed * 1.8
        );
        stripMesh.rotation.set(burstElapsed * 4.2, burstElapsed * 2.5, -burstElapsed * 5.2);

        // Volumetric slit beam flares brightly then fades
        slitGlowMesh.scale.set(1.25 + burstElapsed * 1.6, 1.2 + burstElapsed * 6.0, 1);
        slitGlowMesh.position.x = 0;
        slitGlowMat.opacity = Math.max(0, 1.0 - burstElapsed * 1.35);

        // Lower pouch tilts and drops downward
        if (burstElapsed > 0.16) {
          const d = burstElapsed - 0.16;
          bodyMesh.position.y = -d * d * 8.5;
          bodyMesh.rotation.x = d * 0.75;
        }

        // Face-down 3D card stack slides UP smoothly out of the opened pouch!
        innerStackGroup.visible = true;
        const riseT = Math.min(1, burstElapsed / 0.68);
        const easeOut = 1 - Math.pow(1 - riseT, 3);
        innerStackGroup.position.y = -0.35 + easeOut * 0.65;
        innerStackGroup.position.z = easeOut * 1.25;
        innerStackGroup.scale.setScalar(0.88 + easeOut * 0.18);

        if (burstElapsed >= 0.98 && !completedRef.current) {
          completedRef.current = true;
          onTearComplete();
        }
      }

      // Advance 3D spark particles
      const spAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < SPARK_COUNT; i++) {
        if (sparkLife[i] > 0) {
          sparkLife[i] -= dt;
          sparkVel[i].y -= 4.2 * dt; // gravity
          sparkPos[i * 3] += sparkVel[i].x * dt;
          sparkPos[i * 3 + 1] += sparkVel[i].y * dt;
          sparkPos[i * 3 + 2] += sparkVel[i].z * dt;
          if (sparkLife[i] <= 0) {
            sparkPos[i * 3 + 2] = -99;
          }
        }
      }
      spAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      ro.disconnect();
      pmrem.dispose();
      envTex.dispose();
      loadedColorTex?.dispose();
      loadedRoughTex?.dispose();
      cardBackTex.dispose();
      bodySlice.geo.dispose();
      stripSlice.geo.dispose();
      slitGlowGeo.dispose();
      innerStackGeo.dispose();
      sparkGeo.dispose();
      foilMat.dispose();
      slitGlowMat.dispose();
      cardBackMat.dispose();
      cardEdgeMat.dispose();
      sparkMat.dispose();
      renderer.dispose();
    };
  }, [setDef.id, isBox, packCount, hasJackpot]);

  // Pointer handlers on the overlaid top tear zone
  const updateRip = (clientX: number, rect: DOMRect) => {
    if (burstingRef.current) return;
    const raw = (clientX - rect.left) / rect.width;
    const next = Math.max(ripRef.current, Math.max(0, Math.min(1, raw)));
    ripRef.current = next;
    setRipProgress(next);

    const step = Math.floor(next * 15);
    if (step > lastSoundStepRef.current) {
      lastSoundStepRef.current = step;
      packSfx.playTearTick(next);
    }
    if (next >= 0.75) {
      triggerBurst();
    }
  };

  return (
    <div
      className="relative flex flex-1 flex-col items-center justify-center overflow-hidden py-4 px-4 select-none"
      onMouseMove={(e) => {
        if (isRippingRef.current || burstingRef.current) return;
        const r = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        pointerTiltRef.current = { rx: ny * 0.24, ry: nx * 0.36 };
      }}
    >
      {/* 3D WebGL Canvas Stage (or graceful 2D fallback when WebGL is disabled) */}
      <div className="relative h-[440px] w-full max-w-[460px] flex items-center justify-center">
        {webglFailed ? (
          <div className="flex flex-col items-center gap-4">
            <div
              onClick={triggerBurst}
              className="relative flex h-[360px] w-[235px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border-2 border-amber-300/70 bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 p-4 shadow-2xl transition hover:scale-105"
            >
              {setDef.coverImage && (
                <img
                  src={setDef.coverImage}
                  alt={setDef.name}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                />
              )}
              <div className="relative z-10 rounded-full bg-slate-950/80 px-3 py-1 text-center text-[10px] font-black text-amber-300 border border-amber-400/50">
                {setDef.id} · 2D 铝箔卡包
              </div>
              <div className="relative z-10 rounded-xl bg-slate-950/85 p-3 text-center border border-emerald-400/40">
                <div className="text-sm font-black text-white">{setDef.name}</div>
                <div className="mt-1 text-[11px] font-bold text-emerald-300">点击直接撕开封口 →</div>
              </div>
            </div>
          </div>
        ) : (
          <div ref={mountRef} className="h-full w-full" />
        )}

        {/* Invisible ergonomic swipe-to-tear track aligned precisely to the 3D pack's top jagged tear seam */}
        {!bursting && !webglFailed && (
          <div
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              isRippingRef.current = true;
              updateRip(e.clientX, e.currentTarget.getBoundingClientRect());
            }}
            onPointerMove={(e) => {
              if (!isRippingRef.current) return;
              updateRip(e.clientX, e.currentTarget.getBoundingClientRect());
            }}
            onPointerUp={() => {
              isRippingRef.current = false;
            }}
            onPointerCancel={() => {
              isRippingRef.current = false;
            }}
            className="absolute left-1/2 z-20 flex h-14 -translate-x-1/2 cursor-ew-resize items-center touch-none"
            style={{ top: `${tearTrackStyle.topPct}%`, width: `${tearTrackStyle.widthPx}px` }}
          >
            {/* Glowing Scissor Pull Ring riding right on the 3D tear tip */}
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-amber-300 to-emerald-400 text-slate-950 shadow-[0_0_22px_rgba(251,191,36,0.95)] ${
                ripProgress === 0 ? 'animate-swipe-hint' : ''
              }`}
              style={{ left: `${ripProgress * 100}%` }}
            >
              <Scissors className="h-4 w-4" />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tear Progress & Accessibility Hint */}
      {!bursting ? (
        <div className="mt-1 flex flex-col items-center gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
            <Hand className="h-3.5 w-3.5" />
            按住 3D 铝箔卡包顶部虚线，从左向右划过 75% 撕开封口（{Math.round(ripProgress * 100)}%）
          </div>
          <div className="h-1.5 w-64 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-amber-300 to-pink-400 transition-all duration-75"
              style={{ width: `${Math.min(100, (ripProgress / 0.75) * 100)}%` }}
            />
          </div>
          <button
            onClick={triggerBurst}
            className="cursor-pointer text-[11px] text-slate-500 underline hover:text-slate-300"
          >
            或者点此快捷划开
          </button>
        </div>
      ) : (
        <div className="mt-2 text-xs font-black tracking-widest text-emerald-300 animate-pulse">
          ✨ 铝箔破封！背面卡堆顶出中...
        </div>
      )}
    </div>
  );
};
