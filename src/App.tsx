import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Store,
  Package,
  Award,
  BookOpen,
  TrendingUp,
  Layers,
  ShieldCheck,
  Coins,
  Eye,
  Play,
  Lock,
  Unlock,
  RotateCcw,
  Crown,
  Flame,
  Search,
  CheckCircle2,
} from 'lucide-react';
import {
  ACTIVE_DEX_COUNT,
  CATALOG,
  DEFERRED_POKEMON,
  SET_DEFINITIONS,
  tcgdexImg,
} from './data/catalog';
import { ZH_POKEMON_NAMES } from './data/zhNames';
import {
  ACHIEVEMENTS,
  createInitialState,
  getBulkSellPrice,
  getCardMarketPrice,
  getConditionHint,
  getDisplayCapacity,
  getDisplayCaseStats,
  getGradingConfig,
  getOptimalRatioForCard,
  getPriceTierFeedback,
  getShelfCapacity,
  getShopLevel,
  getWholesaleDiscount,
  isSetUnlocked,
  loadGameState,
  openBoosterBox,
  openLoosePack,
  PackResult,
  RARITY_ORDER,
  saveGameState,
  SHOP_LEVEL_THRESHOLDS,
  SHOP_TITLES,
  simulateShopDay,
} from './engine/economy';
import type { CardTemplate, Finish, GameState, GradeRank, OwnedCard, Rarity, SetId } from './types';
import { CardTile } from './components/CardTile';
import { HoloCard3DViewer } from './components/HoloCard3DViewer';
import { PackOpener } from './components/PackOpener';

type TabKey = 'packs' | 'shop' | 'inventory' | 'grading' | 'dex' | 'upgrades';

