import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Layers,
  Package,
  Play,
  ShieldCheck,
  Store,
  TrendingUp,
} from 'lucide-react';
import { CATALOG, SET_DEFINITIONS } from './data/catalog';
import {
  ACHIEVEMENTS,
  createInitialState,
  createSealedBoxLot,
  exportGameStateJson,
  getBulkSellPrice,
  getCardMarketPrice,
  getDisplayCapacity,
  getDisplayCaseStats,
  getExpeditedGradingConfig,
  getGradingConfig,
  getOptimalRatioForCard,
  getSealedBoxLotMarketPrice,
  getShelfCapacity,
  getShopLevel,
  getWholesaleDiscount,
  importGameStateJson,
  loadGameState,
  openBoosterBox,
  openLoosePack,
  saveGameState,
  SHOP_LEVEL_THRESHOLDS,
  SHOP_TITLES,
  simulateShopDay,
} from './engine/economy';
import type { CardTemplate, Finish, GameState, GradeRank, OwnedCard, SetId } from './types';
import { GradingRevealModal } from './components/GradingRevealModal';
import { PacksTab } from './components/tabs/PacksTab';
import { ShopTab } from './components/tabs/ShopTab';
import { InventoryTab } from './components/tabs/InventoryTab';
import { GradingTab } from './components/tabs/GradingTab';
import { DexTab } from './components/tabs/DexTab';
import { UpgradesTab } from './components/tabs/UpgradesTab';

const HoloCard3DViewer = lazy(() => import('./components/HoloCard3DViewer'));
const PackOpener = lazy(() => import('./components/PackOpener'));

type TabKey = 'packs' | 'shop' | 'inventory' | 'grading' | 'dex' | 'upgrades';

