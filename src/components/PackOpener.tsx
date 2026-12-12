import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Zap, Eye, Coins, Check, Volume2, VolumeX, Scissors, Hand } from 'lucide-react';
import type { MarketEvent, OwnedCard, Rarity, SetId } from '../types';
import { CATALOG, SET_DEFINITIONS } from '../data/catalog';
import {
  getBulkSellPrice,
  getCardMarketPrice,
  PackResult,
  RARITY_ORDER,
} from '../engine/economy';
import { packSfx } from '../utils/sfx';
import { CardTile } from './CardTile';

interface Props {
  setId: SetId;
  packs: PackResult[];
  activeEvent: MarketEvent;
  fastMode?: boolean;
  onInspect3D: (card: OwnedCard) => void;
  onFinish: (keepCards: OwnedCard[], bulkSoldCash: number) => void;
}

interface BurstParticle {
  id: number;
  tx: string;
  ty: string;
  rot: string;
  size: number;
  color: string;
  delay: number;
}

const JAGGED_TOP_EDGE =
  'M0,12 L14,4 L28,13 L42,5 L58,14 L72,4 L88,12 L104,3 L120,13 L136,5 L152,14 L168,4 L184,12 L200,4 L216,13 L232,5 L248,13 L262,6 L276,12';

function getEdgePeekStyle(rarity: Rarity, isMasterBall: boolean): { bar: string; glow: string; hint: string } | null {
  if (rarity === 'UR') {
    return {
      bar: 'from-amber-200 via-yellow-400 to-amber-500',
      glow: 'shadow-[0_0_24px_rgba(251,191,36,0.95)]',
      hint: '✨ 底层透出耀眼黑金 UR 秘稀边纹！',
    };
  }
  if (rarity === 'SAR') {
    return {
      bar: 'from-pink-500 via-amber-300 via-emerald-300 to-cyan-400',
      glow: 'shadow-[0_0_24px_rgba(244,114,182,0.9)]',
      hint: '🌈 底层闪现彩虹碎钻 SAR 殿堂边框！',
    };
  }
  if (rarity === 'SSR' || rarity === 'SR') {
    return {
      bar: 'from-purple-500 via-fuchsia-400 to-indigo-400',
      glow: 'shadow-[0_0_18px_rgba(192,132,252,0.85)]',
      hint: '⚡ 底层出现全图浮雕 SR 闪边！',
    };
  }
  if (isMasterBall) {
    return {
      bar: 'from-fuchsia-500 via-purple-400 to-pink-400',
      glow: 'shadow-[0_0_20px_rgba(217,70,239,0.9)]',
      hint: '🟣 底层透出紫色大师球全息闪光！',
    };
  }
  if (rarity === 'AR' || rarity === 'S') {
    return {
      bar: 'from-teal-300 via-emerald-400 to-cyan-300',
      glow: 'shadow-[0_0_16px_rgba(45,212,191,0.8)]',
      hint: '🎨 底层隐约可见无框全图插画边！',
    };
  }
  if (rarity === 'ACE') {
    return {
      bar: 'from-pink-500 via-rose-400 to-pink-600',
      glow: 'shadow-[0_0_18px_rgba(236,72,153,0.85)]',
      hint: '💗 底层露出标志性桃红色 ACE 边框！',
    };
  }
  if (rarity === 'RR') {
    return {
      bar: 'from-indigo-400 via-sky-300 to-indigo-500',
      glow: 'shadow-[0_0_14px_rgba(99,102,241,0.75)]',
      hint: '💠 底层闪过银亮星光 ex 边！',
    };
  }
  return null;
}

function makeBurstParticles(count: number, palette: string[]): BurstParticle[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const dist = 90 + Math.random() * 170;
    return {
      id: i,
      tx: `${Math.round(Math.cos(angle) * dist)}px`,
      ty: `${Math.round(Math.sin(angle) * dist - 45)}px`,
      rot: `${Math.round((Math.random() - 0.5) * 320)}deg`,
      size: 5 + Math.round(Math.random() * 8),
      color: palette[i % palette.length],
      delay: Math.random() * 0.12,
    };
  });
}

