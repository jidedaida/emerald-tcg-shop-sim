import React, { useState } from 'react';
import type { CardTemplate, Finish, GradeRank, Rarity } from '../types';
import { tcgdexImg } from '../data/catalog';
import { FINISH_LABELS } from '../engine/economy';

interface Props {
  card: CardTemplate;
  finish?: Finish;
  grade?: GradeRank;
  price?: number;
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
  RR: 'ring-1 ring-indigo-400/75',
  ACE: 'ring-2 ring-pink-500/85 shadow-pink-500/25',
  AR: 'ring-2 ring-teal-400/85 shadow-teal-400/25',
  SR: 'ring-2 ring-purple-400/90 shadow-purple-500/30',
  S: 'ring-2 ring-cyan-400/85',
  SSR: 'ring-2 ring-fuchsia-400/90 shadow-fuchsia-500/35',
  SAR: 'ring-2 ring-amber-300 shadow-lg shadow-amber-400/35',
  UR: 'ring-2 ring-yellow-400 shadow-lg shadow-yellow-400/40',
};

export const CardTile: React.FC<Props> = ({
  card,
  finish = 'normal',
  grade = 'NONE',
  price,
  compact = false,
  disableTilt = false,
  onInspect3D,
  footer,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, active: false });
  const [imgErr, setImgErr] = useState(false);

  const isRainbowHolo = ['AR', 'SR', 'SSR', 'SAR', 'S'].includes(card.rarity);
  const isVerticalHolo = ['R', 'RR', 'ACE'].includes(card.rarity);
  const hasAnyHolo = isRainbowHolo || isVerticalHolo || card.rarity === 'UR' || finish !== 'normal';

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: -(ny - 0.5) * 18,
      ry: (nx - 0.5) * 20,
      mx: Math.round(nx * 100),
      my: Math.round(ny * 100),
      active: true,
    });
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
        onMouseLeave={() => setTilt({ rx: 0, ry: 0, mx: 50, my: 50, active: false })}
        onClick={onInspect3D}
        title={onInspect3D ? '点击进入 3D Holo Card Studio 全息鉴赏' : undefined}
      >
        <div
          className={`card-holo-inner relative h-full w-full overflow-hidden rounded-lg bg-slate-950 ${
            finish === 'masterball'
              ? 'ring-2 ring-fuchsia-400 shadow-lg shadow-fuchsia-500/35'
              : BORDER_GLOW[card.rarity] ?? 'ring-1 ring-slate-700'
          }`}
          style={
            {
              transform: disableTilt ? undefined : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              '--mx': `${tilt.mx}%`,
              '--my': `${tilt.my}%`,
              '--o': tilt.active ? 1 : 0,
            } as React.CSSProperties
          }
        >
          {card.holoStudio ? (
            <div className="relative h-full w-full">
              <img
                src={`${card.holoStudio.basePath}/assets/background.png`}
                alt={card.zhName}
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
              <img
                src={`${card.holoStudio.basePath}/assets/subject.png`}
                alt={card.zhName}
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  transform: `translate(${tilt.ry * 0.45}px, ${-tilt.rx * 0.45}px) scale(1.03)`,
                  transition: 'transform 0.14s ease-out',
                }}
                loading="lazy"
              />
              <img
                src={`${card.holoStudio.basePath}/assets/text.png`}
                alt={card.zhName}
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
            </div>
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

          {/* Pointer-tracked multi-tier holographic overlays (pokemon-cards-css inspired) */}
          {card.rarity === 'UR' && (
            <div className="holo-foil-gold pointer-events-none absolute inset-0" style={{ opacity: 0.82 }} />
          )}
          {card.rarity !== 'UR' && isRainbowHolo && (
            <div
              className="holo-foil-rainbow pointer-events-none absolute inset-0"
              style={{ opacity: card.rarity === 'SAR' || card.rarity === 'SSR' ? 0.68 : 0.46 }}
            />
          )}
          {card.rarity !== 'UR' && !isRainbowHolo && isVerticalHolo && (
            <div className="holo-foil-vertical pointer-events-none absolute inset-0" style={{ opacity: 0.42 }} />
          )}
          {finish === 'masterball' && (
            <div className="holo-foil-masterball pointer-events-none absolute inset-0" />
          )}
          {finish === 'pokeball' && (
            <div className="holo-foil-pokeball pointer-events-none absolute inset-0" />
          )}
          {hasAnyHolo && <div className="holo-glare pointer-events-none absolute inset-0" />}

          {/* Top-left Rarity Badge */}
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
};
