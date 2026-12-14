import tcgdexRaw from './tcgdex_pool.json';
import tcgdexXyRaw from './tcgdex_xy_pool.json';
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

interface RawMegaPokemon {
  dexId: number;
  formKey: string;
  enSpecies: string;
  zhName: string;
  primaryType: string;
  popTier: PopTier;
  isPrimal: boolean;
  tcgCardId: string;
  tcgCardName: string;
  image: string;
  fullArtCardId: string;
  fullArtImage: string;
  hasDistinctFullArt: boolean;
  variantCount: number;
}

export const CURRENT_CATALOG_VERSION = 'xy-mega-v2';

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
  highlightTemplateIds: string[];
  highlightNotes?: string[];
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
    coverImage: './holo-cards/rayquaza-sar/assets/preview-thumb.webp',
    highlightTemplateIds: ['EM1-SAR-384', 'EM1-SAR-376', 'EM1-UR-384', 'EM1-SAR-282', 'EM1-SAR-257'],
    highlights: [],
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
    highlightTemplateIds: ['EM2-SAR-382', 'EM2-SAR-383', 'EM2-SAR-380', 'EM2-UR-385', 'EM2-SAR-350'],
    highlights: [],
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
    highlightTemplateIds: ['EM3-SAR-6', 'EM3-SAR-25', 'EM3-UR-150', 'EM3-SAR-151', 'EM3-SAR-94'],
    highlights: [],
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
    highlightTemplateIds: ['EM4-SAR-249', 'EM4-UR-250', 'EM4-SAR-197', 'EM4-SAR-248', 'EM4-SAR-251'],
    highlights: [],
  },
  {
    id: 'XY1',
    name: 'XY1 · 卡洛斯序章：X 与 Y',
    subtitle: 'Kalos Dawn · 收录 X/Y 时代全 72 只卡洛斯宝可梦与专属 Mega 形态',
    themeColor: 'indigo',
    badgeGradient: 'from-blue-500 via-indigo-400 to-rose-500',
    packPrice: 5,
    packsPerBox: 30,
    boxPrice: 127.5,
    cardsPerPack: 5,
    unlockRepLv: 2,
    unlockDexCount: 30,
    coverDexId: 716,
    coverImage: '',
    highlightTemplateIds: ['XY1-SAR-716', 'XY1-SAR-717', 'XY1-SAR-658', 'XY1-UR-718', 'XY1-SAR-700'],
    highlights: [],
  },
  {
    id: 'XY2',
    name: 'XY2 · 超级进化：Mega 殿堂',
    subtitle: 'Mega Evolution · 集结 54 种 Mega 超级进化与原始回归宝可梦',
    themeColor: 'fuchsia',
    badgeGradient: 'from-fuchsia-500 via-purple-400 to-amber-300',
    packPrice: 5,
    packsPerBox: 30,
    boxPrice: 127.5,
    cardsPerPack: 5,
    unlockRepLv: 5,
    unlockDexCount: 120,
    coverDexId: 384,
    coverImage: '',
    highlightTemplateIds: ['XY2-UR-384-MEGA', 'XY2-UR-383-PRIMAL', 'XY2-SAR-6-MEGAX', 'XY2-SAR-282-MEGA', 'XY2-SAR-448-MEGA'],
    highlights: [],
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
    coverImage: './holo-cards/rayquaza-ur/assets/preview-thumb.webp',
    isHighClass: true,
    highlightTemplateIds: ['EM-SP-SAR-384', 'EM-SP-UR-384', 'EM-SP-SAR-376'],
    highlightNotes: ['每包必出高罕', '每盒保底 SAR/UR + SSR', '色违 S / SSR', '1.2% 色违神包'],
    highlights: [],
  },
];

export function tcgdexImg(baseUrl: string, quality: 'low' | 'high' = 'low'): string {
  if (!baseUrl) return '';
  if (baseUrl.startsWith('./') || baseUrl.endsWith('.png') || baseUrl.endsWith('.webp')) {
    return baseUrl;
  }
  return `${baseUrl}/${quality}.webp`;
}

const rawEmeraldPokemon = (tcgdexRaw.pokemon as RawPokemon[]) ?? [];
const rawKalosPokemon = (tcgdexXyRaw.kalosPokemon as RawPokemon[]) ?? [];
const rawMegaPokemon = (tcgdexXyRaw.megaPokemon as RawMegaPokemon[]) ?? [];
const rawPokemon: RawPokemon[] = [...rawEmeraldPokemon, ...rawKalosPokemon];

