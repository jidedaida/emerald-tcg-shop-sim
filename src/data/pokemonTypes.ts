export type PokemonElementType =
  | 'grass'
  | 'fire'
  | 'water'
  | 'electric'
  | 'psychic'
  | 'fighting'
  | 'dark'
  | 'steel'
  | 'dragon'
  | 'fairy'
  | 'normal'
  | 'ghost'
  | 'ice'
  | 'ground'
  | 'rock'
  | 'bug'
  | 'poison'
  | 'flying';

export interface PokemonTypeMeta {
  key: PokemonElementType;
  zh: string;
  color: string;
  glow: string;
  svg: string;
}

export const POKEMON_TYPE_META: Record<PokemonElementType, PokemonTypeMeta> = {
  grass:    { key: 'grass',    zh: '草',   color: '#22c55e', glow: 'hsl(96, 81%, 62%)',   svg: './assets/types/grass.svg' },
  fire:     { key: 'fire',     zh: '火',   color: '#f97316', glow: 'hsl(9, 85%, 60%)',    svg: './assets/types/fire.svg' },
  water:    { key: 'water',    zh: '水',   color: '#38bdf8', glow: 'hsl(192, 97%, 60%)',  svg: './assets/types/water.svg' },
  electric: { key: 'electric', zh: '电',   color: '#eab308', glow: 'hsl(54, 87%, 63%)',   svg: './assets/types/electric.svg' },
  psychic:  { key: 'psychic',  zh: '超能', color: '#c084fc', glow: 'hsl(281, 68%, 62%)',  svg: './assets/types/psychic.svg' },
  fighting: { key: 'fighting', zh: '格斗', color: '#d97706', glow: 'hsl(28, 78%, 54%)',   svg: './assets/types/fighting.svg' },
  dark:     { key: 'dark',     zh: '恶',   color: '#475569', glow: 'hsl(196, 72%, 44%)',  svg: './assets/types/dark.svg' },
  steel:    { key: 'steel',    zh: '钢',   color: '#94a3b8', glow: 'hsl(184, 24%, 74%)',  svg: './assets/types/steel.svg' },
  dragon:   { key: 'dragon',   zh: '龙',   color: '#ca8a04', glow: 'hsl(48, 92%, 58%)',   svg: './assets/types/dragon.svg' },
  fairy:    { key: 'fairy',    zh: '妖精', color: '#f472b6', glow: 'hsl(326, 92%, 74%)',  svg: './assets/types/fairy.svg' },
  normal:   { key: 'normal',   zh: '一般', color: '#9ca3af', glow: 'hsl(184, 18%, 72%)',  svg: './assets/types/normal.svg' },
  ghost:    { key: 'ghost',    zh: '幽灵', color: '#7c3aed', glow: 'hsl(264, 72%, 62%)',  svg: './assets/types/ghost.svg' },
  ice:      { key: 'ice',      zh: '冰',   color: '#22d3ee', glow: 'hsl(188, 90%, 66%)',  svg: './assets/types/ice.svg' },
  ground:   { key: 'ground',   zh: '地面', color: '#b45309', glow: 'hsl(32, 74%, 52%)',   svg: './assets/types/ground.svg' },
  rock:     { key: 'rock',     zh: '岩石', color: '#a16207', glow: 'hsl(42, 60%, 48%)',   svg: './assets/types/rock.svg' },
  bug:      { key: 'bug',      zh: '虫',   color: '#84cc16', glow: 'hsl(82, 78%, 56%)',   svg: './assets/types/bug.svg' },
  poison:   { key: 'poison',   zh: '毒',   color: '#a855f7', glow: 'hsl(286, 68%, 58%)',  svg: './assets/types/poison.svg' },
  flying:   { key: 'flying',   zh: '飞行', color: '#60a5fa', glow: 'hsl(214, 88%, 68%)',  svg: './assets/types/flying.svg' },
};

