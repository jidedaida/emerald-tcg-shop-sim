import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Zap, Eye, Coins, Check, Volume2, VolumeX, RotateCw } from 'lucide-react';
import type { MarketEvent, OwnedCard, Rarity, SetId } from '../types';
import { CATALOG, SET_DEFINITIONS, tcgdexImg } from '../data/catalog';
import {
  getBulkSellPrice,
  getCardMarketPrice,
  PackResult,
  RARITY_ORDER,
} from '../engine/economy';
import { packSfx } from '../utils/sfx';
import { CardBack } from './CardBack';
import { CardTile } from './CardTile';
import { ThreeBoosterPack } from './ThreeBoosterPack';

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

function getEdgePeekStyle(rarity: Rarity, isMasterBall: boolean): { bar: string; glow: string; aura: string; hint: string } | null {
  if (rarity === 'UR') {
    return {
      bar: 'from-amber-200 via-yellow-400 to-amber-500',
      glow: 'shadow-[0_0_24px_rgba(251,191,36,0.95)]',
      aura: 'ring-2 ring-amber-300 shadow-[0_0_32px_rgba(251,191,36,0.75)]',
      hint: '✨ 背面边缘透出耀眼黑金 UR 秘稀光辉！',
    };
  }
  if (rarity === 'SAR') {
    return {
      bar: 'from-pink-500 via-amber-300 via-emerald-300 to-cyan-400',
      glow: 'shadow-[0_0_24px_rgba(244,114,182,0.9)]',
      aura: 'ring-2 ring-pink-400 shadow-[0_0_32px_rgba(244,114,182,0.7)]',
      hint: '🌈 背面边缘闪现彩虹碎钻 SAR 殿堂边框！',
    };
  }
  if (rarity === 'SSR' || rarity === 'SR') {
    return {
      bar: 'from-purple-500 via-fuchsia-400 to-indigo-400',
      glow: 'shadow-[0_0_18px_rgba(192,132,252,0.85)]',
      aura: 'ring-2 ring-purple-400 shadow-[0_0_24px_rgba(192,132,252,0.65)]',
      hint: '⚡ 背面边缘出现全图浮雕 SR 紫光！',
    };
  }
  if (isMasterBall) {
    return {
      bar: 'from-fuchsia-500 via-purple-400 to-pink-400',
      glow: 'shadow-[0_0_20px_rgba(217,70,239,0.9)]',
      aura: 'ring-2 ring-fuchsia-400 shadow-[0_0_26px_rgba(217,70,239,0.7)]',
      hint: '🟣 背面透出紫色大师球全息闪光！',
    };
  }
  if (rarity === 'AR' || rarity === 'S') {
    return {
      bar: 'from-teal-300 via-emerald-400 to-cyan-300',
      glow: 'shadow-[0_0_16px_rgba(45,212,191,0.8)]',
      aura: 'ring-2 ring-teal-300 shadow-[0_0_20px_rgba(45,212,191,0.55)]',
      hint: '🎨 背面隐约可见无框全图插画边！',
    };
  }
  if (rarity === 'ACE') {
    return {
      bar: 'from-pink-500 via-rose-400 to-pink-600',
      glow: 'shadow-[0_0_18px_rgba(236,72,153,0.85)]',
      aura: 'ring-2 ring-pink-500 shadow-[0_0_22px_rgba(236,72,153,0.65)]',
      hint: '💗 背面露出标志性桃红色 ACE 边框！',
    };
  }
  if (rarity === 'RR') {
    return {
      bar: 'from-indigo-400 via-sky-300 to-indigo-500',
      glow: 'shadow-[0_0_14px_rgba(99,102,241,0.75)]',
      aura: 'ring-2 ring-indigo-400 shadow-[0_0_18px_rgba(99,102,241,0.55)]',
      hint: '💠 背面闪过银亮星光 ex 边！',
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
      ty: `${Math.round(Math.sin(angle) * dist - 35)}px`,
      rot: `${Math.round((Math.random() - 0.5) * 320)}deg`,
      size: 5 + Math.round(Math.random() * 8),
      color: palette[i % palette.length],
      delay: Math.random() * 0.1,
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

  const [stage, setStage] = useState<'sealed' | 'revealing' | 'summary'>(
    isBox && fastMode ? 'summary' : 'sealed'
  );
  const [muted, setMuted] = useState(packSfx.muted);

  // Card stack state: every card emerges FACE-DOWN first (isFlipped = false)!
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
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
  const currentPeek =
    currentCard && currentTpl
      ? getEdgePeekStyle(currentTpl.rarity, currentCard.finish === 'masterball')
      : null;

  const nextCard = singlePack?.cards[cardIdx + 1];
  const nextTpl = nextCard ? CATALOG.byId[nextCard.templateId] : null;
  const nextPeek =
    nextCard && nextTpl
      ? getEdgePeekStyle(nextTpl.rarity, nextCard.finish === 'masterball')
      : null;

  const packHasJackpot = useMemo(() => {
    return allCards.some((c) => {
      const t = CATALOG.byId[c.templateId];
      return t && (t.rarity === 'SAR' || t.rarity === 'UR' || t.rarity === 'SSR');
    });
  }, [allCards]);

  const hitParticles = useMemo(
    () => makeBurstParticles(24, ['#fde047', '#f472b6', '#22d3ee', '#c084fc', '#ffffff']),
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

  // Flip the current face-down card to reveal its face + trigger rarity celebration!
  const flipCurrentCard = useCallback(() => {
    if (isFlipped || !currentCard || !currentTpl) return;
    setIsFlipped(true);
    packSfx.playCardFlick();

    const isJackpot = currentTpl.rarity === 'SAR' || currentTpl.rarity === 'UR' || currentTpl.rarity === 'SSR';
    const isHigh = currentTpl.rarity === 'SR' || currentTpl.rarity === 'AR' || currentCard.finish === 'masterball';
    const isMid = currentTpl.rarity === 'RR' || currentTpl.rarity === 'ACE' || currentTpl.rarity === 'S';

    window.setTimeout(() => {
      if (isJackpot) {
        packSfx.playRarityReveal('jackpot');
        setRevealShake(true);
        setHitBurstKey((k) => k + 1);
        window.setTimeout(() => setRevealShake(false), 450);
      } else if (isHigh) {
        packSfx.playRarityReveal('high');
        setHitBurstKey((k) => k + 1);
      } else if (isMid) {
        packSfx.playRarityReveal('mid');
      }
    }, 140);
  }, [isFlipped, currentCard, currentTpl]);

  // Flick the revealed card off the stack -> next card arrives FACE-DOWN!
  const flickCurrentCard = useCallback(
    (dirX = -480, dirY = -110) => {
      if (!singlePack || flyOut) return;
      if (!isFlipped) {
        flipCurrentCard();
        return;
      }
      packSfx.playCardFlick();
      const rot = dirX >= 0 ? 28 : -28;
      setFlyOut({ x: dirX, y: dirY, rot });
      setDragOffset({ x: 0, y: 0 });
      setIsDraggingCard(false);

      window.setTimeout(() => {
        setFlyOut(null);
        if (cardIdx + 1 < singlePack.cards.length) {
          setCardIdx((i) => i + 1);
          setIsFlipped(false); // Next card starts FACE-DOWN!
        } else {
          setStage('summary');
        }
      }, 240);
    },
    [singlePack, flyOut, isFlipped, flipCurrentCard, cardIdx]
  );

  // Keyboard shortcuts during revealing
  useEffect(() => {
    if (stage !== 'revealing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!isFlipped) flipCurrentCard();
        else flickCurrentCard(-480, -90);
      } else if (e.key === 'ArrowLeft' && isFlipped) {
        e.preventDefault();
        flickCurrentCard(-480, -90);
      } else if (e.key === 'ArrowUp' && isFlipped) {
        e.preventDefault();
        flickCurrentCard(-60, -520);
      } else if (e.key === 'ArrowRight' && isFlipped) {
        e.preventDefault();
        flickCurrentCard(480, -90);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, isFlipped, flipCurrentCard, flickCurrentCard]);

  // Pointer drag/tap on the active top card
  const onCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (flyOut) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (isFlipped) {
      setIsDraggingCard(true);
    }
  };

  const onCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCard || !dragStartRef.current || flyOut || !isFlipped) return;
    setDragOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const onCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const dt = Math.max(16, performance.now() - dragStartRef.current.t);
    const dist = Math.hypot(dx, dy);
    const velocity = dist / dt;

    setIsDraggingCard(false);
    dragStartRef.current = null;

    if (!isFlipped) {
      // Any tap or swipe on face-down card flips it cleanly face-up!
      flipCurrentCard();
      return;
    }

    const shouldFlick = dx < -82 || dx > 82 || dy < -78 || (velocity > 0.55 && dist > 35);
    if (shouldFlick) {
      const mag = Math.max(1, dist);
      flickCurrentCard((dx / mag) * 560, (dy / mag) * 460 - 60);
    } else if (dist < 8 && currentCard) {
      setDragOffset({ x: 0, y: 0 });
      onInspect3D(currentCard);
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  };

  const dragRatio = Math.min(1, Math.hypot(dragOffset.x, dragOffset.y) / 140);
  const currentIsEx =
    isFlipped &&
    currentTpl &&
    (['RR', 'SR', 'SSR', 'SAR', 'UR'].includes(currentTpl.rarity) ||
      /\bex\b/i.test(currentTpl.zhName) ||
      /\bex\b/i.test(currentTpl.enName));
  const currentExBgUrl =
    currentIsEx && currentTpl
      ? currentTpl.holoStudio
        ? `${currentTpl.holoStudio.basePath}/assets/background.png`
        : tcgdexImg(currentTpl.image, 'high')
      : null;
  const currentIsJackpot =
    isFlipped &&
    currentTpl &&
    (currentTpl.rarity === 'SAR' || currentTpl.rarity === 'UR' || currentTpl.rarity === 'SSR');

  const activeHint = !isFlipped ? currentPeek : nextPeek;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/94 p-3 sm:p-4 backdrop-blur-md">
      {/* FULL-SCREEN PROJECTED EX CARD BACKGROUND BEHIND THE REVEAL MODAL */}
      {stage === 'revealing' && currentExBgUrl && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-500">
          <img
            src={currentExBgUrl}
            alt=""
            className="h-full w-full scale-110 object-cover opacity-70 transition-all duration-700"
            style={{
              filter: currentTpl?.holoStudio
                ? 'blur(12px) saturate(1.3) brightness(0.62)'
                : 'blur(24px) saturate(1.5) brightness(0.52)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(16,185,129,0.12) 0%, rgba(2,6,23,0.68) 68%, rgba(2,6,23,0.92) 100%)',
            }}
          />
        </div>
      )}

      <div
        className={`relative z-10 flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 ${
          stage === 'revealing' && currentExBgUrl ? 'bg-slate-950/60 backdrop-blur-sm' : 'bg-slate-900'
        } shadow-2xl ${revealShake ? 'animate-hit-shake' : ''}`}
      >
        {/* Top Banner */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-wide text-emerald-400">
                {isBox ? `整盒开箱 (${packs.length} 包 · 共 ${allCards.length} 张)` : `${setDef.name} · 3D 铝箔拆封`}
              </span>
              {hasGodPack && (stage === 'summary' || (stage === 'revealing' && isFlipped)) && (
                <span className="animate-bounce rounded-full bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-300 px-2.5 py-0.5 text-xs font-black text-slate-950">
                  ★ GOD PACK 神包降临！★
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400">
              {stage === 'sealed' && '高面数 3D 铝箔卡包 · 横向划过顶部虚线实时撕开金属卷边'}
              {stage === 'revealing' &&
                (!isFlipped
                  ? `第 ${cardIdx + 1} / ${singlePack.cards.length} 张（卡背待揭晓）· 点击卡背翻开正面！`
                  : `第 ${cardIdx + 1} / ${singlePack.cards.length} 张 · 向左/向上甩飞切下一张，轻点卡面 360° 全景鉴赏`)}
              {stage === 'summary' &&
                `本次开出总市场估值 $${totalMarketValue.toFixed(2)} · 高罕命中 ${boxHits.length} 张（点击任意卡 360° 旋转鉴赏）`}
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

        {/* STAGE 1: HIGH-POLY 3D THREE.JS PILLOW-POUCH BOOSTER PACK */}
        {stage === 'sealed' && (
          <ThreeBoosterPack
            setDef={setDef}
            isBox={isBox}
            packCount={packs.length}
            hasJackpot={packHasJackpot || hasGodPack}
            onTearComplete={() => {
              setIsFlipped(false);
              setCardIdx(0);
              setStage(isBox ? 'summary' : 'revealing');
            }}
          />
        )}

        {/* STAGE 2: FACE-DOWN CARD BACK REVEAL -> 3D FLIP -> SWIPE-TO-FLICK STACK */}
        {stage === 'revealing' && currentCard && currentTpl && (
          <div
            className={`relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden p-6 transition-colors duration-500 ${
              currentIsJackpot ? 'bg-gradient-to-b from-amber-950/40 via-slate-950 to-slate-950' : ''
            }`}
          >
            {/* High-Rarity Burst Particles on Flip */}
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

            {/* Suspense Edge-Peek Hint */}
            <div className="min-h-[28px] flex items-center justify-center">
              {activeHint ? (
                <div className="flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/15 px-4 py-1 text-xs font-bold text-amber-200 animate-pulse">
                  <Zap className="h-3.5 w-3.5 text-amber-300" />
                  {activeHint.hint}
                </div>
              ) : (
                <div className="text-xs font-medium text-slate-400">
                  {!isFlipped
                    ? '卡堆以背面呈现 · 轻点卡背翻开正面揭晓！'
                    : '← 向左或向上滑动甩飞当前卡 · 轻点卡面 360° 自由旋转鉴赏'}
                </div>
              )}
            </div>

            {/* 3D Stacked Deck Container */}
            <div className="relative h-[445px] w-[265px] sm:w-[282px] flex items-center justify-center">
              {/* 3rd card depth layer (face-down) */}
              {singlePack.cards[cardIdx + 2] && (
                <div
                  className="pointer-events-none absolute inset-x-3 top-4 bottom-2 rounded-2xl border border-slate-700/70 bg-[#051120]"
                  style={{ transform: 'scale(0.89) translateY(16px)' }}
                />
              )}

              {/* 2nd card (NEXT CARD — ALSO FACE-DOWN with glowing rarity edge peek!) */}
              {nextCard && nextTpl && (
                <div
                  className="pointer-events-none absolute inset-x-0 top-1 transition-transform duration-150 ease-out"
                  style={{
                    transform: `scale(${0.93 + dragRatio * 0.07}) translateY(${-8 + dragRatio * 8}px)`,
                  }}
                >
                  <div
                    className={`mx-2 mb-[-8px] h-3.5 rounded-t-xl bg-gradient-to-r ${
                      nextPeek ? `${nextPeek.bar} ${nextPeek.glow}` : 'from-slate-600 via-slate-500 to-slate-600'
                    }`}
                  />
                  <div className="opacity-90">
                    <CardBack />
                  </div>
                </div>
              )}

              {/* 1st card (ACTIVE TOP CARD: 3D Flip Front/Back + Swipe-to-Flick!) */}
              <div
                onPointerDown={onCardPointerDown}
                onPointerMove={onCardPointerMove}
                onPointerUp={onCardPointerUp}
                onPointerCancel={onCardPointerUp}
                className={`relative z-10 w-full touch-none select-none ${
                  !isFlipped ? 'cursor-pointer' : isDraggingCard ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                style={{
                  perspective: '1200px',
                  ...(flyOut
                    ? {
                        transform: `translate3d(${flyOut.x}px, ${flyOut.y}px, 0) rotate(${flyOut.rot}deg) scale(0.92)`,
                        opacity: 0,
                        transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease-out',
                      }
                    : {
                        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.065}deg)`,
                        transition: isDraggingCard ? 'none' : 'transform 0.32s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
                      }),
                }}
              >
                {/* Live directional flick badge while dragging */}
                {isFlipped && isDraggingCard && dragRatio > 0.35 && (
                  <div className="pointer-events-none absolute top-3 right-3 z-30 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-black text-slate-950 shadow-lg">
                    松手甩飞 →
                  </div>
                )}

                {/* 3D Flipper Body (rotateY: 180deg = Face-Down Back, 0deg = Revealed Front) */}
                <div
                  className="relative w-full transition-transform duration-500"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: isFlipped ? 'rotateY(0deg)' : 'rotateY(180deg)',
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  {/* FRONT FACE (Revealed when rotateY = 0deg) */}
                  <div style={{ backfaceVisibility: 'hidden' }}>
                    <CardTile
                      card={currentTpl}
                      finish={currentCard.finish}
                      grade={currentCard.grade}
                      price={getCardMarketPrice(currentCard, activeEvent)}
                      disableTilt={isDraggingCard || !isFlipped}
                    />
                  </div>

                  {/* BACK FACE (Shown initially when rotateY = 180deg!) */}
                  <div
                    className="absolute inset-0"
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                  >
                    <CardBack
                      auraClass={
                        currentPeek
                          ? currentPeek.aura
                          : 'ring-2 ring-amber-400/60 shadow-[0_12px_32px_rgba(0,0,0,0.65)]'
                      }
                      hintLabel="轻点翻开正面"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {!isFlipped ? (
                <button
                  onClick={flipCurrentCard}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 px-8 py-2.5 text-sm font-black text-slate-950 shadow-lg hover:brightness-110"
                >
                  <RotateCw className="h-4 w-4" />
                  翻开卡面揭晓！
                </button>
              ) : (
                <>
                  <button
                    onClick={() => onInspect3D(currentCard)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                  >
                    <Eye className="h-4 w-4" />
                    360° 全景鉴赏
                  </button>
                  <button
                    onClick={() => flickCurrentCard(-480, -90)}
                    className="cursor-pointer rounded-xl bg-emerald-500 px-7 py-2.5 text-sm font-black text-slate-950 shadow-lg hover:bg-emerald-400"
                  >
                    {cardIdx + 1 < singlePack.cards.length ? '甩飞切下一张 →' : '查看本包战果 ✓'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* STAGE 3: SUMMARY & BOX HITS SPOTLIGHT */}
        {stage === 'summary' && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-5">
              {isBox && (
                <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                  <span className="font-bold">整盒出货亮点（RR+ / AR / 大师球 / SR / SAR / UR）</span>：
                  共命中 <span className="font-mono font-black text-amber-300">{boxHits.length}</span> 张核心卡，其余{' '}
                  {allCards.length - boxHits.length} 张常规卡已自动整理待入库。点击任意卡均可进入{' '}
                  <span className="font-bold text-white">360° 自由旋转 3D 全息鉴赏</span>！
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
