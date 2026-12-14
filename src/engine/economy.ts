import { validateGameState, validateLegacyCounts } from './saveValidation';
import {
  AMBIGUOUS_EMSP_ACE_MAP,
  CATALOG,
  CURRENT_CATALOG_VERSION,
  SET_DEFINITIONS,
} from '../data/catalog';
import type {
  CardTemplate,
  CustomerArchetype,
  DaySummary,
  Finish,
  GameState,
  GradedRevealItem,
  GradeRank,
  MarketEvent,
  OwnedCard,
  PackResult,
  PopTier,
  Rarity,
  SaleRecord,
  SealedBoxLot,
  SetId,
  UpgradeState,
  VipOffer,
} from '../types';

export type { PackResult };

export const BASE_VALUE: Record<Rarity, number> = {
  C: 0.08,
  U: 0.18,
  R: 0.45,
  RR: 1.70,
  ACE: 3.60,
  S: 3.20,
  AR: 4.50,
  SR: 11.50,
  SSR: 14.00,
  SAR: 52.00,
  UR: 72.00,
};

export const POP_MULT: Record<PopTier, number> = {
  S: 2.20,
  A: 1.30,
  B: 0.85,
  C: 0.50,
};

export const GRADE_MULT: Record<GradeRank, number> = {
  NONE: 1.0,
  '7': 0.65,
  '8': 0.85,
  '9': 1.15,
  '10': 2.10,
  '10BL': 4.50,
};

export const RARITY_ORDER: Record<Rarity, number> = {
  C: 1, U: 2, R: 3, RR: 4, ACE: 5, S: 6, AR: 7, SR: 8, SSR: 9, SAR: 10, UR: 11,
};

export const RARITY_LABELS: Record<Rarity, string> = {
  C: 'C 普通',
  U: 'U 非普通',
  R: 'R 稀有闪',
  RR: 'RR 核心ex',
  ACE: 'ACE 桃红',
  S: 'S 色违小闪',
  AR: 'AR 全图插画',
  SR: 'SR 全图浮雕',
  SSR: 'SSR 色违ex',
  SAR: 'SAR 殿堂异画',
  UR: 'UR 黑金秘稀',
};

export const FINISH_LABELS: Record<Finish, string> = {
  normal: '标准',
  mirror: '镜面闪',
  pokeball: '精灵球闪',
  masterball: '大师球闪',
};

export function getFinishMultiplier(rarity: Rarity, finish: Finish): number {
  if (finish === 'normal') return 1.0;
  if (finish === 'mirror') return rarity === 'R' ? 2.0 : 2.5;
  if (finish === 'pokeball') return rarity === 'C' ? 5.0 : 4.0;
  if (finish === 'masterball') {
    if (rarity === 'C') return 55.0;
    if (rarity === 'U') return 32.0;
    return 20.0;
  }
  return 1.0;
}

export function getObtainableFinishes(tpl: CardTemplate): Finish[] {
  if (tpl.setId === 'EM-SP') {
    if (tpl.rarity === 'C' || tpl.rarity === 'U' || tpl.rarity === 'R') {
      return ['normal', 'mirror'];
    }
    return ['normal'];
  }
  if (tpl.rarity === 'C' || tpl.rarity === 'U') {
    return ['normal', 'pokeball', 'masterball'];
  }
  if (tpl.rarity === 'R') {
    return ['normal', 'masterball'];
  }
  return ['normal'];
}

export function getEventMultiplier(tpl: CardTemplate, event: MarketEvent): number {
  let matched = false;
  if (event.targetDexIds && event.targetDexIds.includes(tpl.dexId)) matched = true;
  if (event.targetMega && tpl.isMega) matched = true;
  if (event.targetSet && event.targetSet === tpl.setId) {
    if (!event.targetRarities || event.targetRarities.includes(tpl.rarity)) matched = true;
  } else if (!event.targetSet && event.targetRarities && event.targetRarities.includes(tpl.rarity)) {
    matched = true;
  }
  return matched ? event.multiplier : 1.0;
}

// Valuation cache keyed by active MarketEvent signature + templateId:finish:grade
let cachedEventSig = '';
let marketPriceCache = new Map<string, number>();
let bulkPriceCache = new Map<string, number>();

function getEventCacheKey(event: MarketEvent): string {
  return `${event.id}|${event.multiplier}|${event.targetSet ?? ''}|${event.targetMega ? '1' : '0'}|${event.targetRarities?.join(',') ?? ''}|${event.targetDexIds?.join(',') ?? ''}`;
}

function ensureValuationCache(event: MarketEvent): void {
  const sig = getEventCacheKey(event);
  if (sig !== cachedEventSig) {
    cachedEventSig = sig;
    marketPriceCache = new Map<string, number>();
    bulkPriceCache = new Map<string, number>();
  }
}

export function getCardMarketPrice(card: OwnedCard, event: MarketEvent): number {
  ensureValuationCache(event);
  const key = `${card.templateId}:${card.finish}:${card.grade}`;
  const hit = marketPriceCache.get(key);
  if (hit !== undefined) return hit;

  const tpl = CATALOG.byId[card.templateId];
  if (!tpl) return 0.1;
  const raw =
    BASE_VALUE[tpl.rarity] *
    POP_MULT[tpl.popTier] *
    getFinishMultiplier(tpl.rarity, card.finish) *
    GRADE_MULT[card.grade] *
    getEventMultiplier(tpl, event);
  const price = Math.max(0.05, Math.round(raw * 100) / 100);
  marketPriceCache.set(key, price);
  return price;
}

export const BULK_SELL_RATE = 0.65;
/** Bulk dealer quick-sell acts as a liquidity floor: positive event surges pass through at 25%, dips pass through fully. */
export const BULK_POSITIVE_EVENT_PASSTHROUGH = 0.25;

export function getBulkSellPrice(card: OwnedCard, event: MarketEvent): number {
  ensureValuationCache(event);
  const key = `${card.templateId}:${card.finish}:${card.grade}`;
  const hit = bulkPriceCache.get(key);
  if (hit !== undefined) return hit;

  const tpl = CATALOG.byId[card.templateId];
  if (!tpl) return 0.03;
  const evMult = getEventMultiplier(tpl, event);
  const effectiveEvMult =
    evMult > 1 ? 1 + (evMult - 1) * BULK_POSITIVE_EVENT_PASSTHROUGH : evMult;
  const baseMarket =
    BASE_VALUE[tpl.rarity] *
    POP_MULT[tpl.popTier] *
    getFinishMultiplier(tpl.rarity, card.finish) *
    GRADE_MULT[card.grade] *
    effectiveEvMult;
  const marketRounded = Math.max(0.05, Math.round(baseMarket * 100) / 100);
  const price = Math.max(0.03, Math.round(marketRounded * BULK_SELL_RATE * 100) / 100);
  bulkPriceCache.set(key, price);
  return price;
}

// ==========================================
// SHOP LEVELS & DISPLAY CASE PRESTIGE
// ==========================================
export const SHOP_LEVEL_THRESHOLDS = [
  0, 60, 180, 400, 750, 1300, 2100, 3200, 4700, 6700, 9500, 13500,
];

export const SHOP_TITLES = [
  '古辰镇路边卡摊',
  '古辰镇木屋卡点',
  '凯那市海港卡牌屋',
  '凯那市海景卡吧',
  '凯那市收藏家驿站',
  '紫堇市游戏城联名店',
  '紫堇市对战卡馆',
  '紫堇市闪卡沙龙',
  '水静市百货专柜',
  '水静市顶层旗舰店',
  '水静市殿堂收藏馆',
  '对战开拓区冠军沙龙',
];

export function getShopLevel(repXp: number): number {
  let lv = 1;
  for (let i = 0; i < SHOP_LEVEL_THRESHOLDS.length; i++) {
    if (repXp >= SHOP_LEVEL_THRESHOLDS[i]) lv = i + 1;
  }
  return Math.min(12, lv);
}

export function getShelfCapacity(upgrades: UpgradeState): number {
  return [12, 20, 32, 48, 64][Math.min(4, Math.max(0, upgrades.shelfLv - 1))];
}

export function getDisplayCapacity(upgrades: UpgradeState): number {
  return [4, 8, 12, 16][Math.min(3, Math.max(0, upgrades.displayLv - 1))];
}

export function getWholesaleDiscount(upgrades: UpgradeState): number {
  return [0, 0.02, 0.04, 0.06][Math.min(3, upgrades.wholesaleLv)];
}

export function getGradingConfig(upgrades: UpgradeState): { fee: number; days: number } {
  const table = [
    { fee: 15, days: 3 },
    { fee: 15, days: 2 },
    { fee: 13, days: 2 },
    { fee: 11, days: 1 },
  ];
  return table[Math.min(3, upgrades.gradingLv)];
}

