export type SetId = 'EM1' | 'EM2' | 'EM3' | 'EM4' | 'XY1' | 'XY2' | 'EM-SP';

export type Rarity =
  | 'C'
  | 'U'
  | 'R'
  | 'RR'
  | 'ACE'
  | 'S'
  | 'AR'
  | 'SR'
  | 'SSR'
  | 'SAR'
  | 'UR';

export type Finish = 'normal' | 'mirror' | 'pokeball' | 'masterball';

export type PopTier = 'S' | 'A' | 'B' | 'C';

export type GradeRank = 'NONE' | '7' | '8' | '9' | '10' | '10BL';

export interface HoloStudioMeta {
  slug: string;
  basePath: string; // e.g. './holo-cards/rayquaza-sar'
  title: string;
  subtitle: string;
  technique: string;
  tagline: string;
  edition: string;
  collection: string;
  parameters: {
    subjectScale: number;
    subjectDepth: number;
    backgroundDepth: number;
    foil: number;
    particles: number;
    glow: number;
  };
  safeArea: {
    scale: number;
    offset: [number, number];
  };
}

export interface CardTemplate {
  id: string;
  dexId: number; // National Pokédex ID (#1..#386, #650..#721, Mega species), 0 for Trainers/Items
  setId: SetId;
  zhName: string;
  enName: string;
  rarity: Rarity;
  popTier: PopTier;
  image: string; // TCGdex base url or preview webp
  tcgCardId: string;
  cardNumber: string;
  isMega?: boolean;
  legacy?: boolean;
  holoStudio?: HoloStudioMeta;
}

export interface OwnedCard {
  uid: string;
  templateId: string;
  finish: Finish;
  grade: GradeRank;
  /** Hidden pack-fresh condition quality 0..1 (higher = better chance at 9-10 when graded) */
  rawCondition: number;
  inDisplayCase: boolean;
  acquiredDay: number;
}

export interface PackResult {
  setId: SetId;
  cards: OwnedCard[];
  isGodPack: boolean;
}

export interface PendingOpeningSession {
  setId: SetId;
  packs: PackResult[];
  fastMode: boolean;
}

export interface ShelfListing {
  cardUid: string;
  priceRatio: number; // e.g. 1.12 => 112% of current market price
  listedDay: number;
}

export interface GradingOrder {
  id: string;
  card: OwnedCard;
  submittedDay: number;
  readyDay: number;
  feePaid: number;
  expedited?: boolean;
}

export interface GradedRevealItem {
  card: OwnedCard;
  feePaid: number;
  rawPriceBefore: number;
}

export interface SealedBoxLot {
  id: string;
  setId: SetId;
  boughtDay: number;
  boughtPrice: number;
  unlockedLaterAtBuy: number;
  /** 2 = unlock-progression set order; undefined/1 = legacy release-index order preserved for pre-existing lots */
  orderVersion?: number;
}

export interface MarketEvent {
  id: string;
  title: string;
  description: string;
  targetSet?: SetId;
  targetRarities?: Rarity[];
  targetDexIds?: number[];
  targetMega?: boolean;
  multiplier: number;
  startDay: number;
  endDay: number;
}

export interface CustomerArchetype {
  id: string;
  name: string;
  badge: string;
  unlockLv: number;
  minBudget: number;
  maxBudget: number;
  preferredRarities: Rarity[];
  prefersMasterball?: boolean;
  prefersGraded?: boolean;
  r0: number;
  k: number;
  baseWeight: number;
}

export interface SaleRecord {
  day: number;
  cardName: string;
  rarity: Rarity;
  finish: Finish;
  grade: GradeRank;
  customerName: string;
  marketPrice: number;
  soldPrice: number;
  priceRatio: number;
}

export interface VipOffer {
  id: string;
  title: string;
  npcName: string;
  description: string;
  cardUid: string;
  offerPrice: number;
  bonusSetBox?: SetId;
}

export interface UpgradeState {
  shelfLv: number;        // 1..5
  displayLv: number;      // 1..4
  battleTableLv: number;  // 0..3
  wholesaleLv: number;    // 0..3
  gradingLv: number;      // 0..3
  magnifier: boolean;
  bulkBox: boolean;
  fastRipper: boolean;
  smartPricer: boolean;
  marketForecast: boolean;
  billboard: boolean;
}

export interface DaySummary {
  day: number;
  visitors: number;
  sales: SaleRecord[];
  grossSales: number;
  tableIncome: number;
  maintenanceCost: number;
  reliefBonus?: number;
  netCashFlow: number;
  repGained: number;
  gradedReadyCount: number;
}

export interface GameState {
  day: number;
  cash: number;
  repXp: number;
  totalRevenue: number;
  totalPacksOpened: number;
  totalBoxesOpened: number;
  godPacksOpened: number;
  blackLabelsGraded: number;
  consecutiveSevenGrades: number;
  freeGradingVouchers: number;
  sealedBoxesSold: number;
  inventory: OwnedCard[];
  shelf: ShelfListing[];
  gradingQueue: GradingOrder[];
  pendingGradingReveals: GradedRevealItem[];
  pendingOpening: PendingOpeningSession | null;
  sealedBoxes: Record<SetId, number>;
  sealedBoxLots: SealedBoxLot[];
  discoveredDex: number[]; // Permanent Pokedex (1..386)
  discoveredCards: string[]; // Permanent CardTemplate IDs
  discoveredVariants: string[]; // Permanent `${templateId}:${finish}` keys
  claimedAchievements: string[];
  activeEvent: MarketEvent;
  nextEvent: MarketEvent;
  pendingVipOffer: VipOffer | null;
  lastDaySummary: DaySummary | null;
  recentSummaries: DaySummary[];
  upgrades: UpgradeState;
  catalogVersion?: string;
  /** Ambiguous legacy template IDs (e.g. EM-SP-ACE-1/2) awaiting player era confirmation */
  pendingIdentityResolutions?: string[];
}
