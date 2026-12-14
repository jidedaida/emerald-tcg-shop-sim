import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Layers,
  Package,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ACTIVE_DEX_COUNT, AMBIGUOUS_EMSP_ACE_MAP, CATALOG, SET_DEFINITIONS } from './data/catalog';
import {
  ACHIEVEMENTS,
  acceptVipOffer,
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
  getPreMigrationBackup,
  getSealedBoxLotMarketPrice,
  getShelfCapacity,
  getShopLevel,
  getWholesaleDiscount,
  importGameStateJson,
  loadGameState,
  openBoosterBox,
  openLoosePack,
  resolveAmbiguousCardIdentity,
  SHOP_LEVEL_THRESHOLDS,
  SHOP_TITLES,
  simulateShopDay,
} from './engine/economy';
import type { CardTemplate, Finish, GameState, GradeRank, OwnedCard, SetId } from './types';
import { GradingRevealModal } from './components/GradingRevealModal';
import { PacksTab } from './components/tabs/PacksTab';
import {
  ConfirmResetModal,
  ConsolePromptBar,
  HudSettingsModal,
  type NoticeItem,
  type NoticeTone,
  NotificationStack,
} from './components/GameHudOverlays';
import { useUiSettings } from './hooks/useUiSettings';
import { useGameInput } from './hooks/useGameInput';
import { useGameSave } from './hooks/useGameSave';
import { SaveRecovery, downloadSave } from './components/SaveRecovery';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusLayer } from './components/FocusLayer';
import { packSfx } from './utils/sfx';

const ShopTab = lazy(() => import('./components/tabs/ShopTab').then((m) => ({ default: m.ShopTab })));
const InventoryTab = lazy(() => import('./components/tabs/InventoryTab').then((m) => ({ default: m.InventoryTab })));
const GradingTab = lazy(() => import('./components/tabs/GradingTab').then((m) => ({ default: m.GradingTab })));
const DexTab = lazy(() => import('./components/tabs/DexTab').then((m) => ({ default: m.DexTab })));
const DexDetailModal = lazy(() => import('./components/tabs/DexTab').then((m) => ({ default: m.DexDetailModal })));
const UpgradesTab = lazy(() => import('./components/tabs/UpgradesTab').then((m) => ({ default: m.UpgradesTab })));
const HoloCard3DViewer = lazy(() => import('./components/HoloCard3DViewer'));
const PackOpener = lazy(() => import('./components/PackOpener'));

type TabKey = 'packs' | 'shop' | 'inventory' | 'grading' | 'dex' | 'upgrades';
const TAB_ORDER: TabKey[] = ['packs', 'shop', 'inventory', 'grading', 'dex', 'upgrades'];

interface CashDeltaPop {
  id: number;
  delta: number;
}

export default function App() {
  const [loaded, setLoaded] = useState(loadGameState);
  if (!loaded.ok) {
    return (
      <SaveRecovery
        failure={loaded}
        onRestore={(state, revision) => setLoaded({ ok: true, state, revision, migrated: false })}
      />
    );
  }
  return <Game initial={loaded.state} initialRevision={loaded.revision} />;
}

