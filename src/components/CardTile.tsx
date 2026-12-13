import React, { useEffect, useRef, useState } from 'react';
import type { CardTemplate, Finish, GradeRank, Rarity } from '../types';
import { tcgdexImg } from '../data/catalog';
import { getPokemonTypeMeta } from '../data/pokemonTypes';
import { FINISH_LABELS } from '../engine/economy';
import { createCardSpringController, type CardSpringController } from '../utils/cardSpring';

interface Props {
  card: CardTemplate;
  finish?: Finish;
  grade?: GradeRank;
  price?: number;
  countBadge?: number;
  compact?: boolean;
  disableTilt?: boolean;
  onInspect3D?: () => void;
  footer?: React.ReactNode;
}

/* Shape-redundant tier symbols so rarity is distinguishable without relying on color alone */
const RARITY_SYMBOL: Record<Rarity, string> = {
  C: '●',
  U: '◆',
  R: '◆',
  RR: '◆◆',
  ACE: '▲',
  S: '★',
  AR: '★',
  SR: '★★',
  SSR: '★★',
  SAR: '★★★',
  UR: '♛',
};

function getRarityPillClass(rarity: Rarity): string {
  if (rarity === 'UR') {
    return 'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 text-slate-950 border-white/75';
  }
  if (rarity === 'SAR') {
    return 'bg-gradient-to-r from-pink-500 via-amber-300 to-cyan-300 text-slate-950 border-white/75';
  }
  if (rarity === 'ACE') {
    return 'bg-gradient-to-r from-pink-600 to-rose-500 text-white border-pink-200/60';
  }
  if (rarity === 'SSR') {
    return 'bg-fuchsia-600/90 text-white border-fuchsia-200/50';
  }
  if (rarity === 'SR') {
    return 'bg-purple-600/90 text-white border-purple-200/50';
  }
  return 'bg-slate-950/78 text-slate-50 border-white/25';
}

