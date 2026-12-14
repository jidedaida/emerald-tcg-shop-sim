import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Zap, Eye, Coins, Check, Volume2, VolumeX, RotateCw, FastForward, Hand, Sparkles } from 'lucide-react';
import type { MarketEvent, OwnedCard, Rarity, SetId } from '../types';
import { CATALOG, SET_DEFINITIONS, tcgdexImg } from '../data/catalog';
import {
  getBulkSellPrice,
  getCardMarketPrice,
  PackResult,
  RARITY_ORDER,
} from '../engine/economy';
import { packSfx } from '../utils/sfx';
import { CardBack, getBackCraftStyle } from './CardBack';
import { CardTile } from './CardTile';
const ThreeBoosterPack = React.lazy(() =>
  import('./ThreeBoosterPack').then((m) => ({ default: m.ThreeBoosterPack }))
);

interface Props {
  setId: SetId;
  packs: PackResult[];
  activeEvent: MarketEvent;
  fastMode?: boolean;
  paused?: boolean;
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
      hint: '✨ 卡背边缘透出耀眼纯金 UR 浮雕边！',
    };
  }
  if (rarity === 'SAR') {
    return {
      bar: 'from-pink-500 via-amber-300 via-emerald-300 to-cyan-400',
      glow: 'shadow-[0_0_24px_rgba(244,114,182,0.9)]',
      aura: 'ring-2 ring-pink-400 shadow-[0_0_32px_rgba(244,114,182,0.7)]',
      hint: '🌈 卡背闪现 RGB 彩虹流光 SAR 殿堂边框！',
    };
  }
  if (rarity === 'SSR' || rarity === 'SR') {
    return {
      bar: 'from-purple-500 via-fuchsia-400 to-indigo-400',
      glow: 'shadow-[0_0_18px_rgba(192,132,252,0.85)]',
      aura: 'ring-2 ring-purple-400 shadow-[0_0_24px_rgba(192,132,252,0.65)]',
      hint: '⚡ 卡背出现紫银浮雕 SR 工艺边！',
    };
  }
  if (isMasterBall) {
    return {
      bar: 'from-fuchsia-500 via-purple-400 to-pink-400',
      glow: 'shadow-[0_0_20px_rgba(217,70,239,0.9)]',
      aura: 'ring-2 ring-fuchsia-400 shadow-[0_0_26px_rgba(217,70,239,0.7)]',
      hint: '🟣 卡背透出紫金大师球全息暗纹！',
    };
  }
  if (rarity === 'AR' || rarity === 'S') {
    return {
      bar: 'from-teal-300 via-emerald-400 to-cyan-300',
      glow: 'shadow-[0_0_16px_rgba(45,212,191,0.8)]',
      aura: 'ring-2 ring-teal-300 shadow-[0_0_20px_rgba(45,212,191,0.55)]',
      hint: '🎨 卡背隐约可见翡翠珠光插画边！',
    };
  }
  if (rarity === 'ACE') {
    return {
      bar: 'from-pink-500 via-rose-400 to-pink-600',
      glow: 'shadow-[0_0_18px_rgba(236,72,153,0.85)]',
      aura: 'ring-2 ring-pink-500 shadow-[0_0_22px_rgba(236,72,153,0.65)]',
      hint: '💗 卡背露出标志性桃红色 ACE 激光边框！',
    };
  }
  if (rarity === 'RR') {
    return {
      bar: 'from-indigo-400 via-sky-300 to-indigo-500',
      glow: 'shadow-[0_0_14px_rgba(99,102,241,0.75)]',
      aura: 'ring-2 ring-indigo-400 shadow-[0_0_18px_rgba(99,102,241,0.55)]',
      hint: '💠 卡背闪过亮银星光 ex 边！',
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
  paused = false,
  onInspect3D,
  onFinish,
}) => {
  const isBox = packs.length > 1;
  const setDef = SET_DEFINITIONS.find((s) => s.id === setId)!;

  // Stages:
  // sealed   -> 3D high-poly pillow pouch tear
  // fan_peek -> Face-down deck! Slowly splay/fan cards to inspect RGB/Gold/Pink/MasterBall edges (or Fast Open!)
  // revealing -> Card-by-card face-down -> 3D flip -> swipe flick
  // summary  -> Full pulls spotlight
  const [stage, setStage] = useState<'sealed' | 'fan_peek' | 'revealing' | 'summary'>(
    isBox && fastMode ? 'summary' : 'sealed'
  );
  const [muted, setMuted] = useState(packSfx.muted);

  // Fan-splay state (0 = tightly stacked face-down, 1 = fully fanned showing every back edge!)
  const [fanSpread, setFanSpread] = useState(0);
  const [hoveredFanIdx, setHoveredFanIdx] = useState<number | null>(null);
  const [fanArenaWidth, setFanArenaWidth] = useState(760);
  const fanArenaRef = useRef<HTMLDivElement>(null);
  const fanDragRef = useRef<{ startX: number; startSpread: number } | null>(null);
  const lastFanTickRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearPendingTimers();
  }, [clearPendingTimers]);

  useEffect(() => {
    if (stage !== 'fan_peek') return;
    const el = fanArenaRef.current;
    if (!el) return;
    const updateW = () => setFanArenaWidth(el.clientWidth || 760);
    updateW();
    const ro = new ResizeObserver(updateW);
    ro.observe(el);
    return () => ro.disconnect();
  }, [stage]);

  const jumpToSummary = useCallback(() => {
    clearPendingTimers();
    setFlyOut(null);
    setRevealShake(false);
    setStage('summary');
  }, [clearPendingTimers]);

  // Card stack reveal state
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

  /**
   * The deck shown in the "Slow Fan-Splay Edge Peek" & "Card-by-Card Flip" stages:
   * - Single Pack: all 5 (or 10) cards of the pack, face-down!
   * - Booster Box: the iconic 30-card hit-slot stack (the final/rare slot of every pack in the box,
   *   just like holding a whole box's back-row stack in hand to hunt for RGB & Gold edges!).
   */
  const revealDeck = useMemo(() => {
    if (!isBox) return packs[0]?.cards ?? [];
    return packs.map((p) => {
      // Pick the highest-rarity card in each pack for the box edge-peek stack (preserving pack order!)
      return [...p.cards].sort((a, b) => {
        const ra = RARITY_ORDER[CATALOG.byId[a.templateId].rarity] + (a.finish === 'masterball' ? 4 : 0);
        const rb = RARITY_ORDER[CATALOG.byId[b.templateId].rarity] + (b.finish === 'masterball' ? 4 : 0);
        return rb - ra;
      })[0];
    });
  }, [isBox, packs]);

  const currentCard = revealDeck[cardIdx];
  const currentTpl = currentCard ? CATALOG.byId[currentCard.templateId] : null;
  const currentPeek =
    currentCard && currentTpl
      ? getEdgePeekStyle(currentTpl.rarity, currentCard.finish === 'masterball')
      : null;

  const nextCard = revealDeck[cardIdx + 1];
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

  // Count edge-visible rare crafts in the fanned deck (only shown once player spreads > 45%!)
  const fanRareCount = useMemo(() => {
    return revealDeck.filter((c) => {
      const t = CATALOG.byId[c.templateId];
      return t && getBackCraftStyle(t.rarity, c.finish).isRareEdge;
    }).length;
  }, [revealDeck]);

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

  const updateFanSpread = (next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    setFanSpread(clamped);
    const step = Math.floor(clamped * 18);
    if (step !== lastFanTickRef.current) {
      lastFanTickRef.current = step;
      packSfx.playFanRiffle(clamped);
    }
  };

  // Flip the current face-down card to reveal its face + trigger rarity celebration!
  const flipCurrentCard = useCallback(() => {
    if (isFlipped || !currentCard || !currentTpl) return;
    setIsFlipped(true);
    packSfx.playCardFlick();

    const isJackpot = currentTpl.rarity === 'SAR' || currentTpl.rarity === 'UR' || currentTpl.rarity === 'SSR';
    const isHigh = currentTpl.rarity === 'SR' || currentTpl.rarity === 'AR' || currentCard.finish === 'masterball';
    const isMid = currentTpl.rarity === 'RR' || currentTpl.rarity === 'ACE' || currentTpl.rarity === 'S';

    scheduleTimer(() => {
      if (isJackpot) {
        packSfx.playRarityReveal('jackpot');
        setRevealShake(true);
        setHitBurstKey((k) => k + 1);
        scheduleTimer(() => setRevealShake(false), 450);
      } else if (isHigh) {
        packSfx.playRarityReveal('high');
        setHitBurstKey((k) => k + 1);
      } else if (isMid) {
        packSfx.playRarityReveal('mid');
      }
    }, 140);
  }, [isFlipped, currentCard, currentTpl, scheduleTimer]);

  // Flick the revealed card off the stack -> next card arrives FACE-DOWN!
  const flickCurrentCard = useCallback(
    (dirX = -480, dirY = -110) => {
      if (flyOut) return;
      if (!isFlipped) {
        flipCurrentCard();
        return;
      }
      packSfx.playCardFlick();
      const rot = dirX >= 0 ? 28 : -28;
      setFlyOut({ x: dirX, y: dirY, rot });
      setDragOffset({ x: 0, y: 0 });
      setIsDraggingCard(false);

      scheduleTimer(() => {
        setFlyOut(null);
        if (cardIdx + 1 < revealDeck.length) {
          setCardIdx((i) => i + 1);
          setIsFlipped(false);
        } else {
          setStage('summary');
        }
      }, 240);
    },
    [revealDeck.length, flyOut, isFlipped, flipCurrentCard, cardIdx, scheduleTimer]
  );

  // Keyboard shortcuts during revealing
  useEffect(() => {
    if (paused || stage !== 'revealing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
      const activate = e.key === ' ' || e.key === 'Enter';
      if (activate && document.activeElement?.tagName === 'BUTTON') return;
      if (e.key.toLowerCase() === 'i' && isFlipped && currentCard) {
        e.preventDefault();
        onInspect3D(currentCard);
      } else if (activate || (e.key === 'ArrowRight' && !isFlipped)) {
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
  }, [stage, paused, isFlipped, currentCard, onInspect3D, flipCurrentCard, flickCurrentCard]);

  // Pointer drag/tap on the active top card in 'revealing'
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
        ? `${currentTpl.holoStudio.basePath}/assets/background.webp`
        : tcgdexImg(currentTpl.image, 'high')
      : null;
  const currentIsJackpot =
    isFlipped &&
    currentTpl &&
    (currentTpl.rarity === 'SAR' || currentTpl.rarity === 'UR' || currentTpl.rarity === 'SSR');

  const activeHint = !isFlipped ? currentPeek : nextPeek;

  const hoveredFanCard = hoveredFanIdx !== null ? revealDeck[hoveredFanIdx] : null;
  const hoveredFanCraft = hoveredFanCard
    ? getBackCraftStyle(CATALOG.byId[hoveredFanCard.templateId].rarity, hoveredFanCard.finish)
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="3D 铝箔卡包拆封台"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/94 p-3 sm:p-4 backdrop-blur-md"
    >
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
              {stage === 'fan_peek' &&
                `卡面背部向上（共 ${revealDeck.length} 张核心叠）· 向右缓慢搓开卡扇窥探 RGB边 / 金边 / 桃红边 / 大师球紫边，或点「快速开卡」`}
              {stage === 'revealing' &&
                (!isFlipped
                  ? `第 ${cardIdx + 1} / ${revealDeck.length} 张（卡背待揭晓）· 点击卡背翻开正面！`
                  : `第 ${cardIdx + 1} / ${revealDeck.length} 张 · 向左/向上甩飞切下一张，轻点卡面 360° 全景鉴赏`)}
              {stage === 'summary' &&
                `本次开出总市场估值 $${totalMarketValue.toFixed(2)} · 高罕命中 ${boxHits.length} 张（点击任意卡 360° 旋转鉴赏）`}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? '开启拆包音效' : '静音'}
              title={muted ? '开启拆包音效' : '静音'}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 text-slate-200 hover:bg-slate-800 transition"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
            </button>
            {(stage === 'fan_peek' || stage === 'revealing') && (
              <button
                onClick={jumpToSummary}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400/20 border border-amber-400/50 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-amber-400/30"
              >
                <FastForward className="h-3.5 w-3.5" />
                快速开卡
              </button>
            )}
          </div>
        </div>

        {/* ============================================================
            STAGE 1: HIGH-POLY 3D THREE.JS PILLOW-POUCH BOOSTER PACK
           ============================================================ */}
        {stage === 'sealed' && (
          <React.Suspense fallback={
            <div role="status" className="grid min-h-48 place-content-center gap-3 text-center text-sm">
              正在加载 3D 撕包动画…
              <button className="text-emerald-300 underline" onClick={() => setStage('fan_peek')}>跳过动画，直接翻牌</button>
            </div>
          }>
            <ThreeBoosterPack
              setDef={setDef}
              isBox={isBox}
              packCount={packs.length}
              hasJackpot={packHasJackpot || hasGodPack}
              onTearComplete={() => {
                setFanSpread(0);
                setHoveredFanIdx(null);
                setCardIdx(0);
                setIsFlipped(false);
                setStage('fan_peek'); // Emerges FACE-DOWN at 0% spread ready for slow fan-splay or fast open!
              }}
            />
          </React.Suspense>
        )}

        {/* ============================================================
            STAGE 1.5: SLOW FAN-SPLAY EDGE PEEK (搓边寻宝: RGB边/金边/大师球紫边!)
           ============================================================ */}
        {stage === 'fan_peek' && (
          <div className="relative flex flex-1 flex-col items-center justify-between gap-4 overflow-hidden px-4 py-6 select-none">
            {/* Top live collector commentary bar */}
            <div className="flex flex-wrap items-center justify-center gap-2 min-h-[30px]">
              {hoveredFanCraft ? (
                <div
                  className={`flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-black ${
                    hoveredFanCraft.isRareEdge
                      ? 'border-amber-400/70 bg-amber-500/15 text-amber-200 animate-pulse'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  第 {(hoveredFanIdx ?? 0) + 1} 张背面工艺：{hoveredFanCraft.edgeTag}
                  {hoveredFanCraft.isRareEdge ? ' — 点击直接抽出翻面！' : '（点击可提前翻看）'}
                </div>
              ) : fanSpread < 0.25 ? (
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <Hand className="h-3.5 w-3.5" />
                  卡面全部背面朝上！在卡堆上按住向右缓慢搓开，看看里面有没有 RGB 边或金边...
                </div>
              ) : (
                <div className="rounded-full border border-slate-700 bg-slate-950/70 px-4 py-1 text-xs font-bold text-slate-200">
                  已展开 {Math.round(fanSpread * 100)}% · 肉眼识别到{' '}
                  <span className="font-mono text-amber-300 font-black">{fanRareCount}</span> 处高罕金属/炫彩闪边 · 悬停或点击闪边卡抽出揭晓！
                </div>
              )}
            </div>

            {/* Interactive Hand-Held Fan-Splay Deck Area */}
            <div
              ref={fanArenaRef}
              onPointerDown={(e) => {
                // Allow dragging horizontally anywhere on the fan arena to smoothly splay or close the fan!
                if ((e.target as HTMLElement).closest('button')) return;
                fanDragRef.current = { startX: e.clientX, startSpread: fanSpread };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!fanDragRef.current) return;
                const dx = e.clientX - fanDragRef.current.startX;
                updateFanSpread(fanDragRef.current.startSpread + dx / 320);
              }}
              onPointerUp={() => {
                fanDragRef.current = null;
              }}
              onPointerCancel={() => {
                fanDragRef.current = null;
              }}
              className="relative flex h-[340px] sm:h-[360px] w-full max-w-4xl cursor-ew-resize items-center justify-center touch-none"
            >
              {revealDeck.map((card, i) => {
                const tpl = CATALOG.byId[card.templateId];
                const craft = getBackCraftStyle(tpl.rarity, card.finish);
                const total = revealDeck.length;
                const mid = (total - 1) / 2;
                const rel = i - mid; // centered index

                // Responsive fan span so mobile viewports never clip outer cards!
                const cardW = fanArenaWidth < 480 ? 154 : fanArenaWidth < 640 ? 178 : 205;
                const safeViewportSpan = Math.max(120, fanArenaWidth - cardW - 24);
                const maxTotalSpan = Math.min(safeViewportSpan, total <= 10 ? total * 56 : 520);
                const stepX = total > 1 ? (maxTotalSpan / (total - 1)) * fanSpread : 0;
                const tx = rel * stepX;
                const maxAngle = fanArenaWidth < 480 ? 14 : total <= 10 ? 18 : 26;
                const rot = total > 1 ? (rel / Math.max(1, mid)) * maxAngle * fanSpread : 0;
                const arcY = Math.abs(rel / Math.max(1, mid || 1)) * 22 * fanSpread;
                const isHovered = hoveredFanIdx === i;

                return (
                  <div
                    key={card.uid}
                    onMouseEnter={() => setHoveredFanIdx(i)}
                    onMouseLeave={() => setHoveredFanIdx((prev) => (prev === i ? null : prev))}
                    onClick={(e) => {
                      // Click any card in the fan once slightly splayed to pull it out & flip!
                      if (fanSpread >= 0.2) {
                        e.stopPropagation();
                        setCardIdx(i);
                        setIsFlipped(false);
                        setStage('revealing');
                      }
                    }}
                    className="absolute transition-transform duration-150 ease-out"
                    style={{
                      width: `${cardW}px`,
                      zIndex: isHovered ? 60 : i + 1,
                      transformOrigin: '50% 115%',
                      transform: `translate3d(${tx}px, ${arcY + (isHovered ? -26 : 0)}px, 0) rotate(${rot}deg) scale(${
                        isHovered ? 1.07 : 1
                      })`,
                    }}
                  >
                    {/* Extra crisp glowing edge bar on the exposed right side so RGB / Gold / Pink / Purple pops immediately! */}
                    <div className="relative">
                      <CardBack rarity={tpl.rarity} finish={card.finish} />
                      {craft.isRareEdge && fanSpread >= 0.12 && (
                        <div
                          className={`pointer-events-none absolute -top-1 -right-1 bottom-0 w-[6px] rounded-r-xl ${craft.edgeStripClass}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Controls: Precision Slow-Fan Slider + Slow Flip vs Fast Open */}
            <div className="flex w-full max-w-2xl flex-col items-center gap-3">
              <div className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-2.5">
                <span className="shrink-0 text-[11px] font-bold text-slate-400">合拢</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={fanSpread}
                  onChange={(e) => updateFanSpread(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
                <span className="shrink-0 text-[11px] font-bold text-amber-300">
                  缓慢搓开 ({Math.round(fanSpread * 100)}%)
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => {
                    setCardIdx(0);
                    setIsFlipped(false);
                    setStage('revealing');
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 shadow-lg hover:bg-emerald-400"
                >
                  <RotateCw className="h-4 w-4" />
                  逐张翻面揭晓 ({revealDeck.length} 张)
                </button>
                <button
                  onClick={jumpToSummary}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 px-6 py-2.5 text-sm font-black text-amber-200 hover:bg-amber-400/25"
                >
                  <FastForward className="h-4 w-4" />
                  快速开卡（一键全翻）
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            STAGE 2: FACE-DOWN CARD BACK REVEAL -> 3D FLIP -> SWIPE-TO-FLICK
           ============================================================ */}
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
                    ? '卡背已呈工艺质感 · 轻点卡背翻开正面揭晓！'
                    : '← 向左或向上滑动甩飞当前卡 · 轻点卡面 360° 自由旋转鉴赏'}
                </div>
              )}
            </div>

            {/* 3D Stacked Deck Container */}
            <div className="relative h-[445px] w-[265px] sm:w-[282px] flex items-center justify-center">
              {/* 3rd card depth layer */}
              {revealDeck[cardIdx + 2] && (
                <div
                  className="pointer-events-none absolute inset-x-3 top-4 bottom-2 rounded-2xl border border-slate-700/70 bg-[#0b3b75]"
                  style={{ transform: 'scale(0.89) translateY(16px)' }}
                />
              )}

              {/* 2nd card (NEXT CARD — FACE-DOWN WITH ITS TRUE BACK CRAFT & EDGE PEEK!) */}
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
                  <div className="opacity-92">
                    <CardBack rarity={nextTpl.rarity} finish={nextCard.finish} />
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
                {isFlipped && isDraggingCard && dragRatio > 0.35 && (
                  <div className="pointer-events-none absolute top-3 right-3 z-30 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-black text-slate-950 shadow-lg">
                    松手甩飞 →
                  </div>
                )}

                <div
                  className="relative w-full transition-transform duration-500"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: isFlipped ? 'rotateY(0deg)' : 'rotateY(180deg)',
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  {/* FRONT FACE */}
                  <div style={{ backfaceVisibility: 'hidden' }}>
                    <CardTile
                      card={currentTpl}
                      finish={currentCard.finish}
                      grade={currentCard.grade}
                      price={getCardMarketPrice(currentCard, activeEvent)}
                      disableTilt={isDraggingCard || !isFlipped}
                    />
                  </div>

                  {/* BACK FACE (Shows true rarity back & edge craft!) */}
                  <div
                    className="absolute inset-0"
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                  >
                    <CardBack
                      rarity={currentTpl.rarity}
                      finish={currentCard.finish}
                      auraClass={currentPeek?.aura}
                      hintLabel="轻点翻开正面"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setStage('fan_peek')}
                className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
              >
                ← 返回搓卡扇
              </button>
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
                    {cardIdx + 1 < revealDeck.length ? '甩飞切下一张 →' : '查看本包战果 ✓'}
                  </button>
                </>
              )}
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
                      compact={isBox && fastMode}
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

export default PackOpener;
