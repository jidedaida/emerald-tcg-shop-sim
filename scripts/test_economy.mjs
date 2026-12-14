import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let vite;
let economy;
let catalogMod;

function seeded(seed, run) {
  const original = Math.random;
  Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
  try {
    return run();
  } finally {
    Math.random = original;
  }
}

describe('Emerald TCG Economy & Persistence Engine', () => {
  before(async () => {
    vite = await createServer({
      optimizeDeps: { noDiscovery: true, include: [] },
      configFile: false, // Engine tests only need the built-in TS/JSON loaders.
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

  it('loads all 386 Emerald + 72 Kalos XY + Mega Pokémon and builds byDex multi-variant index', () => {
    assert.equal(catalogMod.EMERALD_DEX_COUNT, 386);
    assert.equal(catalogMod.KALOS_DEX_COUNT, 72);
    assert.ok(catalogMod.MEGA_FORM_COUNT >= 50, `Expected >=50 Mega forms, got ${catalogMod.MEGA_FORM_COUNT}`);
    assert.equal(catalogMod.ACTIVE_DEX_COUNT, 463);
    assert.ok(catalogMod.CATALOG.cards.length > 700);
    // Rayquaza (#384) should have base + SAR + UR + SP + Mega variants
    const rayVariants = catalogMod.CATALOG.byDex[384] ?? [];
    assert.ok(rayVariants.length >= 6, `Expected >=6 Rayquaza variants (incl. Mega), got ${rayVariants.length}`);
    assert.ok(catalogMod.CATALOG.byId['EM1-SAR-384'].image.endsWith('.webp'));
    assert.ok(catalogMod.CATALOG.byId['XY2-MEGA-384-MEGA']?.isMega);
    // Greninja (#658) & Xerneas (#716) should be in XY1
    assert.ok(catalogMod.CATALOG.byId['XY1-BASE-658']);
    assert.ok(catalogMod.CATALOG.byId['XY1-SAR-716']);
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
      const all = packs.flatMap((p) => p.cards);
      assert.equal(all.length, 150);
      const countRarity = (r) =>
        all.filter((c) => catalogMod.CATALOG.byId[c.templateId].rarity === r).length;
      const srPlus = countRarity('SR') + countRarity('SAR') + countRarity('UR');
      const masterballs = all.filter((c) => c.finish === 'masterball').length;
      assert.ok(srPlus >= 1, 'Box must contain at least 1 SR+');
      assert.equal(countRarity('AR'), 3 + 2 * godPackCount);
      assert.equal(countRarity('RR'), 4, 'Box must contain 4 RR');
      assert.equal(countRarity('ACE'), 1, 'Box must contain 1 ACE');
      assert.equal(masterballs, 1, 'Box must contain 1 Master Ball');
    }
  });

  it('keeps mean bulk returns below discounted cost in a neutral market across EM1, XY1, XY2 & EM-SP', () => seeded(5166, () => {
    const neutralEvent = {
      id: 'neutral',
      title: 'Neutral',
      description: '',
      multiplier: 1.0,
      startDay: 1,
      endDay: 3,
    };
    const trials = 1000;
    for (const [setId, baseBoxCost] of [['EM1', 127.5], ['XY1', 127.5], ['XY2', 127.5], ['EM-SP', 198.0]]) {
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
  }));

  it('keeps the original guarantees and pack size when a god pack appears', () => {
    const loose = seeded(818789267, () => economy.openLoosePack('EM-SP', 1));
    assert.ok(loose.isGodPack);
    assert.equal(loose.cards.length, 10);
    for (const [set, seed] of [['EM1', 3976590635], ['EM-SP', 2840997789]]) {
      const { packs, godPackCount } = seeded(seed, () => economy.openBoosterBox(set, 1));
      assert.equal(godPackCount, 1);
      const sp = set === 'EM-SP';
      const cards = packs.flatMap((p) => p.cards);
      assert.equal(cards.length, sp ? 100 : 150);
      assert.ok(packs.every((p) => p.cards.length === (sp ? 10 : 5)));
      const count = (r) => cards.filter((c) => catalogMod.CATALOG.byId[c.templateId].rarity === r).length;
      assert.equal(count('RR'), sp ? 8 : 4);
      assert.equal(count('ACE'), 1);
      assert.ok(count('AR') >= (sp ? 2 : 3));
      if (sp) {
        assert.ok(count('SSR') >= 2 && count('S') >= 5);
        assert.ok(count('SAR') + count('UR') >= 3);
      } else {
        assert.equal(cards.filter((c) => c.finish === 'masterball').length, 1);
      }
      const session = { setId: set, packs, fastMode: true };
      const state = { ...economy.createInitialState(), pendingOpening: session };
      const result = economy.importGameStateJson(economy.exportGameStateJson(state));
      assert.ok(result.ok);
      assert.deepEqual(result.state.pendingOpening, session);
    }
  });

  it('matches the advertised fresh-card grade distribution while preserving condition effects', () => {
    const counts = { 7: 0, 8: 0, 9: 0, 10: 0, '10BL': 0 };
    const n = 100000;
    seeded(514, () => {
      for (let i = 0; i < n; i++) counts[economy.rollGrade(Math.random())]++;
    });
    for (const [grade, share] of Object.entries({ 7: .08, 8: .22, 9: .46, 10: .22, '10BL': .02 })) {
      assert.ok(Math.abs(counts[grade] / n - share) < 0.005, `${grade}: ${counts[grade]}`);
    }
    assert.equal(seeded(42, () => economy.rollGrade(0)), '7');
    assert.equal(seeded(42, () => economy.rollGrade(1)), '10');
  });

  it('checks the corrected card pool and primary types across Emerald & Kalos', async () => {
    const { getPokemonTypeMeta } = await vite.ssrLoadModule('/src/data/pokemonTypes.ts');
    const { default: pool } = await vite.ssrLoadModule('/src/data/tcgdex_pool.json');
    assert.equal(new Set(pool.pokemon.map((p) => p.dexId)).size, 386);
    assert.ok(catalogMod.CATALOG.cards.length > 700);
    assert.equal(pool.pokemon[0].enName, 'Bulbasaur');
    assert.equal(pool.pokemon[5].enName, 'Charizard');
    const canonical = (s) => s.toLowerCase().replace(/[.’' -]/g, '');
    for (const p of pool.pokemon) {
      assert.ok(canonical(p.tcgCardName).includes(canonical(p.enName)), `${p.dexId}: ${p.tcgCardName}`);
    }
    assert.equal(getPokemonTypeMeta(376).key, 'steel');
    assert.equal(getPokemonTypeMeta(384).key, 'dragon');
    assert.equal(getPokemonTypeMeta(386).key, 'psychic');
    assert.equal(getPokemonTypeMeta(658).key, 'water');
    assert.equal(getPokemonTypeMeta(716).key, 'fairy');
  });

  it('rejects invalid save fields before rendering or expanding legacy counts', () => {
    const base = economy.createInitialState();
    const card = economy.openLoosePack('EM1', 1).cards[0];
    const bad = [
      { inventory: [null] }, { inventory: [card, card] }, { inventory: [{ ...card, grade: '11' }] },
      { inventory: [{ ...card, templateId: 'not-in-catalog' }] }, { inventory: [{ ...card, rawCondition: 4 }] },
      { upgrades: { gradingLv: -1 } }, { upgrades: { fastRipper: 'yes' } }, { day: '1' },
      { shelf: [{ cardUid: 'missing', priceRatio: 1.1, listedDay: 1 }] }, { gradingQueue: [null] },
      { activeEvent: { ...base.activeEvent, targetDexIds: {} } }, { recentSummaries: [null] },
      { pendingOpening: { setId: 'EM1', packs: [], fastMode: false } }, { pendingGradingReveals: [null] },
      { sealedBoxes: { EM1: 1e10 }, sealedBoxLots: undefined }, { sealedBoxLots: [null] },
      { discoveredVariants: ['unknown:normal'] }, { discoveredDex: [387] }, { lastDaySummary: {} },
    ];
    for (const fields of bad) {
      assert.equal(economy.importGameStateJson(JSON.stringify({ ...base, ...fields })).ok, false, JSON.stringify(fields));
    }
    assert.equal(economy.importGameStateJson(JSON.stringify({ ...base, discoveredDex: [384, 658, 716] })).ok, true);
    assert.equal(economy.importGameStateJson('{"cash":1e999,"upgrades":{}}').ok, false);
    assert.equal(economy.importGameStateJson(JSON.stringify({ version: 77, state: base })).ok, false);
    const migrated = economy.normalizeGameState({ cash: 220, upgrades: {}, sealedBoxes: { EM1: 2 } });
    assert.equal(migrated.sealedBoxLots.length, 2);
    assert.equal(migrated.sealedBoxes.EM1, 2);
  });

  it('distinguishes empty storage, corrupt progress and write failures', () => {
    const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    let raw = null;
    try {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: () => raw,
        setItem: () => { throw new Error('quota'); },
      } });
      assert.ok(economy.loadGameState().ok);
      for (raw of ['', '{"day":31,', '{"cash":220,"upgrades":{},"inventory":[null]}']) {
        const result = economy.loadGameState();
        assert.equal(result.ok, false);
        assert.equal(result.raw, raw);
      }
      assert.equal(economy.saveGameState(economy.createInitialState()).ok, false);
    } finally {
      if (old) Object.defineProperty(globalThis, 'localStorage', old);
      else delete globalThis.localStorage;
    }
  });

  it('settles a VIP offer once and invalidates it on sale, listing, display or grading', () => {
    const card = economy.openLoosePack('EM1', 1).cards[0];
    const offer = { id: 'v', title: '', npcName: '', description: '', cardUid: card.uid, offerPrice: 75 };
    const base = { ...economy.createInitialState(), inventory: [card], pendingVipOffer: offer };
    const sold = economy.acceptVipOffer(base);
    assert.equal(sold.cash, base.cash + 75);
    assert.equal(sold.inventory.length, 0);
    assert.equal(economy.acceptVipOffer(sold), sold);
    for (const change of [{ inventory: [] }, { shelf: [{ cardUid: card.uid }] },
      { inventory: [{ ...card, inDisplayCase: true }] }, { inventory: [], gradingQueue: [{ card }] }]) {
      const next = economy.acceptVipOffer({ ...base, ...change });
      assert.equal(next.cash, base.cash);
      assert.equal(next.pendingVipOffer, null);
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

  it('resolves all 58 legacy-only EM-SP templates and all 907 active templates without re-adding legacy cards to pull pools', () => {
    assert.equal(catalogMod.CATALOG.cards.length, 907);
    assert.equal(catalogMod.CATALOG.legacyOnlyIds.size, 58);
    assert.equal(catalogMod.CATALOG.newOnlyEmspIds.size, 58);

    const activePullPool = new Set(
      Object.values(catalogMod.CATALOG.bySetAndRarity['EM-SP']).flat().map((c) => c.id)
    );
    const base = economy.createInitialState();

    // Every single legacy-only ID must resolve in inventory, discoveredCards, and discoveredVariants,
    // and MUST NOT exist in the active pull pool.
    for (const legacyId of catalogMod.CATALOG.legacyOnlyIds) {
      const tpl = catalogMod.CATALOG.byId[legacyId];
      assert.ok(tpl && tpl.legacy === true, `Legacy template missing or unmarked: ${legacyId}`);
      assert.equal(activePullPool.has(legacyId), false, `Legacy template leaked into pull pool: ${legacyId}`);

      const card = {
        uid: `u_${legacyId}`,
        templateId: legacyId,
        finish: 'normal',
        grade: 'NONE',
        rawCondition: 0.7,
        inDisplayCase: false,
        acquiredDay: 1,
      };
      for (const patch of [
        { inventory: [card] },
        { discoveredCards: [legacyId] },
        { discoveredVariants: [`${legacyId}:normal`] },
      ]) {
        const res = economy.importGameStateJson(JSON.stringify({ ...base, ...patch }));
        assert.equal(res.ok, true, `Failed to import legacy reference ${legacyId}`);
      }
    }

    // Every single new-only EM-SP ID must also remain resolvable and pullable.
    for (const newId of catalogMod.CATALOG.newOnlyEmspIds) {
      assert.ok(catalogMod.CATALOG.byId[newId], `New EM-SP template missing: ${newId}`);
      assert.equal(activePullPool.has(newId), true, `New EM-SP template missing from pull pool: ${newId}`);
    }
  });

  it('migrates legacy and XY EM-SP ACE cards deterministically, flags ambiguous saves, and is idempotent', () => {
    const makeCard = (uid, templateId, grade = 'NONE', finish = 'normal') => ({
      uid,
      templateId,
      finish,
      grade,
      rawCondition: 0.88,
      inDisplayCase: false,
      acquiredDay: 3,
    });
    const legacyOnlyId = Array.from(catalogMod.CATALOG.legacyOnlyIds)[0];
    const base = economy.createInitialState();

    // 1. Pre-XY save (sealedBoxes without XY1/XY2 + legacy EM-SP card + ACE-1/2 across inventory, grading, shelf, pendingOpening, history)
    const legacyCard1 = makeCard('u-ace1', 'EM-SP-ACE-1', '10', 'normal');
    const legacyCard2 = makeCard('u-ace2', 'EM-SP-ACE-2', 'NONE', 'normal');
    const legacyOther = makeCard('u-old', legacyOnlyId, '9', 'mirror');
    const pendingPackCards = [
      makeCard('p1', 'EM-SP-ACE-1'),
      makeCard('p2', legacyOnlyId),
      ...Array.from({ length: 8 }, (_, i) => makeCard(`pf${i}`, 'EM-SP-SAR-384')),
    ];
    const preXySave = {
      ...base,
      day: 12,
      cash: 456.78,
      catalogVersion: undefined,
      sealedBoxes: { EM1: 1, EM2: 0, EM3: 0, EM4: 0, 'EM-SP': 0 },
      sealedBoxLots: [{ id: 'lot1', setId: 'EM1', boughtDay: 5, boughtPrice: 127.5, unlockedLaterAtBuy: 0 }],
      inventory: [legacyCard1, legacyOther],
      shelf: [{ cardUid: 'u-old', priceRatio: 1.15, listedDay: 11 }],
      gradingQueue: [{ id: 'g-ace2', card: legacyCard2, submittedDay: 10, readyDay: 13, feePaid: 15 }],
      pendingOpening: {
        setId: 'EM-SP',
        fastMode: false,
        packs: [{ setId: 'EM-SP', isGodPack: false, cards: pendingPackCards }],
      },
      discoveredDex: [350, 330, 384],
      discoveredCards: ['EM-SP-ACE-1', 'EM-SP-ACE-2', legacyOnlyId],
      discoveredVariants: ['EM-SP-ACE-1:normal', 'EM-SP-ACE-2:normal', `${legacyOnlyId}:mirror`],
    };

    const m1 = economy.importGameStateJson(JSON.stringify(preXySave));
    assert.equal(m1.ok, true);
    assert.equal(m1.state.inventory[0].templateId, 'EM-SP-ACE-350');
    assert.equal(catalogMod.CATALOG.byId[m1.state.inventory[0].templateId].dexId, 350);
    assert.equal(m1.state.inventory[0].uid, 'u-ace1');
    assert.equal(m1.state.inventory[0].grade, '10');
    assert.equal(m1.state.gradingQueue[0].card.templateId, 'EM-SP-ACE-330');
    assert.equal(catalogMod.CATALOG.byId[m1.state.gradingQueue[0].card.templateId].dexId, 330);
    assert.equal(m1.state.pendingOpening.packs[0].cards[0].templateId, 'EM-SP-ACE-350');
    assert.equal(m1.state.cash, 456.78);
    assert.equal(m1.state.pendingIdentityResolutions, undefined);

    // Repeat migration must be strictly idempotent
    const m2 = economy.importGameStateJson(economy.exportGameStateJson(m1.state));
    assert.equal(m2.ok, true);
    assert.deepEqual(m2.state, m1.state);

    // 2. c78c45b XY save with EM-SP-ACE-1/2 -> Deoxys (#386) & Jirachi (#385)
    const xySave = {
      ...base,
      catalogVersion: undefined,
      inventory: [makeCard('xy-ace1', 'EM-SP-ACE-1'), makeCard('xy-ace2', 'EM-SP-ACE-2')],
      discoveredCards: ['EM-SP-ACE-1', 'EM-SP-ACE-2'],
      discoveredVariants: ['EM-SP-ACE-1:normal', 'EM-SP-ACE-2:normal'],
    };
    const xyMigrated = economy.importGameStateJson(JSON.stringify(xySave));
    assert.equal(xyMigrated.ok, true);
    assert.equal(xyMigrated.state.inventory[0].templateId, 'EM-SP-ACE-386');
    assert.equal(catalogMod.CATALOG.byId['EM-SP-ACE-386'].dexId, 386);
    assert.equal(xyMigrated.state.inventory[1].templateId, 'EM-SP-ACE-385');
    assert.equal(catalogMod.CATALOG.byId['EM-SP-ACE-385'].dexId, 385);

    // 3. Ambiguous save (minimal JSON with EM-SP-ACE-1 and NO sealedBoxes / era evidence) -> MUST NOT silently swap
    const ambiguous = {
      day: 5,
      cash: 220,
      upgrades: {},
      inventory: [makeCard('amb-1', 'EM-SP-ACE-1')],
      discoveredCards: ['EM-SP-ACE-1'],
      discoveredVariants: ['EM-SP-ACE-1:normal'],
    };
    const ambRes = economy.importGameStateJson(JSON.stringify(ambiguous));
    assert.equal(ambRes.ok, true);
    assert.equal(ambRes.state.inventory[0].templateId, 'EM-SP-ACE-1');
    assert.deepEqual(ambRes.state.pendingIdentityResolutions, ['EM-SP-ACE-1']);

    const resolved = economy.resolveAmbiguousCardIdentity(ambRes.state, 'EM-SP-ACE-1', 'legacy');
    assert.equal(resolved.inventory[0].templateId, 'EM-SP-ACE-350');
    assert.equal(resolved.pendingIdentityResolutions, undefined);
  });

  it('prevents stale-revision multi-tab overwrite via CAS check in saveGameState', () => {
    const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const store = new Map();
    try {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: {
          getItem: (k) => (store.has(k) ? store.get(k) : null),
          setItem: (k, v) => { store.set(k, String(v)); },
          removeItem: (k) => { store.delete(k); },
        },
      });
      const s0 = economy.createInitialState();
      const first = economy.saveGameState({ ...s0, cash: 92.5 }, { expectedRevision: 0, writerId: 'tab-A' });
      assert.equal(first.ok, true);
      assert.equal(first.revision, 1);

      // Tab B tries to write from stale revision 0 -> MUST fail with conflict and preserve Tab A's $92.50
      const staleWrite = economy.saveGameState({ ...s0, day: 2, cash: 220 }, { expectedRevision: 0, writerId: 'tab-B' });
      assert.equal(staleWrite.ok, false);
      assert.equal(staleWrite.conflict, true);

      const loaded = economy.loadGameState();
      assert.equal(loaded.ok, true);
      assert.equal(loaded.state.day, 1);
      assert.equal(loaded.state.cash, 92.5);
      assert.equal(loaded.revision, 1);
    } finally {
      if (old) Object.defineProperty(globalThis, 'localStorage', old);
      else delete globalThis.localStorage;
    }
  });

  it('deduplicates imported collections and preserves exact discoveredVariants without false normal ticks', () => {
    const base = economy.createInitialState();
    const inflated = {
      ...base,
      discoveredDex: Array.from({ length: 72 }, () => 650),
      discoveredCards: Array.from({ length: 10 }, () => 'XY2-MEGA-384-MEGA'),
      discoveredVariants: ['XY1-BASE-650:masterball', 'XY1-BASE-650:masterball'],
    };
    const res = economy.importGameStateJson(JSON.stringify(inflated));
    assert.equal(res.ok, true);
    assert.deepEqual(res.state.discoveredDex, [650]);
    assert.deepEqual(res.state.discoveredCards, ['XY2-MEGA-384-MEGA']);
    assert.deepEqual(res.state.discoveredVariants, ['XY1-BASE-650:masterball']);
    assert.equal(res.state.discoveredVariants.includes('XY1-BASE-650:normal'), false);

    const dex50 = economy.ACHIEVEMENTS.find((a) => a.id === 'dex-50');
    const kalos72 = economy.ACHIEVEMENTS.find((a) => a.id === 'dex-kalos-72');
    const mega10 = economy.ACHIEVEMENTS.find((a) => a.id === 'mega-collector');
    assert.equal(dex50.check(res.state), false);
    assert.equal(kalos72.check(res.state), false);
    assert.equal(mega10.check(res.state), false);
    assert.equal(economy.isSetUnlocked('XY1', res.state), false);

    // Legacy save lacking discoveredVariants field gets normal finish backfilled
    const legacyNoVariants = {
      day: 3,
      cash: 220,
      upgrades: {},
      discoveredCards: ['EM1-BASE-252'],
    };
    const legacyRes = economy.importGameStateJson(JSON.stringify(legacyNoVariants));
    assert.equal(legacyRes.ok, true);
    assert.deepEqual(legacyRes.state.discoveredVariants, ['EM1-BASE-252:normal']);
  });

  it('generates set chase highlights strictly from pullable templates and matches obtainable finishes to drop rules', () => {
    for (const def of catalogMod.SET_DEFINITIONS) {
      const pullable = new Set(Object.values(catalogMod.CATALOG.bySetAndRarity[def.id]).flat().map((c) => c.id));
      assert.ok(def.highlightTemplateIds.length >= 3, `${def.id} should declare highlight template IDs`);
      for (const tplId of def.highlightTemplateIds) {
        const tpl = catalogMod.CATALOG.byId[tplId];
        assert.ok(tpl, `Missing highlight template ${tplId}`);
        assert.equal(tpl.setId, def.id, `Highlight ${tplId} does not belong to ${def.id}`);
        assert.equal(pullable.has(tplId), true, `Highlight ${tplId} is not pullable in ${def.id}`);
      }
    }

    assert.deepEqual(economy.getObtainableFinishes(catalogMod.CATALOG.byId['XY1-BASE-650']), ['normal', 'pokeball', 'masterball']);
    assert.deepEqual(economy.getObtainableFinishes(catalogMod.CATALOG.byId['XY1-BASE-658']), ['normal']);
    const stdR = catalogMod.CATALOG.bySetAndRarity.EM1.R[0];
    assert.deepEqual(economy.getObtainableFinishes(stdR), ['normal', 'masterball']);
    const spC = catalogMod.CATALOG.bySetAndRarity['EM-SP'].C[0];
    assert.deepEqual(economy.getObtainableFinishes(spC), ['normal', 'mirror']);
  });

  it('targets actual Mega cards in evt-mega-evolution and keeps 7x10 bulk EV below discounted box cost', () => seeded(20261214, () => {
    const megaEvt = economy.MARKET_EVENT_TEMPLATES.find((e) => e.id === 'evt-mega-evolution');
    assert.ok(megaEvt && megaEvt.targetMega === true);
    const fullMegaEvt = { ...megaEvt, startDay: 1, endDay: 3 };
    // XY1 Mega Greninja SAR IS boosted, XY2 non-Mega Eevee is NOT boosted
    assert.equal(economy.getEventMultiplier(catalogMod.CATALOG.byId['XY1-SAR-658'], fullMegaEvt), 1.5);
    assert.equal(economy.getEventMultiplier(catalogMod.CATALOG.byId['XY2-MEGA-384-MEGA'], fullMegaEvt), 1.5);
    assert.equal(economy.getEventMultiplier(catalogMod.CATALOG.byId['XY2-BASE-133'], fullMegaEvt), 1.0);

    // Verify all 7 sets x all 10 market events have mean bulk quick-sell strictly below max-discounted box cost
    const trials = 400;
    const allEvents = economy.MARKET_EVENT_TEMPLATES.map((e) => ({ ...e, startDay: 1, endDay: 3 }));
    for (const def of catalogMod.SET_DEFINITIONS) {
      const discountedCost = Math.round(def.boxPrice * (1 - 0.06) * 100) / 100;
      const boxes = Array.from({ length: trials }, () => economy.openBoosterBox(def.id, 1).packs.flatMap((p) => p.cards));
      for (const evt of allEvents) {
        let totalBulk = 0;
        for (const cards of boxes) {
          for (const c of cards) totalBulk += economy.getBulkSellPrice(c, evt);
        }
        const meanBulk = totalBulk / trials;
        assert.ok(
          meanBulk < discountedCost,
          `${def.id} x ${evt.id}: mean bulk ($${meanBulk.toFixed(2)}) must stay below discounted cost ($${discountedCost})`
        );
      }
    }
  }));

  it('appreciates new sealed box lots by unlock progression order while preserving legacy lot baselines', () => {
    const base = economy.createInitialState();
    const neutral = { id: 'n', title: '', description: '', multiplier: 1, startDay: 1, endDay: 99 };

    // Lv.2 (repXp=60): EM1 + XY1 unlocked
    const lv2State = { ...base, day: 1, repXp: 60, activeEvent: neutral };
    const xy1Lot = economy.createSealedBoxLot('XY1', 127.5, lv2State);
    assert.equal(xy1Lot.orderVersion, 2);
    assert.equal(xy1Lot.unlockedLaterAtBuy, 0);

    // Advance to Day 4 & Lv.3 (repXp=180 -> EM2 unlocked after XY1!)
    const lv3Later = { ...lv2State, day: 4, repXp: 180 };
    const matured = economy.getSealedBoxLotMarketPrice(xy1Lot, lv3Later);
    assert.equal(matured.isMatured, true);
    assert.equal(matured.price, 137.7); // +8% for unlocking EM2 after XY1

    // Legacy lot without orderVersion keeps legacy order (EM2 < XY1 in legacy order -> no jump)
    const legacyXy1Lot = { id: 'old-xy1', setId: 'XY1', boughtDay: 1, boughtPrice: 127.5, unlockedLaterAtBuy: 0 };
    const legacyVal = economy.getSealedBoxLotMarketPrice(legacyXy1Lot, lv3Later);
    assert.equal(legacyVal.price, 127.5);
  });
});
