import React, { useMemo, useState } from 'react';
import { Ticket, Zap } from 'lucide-react';
import type { CardTemplate, Finish, GameState, GradeRank, OwnedCard } from '../../types';
import { CATALOG } from '../../data/catalog';
import {
  getCardMarketPrice,
  getConditionHint,
  getExpeditedGradingConfig,
  getGradingConfig,
} from '../../engine/economy';
import { CardTile } from '../CardTile';

interface Props {
  state: GameState;
  listedUidSet: Set<string>;
  onInspect3D: (target: { card: CardTemplate; finish?: Finish; grade?: GradeRank }) => void;
  onSubmitGrading: (card: OwnedCard, expedited: boolean) => void;
}

const PAGE_SIZE = 20;

export const GradingTab: React.FC<Props> = ({
  state,
  listedUidSet,
  onInspect3D,
  onSubmitGrading,
}) => {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const gradingCfg = getGradingConfig(state.upgrades);
  const expeditedCfg = getExpeditedGradingConfig(state.upgrades);
  const hasVoucher = state.freeGradingVouchers > 0;

  const eligibleRaw = useMemo(() => {
    return state.inventory
      .filter((c) => c.grade === 'NONE' && !c.inDisplayCase && !listedUidSet.has(c.uid))
      .sort((a, b) => getCardMarketPrice(b, state.activeEvent) - getCardMarketPrice(a, state.activeEvent));
  }, [state.inventory, listedUidSet, state.activeEvent]);

  const visibleSlice = eligibleRaw.slice(0, visibleCount);
  const remaining = eligibleRaw.length - visibleSlice.length;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white">
              🛡️ 卡牌送检评级中心（PSA / BGS 黑标二次博弈）
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              标准评级：<strong className="text-amber-300">${gradingCfg.fee} / {gradingCfg.days}天</strong> ·
              加急次日出分：<strong className="text-sky-300">${expeditedCfg.fee} / {expeditedCfg.days}天</strong> ·
              未筛选新卡的平均分布：7分(8%·0.65x) / 8分(22%·0.85x) / 9分(46%·1.15x) /{' '}
              <strong>10分金标(22%·2.1x)</strong> /{' '}
              <strong className="text-amber-300">10分黑标(2%·4.5x)</strong>。
              <span className="ml-1 text-sky-300">
                理论建议：仅对裸价 &gt; ${(gradingCfg.fee / 0.32).toFixed(0)} 的高价值卡送检！
              </span>
            </p>
          </div>
          {hasVoucher && (
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-400/15 px-3 py-1.5 text-xs font-black text-amber-200">
              <Ticket className="h-4 w-4" />
              免费评级券 ×{state.freeGradingVouchers}（下次标准送检自动抵扣）
            </div>
          )}
        </div>

        {/* Active Grading Queue */}
        <div className="mt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            正在送检队列 ({state.gradingQueue.length})
          </h3>
          {state.gradingQueue.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">当前没有在检卡牌。从下方挑选高价值裸卡寄送吧！</p>
          ) : (
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {state.gradingQueue.map((ord) => {
                const tpl = CATALOG.byId[ord.card.templateId];
                return (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between rounded-xl border border-indigo-500/30 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-white">
                        <span>{tpl.zhName}</span>
                        {ord.expedited && (
                          <span className="rounded bg-amber-400/20 px-1 py-0.5 text-[9px] font-black text-amber-300">
                            加急
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        裸卡市价 ${getCardMarketPrice(ord.card, state.activeEvent).toFixed(2)} · 实付 ${ord.feePaid}
                      </div>
                    </div>
                    <span className="rounded-lg bg-indigo-500/20 px-2.5 py-1 font-mono text-[11px] font-bold text-indigo-300">
                      还剩 {Math.max(1, ord.readyDay - state.day)} 天开盒
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Eligible Raw High-Value Cards */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-white">
            可送检裸卡（共 {eligibleRaw.length} 张 · 按市场估值排序）
            {state.upgrades.magnifier && (
              <span className="ml-2 rounded bg-amber-400/20 px-2 py-0.5 text-[11px] text-amber-300">
                🔍 专业品相放大镜已启用
              </span>
            )}
          </h3>
        </div>

        {visibleSlice.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 py-10 text-center text-xs text-slate-400">
            暂无可送检的闲置裸卡（货架在售和展示柜锁定的卡牌需先取下）。
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {visibleSlice.map((card) => {
                const tpl = CATALOG.byId[card.templateId];
                const mPrice = getCardMarketPrice(card, state.activeEvent);
                const hint = state.upgrades.magnifier ? getConditionHint(card.rawCondition) : null;
                return (
                  <CardTile
                    key={card.uid}
                    card={tpl}
                    finish={card.finish}
                    price={mPrice}
                    compact
                    onInspect3D={() => onInspect3D({ card: tpl, finish: card.finish })}
                    footer={
                      <div className="space-y-1.5">
                        {hint && <div className={`text-xs font-bold ${hint.color}`}>◆ {hint.label}</div>}
                        <button
                          type="button"
                          onClick={() => onSubmitGrading(card, false)}
                          disabled={!hasVoucher && state.cash < gradingCfg.fee}
                          className="min-h-[40px] w-full cursor-pointer rounded-xl bg-indigo-500 py-2 text-xs font-black text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40 transition"
                        >
                          {hasVoucher ? `免费券送检 (${gradingCfg.days}天)` : `标准 -$${gradingCfg.fee} (${gradingCfg.days}天)`}
                        </button>
                        {gradingCfg.days > 1 && (
                          <button
                            type="button"
                            onClick={() => onSubmitGrading(card, true)}
                            disabled={state.cash < expeditedCfg.fee}
                            className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-amber-400/45 bg-amber-400/15 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-40 transition"
                          >
                            <Zap className="h-3.5 w-3.5" />
                            加急次日 -${expeditedCfg.fee}
                          </button>
                        )}
                      </div>
                    }
                  />
                );
              })}
            </div>

            {remaining > 0 && (
              <div className="mt-4 flex justify-center">
                <button
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-5 py-2 text-xs font-bold text-slate-200 hover:border-indigo-400/50 hover:text-indigo-300"
                >
                  加载更多可送检裸卡（还有 {remaining} 张）
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