export const CardTile: React.FC<Props> = React.memo(({
  card,
  finish = 'normal',
  grade = 'NONE',
  price,
  countBadge,
  compact = false,
  disableTilt = false,
  onInspect3D,
  footer,
}) => {
  const [imgErr, setImgErr] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const springRef = useRef<CardSpringController | null>(null);

  useEffect(() => {
    setImgErr(false);
  }, [card.id]);

  useEffect(() => {
    const ctrl = createCardSpringController(() => cardRef.current, 0.28);
    springRef.current = ctrl;
    return () => {
      ctrl.dispose();
      springRef.current = null;
    };
  }, []);

  const typeMeta = getPokemonTypeMeta(card.dexId);

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (disableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    springRef.current?.pointerMove(nx, ny);
  };

  const onPointerLeave = () => {
    springRef.current?.pointerLeave();
  };

  const cardInner = (
    <div
      ref={cardRef}
      className="ptcg-card"
      data-rarity={card.rarity}
      data-finish={finish}
      style={{ '--card-glow': typeMeta.glow } as React.CSSProperties}
    >
      <div className="ptcg-card__rotator">
        <div className="ptcg-card__front">
          {card.holoStudio ? (
            compact ? (
              <img
                src={`${card.holoStudio.basePath}/assets/preview.webp`}
                alt={card.zhName}
                draggable={false}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="relative h-full w-full overflow-hidden">
                <img
                  src={`${card.holoStudio.basePath}/assets/background.webp`}
                  alt={card.zhName}
                  draggable={false}
                  className="ptcg-holo-bg absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
                <img
                  src={`${card.holoStudio.basePath}/assets/subject.webp`}
                  alt={card.zhName}
                  draggable={false}
                  className="ptcg-holo-subject absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
                <img
                  src={`${card.holoStudio.basePath}/assets/text.webp`}
                  alt={card.zhName}
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
            )
          ) : !imgErr ? (
            <img
              src={tcgdexImg(card.image, compact ? 'low' : 'high')}
              alt={card.zhName}
              draggable={false}
              onError={() => setImgErr(true)}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-800 to-slate-950 p-3 text-center">
              <div className="text-xs font-mono text-slate-400">#{String(card.dexId).padStart(3, '0')}</div>
              <div className="mt-1 text-sm font-bold text-white">{card.zhName}</div>
              <div className="mt-0.5 text-xs text-slate-400">{card.enName}</div>
            </div>
          )}

          {/* Scheme B Multi-Layer Optical Foil, Reverse-Clipped Finish, and Pointer Glare */}
          <div className="ptcg-card__shine" />
          <div className="ptcg-card__finish" />
          <div className="ptcg-card__glare" />

          {/* Top HUD: Rarity & Finish Glass Pill + MIT Vector Element Type Badge */}
          <div className="pointer-events-none absolute top-1.5 right-1.5 left-1.5 z-10 flex items-start justify-between gap-1">
            <div className="flex flex-wrap items-center gap-1">
              <span
                className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-black tracking-wide shadow-md backdrop-blur-sm ${getRarityPillClass(
                  card.rarity
                )}`}
              >
                <span aria-hidden="true">{RARITY_SYMBOL[card.rarity]}</span>
                <span>{card.rarity}</span>
              </span>
              {finish !== 'normal' && (
                <span
                  className={`rounded-full border border-black/35 px-1.5 py-0.5 text-[9.5px] font-extrabold shadow-md ${
                    finish === 'masterball'
                      ? 'bg-fuchsia-600 text-white'
                      : finish === 'pokeball'
                      ? 'bg-rose-500/95 text-white'
                      : 'bg-sky-400 text-slate-950'
                  }`}
                >
                  {FINISH_LABELS[finish]}
                </span>
              )}
            </div>

            {card.dexId > 0 && (
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/45 p-1 shadow-md"
                style={{ backgroundColor: typeMeta.color }}
                title={`${typeMeta.zh}属性`}
              >
                <img
                  src={typeMeta.svg}
                  alt={typeMeta.zh}
                  draggable={false}
                  className="h-full w-full object-contain brightness-0 invert"
                />
              </span>
            )}
          </div>

          {typeof countBadge === 'number' && countBadge > 1 && (
            <span className="hud-text-shadow pointer-events-none absolute bottom-1.5 left-1.5 z-10 rounded-full border border-emerald-400/70 bg-slate-950/92 px-2 py-0.5 font-mono text-[11px] font-black text-emerald-300 shadow">
              ×{countBadge}
            </span>
          )}

          {card.holoStudio && (
            <span className="hud-text-shadow pointer-events-none absolute right-1.5 bottom-1.5 z-10 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-amber-300 ring-1 ring-amber-400/40 backdrop-blur">
              3D HOLO
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/90 p-2 transition hover:border-emerald-500/45">
      {/* Grading Slab Header */}
      {grade !== 'NONE' && (
        <div
          className={`mb-1.5 flex items-center justify-between rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider ${
            grade === '10BL'
              ? 'border border-amber-400/80 bg-gradient-to-r from-neutral-950 via-amber-500/30 to-neutral-950 text-amber-300'
              : grade === '10'
              ? 'bg-amber-400 text-slate-950'
              : grade === '9'
              ? 'bg-emerald-500/90 text-slate-950'
              : 'bg-slate-700 text-slate-200'
          }`}
        >
          <span>{grade === '10BL' ? '★ BLACK LABEL 10' : `GEM SLAB · ${grade}`}</span>
          <span>{grade === '10BL' ? '4.5x' : grade === '10' ? '2.1x' : ''}</span>
        </div>
      )}

      {/* Card Visual Frame (Focusable button when inspectable for keyboard/controller nav) */}
      {onInspect3D ? (
        <button
          type="button"
          className="relative block w-full cursor-pointer select-none rounded-lg p-0 text-left"
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          onClick={onInspect3D}
          aria-label={`鉴赏 ${card.zhName} ${card.rarity} 3D 全息卡面`}
          title="点击进入 360° 自由旋转 3D 全息鉴赏"
        >
          {cardInner}
        </button>
      ) : (
        <div
          className="relative w-full select-none"
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          {cardInner}
        </div>
      )}

      {/* Metadata & Price */}
      <div className="mt-2 flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold text-white">{card.zhName}</div>
          <div className="truncate text-xs text-slate-400">
            #{String(card.dexId).padStart(3, '0')} · {card.setId} · {typeMeta.zh}系 · {card.popTier}级
          </div>
        </div>
        {typeof price === 'number' && (
          <div className="shrink-0 text-right">
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-xs font-black text-emerald-300">
              ${price.toFixed(2)}
            </div>
          </div>
        )}
      </div>

      {footer && <div className="mt-2">{footer}</div>}
    </div>
  );
});
