import tcgdexRaw from './tcgdex_pool.json';
import { ZH_POKEMON_NAMES } from './zhNames';
import type { CardTemplate, HoloStudioMeta, PopTier, Rarity, SetId } from '../types';

interface RawPokemon {
  dexId: number;
  deferred: boolean;
  enName: string;
  zhName: string;
  setId: SetId;
  baseRarity: 'C' | 'U' | 'R' | 'RR';
  popTier: PopTier;
  tcgCardId: string;
  tcgCardName: string;
  image: string;
  altImage: string;
  exImage: string;
}

export interface SetDefinition {
  id: SetId;
  name: string;
  subtitle: string;
  themeColor: string;
  badgeGradient: string;
  packPrice: number;
  packsPerBox: number;
  boxPrice: number;
  cardsPerPack: number;
  unlockRepLv: number;
  unlockDexCount: number;
  coverDexId: number;
  coverImage: string;
  isHighClass?: boolean;
  highlights: string[];
}

export const HOLO_STUDIO_CARDS: Record<string, HoloStudioMeta> = {
  'rayquaza-sar': {
    slug: 'rayquaza-sar',
    basePath: './holo-cards/rayquaza-sar',
    title: '裂空座 ex',
    subtitle: 'EM1 · SAR 特别插画稀有',
    technique: '画龙点睛',
    tagline: '降临天空之柱 · 撕裂臭氧云海',
    edition: '139 / 114 · SAR',
    collection: '丰缘启程 · 绿宝石全息典藏',
    parameters: {
      subjectScale: 1.05,
      subjectDepth: 0.42,
      backgroundDepth: -0.26,
      foil: 1.0,
      particles: 1.0,
      glow: 0.9,
    },
    safeArea: { scale: 1.02, offset: [-0.01, -0.01] },
  },
  'metagross-sar': {
    slug: 'metagross-sar',
    basePath: './holo-cards/metagross-sar',
    title: '巨金怪 ex',
    subtitle: 'EM1 · SAR 特别插画稀有',
    technique: '彗星拳',
    tagline: '流星瀑布铁壁 · 冠军大吾王牌',
    edition: '140 / 114 · SAR',
    collection: '丰缘启程 · 绿宝石全息典藏',
    parameters: {
      subjectScale: 1.04,
      subjectDepth: 0.44,
      backgroundDepth: -0.24,
      foil: 1.0,
      particles: 1.0,
      glow: 0.88,
    },
    safeArea: { scale: 1.02, offset: [-0.01, -0.01] },
  },
  'rayquaza-ur': {
    slug: 'rayquaza-ur',
    basePath: './holo-cards/rayquaza-ur',
    title: '裂空座 ex',
    subtitle: 'EM1 · UR 黑金极度稀有',
    technique: '苍穹霸主',
    tagline: '黑金浮雕秘稀 · 绿宝石镇店神卡',
    edition: '145 / 114 · UR',
    collection: '丰缘启程 · 黑金殿堂秘稀',
    parameters: {
      subjectScale: 1.05,
      subjectDepth: 0.45,
      backgroundDepth: -0.28,
      foil: 1.0,
      particles: 1.0,
      glow: 0.95,
    },
    safeArea: { scale: 1.02, offset: [-0.01, -0.01] },
  },
};

