import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { CardTemplate, Finish, GradeRank } from '../types';
import { tcgdexImg } from '../data/catalog';
import { createEmeraldCardBackTexture } from './CardBack';

interface Props {
  card: CardTemplate;
  finish?: Finish;
  grade?: GradeRank;
  onClose: () => void;
}

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHARED_GLSL = `
precision highp float;
varying vec2 vUv;
uniform float uTime, uFoil, uScale, uDepth, uBgDepth, uSafeScale;
uniform vec2 uSafeOffset;
uniform vec3 uView;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 spectrum(float t){t=fract(t);vec3 pink=vec3(1.,.32,.62),yellow=vec3(1.,.85,.32),blue=vec3(.22,.62,1.);if(t<.35)return mix(pink,yellow,t/.35);if(t<.7)return mix(yellow,blue,(t-.35)/.35);return mix(blue,vec3(1.),(t-.7)/.3);}
vec3 overlay(vec3 b,vec3 f){return mix(2.*b*f,1.-2.*(1.-b)*(1.-f),step(vec3(.5),b));}
float inside(vec2 p){return step(0.,p.x)*step(0.,p.y)*step(p.x,1.)*step(p.y,1.);}
vec2 parallax(vec2 p,float s,float d){return (p-.5)*s+.5+uView.xy/max(abs(uView.z),.35)*d*.14;}
float wave(vec2 p){vec2 a=p+uView.xy*2.4;return .5+.5*sin((a.x*.848-a.y*.530)*6.283*.55+7.*noise(a*1.5));}
float star(vec2 p){
  vec2 q=p*105.,id=floor(q),f=fract(q);
  float first=9.,second=9.;
  for(int y=-1;y<=1;y++){
    for(int x=-1;x<=1;x++){
      vec2 g=vec2(float(x),float(y));
      vec2 o=vec2(hash(id+g),hash(id+g+43.3));
      float d=length(g+o-f);
      if(d<first){second=first;first=d;}else second=min(second,d);
    }
  }
  float edge=1.-smoothstep(.01,.035,second-first);
  float sparse=step(.90,hash(id+8.8));
  float twinkle=pow(.5+.5*sin(uTime*1.8+hash(id)*30.+uView.x*27.+uView.y*21.),6.);
  return edge*sparse*twinkle;
}
`;

const MULTI_LAYER_FRAGMENT =
  SHARED_GLSL +
  `
uniform sampler2D tSubject, tBackground, tText, tLine;
void main() {
  vec2 uv = vUv;
  vec2 su = parallax(uv, uScale, uDepth) * uSafeScale + uSafeOffset;
  vec2 bu = parallax(uv, 1.0, uBgDepth);
  vec4 sub = texture2D(tSubject, clamp(su, 0.0, 1.0));
  sub.a *= inside(su);
  vec3 bg = texture2D(tBackground, clamp(bu, 0.0, 1.0)).rgb;
  float w = wave(uv);
  vec3 foil = spectrum(w * 0.8 + noise(uv * 5.0) * 0.12);
  vec3 subject = mix(sub.rgb, overlay(sub.rgb, foil), uFoil * 0.28);
  bg = mix(bg, overlay(bg, foil), uFoil * 0.36);
  vec3 col = mix(bg, subject, sub.a);
  float sweep = pow(max(0.0, sin((uv.x * 0.83 + uv.y * 0.35 + uView.x * 1.8 + uView.y * 0.9) * 6.283)), 12.0);
  col += foil * sweep * uFoil * 0.28;
  float line = 1.0 - smoothstep(0.06, 0.25, texture2D(tLine, clamp(su, 0.0, 1.0)).r);
  col += vec3(1.0, 0.94, 0.78) * line * inside(su) * sub.a * sweep * uFoil * 0.24;
  col += vec3(0.66, 0.86, 1.0) * star(bu) * uFoil * 0.65 * (1.0 - sub.a * 0.7);
  vec4 text = texture2D(tText, uv);
  col = mix(col, text.rgb, text.a);
  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SINGLE_LAYER_FRAGMENT =
  SHARED_GLSL +
  `