function Game({ initial, initialRevision }: { initial: GameState; initialRevision: number }) {
  const {
    state,
    setState,
    commitImportedState,
    saveFailed,
    readOnly,
    conflictNotice,
    reloadAndTakeOver,
    retrySave,
  } = useGameSave(initial, initialRevision);
  const settledSessionsRef = useRef(new WeakSet<object>());
  const [selectedDexId, setSelectedDexId] = useState<number | null>(null);
  // Start the renderer alongside the opener, but only for a paid, animated session.
  // The lazy component handles a rejected chunk via the local recovery boundary.
  useEffect(() => {
    const session = state.pendingOpening;
    if (session && !(session.fastMode && session.packs.length > 1)) {
      void import('./components/ThreeBoosterPack').catch(() => {});
    }
  }, [state.pendingOpening]);

  const [tab, setTab] = useState<TabKey>('packs');
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [noticeHistory, setNoticeHistory] = useState<NoticeItem[]>([]);
  const noticeIdRef = useRef(1);
  const activeNotices = useRef<NoticeItem[]>([]);
  const noticeTimersRef = useRef<Map<number, number>>(new Map());

  const [showHudSettings, setShowHudSettings] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [cashPops, setCashPops] = useState<CashDeltaPop[]>([]);
  const prevCashRef = useRef(state.cash);
  const popIdRef = useRef(1);

  const { settings, updateSettings, toggleMute } = useUiSettings();

  // Active 3D Holo Card Studio modal
  const [inspectTarget, setInspectTarget] = useState<{
    card: CardTemplate;
    finish?: Finish;
    grade?: GradeRank;
  } | null>(null);

  const dismissNotice = useCallback((id: number) => {
    const timer = noticeTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      noticeTimersRef.current.delete(id);
    }
    activeNotices.current = activeNotices.current.filter((n) => n.id !== id);
    setNotices(activeNotices.current);
  }, []);

  const showToast = useCallback(
    (msg: string, tone?: NoticeTone) => {
      const inferredTone: NoticeTone =
        tone ??
        (msg.includes('失败') || msg.includes('不足') || msg.includes('⚠️')
          ? 'warning'
          : msg.includes('成交') || msg.includes('成功') || msg.includes('领取') || msg.includes('售出') || msg.includes('入库')
          ? 'success'
          : 'info');

      const now = new Date();
      const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
        now.getSeconds()
      ).padStart(2, '0')}`;

      const existing = activeNotices.current.find((n) => n.message === msg);
      const id = existing?.id ?? noticeIdRef.current++;
      const item: NoticeItem = { id, message: msg, tone: inferredTone, timestamp };
      if (existing) item.count = (existing.count ?? 1) + 1;
      const next = [...activeNotices.current.filter((n) => n.id !== id), item];
      if (next.length > 3) dismissNotice(next.shift()!.id);
      activeNotices.current = next;
      setNotices(next);
      setNoticeHistory((prev) => [item, ...prev].slice(0, 24));
      window.clearTimeout(noticeTimersRef.current.get(id));
      const duration = inferredTone === 'critical' ? 5200 : inferredTone === 'warning' ? 4200 : 3400;
      noticeTimersRef.current.set(id, window.setTimeout(() => dismissNotice(id), duration));
    },
    [dismissNotice]
  );

  useEffect(() => {
    const timers = noticeTimersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  // Track cash deltas for subtle HUD floating feedback numbers
  useEffect(() => {
    const diff = Math.round((state.cash - prevCashRef.current) * 100) / 100;
    prevCashRef.current = state.cash;
    if (Math.abs(diff) < 0.01) return;
    const id = popIdRef.current++;
    setCashPops((prev) => [...prev.slice(-2), { id, delta: diff }]);
    const t = window.setTimeout(() => {
      setCashPops((prev) => prev.filter((p) => p.id !== id));
    }, 1100);
    return () => window.clearTimeout(t);
  }, [state.cash]);

  const shopLv = getShopLevel(state.repXp);
  const prevLvXp = SHOP_LEVEL_THRESHOLDS[Math.max(0, shopLv - 1)] ?? 0;
  const nextLvXp = SHOP_LEVEL_THRESHOLDS[Math.min(SHOP_LEVEL_THRESHOLDS.length - 1, shopLv)] ?? state.repXp;
  const repProgressPct =
    nextLvXp <= prevLvXp
      ? 100
      : Math.min(100, Math.max(0, Math.round(((state.repXp - prevLvXp) / (nextLvXp - prevLvXp)) * 100)));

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

  const switchTab = useCallback((nextTab: TabKey) => {
    setTab((prev) => {
      if (prev !== nextTab) packSfx.playUiTab();
      return nextTab;
    });
  }, []);

  // ==========================================
  // ACTIONS
  // ==========================================
  const ensureWritable = (): boolean => {
    if (!readOnly) return true;
    packSfx.playUiError();
    showToast('当前页为只读模式，请先点击顶部「重新加载最新进度并接管」后再操作', 'warning');
    return false;
  };

  const handleTakeOverTab = () => {
    const res = reloadAndTakeOver();
    if (!res.ok) {
      packSfx.playUiError();
      showToast(`重新加载失败：${res.error}`, 'warning');
      return;
    }
    packSfx.playUiConfirm();
    showToast(`已同步最新进度（Day ${res.state.day}）并接管写入权限！`, 'success');
  };

  const handleResolveAmbiguousAce = (
    ambiguousId: 'EM-SP-ACE-1' | 'EM-SP-ACE-2',
    choice: 'legacy' | 'xy'
  ) => {
    if (!ensureWritable()) return;
    const ok = setState((prev) => resolveAmbiguousCardIdentity(prev, ambiguousId, choice));
    if (!ok) return;
    const label =
      choice === 'legacy'
        ? AMBIGUOUS_EMSP_ACE_MAP[ambiguousId].legacyLabel
        : AMBIGUOUS_EMSP_ACE_MAP[ambiguousId].xyLabel;
    packSfx.playUiConfirm();
    showToast(`已确认 ${ambiguousId} 为「${label}」并完成迁移！`, 'success');
  };

  const handleExportPreMigrationBackup = () => {
    const backup = getPreMigrationBackup();
    const content = backup ?? exportGameStateJson(state);
    packSfx.playUiConfirm();
    downloadSave(content, 'emerald-pre-migration-original.json');
    showToast('已导出迁移前原始存档备份！', 'success');
  };

  const handleBuyLoosePack = (setId: SetId) => {
    if (!ensureWritable() || state.pendingOpening) return;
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
    if (!ensureWritable() || state.pendingOpening) return;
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
    if (!ensureWritable() || state.pendingOpening) return;
    const def = SET_DEFINITIONS.find((s) => s.id === setId)!;
    const cost = Math.round(def.boxPrice * (1 - wholesaleDiscount) * 100) / 100;
    if (state.cash < cost) {
      showToast(`资金不足！囤盒需要 $${cost.toFixed(2)}`);
      return;
    }
    const newLot = createSealedBoxLot(setId, cost, state);
    const ok = setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - cost) * 100) / 100,
      sealedBoxes: {
        ...prev.sealedBoxes,
        [setId]: (prev.sealedBoxes[setId] ?? 0) + 1,
      },
      sealedBoxLots: [...(prev.sealedBoxLots ?? []), newLot],
    }));
    if (!ok) return;
    showToast(`已封存 1 盒 ${def.id} 至绝版冷库（-$${cost.toFixed(2)}），持有满 3 天后开始享受绝版升值！`);
  };

  const handleRipSealedBox = (setId: SetId) => {
    if (!ensureWritable() || state.pendingOpening) return;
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
    if (!ensureWritable() || state.pendingOpening) return;
    const lots = (state.sealedBoxLots ?? []).filter((l) => l.setId === setId);
    if (lots.length === 0) return;
    // Sell oldest (most matured) lot first!
    const oldest = [...lots].sort((a, b) => a.boughtDay - b.boughtDay)[0];
    const { price, mult, heldDays, isMatured } = getSealedBoxLotMarketPrice(oldest, state);
    const repGain = isMatured && price > oldest.boughtPrice ? 20 : 0;
    const ok = setState((prev) => ({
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
    if (!ok) return;
    showToast(
      isMatured
        ? `持有 ${heldDays} 天的 ${setId} 未拆盒按 ${Math.round(mult * 100)}% 售出：+$${price.toFixed(2)}！`
        : `未满 3 天锁仓期，已按渠道回收价（88%）急售 1 盒 ${setId}：+$${price.toFixed(2)}`
    );
  };

  const handleFinishOpening = (keepCards: OwnedCard[], bulkSoldCash: number) => {
    const session = state.pendingOpening;
    if (!session || settledSessionsRef.current.has(session)) return;
    if (!ensureWritable()) return;
    const allPulled = session.packs.flatMap((p) => p.cards);
    const settled = setState((prev) => {
      if (prev.pendingOpening !== session) return prev;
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
    if (!settled) return;
    settledSessionsRef.current.add(session);
    showToast(
      bulkSoldCash > 0
        ? `入库 ${keepCards.length} 张卡，Bulk 快卖回血 +$${bulkSoldCash.toFixed(2)}！`
        : `已入库 ${keepCards.length} 张卡牌！`
    );
  };

  const handleListOnShelf = (card: OwnedCard, customRatio?: number) => {
    if (!ensureWritable()) return;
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
    if (!ensureWritable()) return;
    setState((prev) => ({
      ...prev,
      shelf: prev.shelf.filter((s) => s.cardUid !== uid),
    }));
  };

  const handleUpdateShelfPrice = (uid: string, ratio: number) => {
    if (!ensureWritable()) return;
    setState((prev) => ({
      ...prev,
      shelf: prev.shelf.map((s) => (s.cardUid === uid ? { ...s, priceRatio: ratio } : s)),
    }), 'price');
  };

  const handleQuickListTopCards = () => {
    if (!ensureWritable()) return;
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
    const ok = setState((prev) => ({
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
    if (!ok) return;
    showToast(`已自动将 ${candidates.length} 张最高估值卡牌摆上货架！`);
  };

  const handleSmartPriceAll = () => {
    if (!ensureWritable()) return;
    const ok = setState((prev) => ({
      ...prev,
      shelf: prev.shelf.map((l) => {
        const c = cardByUid.get(l.cardUid);
        if (!c) return l;
        return { ...l, priceRatio: getOptimalRatioForCard(c, displayStats.repToleranceBonus) };
      }),
    }));
    if (!ok) return;
    showToast('已按各客群 Logistic 最优溢价点重新标价！');
  };

  const handleToggleDisplayCase = (card: OwnedCard) => {
    if (!ensureWritable()) return;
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
    if (!ensureWritable()) return;
    if (card.inDisplayCase) {
      showToast('展示柜锁定卡无法直接快卖');
      return;
    }
    const val = getBulkSellPrice(card, state.activeEvent);
    const ok = setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + val) * 100) / 100,
      inventory: prev.inventory.filter((c) => c.uid !== card.uid),
      shelf: prev.shelf.filter((s) => s.cardUid !== card.uid),
    }));
    if (!ok) return;
    showToast(`按 65% 快卖成交 +$${val.toFixed(2)}`);
  };

  const handleBulkClearCommons = () => {
    if (!ensureWritable()) return;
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
    const ok = setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + cashGain) * 100) / 100,
      inventory: prev.inventory.filter((c) => !sellIds.has(c.uid)),
    }));
    if (!ok) return;
    showToast(`Bulk 清理 ${toSell.length} 张普通卡，回笼现金 +$${cashGain.toFixed(2)}！`);
  };

  const handleSubmitGrading = (card: OwnedCard, expedited = false) => {
    if (!ensureWritable()) return;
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
    const ok = setState((prev) => ({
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
    if (!ok) return;
    showToast(
      useVoucher
        ? `已使用免费评级券寄出送检，第 ${state.day + cfg.days} 天清晨开盒出分！`
        : `已寄出${expedited ? '加急' : '标准'}送检（-$${fee}），第 ${state.day + cfg.days} 天清晨开盒出分！`
    );
  };

  const handleAdvanceDay = () => {
    if (!ensureWritable() || state.pendingOpening || state.pendingGradingReveals.length) return;
    const next = simulateShopDay(state);
    if (!setState(next)) return;
    const sum = next.lastDaySummary!;
    if (sum.sales.length > 0) {
      packSfx.playCoinGain();
    } else {
      packSfx.playUiConfirm();
    }
    const reliefNote = sum.reliefBonus ? ` · 触发大木图鉴调研补贴 +$${sum.reliefBonus}！` : '';
    const msg =
      sum.sales.length > 0
        ? `Day ${sum.day} 营业结束：进店 ${sum.visitors} 人，成交 ${sum.sales.length} 单 (+$${sum.grossSales.toFixed(2)})` +
          (sum.gradedReadyCount > 0 ? ` · ${sum.gradedReadyCount} 张评级快递已到件！` : '') +
          reliefNote
        : `Day ${sum.day} 结束：进店 ${sum.visitors} 人，暂无成交（记得把卡上架货架并调优溢价哦！）` + reliefNote;
    showToast(msg, sum.sales.length > 0 ? 'success' : 'info');
    setTab('shop');
  };

  const handleAcceptVipOffer = () => {
    if (!ensureWritable()) return;
    const offer = state.pendingVipOffer;
    if (!offer) return;
    const next = acceptVipOffer(state);
    if (!setState(next) || next.inventory === state.inventory) return;
    packSfx.playCoinGain();
    showToast(`VIP 买断成交！+$${offer.offerPrice.toFixed(2)}，声望 +35！`, 'success');
  };

  const handleClaimAchievement = (achId: string) => {
    if (!ensureWritable()) return;
    const def = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!def || state.claimedAchievements.includes(achId) || !def.check(state)) return;
    const ok = setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash + def.cashReward) * 100) / 100,
      repXp: prev.repXp + def.repReward,
      freeGradingVouchers: prev.freeGradingVouchers + (def.freeVoucherReward ?? 0),
      claimedAchievements: [...prev.claimedAchievements, achId],
    }));
    if (!ok) return;
    packSfx.playCoinGain();
    showToast(
      `领取成就「${def.title}」：+$${def.cashReward}，+${def.repReward} 声望` +
        (def.freeVoucherReward ? `，赠 ${def.freeVoucherReward} 张免费评级券！` : '！'),
      'success'
    );
  };

  const buyUpgrade = (cost: number, updater: (u: GameState['upgrades']) => GameState['upgrades'], label: string) => {
    if (!ensureWritable()) return;
    if (state.cash < cost) {
      packSfx.playUiError();
      showToast(`资金不足！需要 $${cost}`, 'warning');
      return;
    }
    const ok = setState((prev) => ({
      ...prev,
      cash: Math.round((prev.cash - cost) * 100) / 100,
      upgrades: updater(prev.upgrades),
    }));
    if (!ok) return;
    packSfx.playUiConfirm();
    showToast(`升级成功：${label}！`, 'success');
  };

  const handleExportSave = () => {
    packSfx.playUiConfirm();
    downloadSave(exportGameStateJson(state), `emerald-tcg-save-day${state.day}.json`);
    showToast(`已导出 Day ${state.day} 存档备份！`, 'success');
  };

  const handleImportSave = (rawJson: string) => {
    if (!ensureWritable()) return;
    const res = importGameStateJson(rawJson);
    if (!res.ok) {
      packSfx.playUiError();
      showToast(`导入失败：${res.error}`, 'warning');
      return;
    }
    const persisted = commitImportedState(res.state);
    if (!persisted.ok) {
      packSfx.playUiError();
      showToast(
        `导入未生效：${persisted.error ?? '本地存储空间不足，无法写入该存档'}（已保留当前进度）`,
        'warning'
      );
      return;
    }
    packSfx.playUiConfirm();
    showToast(`成功恢复存档（Day ${res.state.day} · 资金 $${res.state.cash.toFixed(2)}）！`, 'success');
  };

  const handleResetSave = () => {
    if (!ensureWritable()) return;
    packSfx.playUiTick();
    setShowResetConfirm(true);
  };

  const handleConfirmReset = () => {
    setShowResetConfirm(false);
    const persisted = commitImportedState(createInitialState());
    if (!persisted.ok) {
      packSfx.playUiError();
      showToast(`重置未生效：${persisted.error ?? '写入失败'}`, 'warning');
      return;
    }
    showToast('已重置存档，欢迎回到 Day 1！', 'info');
  };

  const hasBlockingOverlay = Boolean(
    inspectTarget ||
      selectedDexId !== null ||
      showHudSettings ||
      showResetConfirm ||
      state.pendingOpening ||
      state.pendingGradingReveals.length > 0
  );

  const prompts = useGameInput({
    onPrevTab: () => {
      const idx = TAB_ORDER.indexOf(tab);
      switchTab(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    },
    onNextTab: () => {
      const idx = TAB_ORDER.indexOf(tab);
      switchTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
    },
    onSelectTabIndex: (index) => {
      const target = TAB_ORDER[index];
      if (target) switchTab(target);
    },
    onBack: () => {
      if (inspectTarget) {
        packSfx.playUiBack();
        setInspectTarget(null);
      } else if (selectedDexId !== null) {
        packSfx.playUiBack();
        setSelectedDexId(null);
      } else if (showResetConfirm) {
        packSfx.playUiBack();
        setShowResetConfirm(false);
      } else if (showHudSettings) {
        packSfx.playUiBack();
        setShowHudSettings(false);
      } else if (state.pendingGradingReveals.length > 0 && !state.pendingOpening) {
        packSfx.playUiBack();
        setState((prev) => ({ ...prev, pendingGradingReveals: [] }));
      }
    },
    onToggleSettings: () => {
      if (hasBlockingOverlay && !showHudSettings) return;
      setShowHudSettings((prev) => {
        if (prev) packSfx.playUiBack();
        else packSfx.playUiTick();
        return !prev;
      });
    },
    onToggleMute: toggleMute,
    onAdvanceDay: handleAdvanceDay,
    hasBlockingOverlay,
  });

  const showOnboarding = tab === 'packs' && state.day === 1 && state.totalPacksOpened === 0;

  return (
    <div className={`min-h-screen bg-slate-950 text-slate-100 ${settings.showPromptBar ? 'pb-16 sm:pb-24' : 'pb-16'}`}>
      {readOnly && (
        <div role="alert" className="sticky top-0 z-[105] border-b border-amber-400/50 bg-amber-950/95 px-4 py-2.5 text-center text-xs sm:text-sm text-amber-100">
          <span>{conflictNotice ?? '检测到另一标签页正在运行本存档，当前页面为只读模式，已防止旧快照覆盖进度。'}</span>
          <button
            type="button"
            className="mx-3 cursor-pointer rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950 hover:bg-amber-300"
            onClick={handleTakeOverTab}
          >
            重新加载最新进度并接管
          </button>
          <button type="button" className="cursor-pointer underline" onClick={handleExportSave}>
            导出当前页 JSON
          </button>
        </div>
      )}
      {saveFailed && (
        <div role="alert" className="sticky top-0 z-[100] bg-rose-950 p-3 text-center text-sm text-white">
          存档写入失败，最新进度仅在本页，刷新前请备份。
          <button type="button" className="mx-3 cursor-pointer underline" onClick={handleExportSave}>导出 JSON</button>
          <button type="button" className="cursor-pointer underline" onClick={() => retrySave()}>重试保存</button>
        </div>
      )}
      {state.pendingIdentityResolutions && state.pendingIdentityResolutions.length > 0 && (
        <div role="alert" className="border-b border-sky-400/40 bg-slate-900 px-4 py-3 text-xs text-sky-100">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-amber-300">存档升级待确认：</strong>
              检测到历史版本共享编号的 EM-SP ACE 卡牌，为避免静默换卡，请确认其原始归属版本：
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {state.pendingIdentityResolutions.map((ambId) => {
                if (ambId !== 'EM-SP-ACE-1' && ambId !== 'EM-SP-ACE-2') return null;
                const meta = AMBIGUOUS_EMSP_ACE_MAP[ambId];
                return (
                  <span key={ambId} className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1">
                    <span className="font-mono font-bold text-white">{ambId}</span>
                    <button
                      type="button"
                      onClick={() => handleResolveAmbiguousAce(ambId, 'legacy')}
                      className="cursor-pointer rounded bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-200 hover:bg-emerald-500/35"
                    >
                      {meta.legacyLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveAmbiguousAce(ambId, 'xy')}
                      className="cursor-pointer rounded bg-sky-500/20 px-2 py-0.5 font-bold text-sky-200 hover:bg-sky-500/35"
                    >
                      {meta.xyLabel}
                    </button>
                  </span>
                );
              })}
              <button
                type="button"
                onClick={handleExportPreMigrationBackup}
                className="cursor-pointer rounded border border-slate-600 px-2 py-1 text-slate-200 hover:bg-slate-800"
              >
                导出迁移前原档
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Top Sticky Console-Grade HUD Header */}
      <header inert={hasBlockingOverlay} className="hud-safe-top sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/92 backdrop-blur-md">
        <div className="hud-safe-x mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 py-2.5">
          {/* Brand + Shop Level & Rep Gauge */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-base font-black text-slate-950 shadow-lg shadow-emerald-500/25 ring-1 ring-emerald-200/40">
              EM
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm sm:text-base font-black tracking-tight text-white">
                  宝可梦绿宝石 TCG 卡店
                </h1>
                <span className="inline-flex items-center rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-black text-emerald-300">
                  Day {state.day}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-xs text-slate-300">
                <span className="font-bold text-amber-300">
                  ★ Lv.{shopLv} {SHOP_TITLES[shopLv - 1]}
                </span>
                <div
                  className="flex items-center gap-1.5"
                  title={`声望进度：${state.repXp} / ${nextLvXp}`}
                >
                  <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-700">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-200"
                      style={{ width: `${repProgressPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    {state.repXp}/{nextLvXp}
                  </span>
                </div>
                <span className="hidden sm:inline text-slate-500">·</span>
                <span className="hidden sm:inline font-mono text-xs text-slate-300">
                  图鉴 <strong className="text-emerald-300">{state.discoveredDex.length}</strong>/{ACTIVE_DEX_COUNT}
                </span>
              </div>
            </div>
          </div>

          {/* Critical HUD Metrics + Primary CTA + Quick Accessibility Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Cash Gauge with Floating Delta Numbers */}
            <div className="relative flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/50 px-3.5 py-1.5 shadow-inner">
              <Coins className="h-4 w-4 text-amber-300 shrink-0" />
              <span className="hud-text-shadow font-mono text-lg font-black tracking-tight text-emerald-200">
                ${state.cash.toFixed(2)}
              </span>
              {cashPops.map((p) => (
                <span
                  key={p.id}
                  aria-hidden="true"
                  className={`animate-delta-float hud-text-shadow pointer-events-none absolute -top-4 right-2 font-mono text-xs font-black ${
                    p.delta >= 0 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {p.delta >= 0 ? `▲ +$${p.delta.toFixed(2)}` : `▼ -$${Math.abs(p.delta).toFixed(2)}`}
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAdvanceDay}
              className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 px-4 py-2 text-sm font-black text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 active:scale-[0.98] transition"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>开店营业<span className="hidden sm:inline"> · Day {state.day + 1}</span></span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={settings.sfxMuted ? '开启音效' : '静音音效'}
              title={settings.sfxMuted ? '音效已静音 (按 M 开启)' : '音效已开启 (按 M 静音)'}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300 transition"
            >
              {settings.sfxMuted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
            </button>

            <button
              type="button"
              onClick={() => {
                packSfx.playUiTick();
                setShowHudSettings(true);
              }}
              aria-label="打开 HUD 与无障碍设置"
              title="HUD 缩放 / 安全区 / 色盲辅助 / 消息日志 (按 O)"
              className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300 transition"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {noticeHistory.length > 0 && (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
              )}
            </button>
          </div>
        </div>

        {/* Live Market Trend Ticker (Compact & High-Contrast) */}
        <div className="border-t border-slate-800/80 bg-slate-900/75">
          <div className="hud-safe-x mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 py-1.5 text-xs">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="shrink-0 font-black text-amber-300">
                <span className="hidden sm:inline">◆ 行情风向 </span>至 Day {state.activeEvent.endDay}：
              </span>
              <span className="font-medium text-slate-100">
                {state.activeEvent.title} — {state.activeEvent.description}
              </span>
            </div>
            {state.upgrades.marketForecast && (
              <span className="font-bold text-sky-300">
                ● 下期预告：{state.nextEvent.title}
              </span>
            )}
          </div>
        </div>

        {/* Nintendo Switch-Style Main Nav Tabs (44px+ touch targets, keyboard/bumper hints) */}
        <nav
          role="tablist"
          aria-label="主功能分区"
          className="hud-safe-x mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto py-2"
        >
          {(
            [
              ['packs', '拆包进货', Package, 1],
              ['shop', `货架展柜 ${state.shelf.length}/${shelfCap}`, Store, 2],
              ['inventory', `卡册库存 ${state.inventory.length}`, Layers, 3],
              ['grading', `评级中心 ${state.gradingQueue.length}`, ShieldCheck, 4],
              ['dex', '全国图鉴', BookOpen, 5],
              ['upgrades', '店铺升级', Award, 6],
            ] as const
          ).map(([key, label, Icon, num]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(key)}
                className={`relative flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-black transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25'
                    : 'bg-slate-900/80 text-slate-300 border border-slate-800 hover:border-slate-600 hover:text-white'
                }`}
              >
                {prompts.device === 'desktop' && (
                  <span
                    aria-hidden="true"
                    className={`hidden lg:inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[11px] font-black ${
                      active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {num}
                  </span>
                )}
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
                {key === 'dex' && claimableAchievements.length > 0 && (
                  <span className="inline-flex items-center rounded-full bg-amber-300 px-2 py-0.5 text-xs font-black text-slate-950">
                    ★{claimableAchievements.length}
                  </span>
                )}
                {key === 'shop' && state.pendingVipOffer && (
                  <span className="inline-flex items-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-black text-white">
                    ▲VIP
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Priority Notification Queue */}
      <NotificationStack
        items={notices}
        onDismiss={dismissNotice}
        hasBottomBar={settings.showPromptBar && prompts.device === 'desktop'}
      />

      {/* Main Content (Safe-zone aligned) */}
      <main inert={hasBlockingOverlay} className="hud-safe-x mx-auto max-w-7xl pt-5">
        {showOnboarding && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/35 px-4 py-3 text-sm text-emerald-100">
            <span className="sm:hidden">新手开店：买 EM1 散包 → 上架高价卡 → 开店营业</span>
            <span className="hidden sm:inline">
              <strong className="text-emerald-300">◆ 新手开店 3 步指南：</strong>① 在下方购入{' '}
              <code className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-300">EM1 散包或整盒</code> 体验 3D 撕包与搓边 → ② 去【货架展柜】一键上架高价卡 → ③ 点击右上角「开店营业」赚取第一桶金！
            </span>
          </div>
        )}

        <ErrorBoundary key={tab} fallback={
          <div role="alert" className="p-5 text-center">
            此页面未能加载，请检查网络后刷新。
            <button className="ml-2 text-emerald-300 underline" onClick={() => setTab('packs')}>返回卡包</button>
          </div>
        }>
          <Suspense fallback={<p role="status" className="p-5 text-center text-emerald-300">正在加载页面…</p>}>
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
                onDeclineVipOffer={() => {
                  packSfx.playUiBack();
                  setState((prev) => ({ ...prev, pendingVipOffer: null }));
                }}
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
                onSelectDexId={setSelectedDexId}
                onClaimAchievement={handleClaimAchievement}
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
          </Suspense>
        </ErrorBoundary>
      </main>

      {/* Dynamic Input Prompt Bar (Adapts to Keyboard / Switch / Xbox / PS / Touch) */}
      {settings.showPromptBar && !hasBlockingOverlay && (
        <ConsolePromptBar
          prompts={prompts}
          hasOverlay={hasBlockingOverlay}
          onOpenSettings={() => {
            packSfx.playUiTick();
            setShowHudSettings(true);
          }}
          onAdvanceDay={handleAdvanceDay}
          nextDay={state.day + 1}
        />
      )}

      {/* HUD & Accessibility Options Modal */}
      {showHudSettings && (
        <FocusLayer>
          <HudSettingsModal
            settings={settings}
            history={noticeHistory}
            prompts={prompts}
            onUpdate={updateSettings}
            onToggleMute={toggleMute}
            onClose={() => {
              packSfx.playUiBack();
              setShowHudSettings(false);
            }}
          />
        </FocusLayer>
      )}

      {/* Hold-to-Confirm Safe Save Reset Dialog */}
      {showResetConfirm && (
        <FocusLayer>
          <ConfirmResetModal
            day={state.day}
            cash={state.cash}
            onConfirm={handleConfirmReset}
            onCancel={() => {
              packSfx.playUiBack();
              setShowResetConfirm(false);
            }}
          />
        </FocusLayer>
      )}

      {/* Morning Grading Parcel Unboxing Ceremony Modal */}
      {state.pendingGradingReveals.length > 0 && !state.pendingOpening && (
        <FocusLayer inactive={!!inspectTarget}>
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
            onClose={() => {
              packSfx.playUiBack();
              setState((prev) => ({ ...prev, pendingGradingReveals: [] }));
            }}
          />
        </FocusLayer>
      )}

      {/* Pokédex Multi-Variant Detail Modal (Top-Level Blocking Overlay with Focus Restore) */}
      {selectedDexId !== null && (
        <FocusLayer inactive={!!inspectTarget}>
          <Suspense
            fallback={
              <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-950/90 text-sm font-bold text-emerald-300 backdrop-blur">
                <span>正在打开图鉴档案…</span>
                <button
                  type="button"
                  onClick={() => setSelectedDexId(null)}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                >
                  关闭返回
                </button>
              </div>
            }
          >
            <DexDetailModal
              dexId={selectedDexId}
              state={state}
              onInspect3D={setInspectTarget}
              onClose={() => {
                packSfx.playUiBack();
                setSelectedDexId(null);
              }}
            />
          </Suspense>
        </FocusLayer>
      )}

      {/* Lazy-Loaded Pack Opener Overlay (persisted in state.pendingOpening so refresh never loses cards!) */}
      {state.pendingOpening && (
        <FocusLayer inactive={!!inspectTarget}>
          <ErrorBoundary fallback={
            <div role="dialog" className="fixed inset-0 z-40 grid place-content-center gap-4 bg-slate-950 p-5 text-center">
              <p>拆包台加载失败，本次抽取结果已保留。</p>
              <button
                type="button"
                className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-600"
                onClick={() => {
                  const session = state.pendingOpening;
                  if (session) handleFinishOpening(session.packs.flatMap((p) => p.cards), 0);
                }}
              >
                跳过动画，按原结果全部入库
              </button>
            </div>
          }>
            <Suspense
              fallback={
                <div
                  role="dialog"
                  aria-label="正在准备拆包台"
                  className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-slate-950/92 p-6 text-center backdrop-blur"
                >
                  <div className="text-sm font-bold tracking-widest text-emerald-300">
                    正在准备拆包台…
                  </div>
                  <p className="max-w-sm text-xs text-slate-400">
                    本次抽取的 {state.pendingOpening.packs.reduce((n, p) => n + p.cards.length, 0)} 张卡牌结果已安全锁定。若网络较慢，可直接跳过动画按原结果入库。
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const session = state.pendingOpening;
                      if (session) handleFinishOpening(session.packs.flatMap((p) => p.cards), 0);
                    }}
                    className="min-h-[44px] cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-emerald-400 transition"
                  >
                    按原结果直接入库
                  </button>
                </div>
              }
            >
              <PackOpener
                setId={state.pendingOpening.setId}
                packs={state.pendingOpening.packs}
                activeEvent={state.activeEvent}
                fastMode={state.pendingOpening.fastMode}
                paused={!!inspectTarget}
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
          </ErrorBoundary>
        </FocusLayer>
      )}

      {/* Lazy-Loaded 3D Holo Card Studio Viewer Modal */}
      {inspectTarget && (
        <FocusLayer>
          <ErrorBoundary fallback={
            <div role="alert" className="fixed inset-0 z-50 grid place-content-center gap-4 bg-slate-950 p-5 text-center">
              鉴赏室未能加载，请检查网络或浏览器的 3D 支持。
              <button type="button" className="cursor-pointer text-emerald-300 underline" onClick={() => setInspectTarget(null)}>返回游戏</button>
            </div>
          }>
            <Suspense
              fallback={
                <div
                  role="dialog"
                  aria-label="正在加载全息鉴赏室"
                  className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-slate-950/92 p-6 text-center backdrop-blur"
                >
                  <div className="text-sm font-bold tracking-widest text-amber-300">
                    正在加载 360° 全息鉴赏室（{inspectTarget.card.zhName}）…
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      packSfx.playUiBack();
                      setInspectTarget(null);
                    }}
                    className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 transition"
                  >
                    返回 2D 界面
                  </button>
                </div>
              }
            >
              <HoloCard3DViewer
                card={inspectTarget.card}
                finish={inspectTarget.finish}
                grade={inspectTarget.grade}
                onClose={() => {
                  packSfx.playUiBack();
                  setInspectTarget(null);
                }}
              />
            </Suspense>
          </ErrorBoundary>
        </FocusLayer>
      )}
    </div>
  );
}
