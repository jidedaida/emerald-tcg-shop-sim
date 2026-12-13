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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.inventory
      .filter((c) => {
        const tpl = CATALOG.byId[c.templateId];
        if (!tpl) return false;
        if (setFilter !== 'ALL' && tpl.setId !== setFilter) return false;
        if (rarityFilter === 'HIGH') {
          if (RARITY_ORDER[tpl.rarity] < RARITY_ORDER.RR && c.finish !== 'masterball') return false;
        } else if (rarityFilter === 'GRADED') {
          if (c.grade === 'NONE') return false;
        } else if (rarityFilter === 'UNLISTED') {
          if (listedUidSet.has(c.uid) || c.inDisplayCase) return false;
        } else if (rarityFilter !== 'ALL') {
          if (tpl.rarity !== rarityFilter) return false;
        }
        if (q) {
          const match =
            tpl.zhName.toLowerCase().includes(q) ||
            tpl.enName.toLowerCase().includes(q) ||
            String(tpl.dexId).includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ta = CATALOG.byId[a.templateId];
        const tb = CATALOG.byId[b.templateId];
        if (sortBy === 'price') return getCardMarketPrice(b, state.activeEvent) - getCardMarketPrice(a, state.activeEvent);
        if (sortBy === 'rarity') return RARITY_ORDER[tb.rarity] - RARITY_ORDER[ta.rarity];
        return ta.dexId - tb.dexId;
      });
  }, [state.inventory, setFilter, rarityFilter, query, sortBy, state.activeEvent, listedUidSet]);

  const displayItems = useMemo(() => {
    if (!stackIdentical) {
      return filtered.map((card) => ({ card, count: 1 }));
    }
    const groups = new Map<string, { card: OwnedCard; count: number }>();
    for (const c of filtered) {
      const status = listedUidSet.has(c.uid) ? 'L' : c.inDisplayCase ? 'D' : 'I';
      // Don't collapse individually listed or display-case cards so controls stay unambiguous
      const key =
        status !== 'I' || c.grade !== 'NONE'
          ? `u:${c.uid}`
          : `${c.templateId}:${c.finish}:${c.grade}`;
      const existing = groups.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groups.set(key, { card: c, count: 1 });
      }
    }
    return Array.from(groups.values());
  }, [filtered, stackIdentical, listedUidSet]);

  const totalFilteredValue = useMemo(
    () => filtered.reduce((s, c) => s + getCardMarketPrice(c, state.activeEvent), 0),
    [filtered, state.activeEvent]
  );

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
                onClick={() => {
                  setRarityFilter(k);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold ${
                  rarityFilter === k
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={onBulkClearCommons}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
          >
            <Coins className="h-3.5 w-3.5" />
            一键 Bulk 清理 C/U 普通卡 (65%)
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="搜宝可梦名 / 编号..."
                className="w-44 rounded-lg border border-slate-700 bg-slate-950 py-1 pr-3 pl-8 text-xs text-white"
              />
            </div>

            <select
              value={setFilter}
              onChange={(e) => {
                setSetFilter(e.target.value as 'ALL' | SetId);
                setVisibleCount(PAGE_SIZE);
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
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
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
            >
              <option value="price">按市场价从高到低</option>
              <option value="rarity">按稀有度排序</option>
              <option value="dex">按全国图鉴编号</option>
            </select>

            <button
              onClick={() => setStackIdentical((v) => !v)}
              className={`flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                stackIdentical
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              {stackIdentical ? '同类折叠：开' : '同类折叠：关'}
            </button>
          </div>

          <div className="text-xs font-mono text-slate-400">
            匹配 <strong className="text-white">{filtered.length}</strong> 张 · 估值{' '}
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
                    <div className="grid grid-cols-2 gap-1 text-[10px]">
                      {isListed ? (
                        <button
                          onClick={() => onUnlist(card.uid)}
                          className="col-span-2 cursor-pointer rounded bg-sky-500/20 py-1 font-bold text-sky-300"
                        >
                          货架在售中 (点此下架)
                        </button>
                      ) : card.inDisplayCase ? (
                        <button
                          onClick={() => onToggleDisplayCase(card)}
                          className="col-span-2 cursor-pointer rounded bg-amber-500/20 py-1 font-bold text-amber-300"
                        >
                          🏆 展示柜锁定 (取出)
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => onListOnShelf(card)}
                            className="cursor-pointer rounded bg-emerald-500/20 py-1 font-bold text-emerald-300 hover:bg-emerald-500/30"
                          >
                            上架零售
                          </button>
                          <button
                            onClick={() => onQuickSellCard(card)}
                            className="cursor-pointer rounded bg-slate-800 py-1 font-bold text-slate-300 hover:bg-slate-700"
                          >
                            快卖 ${bulkP.toFixed(2)}
                          </button>
                          <button
                            onClick={() => onToggleDisplayCase(card)}
                            className="cursor-pointer rounded bg-amber-500/15 py-1 font-bold text-amber-200 hover:bg-amber-500/25"
                          >
                            锁入展柜
                          </button>
                          {card.grade === 'NONE' ? (
                            <button
                              onClick={() => onSubmitGrading(card, false)}
                              className="cursor-pointer rounded bg-indigo-500/20 py-1 font-bold text-indigo-300 hover:bg-indigo-500/30"
                            >
                              {state.freeGradingVouchers > 0 ? '免费送检' : `评级 $${gradingFee}`}
                            </button>
                          ) : (
                            <button
                              onClick={() => onInspect3D({ card: tpl, finish: card.finish, grade: card.grade })}
                              className="cursor-pointer rounded bg-white/10 py-1 font-bold text-white"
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