export default function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [tab, setTab] = useState<TabKey>('packs');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Active 3D Holo Card Studio modal
  const [inspectTarget, setInspectTarget] = useState<{
    card: CardTemplate;
    finish?: Finish;
    grade?: GradeRank;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Debounced auto-save to localStorage (avoids blocking UI on rapid slider drags)
  useEffect(() => {
    const id = window.setTimeout(() => {
      const res = saveGameState(state);
      if (!res.ok) {
        showToast(`⚠️ 存档写入失败（${res.error ?? '空间不足'}），建议导出 JSON 备份或清理多余普通卡`);
      }
    }, 180);
    return () => window.clearTimeout(id);
  }, [state, showToast]);

  const shopLv = getShopLevel(state.repXp);
  const nextLvXp = SHOP_LEVEL_THRESHOLDS[Math.min(SHOP_LEVEL_THRESHOLDS.length - 1, shopLv)] ?? state.repXp;
  const displayStats = useMemo(() => getDisplayCaseStats(state), [state]);
  const shelfCap = getShelfCapacity(state.upgrades);
  const displayCap = getDisplayCapacity(state.upgrades);
  const wholesaleDiscount = getWholesaleDiscount(state.upgrades);
  const gradingCfg = getGradingConfig(state.upgrades);
  const expeditedCfg = getExpeditedGradingConfig(state.upgrades);

  const listedUidSet = useMemo(() => new Set(state.shelf.map((s) => s.cardUid)), [state.shelf]);
  const cardByUid = useMemo(() => {
    const m = new Map<string, OwnedCard>();
    state.inventory.forEach((c) => m.set(c.uid, c));
    return m;
  }, [state.inventory]);

  const flagshipHoloTemplates = useMemo(
    () => [CATALOG.byId['EM1-SAR-384'], CATALOG.byId['EM1-SAR-376'], CATALOG.byId['EM1-UR-384']].filter(Boolean),
    []
  );

  const claimableAchievements = useMemo(
    () => ACHIEVEMENTS.filter((a) => !state.claimedAchievements.includes(a.id) && a.check(state)),
    [state]
  );

  // ==========================================
  // ACTIONS
  // ==========================================
  const handleBuyLoosePack = (setId: SetId) => {
    const def = SET_DEFINITIONS.find((s) => s.id === setId)!;
    if (state.cash < def.packPrice) {
      showToast(`资金不足！需要 $${def.packPrice.toFixed(2)}`);
      return;
    }
    const result = openLoosePack(setId, state.day);
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - def.packPrice) * 100) / 100,
      totalPacksOpened: prev.totalPacksOpened + 1,
      godPacksOpened: prev.godPacksOpened + (result.isGodPack ? 1 : 0),
      pendingOpening: { setId, packs: [result], fastMode: false },
    }));
  };

  const handleBuyBox = (setId: SetId) => {
    const def = SET_DEFINITIONS.find((s) => s.id === setId)!;
    const cost = Math.round(def.boxPrice * (1 - wholesaleDiscount) * 100) / 100;
    if (state.cash < cost) {
      showToast(`资金不足！整盒需要 $${cost.toFixed(2)}`);
      return;
    }
    const { packs, godPackCount } = openBoosterBox(setId, state.day);
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - cost) * 100) / 100,
      totalPacksOpened: prev.totalPacksOpened + packs.length,
      totalBoxesOpened: prev.totalBoxesOpened + 1,
      godPacksOpened: prev.godPacksOpened + godPackCount,
      pendingOpening: { setId, packs, fastMode: prev.upgrades.fastRipper },
    }));
  };

  const handleBuySealedBox = (setId: SetId) => {
    const def = SET_DEFINITIONS.find((s) => s.id === setId)!;
    const cost = Math.round(def.boxPrice * (1 - wholesaleDiscount) * 100) / 100;
    if (state.cash < cost) {
      showToast(`资金不足！囤盒需要 $${cost.toFixed(2)}`);
      return;
    }
    const newLot = createSealedBoxLot(setId, cost, state);
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - cost) * 100) / 100,
      sealedBoxes: {
        ...prev.sealedBoxes,
        [setId]: (prev.sealedBoxes[setId] ?? 0) + 1,
      },
      sealedBoxLots: [...(prev.sealedBoxLots ?? []), newLot],
    }));
    showToast(`已封存 1 盒 ${def.id} 至绝版冷库（-$${cost.toFixed(2)}），持有满 3 天后开始享受绝版升值！`);
  };

  const handleRipSealedBox = (setId: SetId) => {
    const lots = (state.sealedBoxLots ?? []).filter((l) => l.setId === setId);
    if (lots.length === 0) return;
    // Rip newest lot first so older appreciating lots keep maturing!
    const newest = [...lots].sort((a, b) => b.boughtDay - a.boughtDay)[0];
    const { packs, godPackCount } = openBoosterBox(setId, state.day);
    setState((prev) => ({
      ...prev,
      sealedBoxes: {
        ...prev.sealedBoxes,
        [setId]: Math.max(0, (prev.sealedBoxes[setId] ?? 0) - 1),
      },
      sealedBoxLots: (prev.sealedBoxLots ?? []).filter((l) => l.id !== newest.id),
      totalPacksOpened: prev.totalPacksOpened + packs.length,
      totalBoxesOpened: prev.totalBoxesOpened + 1,
      godPacksOpened: prev.godPacksOpened + godPackCount,
      pendingOpening: { setId, packs, fastMode: prev.upgrades.fastRipper },
    }));
  };

  const handleSellSealedBox = (setId: SetId) => {
    const lots = (state.sealedBoxLots ?? []).filter((l) => l.setId === setId);
    if (lots.length === 0) return;
    // Sell oldest (most matured) lot first!
    const oldest = [...lots].sort((a, b) => a.boughtDay - b.boughtDay)[0];
    const { price, mult, heldDays, isMatured } = getSealedBoxLotMarketPrice(oldest, state);
    const repGain = isMatured && price > oldest.boughtPrice ? 20 : 0;
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + price) * 100) / 100,
      totalRevenue: Math.round((prev.totalRevenue + price) * 100) / 100,
      repXp: prev.repXp + repGain,
      sealedBoxesSold: (prev.sealedBoxesSold ?? 0) + (isMatured ? 1 : 0),
      sealedBoxes: {
        ...prev.sealedBoxes,
        [setId]: Math.max(0, (prev.sealedBoxes[setId] ?? 0) - 1),
      },
      sealedBoxLots: (prev.sealedBoxLots ?? []).filter((l) => l.id !== oldest.id),
    }));
    showToast(
      isMatured
        ? `持有 ${heldDays} 天的 ${setId} 未拆盒按 ${Math.round(mult * 100)}% 售出：+$${price.toFixed(2)}！`
        : `未满 3 天锁仓期，已按渠道回收价（88%）急售 1 盒 ${setId}：+$${price.toFixed(2)}`
    );
  };

  const handleFinishOpening = (keepCards: OwnedCard[], bulkSoldCash: number) => {
    const session = state.pendingOpening;
    if (!session) return;
    const allPulled = session.packs.flatMap((p) => p.cards);
    setState((prev) => {
      const dexSet = new Set(prev.discoveredDex);
      const cardSet = new Set(prev.discoveredCards);
      const variantSet = new Set(prev.discoveredVariants ?? []);
      let newDexCount = 0;
      for (const c of allPulled) {
        const tpl = CATALOG.byId[c.templateId];
        if (!tpl) continue;
        cardSet.add(tpl.id);
        variantSet.add(`${tpl.id}:${c.finish}`);
        if (tpl.dexId > 0 && !dexSet.has(tpl.dexId)) {
          dexSet.add(tpl.dexId);
          newDexCount += 1;
        }
      }
      return {
        ...prev,
        cash: Math.round((prev.cash + bulkSoldCash) * 100) / 100,
        repXp: prev.repXp + newDexCount * 6,
        inventory: [...keepCards, ...prev.inventory],
        discoveredDex: Array.from(dexSet).sort((a, b) => a - b),
        discoveredCards: Array.from(cardSet),
        discoveredVariants: Array.from(variantSet),
        pendingOpening: null,
      };
    });
    showToast(
      bulkSoldCash > 0
        ? `入库 ${keepCards.length} 张卡，Bulk 快卖回血 +$${bulkSoldCash.toFixed(2)}！`
        : `已入库 ${keepCards.length} 张卡牌！`
    );
  };

  const handleListOnShelf = (card: OwnedCard, customRatio?: number) => {
    if (state.shelf.length >= shelfCap) {
      showToast(`货架已满 (${shelfCap} 格)！请在“升级”中扩容货架或先下架旧卡`);
      return;
    }
    if (card.inDisplayCase) {
      showToast('该卡已锁入镇店展示柜，请先取出再上架');
      return;
    }
    if (listedUidSet.has(card.uid)) return;
    const ratio = customRatio ?? (state.upgrades.smartPricer ? getOptimalRatioForCard(card, displayStats.repToleranceBonus) : 1.1);
    setState((prev) => ({
      ...prev,
      shelf: [...prev.shelf, { cardUid: card.uid, priceRatio: ratio, listedDay: prev.day }],
    }));
  };

  const handleUnlist = (uid: string) => {
    setState((prev) => ({
      ...prev,
      shelf: prev.shelf.filter((s) => s.cardUid !== uid),
    }));
  };

  const handleUpdateShelfPrice = (uid: string, ratio: number) => {
    setState((prev) => ({
      ...prev,
      shelf: prev.shelf.map((s) => (s.cardUid === uid ? { ...s, priceRatio: ratio } : s)),
    }));
  };

  const handleQuickListTopCards = () => {
    const freeSlots = shelfCap - state.shelf.length;
    if (freeSlots <= 0) {
      showToast('货架已满！');
      return;
    }
    const candidates = state.inventory
      .filter((c) => !c.inDisplayCase && !listedUidSet.has(c.uid))
      .sort((a, b) => getCardMarketPrice(b, state.activeEvent) - getCardMarketPrice(a, state.activeEvent))
      .slice(0, freeSlots);
    if (candidates.length === 0) {
      showToast('没有可上架的闲置卡牌');
      return;
    }
    setState((prev) => ({
      ...prev,
      shelf: [
        ...prev.shelf,
        ...candidates.map((c) => ({
          cardUid: c.uid,
          priceRatio: prev.upgrades.smartPricer
            ? getOptimalRatioForCard(c, displayStats.repToleranceBonus)
            : 1.1,
          listedDay: prev.day,
        })),
      ],
    }));
    showToast(`已自动将 ${candidates.length} 张最高估值卡牌摆上货架！`);
  };

  const handleSmartPriceAll = () => {
    setState((prev) => ({
      ...prev,
      shelf: prev.shelf.map((l) => {
        const c = cardByUid.get(l.cardUid);
        if (!c) return l;
        return { ...l, priceRatio: getOptimalRatioForCard(c, displayStats.repToleranceBonus) };
      }),
    }));
    showToast('已按各客群 Logistic 最优溢价点重新标价！');
  };

  const handleToggleDisplayCase = (card: OwnedCard) => {
    if (listedUidSet.has(card.uid)) {
      showToast('请先将该卡从零售货架下架');
      return;
    }
    if (!card.inDisplayCase) {
      const currentDisplayCount = state.inventory.filter((c) => c.inDisplayCase).length;
      if (currentDisplayCount >= displayCap) {
        showToast(`展示柜已满 (${displayCap} 格)！请先扩容或替换`);
        return;
      }
    }
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((c) =>
        c.uid === card.uid ? { ...c, inDisplayCase: !c.inDisplayCase } : c
      ),
    }));
  };

  const handleQuickSellCard = (card: OwnedCard) => {
    if (card.inDisplayCase) {
      showToast('展示柜锁定卡无法直接快卖');
      return;
    }
    const val = getBulkSellPrice(card, state.activeEvent);
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + val) * 100) / 100,
      inventory: prev.inventory.filter((c) => c.uid !== card.uid),
      shelf: prev.shelf.filter((s) => s.cardUid !== card.uid),
    }));
    showToast(`按 65% 快卖成交 +$${val.toFixed(2)}`);
  };

  const handleBulkClearCommons = () => {
    const keepOneSeen = new Set<string>();
    const toSell: OwnedCard[] = [];
    for (const c of state.inventory) {
      if (c.inDisplayCase || listedUidSet.has(c.uid) || c.grade !== 'NONE') continue;
      const tpl = CATALOG.byId[c.templateId];
      if (!tpl) continue;
      if ((tpl.rarity === 'C' || tpl.rarity === 'U') && c.finish === 'normal') {
        if (!state.upgrades.bulkBox) {
          toSell.push(c);
        } else {
          if (keepOneSeen.has(c.templateId)) toSell.push(c);
          else keepOneSeen.add(c.templateId);
        }
      }
    }
    if (toSell.length === 0) {
      showToast('没有可一键 Bulk 清理的普通无闪卡');
      return;
    }
    const sellIds = new Set(toSell.map((x) => x.uid));
    const cashGain = Math.round(toSell.reduce((s, c) => s + getBulkSellPrice(c, state.activeEvent), 0) * 100) / 100;
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + cashGain) * 100) / 100,
      inventory: prev.inventory.filter((c) => !sellIds.has(c.uid)),
    }));
    showToast(`Bulk 清理 ${toSell.length} 张普通卡，回笼现金 +$${cashGain.toFixed(2)}！`);
  };

  const handleSubmitGrading = (card: OwnedCard, expedited = false) => {
    if (card.grade !== 'NONE') return;
    if (card.inDisplayCase || listedUidSet.has(card.uid)) {
      showToast('请先将该卡从货架/展示柜取下再送检');
      return;
    }
    const useVoucher = !expedited && state.freeGradingVouchers > 0;
    const cfg = expedited ? expeditedCfg : gradingCfg;
    const fee = useVoucher ? 0 : cfg.fee;
    if (state.cash < fee) {
      showToast(`资金不足！${expedited ? '加急' : '标准'}评级费需要 $${fee}`);
      return;
    }
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - fee) * 100) / 100,
      freeGradingVouchers: useVoucher ? Math.max(0, prev.freeGradingVouchers - 1) : prev.freeGradingVouchers,
      inventory: prev.inventory.filter((c) => c.uid !== card.uid),
      gradingQueue: [
        ...prev.gradingQueue,
        {
          id: `g_${Date.now()}_${card.uid}`,
          card,
          submittedDay: prev.day,
          readyDay: prev.day + cfg.days,
          feePaid: fee,
          expedited,
        },
      ],
    }));
    showToast(
      useVoucher
        ? `已使用免费评级券寄出送检，第 ${state.day + cfg.days} 天清晨开盒出分！`
        : `已寄出${expedited ? '加急' : '标准'}送检（-$${fee}），第 ${state.day + cfg.days} 天清晨开盒出分！`
    );
  };

  const handleAdvanceDay = () => {
    const next = simulateShopDay(state);
    setState(next);
    const sum = next.lastDaySummary!;
    const reliefNote = sum.reliefBonus ? ` · 触发大木图鉴调研补贴 +$${sum.reliefBonus}！` : '';
    const msg =
      sum.sales.length > 0
        ? `Day ${sum.day} 营业结束：进店 ${sum.visitors} 人，成交 ${sum.sales.length} 单 (+$${sum.grossSales.toFixed(2)})` +
          (sum.gradedReadyCount > 0 ? ` · ${sum.gradedReadyCount} 张评级快递已到件！` : '') +
          reliefNote
        : `Day ${sum.day} 结束：进店 ${sum.visitors} 人，暂无成交（记得把卡上架货架并调优溢价哦！）` + reliefNote;
    showToast(msg);
    setTab('shop');
  };

  const handleAcceptVipOffer = () => {
    const offer = state.pendingVipOffer;
    if (!offer) return;
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + offer.offerPrice) * 100) / 100,
      totalRevenue: Math.round((prev.totalRevenue + offer.offerPrice) * 100) / 100,
      repXp: prev.repXp + 35,
      inventory: prev.inventory.filter((c) => c.uid !== offer.cardUid),
      shelf: prev.shelf.filter((s) => s.cardUid !== offer.cardUid),
      pendingVipOffer: null,
    }));
    showToast(`VIP 买断成交！+$${offer.offerPrice.toFixed(2)}，声望 +35！`);
  };

  const handleClaimAchievement = (achId: string) => {
    const def = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!def || state.claimedAchievements.includes(achId)) return;
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + def.cashReward) * 100) / 100,
      repXp: prev.repXp + def.repReward,
      freeGradingVouchers: prev.freeGradingVouchers + (def.freeVoucherReward ?? 0),
      claimedAchievements: [...prev.claimedAchievements, achId],
    }));
    showToast(
      `领取成就「${def.title}」：+$${def.cashReward}，+${def.repReward} 声望` +
        (def.freeVoucherReward ? `，赠 ${def.freeVoucherReward} 张免费评级券！` : '！')
    );
  };

  const buyUpgrade = (cost: number, updater: (u: GameState['upgrades']) => GameState['upgrades'], label: string) => {
    if (state.cash < cost) {
      showToast(`资金不足！需要 $${cost}`);
      return;
    }
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - cost) * 100) / 100,
      upgrades: updater(prev.upgrades),
    }));
    showToast(`升级成功：${label}！`);
  };

  const handleExportSave = () => {
    const json = exportGameStateJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emerald-tcg-save-day${state.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 Day ${state.day} 存档备份！`);
  };

  const handleImportSave = (rawJson: string) => {
    const res = importGameStateJson(rawJson);
    if (!res.ok) {
      showToast(`导入失败：${res.error}`);
      return;
    }
    setState(res.state);
    showToast(`成功恢复存档（Day ${res.state.day} · 资金 $${res.state.cash.toFixed(2)}）！`);
  };

  const handleResetSave = () => {
    if (window.confirm('确定清空当前存档并重新从 Day 1 ($220) 开始吗？')) {
      setState(createInitialState());
      showToast('已重置存档！');
    }
  };

  const showOnboarding = state.day === 1 && state.totalPacksOpened === 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 font-black shadow-lg shadow-emerald-500/20">
              EM
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black tracking-tight text-white">
                  宝可梦绿宝石 TCG 抽卡经营模拟器
                </h1>
                <span className="hidden sm:inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                  Day {state.day}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="text-amber-300 font-semibold">
                  Lv.{shopLv} {SHOP_TITLES[shopLv - 1]}
                </span>
                <span>·</span>
                <span>
                  声望 {state.repXp}/{nextLvXp}
                </span>
                <span>·</span>
                <span>图鉴 {state.discoveredDex.length}/386</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-1.5">
              <Coins className="h-4 w-4 text-amber-300" />
              <span className="font-mono text-base font-black text-emerald-300">
                ${state.cash.toFixed(2)}
              </span>
            </div>

            <button
              onClick={handleAdvanceDay}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 active:scale-95 transition"
            >
              <Play className="h-4 w-4 fill-current" />
              开店营业 · 推进 Day {state.day + 1}
            </button>
          </div>
        </div>

        {/* Live Market Trend Ticker */}
        <div className="border-t border-slate-800/70 bg-slate-900/70">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-300">行情风向 (至 Day {state.activeEvent.endDay})：</span>
              <span className="text-slate-200">{state.activeEvent.title} — {state.activeEvent.description}</span>
            </div>
            {state.upgrades.marketForecast && (
              <span className="text-[11px] text-sky-300">
                📰 下期早报预告：{state.nextEvent.title}
              </span>
            )}
          </div>
        </div>

        {/* Nav Tabs */}
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pt-2">
          {(
            [
              ['packs', '进货 & 拆包室', Package],
              ['shop', `货架与展柜 (${state.shelf.length}/${shelfCap})`, Store],
              ['inventory', `卡册库存 (${state.inventory.length})`, Layers],
              ['grading', `评级中心 (${state.gradingQueue.length})`, ShieldCheck],
              ['dex', `386 图鉴 & 成就`, BookOpen],
              ['upgrades', '店铺升级', Award],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-t-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === key
                  ? 'bg-slate-900 text-emerald-300 border-t border-x border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {key === 'dex' && claimableAchievements.length > 0 && (
                <span className="ml-1 rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-black text-slate-950">
                  {claimableAchievements.length}
                </span>
              )}
              {key === 'shop' && state.pendingVipOffer && (
                <span className="ml-1 h-2 w-2 rounded-full bg-rose-500 animate-ping" />
              )}
            </button>
          ))}
        </nav>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md rounded-xl border border-emerald-400/50 bg-slate-900/95 px-4 py-3 text-xs font-bold text-emerald-200 shadow-2xl backdrop-blur">
          {toast}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-6">
        {showOnboarding && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
            <span>
              <strong>新手开店 3 步指南：</strong>① 在下方购入 <code className="text-amber-300">EM1 散包或整盒</code> 体验 3D 撕包与搓边 → ② 去【货架与展柜】一键上架高价卡 → ③ 点击右上角「开店营业」赚取第一桶金！
            </span>
          </div>
        )}

        {tab === 'packs' && (
          <PacksTab
            state={state}
            flagshipHoloTemplates={flagshipHoloTemplates}
            wholesaleDiscount={wholesaleDiscount}
            onInspect3D={setInspectTarget}
            onBuyLoosePack={handleBuyLoosePack}
            onBuyBox={handleBuyBox}
            onBuySealedBox={handleBuySealedBox}
            onRipSealedBox={handleRipSealedBox}
            onSellSealedBox={handleSellSealedBox}
          />
        )}

        {tab === 'shop' && (
          <ShopTab
            state={state}
            shopLv={shopLv}
            shelfCap={shelfCap}
            displayCap={displayCap}
            displayStats={displayStats}
            cardByUid={cardByUid}
            onInspect3D={setInspectTarget}
            onAcceptVipOffer={handleAcceptVipOffer}
            onDeclineVipOffer={() => setState((prev) => ({ ...prev, pendingVipOffer: null }))}
            onQuickListTopCards={handleQuickListTopCards}
            onSmartPriceAll={handleSmartPriceAll}
            onUpdateShelfPrice={handleUpdateShelfPrice}
            onUnlist={handleUnlist}
            onToggleDisplayCase={handleToggleDisplayCase}
          />
        )}

        {tab === 'inventory' && (
          <InventoryTab
            state={state}
            listedUidSet={listedUidSet}
            gradingFee={gradingCfg.fee}
            onInspect3D={setInspectTarget}
            onListOnShelf={handleListOnShelf}
            onUnlist={handleUnlist}
            onQuickSellCard={handleQuickSellCard}
            onToggleDisplayCase={handleToggleDisplayCase}
            onSubmitGrading={handleSubmitGrading}
            onBulkClearCommons={handleBulkClearCommons}
          />
        )}

        {tab === 'grading' && (
          <GradingTab
            state={state}
            listedUidSet={listedUidSet}
            onInspect3D={setInspectTarget}
            onSubmitGrading={handleSubmitGrading}
          />
        )}

        {tab === 'dex' && (
          <DexTab
            state={state}
            onClaimAchievement={handleClaimAchievement}
            onInspect3D={setInspectTarget}
          />
        )}

        {tab === 'upgrades' && (
          <UpgradesTab
            state={state}
            shelfCap={shelfCap}
            displayCap={displayCap}
            wholesaleDiscount={wholesaleDiscount}
            gradingCfg={gradingCfg}
            onBuyUpgrade={buyUpgrade}
            onExportSave={handleExportSave}
            onImportSave={handleImportSave}
            onResetSave={handleResetSave}
          />
        )}
      </main>

      {/* Morning Grading Parcel Unboxing Ceremony Modal */}
      {state.pendingGradingReveals.length > 0 && !state.pendingOpening && (
        <GradingRevealModal
          items={state.pendingGradingReveals}
          activeEvent={state.activeEvent}
          onInspect3D={(owned) =>
            setInspectTarget({
              card: CATALOG.byId[owned.templateId],
              finish: owned.finish,
              grade: owned.grade,
            })
          }
          onClose={() => setState((prev) => ({ ...prev, pendingGradingReveals: [] }))}
        />
      )}

      {/* Lazy-Loaded Pack Opener Overlay (persisted in state.pendingOpening so refresh never loses cards!) */}
      {state.pendingOpening && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 text-xs font-bold tracking-widest text-emerald-300 backdrop-blur">
              正在准备 3D 铝箔拆包台...
            </div>
          }
        >
          <PackOpener
            setId={state.pendingOpening.setId}
            packs={state.pendingOpening.packs}
            activeEvent={state.activeEvent}
            fastMode={state.pendingOpening.fastMode}
            onInspect3D={(owned) =>
              setInspectTarget({
                card: CATALOG.byId[owned.templateId],
                finish: owned.finish,
                grade: owned.grade,
              })
            }
            onFinish={handleFinishOpening}
          />
        </Suspense>
      )}

      {/* Lazy-Loaded 3D Holo Card Studio Viewer Modal */}
      {inspectTarget && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 text-xs font-bold tracking-widest text-amber-300 backdrop-blur">
              正在加载 360° 全息鉴赏室...
            </div>
          }
        >
          <HoloCard3DViewer
            card={inspectTarget.card}
            finish={inspectTarget.finish}
            grade={inspectTarget.grade}
            onClose={() => setInspectTarget(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