export const PackOpener: React.FC<Props> = ({
  setId,
  packs,
  activeEvent,
  fastMode = false,
  onInspect3D,
  onFinish,
}) => {
  const isBox = packs.length > 1;
  const setDef = SET_DEFINITIONS.find((s) => s.id === setId)!;

  // Stages: sealed (drag-to-rip) -> bursting (strip flies + beam + cards rise) -> revealing (swipe card stack) -> summary
  const [stage, setStage] = useState<'sealed' | 'bursting' | 'revealing' | 'summary'>(
    isBox && fastMode ? 'summary' : 'sealed'
  );
  const [muted, setMuted] = useState(packSfx.muted);

  // Rip interaction state (0..1)
  const [ripProgress, setRipProgress] = useState(0);
  const [isRipping, setIsRipping] = useState(false);
  const ripTrackRef = useRef<HTMLDivElement>(null);
  const lastSoundStepRef = useRef(0);
  const ripTriggeredRef = useRef(false);

  // Pack subtle hover tilt
  const [packTilt, setPackTilt] = useState({ rx: 0, ry: 0 });

  // Swipe card stack state (pokemonpacks style)
  const [cardIdx, setCardIdx] = useState(0);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const [flyOut, setFlyOut] = useState<{ x: number; y: number; rot: number } | null>(null);
  const [revealShake, setRevealShake] = useState(false);
  const [hitBurstKey, setHitBurstKey] = useState(0);
  const dragStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const allCards = useMemo(() => packs.flatMap((p) => p.cards), [packs]);
  const hasGodPack = useMemo(() => packs.some((p) => p.isGodPack), [packs]);

  const singlePack = packs[0];
  const currentCard = singlePack?.cards[cardIdx];
  const currentTpl = currentCard ? CATALOG.byId[currentCard.templateId] : null;
  const nextCard = singlePack?.cards[cardIdx + 1];
  const nextTpl = nextCard ? CATALOG.byId[nextCard.templateId] : null;
  const peek = nextCard && nextTpl ? getEdgePeekStyle(nextTpl.rarity, nextCard.finish === 'masterball') : null;

  const packHasJackpot = useMemo(() => {
    return allCards.some((c) => {
      const t = CATALOG.byId[c.templateId];
      return t && (t.rarity === 'SAR' || t.rarity === 'UR' || t.rarity === 'SSR');
    });
  }, [allCards]);

  const burstParticles = useMemo(
    () =>
      makeBurstParticles(
        34,
        packHasJackpot || hasGodPack
          ? ['#fde047', '#f472b6', '#38bdf8', '#34d399', '#ffffff', '#fbbf24']
          : ['#34d399', '#6ee7b7', '#fde047', '#ffffff', '#38bdf8']
      ),
    [packHasJackpot, hasGodPack]
  );

  const hitParticles = useMemo(
    () =>
      makeBurstParticles(22, ['#fde047', '#f472b6', '#22d3ee', '#c084fc', '#ffffff']),
    [hitBurstKey]
  );

  const totalMarketValue = useMemo(
    () => allCards.reduce((s, c) => s + getCardMarketPrice(c, activeEvent), 0),
    [allCards, activeEvent]
  );

  const boxHits = useMemo(() => {
    return [...allCards]
      .filter((c) => {
        const t = CATALOG.byId[c.templateId];
        return t && (RARITY_ORDER[t.rarity] >= RARITY_ORDER.RR || c.finish === 'masterball');
      })
      .sort((a, b) => getCardMarketPrice(b, activeEvent) - getCardMarketPrice(a, activeEvent));
  }, [allCards, activeEvent]);

  const bulkCandidates = useMemo(() => {
    return allCards.filter((c) => {
      const t = CATALOG.byId[c.templateId];
      return t && (t.rarity === 'C' || t.rarity === 'U') && c.finish === 'normal';
    });
  }, [allCards]);

  const bulkCash = useMemo(
    () => Math.round(bulkCandidates.reduce((s, c) => s + getBulkSellPrice(c, activeEvent), 0) * 100) / 100,
    [bulkCandidates, activeEvent]
  );

  const toggleMute = () => {
    packSfx.muted = !muted;
    setMuted(!muted);
  };

  // Trigger full burst sequence once tear passes 75%
  const triggerPackBurst = useCallback(() => {
    if (ripTriggeredRef.current) return;
    ripTriggeredRef.current = true;
    setRipProgress(1);
    setIsRipping(false);
    setStage('bursting');
    packSfx.playPackBurst(packHasJackpot || hasGodPack);

    window.setTimeout(() => {
      setStage(isBox ? 'summary' : 'revealing');
    }, 760);
  }, [isBox, packHasJackpot, hasGodPack]);

  // Trigger rarity feedback whenever a high-rarity card surfaces on top of the stack
  useEffect(() => {
    if (stage !== 'revealing' || !currentCard || !currentTpl) return;
    const isJackpot = currentTpl.rarity === 'SAR' || currentTpl.rarity === 'UR' || currentTpl.rarity === 'SSR';
    const isHigh = currentTpl.rarity === 'SR' || currentTpl.rarity === 'AR' || currentCard.finish === 'masterball';
    const isMid = currentTpl.rarity === 'RR' || currentTpl.rarity === 'ACE' || currentTpl.rarity === 'S';

    if (isJackpot) {
      packSfx.playRarityReveal('jackpot');
      setRevealShake(true);
      setHitBurstKey((k) => k + 1);
      const t = window.setTimeout(() => setRevealShake(false), 450);
      return () => window.clearTimeout(t);
    } else if (isHigh) {
      packSfx.playRarityReveal('high');
      setHitBurstKey((k) => k + 1);
    } else if (isMid) {
      packSfx.playRarityReveal('mid');
    }
  }, [stage, cardIdx, currentCard, currentTpl]);

  // Rip pointer handlers
  const updateRipFromClientX = (clientX: number) => {
    const el = ripTrackRef.current;
    if (!el || ripTriggeredRef.current) return;
    const rect = el.getBoundingClientRect();
    const raw = (clientX - rect.left) / rect.width;
    const clamped = Math.max(0, Math.min(1, raw));
    setRipProgress((prev) => {
      const next = Math.max(prev, clamped); // Foil tear is irreversible forward like real aluminum!
      const step = Math.floor(next * 14);
      if (step > lastSoundStepRef.current) {
        lastSoundStepRef.current = step;
        packSfx.playTearTick(next);
      }
      if (next >= 0.75) {
        triggerPackBurst();
      }
      return next;
    });
  };

  const onRipPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stage !== 'sealed' || ripTriggeredRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsRipping(true);
    updateRipFromClientX(e.clientX);
  };

  const onRipPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isRipping || stage !== 'sealed') return;
    updateRipFromClientX(e.clientX);
  };

  const onRipPointerUp = () => {
    if (!isRipping) return;
    setIsRipping(false);
  };

  // Flick top card off the stack
  const flickCurrentCard = useCallback(
    (dirX = -460, dirY = -120) => {
      if (!singlePack || flyOut) return;
      packSfx.playCardFlick();
      const rot = dirX >= 0 ? 28 : -28;
      setFlyOut({ x: dirX, y: dirY, rot });
      setDragOffset({ x: 0, y: 0 });
      setIsDraggingCard(false);

      window.setTimeout(() => {
        setFlyOut(null);
        if (cardIdx + 1 < singlePack.cards.length) {
          setCardIdx((i) => i + 1);
        } else {
          setStage('summary');
        }
      }, 240);
    },
    [singlePack, flyOut, cardIdx]
  );

  // Keyboard shortcuts during revealing
  useEffect(() => {
    if (stage !== 'revealing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        flickCurrentCard(-480, -90);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        flickCurrentCard(-60, -520);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        flickCurrentCard(480, -90);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, flickCurrentCard]);

  // Card swipe pointer handlers
  const onCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (flyOut) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingCard(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const onCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCard || !dragStartRef.current || flyOut) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setDragOffset({ x: dx, y: dy });
  };

  const onCardPointerUp = () => {
    if (!isDraggingCard || !dragStartRef.current) return;
    const dt = Math.max(16, performance.now() - dragStartRef.current.t);
    const { x: dx, y: dy } = dragOffset;
    const dist = Math.hypot(dx, dy);
    const velocity = dist / dt; // px / ms

    setIsDraggingCard(false);
    dragStartRef.current = null;

    // Flick threshold: drag left/right > 82px, drag up < -78px, or brisk flick (> 0.55 px/ms & > 35px)
    const shouldFlick =
      dx < -82 || dx > 82 || dy < -78 || (velocity > 0.55 && dist > 35);

    if (shouldFlick) {
      const mag = Math.max(1, dist);
      const throwX = (dx / mag) * 560;
      const throwY = (dy / mag) * 460 - 60;
      flickCurrentCard(throwX, throwY);
    } else if (dist < 8 && currentCard) {
      // Short tap on card -> open 3D Holo Viewer!
      setDragOffset({ x: 0, y: 0 });
      onInspect3D(currentCard);
    } else {
      // Spring back cleanly
      setDragOffset({ x: 0, y: 0 });
    }
  };

  // Drag progress 0..1 for scaling up the peeking card behind
  const dragRatio = Math.min(1, Math.hypot(dragOffset.x, dragOffset.y) / 140);
  const currentIsJackpot =
    currentTpl && (currentTpl.rarity === 'SAR' || currentTpl.rarity === 'UR' || currentTpl.rarity === 'SSR');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/94 p-3 sm:p-4 backdrop-blur-md">
      <div
        className={`relative flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl ${
          revealShake ? 'animate-hit-shake' : ''
        }`}
      >
        {/* Top Banner */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-wide text-emerald-400">
                {isBox ? `整盒开箱 (${packs.length} 包 · 共 ${allCards.length} 张)` : `${setDef.name} · 散包拆封`}
              </span>
              {hasGodPack && (stage === 'revealing' || stage === 'summary') && (
                <span className="animate-bounce rounded-full bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-300 px-2.5 py-0.5 text-xs font-black text-slate-950">
                  ★ GOD PACK 神包降临！★
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400">
              {stage === 'sealed' && '按住卡包顶部虚线，从左向右划过 75% 即可撕开铝箔封口'}
              {stage === 'bursting' && '铝箔破封！卡堆顶出中...'}
              {stage === 'revealing' &&
                `第 ${cardIdx + 1} / ${singlePack.cards.length} 张 · 按住卡面向左/向上甩飞切下一张，轻点卡面进入 3D 鉴赏`}
              {stage === 'summary' &&
                `本次开出总市场估值 $${totalMarketValue.toFixed(2)} · 高罕命中 ${boxHits.length} 张`}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleMute}
              title={muted ? '开启拆包音效' : '静音'}
              className="cursor-pointer rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
            </button>
            {stage === 'revealing' && (
              <button
                onClick={() => setStage('summary')}
                className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                跳过直接总览
              </button>
            )}
          </div>
        </div>

        {/* ============================================================
            STAGE 1 & 1.5: REAL HORIZONTAL SWIPE-TO-TEAR FOIL PACK
           ============================================================ */}
        {(stage === 'sealed' || stage === 'bursting') && (
          <div className="relative flex flex-1 flex-col items-center justify-center gap-5 overflow-hidden py-10 px-4 select-none">
            {/* Ambient Spotlight behind pack */}
            <div
              className={`pointer-events-none absolute h-96 w-96 rounded-full blur-3xl transition-opacity duration-500 ${
                packHasJackpot || hasGodPack
                  ? 'bg-amber-400/20'
                  : 'bg-emerald-500/15'
              }`}
              style={{ opacity: 0.55 + ripProgress * 0.45 }}
            />

            {/* Burst Beam & Shooting Foil Particles */}
            {stage === 'bursting' && (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                <div
                  className={`animate-burst-beam h-72 w-56 rounded-full blur-xl ${
                    packHasJackpot || hasGodPack
                      ? 'bg-gradient-to-t from-amber-400 via-pink-400 to-white'
                      : 'bg-gradient-to-t from-emerald-400 via-teal-200 to-white'
                  }`}
                />
                {burstParticles.map((p) => (
                  <span
                    key={p.id}
                    className="animate-particle absolute rounded-sm"
                    style={
                      {
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        backgroundColor: p.color,
                        boxShadow: `0 0 10px ${p.color}`,
                        animationDelay: `${p.delay}s`,
                        '--tx': p.tx,
                        '--ty': p.ty,
                        '--rot': p.rot,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {/* Rising Card Stack preview emerging out of the torn pack during burst */}
            {stage === 'bursting' && !isBox && currentTpl && (
              <div className="animate-stack-rise pointer-events-none absolute z-20 w-[235px]">
                <CardTile
                  card={currentTpl}
                  finish={currentCard.finish}
                  grade={currentCard.grade}
                  disableTilt
                />
              </div>
            )}

            {/* 3D Interactive Booster Pack */}
            <div
              className="relative w-[276px] h-[428px]"
              style={{
                perspective: '1000px',
              }}
              onMouseMove={(e) => {
                if (isRipping || stage !== 'sealed') return;
                const r = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - r.left) / r.width - 0.5;
                const ny = (e.clientY - r.top) / r.height - 0.5;
                setPackTilt({ rx: -ny * 10, ry: nx * 12 });
              }}
              onMouseLeave={() => setPackTilt({ rx: 0, ry: 0 })}
            >
              <div
                className="relative h-full w-full transition-transform duration-150 ease-out"
                style={{
                  transform: `rotateX(${packTilt.rx}deg) rotateY(${packTilt.ry}deg)`,
                }}
              >
                {/* ===== TOP FOIL TEAR STRIP (peels upward while dragging, flies off at >=75%) ===== */}
                <div
                  className={`relative z-20 h-[66px] w-full ${
                    stage === 'bursting' ? 'animate-strip-fly' : ''
                  }`}
                  style={
                    stage === 'sealed'
                      ? {
                          transformOrigin: 'right bottom',
                          transform: `translate3d(${ripProgress * 12}px, ${-ripProgress * 14}px, 0) rotate(${ripProgress * 14}deg)`,
                          transition: isRipping ? 'none' : 'transform 0.25s ease-out',
                        }
                      : undefined
                  }
                >
                  {/* Crimped metallic silver top lip */}
                  <div className="foil-crimp h-[18px] w-full rounded-t-md border-b border-slate-500/60 shadow-inner" />
                  {/* Upper pack artwork band */}
                  <div className="relative h-[48px] w-full overflow-hidden bg-slate-900 border-x border-emerald-400/50">
                    {setDef.coverImage && (
                      <img
                        src={setDef.coverImage}
                        alt=""
                        draggable={false}
                        className="absolute top-0 left-0 h-[410px] w-full object-cover opacity-50"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 to-slate-950/40" />
                    <div className="relative z-10 flex h-full items-center justify-between px-3 text-[10px] font-black tracking-widest text-amber-300">
                      <span className="flex items-center gap-1">
                        <Scissors className="h-3 w-3" />
                        {isBox ? 'BOX SEAL · 整盒封条' : 'SWIPE RIGHT TO TEAR'}
                      </span>
                      <span className="font-mono">{Math.round(ripProgress * 100)}%</span>
                    </div>
                  </div>
                </div>

                {/* ===== LIVE SVG JAGGED TEAR SEAM + METALLIC FOIL GLOW + DRAG HITBOX ===== */}
                <div
                  ref={ripTrackRef}
                  onPointerDown={onRipPointerDown}
                  onPointerMove={onRipPointerMove}
                  onPointerUp={onRipPointerUp}
                  onPointerCancel={onRipPointerUp}
                  className={`absolute left-[-6px] right-[-6px] top-[44px] z-30 flex h-[48px] cursor-ew-resize items-center touch-none ${
                    stage === 'bursting' ? 'pointer-events-none opacity-0' : ''
                  }`}
                >
                  {/* Glowing Inner Foil Slit revealed behind the torn portion */}
                  <div
                    className="pointer-events-none absolute left-[6px] top-1/2 -translate-y-1/2 h-[10px] rounded-full blur-[3px]"
                    style={{
                      width: `${Math.max(0, ripProgress * 276)}px`,
                      background:
                        packHasJackpot || hasGodPack
                          ? 'linear-gradient(90deg, #fde047, #f472b6, #38bdf8, #ffffff)'
                          : 'linear-gradient(90deg, #10b981, #a7f3d0, #ffffff)',
                      opacity: ripProgress > 0.02 ? 0.95 : 0,
                    }}
                  />

                  {/* SVG Jagged Rip Teeth + Animated Metallic Edge */}
                  <svg
                    viewBox="0 0 276 18"
                    preserveAspectRatio="none"
                    className="pointer-events-none mx-[6px] h-[18px] w-[276px] overflow-visible"
                  >
                    <defs>
                      <linearGradient id="foilRipGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#e2e8f0" />
                        <stop offset="45%" stopColor="#ffffff" />
                        <stop offset="75%" stopColor="#fde047" />
                        <stop offset="100%" stopColor="#34d399" />
                      </linearGradient>
                      <clipPath id="tornClip">
                        <rect x="0" y="0" width={ripProgress * 276} height="18" />
                      </clipPath>
                    </defs>

                    {/* Untorn dotted guide line */}
                    <path
                      d={JAGGED_TOP_EDGE}
                      fill="none"
                      stroke="rgba(253, 224, 71, 0.55)"
                      strokeWidth="1.6"
                      strokeDasharray="5 4"
                    />

                    {/* Torn jagged silver-foil open gap */}
                    <g clipPath="url(#tornClip)">
                      <path
                        d={JAGGED_TOP_EDGE}
                        fill="none"
                        stroke="#020617"
                        strokeWidth="6.5"
                        strokeLinejoin="miter"
                      />
                      <path
                        d={JAGGED_TOP_EDGE}
                        fill="none"
                        stroke="url(#foilRipGrad)"
                        strokeWidth="2.4"
                        strokeLinejoin="miter"
                      />
                    </g>
                  </svg>

                  {/* Interactive Pull Tab / Spark Node following fingertip */}
                  <div
                    className={`pointer-events-none absolute top-1/2 -translate-y-1/2 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-amber-300 to-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.9)] ${
                      !isRipping && ripProgress === 0 ? 'animate-swipe-hint' : ''
                    }`}
                    style={{ left: `${6 + ripProgress * 276}px` }}
                  >
                    <Scissors className="h-4 w-4" />
                  </div>
                </div>

                {/* ===== MAIN PACK BODY (drops smoothly away when burst triggers) ===== */}
                <div
                  className={`pack-glow relative z-10 flex h-[362px] w-full flex-col justify-between overflow-hidden rounded-b-md border-x border-b border-emerald-400/60 bg-slate-950 ${
                    stage === 'bursting' ? 'animate-pack-drop' : ''
                  }`}
                >
                  {setDef.coverImage && (
                    <img
                      src={setDef.coverImage}
                      alt={setDef.name}
                      draggable={false}
                      className="absolute -top-[48px] left-0 h-[410px] w-full object-cover opacity-60"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-slate-950/45" />
                  {/* Dynamic metallic pack foil sheen */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-45 mix-blend-overlay"
                    style={{
                      background: `linear-gradient(${115 + packTilt.ry * 2}deg, transparent 22%, rgba(255,255,255,0.65) 48%, rgba(52,211,153,0.4) 58%, transparent 82%)`,
                    }}
                  />

                  <div className="relative z-10 p-5 pt-7">
                    <div
                      className={`inline-block rounded bg-gradient-to-r px-2.5 py-0.5 text-[10px] font-black text-slate-950 shadow ${setDef.badgeGradient}`}
                    >
                      POKÉMON EMERALD TCG · {setDef.id}
                    </div>
                    <h3 className="mt-2.5 text-xl font-black leading-tight text-white drop-shadow">
                      {setDef.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-200/90 drop-shadow">{setDef.subtitle}</p>
                  </div>

                  <div className="relative z-10">
                    <div className="px-5 pb-3 flex items-center justify-between text-[11px] font-bold text-emerald-300">
                      <span>{isBox ? `${packs.length} PACKS BOOSTER BOX` : `${setDef.cardsPerPack} CARDS / PACK`}</span>
                      <span className="text-amber-300">
                        {ripProgress > 0 ? `撕开中 ${Math.round(ripProgress * 100)}%` : '← 顶部向右划开 →'}
                      </span>
                    </div>
                    {/* Crimped metallic silver bottom seal */}
                    <div className="foil-crimp h-[18px] w-full border-t border-slate-500/60" />
                  </div>
                </div>
              </div>
            </div>

            {/* Progress bar + accessibility quick-rip fallback */}
            {stage === 'sealed' && (
              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                  <Hand className="h-3.5 w-3.5" />
                  按住顶部剪刀图标向右拖拽过 75% 撕开卡包
                </div>
                <div className="h-1.5 w-64 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 via-amber-300 to-pink-400 transition-all duration-75"
                    style={{ width: `${Math.min(100, (ripProgress / 0.75) * 100)}%` }}
                  />
                </div>
                <button
                  onClick={triggerPackBurst}
                  className="mt-1 cursor-pointer text-[11px] text-slate-500 underline hover:text-slate-300"
                >
                  或者点此一键快捷划开
                </button>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            STAGE 2: SWIPE-TO-FLICK 3D CARD STACK (pokemonpacks style)
           ============================================================ */}
        {stage === 'revealing' && currentCard && currentTpl && (
          <div
            className={`relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden p-6 transition-colors duration-500 ${
              currentIsJackpot ? 'bg-gradient-to-b from-amber-950/40 via-slate-950 to-slate-950' : ''
            }`}
          >
            {/* Jackpot / High-Rarity Burst Particles on Reveal */}
            {hitBurstKey > 0 && (
              <div key={hitBurstKey} className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                {hitParticles.map((p) => (
                  <span
                    key={p.id}
                    className="animate-particle absolute rounded-full"
                    style={
                      {
                        width: `${p.size}px`,
                        height: `${p.size}px`,
                        backgroundColor: p.color,
                        boxShadow: `0 0 12px ${p.color}`,
                        animationDelay: `${p.delay}s`,
                        '--tx': p.tx,
                        '--ty': p.ty,
                        '--rot': p.rot,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            {/* Next-Card Edge Peek Suspense Pill */}
            <div className="min-h-[28px] flex items-center justify-center">
              {peek ? (
                <div className="flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/15 px-4 py-1 text-xs font-bold text-amber-200 animate-pulse">
                  <Zap className="h-3.5 w-3.5 text-amber-300" />
                  {peek.hint}
                </div>
              ) : (
                <div className="text-xs font-medium text-slate-400">
                  ← 向左或向上滑动甩飞当前卡 · 轻点卡面可 3D 鉴赏
                </div>
              )}
            </div>

            {/* Stacked Cards Deck Container */}
            <div className="relative h-[435px] w-[265px] sm:w-[282px] flex items-center justify-center">
              {/* 3rd card depth shadow */}
              {singlePack.cards[cardIdx + 2] && (
                <div
                  className="pointer-events-none absolute inset-x-3 top-4 bottom-2 rounded-2xl border border-slate-700/60 bg-slate-900/90"
                  style={{ transform: 'scale(0.9) translateY(14px)' }}
                />
              )}

              {/* 2nd card (NEXT CARD) with Exposed Metallic / Rainbow / Gold / MasterBall Edge Peek! */}
              {nextCard && nextTpl && (
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 transition-transform duration-150 ease-out"
                  style={{
                    transform: `scale(${0.94 + dragRatio * 0.06}) translateY(${-10 + dragRatio * 10}px)`,
                  }}
                >
                  {/* Glowing Metallic Top Rim Peeking Above Top Card */}
                  <div
                    className={`mx-2 mb-[-8px] h-4 rounded-t-xl bg-gradient-to-r ${
                      peek ? `${peek.bar} ${peek.glow}` : 'from-slate-600 via-slate-500 to-slate-600'
                    }`}
                  />
                  <div className="opacity-85">
                    <CardTile
                      card={nextTpl}
                      finish={nextCard.finish}
                      grade={nextCard.grade}
                      price={getCardMarketPrice(nextCard, activeEvent)}
                      disableTilt
                    />
                  </div>
                </div>
              )}

              {/* 1st card (ACTIVE TOP CARD — draggable & flickable!) */}
              <div
                onPointerDown={onCardPointerDown}
                onPointerMove={onCardPointerMove}
                onPointerUp={onCardPointerUp}
                onPointerCancel={onCardPointerUp}
                className={`relative z-10 w-full touch-none select-none ${
                  isDraggingCard ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                style={
                  flyOut
                    ? {
                        transform: `translate3d(${flyOut.x}px, ${flyOut.y}px, 0) rotate(${flyOut.rot}deg) scale(0.92)`,
                        opacity: 0,
                        transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease-out',
                      }
                    : {
                        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.065}deg)`,
                        transition: isDraggingCard ? 'none' : 'transform 0.32s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
                      }
                }
              >
                {/* Live directional flick badge while dragging */}
                {isDraggingCard && dragRatio > 0.35 && (
                  <div className="pointer-events-none absolute top-3 right-3 z-30 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-black text-slate-950 shadow-lg">
                    松手甩飞 →
                  </div>
                )}

                <CardTile
                  card={currentTpl}
                  finish={currentCard.finish}
                  grade={currentCard.grade}
                  price={getCardMarketPrice(currentCard, activeEvent)}
                  disableTilt={isDraggingCard}
                />
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => onInspect3D(currentCard)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                <Eye className="h-4 w-4" />
                3D 全息鉴赏
              </button>
              <button
                onClick={() => flickCurrentCard(-480, -90)}
                className="cursor-pointer rounded-xl bg-emerald-500 px-7 py-2.5 text-sm font-black text-slate-950 shadow-lg hover:bg-emerald-400"
              >
                {cardIdx + 1 < singlePack.cards.length ? '甩飞切下一张 →' : '查看本包战果 ✓'}
              </button>
            </div>
          </div>
        )}

        {/* ============================================================
            STAGE 3: SUMMARY & BOX HITS SPOTLIGHT
           ============================================================ */}
        {stage === 'summary' && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-5">
              {isBox && (
                <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                  <span className="font-bold">整盒出货亮点（RR+ / AR / 大师球 / SR / SAR / UR）</span>：
                  共命中 <span className="font-mono font-black text-amber-300">{boxHits.length}</span> 张核心卡，其余{' '}
                  {allCards.length - boxHits.length} 张常规卡（含精灵球闪）已自动整理待入库。点击任意高罕卡可立即进入{' '}
                  <span className="font-bold text-white">3D Holo Card Studio</span> 鉴赏！
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {(isBox ? (boxHits.length > 0 ? boxHits : allCards.slice(0, 15)) : allCards).map((c) => {
                  const tpl = CATALOG.byId[c.templateId];
                  return (
                    <CardTile
                      key={c.uid}
                      card={tpl}
                      finish={c.finish}
                      grade={c.grade}
                      price={getCardMarketPrice(c, activeEvent)}
                      onInspect3D={() => onInspect3D(c)}
                    />
                  );
                })}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/70 px-5 py-3.5">
              <div className="text-sm">
                总市场估值：
                <span className="ml-1 font-mono text-lg font-black text-emerald-400">
                  ${totalMarketValue.toFixed(2)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {bulkCandidates.length > 0 && (
                  <button
                    onClick={() => {
                      const bulkIds = new Set(bulkCandidates.map((x) => x.uid));
                      onFinish(
                        allCards.filter((x) => !bulkIds.has(x.uid)),
                        bulkCash
                      );
                    }}
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                  >
                    <Coins className="h-4 w-4" />
                    保留闪卡 · 一键 Bulk {bulkCandidates.length} 张普通卡 (+${bulkCash.toFixed(2)})
                  </button>
                )}
                <button
                  onClick={() => onFinish(allCards, 0)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-black text-slate-950 hover:bg-emerald-400"
                >
                  <Check className="h-4 w-4" />
                  全部入库 ({allCards.length} 张)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
