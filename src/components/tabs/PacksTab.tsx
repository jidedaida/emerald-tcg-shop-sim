import React from 'react';
import { Archive, Eye, Lock, Sparkles, TrendingUp } from 'lucide-react';
import type { CardTemplate, Finish, GameState, GradeRank, SetId } from '../../types';
import { SET_DEFINITIONS } from '../../data/catalog';
import {
  BASE_VALUE,
  GRADE_MULT,
  POP_MULT,
  getEventMultiplier,
  getSealedBoxMarketPrice,
  isSetUnlocked,
} from '../../engine/economy';
import { CardArtImage } from '../CardArtImage';
import { CardTile } from '../CardTile';

interface Props {
  state: GameState;
  flagshipHoloTemplates: CardTemplate[];
  wholesaleDiscount: number;
  onInspect3D: (target: { card: CardTemplate; finish?: Finish; grade?: GradeRank }) => void;
  onBuyLoosePack: (setId: SetId) => void;
  onBuyBox: (setId: SetId) => void;
  onBuySealedBox: (setId: SetId) => void;
  onRipSealedBox: (setId: SetId) => void;
  onSellSealedBox: (setId: SetId) => void;
}

export const PacksTab: React.FC<Props> = ({
  state,
  flagshipHoloTemplates,
  wholesaleDiscount,
  onInspect3D,
  onBuyLoosePack,
  onBuyBox,
  onBuySealedBox,
  onRipSealedBox,
  onSellSealedBox,
}) => {
  const heldSealedSets = SET_DEFINITIONS.filter(
    (s) => (state.sealedBoxLots ?? []).some((l) => l.setId === s.id)
  );

  return (
    <div className="flex flex-col gap-8">
      {/* Holo Card Studio Flagship Rare Showcase Banner */}
      <section className="order-last sm:order-none rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-black tracking-widest text-amber-300">
              <Sparkles className="h-4 w-4" />
              HOLO CARD STUDIO · 浮世绘水墨 4 层全息旗舰神卡
            </div>
            <p className="mt-1 text-xs text-slate-300">
              本原型由 <code className="text-emerald-300">holo-card-studio</code> 工艺打造了 3 张 EM1 旗舰追逐卡（全彩浮世绘 + 水墨勾勒 + WebGL 4层视差 + 钻石星芒），点击下方卡片即可零门槛进入 3D 全息鉴赏室把玩！
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {flagshipHoloTemplates.map((tpl) => {
            const owned = state.discoveredCards.includes(tpl.id);
            const evMult = getEventMultiplier(tpl, state.activeEvent);
            const rawLive = Math.round(BASE_VALUE[tpl.rarity] * POP_MULT[tpl.popTier] * evMult * 100) / 100;
            const blLive = Math.round(rawLive * GRADE_MULT['10BL'] * 100) / 100;

            return (
              <div
                key={tpl.id}
                className="flex items-center gap-3.5 rounded-xl border border-slate-700/80 bg-slate-950/75 p-3 hover:border-amber-400/60 transition"
              >
                <div className="w-24 shrink-0">
                  <CardTile
                    card={tpl}
                    compact
                    onInspect3D={() => onInspect3D({ card: tpl })}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-black text-white">{tpl.zhName}</span>
                    {owned ? (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        已解锁图鉴
                      </span>
                    ) : (
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                        EM1 极罕追逐
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {tpl.holoStudio?.tagline}
                  </p>
                  <div className="mt-2 text-xs font-mono text-amber-300">
                    实时裸价：${rawLive.toFixed(0)} · 黑标10分：${blLive.toFixed(0)}
                    {evMult !== 1 && (
                      <span className="ml-1 text-[10px] text-emerald-300">
                        ({evMult > 1 ? '+' : ''}{Math.round((evMult - 1) * 100)}%)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspect3D({ card: tpl })}
                    className="mt-2.5 flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-black text-neutral-950 hover:bg-amber-200 transition"
                  >
                    <Eye className="h-4 w-4" />
                    3D 全息把玩
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sealed Booster Box Vault (if player holds any sealed boxes) */}
      {heldSealedSets.length > 0 && (
        <section className="rounded-2xl border border-sky-500/35 bg-slate-900/80 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Archive className="h-4 w-4 text-sky-300" />
              <h2 className="text-sm font-black text-sky-200">
                🧊 绝版未拆整盒冷库（随时间推移 & 新弹解锁最高增值至 160%）
              </h2>
            </div>
            <span className="text-[11px] text-slate-400">
              每盒按实际持有天数计价：满 3 天起享绝版升值（未满 3 天急卖按 88% 渠道折价回收）
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {heldSealedSets.map((def) => {
              const lots = (state.sealedBoxLots ?? []).filter((l) => l.setId === def.id);
              const qty = lots.length;
              const { price, mult, heldDays, isMatured } = getSealedBoxMarketPrice(def.id, state);
              const gainPct = Math.round((mult - 1) * 100);
              return (
                <div
                  key={def.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-950/70 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-black text-white">{def.name}</span>
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-300">
                        ×{qty} 盒
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span className={`font-bold ${isMatured ? 'text-emerald-400' : 'text-slate-300'}`}>
                        市价 ${price.toFixed(2)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] ${
                          isMatured && gainPct > 0 ? 'text-amber-300' : 'text-rose-300'
                        }`}
                      >
                        <TrendingUp className="h-3 w-3" />
                        {isMatured
                          ? `${gainPct >= 0 ? `+${gainPct}%` : `${gainPct}%`} · 已持${heldDays}天`
                          : `锁仓中 (${heldDays}/3天)`}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <button
                      onClick={() => onSellSealedBox(def.id)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black ${
                        isMatured
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                      }`}
                    >
                      {isMatured ? `卖出 +$${price.toFixed(0)}` : `急售 $${price.toFixed(0)}`}
                    </button>
                    <button
                      onClick={() => onRipSealedBox(def.id)}
                      className="cursor-pointer rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      拆开 1 盒
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Booster Sets Store */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-white">
              扩展包采购中心<span className="hidden sm:inline">（绿宝石 386 + X/Y 卡洛斯 & Mega）</span>
            </h2>
            <p className="text-xs text-slate-400">
              常规盒 85 折，保底 1 SR+、3 AR、4 RR、1 ACE、1 大师球闪。EM-SP 盒 9 折，保底 SAR 或 UR。
              {wholesaleDiscount > 0 ? ` + VIP 额外 -${Math.round(wholesaleDiscount * 100)}% 折上折` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SET_DEFINITIONS.map((def) => {
            const unlocked = isSetUnlocked(def.id, state);
            const boxFinalPrice = Math.round(def.boxPrice * (1 - wholesaleDiscount) * 100) / 100;
            return (
              <div
                key={def.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition ${
                  unlocked
                    ? 'border-slate-700/80 bg-slate-900/90 hover:border-emerald-500/50'
                    : 'border-slate-800 bg-slate-900/40 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className={`inline-block rounded-md bg-gradient-to-r px-2 py-0.5 text-[10px] font-black text-slate-950 ${def.badgeGradient}`}
                      >
                        {def.isHighClass ? 'HIGH-CLASS 高阶弹' : `${def.id} 常规主弹`}
                      </span>
                      <h3 className="mt-1.5 text-base font-black text-white">{def.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-400">{def.subtitle}</p>
                    </div>
                    {def.coverImage && (
                      <div className="h-20 w-14 overflow-hidden rounded-lg ring-1 ring-slate-700 shrink-0 bg-slate-950">
                        <CardArtImage
                          src={def.coverImage.replace('/high.webp', '/low.webp')}
                          alt={def.name}
                          fallbackBadge={def.id}
                          fallbackTitle={def.id}
                          className="h-full w-full object-cover"
                          fallbackClassName="flex h-full w-full flex-col items-center justify-center bg-slate-900 p-1 text-center"
                        />
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1">
                    {def.highlights.map((h) => (
                      <span
                        key={h}
                        className="rounded bg-slate-800/90 px-2 py-0.5 text-[10px] text-slate-300"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800">
                  {unlocked ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onBuyLoosePack(def.id)}
                          disabled={state.cash < def.packPrice}
                          className="min-h-[52px] cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-center transition hover:border-emerald-400/60 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <div className="text-xs font-bold text-slate-200">
                            散包 ({def.cardsPerPack}张)
                          </div>
                          <div className="font-mono text-sm font-black text-emerald-300">
                            ${def.packPrice.toFixed(2)}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onBuyBox(def.id)}
                          disabled={state.cash < boxFinalPrice}
                          className="min-h-[52px] cursor-pointer rounded-xl bg-emerald-500 px-3 py-2 text-center text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <div className="text-xs font-black">
                            整盒即拆 ({def.packsPerBox}包)
                          </div>
                          <div className="font-mono text-sm font-black">
                            ${boxFinalPrice.toFixed(2)}
                          </div>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuySealedBox(def.id)}
                        disabled={state.cash < boxFinalPrice}
                        className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-40 transition"
                      >
                        <Archive className="h-4 w-4" />
                        购入未拆整盒封存入库 (${boxFinalPrice.toFixed(2)} · 囤货待涨)
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 py-2.5 text-xs font-bold text-slate-400">
                      <Lock className="h-3.5 w-3.5" />
                      解锁条件：声望 Lv.{def.unlockRepLv} 或 图鉴 {def.unlockDexCount} 只
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
