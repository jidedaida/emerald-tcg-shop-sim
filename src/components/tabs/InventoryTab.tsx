import React, { useMemo, useState } from 'react';
import { Coins, Layers, Search } from 'lucide-react';
import type { CardTemplate, Finish, GameState, GradeRank, OwnedCard, SetId } from '../../types';
import { CATALOG, SET_DEFINITIONS } from '../../data/catalog';
import { getBulkSellPrice, getCardMarketPrice, RARITY_ORDER } from '../../engine/economy';
import { CardTile } from '../CardTile';

interface Props {
  state: GameState;
  listedUidSet: Set<string>;
  gradingFee: number;
  onInspect3D: (target: { card: CardTemplate; finish?: Finish; grade?: GradeRank }) => void;
  onListOnShelf: (card: OwnedCard) => void;
  onUnlist: (uid: string) => void;
  onQuickSellCard: (card: OwnedCard) => void;
  onToggleDisplayCase: (card: OwnedCard) => void;
  onSubmitGrading: (card: OwnedCard, expedited?: boolean) => void;
  onBulkClearCommons: () => void;
}

const PAGE_SIZE = 40;

export const InventoryTab: React.FC<Props> = ({
  state,
  listedUidSet,
  gradingFee,
  onInspect3D,
  onListOnShelf,
  onUnlist,
  onQuickSellCard,
  onToggleDisplayCase,
  onSubmitGrading,
  onBulkClearCommons,
}) => {
  const [rarityFilter, setRarityFilter] = useState<string>('ALL');
  const [setFilter, setSetFilter] = useState<'ALL' | SetId>('ALL');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'price' | 'rarity' | 'dex'>('price');
  const [stackIdentical, setStackIdentical] = useState(true);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const { displayItems, matchedCount, totalFilteredValue } = useMemo(() => {
    const q = query.trim().toLowerCase();
    let count = 0;
    let totalVal = 0;

    type SortableItem = {
      card: OwnedCard;
      count: number;
      unitPrice: number;
      rarityOrder: number;
      dexId: number;
    };

    const items: SortableItem[] = [];
    const groups = stackIdentical ? new Map<string, SortableItem>() : null;

    for (let i = 0; i < state.inventory.length; i++) {
      const c = state.inventory[i];
      const tpl = CATALOG.byId[c.templateId];
      if (!tpl) continue;
      if (setFilter !== 'ALL' && tpl.setId !== setFilter) continue;

      const isListed = listedUidSet.has(c.uid);
      if (rarityFilter === 'HIGH') {
        if (RARITY_ORDER[tpl.rarity] < RARITY_ORDER.RR && c.finish !== 'masterball') continue;
      } else if (rarityFilter === 'GRADED') {
        if (c.grade === 'NONE') continue;
      } else if (rarityFilter === 'UNLISTED') {
        if (isListed || c.inDisplayCase) continue;
      } else if (rarityFilter !== 'ALL') {
        if (tpl.rarity !== rarityFilter) continue;
      }

      if (q) {
        const match =
          tpl.zhName.toLowerCase().includes(q) ||
          tpl.enName.toLowerCase().includes(q) ||
          String(tpl.dexId).includes(q);
        if (!match) continue;
      }

      const unitPrice = getCardMarketPrice(c, state.activeEvent);
      count += 1;
      totalVal += unitPrice;

      if (groups) {
        // Keep individually listed, display-case, or graded cards ungrouped with their exact UIDs
        const key =
          isListed || c.inDisplayCase || c.grade !== 'NONE'
            ? `u:${c.uid}`
            : `${c.templateId}:${c.finish}`;
        const existing = groups.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          const entry: SortableItem = {
            card: c,
            count: 1,
            unitPrice,
            rarityOrder: RARITY_ORDER[tpl.rarity],
            dexId: tpl.dexId,
          };
          groups.set(key, entry);
          items.push(entry);
        }
      } else {
        items.push({
          card: c,
          count: 1,
          unitPrice,
          rarityOrder: RARITY_ORDER[tpl.rarity],
          dexId: tpl.dexId,
        });
      }
    }

    if (sortBy === 'price') {
      items.sort((a, b) => b.unitPrice - a.unitPrice || b.rarityOrder - a.rarityOrder || a.dexId - b.dexId);
    } else if (sortBy === 'rarity') {
      items.sort((a, b) => b.rarityOrder - a.rarityOrder || b.unitPrice - a.unitPrice || a.dexId - b.dexId);
    } else {
      items.sort((a, b) => a.dexId - b.dexId || b.unitPrice - a.unitPrice);
    }

    return {
      displayItems: items,
      matchedCount: count,
      totalFilteredValue: totalVal,
    };
  }, [state.inventory, setFilter, rarityFilter, query, sortBy, stackIdentical, state.activeEvent, listedUidSet]);

  const visibleSlice = displayItems.slice(0, visibleCount);
  const remaining = displayItems.length - visibleSlice.length;

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['ALL', '全部'],
                ['HIGH', '高罕/大师球'],
                ['GRADED', '已评级'],
                ['UNLISTED', '闲置未上架'],
                ['SAR', 'SAR'],
                ['UR', 'UR'],
                ['SR', 'SR'],
                ['AR', 'AR'],
                ['RR', 'RR'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setRarityFilter(k);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`min-h-[38px] cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  rarityFilter === k
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onBulkClearCommons}
            className="flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-4 py-2 text-xs sm:text-sm font-bold text-amber-200 hover:bg-amber-500/25 transition"
          >
            <Coins className="h-4 w-4" />
            一键 Bulk 清理 C/U 普通卡 (65%)
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="搜宝可梦名 / 编号..."
                className="min-h-[40px] w-48 rounded-xl border border-slate-700 bg-slate-950 py-1.5 pr-3 pl-9 text-xs sm:text-sm text-white"
              />
            </div>

            <select
              value={setFilter}
              onChange={(e) => {
                setSetFilter(e.target.value as 'ALL' | SetId);
                setVisibleCount(PAGE_SIZE);
              }}
              className="min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs sm:text-sm text-slate-100"
            >
              <option value="ALL">全部卡弹</option>
              {SET_DEFINITIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'price' | 'rarity' | 'dex')}
              className="min-h-[40px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs sm:text-sm text-slate-100"
            >
              <option value="price">按市场价从高到低</option>
              <option value="rarity">按稀有度排序</option>
              <option value="dex">按全国图鉴编号</option>
            </select>

            <button
              type="button"
              onClick={() => setStackIdentical((v) => !v)}
              className={`flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                stackIdentical
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Layers className="h-4 w-4" />
              {stackIdentical ? '同类折叠：开' : '同类折叠：关'}
            </button>
          </div>

          <div className="text-xs font-mono text-slate-400">
            匹配 <strong className="text-white">{matchedCount}</strong> 张 · 估值{' '}
            <strong className="text-emerald-400">${totalFilteredValue.toFixed(2)}</strong>
          </div>
        </div>
      </div>

      {visibleSlice.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 py-14 text-center text-sm text-slate-400">
          当前筛选下暂无卡牌。去【进货 & 拆包室】拆一包试试手气吧！
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {visibleSlice.map(({ card, count }) => {
              const tpl = CATALOG.byId[card.templateId];
              const isListed = listedUidSet.has(card.uid);
              const mPrice = getCardMarketPrice(card, state.activeEvent);
              const bulkP = getBulkSellPrice(card, state.activeEvent);
              return (
                <CardTile
                  key={card.uid}
                  card={tpl}
                  finish={card.finish}
                  grade={card.grade}
                  price={mPrice}
                  countBadge={count}
                  compact
                  onInspect3D={() => onInspect3D({ card: tpl, finish: card.finish, grade: card.grade })}
                  footer={
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {isListed ? (
                        <button
                          type="button"
                          onClick={() => onUnlist(card.uid)}
                          className="col-span-2 min-h-[36px] cursor-pointer rounded-lg bg-sky-500/20 px-2 py-1.5 font-bold text-sky-200 hover:bg-sky-500/30 transition"
                        >
                          ◆ 货架在售中 (下架)
                        </button>
                      ) : card.inDisplayCase ? (
                        <button
                          type="button"
                          onClick={() => onToggleDisplayCase(card)}
                          className="col-span-2 min-h-[36px] cursor-pointer rounded-lg bg-amber-500/20 px-2 py-1.5 font-bold text-amber-200 hover:bg-amber-500/30 transition"
                        >
                          ★ 展示柜锁定 (取出)
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onListOnShelf(card)}
                            className="min-h-[36px] cursor-pointer rounded-lg bg-emerald-500/20 py-1.5 font-bold text-emerald-200 hover:bg-emerald-500/30 transition"
                          >
                            上架零售
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickSellCard(card)}
                            className="min-h-[36px] cursor-pointer rounded-lg bg-slate-800 py-1.5 font-bold text-slate-200 hover:bg-slate-700 transition"
                          >
                            快卖 ${bulkP.toFixed(2)}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleDisplayCase(card)}
                            className="min-h-[36px] cursor-pointer rounded-lg bg-amber-500/15 py-1.5 font-bold text-amber-200 hover:bg-amber-500/25 transition"
                          >
                            锁入展柜
                          </button>
                          {card.grade === 'NONE' ? (
                            <button
                              type="button"
                              onClick={() => onSubmitGrading(card, false)}
                              className="min-h-[36px] cursor-pointer rounded-lg bg-indigo-500/20 py-1.5 font-bold text-indigo-200 hover:bg-indigo-500/30 transition"
                            >
                              {state.freeGradingVouchers > 0 ? '免费送检' : `评级 $${gradingFee}`}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onInspect3D({ card: tpl, finish: card.finish, grade: card.grade })}
                              className="min-h-[36px] cursor-pointer rounded-lg bg-white/15 py-1.5 font-bold text-white hover:bg-white/25 transition"
                            >
                              3D 砖鉴赏
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>

          {remaining > 0 && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-5 py-2 text-xs font-bold text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300"
              >
                加载更多（还有 {remaining} 组卡牌未显示）
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