export function getExpeditedGradingConfig(upgrades: UpgradeState): { fee: number; days: number } {
  const baseFee = [28, 25, 22, 18][Math.min(3, upgrades.gradingLv)];
  return { fee: baseFee, days: 1 };
}

const LEGACY_SET_ORDER: Record<SetId, number> = { EM1: 1, EM2: 2, EM3: 3, EM4: 4, XY1: 5, XY2: 6, 'EM-SP': 7 };
/** Aligned with actual shop-level unlock progression (Lv.1 -> 2 -> 3 -> 5 -> 6 -> 9 -> 11). */
const UNLOCK_SET_ORDER: Record<SetId, number> = { EM1: 1, XY1: 2, EM2: 3, XY2: 4, EM3: 5, EM4: 6, 'EM-SP': 7 };
export const CURRENT_SEALED_ORDER_VERSION = 2;

export function countUnlockedLaterSets(
  setId: SetId,
  state: GameState,
  orderVersion = CURRENT_SEALED_ORDER_VERSION
): number {
  const order = orderVersion >= 2 ? UNLOCK_SET_ORDER : LEGACY_SET_ORDER;
  return SET_DEFINITIONS.filter(
    (s) => order[s.id] > order[setId] && isSetUnlocked(s.id, state)
  ).length;
}

