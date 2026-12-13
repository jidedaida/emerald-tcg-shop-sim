import React, { useEffect, useRef, useState } from 'react';
import type { CardTemplate, Finish, GradeRank, Rarity } from '../types';
import { tcgdexImg } from '../data/catalog';
import { FINISH_LABELS } from '../engine/economy';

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

const RARITY_BADGE: Record<Rarity, string> = {
  C: 'bg-slate-700 text-slate-200',
  U: 'bg-emerald-900/90 text-emerald-200',
  R: 'bg-sky-700 text-sky-100',
  RR: 'bg-indigo-600 text-white',
  ACE: 'bg-pink-600 text-white',
  S: 'bg-cyan-500 text-slate-950',
  AR: 'bg-teal-500 text-slate-950',
  SR: 'bg-purple-600 text-white',
  SSR: 'bg-fuchsia-500 text-white',
  SAR: 'bg-gradient-to-r from-pink-500 via-amber-400 to-cyan-400 text-slate-950',
  UR: 'bg-gradient-to-r from-amber-300 via-yellow-500 to-amber-200 text-slate-950',
};

const BORDER_GLOW: Partial<Record<Rarity, string>> = {
  R: 'ring-1 ring-sky-400/60',
  RR: 'ring-2 ring-indigo-400/80 shadow-indigo-500/20',
  ACE: 'ring-2 ring-pink-500/90 shadow-pink-500/30',
  AR: 'ring-2 ring-teal-400/85 shadow-teal-400/25',
  SR: 'ring-2 ring-purple-400/90 shadow-purple-500/30',
  S: 'ring-2 ring-cyan-300/85',
  SSR: 'ring-2 ring-fuchsia-400/90 shadow-fuchsia-500/35',
  SAR: 'ring-2 ring-amber-300 shadow-lg shadow-amber-400/35',
  UR: 'ring-2 ring-yellow-400 shadow-lg shadow-yellow-400/45',
};