uniform sampler2D tCard;
uniform float uGoldMode;
void main() {
  vec2 uv = vUv;
  vec3 base = texture2D(tCard, uv).rgb;
  float w = wave(uv);
  vec3 foil = uGoldMode > 0.5
    ? mix(vec3(0.95, 0.72, 0.22), vec3(1.0, 0.96, 0.75), w)
    : spectrum(w * 0.82 + noise(uv * 5.0) * 0.12);
  vec3 col = mix(base, overlay(base, foil), uFoil * 0.26);
  float sweep = pow(max(0.0, sin((uv.x * 0.83 + uv.y * 0.35 + uView.x * 1.8 + uView.y * 0.9) * 6.283)), 10.0);
  col += foil * sweep * uFoil * 0.30;
  col += vec3(0.76, 0.90, 1.0) * star(uv) * uFoil * 0.55;
  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const EDGE_FRAGMENT =
  SHARED_GLSL +
  `
void main() {
  vec3 col = mix(vec3(0.65, 0.44, 0.14), spectrum(wave(vUv)), 0.65 + uFoil * 0.22);
  gl_FragColor = vec4(col * 0.84 + 0.14, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const BACK_FRAGMENT =
  SHARED_GLSL +
  `
uniform sampler2D tBack;
void main() {
  vec2 uv = vUv;
  vec3 art = texture2D(tBack, uv).rgb;
  float w = wave(uv);
  vec3 foil = spectrum(w * 0.85 + noise(uv * 6.0) * 0.12);
  float sweep = pow(max(0.0, sin((uv.x * 0.78 - uv.y * 0.42 + uView.x * 1.9 + uView.y * 1.1) * 6.283)), 10.0);
  vec3 col = mix(art, overlay(art, foil), uFoil * 0.22);
  col += foil * sweep * uFoil * 0.24;
  col += vec3(0.82, 0.94, 1.0) * star(uv) * uFoil * 0.42;
  gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(2.2)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createRoundedCardMesh(
  frontMat: THREE.Material,
  backMat: THREE.Material,
  edgeMat: THREE.Material
): THREE.Group {
  const W = 5.4;
  const H = 8.1;
  const R = 0.28;
  const D = 0.16;

  const shape = new THREE.Shape();
  const x = -W / 2;
  const y = -H / 2;
  shape.moveTo(x + R, y);
  shape.lineTo(x + W - R, y);
  shape.quadraticCurveTo(x + W, y, x + W, y + R);
  shape.lineTo(x + W, y + H - R);
  shape.quadraticCurveTo(x + W, y + H, x + W - R, y + H);
  shape.lineTo(x + R, y + H);
  shape.quadraticCurveTo(x, y + H, x, y + H - R);
  shape.lineTo(x, y + R);
  shape.quadraticCurveTo(x, y, x + R, y);

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: D,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.032,
    bevelSegments: 4,
  });
  bodyGeo.translate(0, 0, -D / 2);

  const faceGeo = new THREE.ShapeGeometry(shape, 28);
  const pos = faceGeo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + W / 2) / W;
    uvs[i * 2 + 1] = (pos.getY(i) + H / 2) / H;
  }
  faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const group = new THREE.Group();
  const bodyMesh = new THREE.Mesh(bodyGeo, edgeMat);
  const frontMesh = new THREE.Mesh(faceGeo, frontMat);
  frontMesh.position.z = D / 2 + 0.034;

  const backMesh = new THREE.Mesh(faceGeo, backMat);
  backMesh.position.z = -D / 2 - 0.034;
  backMesh.rotation.y = Math.PI;

  group.add(bodyMesh, frontMesh, backMesh);
  return group;
}

