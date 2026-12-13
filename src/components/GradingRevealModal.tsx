import React, { useState } from 'react';
import { Eye, PackageOpen, ShieldCheck, Sparkles, Check } from 'lucide-react';
import type { GradedRevealItem, MarketEvent, OwnedCard } from '../types';
import { CATALOG } from '../data/catalog';
import { getCardMarketPrice } from '../engine/economy';
import { packSfx } from '../utils/sfx';
import { CardTile } from './CardTile';

interface Props {
  items: GradedRevealItem[];
  activeEvent: MarketEvent;
  onInspect3D: (card: OwnedCard) => void;
  onClose: () => void;
}

export const GradingRevealModal: React.FC<Props> = ({
  items,
  activeEvent,
  onInspect3D,
  onClose,
}) => {
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  const revealOne = (item: GradedRevealItem) => {
    if (revealed.has(item.card.uid)) return;
    setRevealed((prev) => new Set(prev).add(item.card.uid));
    if (item.card.grade === '10BL') {
      packSfx.playRarityReveal('jackpot');
    } else if (item.card.grade === '10') {
      packSfx.playRarityReveal('high');
    } else if (item.card.grade === '9') {
      packSfx.playRarityReveal('mid');
    } else {
      packSfx.playCardFlick();
    }
  };

  const revealAll = () => {
    const next = new Set(items.map((i) => i.card.uid));
    setRevealed(next);
    const hasBL = items.some((i) => i.card.grade === '10BL');
    const has10 = items.some((i) => i.card.grade === '10');
    packSfx.playRarityReveal(hasBL ? 'jackpot' : has10 ? 'high' : 'mid');
  };

  const allRevealed = revealed.size >= items.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="晨间评级快递开盒出分"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-2 border-indigo-400/60 bg-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-base font-black text-indigo-200">
              <PackageOpen className="h-5 w-5 text-amber-300" />
              晨间评级快递到件 · 共 {items.length} 张待开盒出分！
            </div>
            <p className="text-xs text-slate-300">
              点击封箱逐张揭晓 EGA 评级分数，已评级的卡牌点击卡面可进入 360° 3D 亚克力砖鉴赏！
            </p>
          </div>
          {!allRevealed && (
            <button
              type="button"
              onClick={revealAll}
              className="min-h-[44px] cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-amber-300 transition"
            >
              ★ 一键全部拆封
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {items.map((item) => {
              const tpl = CATALOG.byId[item.card.templateId];
              if (!tpl) return null;
              const isOpen = revealed.has(item.card.uid);
              const newPrice = getCardMarketPrice(item.card, activeEvent);
              const netDelta = newPrice - item.rawPriceBefore - item.feePaid;

              if (!isOpen) {
                return (
                  <button
                    key={item.card.uid}
                    onClick={() => revealOne(item)}
                    className="group flex min-h-[290px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-indigo-500/60 bg-gradient-to-b from-indigo-950/50 to-slate-950 p-5 text-center transition hover:border-amber-400 hover:scale-[1.02]"
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300 group-hover:bg-amber-400/20 group-hover:text-amber-300 transition">
                      <ShieldCheck className="h-8 w-8" />
                    </div>
                    <div className="text-sm font-black text-white">{tpl.zhName}</div>
                    <div className="text-[11px] text-slate-400">
                      送检前裸价 ${item.rawPriceBefore.toFixed(2)} · 费 ${item.feePaid}
                    </div>
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/50 px-3 py-1 text-xs font-black text-amber-200 animate-pulse">
                      <Sparkles className="h-3.5 w-3.5" />
                      点击拆封看分！
                    </span>
                  </button>
                );
              }

              return (
                <CardTile
                  key={item.card.uid}
                  card={tpl}
                  finish={item.card.finish}
                  grade={item.card.grade}
                  price={newPrice}
                  compact
                  onInspect3D={() => onInspect3D(item.card)}
                  footer={
                    <div className="space-y-1.5 border-t border-slate-800 pt-2 text-[11px]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">评级净收益</span>
                        <span
                          className={`font-mono font-black ${
                            netDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {netDelta >= 0 ? `▲ +$${netDelta.toFixed(2)}` : `▼ -$${Math.abs(netDelta).toFixed(2)}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspect3D(item.card)}
                        className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-white/10 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition"
                      >
                        <Eye className="h-4 w-4" />
                        3D 亚克力砖鉴赏
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/70 px-5 py-3.5">
          <span className="text-xs text-slate-400">
            已开盒 {revealed.size} / {items.length} 张 · 所有评级卡已自动安全存入你的卡册库存
          </span>
          <button
            onClick={onClose}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
          >
            <Check className="h-4 w-4" />
            {allRevealed ? '收好回件' : '直接关闭'}
          </button>
        </div>
      </div>
    </div>
  );
};