export const SET_DEFINITIONS: SetDefinition[] = [
  {
    id: 'EM1',
    name: 'EM1 · 丰缘启程：绿宝石之风',
    subtitle: 'Hoenn Dawn · 含 Holo Card Studio 3 张旗舰全息神卡',
    themeColor: 'emerald',
    badgeGradient: 'from-emerald-500 via-teal-400 to-amber-300',
    packPrice: 5,
    packsPerBox: 30,
    boxPrice: 127.5,
    cardsPerPack: 5,
    unlockRepLv: 1,
    unlockDexCount: 0,
    coverDexId: 384,
    coverImage: './holo-cards/rayquaza-sar/assets/preview.webp',
    highlights: ['裂空座 ex SAR (3D全息)', '巨金怪 ex SAR (3D全息)', '裂空座 ex UR (黑金3D)', '沙奈朵 ex SAR', '火焰鸡 ex SAR'],
  },
  {
    id: 'EM2',
    name: 'EM2 · 超古代觉醒：海陆神域',
    subtitle: 'Primal Tide & Land · 固拉多 / 盖欧卡 / 拉帝兄妹',
    themeColor: 'sky',
    badgeGradient: 'from-sky-500 via-indigo-400 to-rose-500',
    packPrice: 5,
    packsPerBox: 30,
    boxPrice: 127.5,
    cardsPerPack: 5,
    unlockRepLv: 3,
    unlockDexCount: 65,
    coverDexId: 382,
    coverImage: '',
    highlights: ['盖欧卡 ex SAR', '固拉多 ex SAR', '拉帝亚斯/欧斯 SAR', '代欧奇希斯 UR', '美纳斯 AR'],
  },
  {
    id: 'EM3',
    name: 'EM3 · 关都传承：赤红与碧绿',
    subtitle: 'Kanto Legacy · 喷火龙 / 皮卡丘 / 超梦 / 梦幻',
    themeColor: 'rose',
    badgeGradient: 'from-orange-500 via-rose-500 to-amber-400',
    packPrice: 5,
    packsPerBox: 30,
    boxPrice: 127.5,
    cardsPerPack: 5,
    unlockRepLv: 6,
    unlockDexCount: 150,
    coverDexId: 6,
    coverImage: '',
    highlights: ['喷火龙 ex SAR', '皮卡丘 ex SAR', '超梦 ex UR', '梦幻 ex SAR', '耿鬼 ex SAR'],
  },
  {
    id: 'EM4',
    name: 'EM4 · 城都秘境：时空之塔',
    subtitle: 'Johto Sanctuary · 洛奇亚 / 凤王 / 月亮伊布 / 班基拉斯',
    themeColor: 'violet',
    badgeGradient: 'from-violet-500 via-fuchsia-400 to-amber-300',
    packPrice: 5,
    packsPerBox: 30,
    boxPrice: 127.5,
    cardsPerPack: 5,
    unlockRepLv: 9,
    unlockDexCount: 240,
    coverDexId: 249,
    coverImage: '',
    highlights: ['洛奇亚 ex SAR', '凤王 ex UR', '月亮伊布 ex SAR', '班基拉斯 ex SAR', '时拉比 SAR'],
  },
  {
    id: 'EM-SP',
    name: 'EM-SP · 对战开拓区：闪耀绿宝石',
    subtitle: 'High-Class Pack · 每包必出高罕 · 色违 S / SSR 专属',
    themeColor: 'amber',
    badgeGradient: 'from-amber-400 via-yellow-300 to-emerald-400',
    packPrice: 22,
    packsPerBox: 10,
    boxPrice: 198,
    cardsPerPack: 10,
    unlockRepLv: 11,
    unlockDexCount: 280,
    coverDexId: 384,
    coverImage: './holo-cards/rayquaza-ur/assets/preview.webp',
    isHighClass: true,
    highlights: ['每包必出高罕', '每盒保底 SAR/UR', '色违小闪 (S)', '色违全图 (SSR)', '1.2% 色违神包'],
  },
];

export function tcgdexImg(baseUrl: string, quality: 'low' | 'high' = 'low'): string {
  if (!baseUrl) return '';
  if (baseUrl.startsWith('./') || baseUrl.endsWith('.png') || baseUrl.endsWith('.webp')) {
    return baseUrl;
  }
  return `${baseUrl}/${quality}.webp`;
}

const rawPokemon = (tcgdexRaw.pokemon as RawPokemon[]) ?? [];
export const DEFERRED_POKEMON = (tcgdexRaw.deferred as Array<{ dexId: number; reason: string }>) ?? [];
export const ACTIVE_DEX_COUNT = rawPokemon.length;

