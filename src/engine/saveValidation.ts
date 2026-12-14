import { ACTIVE_DEX_IDS, CATALOG, SET_DEFINITIONS } from '../data/catalog';
import type { DaySummary, GameState, MarketEvent, OwnedCard } from '../types';

const ACTIVE_DEX_ID_SET = new Set<number>(ACTIVE_DEX_IDS);

// Validate decoded JSON before any component or economic calculation can consume it.
function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid save data');
}

const text = (x: unknown) => typeof x === 'string';
const id = (x: unknown) => typeof x === 'string' && x.length > 0;
const number = (x: number) => Number.isFinite(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER;
const count = (x: number, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= min && x <= max;
const day = (x: number) => count(x, 1);
const setId = (x: string) => SET_DEFINITIONS.some((def) => def.id === x);
const dexId = (x: number) => Number.isSafeInteger(x) && ACTIVE_DEX_ID_SET.has(x);
const template = (x: string) => id(x) && Object.hasOwn(CATALOG.byId, x);
const grade = (x: string) => ['NONE', '7', '8', '9', '10', '10BL'].includes(x);
const finish = (x: string) => ['normal', 'mirror', 'pokeball', 'masterball'].includes(x);
const rarity = (x: string) => ['C', 'U', 'R', 'RR', 'ACE', 'S', 'AR', 'SR', 'SSR', 'SAR', 'UR'].includes(x);

export function validateLegacyCounts(counts: GameState['sealedBoxes'], migrate: boolean) {
  check(counts && typeof counts === 'object' && !Array.isArray(counts));
  let total = 0;
  for (const [key, qty] of Object.entries(counts)) {
    check(setId(key) && count(qty));
    total += qty;
  }
  // Legacy counts expand into a lot per box. Never allocate an unbounded list from one number.
  if (migrate) check(total <= 10000);
}

function validateEvent(event: MarketEvent) {
  check(id(event.id) && text(event.title) && text(event.description) && day(event.startDay) &&
    day(event.endDay) && event.endDay >= event.startDay && number(event.multiplier) && event.multiplier > 0);
  if (event.targetSet !== undefined) check(setId(event.targetSet));
  if (event.targetDexIds !== undefined) check(Array.isArray(event.targetDexIds) && event.targetDexIds.every(dexId));
  if (event.targetRarities !== undefined) check(Array.isArray(event.targetRarities) && event.targetRarities.every(rarity));
  if (event.targetMega !== undefined) check(typeof event.targetMega === 'boolean');
}

function validateSummary(summary: DaySummary) {
  check(day(summary.day) && count(summary.visitors) && number(summary.grossSales) && number(summary.tableIncome) &&
    number(summary.maintenanceCost) && number(summary.netCashFlow) && count(summary.repGained) &&
    count(summary.gradedReadyCount) && (summary.reliefBonus === undefined || number(summary.reliefBonus)));
  check(Array.isArray(summary.sales) && summary.sales.every((sale) => day(sale.day) && text(sale.cardName) &&
    rarity(sale.rarity) && grade(sale.grade) && finish(sale.finish) && text(sale.customerName) &&
    number(sale.marketPrice) && number(sale.soldPrice) && number(sale.priceRatio)));
}

function validCard(c: OwnedCard) {
  return id(c.uid) && template(c.templateId) && finish(c.finish) && grade(c.grade) &&
    number(c.rawCondition) && c.rawCondition >= 0 && c.rawCondition <= 1 &&
    typeof c.inDisplayCase === 'boolean' && day(c.acquiredDay);
}

export function validateGameState(s: GameState) {
  check(day(s.day) && number(s.cash) && number(s.totalRevenue));
  check([s.repXp, s.totalPacksOpened, s.totalBoxesOpened, s.godPacksOpened, s.blackLabelsGraded,
    s.consecutiveSevenGrades, s.freeGradingVouchers, s.sealedBoxesSold].every((n) => count(n)));
  const u = s.upgrades;
  check(count(u.shelfLv, 1, 5) && count(u.displayLv, 1, 4) && count(u.battleTableLv, 0, 3) &&
    count(u.wholesaleLv, 0, 3) && count(u.gradingLv, 0, 3));
  check([u.magnifier, u.bulkBox, u.fastRipper, u.smartPricer, u.marketForecast, u.billboard].every((v) => typeof v === 'boolean'));
  check([s.inventory, s.shelf, s.gradingQueue, s.pendingGradingReveals, s.sealedBoxLots, s.discoveredDex,
    s.discoveredCards, s.discoveredVariants, s.claimedAchievements, s.recentSummaries].every(Array.isArray));

  const owned = new Set<string>();
  function register(c: OwnedCard) {
    check(validCard(c) && !owned.has(c.uid));
    owned.add(c.uid);
  }
  const available = new Map<string, OwnedCard>();
  for (const c of s.inventory) {
    register(c);
    if (!c.inDisplayCase) available.set(c.uid, c);
  }
  for (const listing of s.shelf) {
    check(available.delete(listing.cardUid) && number(listing.priceRatio) && listing.priceRatio > 0 && day(listing.listedDay));
  }
  for (const order of s.gradingQueue) {
    check(id(order.id) && day(order.submittedDay) && day(order.readyDay) && number(order.feePaid) &&
      (order.expedited === undefined || typeof order.expedited === 'boolean'));
    register(order.card);
  }
  // Reveal items are snapshots of graded cards already returned to inventory.
  for (const item of s.pendingGradingReveals) {
    check(validCard(item.card) && owned.has(item.card.uid) && number(item.feePaid) && number(item.rawPriceBefore));
  }
  const session = s.pendingOpening;
  if (session !== null) {
    const def = SET_DEFINITIONS.find((d) => d.id === session.setId);
    check(def && typeof session.fastMode === 'boolean' && Array.isArray(session.packs) &&
      (session.packs.length === 1 || session.packs.length === def.packsPerBox));
    for (const pack of session.packs) {
      check(pack.setId === def.id && typeof pack.isGodPack === 'boolean' && Array.isArray(pack.cards));
      // Older EM-SP god packs were short. Keep the actual pull, never reroll it.
      const legacy = def.id === 'EM-SP' && pack.isGodPack && [5, 6].includes(pack.cards.length);
      check(pack.cards.length === def.cardsPerPack || legacy);
      for (const c of pack.cards) {
        register(c);
        check(CATALOG.byId[c.templateId].setId === def.id);
      }
    }
  }
  const lots = new Set<string>();
  for (const lot of s.sealedBoxLots) {
    check(id(lot.id) && !lots.has(lot.id) && setId(lot.setId) && day(lot.boughtDay) &&
      number(lot.boughtPrice) && lot.boughtPrice >= 0 && count(lot.unlockedLaterAtBuy) &&
      (lot.orderVersion === undefined || count(lot.orderVersion, 1, 10)));
    lots.add(lot.id);
  }
  check(s.discoveredDex.every(dexId) && s.discoveredCards.every(template) && s.claimedAchievements.every(id));
  check(s.discoveredVariants.every((key) => {
    const parts = key.split(':');
    return parts.length === 2 && template(parts[0]) && finish(parts[1]);
  }));
  if (s.catalogVersion !== undefined) check(id(s.catalogVersion));
  if (s.pendingIdentityResolutions !== undefined) {
    check(Array.isArray(s.pendingIdentityResolutions) &&
      s.pendingIdentityResolutions.every((k) => k === 'EM-SP-ACE-1' || k === 'EM-SP-ACE-2'));
  }
  validateEvent(s.activeEvent);
  validateEvent(s.nextEvent);
  if (s.lastDaySummary !== null) validateSummary(s.lastDaySummary);
  s.recentSummaries.forEach(validateSummary);
  const offer = s.pendingVipOffer;
  if (offer !== null) {
    check(id(offer.id) && id(offer.cardUid) && text(offer.title) && text(offer.npcName) && text(offer.description) &&
      number(offer.offerPrice) && offer.offerPrice > 0 && (offer.bonusSetBox === undefined || setId(offer.bonusSetBox)));
  }
}