export const HoloCard3DViewer: React.FC<Props> = ({ card, finish = 'normal', grade = 'NONE', onClose }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const holo = card.holoStudio;
  const isMultiLayer = Boolean(holo);

  const [foil, setFoil] = useState(
    holo?.parameters.foil ?? (card.rarity === 'UR' || card.rarity === 'SAR' ? 0.95 : 0.72)
  );
  const [scale, setScale] = useState(holo?.parameters.subjectScale ?? 1.05);
  const [depth, setDepth] = useState(holo?.parameters.subjectDepth ?? 0.42);
  const [bgDepth, setBgDepth] = useState(holo?.parameters.backgroundDepth ?? -0.25);
  const [autoMode, setAutoMode] = useState<'off' | 'float' | 'spin360'>('float');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ctrlRef = useRef<{
    uniforms?: Record<string, THREE.IUniform>;
    setAutoMode?: (m: 'off' | 'float' | 'spin360') => void;
    flip180?: () => void;
    reset?: () => void;
    savePng?: () => void;
  }>({});

  useEffect(() => {
    const u = ctrlRef.current.uniforms;
    if (!u) return;
    u.uFoil.value = foil;
    u.uScale.value = scale;
    u.uDepth.value = depth;
    u.uBgDepth.value = bgDepth;
  }, [foil, scale, depth, bgDepth]);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    let disposed = false;
    let animId = 0;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 100);
    camera.position.set(0, 0, 17.5);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0xffffff, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(720, 1000), 0.16, 0.35, 1.0));
    composer.addPass(new OutputPass());

    let root: THREE.Group | null = null;
    let curAutoMode: 'off' | 'float' | 'spin360' = 'float';
    let dragging = false;
    // Unrestricted 360-degree target Euler angles (radians)
    let targetX = 0.04;
    let targetY = -0.18;
    let targetZoom = 1;
    let rotX = targetX;
    let rotY = targetY;
    let lastPos = { x: 0, y: 0 };
    let lastTime = performance.now();
    let elapsed = 0;

    const backTex = createEmeraldCardBackTexture(
      `${holo?.edition ?? card.cardNumber} · ${card.setId}`
    );

    const uniforms: Record<string, THREE.IUniform> = {
      tBack: { value: backTex },
      uTime: { value: 0 },
      uView: { value: new THREE.Vector3(0, 0, 1) },
      uFoil: { value: foil },
      uScale: { value: scale },
      uDepth: { value: depth },
      uBgDepth: { value: bgDepth },
      uSafeScale: { value: holo?.safeArea.scale ?? 1.0 },
      uSafeOffset: { value: new THREE.Vector2(...(holo?.safeArea.offset ?? [0, 0])) },
      uGoldMode: { value: card.rarity === 'UR' ? 1.0 : 0.0 },
    };
    ctrlRef.current.uniforms = uniforms;

    const resize = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.position.z = 17.5 / targetZoom;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const loadTextures = async () => {
      try {
        let frontMat: THREE.ShaderMaterial;
        if (holo) {
          const [tSubject, tBackground, tText, tLine] = await Promise.all([
            loader.loadAsync(`${holo.basePath}/assets/subject.png`),
            loader.loadAsync(`${holo.basePath}/assets/background.png`),
            loader.loadAsync(`${holo.basePath}/assets/text.png`),
            loader.loadAsync(`${holo.basePath}/assets/lineart.png`),
          ]);
          [tSubject, tBackground, tText, tLine].forEach((t) => {
            t.colorSpace = THREE.NoColorSpace;
            t.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
          });
          uniforms.tSubject = { value: tSubject };
          uniforms.tBackground = { value: tBackground };
          uniforms.tText = { value: tText };
          uniforms.tLine = { value: tLine };
          frontMat = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: VERTEX_SHADER,
            fragmentShader: MULTI_LAYER_FRAGMENT,
            side: THREE.FrontSide,
          });
        } else {
          const tCard = await loader.loadAsync(tcgdexImg(card.image, 'high'));
          tCard.colorSpace = THREE.NoColorSpace;
          tCard.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
          uniforms.tCard = { value: tCard };
          frontMat = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: VERTEX_SHADER,
            fragmentShader: SINGLE_LAYER_FRAGMENT,
            side: THREE.FrontSide,
          });
        }

        if (disposed) return;

        const edgeMat = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: VERTEX_SHADER,
          fragmentShader: EDGE_FRAGMENT,
        });
        const backMat = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: VERTEX_SHADER,
          fragmentShader: BACK_FRAGMENT,
          side: THREE.FrontSide,
        });

        root = createRoundedCardMesh(frontMat, backMat, edgeMat);
        scene.add(root);
        resize();
        setLoading(false);

        const animate = (now: number) => {
          if (disposed) return;
          animId = requestAnimationFrame(animate);
          const dt = Math.min((now - lastTime) / 1000, 0.1) || 0;
          lastTime = now;
          elapsed += dt;

          if (!dragging) {
            if (curAutoMode === 'spin360') {
              targetY += dt * 1.15; // Smooth continuous 360° turntable revolution
              targetX = Math.sin(elapsed * 0.7) * 0.18;
            } else if (curAutoMode === 'float') {
              targetY = Math.sin(elapsed * 0.72) * 0.42;
              targetX = Math.sin(elapsed * 0.94) * 0.16;
            }
          }

          const ease = 1 - Math.exp(-dt * 10);
          rotX += (targetX - rotX) * ease;
          rotY += (targetY - rotY) * ease;
          if (root) {
            root.rotation.order = 'YXZ';
            root.rotation.set(rotX, rotY, 0);
            root.updateMatrixWorld(true);
            uniforms.uView.value
              .copy(camera.position)
              .applyMatrix4(new THREE.Matrix4().copy(root.matrixWorld).invert())
              .normalize();
          }
          uniforms.uTime.value = elapsed;
          composer.render();
        };
        animId = requestAnimationFrame(animate);
      } catch (e) {
        if (!disposed) {
          setErrorMsg(e instanceof Error ? e.message : '卡面纹理加载失败');
          setLoading(false);
        }
      }
    };

    loadTextures();

    // Unrestricted 360-degree free orbit drag on BOTH X and Y!
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      curAutoMode = 'off';
      setAutoMode('off');
      lastPos = { x: e.clientX, y: e.clientY };
      container.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastPos.x;
      const dy = e.clientY - lastPos.y;
      targetY += dx * 0.011; // Full 360° unrestricted horizontal spin!
      targetX += dy * 0.011; // Full 360° unrestricted vertical tumble!
      lastPos = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetZoom = THREE.MathUtils.clamp(targetZoom - e.deltaY * 0.001, 0.72, 1.45);
      resize();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') { curAutoMode = 'off'; setAutoMode('off'); targetY -= 0.25; }
      if (e.key === 'ArrowRight') { curAutoMode = 'off'; setAutoMode('off'); targetY += 0.25; }
      if (e.key === 'ArrowUp') { curAutoMode = 'off'; setAutoMode('off'); targetX -= 0.22; }
      if (e.key === 'ArrowDown') { curAutoMode = 'off'; setAutoMode('off'); targetX += 0.22; }
    };

    container.addEventListener('pointerdown', onDown);
    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerup', onUp);
    container.addEventListener('pointercancel', onUp);
    container.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    ctrlRef.current.setAutoMode = (m) => {
      curAutoMode = m;
      setAutoMode(m);
    };
    ctrlRef.current.flip180 = () => {
      curAutoMode = 'off';
      setAutoMode('off');
      targetY += Math.PI;
    };
    ctrlRef.current.reset = () => {
      curAutoMode = 'off';
      setAutoMode('off');
      targetX = 0.04;
      targetY = -0.18;
      targetZoom = 1;
      resize();
    };
    ctrlRef.current.savePng = () => {
      composer.render();
      const a = document.createElement('a');
      a.download = `${holo?.slug ?? card.id}-holographic.png`;
      a.href = renderer.domElement.toDataURL('image/png');
      a.click();
    };

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      ro.disconnect();
      container.removeEventListener('pointerdown', onDown);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerup', onUp);
      container.removeEventListener('pointercancel', onUp);
      container.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      backTex.dispose();
      renderer.dispose();
    };
  }, [card.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white text-neutral-950"
      style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
    >
      {/* Flat Quiet Studio Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <div className="text-[11px] font-bold tracking-[0.22em] text-neutral-500">
            HOLO CARD STUDIO · 360° FREE ORBIT {isMultiLayer ? '· 4-LAYER PARALLAX' : '· 3D FOIL'}
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <h2 className="text-xl font-extrabold tracking-tight text-neutral-950">
              {holo?.title ?? card.zhName}
            </h2>
            <span className="text-xs font-medium text-neutral-500">
              {holo?.subtitle ?? `${card.setId} · ${card.rarity}`}
              {finish !== 'normal' ? ` · ${finish.toUpperCase()}` : ''}
              {grade !== 'NONE' ? ` · GRADE ${grade}` : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-bold tracking-wider">
          <button
            onClick={() => ctrlRef.current.setAutoMode?.(autoMode === 'spin360' ? 'off' : 'spin360')}
            className={`cursor-pointer px-2.5 py-1 ${
              autoMode === 'spin360' ? 'bg-neutral-950 text-white' : 'bg-transparent text-neutral-900 hover:text-emerald-700'
            }`}
          >
            {autoMode === 'spin360' ? '360° SPINNING' : '360° SPIN'}
          </button>
          <button
            onClick={() => ctrlRef.current.setAutoMode?.(autoMode === 'float' ? 'off' : 'float')}
            className={`cursor-pointer px-2 py-1 ${
              autoMode === 'float' ? 'text-emerald-700 underline underline-offset-4' : 'text-neutral-900 hover:text-emerald-700'
            }`}
          >
            FLOAT
          </button>
          <button
            onClick={() => ctrlRef.current.flip180?.()}
            className="cursor-pointer bg-transparent px-2 py-1 text-neutral-900 hover:text-emerald-700"
          >
            FLIP 180°
          </button>
          <button
            onClick={() => ctrlRef.current.reset?.()}
            className="cursor-pointer bg-transparent px-2 py-1 text-neutral-900 hover:text-emerald-700"
          >
            RESET
          </button>
          <button
            onClick={() => ctrlRef.current.savePng?.()}
            className="cursor-pointer bg-transparent px-2 py-1 text-neutral-900 hover:text-emerald-700"
          >
            SAVE PNG
          </button>
          <button
            onClick={onClose}
            className="cursor-pointer bg-neutral-950 px-3.5 py-1.5 text-white hover:bg-neutral-800"
          >
            关闭返回
          </button>
        </div>
      </header>

      {/* Borderless White Card Stage */}
      <div className="relative flex-1 overflow-hidden">
        <div ref={stageRef} className="h-full w-full cursor-grab active:cursor-grabbing touch-none" />
        {loading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/80 text-xs font-semibold tracking-widest text-neutral-500">
            LOADING 360° HOLOGRAPHIC STAGE...
          </div>
        )}
        {errorMsg && (
          <div className="absolute inset-0 flex items-center justify-center bg-white text-sm text-rose-600">
            {errorMsg}
          </div>
        )}
        <div className="pointer-events-none absolute bottom-3 left-6 text-[11px] tracking-wider text-neutral-400">
          360° 无死角自由拖拽旋转（正反面与金属切边）· 滚轮缩放 · 方向键微调 · {holo ? holo.edition : card.cardNumber}
        </div>
      </div>

      {/* 4 Direct Material & Depth Sliders */}
      <footer className="grid grid-cols-2 gap-x-8 gap-y-3 px-6 py-4 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-[11px] font-semibold tracking-wider text-neutral-600">
          <div className="flex justify-between">
            <span>FOIL 镭射强度</span>
            <span className="font-mono text-neutral-950">{Math.round(foil * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1.4}
            step={0.02}
            value={foil}
            onChange={(e) => setFoil(Number(e.target.value))}
            className="accent-neutral-950"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold tracking-wider text-neutral-600">
          <div className="flex justify-between">
            <span>SCALE 主体缩放</span>
            <span className="font-mono text-neutral-950">{scale.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.9}
            max={1.3}
            step={0.01}
            value={scale}
            disabled={!isMultiLayer}
            onChange={(e) => setScale(Number(e.target.value))}
            className="accent-neutral-950 disabled:opacity-30"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold tracking-wider text-neutral-600">
          <div className="flex justify-between">
            <span>SUBJECT DEPTH 前景景深</span>
            <span className="font-mono text-neutral-950">{depth.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.02}
            value={depth}
            disabled={!isMultiLayer}
            onChange={(e) => setDepth(Number(e.target.value))}
            className="accent-neutral-950 disabled:opacity-30"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold tracking-wider text-neutral-600">
          <div className="flex justify-between">
            <span>BG DEPTH 背景景深</span>
            <span className="font-mono text-neutral-950">{bgDepth.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={-0.6}
            max={0.1}
            step={0.02}
            value={bgDepth}
            disabled={!isMultiLayer}
            onChange={(e) => setBgDepth(Number(e.target.value))}
            className="accent-neutral-950 disabled:opacity-30"
          />
        </label>
      </footer>
    </div>
  );
};
