import React, { useState } from 'react';
import { AlertTriangle, Crown } from 'lucide-react';
import type { CardTemplate, Finish, GameState, GradeRank, OwnedCard } from '../../types';
import { CATALOG } from '../../data/catalog';
import { getCardMarketPrice, getPriceTierFeedback } from '../../engine/economy';
import { CardTile } from '../CardTile';

interface Props {
  state: GameState;
  shopLv: number;
  shelfCap: number;
  displayCap: number;
  displayStats: {
    totalValue: number;
    effectiveValue: number;
    visitorBonus: number;
    repToleranceBonus: number;
    vipWeightMult: number;
  };
  cardByUid: Map<string, OwnedCard>;
  onInspect3D: (target: { card: CardTemplate; finish?: Finish; grade?: GradeRank }) => void;
  onAcceptVipOffer: () => void;
  onDeclineVipOffer: () => void;
  onQuickListTopCards: () => void;
  onSmartPriceAll: () => void;
  onUpdateShelfPrice: (uid: string, ratio: number) => void;
  onUnlist: (uid: string) => void;
  onToggleDisplayCase: (card: OwnedCard) => void;
}

export const ShopTab: React.FC<Props> = ({
  state,
  shopLv,
  shelfCap,
  displayCap,
  displayStats,
  cardByUid,
  onInspect3D,
  onAcceptVipOffer,
  onDeclineVipOffer,
  onQuickListTopCards,
  onSmartPriceAll,
  onUpdateShelfPrice,
  onUnlist,
  onToggleDisplayCase,
}) => {
  const [showAllSales, setShowAllSales] = useState(false);
  const displayCards = state.inventory.filter((c) => c.inDisplayCase);
  const recent = state.recentSummaries ?? [];
  const maxTrendVal = Math.max(1, ...recent.map((r) => r.grossSales + r.tableIncome));

  return (
    <div className="space-y-6">
      {/* VIP Special Event Offer */}
      {state.pendingVipOffer && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-amber-400/70 bg-gradient-to-r from-amber-950/50 via-slate-900 to-rose-950/40 p-4 shadow-lg">
          <div className="flex items-center gap-3">
            <Crown className="h-8 w-8 text-amber-300 shrink-0" />
            <div>
              <div className="text-sm font-black text-amber-300">
                {state.pendingVipOffer.title}（{state.pendingVipOffer.npcName}）
              </div>
              <p className="text-xs text-slate-200">{state.pendingVipOffer.description}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onAcceptVipOffer}
              className="min-h-[44px] cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-slate-950 hover:bg-amber-300 transition"
            >
              ◆ 立即成交 +${state.pendingVipOffer.offerPrice.toFixed(2)}
            </button>
            <button
              type="button"
              onClick={onDeclineVipOffer}
              className="min-h-[44px] cursor-pointer rounded-xl border border-slate-700 px-4 py-2 text-sm font-bold text-slate-200 hover:bg-slate-800 transition"
            >
              婉拒保留
            </button>
          </div>
        </div>
      )}

      {/* Yesterday Summary Report & 14-Day Revenue Sparkline */}
      {state.lastDaySummary && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-white">
              📊 Day {state.lastDaySummary.day} 营业结算报告
            </h3>
            <div className="flex flex-wrap gap-3 text-xs font-mono">
              <span className="text-slate-300">进店客流：{state.lastDaySummary.visitors}人</span>
              <span className="text-emerald-400">零售：+${state.lastDaySummary.grossSales.toFixed(2)}</span>
              {state.lastDaySummary.tableIncome > 0 && (
                <span className="text-sky-300">对战桌：+${state.lastDaySummary.tableIncome}</span>
              )}
              {(state.lastDaySummary.reliefBonus ?? 0) > 0 && (
                <span className="text-amber-300">大木调研补贴：+${state.lastDaySummary.reliefBonus}</span>
              )}
              {state.lastDaySummary.maintenanceCost > 0 && (
                <span className="text-rose-400">电费：-${state.lastDaySummary.maintenanceCost}</span>
              )}
              <span className="text-amber-300">声望：+{state.lastDaySummary.repGained}</span>
            </div>
          </div>

          {state.lastDaySummary.sales.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {(showAllSales ? state.lastDaySummary.sales : state.lastDaySummary.sales.slice(0, 9)).map((s, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate text-slate-200">
                      <span className="text-slate-400">{s.customerName}</span> 买走{' '}
                      <span className="font-bold text-white">{s.cardName}</span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono font-bold text-emerald-400">
                      +${s.soldPrice.toFixed(2)} ({Math.round(s.priceRatio * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
              {state.lastDaySummary.sales.length > 9 && (
                <button
                  onClick={() => setShowAllSales((v) => !v)}
                  className="cursor-pointer text-[11px] font-bold text-emerald-300 hover:underline"
                >
                  {showAllSales
                    ? '收起成交明细'
                    : `展开全部 ${state.lastDaySummary.sales.length} 笔成交（还有 ${state.lastDaySummary.sales.length - 9} 笔）`}
                </button>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">
              昨日暂无成交。提示：去【拆包室】开包，然后把卡上架到下方货架并调整合理溢价倍率！
            </p>
          )}

          {/* Compact Recent Revenue Bar Chart */}
          {recent.length >= 2 && (
            <div className="border-t border-slate-800/80 pt-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>近 {recent.length} 日营业收入趋势（零售 + 对战桌）</span>
                <span className="font-mono text-emerald-300">
                  累计总流水：${state.totalRevenue.toFixed(2)}
                </span>
              </div>
              <div className="flex h-14 items-end gap-1.5">
                {recent.map((d) => {
                  const total = d.grossSales + d.tableIncome;
                  const hPct = Math.max(8, Math.round((total / maxTrendVal) * 100));
                  return (
                    <div
                      key={d.day}
                      title={`Day ${d.day}: 进店 ${d.visitors} 人 · 成交 ${d.sales.length} 单 · 总收入 $${total.toFixed(2)}`}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <div className="flex h-10 w-full items-end rounded bg-slate-950/70 p-0.5">
                        <div
                          className="w-full rounded-sm bg-gradient-to-t from-emerald-600 to-teal-300 transition-all"
                          style={{ height: `${hPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[9px] text-slate-500">D{d.day}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Retail Shelf Section */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-white">
              🏪 单卡零售货架（{state.shelf.length} / {shelfCap} 格）
            </h2>
            <p className="text-xs text-slate-400">
              不同客群对溢价容忍度不同：竞技党(RR/ACE) 偏好 100~104%，图鉴党(AR/大师球·Lv.2) 偏好 112~118%，土豪 VIP(SAR/UR/10分·Lv.4) 可接受 120~128%！
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onQuickListTopCards}
              className="min-h-[42px] cursor-pointer rounded-xl bg-emerald-500/20 border border-emerald-500/45 px-4 py-2 text-xs sm:text-sm font-bold text-emerald-200 hover:bg-emerald-500/30 transition"
            >
              + 自动上架高价闲置卡
            </button>
            {state.upgrades.smartPricer && state.shelf.length > 0 && (
              <button
                type="button"
                onClick={onSmartPriceAll}
                className="min-h-[42px] cursor-pointer rounded-xl bg-amber-400/20 border border-amber-400/50 px-4 py-2 text-xs sm:text-sm font-bold text-amber-200 hover:bg-amber-400/30 transition"
              >
                ★ 一键智能最优定价
              </button>
            )}
          </div>
        </div>

        {state.shelf.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 py-10 text-center text-sm text-slate-400">
            货架空空如也！点击上方「自动上架高价闲置卡」或前往【卡册库存】挑选卡牌上架。
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3.5 md:grid-cols-3 lg:grid-cols-4">
            {state.shelf.map((listing) => {
              const card = cardByUid.get(listing.cardUid);
              if (!card) return null;
              const tpl = CATALOG.byId[card.templateId];
              const mPrice = getCardMarketPrice(card, state.activeEvent);
              const askPrice = mPrice * listing.priceRatio;
              const fb = getPriceTierFeedback(card, listing.priceRatio, displayStats.repToleranceBonus, shopLv);
              const tierShape = fb.chancePct >= 60 ? '◆' : fb.chancePct >= 30 ? '●' : '▲';
              return (
                <CardTile
                  key={listing.cardUid}
                  card={tpl}
                  finish={card.finish}
                  grade={card.grade}
                  price={askPrice}
                  compact
                  onInspect3D={() => onInspect3D({ card: tpl, finish: card.finish, grade: card.grade })}
                  footer={
                    <div className="space-y-1.5 sm:space-y-2 border-t border-slate-800 pt-1.5 sm:pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-xs">
                        <span className={`font-bold ${fb.color}`}>
                          <span aria-hidden="true" className="mr-0.5">{tierShape}</span>
                          {fb.label}
                        </span>
                        <span className="text-slate-300 font-medium">
                          {fb.targetName} {fb.chancePct}%
                        </span>
                      </div>
                      {fb.lockedWarning && (
                        <div className="flex items-start gap-1 rounded-lg bg-amber-500/15 px-1.5 py-1 text-[10px] leading-tight sm:px-2 sm:text-xs text-amber-200">
                          <AlertTriangle className="mt-0.5 h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                          <span>{fb.lockedWarning}（建议先放展柜攒声望）</span>
                        </div>
                      )}
                      <input
                        type="range"
                        aria-label={`调整 ${tpl.zhName} 标价倍率`}
                        min={0.9}
                        max={1.35}
                        step={0.01}
                        value={listing.priceRatio}
                        onChange={(e) => onUpdateShelfPrice(listing.cardUid, Number(e.target.value))}
                        className="h-5 sm:h-6 w-full cursor-pointer accent-emerald-400"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-xs text-slate-300">
                        <span className="truncate">
                          市价 ${mPrice.toFixed(2)} ×{' '}
                          <strong className="text-white">{Math.round(listing.priceRatio * 100)}%</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => onUnlist(listing.cardUid)}
                          className="min-h-[28px] sm:min-h-[34px] cursor-pointer rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition"
                        >
                          下架
                        </button>
                      </div>
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Display Case Prestige Section */}
      <section className="rounded-2xl border border-amber-500/30 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-amber-300">
              🏆 镇店之宝展示柜（{displayCards.length} / {displayCap} 格）
            </h2>
            <p className="text-xs text-slate-400">
              把不舍得卖的 SAR / UR / 10分黑标卡锁入展示柜，转化为全店客流、VIP 权重与溢价容忍度加成！
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <span className="rounded-lg bg-slate-950 px-2.5 py-1 text-amber-300">
              展柜估值：${displayStats.totalValue.toFixed(2)}
            </span>
            <span className="rounded-lg bg-slate-950 px-2.5 py-1 text-emerald-300">
              客流 +{displayStats.visitorBonus}
            </span>
            <span className="rounded-lg bg-slate-950 px-2.5 py-1 text-sky-300">
              全店容忍 +{Math.round(displayStats.repToleranceBonus * 100)}%
            </span>
            <span className="rounded-lg bg-slate-950 px-2.5 py-1 text-fuchsia-300">
              VIP权重 ×{displayStats.vipWeightMult.toFixed(1)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {displayCards.map((c) => {
            const tpl = CATALOG.byId[c.templateId];
            return (
              <CardTile
                key={c.uid}
                card={tpl}
                finish={c.finish}
                grade={c.grade}
                price={getCardMarketPrice(c, state.activeEvent)}
                compact
                onInspect3D={() => onInspect3D({ card: tpl, finish: c.finish, grade: c.grade })}
                footer={
                  <button
                    onClick={() => onToggleDisplayCase(c)}
                    className="w-full cursor-pointer rounded bg-slate-800 py-1 text-[10px] font-bold text-slate-300 hover:bg-slate-700"
                  >
                    取出展示柜
                  </button>
                }
              />
            );
          })}
          {displayCards.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-slate-700 py-6 text-center text-xs text-slate-400">
              前往【卡册库存】点击高罕卡牌上的「锁入展柜」，即可启动镇店声望光环！
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
