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
  RR: 'ring-1 ring-indigo-400/70',
  ACE: 'ring-2 ring-pink-500/80 shadow-pink-500/20',
  AR: 'ring-2 ring-teal-400/80 shadow-teal-400/20',
  SR: 'ring-2 ring-purple-400/85 shadow-purple-500/25',
  S: 'ring-2 ring-cyan-400/80',
  SSR: 'ring-2 ring-fuchsia-400/90 shadow-fuchsia-500/30',
  SAR: 'ring-2 ring-amber-300 shadow-lg shadow-amber-400/30',
  UR: 'ring-2 ring-yellow-400 shadow-lg shadow-yellow-400/35',
};

export const CardTile: React.FC<Props> = ({
  card,
  finish = 'normal',
  grade = 'NONE',
  price,
  compact = false,
  onInspect3D,
  footer,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [imgErr, setImgErr] = useState(false);

  const isHolo =
    ['R', 'RR', 'ACE', 'S', 'AR', 'SR', 'SSR', 'SAR', 'UR'].includes(card.rarity) ||
    finish !== 'normal';

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 14, ry: px * 16 });
  };

  return (
    <div className="flex flex-col rounded-xl bg-slate-900/85 p-2 border border-slate-800 hover:border-slate-600 transition">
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
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        onClick={onInspect3D}
        title={onInspect3D ? '点击进入 3D Holo Card Studio 全息鉴赏' : undefined}
      >
        <div
          className={`card-holo-inner relative h-full w-full overflow-hidden rounded-lg bg-slate-950 ${
            finish === 'masterball'
              ? 'ring-2 ring-fuchsia-400 shadow-lg shadow-fuchsia-500/30'
              : BORDER_GLOW[card.rarity] ?? 'ring-1 ring-slate-700'
          }`}
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
        >
          {card.holoStudio ? (
            /* Compose real 4-layer Holo Card Studio artwork seamlessly in thumbnail */
            <div className="relative h-full w-full">
              <img
                src={`${card.holoStudio.basePath}/assets/background.png`}
                alt={card.zhName}
                className="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
              <img
                src={`${card.holoStudio.basePath}/assets/subject.png`}
                alt={card.zhName}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  transform: `translate(${tilt.ry * 0.4}px, ${-tilt.rx * 0.4}px) scale(1.03)`,
                  transition: 'transform 0.14s ease-out',
                }}
                loading="lazy"
              />
              <img
                src={`${card.holoStudio.basePath}/assets/text.png`}
                alt={card.zhName}
                className="absolute inset-0 h-full w-full object-cover"
                loading="lazy"
              />
            </div>
          ) : !imgErr ? (
            <img
              src={tcgdexImg(card.image, compact ? 'low' : 'high')}
              alt={card.zhName}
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

          {/* Holographic / Foil Overlays */}
          {card.rarity === 'UR' && <div className="holo-foil-gold pointer-events-none absolute inset-0" />}
          {isHolo && card.rarity !== 'UR' && (
            <div
              className={`pointer-events-none absolute inset-0 ${
                finish === 'masterball'
                  ? 'holo-foil-masterball'
                  : finish === 'pokeball'
                  ? 'holo-foil-pokeball'
                  : 'holo-foil-rainbow'
              }`}
              style={{ opacity: ['SAR', 'SSR', 'SR', 'AR'].includes(card.rarity) ? 0.85 : 0.45 }}
            />
          )}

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
