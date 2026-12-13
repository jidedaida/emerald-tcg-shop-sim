import React, { useRef } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { GameState } from '../../types';

interface Props {
  state: GameState;
  shelfCap: number;
  displayCap: number;
  wholesaleDiscount: number;
  gradingCfg: { fee: number; days: number };
  onBuyUpgrade: (
    cost: number,
    updater: (u: GameState['upgrades']) => GameState['upgrades'],
    label: string
  ) => void;
  onExportSave: () => void;
  onImportSave: (rawJson: string) => void;
  onResetSave: () => void;
}

export const UpgradesTab: React.FC<Props> = ({
  state,
  shelfCap,
  displayCap,
  wholesaleDiscount,
  gradingCfg,
  onBuyUpgrade,
  onExportSave,
  onImportSave,
  onResetSave,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Branch A: Hardware */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <h3 className="text-sm font-black text-emerald-300">🏗️ 分支 A · 店面与展柜硬件</h3>

          <UpgradeRow
            title={`单卡货架扩容 (Lv.${state.upgrades.shelfLv}/5 · 当前 ${shelfCap} 格)`}
            desc="扩容同时在售单卡数，解决拆盒爆仓痛点"
            cost={[90, 280, 720, 1800][state.upgrades.shelfLv - 1]}
            maxed={state.upgrades.shelfLv >= 5}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, shelfLv: u.shelfLv + 1 }), '单卡货架扩容')}
          />

          <UpgradeRow
            title={`镇店展示柜升级 (Lv.${state.upgrades.displayLv}/4 · 当前 ${displayCap} 格)`}
            desc="初始 4 格，扩容至 8/12/16 格，Lv.4 解锁 LED 防紫外线 (+20% 声望估值)"
            cost={[140, 460, 1350][state.upgrades.displayLv - 1]}
            maxed={state.upgrades.displayLv >= 4}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, displayLv: u.displayLv + 1 }), '镇店展示柜升级')}
          />

          <UpgradeRow
            title={`PTCG 对战桌设施 (Lv.${state.upgrades.battleTableLv}/3)`}
            desc="每日提供 $15/$35/$75 场地费、+2/+4/+6 客流，并额外吸引竞技党秒收 RR/ACE 卡"
            cost={[220, 720, 1750][state.upgrades.battleTableLv]}
            maxed={state.upgrades.battleTableLv >= 3}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, battleTableLv: u.battleTableLv + 1 }), 'PTCG 对战桌')}
          />
        </div>

        {/* Branch B: Supply & Grading */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <h3 className="text-sm font-black text-amber-300">📦 分支 B · 供应链与评级合作</h3>

          <UpgradeRow
            title={`批发商 VIP 返点 (Lv.${state.upgrades.wholesaleLv}/3 · 当前 -${Math.round(wholesaleDiscount * 100)}%)`}
            desc="采购整盒享受折上折（-2% / -4% / -6% 封顶）"
            cost={[450, 1400, 3800][state.upgrades.wholesaleLv]}
            maxed={state.upgrades.wholesaleLv >= 3}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, wholesaleLv: u.wholesaleLv + 1 }), '批发商 VIP 返点')}
          />

          <UpgradeRow
            title={`评级机构绿色通道 (Lv.${state.upgrades.gradingLv}/3 · $${gradingCfg.fee} / ${gradingCfg.days}天)`}
            desc="缩短评级耗时并降低单张费用，显著提升送检 ROI"
            cost={[350, 1100, 2800][state.upgrades.gradingLv]}
            maxed={state.upgrades.gradingLv >= 3}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, gradingLv: u.gradingLv + 1 }), '评级绿色通道')}
          />

          <UpgradeRow
            title="专业品相放大镜"
            desc="送检前预览裸卡品相倾向，提前筛掉易出 7~8 分的瑕疵卡！"
            cost={650}
            maxed={state.upgrades.magnifier}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, magnifier: true }), '专业品相放大镜')}
          />
        </div>

        {/* Branch C: Automation */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <h3 className="text-sm font-black text-sky-300">⚡ 分支 C · 拆包效率与经营自动化</h3>

          <UpgradeRow
            title="批量 Bulk 整理盒"
            desc="一键 Bulk 清理普通卡时自动保留 1 张底卡，只卖多余重复卡"
            cost={50}
            maxed={state.upgrades.bulkBox}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, bulkBox: true }), '批量 Bulk 整理盒')}
          />

          <UpgradeRow
            title="高速整盒拆包机"
            desc="采购整盒时跳过封膜动画，直接弹出全部高罕命中总览"
            cost={500}
            maxed={state.upgrades.fastRipper}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, fastRipper: true }), '高速整盒拆包机')}
          />

          <UpgradeRow
            title="智能客群定价助手"
            desc="解锁【一键智能最优定价】，自动按各客群 Logistic 收益峰值标价"
            cost={1200}
            maxed={state.upgrades.smartPricer}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, smartPricer: true }), '智能客群定价助手')}
          />
        </div>

        {/* Branch D: Market Intel & Save Management */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <h3 className="text-sm font-black text-fuchsia-300">📰 分支 D · 行情情报与存档管理</h3>

          <UpgradeRow
            title="丰缘行情早报订阅"
            desc="在顶部行情条提前预告下一周期二级市场热点，精准囤货套利"
            cost={400}
            maxed={state.upgrades.marketForecast}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, marketForecast: true }), '丰缘行情早报')}
          />

          <UpgradeRow
            title="水静市巨幅广告牌"
            desc="每日固定 +5 名进店客流，且 VIP 收藏家急收事件触发率大幅提升（24% → 42%）"
            cost={1500}
            maxed={state.upgrades.billboard}
            cash={state.cash}
            onBuy={(cost) => onBuyUpgrade(cost, (u) => ({ ...u, billboard: true }), '水静市巨幅广告牌')}
          />

          <div className="pt-2 border-t border-slate-800 space-y-2.5">
            <div className="text-xs text-slate-400">
              进度自动保存至本地浏览器，建议定期导出 JSON 备份跨设备同步。
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onExportSave}
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                导出备份 JSON
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-sky-500/20"
              >
                <Upload className="h-3.5 w-3.5" />
                导入恢复存档
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      onImportSave(reader.result);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />

              <button
                onClick={onResetSave}
                className="ml-auto flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置存档
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function UpgradeRow({
  title,
  desc,
  cost,
  maxed,
  cash,
  onBuy,
}: {
  title: string;
  desc: string;
  cost?: number;
  maxed: boolean;
  cash: number;
  onBuy: (cost: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
      <div className="min-w-0">
        <div className="text-xs font-bold text-white">{title}</div>
        <div className="text-[11px] text-slate-400">{desc}</div>
      </div>
      {maxed || cost === undefined ? (
        <span className="shrink-0 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-black text-emerald-300">
          ◆ 已满级
        </span>
      ) : (
        <button
          type="button"
          onClick={() => onBuy(cost)}
          disabled={cash < cost}
          className="min-h-[44px] min-w-[76px] shrink-0 cursor-pointer rounded-xl bg-amber-400 px-4 py-2 font-mono text-sm font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40 transition"
        >
          ${cost}
        </button>
      )}
    </div>
  );
}