export default function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [tab, setTab] = useState<TabKey>('packs');
  const [toast, setToast] = useState<string | null>(null);

  // Active pack opening modal
  const [openingSession, setOpeningSession] = useState<{
    setId: SetId;
    packs: PackResult[];
    fastMode: boolean;
  } | null>(null);

  // Active 3D Holo Card Studio modal
  const [inspectTarget, setInspectTarget] = useState<{
    card: CardTemplate;
    finish?: Finish;
    grade?: GradeRank;
  } | null>(null);

  // Inventory & Dex filters
  const [invRarityFilter, setInvRarityFilter] = useState<string>('ALL');
  const [invSort, setInvSort] = useState<'price' | 'rarity' | 'dex'>('price');
  const [dexQuery, setDexQuery] = useState('');
  const [dexFilter, setDexFilter] = useState<'all' | 'hoenn' | 'found' | 'missing'>('all');

  useEffect(() => {
    saveGameState(state);
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout((window as unknown as { __t?: number }).__t);
    (window as unknown as { __t?: number }).__t = window.setTimeout(() => setToast(null), 3200);
  };

  const shopLv = getShopLevel(state.repXp);
  const nextLvXp = SHOP_LEVEL_THRESHOLDS[Math.min(SHOP_LEVEL_THRESHOLDS.length - 1, shopLv)] ?? state.repXp;
  const displayStats = useMemo(() => getDisplayCaseStats(state), [state]);
  const shelfCap = getShelfCapacity(state.upgrades);
  const displayCap = getDisplayCapacity(state.upgrades);
  const wholesaleDiscount = getWholesaleDiscount(state.upgrades);
  const gradingCfg = getGradingConfig(state.upgrades);

  const listedUidSet = useMemo(() => new Set(state.shelf.map((s) => s.cardUid)), [state.shelf]);
  const cardByUid = useMemo(() => {
    const m = new Map<string, OwnedCard>();
    state.inventory.forEach((c) => m.set(c.uid, c));
    return m;
  }, [state.inventory]);

  // Flagship Holo Card Studio showcase templates
  const flagshipHoloTemplates = useMemo(
    () => [CATALOG.byId['EM1-SAR-384'], CATALOG.byId['EM1-SAR-376'], CATALOG.byId['EM1-UR-384']].filter(Boolean),
    []
  );

  // Claimable achievements count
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
    }));
    setOpeningSession({ setId, packs: [result], fastMode: false });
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
    }));
    setOpeningSession({ setId, packs, fastMode: state.upgrades.fastRipper });
  };

  const handleFinishOpening = (keepCards: OwnedCard[], bulkSoldCash: number) => {
    if (!openingSession) return;
    const allPulled = openingSession.packs.flatMap((p) => p.cards);
    setState((prev) => {
      const dexSet = new Set(prev.discoveredDex);
      const cardSet = new Set(prev.discoveredCards);
      let newDexCount = 0;
      for (const c of allPulled) {
        const tpl = CATALOG.byId[c.templateId];
        if (!tpl) continue;
        cardSet.add(tpl.id);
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
      };
    });
    setOpeningSession(null);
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

  const handleSubmitGrading = (card: OwnedCard) => {
    if (card.grade !== 'NONE') return;
    if (card.inDisplayCase || listedUidSet.has(card.uid)) {
      showToast('请先将该卡从货架/展示柜取下再送检');
      return;
    }
    if (state.cash < gradingCfg.fee) {
      showToast(`资金不足！评级费需要 $${gradingCfg.fee}`);
      return;
    }
    setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - gradingCfg.fee) * 100) / 100,
      inventory: prev.inventory.filter((c) => c.uid !== card.uid),
      gradingQueue: [
        ...prev.gradingQueue,
        {
          id: `g_${Date.now()}_${card.uid}`,
          card,
          submittedDay: prev.day,
          readyDay: prev.day + gradingCfg.days,
          feePaid: gradingCfg.fee,
        },
      ],
    }));
    showToast(`已寄出送检（-$${gradingCfg.fee}），第 ${state.day + gradingCfg.days} 天清晨开盒出分！`);
  };

  const handleAdvanceDay = () => {
    const next = simulateShopDay(state);
    setState(next);
    const sum = next.lastDaySummary!;
    const msg =
      sum.sales.length > 0
        ? `Day ${sum.day} 营业结束：进店 ${sum.visitors} 人，成交 ${sum.sales.length} 单 (+$${sum.grossSales.toFixed(2)})` +
          (sum.gradedReadyCount > 0 ? ` · ${sum.gradedReadyCount} 张评级卡已回件！` : '')
        : `Day ${sum.day} 结束：进店 ${sum.visitors} 人，暂无成交（记得把卡上架货架并调优溢价哦！）`;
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
      claimedAchievements: [...prev.claimedAchievements, achId],
    }));
    showToast(`领取成就「${def.title}」：+$${def.cashReward}，+${def.repReward} 声望！`);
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

  // Filtered Inventory
  const filteredInventory = useMemo(() => {
    return state.inventory
      .filter((c) => {
        const tpl = CATALOG.byId[c.templateId];
        if (!tpl) return false;
        if (invRarityFilter === 'HIGH') return RARITY_ORDER[tpl.rarity] >= RARITY_ORDER.RR || c.finish === 'masterball';
        if (invRarityFilter === 'GRADED') return c.grade !== 'NONE';
        if (invRarityFilter === 'UNLISTED') return !listedUidSet.has(c.uid) && !c.inDisplayCase;
        if (invRarityFilter !== 'ALL') return tpl.rarity === invRarityFilter;
        return true;
      })
      .sort((a, b) => {
        const ta = CATALOG.byId[a.templateId];
        const tb = CATALOG.byId[b.templateId];
        if (invSort === 'price') return getCardMarketPrice(b, state.activeEvent) - getCardMarketPrice(a, state.activeEvent);
        if (invSort === 'rarity') return RARITY_ORDER[tb.rarity] - RARITY_ORDER[ta.rarity];
        return ta.dexId - tb.dexId;
      });
  }, [state.inventory, invRarityFilter, invSort, state.activeEvent, listedUidSet]);

  // Filtered 386 Pokédex
  const dexList = useMemo(() => {
    const discoveredSet = new Set(state.discoveredDex);
    const deferredMap = new Map(DEFERRED_POKEMON.map((d) => [d.dexId, d.reason]));
    const items = [];
    for (let id = 1; id <= 386; id++) {
      const zh = ZH_POKEMON_NAMES[id] || `#${id}`;
      const p = CATALOG.pokemonByDex[id];
      const found = discoveredSet.has(id);
      if (dexFilter === 'hoenn' && id < 252) continue;
      if (dexFilter === 'found' && !found) continue;
      if (dexFilter === 'missing' && found) continue;
      if (dexQuery.trim()) {
        const q = dexQuery.trim().toLowerCase();
        const match =
          zh.includes(q) ||
          String(id).includes(q) ||
          (p?.enName?.toLowerCase().includes(q) ?? false);
        if (!match) continue;
      }
      items.push({
        dexId: id,
        zh,
        en: p?.enName ?? '',
        setId: p?.setId ?? '-',
        baseRarity: p?.baseRarity ?? 'C',
        image: p?.image ?? '',
        found,
        deferredReason: deferredMap.get(id),
      });
    }
    return items;
  }, [state.discoveredDex, dexFilter, dexQuery]);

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
        {/* ================= TAB 1: PACKS & HOLO SHOWCASE ================= */}
        {tab === 'packs' && (
          <div className="space-y-8">
            {/* Holo Card Studio Flagship Rare Showcase Banner */}
            <section className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/50 p-5">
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
                  return (
                    <div
                      key={tpl.id}
                      className="flex items-center gap-3.5 rounded-xl border border-slate-700/80 bg-slate-950/75 p-3 hover:border-amber-400/60 transition"
                    >
                      <div className="w-24 shrink-0">
                        <CardTile
                          card={tpl}
                          compact
                          onInspect3D={() => setInspectTarget({ card: tpl })}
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
                          裸卡基准价：${(tpl.rarity === 'UR' ? 253 : 187).toFixed(0)} · 黑标10分：${(tpl.rarity === 'UR' ? 1138.5 : 841.5).toFixed(0)}
                        </div>
                        <button
                          onClick={() => setInspectTarget({ card: tpl })}
                          className="mt-2.5 flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11px] font-black text-neutral-950 hover:bg-amber-200 transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          3D 全息把玩
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Booster Sets Store */}
            <section>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-black text-white">扩展包采购中心（TCGdex 全 386 图鉴实时卡面）</h2>
                  <p className="text-xs text-slate-400">
                    整盒含日版 PTCG 保底（1 SR+、3 AR、4 RR、1 ACE、1 大师球闪、12% 双闪盒、0.5% 神包）且享 85 折批发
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
                            <img
                              src={def.coverImage}
                              alt={def.name}
                              className="h-20 w-14 rounded-lg object-cover ring-1 ring-slate-700 shrink-0"
                            />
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
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              onClick={() => handleBuyLoosePack(def.id)}
                              disabled={state.cash < def.packPrice}
                              className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-center transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <div className="text-[11px] font-bold text-slate-200">
                                散包 ({def.cardsPerPack}张)
                              </div>
                              <div className="font-mono text-sm font-black text-emerald-400">
                                ${def.packPrice.toFixed(2)}
                              </div>
                            </button>

                            <button
                              onClick={() => handleBuyBox(def.id)}
                              disabled={state.cash < boxFinalPrice}
                              className="cursor-pointer rounded-xl bg-emerald-500 px-3 py-2 text-center text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <div className="text-[11px] font-black">
                                整盒 ({def.packsPerBox}包·保底)
                              </div>
                              <div className="font-mono text-sm font-black">
                                ${boxFinalPrice.toFixed(2)}
                              </div>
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
        )}

        {/* ================= TAB 2: SHOP SHELF & DISPLAY CASE ================= */}
        {tab === 'shop' && (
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
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleAcceptVipOffer}
                    className="cursor-pointer rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
                  >
                    立即成交 +${state.pendingVipOffer.offerPrice.toFixed(2)}
                  </button>
                  <button
                    onClick={() => setState((prev) => ({ ...prev, pendingVipOffer: null }))}
                    className="cursor-pointer rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    婉拒保留
                  </button>
                </div>
              </div>
            )}

            {/* Yesterday Summary Report */}
            {state.lastDaySummary && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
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
                    {state.lastDaySummary.maintenanceCost > 0 && (
                      <span className="text-rose-400">电费：-${state.lastDaySummary.maintenanceCost}</span>
                    )}
                    <span className="text-amber-300">声望：+{state.lastDaySummary.repGained}</span>
                  </div>
                </div>
                {state.lastDaySummary.sales.length > 0 ? (
                  <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {state.lastDaySummary.sales.slice(0, 9).map((s, idx) => (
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
                ) : (
                  <p className="mt-2 text-xs text-slate-400">
                    昨日暂无成交。提示：去【拆包室】开包，然后把卡上架到下方货架并调整合理溢价倍率！
                  </p>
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
                    不同客群对溢价容忍度不同：竞技党(RR/ACE) 偏好 100~104%，图鉴党(AR/大师球) 偏好 112~118%，土豪 VIP(SAR/UR/10分) 可接受 120~128%！
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleQuickListTopCards}
                    className="cursor-pointer rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/30"
                  >
                    + 自动上架高价闲置卡
                  </button>
                  {state.upgrades.smartPricer && state.shelf.length > 0 && (
                    <button
                      onClick={handleSmartPriceAll}
                      className="cursor-pointer rounded-xl bg-amber-400/20 border border-amber-400/40 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400/30"
                    >
                      ✨ 一键智能最优定价
                    </button>
                  )}
                </div>
              </div>

              {state.shelf.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 py-10 text-center text-xs text-slate-400">
                  货架空空如也！点击上方「自动上架高价闲置卡」或前往【卡册库存】挑选卡牌上架。
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {state.shelf.map((listing) => {
                    const card = cardByUid.get(listing.cardUid);
                    if (!card) return null;
                    const tpl = CATALOG.byId[card.templateId];
                    const mPrice = getCardMarketPrice(card, state.activeEvent);
                    const askPrice = mPrice * listing.priceRatio;
                    const fb = getPriceTierFeedback(card, listing.priceRatio, displayStats.repToleranceBonus);
                    return (
                      <CardTile
                        key={listing.cardUid}
                        card={tpl}
                        finish={card.finish}
                        grade={card.grade}
                        price={askPrice}
                        compact
                        onInspect3D={() => setInspectTarget({ card: tpl, finish: card.finish, grade: card.grade })}
                        footer={
                          <div className="space-y-1.5 border-t border-slate-800 pt-2">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className={`font-bold ${fb.color}`}>{fb.label}</span>
                              <span className="text-slate-400">
                                {fb.targetName} 日成交约 {fb.chancePct}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.9}
                              max={1.35}
                              step={0.01}
                              value={listing.priceRatio}
                              onChange={(e) => handleUpdateShelfPrice(listing.cardUid, Number(e.target.value))}
                              className="w-full accent-emerald-400"
                            />
                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                              <span>
                                市价 ${mPrice.toFixed(2)} ×{' '}
                                <strong className="text-white">{Math.round(listing.priceRatio * 100)}%</strong>
                              </span>
                              <button
                                onClick={() => handleUnlist(listing.cardUid)}
                                className="cursor-pointer text-rose-400 hover:underline"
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
                    🏆 镇店之宝展示柜（{state.inventory.filter((c) => c.inDisplayCase).length} / {displayCap} 格）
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
                {state.inventory
                  .filter((c) => c.inDisplayCase)
                  .map((c) => {
                    const tpl = CATALOG.byId[c.templateId];
                    return (
                      <CardTile
                        key={c.uid}
                        card={tpl}
                        finish={c.finish}
                        grade={c.grade}
                        price={getCardMarketPrice(c, state.activeEvent)}
                        compact
                        onInspect3D={() => setInspectTarget({ card: tpl, finish: c.finish, grade: c.grade })}
                        footer={
                          <button
                            onClick={() => handleToggleDisplayCase(c)}
                            className="w-full cursor-pointer rounded bg-slate-800 py-1 text-[10px] font-bold text-slate-300 hover:bg-slate-700"
                          >
                            取出展示柜
                          </button>
                        }
                      />
                    );
                  })}
                {state.inventory.filter((c) => c.inDisplayCase).length === 0 && (
                  <div className="col-span-full rounded-xl border border-dashed border-slate-700 py-6 text-center text-xs text-slate-400">
                    前往【卡册库存】点击高罕卡牌上的「锁入展柜」，即可启动镇店声望光环！
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 3: INVENTORY ================= */}
        {tab === 'inventory' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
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
                    onClick={() => setInvRarityFilter(k)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold ${
                      invRarityFilter === k
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={invSort}
                  onChange={(e) => setInvSort(e.target.value as 'price' | 'rarity' | 'dex')}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
                >
                  <option value="price">按市场价从高到低</option>
                  <option value="rarity">按稀有度排序</option>
                  <option value="dex">按全国图鉴编号</option>
                </select>
                <button
                  onClick={handleBulkClearCommons}
                  className="flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  <Coins className="h-3.5 w-3.5" />
                  一键 Bulk 清理 C/U 普通卡 (65%)
                </button>
              </div>
            </div>

            {filteredInventory.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 py-14 text-center text-sm text-slate-400">
                当前筛选下暂无卡牌。去【进货 & 拆包室】拆一包试试手气吧！
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {filteredInventory.slice(0, 80).map((card) => {
                  const tpl = CATALOG.byId[card.templateId];
                  const isListed = listedUidSet.has(card.uid);
                  const mPrice = getCardMarketPrice(card, state.activeEvent);
                  return (
                    <CardTile
                      key={card.uid}
                      card={tpl}
                      finish={card.finish}
                      grade={card.grade}
                      price={mPrice}
                      compact
                      onInspect3D={() => setInspectTarget({ card: tpl, finish: card.finish, grade: card.grade })}
                      footer={
                        <div className="grid grid-cols-2 gap-1 text-[10px]">
                          {isListed ? (
                            <button
                              onClick={() => handleUnlist(card.uid)}
                              className="col-span-2 cursor-pointer rounded bg-sky-500/20 py-1 font-bold text-sky-300"
                            >
                              货架在售中 (点此下架)
                            </button>
                          ) : card.inDisplayCase ? (
                            <button
                              onClick={() => handleToggleDisplayCase(card)}
                              className="col-span-2 cursor-pointer rounded bg-amber-500/20 py-1 font-bold text-amber-300"
                            >
                              🏆 展示柜锁定 (取出)
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => handleListOnShelf(card)}
                                className="cursor-pointer rounded bg-emerald-500/20 py-1 font-bold text-emerald-300 hover:bg-emerald-500/30"
                              >
                                上架零售
                              </button>
                              <button
                                onClick={() => handleQuickSellCard(card)}
                                className="cursor-pointer rounded bg-slate-800 py-1 font-bold text-slate-300 hover:bg-slate-700"
                              >
                                快卖 ${(mPrice * 0.65).toFixed(2)}
                              </button>
                              <button
                                onClick={() => handleToggleDisplayCase(card)}
                                className="cursor-pointer rounded bg-amber-500/15 py-1 font-bold text-amber-200 hover:bg-amber-500/25"
                              >
                                锁入展柜
                              </button>
                              {card.grade === 'NONE' ? (
                                <button
                                  onClick={() => handleSubmitGrading(card)}
                                  className="cursor-pointer rounded bg-indigo-500/20 py-1 font-bold text-indigo-300 hover:bg-indigo-500/30"
                                >
                                  评级 ${gradingCfg.fee}
                                </button>
                              ) : (
                                <button
                                  onClick={() => setInspectTarget({ card: tpl, finish: card.finish, grade: card.grade })}
                                  className="cursor-pointer rounded bg-white/10 py-1 font-bold text-white"
                                >
                                  3D 鉴赏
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
            )}
          </div>
        )}

        {/* ================= TAB 4: GRADING CENTER ================= */}
        {tab === 'grading' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/80 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-black text-white">
                    🛡️ 卡牌送检评级中心（PSA / BGS 黑标二次博弈）
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    当前评级费：<strong className="text-amber-300">${gradingCfg.fee} / 张</strong> · 周期：
                    <strong className="text-emerald-300">{gradingCfg.days} 个游戏日</strong> · 概率分布：
                    7分(8%·0.65x) / 8分(22%·0.85x) / 9分(46%·1.15x) / <strong>10分金标(22%·2.1x)</strong> /{' '}
                    <strong className="text-amber-300">10分黑标(2%·4.5x)</strong>。
                    <span className="ml-1 text-sky-300">
                      理论建议：仅对裸价 &gt; ${(gradingCfg.fee / 0.32).toFixed(0)} 的高价值卡送检！
                    </span>
                  </p>
                </div>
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
                            <div className="font-bold text-white">{tpl.zhName}</div>
                            <div className="text-[10px] text-slate-400">
                              裸卡市价 ${getCardMarketPrice(ord.card, state.activeEvent).toFixed(2)}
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
              <h3 className="mb-3 text-sm font-black text-white">
                可送检裸卡（按市场估值排序）
                {state.upgrades.magnifier && (
                  <span className="ml-2 rounded bg-amber-400/20 px-2 py-0.5 text-[11px] text-amber-300">
                    🔍 专业品相放大镜已启用
                  </span>
                )}
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {state.inventory
                  .filter((c) => c.grade === 'NONE' && !c.inDisplayCase && !listedUidSet.has(c.uid))
                  .sort((a, b) => getCardMarketPrice(b, state.activeEvent) - getCardMarketPrice(a, state.activeEvent))
                  .slice(0, 20)
                  .map((card) => {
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
                        onInspect3D={() => setInspectTarget({ card: tpl, finish: card.finish })}
                        footer={
                          <div className="space-y-1.5">
                            {hint && <div className={`text-[10px] font-bold ${hint.color}`}>{hint.label}</div>}
                            <button
                              onClick={() => handleSubmitGrading(card)}
                              disabled={state.cash < gradingCfg.fee}
                              className="w-full cursor-pointer rounded-lg bg-indigo-500 py-1.5 text-[11px] font-black text-white hover:bg-indigo-400 disabled:opacity-40"
                            >
                              寄送评级 (-${gradingCfg.fee})
                            </button>
                          </div>
                        }
                      />
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 5: 386 POKEDEX & ACHIEVEMENTS ================= */}
        {tab === 'dex' && (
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
                            onClick={() => handleClaimAchievement(ach.id)}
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
                    📖 全国图鉴 #001~#386（已点亮 {state.discoveredDex.length} / 386 · TCGdex 实装 {ACTIVE_DEX_COUNT} 只
                    {DEFERRED_POKEMON.length > 0 ? `，暂缺搁置 ${DEFERRED_POKEMON.length} 只` : ''}）
                  </h2>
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
                      ['all', '全部 386'],
                      ['hoenn', '丰缘 #252~386'],
                      ['found', '已点亮'],
                      ['missing', '未收集'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      onClick={() => setDexFilter(k)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold ${
                        dexFilter === k ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
                {dexList.map((item) => {
                  const baseTpl = CATALOG.byId[`${item.setId}-BASE-${item.dexId}`];
                  return (
                    <div
                      key={item.dexId}
                      onClick={() => {
                        if (baseTpl) setInspectTarget({ card: baseTpl });
                      }}
                      title={baseTpl ? '点击进入 360° 自由旋转 3D 卡面预览' : undefined}
                      className={`flex flex-col items-center rounded-xl border p-1.5 text-center transition ${
                        baseTpl ? 'cursor-pointer hover:border-amber-400/70 hover:scale-[1.03]' : ''
                      } ${
                        item.found
                          ? 'border-emerald-500/40 bg-slate-900'
                          : 'border-slate-800/80 bg-slate-950/60 opacity-60'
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
                          <div className="flex h-full items-center justify-center p-1 text-[9px] text-slate-500">
                            暂缺搁置
                          </div>
                        )}
                      </div>
                      <div className="mt-1 w-full truncate text-[10px] font-bold text-slate-200">
                        #{String(item.dexId).padStart(3, '0')} {item.zh}
                      </div>
                      <div className="text-[9px] text-slate-500">
                        {item.setId} · {item.baseRarity}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 6: UPGRADES & SAVE ================= */}
        {tab === 'upgrades' && (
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
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, shelfLv: u.shelfLv + 1 }), '单卡货架扩容')}
                />

                <UpgradeRow
                  title={`镇店展示柜升级 (Lv.${state.upgrades.displayLv}/4 · 当前 ${displayCap} 格)`}
                  desc="初始 4 格，扩容至 8/12/16 格，Lv.4 解锁 LED 防紫外线 (+20% 声望估值)"
                  cost={[140, 460, 1350][state.upgrades.displayLv - 1]}
                  maxed={state.upgrades.displayLv >= 4}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, displayLv: u.displayLv + 1 }), '镇店展示柜升级')}
                />

                <UpgradeRow
                  title={`PTCG 对战桌设施 (Lv.${state.upgrades.battleTableLv}/3)`}
                  desc="每日提供 $15/$35/$75 场地费并额外吸引竞技党秒收 RR/ACE 卡"
                  cost={[220, 720, 1750][state.upgrades.battleTableLv]}
                  maxed={state.upgrades.battleTableLv >= 3}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, battleTableLv: u.battleTableLv + 1 }), 'PTCG 对战桌')}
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
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, wholesaleLv: u.wholesaleLv + 1 }), '批发商 VIP 返点')}
                />

                <UpgradeRow
                  title={`评级机构绿色通道 (Lv.${state.upgrades.gradingLv}/3 · $${gradingCfg.fee} / ${gradingCfg.days}天)`}
                  desc="缩短评级耗时并降低单张费用，显著提升送检 ROI"
                  cost={[350, 1100, 2800][state.upgrades.gradingLv]}
                  maxed={state.upgrades.gradingLv >= 3}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, gradingLv: u.gradingLv + 1 }), '评级绿色通道')}
                />

                <UpgradeRow
                  title="专业品相放大镜"
                  desc="送检前预览裸卡品相倾向，提前筛掉易出 7~8 分的瑕疵卡！"
                  cost={650}
                  maxed={state.upgrades.magnifier}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, magnifier: true }), '专业品相放大镜')}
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
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, bulkBox: true }), '批量 Bulk 整理盒')}
                />

                <UpgradeRow
                  title="高速整盒拆包机"
                  desc="采购整盒时跳过封膜动画，直接弹出全部高罕命中总览"
                  cost={500}
                  maxed={state.upgrades.fastRipper}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, fastRipper: true }), '高速整盒拆包机')}
                />

                <UpgradeRow
                  title="智能客群定价助手"
                  desc="解锁【一键智能最优定价】，自动按各客群 Logistic 收益峰值标价"
                  cost={1200}
                  maxed={state.upgrades.smartPricer}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, smartPricer: true }), '智能客群定价助手')}
                />
              </div>

              {/* Branch D: Market Intel & Save Reset */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
                <h3 className="text-sm font-black text-fuchsia-300">📰 分支 D · 行情情报与营销推广</h3>

                <UpgradeRow
                  title="丰缘行情早报订阅"
                  desc="在顶部行情条提前预告下一周期二级市场热点，精准囤货套利"
                  cost={400}
                  maxed={state.upgrades.marketForecast}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, marketForecast: true }), '丰缘行情早报')}
                />

                <UpgradeRow
                  title="水静市巨幅广告牌"
                  desc="每日固定 +4 名进店客流，且 VIP 收藏家急收事件触发率翻倍"
                  cost={1500}
                  maxed={state.upgrades.billboard}
                  cash={state.cash}
                  onBuy={(cost) => buyUpgrade(cost, (u) => ({ ...u, billboard: true }), '水静市巨幅广告牌')}
                />

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    进度已自动保存至浏览器本地存储 (LocalStorage)
                  </span>
                  <button
                    onClick={() => {
                      if (window.confirm('确定清空当前存档并重新从 Day 1 ($220) 开始吗？')) {
                        const fresh = createInitialState();
                        setState(fresh);
                        showToast('已重置存档！');
                      }
                    }}
                    className="flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    重置存档
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Pack Opener Overlay */}
      {openingSession && (
        <PackOpener
          setId={openingSession.setId}
          packs={openingSession.packs}
          activeEvent={state.activeEvent}
          fastMode={openingSession.fastMode}
          onInspect3D={(owned) =>
            setInspectTarget({
              card: CATALOG.byId[owned.templateId],
              finish: owned.finish,
              grade: owned.grade,
            })
          }
          onFinish={handleFinishOpening}
        />
      )}

      {/* 3D Holo Card Studio Viewer Modal */}
      {inspectTarget && (
        <HoloCard3DViewer
          card={inspectTarget.card}
          finish={inspectTarget.finish}
          grade={inspectTarget.grade}
          onClose={() => setInspectTarget(null)}
        />
      )}
    </div>
  );
}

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
        <span className="shrink-0 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-[11px] font-black text-emerald-400">
          已满级
        </span>
      ) : (
        <button
          onClick={() => onBuy(cost)}
          disabled={cash < cost}
          className="shrink-0 cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 font-mono text-xs font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          ${cost}
        </button>
      )}
    </div>
  );
}