export const DEFERRED_POKEMON = [
  ...((tcgdexRaw.deferred as Array<{ dexId: number; reason: string }>) ?? []),
  ...((tcgdexXyRaw.deferred as Array<{ dexId: number; reason: string }>) ?? []),
];
export const EMERALD_DEX_COUNT = rawEmeraldPokemon.length;
export const KALOS_DEX_COUNT = rawKalosPokemon.length;
export const MEGA_FORM_COUNT = rawMegaPokemon.length;
export const MEGA_DEX_SET = new Set<number>(rawMegaPokemon.map((m) => m.dexId));

const activeDexIdSet = new Set<number>();
for (const p of rawPokemon) activeDexIdSet.add(p.dexId);
for (const m of rawMegaPokemon) activeDexIdSet.add(m.dexId);
export const ACTIVE_DEX_IDS: number[] = Array.from(activeDexIdSet).sort((a, b) => a - b);
export const ACTIVE_DEX_COUNT = ACTIVE_DEX_IDS.length;

export const AMBIGUOUS_EMSP_ACE_MAP: Record<
  'EM-SP-ACE-1' | 'EM-SP-ACE-2',
  { legacyId: string; legacyLabel: string; xyId: string; xyLabel: string }
> = {
  'EM-SP-ACE-1': {
    legacyId: 'EM-SP-ACE-350',
    legacyLabel: '美纳斯 (#350 · 绿宝石 386 旧版)',
    xyId: 'EM-SP-ACE-386',
    xyLabel: '代欧奇希斯 (#386 · XY/Mega 版)',
  },
  'EM-SP-ACE-2': {
    legacyId: 'EM-SP-ACE-330',
    legacyLabel: '沙漠蜻蜓 (#330 · 绿宝石 386 旧版)',
    xyId: 'EM-SP-ACE-385',
    xyLabel: '基拉祈 (#385 · XY/Mega 版)',
  },
};