export function createSealedBoxLot(setId: SetId, boughtPrice: number, state: GameState): SealedBoxLot {
  return {
    id: `sb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    setId,
    boughtDay: state.day,
    boughtPrice,
    unlockedLaterAtBuy: countUnlockedLaterSets(setId, state, CURRENT_SEALED_ORDER_VERSION),
    orderVersion: CURRENT_SEALED_ORDER_VERSION,
  };
}

/**
 * Sealed Booster Box secondary market price for a specific vaulted lot:
 * - Held < 3 days: 88% dealer spread against boughtPrice (prevents same-day buy/sell exploit!)
 * - Held >= 3 days: appreciates strictly by actual held duration (+3% per 4 held days)
 *   + newly unlocked later sets since purchase (+8% each) + set event boost, capped at 1.60x.
 * - Lots created prior to orderVersion 2 preserve LEGACY_SET_ORDER baseline so existing valuations never jump.
 */
export function getSealedBoxLotMarketPrice(
  lot: SealedBoxLot,
  state: GameState
): {
  price: number;
  mult: number;
  heldDays: number;
  isMatured: boolean;
} {
  const def = SET_DEFINITIONS.find((s) => s.id === lot.setId);
  const heldDays = Math.max(0, state.day - lot.boughtDay);
  if (!def) return { price: Math.round(lot.boughtPrice * 0.88 * 100) / 100, mult: 0.88, heldDays, isMatured: false };

  if (heldDays < 3) {
    // Immediate resale incurs a 12% dealer spread against purchase price (strictly < 100%, zero arbitrage!)
    const price = Math.round(lot.boughtPrice * 0.88 * 100) / 100;
    return { price, mult: 0.88, heldDays, isMatured: false };
  }

  const orderVer = lot.orderVersion ?? 1;
  const newlyUnlockedLater = Math.max(0, countUnlockedLaterSets(lot.setId, state, orderVer) - lot.unlockedLaterAtBuy);
  const ageMult = 1 + Math.floor((heldDays - 2) / 4) * 0.03 + newlyUnlockedLater * 0.08;
  const matchesSealedEvent =
    state.activeEvent.targetSet === lot.setId ||
    (lot.setId === 'XY2' && Boolean(state.activeEvent.targetMega));
  const eventBoost = matchesSealedEvent ? state.activeEvent.multiplier : 1.0;
  const mult = Math.min(1.6, Math.round(ageMult * eventBoost * 100) / 100);
  const price = Math.round(def.boxPrice * mult * 100) / 100;
  return { price, mult, heldDays, isMatured: true };
}

/** Convenience wrapper returning the best/oldest vaulted lot's market price for a set (or day-0 baseline). */
export function getSealedBoxMarketPrice(
  setId: SetId,
  state: GameState
): {
  price: number;
  mult: number;
  heldDays: number;
  isMatured: boolean;
} {
  const lots = (state.sealedBoxLots ?? []).filter((l) => l.setId === setId);
  if (lots.length > 0) {
    const oldest = [...lots].sort((a, b) => a.boughtDay - b.boughtDay)[0];
    return getSealedBoxLotMarketPrice(oldest, state);
  }
  const def = SET_DEFINITIONS.find((s) => s.id === setId);
  const basePrice = def?.boxPrice ?? 127.5;
  return { price: Math.round(basePrice * 0.88 * 100) / 100, mult: 0.88, heldDays: 0, isMatured: false };
}

export function getDisplayCaseStats(state: GameState): {
  totalValue: number;
  effectiveValue: number;
  visitorBonus: number;
  repToleranceBonus: number;
  vipWeightMult: number;
} {
  const displayCards = state.inventory.filter((c) => c.inDisplayCase);
  const totalValue = displayCards.reduce((sum, c) => sum + getCardMarketPrice(c, state.activeEvent), 0);
  const ledMult = state.upgrades.displayLv >= 4 ? 1.2 : 1.0;
  const effectiveValue = totalValue * ledMult;

  const visitorBonus = Math.floor(2.8 * Math.log(1 + effectiveValue / 35));
  let repToleranceBonus = 0.02; // Gentle base tolerance so early shop sells smoothly
  let vipWeightMult = 1.0;
  if (effectiveValue >= 2000) {
    repToleranceBonus = 0.10;
    vipWeightMult = 2.5;
  } else if (effectiveValue >= 700) {
    repToleranceBonus = 0.08;
    vipWeightMult = 1.9;
  } else if (effectiveValue >= 250) {
    repToleranceBonus = 0.06;
    vipWeightMult = 1.5;
  } else if (effectiveValue >= 80) {
    repToleranceBonus = 0.04;
    vipWeightMult = 1.25;
  }

  return { totalValue, effectiveValue, visitorBonus, repToleranceBonus, vipWeightMult };
}

// ==========================================
// 6 EMERALD CUSTOMER ARCHETYPES & LOGISTIC WTP
// ==========================================
export const CUSTOMER_ARCHETYPES: CustomerArchetype[] = [
  {
    id: 'rookie',
    name: '短裤小子 / 迷你裙',
    badge: '新手党',
    unlockLv: 1,
    minBudget: 0.3,
    maxBudget: 15,
    preferredRarities: ['C', 'U', 'R'],
    r0: 1.06,
    k: 22,
    baseWeight: 28,
  },
  {
    id: 'frontier',
    name: '对战开拓区挑战者',
    badge: '竞技党',
    unlockLv: 1,
    minBudget: 2,
    maxBudget: 40,
    preferredRarities: ['RR', 'ACE', 'R'],
    r0: 1.03,
    k: 32,
    baseWeight: 26,
  },
  {
    id: 'coordinator',
    name: '华丽大赛协调家',
    badge: '图鉴党',
    unlockLv: 2,
    minBudget: 5,
    maxBudget: 95,
    preferredRarities: ['AR', 'S', 'RR'],
    prefersMasterball: true,
    r0: 1.18,
    k: 18,
    baseWeight: 22,
  },
  {
    id: 'collector',
    name: '大姐姐 / 帅哥收藏家',
    badge: '收藏家',
    unlockLv: 3,
    minBudget: 15,
    maxBudget: 260,
    preferredRarities: ['SR', 'SSR', 'AR', 'S'],
    prefersGraded: true,
    r0: 1.16,
    k: 16,
    baseWeight: 16,
  },
  {
    id: 'rich',
    name: '富家少爷 / 大小姐',
    badge: '土豪 VIP',
    unlockLv: 4,
    minBudget: 45,
    maxBudget: 3000,
    preferredRarities: ['SAR', 'UR', 'SSR', 'SR'],
    prefersGraded: true,
    r0: 1.25,
    k: 14,
    baseWeight: 10,
  },
];

export function getTargetArchetypeForCard(card: OwnedCard): CustomerArchetype {
  const tpl = CATALOG.byId[card.templateId];
  if (!tpl) return CUSTOMER_ARCHETYPES[0];
  if (tpl.rarity === 'SAR' || tpl.rarity === 'UR' || card.grade === '10' || card.grade === '10BL') {
    return CUSTOMER_ARCHETYPES[4];
  }
  if (tpl.rarity === 'SR' || tpl.rarity === 'SSR' || card.grade === '9') {
    return CUSTOMER_ARCHETYPES[3];
  }
  if (tpl.rarity === 'AR' || tpl.rarity === 'S' || card.finish === 'masterball') {
    return CUSTOMER_ARCHETYPES[2];
  }
  if (tpl.rarity === 'RR' || tpl.rarity === 'ACE') {
    return CUSTOMER_ARCHETYPES[1];
  }
  return CUSTOMER_ARCHETYPES[0];
}

export function getBuyProbability(ratio: number, arch: CustomerArchetype, repToleranceBonus: number): number {
  const rEff = arch.r0 + repToleranceBonus;
  return 1 / (1 + Math.exp(arch.k * (ratio - rEff)));
}

export function getOptimalRatioForCard(card: OwnedCard, repToleranceBonus: number): number {
  const arch = getTargetArchetypeForCard(card);
  let bestR = 1.05;
  let bestScore = -1;
  for (let pct = 96; pct <= 132; pct += 1) {
    const r = pct / 100;
    const p = getBuyProbability(r, arch, repToleranceBonus);
    const pDay = 1 - Math.pow(1 - p, 2);
    const score = r * pDay;
    if (score > bestScore) {
      bestScore = score;
      bestR = r;
    }
  }
  return bestR;
}

export function getPriceTierFeedback(
  card: OwnedCard,
  ratio: number,
  repToleranceBonus: number,
  shopLv = 12
): {
  label: string;
  color: string;
  chancePct: number;
  targetName: string;
  lockedWarning?: string;
} {
  const arch = getTargetArchetypeForCard(card);
  const isTargetUnlocked = arch.unlockLv <= shopLv;

  if (!isTargetUnlocked) {
    // Target VIP/collector hasn't unlocked yet: only unlocked lower-budget customers can impulse-buy if affordable
    const tpl = CATALOG.byId[card.templateId];
    const unlocked = CUSTOMER_ARCHETYPES.filter((a) => a.unlockLv <= shopLv);
    const maxUnlockedBudget = unlocked.reduce((m, a) => Math.max(m, a.maxBudget), 0);
    const baseEstPrice = tpl ? BASE_VALUE[tpl.rarity] * POP_MULT[tpl.popTier] * GRADE_MULT[card.grade] * ratio : 0;
    const impulseChance = baseEstPrice > maxUnlockedBudget ? 0 : Math.min(18, Math.round(getBuyProbability(ratio, unlocked[unlocked.length - 1] ?? arch, repToleranceBonus) * 20));
    return {
      label: '🔒 客群未解锁',
      color: 'text-amber-300',
      chancePct: impulseChance,
      targetName: arch.badge,
      lockedWarning: `需店铺 Lv.${arch.unlockLv} 解锁${arch.badge}（当前 Lv.${shopLv}）`,
    };
  }

  const pSingle = getBuyProbability(ratio, arch, repToleranceBonus);
  const pDay = Math.round((1 - Math.pow(1 - pSingle, 2)) * 100);
  if (ratio <= 0.98) return { label: '🔥 秒杀清仓', color: 'text-orange-400', chancePct: pDay, targetName: arch.badge };
  if (pDay >= 80) return { label: '⚡ 畅销快走', color: 'text-emerald-400', chancePct: pDay, targetName: arch.badge };
  if (pDay >= 55) return { label: '💰 黄金溢价', color: 'text-amber-300', chancePct: pDay, targetName: arch.badge };
  if (pDay >= 25) return { label: '💎 高价守候', color: 'text-sky-300', chancePct: pDay, targetName: arch.badge };
  return { label: '❄️ 有价无市', color: 'text-rose-400', chancePct: pDay, targetName: arch.badge };
}

// ==========================================
// PACK & BOX OPENING (EXACT VERIFIED MATH)
// ==========================================
let uidCounter = 1;
function makeUid(): string {
  uidCounter += 1;
  return `c_${Date.now().toString(36)}_${uidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Unbiased Fisher–Yates shuffle returning a new array */
export function shuffle<T>(arr: readonly T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickTemplate(setId: SetId, rarity: Rarity, excludeIds?: Set<string>): CardTemplate {
  let pool = CATALOG.bySetAndRarity[setId][rarity];
  if (!pool || pool.length === 0) {
    // Graceful fallback if a set lacks that exact bucket
    pool = CATALOG.bySetAndRarity[setId].R.length ? CATALOG.bySetAndRarity[setId].R : CATALOG.cards;
  }
  if (excludeIds && pool.length > 1) {
    const filtered = pool.filter((c) => !excludeIds.has(c.id));
    if (filtered.length > 0) pool = filtered;
  }
  return pickRandom(pool);
}

function createOwned(tpl: CardTemplate, finish: Finish, day: number): OwnedCard {
  return {
    uid: makeUid(),
    templateId: tpl.id,
    finish,
    grade: 'NONE',
    rawCondition: Math.random(),
    inDisplayCase: false,
    acquiredDay: day,
  };
}

export function openLoosePack(setId: SetId, day: number): PackResult {
  if (setId === 'EM-SP') {
    return openHighClassPack(day);
  }

  // 0.10% God Pack
  if (Math.random() < 0.001) {
    const cards = [
      createOwned(pickTemplate(setId, 'AR'), 'normal', day),
      createOwned(pickTemplate(setId, 'AR'), 'normal', day),
      createOwned(pickTemplate(setId, 'SAR'), 'normal', day),
      createOwned(pickTemplate(setId, 'SAR'), 'normal', day),
      createOwned(pickTemplate(setId, 'UR'), 'normal', day),
    ];
    return { setId, cards, isGodPack: true };
  }

  const cards: OwnedCard[] = [];
  // Slots 1-2: C
  for (let i = 0; i < 2; i++) {
    const r = Math.random();
    const finish: Finish = r < 0.005 ? 'masterball' : r < 0.06 ? 'pokeball' : 'normal';
    cards.push(createOwned(pickTemplate(setId, 'C'), finish, day));
  }
  // Slot 3: U
  {
    const r = Math.random();
    const finish: Finish = r < 0.008 ? 'masterball' : r < 0.085 ? 'pokeball' : 'normal';
    cards.push(createOwned(pickTemplate(setId, 'U'), finish, day));
  }
  // Slot 4: Sub-hit
  {
    const r = Math.random();
    const rar: Rarity =
      r < 0.01 ? 'ACE' : r < 0.045 ? 'AR' : r < 0.105 ? 'RR' : r < 0.26 ? 'R' : 'U';
    cards.push(createOwned(pickTemplate(setId, rar), 'normal', day));
  }
  // Slot 5: Main hit
  {
    const r = Math.random();
    const rar: Rarity =
      r < 0.0025 ? 'UR'
      : r < 0.01 ? 'SAR'
      : r < 0.032 ? 'SR'
      : r < 0.05 ? 'ACE'
      : r < 0.105 ? 'AR'
      : r < 0.22 ? 'RR'
      : 'R';
    cards.push(createOwned(pickTemplate(setId, rar), 'normal', day));
  }
  return { setId, cards, isGodPack: false };
}

function openHighClassPack(day: number): PackResult {
  const setId: SetId = 'EM-SP';
  if (Math.random() < 0.005) {
    const cards = [
      ...Array.from({ length: 4 }, () => createOwned(pickTemplate(setId, 'C'), 'mirror', day)),
      createOwned(pickTemplate(setId, 'S'), 'normal', day),
      createOwned(pickTemplate(setId, 'S'), 'normal', day),
      createOwned(pickTemplate(setId, 'SSR'), 'normal', day),
      createOwned(pickTemplate(setId, 'AR'), 'normal', day),
      createOwned(pickTemplate(setId, 'SAR'), 'normal', day),
      createOwned(pickTemplate(setId, 'UR'), 'normal', day),
    ];
    return { setId, cards, isGodPack: true };
  }
  const cards: OwnedCard[] = [];
  for (let i = 0; i < 4; i++) {
    cards.push(createOwned(pickTemplate(setId, 'C'), Math.random() < 0.3 ? 'mirror' : 'normal', day));
  }
  for (let i = 0; i < 3; i++) {
    cards.push(createOwned(pickTemplate(setId, 'U'), Math.random() < 0.3 ? 'mirror' : 'normal', day));
  }
  cards.push(createOwned(pickTemplate(setId, 'R'), Math.random() < 0.3 ? 'mirror' : 'normal', day));
  // Slot 9: S / AR / ACE / RR
  const r9 = Math.random();
  const rar9: Rarity = r9 < 0.1 ? 'ACE' : r9 < 0.3 ? 'AR' : r9 < 0.6 ? 'S' : 'RR';
  cards.push(createOwned(pickTemplate(setId, rar9), 'normal', day));
  // Slot 10: Guaranteed RR+ / SSR / SAR / UR
  const r10 = Math.random();
  const rar10: Rarity = r10 < 0.022 ? 'UR' : r10 < 0.10 ? 'SAR' : r10 < 0.20 ? 'SSR' : 'RR';
  cards.push(createOwned(pickTemplate(setId, rar10), 'normal', day));
  return { setId, cards, isGodPack: false };
}

export function openBoosterBox(setId: SetId, day: number): { packs: PackResult[]; godPackCount: number } {
  if (setId === 'EM-SP') {
    // 10 packs guaranteed: 1 SAR/UR, 1 SSR, 3 S, 2 AR, 1 ACE, 8 RR total
    const packs: PackResult[] = [];
    const mainHits: OwnedCard[] = [];
    const used = new Set<string>();
    const pickUnique = (r: Rarity) => {
      const t = pickTemplate(setId, r, used);
      used.add(t.id);
      return createOwned(t, 'normal', day);
    };
    mainHits.push(pickUnique(Math.random() < 0.22 ? 'UR' : 'SAR'));
    mainHits.push(pickUnique('SSR'));
    for (let i = 0; i < 8; i++) mainHits.push(pickUnique('RR'));
    const shuffledMainHits = shuffle(mainHits);

    const subHits: OwnedCard[] = shuffle([
      pickUnique('S'), pickUnique('S'), pickUnique('S'),
      pickUnique('AR'), pickUnique('AR'), pickUnique('ACE'),
      createOwned(pickTemplate(setId, 'R'), 'mirror', day),
      createOwned(pickTemplate(setId, 'R'), 'normal', day),
      createOwned(pickTemplate(setId, 'R'), 'normal', day),
      createOwned(pickTemplate(setId, 'R'), 'normal', day),
    ]);

    let godPackCount = 0;
    const hasGodPack = Math.random() < 0.012;
    for (let p = 0; p < 10; p++) {
      if (hasGodPack && p === 9) {
        godPackCount = 1;
        packs.push({
          setId,
          isGodPack: true,
          cards: [
            // Upgrade filler slots only; the preallocated box hits must survive.
            ...Array.from({ length: 3 }, () => createOwned(pickTemplate(setId, 'C'), 'mirror', day)),
            subHits[p], shuffledMainHits[p],
            pickUnique('S'), pickUnique('S'), pickUnique('SSR'), pickUnique('SAR'), pickUnique('UR'),
          ],
        });
        continue;
      }
      const cards: OwnedCard[] = [];
      for (let i = 0; i < 4; i++) cards.push(createOwned(pickTemplate(setId, 'C'), Math.random() < 0.3 ? 'mirror' : 'normal', day));
      for (let i = 0; i < 3; i++) cards.push(createOwned(pickTemplate(setId, 'U'), Math.random() < 0.3 ? 'mirror' : 'normal', day));
      cards.push(createOwned(pickTemplate(setId, 'R'), Math.random() < 0.3 ? 'mirror' : 'normal', day));
      cards.push(subHits[p]);
      cards.push(shuffledMainHits[p]);
      packs.push({ setId, cards, isGodPack: false });
    }
    return { packs, godPackCount };
  }

  // Standard 30-Pack Box Guarantee Mapping (Japanese PTCG style)
  const used = new Set<string>();
  const pickUnique = (r: Rarity) => {
    const t = pickTemplate(setId, r, used);
    used.add(t.id);
    return createOwned(t, 'normal', day);
  };

  const slot5Pool: OwnedCard[] = [];
  // 1 Guaranteed SR+ (66% SR, 25% SAR, 9% UR)
  const sr1 = Math.random();
  slot5Pool.push(pickUnique(sr1 < 0.09 ? 'UR' : sr1 < 0.34 ? 'SAR' : 'SR'));
  // 12% Double-Hit Box
  if (Math.random() < 0.12) {
    const sr2 = Math.random();
    slot5Pool.push(pickUnique(sr2 < 0.08 ? 'UR' : sr2 < 0.28 ? 'SAR' : 'SR'));
  }
  // 3 Guaranteed AR
  for (let i = 0; i < 3; i++) slot5Pool.push(pickUnique('AR'));
  // 4 Guaranteed RR
  for (let i = 0; i < 4; i++) slot5Pool.push(pickUnique('RR'));
  // 1 Guaranteed ACE
  slot5Pool.push(pickUnique('ACE'));
  // 1 Guaranteed Master Ball Reverse
  const mbR = Math.random();
  const mbRar: Rarity = mbR < 0.35 ? 'C' : mbR < 0.75 ? 'U' : 'R';
  slot5Pool.push(createOwned(pickTemplate(setId, mbRar), 'masterball', day));

  while (slot5Pool.length < 30) {
    slot5Pool.push(createOwned(pickTemplate(setId, 'R'), 'normal', day));
  }
  const shuffledSlot5 = shuffle(slot5Pool);

  const hasGodPack = Math.random() < 0.005;
  if (hasGodPack) {
    // The god pack replaces only an ordinary R, never an allocated guarantee.
    const filler = shuffledSlot5.findIndex((c) => c.finish === 'normal' && CATALOG.byId[c.templateId].rarity === 'R');
    shuffledSlot5[filler] = shuffledSlot5[29];
  }
  let godPackCount = 0;
  const packs: PackResult[] = [];

  for (let p = 0; p < 30; p++) {
    if (hasGodPack && p === 29) {
      godPackCount = 1;
      packs.push({
        setId,
        isGodPack: true,
        cards: [
          pickUnique('AR'), pickUnique('AR'), pickUnique('SAR'), pickUnique('SAR'), pickUnique('UR'),
        ],
      });
      continue;
    }
    const cards: OwnedCard[] = [
      createOwned(pickTemplate(setId, 'C'), Math.random() < 0.055 ? 'pokeball' : 'normal', day),
      createOwned(pickTemplate(setId, 'C'), Math.random() < 0.055 ? 'pokeball' : 'normal', day),
      createOwned(pickTemplate(setId, 'U'), Math.random() < 0.077 ? 'pokeball' : 'normal', day),
      createOwned(pickTemplate(setId, 'U'), Math.random() < 0.06 ? 'pokeball' : 'normal', day),
      shuffledSlot5[p],
    ];
    packs.push({ setId, cards, isGodPack: false });
  }

  return { packs, godPackCount };
}

// ==========================================
// GRADING SYSTEM (7 ~ 10 BLACK LABEL)
// ==========================================
export function rollGrade(rawCondition: number): GradeRank {
  // Blend card's pack-fresh rawCondition with grading variance so magnifier hints are genuine!
  // Quantiles of the sum of U(0,.65) + U(0,.35), not of a single uniform draw.
  // Its CDF is x²/(2ab) in the lower tail, (x-b/2)/a in the middle, symmetric above.
  const a = 0.65, b = 0.35;
  const score = rawCondition * a + Math.random() * b;
  if (score >= 1 - Math.sqrt(2 * a * b * 0.02)) return '10BL';
  if (score >= 1 - Math.sqrt(2 * a * b * 0.24)) return '10';
  if (score >= 0.30 * a + b / 2) return '9';
  if (score >= Math.sqrt(2 * a * b * 0.08)) return '8';
  return '7';
}

export function getConditionHint(rawCondition: number): { label: string; color: string } {
  if (rawCondition >= 0.85) return { label: '极佳品相 (冲击 10 / 黑标)', color: 'text-amber-300' };
  if (rawCondition >= 0.60) return { label: '优秀品相 (高概率 9~10)', color: 'text-emerald-400' };
  if (rawCondition >= 0.30) return { label: '标准品相 (大概率 8~9)', color: 'text-sky-300' };
  return { label: '边角微瑕 (慎送！易出 7~8)', color: 'text-rose-400' };
}

// ==========================================
// MARKET EVENTS (3-DAY CYCLES)
// ==========================================
export const MARKET_EVENT_TEMPLATES: Omit<MarketEvent, 'startDay' | 'endDay'>[] = [
  {
    id: 'evt-sky-pillar',
    title: '天空之柱异象！龙系与丰缘顶流飙升',
    description: '裂空座、暴飞龙、沙漠蜻蜓、快龙、拉帝兄妹行情全线 +65%！',
    targetDexIds: [384, 373, 330, 149, 380, 381],
    multiplier: 1.65,
  },
  {
    id: 'evt-frontier-cup',
    title: '对战开拓区锦标赛开幕',
    description: '竞技卡组需求暴增，所有 RR (ex) 与 ACE 桃红卡价格 +45%！',
    targetRarities: ['RR', 'ACE'],
    multiplier: 1.45,
  },
  {
    id: 'evt-contest-fever',
    title: '水静市华丽大赛热潮',
    description: '全图叙事画风大受欢迎，所有 AR 插画卡与沙奈朵/美纳斯系列 +55%！',
    targetRarities: ['AR'],
    targetDexIds: [280, 281, 282, 349, 350, 133, 196, 197],
    multiplier: 1.55,
  },
  {
    id: 'evt-primal-clash',
    title: '超古代海陆神兽专题展',
    description: '固拉多、盖欧卡、巨金怪、代欧奇希斯、基拉祈价格暴涨 +70%！',
    targetDexIds: [382, 383, 376, 386, 385, 377, 378, 379],
    multiplier: 1.70,
  },
  {
    id: 'evt-kanto-nostalgia',
    title: '关都怀旧收藏潮再起',
    description: '喷火龙、皮卡丘、超梦、梦幻、耿鬼、伊布家族行情 +60%！',
    targetDexIds: [6, 25, 150, 151, 94, 130, 133],
    multiplier: 1.60,
  },
  {
    id: 'evt-whale-auction',
    title: '海外拍卖行天价成交催化',
    description: '高端殿堂市场情绪沸腾，全卡池 SAR 与 UR 黑金秘稀 +38%！',
    targetRarities: ['SAR', 'UR'],
    multiplier: 1.38,
  },
  {
    id: 'evt-reprint-dip',
    title: '批发商大货补仓 · 短期回调',
    description: 'EM1 常规基础卡短期供应充足，R / RR 回调至 85%（建议先捂盘或低价收货）。',
    targetSet: 'EM1',
    targetRarities: ['R', 'RR'],
    multiplier: 0.85,
  },
  {
    id: 'evt-shiny-hunt',
    title: '色违闪卡猎人狂欢节',
    description: '色违 S / SSR 与城都神兽（洛奇亚/凤王/水君）热度 +60%！',
    targetRarities: ['S', 'SSR'],
    targetDexIds: [249, 250, 245, 248, 251],
    multiplier: 1.60,
  },
  {
    id: 'evt-kalos-legends',
    title: '卡洛斯生命与破坏传说展',
    description: '哲尔尼亚斯、伊裴尔塔尔、基格尔德、甲贺忍蛙、仙子伊布、蒂安希、胡帕、波尔凯尼恩行情 +65%！',
    targetDexIds: [716, 717, 718, 658, 700, 719, 720, 721],
    multiplier: 1.65,
  },
  {
    id: 'evt-mega-evolution',
    title: '超级进化 Mega 巅峰邀请赛',
    description: '全卡池 Mega 超级进化与原始回归卡（含 XY1 / XY2 对应卡面及 XY2 封存盒）行情 +50%！',
    targetMega: true,
    multiplier: 1.50,
  },
];

export function pickMarketEvent(day: number, excludeId?: string): MarketEvent {
  const pool = MARKET_EVENT_TEMPLATES.filter((e) => e.id !== excludeId);
  const tpl = pickRandom(pool);
  return { ...tpl, startDay: day, endDay: day + 2 };
}

// ==========================================
// DAILY SIMULATION ENGINE
// ==========================================
export function simulateShopDay(state: GameState): GameState {
  const shopLv = getShopLevel(state.repXp);
  const displayStats = getDisplayCaseStats(state);
  const baseVisitors = Math.ceil(9 + (shopLv - 1) * 1.8);
  const tableBonus = [0, 2, 4, 6][state.upgrades.battleTableLv];
  const billboardBonus = state.upgrades.billboard ? 5 : 0;
  const totalVisitors = baseVisitors + displayStats.visitorBonus + tableBonus + billboardBonus;

  const unlockedArchs = CUSTOMER_ARCHETYPES.filter((a) => a.unlockLv <= shopLv);
  const pickCustomer = (): CustomerArchetype => {
    const weights = unlockedArchs.map((a) => {
      let w = a.baseWeight;
      if (a.id === 'rich') w *= displayStats.vipWeightMult;
      if (a.id === 'frontier') w += state.upgrades.battleTableLv * 6;
      return w;
    });
    const sum = weights.reduce((s, x) => s + x, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < unlockedArchs.length; i++) {
      r -= weights[i];
      if (r <= 0) return unlockedArchs[i];
    }
    return unlockedArchs[0];
  };

  const cardByUid = new Map<string, OwnedCard>();
  for (const c of state.inventory) cardByUid.set(c.uid, c);

  const remainingShelf = [...state.shelf];
  const soldUids = new Set<string>();
  const sales: SaleRecord[] = [];
  let grossSales = 0;
  let repGained = Math.floor(displayStats.effectiveValue / 120);

  for (let v = 0; v < totalVisitors; v++) {
    if (remainingShelf.length === 0) break;
    const cust = pickCustomer();
    // Each visitor inspects up to 2 matching cards on shelf
    const candidates = remainingShelf.filter((listing) => {
      if (soldUids.has(listing.cardUid)) return false;
      const card = cardByUid.get(listing.cardUid);
      if (!card) return false;
      const tpl = CATALOG.byId[card.templateId];
      if (!tpl) return false;
      const mPrice = getCardMarketPrice(card, state.activeEvent);
      const askPrice = mPrice * listing.priceRatio;
      if (askPrice < cust.minBudget * 0.5 || askPrice > cust.maxBudget) return false;
      const matches =
        cust.preferredRarities.includes(tpl.rarity) ||
        (cust.prefersMasterball && card.finish === 'masterball') ||
        (cust.prefersGraded && card.grade !== 'NONE');
      return matches || Math.random() < 0.12; // 12% impulse cross-browse
    });

    if (candidates.length === 0) continue;
    // Visitors can buy up to 2 cards on a good shopping trip so shelves turn over briskly!
    const picks = shuffle(candidates).slice(0, 2);
    for (const chosen of picks) {
      if (soldUids.has(chosen.cardUid)) continue;
      const card = cardByUid.get(chosen.cardUid)!;
      const tpl = CATALOG.byId[card.templateId]!;
      const pBuy = getBuyProbability(chosen.priceRatio, cust, displayStats.repToleranceBonus);
      if (Math.random() < pBuy) {
        soldUids.add(chosen.cardUid);
        const marketPrice = getCardMarketPrice(card, state.activeEvent);
        const soldPrice = Math.round(marketPrice * chosen.priceRatio * 100) / 100;
        grossSales += soldPrice;
        repGained += Math.max(3, Math.round(RARITY_ORDER[tpl.rarity] * 3.0));
        sales.push({
          day: state.day,
          cardName: tpl.zhName,
          rarity: tpl.rarity,
          finish: card.finish,
          grade: card.grade,
          customerName: cust.name,
          marketPrice,
          soldPrice,
          priceRatio: chosen.priceRatio,
        });
      }
    }
  }

  const nextDay = state.day + 1;
  const tableIncome = [0, 15, 35, 75][state.upgrades.battleTableLv];
  // Very light electricity bill: $0 for Lv.1-Lv.5, only $1~$7/day for Lv.6-Lv.12!
  const maintenanceCost = shopLv <= 5 ? 0 : Math.min(7, shopLv - 5);
  const netCashFlow = Math.round((grossSales + tableIncome - maintenanceCost) * 100) / 100;

  let newInventory = state.inventory.filter((c) => !soldUids.has(c.uid));
  const newShelf = state.shelf.filter((l) => !soldUids.has(l.cardUid));

  // Resolve ready Grading Orders
  let gradedReadyCount = 0;
  let blackLabelsGraded = state.blackLabelsGraded;
  let consecutiveSevenGrades = state.consecutiveSevenGrades;
  const stillGrading = [];
  const newlyRevealed: GradedRevealItem[] = [];
  for (const order of state.gradingQueue) {
    if (order.readyDay <= nextDay) {
      const rawPriceBefore = getCardMarketPrice(order.card, state.activeEvent);
      const grade = rollGrade(order.card.rawCondition);
      if (grade === '10BL') blackLabelsGraded += 1;
      if (grade === '7') consecutiveSevenGrades += 1;
      else consecutiveSevenGrades = 0;
      const gradedCard: OwnedCard = { ...order.card, grade };
      newInventory = [...newInventory, gradedCard];
      newlyRevealed.push({
        card: gradedCard,
        feePaid: order.feePaid,
        rawPriceBefore,
      });
      gradedReadyCount += 1;
      repGained += grade === '10BL' ? 120 : grade === '10' ? 40 : 12;
    } else {
      stillGrading.push(order);
    }
  }

  // Rotate Market Event every 3 days
  let activeEvent = state.activeEvent;
  let nextEvent = state.nextEvent;
  if (nextDay > activeEvent.endDay) {
    activeEvent = { ...nextEvent, startDay: nextDay, endDay: nextDay + 2 };
    nextEvent = pickMarketEvent(nextDay + 3, activeEvent.id);
  }

  // Chance to generate a VIP special offer (if player owns an unlisted high-value card)
  let pendingVipOffer: VipOffer | null = null;
  const vipChance = state.upgrades.billboard ? 0.42 : 0.24;
  if (Math.random() < vipChance) {
    const listedSet = new Set(newShelf.map((s) => s.cardUid));
    const eligible = newInventory.filter((c) => {
      if (c.inDisplayCase || listedSet.has(c.uid)) return false;
      return getCardMarketPrice(c, activeEvent) >= 12;
    });
    if (eligible.length > 0) {
      const pick = pickRandom(eligible);
      const tpl = CATALOG.byId[pick.templateId];
      const mPrice = getCardMarketPrice(pick, activeEvent);
      const offerPrice = Math.round(mPrice * (1.26 + Math.random() * 0.14) * 100) / 100;
      pendingVipOffer = {
        id: `vip_${nextDay}_${pick.uid}`,
        title: 'VIP 收藏家高价急收！',
        npcName: pickRandom(['大吾的管家', '水静市富豪收藏家', '对战开拓区裁判', '华丽大赛赞助商']),
        description: `对方一眼看中了你的「${tpl.zhName}」，愿意跳过货架直接按市场价 ${Math.round((offerPrice / mPrice) * 100)}% 现金买断！`,
        cardUid: pick.uid,
        offerPrice,
      };
    }
  }

  let nextCash = Math.round((state.cash + netCashFlow) * 100) / 100;
  // Anti-bankruptcy relief if cash + inventory value < $10
  const invVal = newInventory.reduce((s, c) => s + getCardMarketPrice(c, activeEvent), 0);
  let reliefBonus = 0;
  if (nextCash + invVal < 10) {
    reliefBonus = 15;
    nextCash = Math.round((nextCash + reliefBonus) * 100) / 100;
  }

  const summary: DaySummary = {
    day: state.day,
    visitors: totalVisitors,
    sales,
    grossSales: Math.round(grossSales * 100) / 100,
    tableIncome,
    maintenanceCost,
    reliefBonus,
    netCashFlow: Math.round((netCashFlow + reliefBonus) * 100) / 100,
    repGained,
    gradedReadyCount,
  };

  const recentSummaries = [...(state.recentSummaries ?? []), summary].slice(-14);

  return {
    ...state,
    day: nextDay,
    cash: nextCash,
    repXp: state.repXp + repGained,
    totalRevenue: Math.round((state.totalRevenue + grossSales + tableIncome) * 100) / 100,
    blackLabelsGraded,
    consecutiveSevenGrades,
    inventory: newInventory,
    shelf: newShelf,
    gradingQueue: stillGrading,
    pendingGradingReveals: [...(state.pendingGradingReveals ?? []), ...newlyRevealed],
    activeEvent,
    nextEvent,
    pendingVipOffer,
    lastDaySummary: summary,
    recentSummaries,
  };
}

// ==========================================
// ACHIEVEMENTS & EMERALD EASTER EGGS
// ==========================================
export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  rewardText: string;
  cashReward: number;
  repReward: number;
  freeVoucherReward?: number;
  check: (s: GameState) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-box',
    title: '人生第一盒',
    desc: '拆开至少 1 整盒卡包（30包/10包）',
    rewardText: '+$25 现金 · +40 声望',
    cashReward: 25,
    repReward: 40,
    check: (s) => s.totalBoxesOpened >= 1,
  },
  {
    id: 'dex-50',
    title: '丰缘新星图鉴',
    desc: '永久点亮 50 只全国图鉴宝可梦',
    rewardText: '+$40 现金 · +80 声望',
    cashReward: 40,
    repReward: 80,
    check: (s) => new Set(s.discoveredDex).size >= 50,
  },
  {
    id: 'dex-202',
    title: '丰缘图鉴制霸',
    desc: '永久点亮 202 只全国图鉴宝可梦',
    rewardText: '+$200 现金 · +350 声望',
    cashReward: 200,
    repReward: 350,
    check: (s) => new Set(s.discoveredDex).size >= 202,
  },
  {
    id: 'dex-386',
    title: '绿宝石 386 全国图鉴霸主',
    desc: '永久点亮全部 386 只绿宝石世代宝可梦（#001~#386）！',
    rewardText: '+$1,000 现金 · +1,500 声望',
    cashReward: 1000,
    repReward: 1500,
    check: (s) => new Set(s.discoveredDex.filter((id) => id >= 1 && id <= 386)).size >= 386,
  },
  {
    id: 'dex-kalos-72',
    title: '卡洛斯 X/Y 图鉴大师',
    desc: '永久点亮全部 72 只 X/Y 时代卡洛斯宝可梦（#650~#721）！',
    rewardText: '+$300 现金 · +500 声望',
    cashReward: 300,
    repReward: 500,
    check: (s) => new Set(s.discoveredDex.filter((id) => id >= 650 && id <= 721)).size >= 72,
  },
  {
    id: 'mega-collector',
    title: '彩蛋 · 超级进化羁绊',
    desc: '图鉴记录至少 10 张不同的 Mega 超级进化或原始回归宝可梦卡面',
    rewardText: '+$220 现金 · +350 声望',
    cashReward: 220,
    repReward: 350,
    check: (s) =>
      new Set(s.discoveredCards.filter((id) => Boolean(CATALOG.byId[id]?.isMega))).size >= 10,
  },
  {
    id: 'first-sar',
    title: '第一束彩虹异画',
    desc: '图鉴记录至少 1 张 SAR 或 UR 殿堂神卡',
    rewardText: '+$60 现金 · +100 声望',
    cashReward: 60,
    repReward: 100,
    check: (s) =>
      s.discoveredCards.some((id) => {
        const t = CATALOG.byId[id];
        return t && (t.rarity === 'SAR' || t.rarity === 'UR');
      }),
  },
  {
    id: 'god-pack',
    title: '天选之子 · God Pack',
    desc: '亲手拆出传说中的整包高罕神包',
    rewardText: '+$250 现金 · +500 声望',
    cashReward: 250,
    repReward: 500,
    check: (s) => s.godPacksOpened >= 1,
  },
  {
    id: 'black-label',
    title: '黑标传说 · 10BL',
    desc: '送检评级命中 2% 极罕见 10 分黑标神卡',
    rewardText: '+$300 现金 · +400 声望',
    cashReward: 300,
    repReward: 400,
    check: (s) => s.blackLabelsGraded >= 1,
  },
  {
    id: 'hoenn-starters',
    title: '彩蛋 · 丰缘御三家羁绊',
    desc: '同时点亮木守宫/火稚鸡/水跃鱼三系全进化链（9只）',
    rewardText: '+$120 现金 · +200 声望',
    cashReward: 120,
    repReward: 200,
    check: (s) => [252, 253, 254, 255, 256, 257, 258, 259, 260].every((id) => s.discoveredDex.includes(id)),
  },
  {
    id: 'weather-trio',
    title: '彩蛋 · 天空与海陆之怒',
    desc: '集齐裂空座(#384)、固拉多(#383)、盖欧卡(#382)图鉴',
    rewardText: '+$350 现金 · +600 声望',
    cashReward: 350,
    repReward: 600,
    check: (s) => [382, 383, 384].every((id) => s.discoveredDex.includes(id)),
  },
  {
    id: 'rev-1000',
    title: '凯那市金牌掌柜',
    desc: '累计卡店营业流水突破 $1,000',
    rewardText: '+$100 现金 · +180 声望',
    cashReward: 100,
    repReward: 180,
    check: (s) => s.totalRevenue >= 1000,
  },
  {
    id: 'charity-grader',
    title: '彩蛋 · 慈善评级家',
    desc: '连续 3 张送检卡牌均评出 7 分（非酋安慰礼）',
    rewardText: '+$45 现金 · +80 声望 · 赠 1 张免费评级券',
    cashReward: 45,
    repReward: 80,
    freeVoucherReward: 1,
    check: (s) => s.consecutiveSevenGrades >= 3,
  },
  {
    id: 'sealed-investor',
    title: '屯盒时间的朋友',
    desc: '在二级市场卖出至少 1 盒封存增值的未拆整盒',
    rewardText: '+$80 现金 · +120 声望',
    cashReward: 80,
    repReward: 120,
    check: (s) => s.sealedBoxesSold >= 1,
  },
];

// ==========================================
// INITIAL STATE & PERSISTENCE
// ==========================================
export const STORAGE_KEY = 'emerald_tcg_shop_sim_v1';
export const BACKUP_STORAGE_KEY = 'emerald_tcg_shop_sim_v1_pre_migration_backup';
export const SAVE_FORMAT_VERSION = 3;

export interface PersistedSaveEnvelope {
  version: 3;
  catalogVersion: string;
  revision: number;
  writerId?: string;
  updatedAt: number;
  state: GameState;
}

export function createInitialState(): GameState {
  const activeEvent = pickMarketEvent(1);
  const nextEvent = pickMarketEvent(4, activeEvent.id);
  return {
    day: 1,
    cash: 220,
    repXp: 0,
    totalRevenue: 0,
    totalPacksOpened: 0,
    totalBoxesOpened: 0,
    godPacksOpened: 0,
    blackLabelsGraded: 0,
    consecutiveSevenGrades: 0,
    freeGradingVouchers: 0,
    sealedBoxesSold: 0,
    inventory: [],
    shelf: [],
    gradingQueue: [],
    pendingGradingReveals: [],
    pendingOpening: null,
    sealedBoxes: { EM1: 0, EM2: 0, EM3: 0, EM4: 0, XY1: 0, XY2: 0, 'EM-SP': 0 },
    sealedBoxLots: [],
    discoveredDex: [],
    discoveredCards: [],
    discoveredVariants: [],
    claimedAchievements: [],
    activeEvent,
    nextEvent,
    pendingVipOffer: null,
    lastDaySummary: null,
    recentSummaries: [],
    upgrades: {
      shelfLv: 1,
      displayLv: 1,
      battleTableLv: 0,
      wholesaleLv: 0,
      gradingLv: 0,
      magnifier: false,
      bulkBox: false,
      fastRipper: false,
      smartPricer: false,
      marketForecast: false,
      billboard: false,
    },
    catalogVersion: CURRENT_CATALOG_VERSION,
  };
}

// A quote belongs to one unlisted, available card, not to a previous inventory snapshot.
export function reconcileVipOffer(state: GameState): GameState {
  const uid = state.pendingVipOffer?.cardUid;
  if (!uid || (state.inventory.some((c) => c.uid === uid && !c.inDisplayCase) &&
      !state.shelf.some((s) => s.cardUid === uid))) return state;
  return { ...state, pendingVipOffer: null };
}

export function acceptVipOffer(state: GameState): GameState {
  const available = reconcileVipOffer(state);
  const offer = available.pendingVipOffer;
  if (!offer) return available;
  return {
    ...available,
    cash: Math.round((available.cash + offer.offerPrice) * 100) / 100,
    totalRevenue: Math.round((available.totalRevenue + offer.offerPrice) * 100) / 100,
    repXp: available.repXp + 35,
    inventory: available.inventory.filter((c) => c.uid !== offer.cardUid),
    pendingVipOffer: null,
  };
}

function collectReferencedTemplateIds(state: GameState): Set<string> {
  const refs = new Set<string>();
  for (const c of state.inventory) refs.add(c.templateId);
  for (const o of state.gradingQueue) refs.add(o.card.templateId);
  for (const r of state.pendingGradingReveals) refs.add(r.card.templateId);
  if (state.pendingOpening) {
    for (const p of state.pendingOpening.packs) {
      for (const c of p.cards) refs.add(c.templateId);
    }
  }
  for (const id of state.discoveredCards) refs.add(id);
  for (const v of state.discoveredVariants) {
    const idx = v.indexOf(':');
    if (idx > 0) refs.add(v.slice(0, idx));
  }
  return refs;
}

function remapTemplateIds(state: GameState, idMap: Record<string, string>): GameState {
  const mapId = (id: string) => idMap[id] ?? id;
  const mapCard = (c: OwnedCard): OwnedCard =>
    Object.hasOwn(idMap, c.templateId) ? { ...c, templateId: idMap[c.templateId] } : c;

  return {
    ...state,
    inventory: state.inventory.map(mapCard),
    gradingQueue: state.gradingQueue.map((o) =>
      Object.hasOwn(idMap, o.card.templateId) ? { ...o, card: mapCard(o.card) } : o
    ),
    pendingGradingReveals: state.pendingGradingReveals.map((r) =>
      Object.hasOwn(idMap, r.card.templateId) ? { ...r, card: mapCard(r.card) } : r
    ),
    pendingOpening: state.pendingOpening
      ? {
          ...state.pendingOpening,
          packs: state.pendingOpening.packs.map((p) => ({
            ...p,
            cards: p.cards.map(mapCard),
          })),
        }
      : null,
    discoveredCards: Array.from(new Set(state.discoveredCards.map(mapId))),
    discoveredVariants: Array.from(
      new Set(
        state.discoveredVariants.map((v) => {
          const idx = v.indexOf(':');
          if (idx <= 0) return v;
          const tid = v.slice(0, idx);
          return Object.hasOwn(idMap, tid) ? `${idMap[tid]}${v.slice(idx)}` : v;
        })
      )
    ),
  };
}

export function resolveAmbiguousCardIdentity(
  state: GameState,
  ambiguousId: 'EM-SP-ACE-1' | 'EM-SP-ACE-2',
  choice: 'legacy' | 'xy'
): GameState {
  const mapping = AMBIGUOUS_EMSP_ACE_MAP[ambiguousId];
  const targetId = choice === 'legacy' ? mapping.legacyId : mapping.xyId;
  const remapped = remapTemplateIds(state, { [ambiguousId]: targetId });
  const remaining = (remapped.pendingIdentityResolutions ?? []).filter((id) => id !== ambiguousId);
  return {
    ...remapped,
    pendingIdentityResolutions: remaining.length > 0 ? remaining : undefined,
    catalogVersion: CURRENT_CATALOG_VERSION,
  };
}

export function normalizeGameState(parsed: Partial<GameState> | null | undefined): GameState {
  const base = createInitialState();
  if (!parsed || typeof parsed.cash !== 'number' || !parsed.upgrades ||
      typeof parsed.upgrades !== 'object' || Array.isArray(parsed.upgrades)) {
    throw new Error('存档缺少有效资金或升级信息');
  }
  const mergedSealed = { ...base.sealedBoxes, ...parsed.sealedBoxes };
  let sealedBoxLots = parsed.sealedBoxLots;
  if (parsed.sealedBoxes !== undefined) validateLegacyCounts(parsed.sealedBoxes, sealedBoxLots === undefined);
  if (sealedBoxLots === undefined) {
    const migrated: SealedBoxLot[] = [];
    for (const def of SET_DEFINITIONS) {
      const qty = mergedSealed[def.id] ?? 0;
      for (let i = 0; i < qty; i++) {
        migrated.push({
          id: `sb_migrated_${def.id}_${i}`,
          setId: def.id,
          boughtDay: Math.max(1, (parsed.day ?? 1) - 3),
          boughtPrice: def.boxPrice,
          unlockedLaterAtBuy: 0,
        });
      }
    }
    sealedBoxLots = migrated;
  }

  let state: GameState = {
    ...base,
    ...parsed,
    upgrades: { ...base.upgrades, ...parsed.upgrades },
    sealedBoxes: mergedSealed,
    sealedBoxLots,
  };
  if (parsed.recentSummaries === undefined && state.lastDaySummary) state.recentSummaries = [state.lastDaySummary];

  // Validate structural integrity before deduplicating or migrating IDs
  validateGameState(state);

  // Normalize & deduplicate permanent collection arrays so duplicate imports cannot inflate progress
  const dedupDex = Array.from(new Set(state.discoveredDex)).sort((a, b) => a - b);
  const dedupCards = Array.from(new Set(state.discoveredCards));
  // Legacy saves without discoveredVariants field get normal finish backfilled for discoveredCards;
  // modern saves with discoveredVariants preserve exact per-finish records without false-positive normal ticks.
  const dedupVariants =
    parsed.discoveredVariants === undefined
      ? Array.from(new Set(dedupCards.map((id) => `${id}:normal`)))
      : Array.from(new Set(state.discoveredVariants));
  const dedupAchievements = Array.from(new Set(state.claimedAchievements));

  state = {
    ...state,
    discoveredDex: dedupDex,
    discoveredCards: dedupCards,
    discoveredVariants: dedupVariants,
    claimedAchievements: dedupAchievements,
  };

  // Migrate ambiguous EM-SP-ACE-1/2 IDs deterministically when era evidence is unambiguous,
  // otherwise keep raw IDs and mark pendingIdentityResolutions without silently swapping species.
  const refs = collectReferencedTemplateIds(state);
  const presentAmbiguous = (['EM-SP-ACE-1', 'EM-SP-ACE-2'] as const).filter((id) => refs.has(id));
  if (presentAmbiguous.length > 0) {
    const rawSealedObj =
      parsed.sealedBoxes && typeof parsed.sealedBoxes === 'object' && !Array.isArray(parsed.sealedBoxes)
        ? (parsed.sealedBoxes as Record<string, unknown>)
        : null;
    const hasLegacySealedShape =
      rawSealedObj !== null &&
      Object.keys(rawSealedObj).length > 0 &&
      !Object.hasOwn(rawSealedObj, 'XY1') &&
      !Object.hasOwn(rawSealedObj, 'XY2');
    const hasXySealedShape =
      rawSealedObj !== null && (Object.hasOwn(rawSealedObj, 'XY1') || Object.hasOwn(rawSealedObj, 'XY2'));

    let hasLegacyOnlyRef = false;
    let hasXyRef = false;
    for (const id of refs) {
      if (CATALOG.legacyOnlyIds.has(id)) hasLegacyOnlyRef = true;
      if (id.startsWith('XY1-') || id.startsWith('XY2-') || CATALOG.newOnlyEmspIds.has(id)) hasXyRef = true;
    }
    if (dedupDex.some((d) => d > 386)) hasXyRef = true;
    const rawActiveEvtId = parsed.activeEvent?.id;
    const rawNextEvtId = parsed.nextEvent?.id;
    if (
      rawActiveEvtId === 'evt-kalos-legends' ||
      rawActiveEvtId === 'evt-mega-evolution' ||
      rawNextEvtId === 'evt-kalos-legends' ||
      rawNextEvtId === 'evt-mega-evolution'
    ) {
      hasXyRef = true;
    }

    const definitelyLegacy = (hasLegacyOnlyRef || hasLegacySealedShape) && !hasXyRef && !hasXySealedShape;
    const definitelyXy = (hasXyRef || hasXySealedShape) && !hasLegacyOnlyRef && !hasLegacySealedShape;

    if (definitelyLegacy) {
      state = remapTemplateIds(state, {
        'EM-SP-ACE-1': AMBIGUOUS_EMSP_ACE_MAP['EM-SP-ACE-1'].legacyId,
        'EM-SP-ACE-2': AMBIGUOUS_EMSP_ACE_MAP['EM-SP-ACE-2'].legacyId,
      });
      state.pendingIdentityResolutions = undefined;
    } else if (definitelyXy) {
      state = remapTemplateIds(state, {
        'EM-SP-ACE-1': AMBIGUOUS_EMSP_ACE_MAP['EM-SP-ACE-1'].xyId,
        'EM-SP-ACE-2': AMBIGUOUS_EMSP_ACE_MAP['EM-SP-ACE-2'].xyId,
      });
      state.pendingIdentityResolutions = undefined;
    } else {
      state.pendingIdentityResolutions = [...presentAmbiguous];
    }
  } else {
    state.pendingIdentityResolutions = undefined;
  }

  state.catalogVersion = CURRENT_CATALOG_VERSION;

  // Lots are authoritative; old saves also kept a redundant count per set.
  state.sealedBoxes = { ...base.sealedBoxes };
  for (const lot of sealedBoxLots) state.sealedBoxes[lot.setId]++;

  // Re-validate migrated copy before committing
  validateGameState(state);
  return reconcileVipOffer(state);
}

export type LoadResult =
  | { ok: true; state: GameState; revision: number; migrated: boolean }
  | { ok: false; error: string; raw: string | null };

export function readStoredSaveRevision(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return 0;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.revision === 'number' && Number.isSafeInteger(parsed.revision) && parsed.revision >= 0) {
      return parsed.revision;
    }
    return 0;
  } catch {
    return null;
  }
}