function getRarityFoilOverlay(rarity: Rarity): { className: string; opacity: number } | null {
  switch (rarity) {
    case 'C':
    case 'U':
      return null;
    case 'R':
      return { className: 'holo-tier-r', opacity: 0.44 };
    case 'RR':
      return { className: 'holo-tier-rr', opacity: 0.56 };
    case 'ACE':
      return { className: 'holo-tier-ace', opacity: 0.66 };
    case 'AR':
      return { className: 'holo-tier-ar', opacity: 0.46 };
    case 'S':
      return { className: 'holo-tier-shiny', opacity: 0.58 };
    case 'SR':
      return { className: 'holo-tier-sr', opacity: 0.62 };
    case 'SSR':
      return { className: 'holo-tier-shiny', opacity: 0.72 };
    case 'SAR':
      return { className: 'holo-tier-sar', opacity: 0.72 };
    case 'UR':
      return { className: 'holo-tier-ur', opacity: 0.84 };
  }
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
  const innerRef = useRef<HTMLDivElement>(null);
  const subjectRef = useRef<HTMLImageElement>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setImgErr(false);
  }, [card.id]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const rarityFoil = getRarityFoilOverlay(card.rarity);
  const hasAnyHolo = Boolean(rarityFoil) || finish !== 'normal';

  const applyTilt = (rx: number, ry: number, mx: number, my: number, active: boolean) => {
    const inner = innerRef.current;
    if (!inner) return;
    inner.style.transform = disableTilt ? '' : `rotateX(${rx}deg) rotateY(${ry}deg)`;
    inner.style.setProperty('--mx', `${mx}%`);
    inner.style.setProperty('--my', `${my}%`);
    inner.style.setProperty('--o', active ? '1' : '0');
    if (subjectRef.current) {
      subjectRef.current.style.transform = `translate(${ry * 0.45}px, ${-rx * 0.45}px) scale(1.03)`;
    }
  };

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rx = -(ny - 0.5) * 18;
    const ry = (nx - 0.5) * 20;
    const mx = Math.round(nx * 100);
    const my = Math.round(ny * 100);

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      applyTilt(rx, ry, mx, my, true);
    });
  };

  const onLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    applyTilt(0, 0, 50, 50, false);
  };

  return (
    <div className="flex flex-col rounded-xl bg-slate-900/90 p-2 border border-slate-800 hover:border-slate-600 transition">
      {/* Grading Slab Header */}
      {grade !== 'NONE' && (
        <div
          className={`mb-1.5 flex items-center justify-between rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider ${
            grade === '10BL'
              ? 'bg-gradient-to-r from-neutral-950 via-amber-500/30 to-neutral-950 text-amber-300 border border-amber-400/80'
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

      {/* Card Visual Frame */}
      <div
        className="card-holo-wrap relative aspect-[2/3] w-full cursor-pointer select-none"
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        onClick={onInspect3D}
        title={onInspect3D ? '点击进入 360° 自由旋转 3D 全息鉴赏' : undefined}
      >
        <div
          ref={innerRef}
          className={`card-holo-inner relative h-full w-full overflow-hidden rounded-lg bg-slate-950 ${
            finish === 'masterball'
              ? 'ring-2 ring-fuchsia-400 shadow-lg shadow-fuchsia-500/40'
              : finish === 'pokeball'
              ? 'ring-1 ring-rose-300/80'
              : BORDER_GLOW[card.rarity] ?? 'ring-1 ring-slate-700'
          }`}
        >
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
              <div className="relative h-full w-full">
                <img
                  src={`${card.holoStudio.basePath}/assets/background.webp`}
                  alt={card.zhName}
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
                <img
                  ref={subjectRef}
                  src={`${card.holoStudio.basePath}/assets/subject.webp`}
                  alt={card.zhName}
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover"
                  style={{
                    transform: 'scale(1.03)',
                    transition: 'transform 0.14s ease-out',
                  }}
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
              <div className="mt-0.5 text-[10px] text-slate-400">{card.enName}</div>
            </div>
          )}

          {/* 1. True Rarity-Tiered Craftsmanship Layer */}
          {rarityFoil ? (
            <div
              className={`${rarityFoil.className} pointer-events-none absolute inset-0`}
              style={{ opacity: rarityFoil.opacity }}
            />
          ) : (
            finish === 'normal' && <div className="holo-matte-paper pointer-events-none absolute inset-0" />
          )}

          {/* 2. True Full-Card Tiled Watermark Foil Layer (Poké Ball / Master Ball / Mirror) */}
          {finish === 'masterball' && (
            <div className="holo-pattern-masterball pointer-events-none absolute inset-0" />
          )}
          {finish === 'pokeball' && (
            <div className="holo-pattern-pokeball pointer-events-none absolute inset-0" />
          )}
          {finish === 'mirror' && (
            <div className="holo-pattern-mirror pointer-events-none absolute inset-0" />
          )}

          {/* 3. Pointer-tracked specular highlight */}
          {hasAnyHolo && <div className="holo-glare pointer-events-none absolute inset-0" />}

          {/* Top-left Rarity & Finish Badges */}
          <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
            <span className={`rounded px-1.5 py-0.5 text-[10px] font-black shadow ${RARITY_BADGE[card.rarity]}`}>
              {card.rarity}
            </span>
            {finish !== 'normal' && (
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-bold shadow ${
                  finish === 'masterball'
                    ? 'bg-fuchsia-600 text-white'
                    : finish === 'pokeball'
                    ? 'bg-rose-500/90 text-white'
                    : 'bg-sky-400 text-slate-950'
                }`}
              >
                {FINISH_LABELS[finish]}
              </span>
            )}
          </div>

          {typeof countBadge === 'number' && countBadge > 1 && (
            <span className="absolute top-1.5 right-1.5 rounded-full bg-slate-950/90 border border-emerald-400/60 px-2 py-0.5 font-mono text-[10px] font-black text-emerald-300 shadow">
              ×{countBadge}
            </span>
          )}

          {card.holoStudio && (
            <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-amber-300 backdrop-blur">
              3D HOLO
            </span>
          )}
        </div>
      </div>

      {/* Metadata & Price */}
      <div className="mt-2 flex items-start justify-between gap-1">
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-slate-100">{card.zhName}</div>
          <div className="truncate text-[10px] text-slate-400">
            #{String(card.dexId).padStart(3, '0')} · {card.setId} · {card.popTier}级
          </div>
        </div>
        {typeof price === 'number' && (
          <div className="shrink-0 text-right">
            <div className="font-mono text-xs font-extrabold text-emerald-400">${price.toFixed(2)}</div>
          </div>
        )}
      </div>

      {footer && <div className="mt-2">{footer}</div>}
    </div>
  );
});
