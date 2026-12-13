import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let vite;
let economy;
let catalogMod;

describe('Emerald TCG Economy & Persistence Engine', () => {
  before(async () => {
    vite = await createServer({
      server: { middlewareMode: true },
      appType: 'custom',
      logLevel: 'silent',
    });
    economy = await vite.ssrLoadModule('/src/engine/economy.ts');
    catalogMod = await vite.ssrLoadModule('/src/data/catalog.ts');
  });

  after(async () => {
    if (vite) await vite.close();
  });

  it('loads all 386 Pokémon and builds byDex multi-variant index', () => {
    assert.equal(catalogMod.ACTIVE_DEX_COUNT, 386);
    assert.ok(catalogMod.CATALOG.cards.length > 500);
    // Rayquaza (#384) should have base + SAR + UR + SP variants
    const rayVariants = catalogMod.CATALOG.byDex[384] ?? [];
    assert.ok(rayVariants.length >= 4, `Expected >=4 Rayquaza variants, got ${rayVariants.length}`);
    assert.ok(catalogMod.CATALOG.byId['EM1-SAR-384'].image.endsWith('.webp'));
  });

  it('Fisher-Yates shuffle preserves elements without mutating input', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const out = economy.shuffle(src);
    assert.deepEqual(src, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.deepEqual([...out].sort((a, b) => a - b), src);
  });

  it('enforces Japanese PTCG booster box guarantees on EM1', () => {
    for (let trial = 0; trial < 20; trial++) {
      const { packs, godPackCount } = economy.openBoosterBox('EM1', 1);
      assert.equal(packs.length, 30);
      if (godPackCount > 0) continue; // God pack replaces 30th pack
      const all = packs.flatMap((p) => p.cards);
      assert.equal(all.length, 150);
      const countRarity = (r) =>
        all.filter((c) => catalogMod.CATALOG.byId[c.templateId].rarity === r).length;
      const srPlus = countRarity('SR') + countRarity('SAR') + countRarity('UR');
      const masterballs = all.filter((c) => c.finish === 'masterball').length;
      assert.ok(srPlus >= 1, 'Box must contain at least 1 SR+');
      assert.equal(countRarity('AR'), 3, 'Box must contain 3 AR');
      assert.equal(countRarity('RR'), 4, 'Box must contain 4 RR');
      assert.equal(countRarity('ACE'), 1, 'Box must contain 1 ACE');
      assert.equal(masterballs, 1, 'Box must contain 1 Master Ball');
    }
  });

  it('maintains anti-exploit Bulk ROI strictly below max-discounted box cost across EM1 & EM-SP', () => {
    const neutralEvent = {
      id: 'neutral',
      title: 'Neutral',
      description: '',
      multiplier: 1.0,
      startDay: 1,
      endDay: 3,
    };
    const trials = 160;
    for (const [setId, baseBoxCost] of [['EM1', 127.5], ['EM-SP', 198.0]]) {
      let totalMarket = 0;
      let totalBulk = 0;
      for (let i = 0; i < trials; i++) {
        const { packs } = economy.openBoosterBox(setId, 1);
        const all = packs.flatMap((p) => p.cards);
        totalMarket += all.reduce((s, c) => s + economy.getCardMarketPrice(c, neutralEvent), 0);
        totalBulk += all.reduce((s, c) => s + economy.getBulkSellPrice(c, neutralEvent), 0);
      }
      const avgMarket = totalMarket / trials;
      const avgBulk = totalBulk / trials;
      const minDiscountedBoxCost = baseBoxCost * (1 - 0.06);
      assert.ok(
        avgBulk < minDiscountedBoxCost,
        `${setId} Bulk EV ($${avgBulk.toFixed(2)}) must stay below max-discounted box cost ($${minDiscountedBoxCost.toFixed(2)})`
      );
      assert.ok(
        avgMarket > baseBoxCost * 0.95,
        `${setId} Market EV ($${avgMarket.toFixed(2)}) should remain rewarding relative to box cost ($${baseBoxCost})`
      );
    }
  });

  it('warns when shelf target customer archetype is not yet unlocked', () => {
    const sarCard = {
      uid: 'test-sar',
      templateId: 'EM1-SAR-384',
      finish: 'normal',
      grade: 'NONE',
      rawCondition: 0.9,
      inDisplayCase: false,
      acquiredDay: 1,
    };
    const lv1Fb = economy.getPriceTierFeedback(sarCard, 1.1, 0.02, 1);
    assert.ok(lv1Fb.lockedWarning, 'Lv.1 shop should warn that Rich VIP (Lv.4) is locked');
    assert.equal(lv1Fb.label, '🔒 客群未解锁');

    const lv5Fb = economy.getPriceTierFeedback(sarCard, 1.15, 0.04, 5);
    assert.equal(lv5Fb.lockedWarning, undefined);
    assert.ok(lv5Fb.chancePct >= 70);
  });

  it('resolves grading queue into pendingGradingReveals and triggers relief bonus when broke', () => {
    const base = economy.createInitialState();
    const rawCard = {
      uid: 'grade-me',
      templateId: 'EM1-SAR-384',
      finish: 'normal',
      grade: 'NONE',
      rawCondition: 0.99,
      inDisplayCase: false,
      acquiredDay: 1,
    };
    const state = {
      ...base,
      cash: 0,
      inventory: [],
      gradingQueue: [
        {
          id: 'g1',
          card: rawCard,
          submittedDay: 1,
          readyDay: 2,
          feePaid: 15,
        },
      ],
    };
    const next = economy.simulateShopDay(state);
    assert.equal(next.day, 2);
    assert.equal(next.gradingQueue.length, 0);
    assert.equal(next.pendingGradingReveals.length, 1);
    assert.notEqual(next.pendingGradingReveals[0].card.grade, 'NONE');
    assert.equal(next.recentSummaries.length, 1);

    // Separate broke test with empty inventory -> reliefBonus $15
    const broke = { ...base, cash: 2, inventory: [] };
    const afterRelief = economy.simulateShopDay(broke);
    assert.equal(afterRelief.lastDaySummary.reliefBonus, 15);
    assert.equal(afterRelief.cash, 17);
  });

  it('deep-merges legacy saves and validates JSON export/import round-trip', () => {
    const legacy = {
      day: 7,
      cash: 512.5,
      upgrades: { shelfLv: 3 }, // partial legacy upgrades object
    };
    const normalized = economy.normalizeGameState(legacy);
    assert.equal(normalized.day, 7);
    assert.equal(normalized.cash, 512.5);
    assert.equal(normalized.upgrades.shelfLv, 3);
    assert.equal(normalized.upgrades.displayLv, 1);
    assert.equal(normalized.upgrades.billboard, false);
    assert.equal(normalized.freeGradingVouchers, 0);
    assert.deepEqual(normalized.pendingGradingReveals, []);

    const exported = economy.exportGameStateJson(normalized);
    const imported = economy.importGameStateJson(exported);
    assert.equal(imported.ok, true);
    assert.equal(imported.state.day, 7);
    assert.equal(imported.state.cash, 512.5);

    const bad = economy.importGameStateJson('{"invalid":true}');
    assert.equal(bad.ok, false);
  });

  it('blocks same-day sealed box arbitrage and appreciates only after holding >= 3 days', () => {
    const base = economy.createInitialState();
    const lateState = {
      ...base,
      day: 60,
      repXp: 15000,
      upgrades: { ...base.upgrades, wholesaleLv: 3 },
      activeEvent: { id: 'n', title: '', description: '', multiplier: 1, startDay: 1, endDay: 99 },
    };
    const discountedCost = Math.round(127.5 * (1 - 0.06) * 100) / 100; // $119.85
    const freshLot = economy.createSealedBoxLot('EM1', discountedCost, lateState);

    // Same-day resale MUST lose money (strictly < discountedCost)
    const sameDay = economy.getSealedBoxLotMarketPrice(freshLot, lateState);
    assert.equal(sameDay.isMatured, false);
    assert.ok(
      sameDay.price < discountedCost,
      `Same-day resale ($${sameDay.price}) must be strictly below discounted buy cost ($${discountedCost})`
    );

    // After holding 20 days + unlocking a newer set -> appreciates cleanly up to 1.6x cap
    const heldLot = { ...freshLot, boughtDay: 10, unlockedLaterAtBuy: 0 };
    const later = economy.getSealedBoxLotMarketPrice(heldLot, lateState);
    assert.equal(later.isMatured, true);
    assert.ok(later.mult > 1.2 && later.mult <= 1.6, `Expected 1.2 < mult <= 1.6, got ${later.mult}`);
    assert.ok(later.price > discountedCost);
  });
});