export function getPreMigrationBackup(): string | null {
  try {
    return localStorage.getItem(BACKUP_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function loadGameState(): LoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { ok: false, error: '浏览器无法读取本地存储，请检查站点权限。', raw: null };
  }
  if (raw === null) return { ok: true, state: createInitialState(), revision: 0, migrated: false };
  const result = importGameStateJsonWithMeta(raw);
  if (!result.ok) return { ...result, raw };

  const needsMigrationBackup =
    result.sourceCatalogVersion !== CURRENT_CATALOG_VERSION || result.sourceVersion < SAVE_FORMAT_VERSION;
  if (needsMigrationBackup) {
    try {
      if (!localStorage.getItem(BACKUP_STORAGE_KEY)) {
        localStorage.setItem(BACKUP_STORAGE_KEY, raw);
      }
    } catch {
      // Non-fatal if storage is near quota; original save remains untouched in STORAGE_KEY until next write
    }
  }

  return {
    ok: true,
    state: result.state,
    revision: result.revision,
    migrated: needsMigrationBackup,
  };
}

export interface SaveOptions {
  expectedRevision?: number;
  writerId?: string;
}

export interface SaveResult {
  ok: boolean;
  revision?: number;
  conflict?: boolean;
  error?: string;
}

export function saveGameState(state: GameState, options?: SaveOptions): SaveResult {
  try {
    const currentRaw = localStorage.getItem(STORAGE_KEY);
    let currentRevision = 0;
    if (currentRaw !== null) {
      try {
        const parsed = JSON.parse(currentRaw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed) &&
          typeof parsed.revision === 'number' &&
          Number.isSafeInteger(parsed.revision) &&
          parsed.revision >= 0
        ) {
          currentRevision = parsed.revision;
        }
      } catch {
        currentRevision = 0;
      }
    }

    if (options?.expectedRevision !== undefined && currentRaw !== null && currentRevision !== options.expectedRevision) {
      return {
        ok: false,
        conflict: true,
        revision: currentRevision,
        error: '检测到其他标签页已更新存档，已阻止旧快照覆盖',
      };
    }

    const nextRevision = (options?.expectedRevision ?? currentRevision) + 1;
    const envelope: PersistedSaveEnvelope = {
      version: SAVE_FORMAT_VERSION,
      catalogVersion: CURRENT_CATALOG_VERSION,
      revision: nextRevision,
      writerId: options?.writerId,
      updatedAt: Date.now(),
      state: { ...state, catalogVersion: CURRENT_CATALOG_VERSION },
    };
    const payload = JSON.stringify(envelope);
    localStorage.setItem(STORAGE_KEY, payload);
    const verified = localStorage.getItem(STORAGE_KEY);
    if (verified !== null && verified !== payload) {
      return { ok: false, error: '存档写入校验不一致，请导出 JSON 备份' };
    }
    return { ok: true, revision: nextRevision };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '本地存储空间不足' };
  }
}