function buildCatalog(): {
  cards: CardTemplate[];
  byId: Record<string, CardTemplate>;
  bySetAndRarity: Record<SetId, Record<Rarity, CardTemplate[]>>;
  byDex: Record<number, CardTemplate[]>;
  pokemonByDex: Record<number, RawPokemon>;
} {
  const cards: CardTemplate[] = [];
  const byId: Record<string, CardTemplate> = {};
  const byDex: Record<number, CardTemplate[]> = {};
  const pokemonByDex: Record<number, RawPokemon> = {};

  const emptyRarities = (): Record<Rarity, CardTemplate[]> => ({
    C: [], U: [], R: [], RR: [], ACE: [], S: [], AR: [], SR: [], SSR: [], SAR: [], UR: [],
  });
  const bySetAndRarity: Record<SetId, Record<Rarity, CardTemplate[]>> = {
    EM1: emptyRarities(),
    EM2: emptyRarities(),
    EM3: emptyRarities(),
    EM4: emptyRarities(),
    'EM-SP': emptyRarities(),
  };

  const add = (card: CardTemplate) => {
    cards.push(card);
    byId[card.id] = card;
    bySetAndRarity[card.setId][card.rarity].push(card);
    if (card.dexId > 0) {
      if (!byDex[card.dexId]) byDex[card.dexId] = [];
      byDex[card.dexId].push(card);
    }
  };

  // 1. Add all 386 base Pokemon cards from TCGdex
  const setCounters: Record<SetId, number> = { EM1: 0, EM2: 0, EM3: 0, EM4: 0, 'EM-SP': 0 };
  for (const p of rawPokemon) {
    pokemonByDex[p.dexId] = p;
    setCounters[p.setId] += 1;
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.zhName || p.enName;
    add({
      id: `${p.setId}-BASE-${p.dexId}`,
      dexId: p.dexId,
      setId: p.setId,
      zhName: p.baseRarity === 'RR' ? `${zh} ex` : zh,
      enName: p.tcgCardName || p.enName,
      rarity: p.baseRarity,
      popTier: p.popTier,
      image: p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `${String(setCounters[p.setId]).padStart(3, '0')}`,
    });
  }

  // Update set cover images from TCGdex if empty
  for (const def of SET_DEFINITIONS) {
    if (!def.coverImage && pokemonByDex[def.coverDexId]) {
      def.coverImage = tcgdexImg(pokemonByDex[def.coverDexId].exImage || pokemonByDex[def.coverDexId].image, 'high');
    }
  }

  // 2. For each standard set (EM1..EM4), generate ACE, AR, SR, SAR, UR pools
  const standardSets: SetId[] = ['EM1', 'EM2', 'EM3', 'EM4'];
  for (const setId of standardSets) {
    const inSet = rawPokemon.filter((p) => p.setId === setId);
    const byPop = [...inSet].sort((a, b) => {
      const rank = { S: 0, A: 1, B: 2, C: 3 };
      return rank[a.popTier] - rank[b.popTier] || a.dexId - b.dexId;
    });

    // ACE SPEC cards (2 iconic thematic items/energies mapped to top Pokemon signature cards for authentic TCGdex visuals)
    const aceSeeds = byPop.slice(8, 10);
    aceSeeds.forEach((p, idx) => {
      const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
      add({
        id: `${setId}-ACE-${idx + 1}`,
        dexId: p.dexId,
        setId,
        zhName: idx === 0 ? `${zh}的王牌徽章 ACE` : `大师秘境核心 ACE (${zh})`,
        enName: `${p.enName} ACE SPEC`,
        rarity: 'ACE',
        popTier: idx === 0 ? 'A' : 'B',
        image: p.altImage || p.image,
        tcgCardId: p.tcgCardId,
        cardNumber: `ACE-${idx + 1}`,
      });
    });

    // AR (12 Art Rare from non-RR popular Pokemon)
    const arPool = byPop.filter((p) => p.baseRarity !== 'RR').slice(0, 12);
    arPool.forEach((p, idx) => {
      const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
      add({
        id: `${setId}-AR-${p.dexId}`,
        dexId: p.dexId,
        setId,
        zhName: `${zh} AR`,
        enName: `${p.enName} (Illustration Rare)`,
        rarity: 'AR',
        popTier: p.popTier,
        image: p.altImage || p.image,
        tcgCardId: p.tcgCardId,
        cardNumber: `${115 + idx}/114`,
      });
    });

    // SR (10 Super Rare from top RR / A+ Pokemon)
    const srPool = byPop.filter((p) => p.baseRarity === 'RR' || p.popTier === 'S' || p.popTier === 'A').slice(0, 10);
    srPool.forEach((p, idx) => {
      const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
      add({
        id: `${setId}-SR-${p.dexId}`,
        dexId: p.dexId,
        setId,
        zhName: `${zh} ex SR`,
        enName: `${p.enName} ex (Full Art SR)`,
        rarity: 'SR',
        popTier: p.popTier,
        image: p.exImage || p.altImage || p.image,
        tcgCardId: p.tcgCardId,
        cardNumber: `${127 + idx}/114`,
      });
    });

    // SAR (6 Special Art Rare — EM1 includes our genuine Holo Card Studio Rayquaza & Metagross!)
    const sarDexOverrides: Record<SetId, number[]> = {
      EM1: [384, 376, 282, 257, 373, 330],
      EM2: [382, 383, 380, 381, 386, 350],
      EM3: [6, 25, 150, 151, 94, 149],
      EM4: [249, 250, 197, 248, 251, 245],
      'EM-SP': [],
    };
    sarDexOverrides[setId].forEach((dexId, idx) => {
      const p = pokemonByDex[dexId] || byPop[idx];
      if (!p) return;
      const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
      let holoStudio: HoloStudioMeta | undefined;
      if (setId === 'EM1' && dexId === 384) holoStudio = HOLO_STUDIO_CARDS['rayquaza-sar'];
      if (setId === 'EM1' && dexId === 376) holoStudio = HOLO_STUDIO_CARDS['metagross-sar'];

      add({
        id: `${setId}-SAR-${p.dexId}`,
        dexId: p.dexId,
        setId,
        zhName: `${zh} ex SAR`,
        enName: `${p.enName} ex (Special Art Rare)`,
        rarity: 'SAR',
        popTier: p.popTier,
        image: holoStudio ? `${holoStudio.basePath}/assets/background.webp` : (p.exImage || p.altImage || p.image),
        tcgCardId: p.tcgCardId,
        cardNumber: `${139 + idx}/114`,
        holoStudio,
      });
    });

    // UR (3 Ultra Rare Black-Gold — EM1 includes our Holo Card Studio Black-Gold Rayquaza UR!)
    const urDexOverrides: Record<SetId, number[]> = {
      EM1: [384, 376, 254],
      EM2: [382, 383, 385],
      EM3: [150, 6, 25],
      EM4: [249, 250, 197],
      'EM-SP': [],
    };
    urDexOverrides[setId].forEach((dexId, idx) => {
      const p = pokemonByDex[dexId] || byPop[idx];
      if (!p) return;
      const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
      const holoStudio = setId === 'EM1' && dexId === 384 ? HOLO_STUDIO_CARDS['rayquaza-ur'] : undefined;
      add({
        id: `${setId}-UR-${p.dexId}`,
        dexId: p.dexId,
        setId,
        zhName: `${zh} ex UR 黑金`,
        enName: `${p.enName} ex (Gold Hyper Rare)`,
        rarity: 'UR',
        popTier: p.popTier,
        image: holoStudio ? `${holoStudio.basePath}/assets/background.webp` : (p.exImage || p.image),
        tcgCardId: p.tcgCardId,
        cardNumber: `${145 + idx}/114`,
        holoStudio,
      });
    });
  }

  // 3. High-Class Special Set EM-SP《对战开拓区：闪耀绿宝石》
  const topAll = [...rawPokemon].sort((a, b) => {
    const rank = { S: 0, A: 1, B: 2, C: 3 };
    return rank[a.popTier] - rank[b.popTier] || b.dexId - a.dexId;
  });
  // Ensure every base rarity bucket (C, U, R, RR) is well-populated in EM-SP so no slot falls back to R
  const spBasePool = [
    ...topAll.filter((p) => p.baseRarity === 'C').slice(0, 24),
    ...topAll.filter((p) => p.baseRarity === 'U').slice(0, 20),
    ...topAll.filter((p) => p.baseRarity === 'R').slice(0, 16),
    ...topAll.filter((p) => p.baseRarity === 'RR').slice(0, 20),
  ];
  for (const p of spBasePool) {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    add({
      id: `EM-SP-BASE-${p.dexId}`,
      dexId: p.dexId,
      setId: 'EM-SP',
      zhName: p.baseRarity === 'RR' ? `${zh} ex` : zh,
      enName: p.tcgCardName || p.enName,
      rarity: p.baseRarity,
      popTier: p.popTier,
      image: p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `SP-${p.dexId}`,
    });
  }
  // Shiny S (24), Shiny SSR (10), AR (8), ACE (2), SAR (6), UR (3)
  topAll.filter((p) => p.baseRarity !== 'RR').slice(0, 24).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    add({
      id: `EM-SP-S-${p.dexId}`,
      dexId: p.dexId,
      setId: 'EM-SP',
      zhName: `色违 ${zh} S`,
      enName: `Shiny ${p.enName}`,
      rarity: 'S',
      popTier: p.popTier,
      image: p.altImage || p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `S-${String(i + 1).padStart(2, '0')}`,
    });
  });
  topAll.filter((p) => p.baseRarity === 'RR').slice(0, 10).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    add({
      id: `EM-SP-SSR-${p.dexId}`,
      dexId: p.dexId,
      setId: 'EM-SP',
      zhName: `色违 ${zh} ex SSR`,
      enName: `Shiny ${p.enName} ex SSR`,
      rarity: 'SSR',
      popTier: p.popTier,
      image: p.exImage || p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `SSR-${String(i + 1).padStart(2, '0')}`,
    });
  });
  topAll.slice(0, 8).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    add({
      id: `EM-SP-AR-${p.dexId}`,
      dexId: p.dexId,
      setId: 'EM-SP',
      zhName: `${zh} 庆典 AR`,
      enName: `${p.enName} Festival AR`,
      rarity: 'AR',
      popTier: p.popTier,
      image: p.altImage || p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `SP-AR-${i + 1}`,
    });
  });
  topAll.slice(10, 12).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    add({
      id: `EM-SP-ACE-${i + 1}`,
      dexId: p.dexId,
      setId: 'EM-SP',
      zhName: `开拓象征 ACE (${zh})`,
      enName: `Frontier Symbol ACE`,
      rarity: 'ACE',
      popTier: 'A',
      image: p.altImage || p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `SP-ACE-${i + 1}`,
    });
  });
  [384, 376, 382, 383, 6, 197].forEach((dexId, i) => {
    const p = pokemonByDex[dexId];
    if (!p) return;
    const zh = ZH_POKEMON_NAMES[dexId] || p.enName;
    const holoStudio =
      dexId === 384 ? HOLO_STUDIO_CARDS['rayquaza-sar'] :
      dexId === 376 ? HOLO_STUDIO_CARDS['metagross-sar'] : undefined;
    add({
      id: `EM-SP-SAR-${dexId}`,
      dexId,
      setId: 'EM-SP',
      zhName: `闪耀 ${zh} ex SAR`,
      enName: `Shining ${p.enName} ex SAR`,
      rarity: 'SAR',
      popTier: 'S',
      image: holoStudio ? `${holoStudio.basePath}/assets/background.webp` : (p.exImage || p.image),
      tcgCardId: p.tcgCardId,
      cardNumber: `SP-SAR-${i + 1}`,
      holoStudio,
    });
  });
  [384, 150, 249].forEach((dexId, i) => {
    const p = pokemonByDex[dexId];
    if (!p) return;
    const zh = ZH_POKEMON_NAMES[dexId] || p.enName;
    const holoStudio = dexId === 384 ? HOLO_STUDIO_CARDS['rayquaza-ur'] : undefined;
    add({
      id: `EM-SP-UR-${dexId}`,
      dexId,
      setId: 'EM-SP',
      zhName: `黑金 ${zh} ex UR`,
      enName: `Gold ${p.enName} ex UR`,
      rarity: 'UR',
      popTier: 'S',
      image: holoStudio ? `${holoStudio.basePath}/assets/background.webp` : (p.exImage || p.image),
      tcgCardId: p.tcgCardId,
      cardNumber: `SP-UR-${i + 1}`,
      holoStudio,
    });
  });

  return { cards, byId, bySetAndRarity, byDex, pokemonByDex };
}

export const CATALOG = buildCatalog();