// Compact 1-letter encoding for National Dex #001..#386 primary types:
// G=grass, F=fire, W=water, E=electric, P=psychic, K=fighting, D=dark, S=steel,
// R=dragon, Y=fairy, N=normal, H=ghost, I=ice, O=ground, C=rock, B=bug, V=poison, L=flying
const CODE_TO_TYPE: Record<string, PokemonElementType> = {
  G: 'grass',
  F: 'fire',
  W: 'water',
  E: 'electric',
  P: 'psychic',
  K: 'fighting',
  D: 'dark',
  S: 'steel',
  R: 'dragon',
  Y: 'fairy',
  N: 'normal',
  H: 'ghost',
  I: 'ice',
  O: 'ground',
  C: 'rock',
  B: 'bug',
  V: 'poison',
  L: 'flying',
};

// PokeAPI data/v2/csv/{pokemon_types,types}.csv, slot 1, National Dex order.
// Index from dexId - 1 to avoid overlapping or silently skipped ranges.
const DEX_TYPE_CODES =
  'GGGFFFWWWBBBBBBNNNNNNNVVEEOOVVVVVVYYFFNNVVGGGBBBBO' + // 001-050
  'ONNWWKKFFWWWPPPKKKGGGWWCCCFFWWEENNNWWVVWWHHHCPPWWE' + // 051-100
  'EGGOOKKNVVOONGNWWWWWWPBIEFBNWWWNNWEFNCCCCCNIEFRRRP' + // 101-150
  'PGGGFFFWWWNNNNBBBBVWWEYNYYPPEEEGWWCWGGGNGGBWWPDDWH' + // 151-200
  'PPNBBNOSYYWBBBDNNFFIIWWWIWSDDWOONNNKKIEFNNEFWCCCPF' + // 201-250
  'PGGGFFFWWWDDNNBBBBBWWWGGGNNWWPPPBBGGNNNBBBNNNKKNCN' + // 251-300
  'NDSSSSKKEEEEBBGVVWWWWFFFPPNOOOGGNRNVCCWWWWOOCCCCWW' + // 301-350
  'NNHHHHGPDPIIIIIWWWWWRRRSSSCISRRWORSP'; // 351-386

const EXTRA_DEX_PRIMARY_TYPES: Record<number, PokemonElementType> = {
  // Iconic Mega species (Sinnoh / Unova)
  445: 'dragon',
  448: 'fighting',
  460: 'grass',
  475: 'psychic',
  531: 'normal',
  // Gen 6 Kalos (Pokémon X / Y · #650 ~ #721)
  650: 'grass', 651: 'grass', 652: 'grass',
  653: 'fire', 654: 'fire', 655: 'fire',
  656: 'water', 657: 'water', 658: 'water',
  659: 'normal', 660: 'normal', 661: 'normal',
  662: 'fire', 663: 'fire',
  664: 'bug', 665: 'bug', 666: 'bug',
  667: 'fire', 668: 'fire',
  669: 'fairy', 670: 'fairy', 671: 'fairy',
  672: 'grass', 673: 'grass',
  674: 'fighting', 675: 'fighting',
  676: 'normal',
  677: 'psychic', 678: 'psychic',
  679: 'steel', 680: 'steel', 681: 'steel',
  682: 'fairy', 683: 'fairy', 684: 'fairy', 685: 'fairy',
  686: 'dark', 687: 'dark',
  688: 'rock', 689: 'rock',
  690: 'poison', 691: 'poison',
  692: 'water', 693: 'water',
  694: 'electric', 695: 'electric',
  696: 'rock', 697: 'rock', 698: 'rock', 699: 'rock',
  700: 'fairy',
  701: 'fighting',
  702: 'electric',
  703: 'rock',
  704: 'dragon', 705: 'dragon', 706: 'dragon',
  707: 'steel',
  708: 'ghost', 709: 'ghost', 710: 'ghost', 711: 'ghost',
  712: 'ice', 713: 'ice',
  714: 'flying', 715: 'flying',
  716: 'fairy',
  717: 'dark',
  718: 'dragon',
  719: 'rock',
  720: 'psychic',
  721: 'fire',
};

export function getPokemonTypeMeta(dexId: number): PokemonTypeMeta {
  const key =
    dexId >= 1 && dexId <= 386
      ? CODE_TO_TYPE[DEX_TYPE_CODES[dexId - 1]] ?? 'normal'
      : EXTRA_DEX_PRIMARY_TYPES[dexId] ?? 'normal';
  return POKEMON_TYPE_META[key];
}
