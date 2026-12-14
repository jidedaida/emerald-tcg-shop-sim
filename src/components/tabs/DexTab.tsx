import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, Search, X } from 'lucide-react';
import type { CardTemplate, Finish, GameState, GradeRank } from '../../types';
import { ACTIVE_DEX_COUNT, ACTIVE_DEX_IDS, CATALOG, DEFERRED_POKEMON, MEGA_DEX_SET, tcgdexImg } from '../../data/catalog';
import { ZH_POKEMON_NAMES } from '../../data/zhNames';
import { ACHIEVEMENTS, FINISH_LABELS, RARITY_LABELS, RARITY_ORDER } from '../../engine/economy';
import { packSfx } from '../../utils/sfx';
import { CardTile } from '../CardTile';

interface Props {
  state: GameState;
  onClaimAchievement: (achId: string) => void;
  onInspect3D: (target: { card: CardTemplate; finish?: Finish; grade?: GradeRank }) => void;
}

export const DexTab: React.FC<Props> = ({ state, onClaimAchievement, onInspect3D }) => {
  const [dexQuery, setDexQuery] = useState('');
  const deferredQuery = useDeferredValue(dexQuery);
  const [dexFilter, setDexFilter] = useState<'all' | 'hoenn' | 'kalos' | 'mega' | 'found' | 'missing'>('all');
  const [selectedDexId, setSelectedDexId] = useState<number | null>(null);

  useEffect(() => {
    if (selectedDexId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        packSfx.playUiBack();
        setSelectedDexId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDexId]);

  const discoveredDexSet = useMemo(() => new Set(state.discoveredDex), [state.discoveredDex]);
  const discoveredCardSet = useMemo(() => new Set(state.discoveredCards), [state.discoveredCards]);
  const discoveredVariantSet = useMemo(() => new Set(state.discoveredVariants), [state.discoveredVariants]);

  // Count currently owned copies by templateId
  const ownedCountByTemplate = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of state.inventory) {
      map.set(c.templateId, (map.get(c.templateId) ?? 0) + 1);
    }
    return map;
  }, [state.inventory]);

  const dexList = useMemo(() => {
    const deferredMap = new Map(DEFERRED_POKEMON.map((d) => [d.dexId, d.reason]));
    const items = [];
    for (const id of ACTIVE_DEX_IDS) {
      const zh = ZH_POKEMON_NAMES[id] || `#${id}`;
      const p = CATALOG.pokemonByDex[id];
      const found = discoveredDexSet.has(id);
      if (dexFilter === 'hoenn' && (id < 252 || id > 386)) continue;
      if (dexFilter === 'kalos' && (id < 650 || id > 721)) continue;
      if (dexFilter === 'mega' && !MEGA_DEX_SET.has(id)) continue;
      if (dexFilter === 'found' && !found) continue;
      if (dexFilter === 'missing' && found) continue;
      if (deferredQuery.trim()) {
        const q = deferredQuery.trim().toLowerCase();
        const match =
          zh.includes(q) ||
          String(id).includes(q) ||
          (p?.enName?.toLowerCase().includes(q) ?? false);
        if (!match) continue;
      }
      const variants = CATALOG.byDex[id] ?? [];
      const unlockedVariants = variants.filter((v) => discoveredCardSet.has(v.id)).length;
      items.push({
        dexId: id,
        zh,
        en: p?.enName ?? '',
        setId: p?.setId ?? '-',
        baseRarity: p?.baseRarity ?? 'C',
        image: p?.image ?? '',
        found,
        hasMega: MEGA_DEX_SET.has(id),
        variantTotal: variants.length,
        variantUnlocked: unlockedVariants,
        deferredReason: deferredMap.get(id),
      });
    }
    return items;
  }, [discoveredDexSet, discoveredCardSet, dexFilter, deferredQuery]);

  const selectedVariants = useMemo(() => {
    if (selectedDexId === null) return [];
    return [...(CATALOG.byDex[selectedDexId] ?? [])].sort(
      (a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity]
    );
  }, [selectedDexId]);

  return (
    <div className="space-y-6">
      {/* Achievements Panel */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <h2 className="mb-3 text-base font-black text-white">
          🏅 绿宝石情怀成就与里程碑（永久点亮，卖卡不熄灭图鉴）
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((ach) => {
            const claimed = state.claimedAchievements.includes(ach.id);
            const unlocked = ach.check(state);
            return (
              <div
                key={ach.id}
                className={`flex flex-col justify-between rounded-xl border p-3 ${
                  claimed
                    ? 'border-emerald-500/30 bg-emerald-950/20'
                    : unlocked
                    ? 'border-amber-400 bg-amber-950/25 shadow-lg shadow-amber-400/10'
                    : 'border-slate-800 bg-slate-950/60 opacity-70'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white">{ach.title}</span>
                    {claimed && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{ach.desc}</p>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300">{ach.rewardText}</span>
                  {!claimed && unlocked && (
                    <button
                      onClick={() => onClaimAchievement(ach.id)}
                      className="cursor-pointer rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:bg-amber-300"
                    >
                      领取奖励
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Full 386 Pokédex Grid */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white">
              📖 全国图鉴（已点亮 {state.discoveredDex.length} / {ACTIVE_DEX_COUNT} · 含绿宝石 386 + X/Y 卡洛斯 72 + Mega 超级进化
              {DEFERRED_POKEMON.length > 0 ? `，暂缺搁置 ${DEFERRED_POKEMON.length} 只` : ''}）
            </h2>
            <p className="text-[11px] text-slate-400">
              点击任意宝可梦查看该宠全部常规 / Mega 超级进化 / 多稀有度 / 多球闪收集记录，并可进入 360° 全息预览！
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                value={dexQuery}
                onChange={(e) => setDexQuery(e.target.value)}
                placeholder="搜编号/中英文名..."
                className="rounded-lg border border-slate-700 bg-slate-950 py-1 pr-3 pl-8 text-xs text-white"
              />
            </div>
            {(
              [
                ['all', `全部 ${ACTIVE_DEX_COUNT}`],
                ['hoenn', '丰缘 #252~386'],
                ['kalos', '卡洛斯 XY #650~721'],
                ['mega', '★ Mega 形态'],
                ['found', '◆ 已点亮'],
                ['missing', '● 未收集'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  packSfx.playUiTick();
                  setDexFilter(k);
                }}
                className={`min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  dexFilter === k
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
          {dexList.map((item) => (
            <button
              key={item.dexId}
              type="button"
              onClick={() => {
                packSfx.playUiTick();
                setSelectedDexId(item.dexId);
              }}
              title="点击查看多形态工艺收集档案"
              className={`dex-card-item flex cursor-pointer flex-col items-center rounded-xl border p-1.5 text-center transition hover:border-amber-400/80 hover:scale-[1.02] ${
                item.found
                  ? 'border-emerald-500/45 bg-slate-900'
                  : 'border-slate-800/80 bg-slate-950/60 opacity-70 hover:opacity-95'
              }`}
            >
              <div className="aspect-[2/3] w-full overflow-hidden rounded-md bg-slate-950">
                {item.image ? (
                  <img
                    src={tcgdexImg(item.image, 'low')}
                    alt={item.zh}
                    loading="lazy"
                    className={`h-full w-full object-cover ${item.found ? '' : 'grayscale brightness-40 contrast-125'}`}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-1 text-[11px] text-slate-400">
                    暂缺搁置
                  </div>
                )}
              </div>
              <div className="mt-1.5 w-full truncate text-xs font-bold text-slate-100">
                #{String(item.dexId).padStart(3, '0')} {item.zh}
              </div>
              <div className="text-[11px] text-slate-400">
                {item.setId} · {item.variantUnlocked}/{item.variantTotal}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Multi-Variant Pokédex Detail Modal */}
      {selectedDexId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="宝可梦多形态图鉴档案"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => {
            packSfx.playUiBack();
            setSelectedDexId(null);
          }}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-2 border-slate-700 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div>
                <h3 className="text-base font-black text-white">
                  #{String(selectedDexId).padStart(3, '0')} {ZH_POKEMON_NAMES[selectedDexId] || ''}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    {CATALOG.pokemonByDex[selectedDexId]?.enName ?? ''}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  共收录 {selectedVariants.length} 种卡面版本（点击任意卡面可进入 360° 全息鉴赏 · 按 Esc 返回）
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭图鉴详情"
                onClick={() => {
                  packSfx.playUiBack();
                  setSelectedDexId(null);
                }}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {selectedVariants.map((tpl) => {
                  const unlocked = discoveredCardSet.has(tpl.id);
                  const ownedQty = ownedCountByTemplate.get(tpl.id) ?? 0;
                  const finishes: Finish[] =
                    tpl.rarity === 'C' || tpl.rarity === 'U' || tpl.rarity === 'R'
                      ? ['normal', 'mirror', 'pokeball', 'masterball']
                      : ['normal'];
                  return (
                    <div key={tpl.id} className={unlocked ? '' : 'opacity-70'}>
                      <CardTile
                        card={tpl}
                        compact
                        onInspect3D={() => onInspect3D({ card: tpl })}
                        footer={
                          <div className="space-y-1.5 border-t border-slate-800 pt-1.5 text-[10px]">
                            <div className="flex items-center justify-between">
                              <span className={unlocked ? 'font-bold text-emerald-400' : 'text-slate-500'}>
                                {unlocked ? '✓ 已解锁图鉴' : '未抽到'}
                              </span>
                              <span className="font-mono text-slate-300">库存 {ownedQty}</span>
                            </div>
                            <div className="text-[9px] text-slate-400">{RARITY_LABELS[tpl.rarity]}</div>
                            {finishes.length > 1 && (
                              <div className="flex flex-wrap gap-1">
                                {finishes.map((f) => {
                                  const hasVar =
                                    discoveredVariantSet.has(`${tpl.id}:${f}`) ||
                                    (f === 'normal' && unlocked);
                                  return (
                                    <button
                                      key={f}
                                      onClick={() => onInspect3D({ card: tpl, finish: f })}
                                      title={`点击预览 ${FINISH_LABELS[f]} 3D 效果`}
                                      className={`cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-bold transition ${
                                        hasVar
                                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                          : 'bg-slate-800 text-slate-500 hover:text-slate-300'
                                      }`}
                                    >
                                      {FINISH_LABELS[f]}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                            <button
                              onClick={() => onInspect3D({ card: tpl })}
                              className="flex w-full cursor-pointer items-center justify-center gap-1 rounded bg-white/10 py-1 font-bold text-white hover:bg-white/20"
                            >
                              <Eye className="h-3 w-3" />
                              360° 预览
                            </button>
                          </div>
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
