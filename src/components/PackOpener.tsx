import React, { useMemo, useState } from 'react';
import { Sparkles, Zap, Eye, Coins, Check } from 'lucide-react';
import type { MarketEvent, OwnedCard, Rarity, SetId } from '../types';
import { CATALOG, SET_DEFINITIONS } from '../data/catalog';
import {
  getBulkSellPrice,
  getCardMarketPrice,
  PackResult,
  RARITY_ORDER,
} from '../engine/economy';
import { CardTile } from './CardTile';

interface Props {
  setId: SetId;
  packs: PackResult[];
  activeEvent: MarketEvent;
  fastMode?: boolean;
  onInspect3D: (card: OwnedCard) => void;
  onFinish: (keepCards: OwnedCard[], bulkSoldCash: number) => void;
}

function getEdgePeekStyle(rarity: Rarity, isMasterBall: boolean): { color: string; hint: string } | null {
  if (rarity === 'UR') return { color: 'from-amber-300 via-yellow-400 to-amber-500', hint: '✨ 背面透出耀眼黑金边纹！' };
  if (rarity === 'SAR') return { color: 'from-pink-500 via-amber-300 to-cyan-400', hint: '🌈 背面闪现彩虹碎钻 SAR 边框！' };
  if (rarity === 'SSR' || rarity === 'SR') return { color: 'from-purple-500 via-fuchsia-400 to-indigo-400', hint: '⚡ 背面出现全图浮雕闪边！' };
  if (isMasterBall) return { color: 'from-fuchsia-500 via-purple-400 to-pink-400', hint: '🟣 背面透出大师球紫光！' };
  if (rarity === 'AR' || rarity === 'S') return { color: 'from-teal-400 via-emerald-300 to-cyan-300', hint: '🎨 背面隐约可见无框全图插画边！' };
  if (rarity === 'ACE') return { color: 'from-pink-500 to-rose-500', hint: '💗 背面露出标志性桃红色边框！' };
  if (rarity === 'RR') return { color: 'from-indigo-400 to-sky-400', hint: '💠 背面闪过银亮星光边！' };
  return null;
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

  // Stage: 'sealed' (tear pack) -> 'revealing' (card by card) -> 'summary'
  const [stage, setStage] = useState<'sealed' | 'revealing' | 'summary'>(
    isBox && fastMode ? 'summary' : 'sealed'
  );
  const [cardIdx, setCardIdx] = useState(0);

  const allCards = useMemo(() => packs.flatMap((p) => p.cards), [packs]);
  const hasGodPack = useMemo(() => packs.some((p) => p.isGodPack), [packs]);

  const singlePack = packs[0];
  const currentCard = singlePack?.cards[cardIdx];
  const nextCard = singlePack?.cards[cardIdx + 1];
  const nextTpl = nextCard ? CATALOG.byId[nextCard.templateId] : null;
  const peek = nextCard && nextTpl ? getEdgePeekStyle(nextTpl.rarity, nextCard.finish === 'masterball') : null;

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

  const handleNextCard = () => {
    if (!singlePack) return;
    if (cardIdx + 1 < singlePack.cards.length) {
      setCardIdx(cardIdx + 1);
    } else {
      setStage('summary');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/92 p-4 backdrop-blur-md">
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        {/* Top Banner */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black tracking-wide text-emerald-400">
                {isBox ? `整盒开箱 (${packs.length} 包 · 共 ${allCards.length} 张)` : `${setDef.name} · 散包拆封`}
              </span>
              {hasGodPack && (
                <span className="animate-bounce rounded-full bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-300 px-2.5 py-0.5 text-xs font-black text-slate-950">
                  ★ GOD PACK 神包降临！★
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400">
              {stage === 'sealed' && '点击卡包沿虚线撕开封口'}
              {stage === 'revealing' && `第 ${cardIdx + 1} / ${singlePack.cards.length} 张 · 点击卡面或按钮翻开下一张`}
              {stage === 'summary' && `本次开出总市场估值 $${totalMarketValue.toFixed(2)} · 高罕命中 ${boxHits.length} 张`}
            </div>
          </div>

          {stage === 'revealing' && (
            <button
              onClick={() => setStage('summary')}
              className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:bg-slate-800"
            >
              跳过直接总览
            </button>
          )}
        </div>

        {/* STAGE 1: SEALED BOOSTER PACK */}
        {stage === 'sealed' && (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 py-12">
            <button
              onClick={() => setStage(isBox ? 'summary' : 'revealing')}
              className="pack-glow group relative flex h-[380px] w-[250px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border-2 border-emerald-400/70 bg-slate-950 p-5 text-left transition duration-300 hover:scale-105"
            >
              {setDef.coverImage && (
                <img
                  src={setDef.coverImage}
                  alt={setDef.name}
                  className="absolute inset-0 h-full w-full object-cover opacity-55 transition duration-500 group-hover:scale-110"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-slate-950/75" />

              {/* Tear Strip */}
              <div className="relative z-10 flex items-center justify-between border-b border-dashed border-amber-300/70 pb-2 text-[10px] font-bold tracking-widest text-amber-300">
                <span>✂ TEAR HERE</span>
                <span>{isBox ? `${packs.length} PACKS BOX` : `${setDef.cardsPerPack} CARDS`}</span>
              </div>

              <div className="relative z-10">
                <div className={`inline-block rounded bg-gradient-to-r px-2 py-0.5 text-[10px] font-black text-slate-950 ${setDef.badgeGradient}`}>
                  POKÉMON EMERALD TCG
                </div>
                <h3 className="mt-2 text-lg font-black leading-tight text-white">{setDef.name}</h3>
                <p className="mt-1 text-[11px] text-slate-300">{setDef.subtitle}</p>
              </div>

              <div className="relative z-10 flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-black text-slate-950 shadow-lg transition group-hover:bg-emerald-400">
                <Sparkles className="h-4 w-4" />
                {isBox ? '撕开整盒封膜！' : '点击撕开卡包！'}
              </div>
            </button>
          </div>
        )}

        {/* STAGE 2: SINGLE PACK CARD-BY-CARD WITH EDGE PEEK */}
        {stage === 'revealing' && currentCard && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
            {peek && (
              <div className="flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-4 py-1 text-xs font-bold text-amber-200 animate-pulse">
                <Zap className="h-3.5 w-3.5 text-amber-300" />
                {peek.hint}
              </div>
            )}

            <div className="relative w-[250px] sm:w-[270px]">
              {/* Next Card Edge Peek Layer behind current card */}
              {nextCard && (
                <div
                  className={`pointer-events-none absolute -top-2.5 left-3 right-3 h-5 rounded-t-xl bg-gradient-to-r opacity-90 shadow-lg ${
                    peek ? peek.color : 'from-slate-600 to-slate-700'
                  }`}
                />
              )}

              <CardTile
                card={CATALOG.byId[currentCard.templateId]}
                finish={currentCard.finish}
                grade={currentCard.grade}
                price={getCardMarketPrice(currentCard, activeEvent)}
                onInspect3D={() => onInspect3D(currentCard)}
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => onInspect3D(currentCard)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                <Eye className="h-4 w-4" />
                3D 全息鉴赏
              </button>
              <button
                onClick={handleNextCard}
                className="cursor-pointer rounded-xl bg-emerald-500 px-7 py-2.5 text-sm font-black text-slate-950 shadow-lg hover:bg-emerald-400"
              >
                {cardIdx + 1 < singlePack.cards.length ? '翻开下一张 →' : '查看本包战果 ✓'}
              </button>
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