export function exportGameStateJson(state: GameState): string {
  return JSON.stringify(
    {
      version: SAVE_FORMAT_VERSION,
      catalogVersion: CURRENT_CATALOG_VERSION,
      exportedAt: new Date().toISOString(),
      state: { ...state, catalogVersion: CURRENT_CATALOG_VERSION },
    },
    null,
    2
  );
}

function importGameStateJsonWithMeta(
  raw: string
):
  | { ok: true; state: GameState; revision: number; sourceVersion: number; sourceCatalogVersion?: string }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('存档格式无效');
    if ('version' in parsed && parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) {
      return { ok: false, error: '暂不支持此存档版本，请使用对应版本的游戏打开' };
    }
    const sourceVersion = typeof parsed.version === 'number' ? parsed.version : 0;
    const revision =
      typeof parsed.revision === 'number' && Number.isSafeInteger(parsed.revision) && parsed.revision >= 0
        ? parsed.revision
        : 0;
    const inner = 'state' in parsed ? parsed.state : parsed;
    const sourceCatalogVersion =
      typeof parsed.catalogVersion === 'string'
        ? parsed.catalogVersion
        : inner && typeof inner === 'object' && typeof inner.catalogVersion === 'string'
        ? inner.catalogVersion
        : undefined;
    return {
      ok: true,
      state: normalizeGameState(inner),
      revision,
      sourceVersion,
      sourceCatalogVersion,
    };
  } catch (e) {
    return { ok: false, error: e instanceof SyntaxError ? 'JSON 解析失败，请检查存档是否完整' : '存档字段或卡牌引用无效' };
  }
}

export function importGameStateJson(raw: string): { ok: true; state: GameState } | { ok: false; error: string } {
  const res = importGameStateJsonWithMeta(raw);
  return res.ok ? { ok: true, state: res.state } : res;
}

export function isSetUnlocked(setId: SetId, state: GameState): boolean {
  const def = SET_DEFINITIONS.find((s) => s.id === setId);
  if (!def) return false;
  const lv = getShopLevel(state.repXp);
  return lv >= def.unlockRepLv || new Set(state.discoveredDex).size >= def.unlockDexCount;
}