function buildCatalog(): {
  cards: CardTemplate[];
  byId: Record<string, CardTemplate>;
  legacyById: Record<string, CardTemplate>;
  bySetAndRarity: Record<SetId, Record<Rarity, CardTemplate[]>>;
  byDex: Record<number, CardTemplate[]>;
  pokemonByDex: Record<number, RawPokemon>;
  legacyOnlyIds: ReadonlySet<string>;
  newOnlyEmspIds: ReadonlySet<string>;
} {
  const cards: CardTemplate[] = [];
  const byId: Record<string, CardTemplate> = {};
  const legacyById: Record<string, CardTemplate> = {};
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
    XY1: emptyRarities(),
    XY2: emptyRarities(),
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

  const addLegacy = (card: CardTemplate) => {
    const legacyCard: CardTemplate = { ...card, legacy: true };
    legacyById[legacyCard.id] = legacyCard;
    if (!Object.hasOwn(byId, legacyCard.id)) {
      byId[legacyCard.id] = legacyCard;
    }
  };

  // Index mega forms by dexId for Kalos & XY2 enrichment
  const megaByDex = new Map<number, RawMegaPokemon[]>();
  const megaByFormKey = new Map<string, RawMegaPokemon>();
  for (const m of rawMegaPokemon) {
    megaByFormKey.set(m.formKey, m);
    const list = megaByDex.get(m.dexId) ?? [];
    list.push(m);
    megaByDex.set(m.dexId, list);
  }

  // 1. Add all base Pokemon cards from TCGdex (386 Emerald + 72 Kalos XY)
  const setCounters: Record<SetId, number> = { EM1: 0, EM2: 0, EM3: 0, EM4: 0, XY1: 0, XY2: 0, 'EM-SP': 0 };
  for (const p of rawPokemon) {
    pokemonByDex[p.dexId] = p;
    setCounters[p.setId] += 1;
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.zhName || p.enName;
    const isMegaCard = p.tcgCardName?.startsWith('Mega ') || p.tcgCardName?.startsWith('M ');
    const displayName =
      p.setId === 'XY1' && p.baseRarity === 'RR'
        ? isMegaCard
          ? `Mega ${zh}`
          : `${zh} EX`
        : p.baseRarity === 'RR'
        ? `${zh} ex`
        : zh;
    add({
      id: `${p.setId}-BASE-${p.dexId}`,
      dexId: p.dexId,
      setId: p.setId,
      zhName: displayName,
      enName: p.tcgCardName || p.enName,
      rarity: p.baseRarity,
      popTier: p.popTier,
      image: p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `${String(setCounters[p.setId]).padStart(3, '0')}`,
      isMega: isMegaCard || undefined,
    });
  }

  // Register Mega-only Sinnoh/Unova species (#445, #448, #460, #475, #531) in pokemonByDex for Pokédex display
  for (const m of rawMegaPokemon) {
    if (!pokemonByDex[m.dexId]) {
      pokemonByDex[m.dexId] = {
        dexId: m.dexId,
        deferred: false,
        enName: m.enSpecies,
        zhName: ZH_POKEMON_NAMES[m.dexId] || m.enSpecies,
        setId: 'XY2',
        baseRarity: 'RR',
        popTier: m.popTier,
        tcgCardId: m.tcgCardId,
        tcgCardName: m.tcgCardName,
        image: m.image,
        altImage: m.fullArtImage,
        exImage: m.fullArtImage,
      };
    }
  }

  // Update set cover images from TCGdex if empty
  for (const def of SET_DEFINITIONS) {
    if (def.id === 'XY2') {
      const mRay = megaByFormKey.get('384-MEGA');
      if (mRay) {
        def.coverImage = tcgdexImg(mRay.fullArtImage || mRay.image, 'high');
        continue;
      }
    }
    if (!def.coverImage && pokemonByDex[def.coverDexId]) {
      def.coverImage = tcgdexImg(pokemonByDex[def.coverDexId].exImage || pokemonByDex[def.coverDexId].image, 'high');
    }
  }

  // 2. For each standard set (EM1..EM4 + XY1), generate ACE, AR, SR, SAR, UR pools
  const standardSets: SetId[] = ['EM1', 'EM2', 'EM3', 'EM4', 'XY1'];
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
        zhName:
          setId === 'XY1'
            ? idx === 0
              ? `卡洛斯超进化键石 ACE (${zh})`
              : `卡洛斯生命核心 ACE (${zh})`
            : idx === 0
            ? `${zh}的王牌徽章 ACE`
            : `大师秘境核心 ACE (${zh})`,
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
      const kalosMega = setId === 'XY1' ? megaByDex.get(p.dexId)?.[0] : undefined;
      add({
        id: `${setId}-SR-${p.dexId}`,
        dexId: p.dexId,
        setId,
        zhName: kalosMega ? `${kalosMega.zhName} SR` : `${zh} ex SR`,
        enName: kalosMega ? `${kalosMega.tcgCardName} (Full Art SR)` : `${p.enName} ex (Full Art SR)`,
        rarity: 'SR',
        popTier: p.popTier,
        image: kalosMega ? kalosMega.fullArtImage : (p.exImage || p.altImage || p.image),
        tcgCardId: kalosMega ? kalosMega.fullArtCardId : p.tcgCardId,
        cardNumber: `${127 + idx}/114`,
        isMega: Boolean(kalosMega) || undefined,
      });
    });

    // SAR (6 Special Art Rare — EM1 includes our genuine Holo Card Studio Rayquaza & Metagross!)
    const sarDexOverrides: Record<SetId, number[]> = {
      EM1: [384, 376, 282, 257, 373, 330],
      EM2: [382, 383, 380, 381, 386, 350],
      EM3: [6, 25, 150, 151, 94, 149],
      EM4: [249, 250, 197, 248, 251, 245],
      XY1: [716, 717, 658, 700, 718, 719],
      XY2: [],
      'EM-SP': [],
    };
    sarDexOverrides[setId].forEach((dexId, idx) => {
      const p = pokemonByDex[dexId] || byPop[idx];
      if (!p) return;
      const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
      let holoStudio: HoloStudioMeta | undefined;
      if (setId === 'EM1' && dexId === 384) holoStudio = HOLO_STUDIO_CARDS['rayquaza-sar'];
      if (setId === 'EM1' && dexId === 376) holoStudio = HOLO_STUDIO_CARDS['metagross-sar'];
      const kalosMega = setId === 'XY1' ? megaByDex.get(p.dexId)?.[0] : undefined;

      add({
        id: `${setId}-SAR-${p.dexId}`,
        dexId: p.dexId,
        setId,
        zhName: kalosMega ? `${kalosMega.zhName} SAR` : `${zh} ex SAR`,
        enName: kalosMega ? `${kalosMega.tcgCardName} (Special Art Rare)` : `${p.enName} ex (Special Art Rare)`,
        rarity: 'SAR',
        popTier: p.popTier,
        image: holoStudio
          ? `${holoStudio.basePath}/assets/background.webp`
          : kalosMega
          ? kalosMega.fullArtImage
          : (p.exImage || p.altImage || p.image),
        tcgCardId: kalosMega ? kalosMega.fullArtCardId : p.tcgCardId,
        cardNumber: `${139 + idx}/114`,
        isMega: Boolean(kalosMega) || undefined,
        holoStudio,
      });
    });

    // UR (3 Ultra Rare Black-Gold — EM1 includes our Holo Card Studio Black-Gold Rayquaza UR!)
    const urDexOverrides: Record<SetId, number[]> = {
      EM1: [384, 376, 254],
      EM2: [382, 383, 385],
      EM3: [150, 6, 25],
      EM4: [249, 250, 197],
      XY1: [716, 717, 718],
      XY2: [],
      'EM-SP': [],
    };
    urDexOverrides[setId].forEach((dexId, idx) => {
      const p = pokemonByDex[dexId] || byPop[idx];
      if (!p) return;
      const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
      const holoStudio = setId === 'EM1' && dexId === 384 ? HOLO_STUDIO_CARDS['rayquaza-ur'] : undefined;
      const kalosMega = setId === 'XY1' ? megaByDex.get(p.dexId)?.[0] : undefined;
      add({
        id: `${setId}-UR-${p.dexId}`,
        dexId: p.dexId,
        setId,
        zhName: kalosMega ? `${kalosMega.zhName} UR 黑金` : `${zh} ex UR 黑金`,
        enName: kalosMega ? `${kalosMega.tcgCardName} (Gold Hyper Rare)` : `${p.enName} ex (Gold Hyper Rare)`,
        rarity: 'UR',
        popTier: p.popTier,
        image: holoStudio
          ? `${holoStudio.basePath}/assets/background.webp`
          : kalosMega
          ? kalosMega.fullArtImage
          : (p.exImage || p.image),
        tcgCardId: kalosMega ? kalosMega.fullArtCardId : p.tcgCardId,
        cardNumber: `${145 + idx}/114`,
        isMega: Boolean(kalosMega) || undefined,
        holoStudio,
      });
    });
  }

  // 2B. Dedicated Mega Evolution Set XY2《超级进化：Mega 殿堂》
  // Populate C / U / R from Kalos & Mega-line non-RR Pokémon sorted by popularity so EV matches EM1..EM4 & XY1
  const xy2SupportCandidates = [...rawKalosPokemon, ...rawEmeraldPokemon]
    .filter((p) => p.baseRarity !== 'RR')
    .sort((a, b) => {
      const rank = { S: 0, A: 1, B: 2, C: 3 };
      const aKalos = a.dexId >= 650 ? 0 : 1;
      const bKalos = b.dexId >= 650 ? 0 : 1;
      return rank[a.popTier] - rank[b.popTier] || aKalos - bKalos || a.dexId - b.dexId;
    });
  const xy2BaseC = xy2SupportCandidates.filter((p) => p.baseRarity === 'C').slice(0, 26);
  const xy2BaseU = xy2SupportCandidates.filter((p) => p.baseRarity === 'U').slice(0, 20);
  const xy2BaseR = xy2SupportCandidates.filter((p) => p.baseRarity === 'R').slice(0, 14);
  for (const p of [...xy2BaseC, ...xy2BaseU, ...xy2BaseR]) {
    setCounters.XY2 += 1;
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.zhName || p.enName;
    add({
      id: `XY2-BASE-${p.dexId}`,
      dexId: p.dexId,
      setId: 'XY2',
      zhName: zh,
      enName: p.tcgCardName || p.enName,
      rarity: p.baseRarity,
      popTier: p.popTier,
      image: p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `${String(setCounters.XY2).padStart(3, '0')}`,
    });
  }

  // ALL 54 Mega & Primal Evolution Pokémon as XY2 RR hits!
  rawMegaPokemon.forEach((m, idx) => {
    add({
      id: `XY2-MEGA-${m.formKey}`,
      dexId: m.dexId,
      setId: 'XY2',
      zhName: m.zhName,
      enName: m.tcgCardName,
      rarity: 'RR',
      popTier: m.popTier,
      image: m.image,
      tcgCardId: m.tcgCardId,
      cardNumber: `M-${String(idx + 1).padStart(2, '0')}`,
      isMega: true,
    });
  });

  // XY2 ACE (2 Mega Stone / Primal Orb ACE cards)
  const xy2AceMegas = [megaByFormKey.get('282-MEGA'), megaByFormKey.get('448-MEGA')].filter(Boolean) as RawMegaPokemon[];
  xy2AceMegas.forEach((m, idx) => {
    add({
      id: `XY2-ACE-${idx + 1}`,
      dexId: m.dexId,
      setId: 'XY2',
      zhName: idx === 0 ? `超级进化石核心 ACE (${m.zhName})` : `波导羁绊秘石 ACE (${m.zhName})`,
      enName: `${m.tcgCardName} Mega Stone ACE`,
      rarity: 'ACE',
      popTier: idx === 0 ? 'A' : 'B',
      image: m.image,
      tcgCardId: m.tcgCardId,
      cardNumber: `ACE-${idx + 1}`,
      isMega: true,
    });
  });

  // XY2 AR (12 iconic Mega-line & Kalos fan-favorite partner Pokémon ARs)
  const xy2ArDex = [133, 280, 252, 255, 258, 359, 656, 653, 650, 4, 702, 374];
  xy2ArDex.forEach((dexId, idx) => {
    const p = pokemonByDex[dexId];
    if (!p) return;
    const zh = ZH_POKEMON_NAMES[dexId] || p.enName;
    add({
      id: `XY2-AR-${dexId}`,
      dexId,
      setId: 'XY2',
      zhName: `${zh} 羁绊 AR`,
      enName: `${p.enName} (Mega Bond AR)`,
      rarity: 'AR',
      popTier: p.popTier,
      image: p.altImage || p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `${115 + idx}/114`,
    });
  });

  // XY2 SR (14 Full Art Mega Evolution SR)
  const xy2SrKeys = [
    '6-MEGAX', '6-MEGAY', '384-MEGA', '382-PRIMAL', '383-PRIMAL',
    '282-MEGA', '376-MEGA', '150-MEGA', '94-MEGA', '448-MEGA',
    '658-MEGA', '718-MEGA', '719-MEGA', '248-MEGA',
  ];
  xy2SrKeys.forEach((fk, idx) => {
    const m = megaByFormKey.get(fk);
    if (!m) return;
    add({
      id: `XY2-SR-${m.formKey}`,
      dexId: m.dexId,
      setId: 'XY2',
      zhName: `${m.zhName} SR`,
      enName: `${m.tcgCardName} (Full Art SR)`,
      rarity: 'SR',
      popTier: m.popTier,
      image: m.fullArtImage,
      tcgCardId: m.fullArtCardId,
      cardNumber: `${127 + idx}/114`,
      isMega: true,
    });
  });

  // XY2 SAR (6 Full Art Flagship Mega Evolution SAR)
  const xy2SarKeys = ['384-MEGA', '6-MEGAX', '282-MEGA', '448-MEGA', '658-MEGA', '150-MEGA'];
  xy2SarKeys.forEach((fk, idx) => {
    const m = megaByFormKey.get(fk);
    if (!m) return;
    add({
      id: `XY2-SAR-${m.formKey}`,
      dexId: m.dexId,
      setId: 'XY2',
      zhName: `${m.zhName} SAR`,
      enName: `${m.tcgCardName} (Special Art Rare)`,
      rarity: 'SAR',
      popTier: m.popTier,
      image: m.fullArtImage,
      tcgCardId: m.fullArtCardId,
      cardNumber: `${141 + idx}/114`,
      isMega: true,
    });
  });

  // XY2 UR (3 Ultimate Shiny Gold Mega & Primal UR — Ancient Origins xy7-96/97/98!)
  const xy2UrKeys = ['384-MEGA', '383-PRIMAL', '382-PRIMAL'];
  xy2UrKeys.forEach((fk, idx) => {
    const m = megaByFormKey.get(fk);
    if (!m) return;
    add({
      id: `XY2-UR-${m.formKey}`,
      dexId: m.dexId,
      setId: 'XY2',
      zhName: `${m.zhName} UR 黑金`,
      enName: `${m.tcgCardName} (Gold Secret Rare)`,
      rarity: 'UR',
      popTier: 'S',
      image: m.fullArtImage,
      tcgCardId: m.fullArtCardId,
      cardNumber: `${147 + idx}/114`,
      isMega: true,
    });
  });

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
  // Canonical species-keyed ACE IDs for current EM-SP pull pool (prevents future ranking collisions)
  topAll.slice(10, 12).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    add({
      id: `EM-SP-ACE-${p.dexId}`,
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

  // 4. Historical EM-SP Registry (pre-XY Emerald-386 pool from b92f30f / 48dbc39)
  // Registered in `byId` / `legacyById` so legacy saves always resolve, display, trade, and grade
  // without re-entering the active pull pool (`bySetAndRarity`).
  const activeEmspIds = new Set(cards.filter((c) => c.setId === 'EM-SP').map((c) => c.id));
  const legacyEmspIds = new Set<string>();
  const legacyOnlyIds = new Set<string>();

  const legacyTopAll = [...rawEmeraldPokemon].sort((a, b) => {
    const rank = { S: 0, A: 1, B: 2, C: 3 };
    return rank[a.popTier] - rank[b.popTier] || b.dexId - a.dexId;
  });
  const legacySpBasePool = [
    ...legacyTopAll.filter((p) => p.baseRarity === 'C').slice(0, 24),
    ...legacyTopAll.filter((p) => p.baseRarity === 'U').slice(0, 20),
    ...legacyTopAll.filter((p) => p.baseRarity === 'R').slice(0, 16),
    ...legacyTopAll.filter((p) => p.baseRarity === 'RR').slice(0, 20),
  ];
  const registerLegacyCandidate = (tpl: CardTemplate) => {
    legacyEmspIds.add(tpl.id);
    if (!activeEmspIds.has(tpl.id)) {
      legacyOnlyIds.add(tpl.id);
      addLegacy(tpl);
    }
  };
  for (const p of legacySpBasePool) {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    registerLegacyCandidate({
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
  legacyTopAll.filter((p) => p.baseRarity !== 'RR').slice(0, 24).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    registerLegacyCandidate({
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
  legacyTopAll.filter((p) => p.baseRarity === 'RR').slice(0, 10).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    registerLegacyCandidate({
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
  legacyTopAll.slice(0, 8).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    registerLegacyCandidate({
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
  // Historical EM-SP ACE canonical templates: Milotic (#350) & Flygon (#330)
  legacyTopAll.slice(10, 12).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    addLegacy({
      id: `EM-SP-ACE-${p.dexId}`,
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
  // Unmigrated/ambiguous alias entries (kept resolvable while awaiting explicit player choice)
  topAll.slice(10, 12).forEach((p, i) => {
    const zh = ZH_POKEMON_NAMES[p.dexId] || p.enName;
    addLegacy({
      id: `EM-SP-ACE-${i + 1}`,
      dexId: p.dexId,
      setId: 'EM-SP',
      zhName: `开拓象征 ACE #${i + 1} (${zh} / 待确认版本)`,
      enName: `Frontier Symbol ACE #${i + 1}`,
      rarity: 'ACE',
      popTier: 'A',
      image: p.altImage || p.image,
      tcgCardId: p.tcgCardId,
      cardNumber: `SP-ACE-${i + 1}`,
    });
  });

  const newOnlyEmspIds = new Set<string>();
  for (const id of activeEmspIds) {
    if (!legacyEmspIds.has(id) && !id.startsWith('EM-SP-SAR-') && !id.startsWith('EM-SP-UR-') && !id.startsWith('EM-SP-ACE-')) {
      newOnlyEmspIds.add(id);
    }
  }

  // 5. Generate & validate chase-card highlights strictly from pullable set templates
  for (const def of SET_DEFINITIONS) {
    const pullableInSet = new Set(Object.values(bySetAndRarity[def.id]).flat().map((c) => c.id));
    const cardHighlights = def.highlightTemplateIds.map((tplId) => {
      const tpl = byId[tplId];
      if (!tpl || tpl.setId !== def.id || !pullableInSet.has(tplId)) {
        throw new Error(`Invalid highlight template "${tplId}" for set ${def.id}`);
      }
      return tpl.holoStudio ? `${tpl.zhName} (3D全息)` : tpl.zhName;
    });
    def.highlights = def.highlightNotes ? [...def.highlightNotes, ...cardHighlights] : cardHighlights;
  }

  return { cards, byId, legacyById, bySetAndRarity, byDex, pokemonByDex, legacyOnlyIds, newOnlyEmspIds };
}

export const CATALOG = buildCatalog();
