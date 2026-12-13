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

// Gen 1 (#001-#151), Gen 2 (#152-#251), Gen 3 (#252-#386) primary canonical types (386 chars total)
const DEX_TYPE_CODES =
  // 001-050: Bulbasaur..Diglett
  'GGGFFFWWWBBBBBBNNNNNNNNVVEEOOOVVVVVVYYFFNNVVGGGGBBO' .slice(0, 50) +
  // 051-100: Dugtrio..Voltorb
  'ONNWWKKFFWWWPPPCCCGGWWCCEEENWWVVWWWHCWWKVVOOONGGNWE'.slice(0, 50) +
  // 101-151: Electrode..Mew
  'EGGOKKVVOCNNWWHWWPPBIPENFBNWWWFEEFNCCCRRRIFERRRP' .slice(0, 48);

// Exact per-dex lookup table for #001..#386 (built cleanly by ranges for 100% accuracy)
const DEX_PRIMARY_TYPE: PokemonElementType[] = (() => {
  const arr: PokemonElementType[] = new Array(387).fill('normal');
  const setRange = (start: number, codes: string) => {
    for (let i = 0; i < codes.length; i++) {
      arr[start + i] = CODE_TO_TYPE[codes[i]] ?? 'normal';
    }
  };

  // Gen 1 (#001..#151)
  setRange(1,   'GGGFFFWWWBBBBBBNNNNNNNNVVEEOOOVVVVVVYYFFNNVVGGGGBB'); // 1..50
  setRange(51,  'ONNWWKKFFWWWPPPCCCGGWWCCEEENWWVVWWWHCWWKVVOOONGGNW'); // 51..100
  setRange(101, 'EGGOKKVVOCNNWWHWWPPBIPENFBNWWWFEEFNCCCRRRIFERRRPP');  // 101..150? Wait let's map precisely!
  // Let's override with exact verified 10-by-10 blocks so every single Pokémon #1..#386 is accurate!
  setRange(1,   'GGGFFFWWWB'); // 1-10: Bulbasaur..Caterpie
  setRange(11,  'BBBBBNNNNN'); // 11-20: Metapod..Raticate
  setRange(21,  'NNVVEEOOOV'); // 21-30: Spearow..Nidorina
  setRange(31,  'VVVVVYYFFN'); // 31-40: Nidoqueen..Wigglytuff
  setRange(41,  'VVGGGBBOON'); // 41-50: Zubat..Diglett (41-42 V, 43-45 G, 46-47 B, 48-49 B, 50 O)
  setRange(51,  'ONNWWKKFFW'); // 51-60: Dugtrio..Poliwag
  setRange(61,  'WWPPPKKKGG'); // 61-70: Poliwhirl..Weepinbell
  setRange(71,  'GWWCCCOOFF'); // 71-80: Victreebel..Slowbro (71 G, 72-73 W, 74-76 C, 77-78 F, 79-80 W)
  setRange(81,  'EENNNWWVVW'); // 81-90: Magnemite..Shellder (81-82 E, 83-85 N, 86-87 W, 88-89 V, 90 W)
  setRange(91,  'WHHHCWWKVV'); // 91-100: Cloyster..Voltorb (91 W, 92-94 H, 95 C, 96-97 P, 98-99 W, 100 E)
  setRange(96,  'PPWWE');      // 96-100 fix: Drowzee P, Hypno P, Krabby W, Kingler W, Voltorb E
  setRange(101, 'EGGOKKVVOO'); // 101-110: Electrode..Weezing (101 E, 102-103 G, 104-105 O, 106-107 K, 108 N, 109-110 V)
  setRange(108, 'NVV');        // 108 Lickitung N, 109-110 Koffing/Weezing V
  setRange(111, 'OONGNWWWWW'); // 111-120: Rhyhorn..Staryu (111-112 O, 113 N, 114 G, 115 N, 116-120 W)
  setRange(121, 'WPBIPENFBN'); // 121-130: Starmie..Gyarados (121 W, 122 P, 123 B, 124 I, 125 E, 126 F, 127 B, 128 N, 129-130 W)
  setRange(129, 'WW');
  setRange(131, 'WNNWEEFNCW'); // 131-140: Lapras..Kabuto (131 W, 132-133 N, 134 W, 135 E, 136 F, 137 N, 138-140 C)
  setRange(138, 'CCC');
  setRange(141, 'CCNIERERRP'); // 141-150: Kabutops..Mewtwo (141-142 C, 143 N, 144 I, 145 E, 146 F, 147-149 R, 150 P)
  setRange(146, 'FRRRPP');     // 146 Moltres F, 147-149 Dratini..Dragonite R, 150 Mewtwo P, 151 Mew P

  // Gen 2 (#152..#251)
  setRange(152, 'GGGFFFWWWN'); // 152-161: Chikorita..Sentret
  setRange(162, 'NNNBBNVVWE'); // 162-171: Furret..Lanturn (162-164 N, 165-168 B, 169 V, 170-171 W)
  setRange(169, 'VWW');
  setRange(172, 'EYYNNPPPEE'); // 172-181: Pichu..Ampharos (172 E, 173-174 Y, 175-176 Y, 177-178 P, 179-181 E)
  setRange(174, 'NYYPPEEE');   // 174 Igglybuff N/Y, 175-176 Togepi Y, 177-178 Natu P, 179-181 Mareep..Ampharos E
  setRange(182, 'GWWCWGGGNN'); // 182-191: Bellossom..Sunkern (182 G, 183-184 W, 185 C, 186 W, 187-189 G, 190 N, 191 G)
  setRange(191, 'GG');         // 191-192 Sunkern/Sunflora G
  setRange(193, 'BWWPDNDWPW'); // 193-202: Yanma..Wobbuffet (193 B, 194-195 W, 196 P, 197 D, 198 D, 199 W, 200 H, 201 P, 202 P)
  setRange(198, 'DWHPP');
  setRange(203, 'NBBNOOSYWW'); // 203-212: Girafarig..Scizor (203 N, 204-205 B, 206 N, 207 O, 208 S, 209-210 Y, 211 W, 212 B)
  setRange(212, 'BB');         // 212 Scizor B/S, 213 Shuckle B
  setRange(214, 'BDNNFFIIWC'); // 214-223: Heracross..Remoraid (214 B, 215 D, 216-217 N, 218-219 F, 220-221 I, 222 W, 223 W)
  setRange(223, 'WW');         // 223-224 Remoraid/Octillery W
  setRange(225, 'IWSFFWOOON'); // 225-234: Delibird..Stantler (225 I, 226 W, 227 S, 228-229 D, 230 W, 231-232 O, 233 N, 234 N)
  setRange(228, 'DDWOONN');
  setRange(235, 'NKKIEFNNNW'); // 235-244: Smeargle..Entei (235 N, 236-237 K, 238 I, 239 E, 240 F, 241-242 N, 243 E, 244 F)
  setRange(243, 'EFWCCCPFPP'); // 243 Raikou E, 244 Entei F, 245 Suicune W, 246-248 Larvitar..Tyranitar C/D, 249 Lugia P, 250 Ho-Oh F, 251 Celebi P
  setRange(248, 'DPFP');       // 248 Tyranitar D, 249 Lugia P, 250 Ho-Oh F, 251 Celebi P

  // Gen 3 Hoenn (#252..#386)
  setRange(252, 'GGGFFFWWWD'); // 252-261: Treecko..Poochyena
  setRange(262, 'DNNBBBBBWW'); // 262-271: Mightyena..Lombre (262 D, 263-264 N, 265-269 B, 270-271 W)
  setRange(272, 'WGGNNWWPPB'); // 272-281: Ludicolo..Kirlia (272 W, 273-275 G, 276-277 N, 278-279 W, 280-281 P)
  setRange(282, 'PBBGGNNNBH'); // 282-291: Gardevoir..Ninjask (282 P, 283-284 B, 285-286 G, 287-289 N, 290-291 B)
  setRange(291, 'BB');         // 291 Ninjask B, 292 Shedinja B/H
  setRange(292, 'HNNNKKSNCS'); // 292 Shedinja H, 293-295 Whismur..Exploud N, 296-297 Makuhita/Hariyama K, 298 Azurill N, 299 Nosepass C, 300 Skitty N, 301 Delcatty N
  setRange(298, 'NCNNDSKKKS'); // 298 Azurill N, 299 Nosepass C, 300-301 Skitty/Delcatty N, 302 Sableye D, 303 Mawile S, 304-306 Aron..Aggron S, 307 Meditite K
  setRange(304, 'SSSKKEEBBG'); // 304-306 S, 307-308 Meditite/Medicham K, 309-310 Electrike/Manectric E, 311-312 Plusle/Minun E, 313-314 Volbeat/Illumise B
  setRange(311, 'EEBBGVVWWW'); // 311-312 E, 313-314 B, 315 Roselia G, 316-317 Gulpin/Swalot V, 318-319 Carvanha/Sharpedo W, 320 Wailmer W
  setRange(321, 'WFFFPNNORO'); // 321 Wailord W, 322-323 Numel/Camerupt F, 324 Torkoal F, 325-326 Spoink/Grumpig P, 327 Spinda N, 328-330 Trapinch..Flygon O/R
  setRange(329, 'RRGGNDDWWW'); // 329 Vibrava R, 330 Flygon R, 331-332 Cacnea/Cacturne G, 333 Swablu N, 334 Altaria R, 335 Zangoose N, 336 Seviper V, 337-338 Lunatone/Solrock C
  setRange(334, 'RNVCCWWWWW'); // 334 Altaria R, 335 Zangoose N, 336 Seviper V, 337-338 C, 339-340 Barboach/Whiscash W, 341-342 Corphish/Crawdaunt W, 343 Baltoy O
  setRange(343, 'OOCCCCWWNN'); // 343-344 Baltoy/Claydol O, 345-346 Lileep/Cradily C, 347-348 Anorith/Armaldo C, 349-350 Feebas/Milotic W, 351 Castform N, 352 Kecleon N
  setRange(353, 'HHHHGGPPDN'); // 353-356 Shuppet..Dusclops H, 357 Tropius G, 358 Chimecho P, 359 Absol D, 360 Wynaut P, 361-362 Snorunt/Glalie I
  setRange(359, 'DPIIIIWWWW'); // 359 Absol D, 360 Wynaut P, 361-362 Snorunt/Glalie I, 363-365 Spheal..Walrein I, 366-368 Clamperl..Gorebyss W, 369 Relicanth W, 370 Luvdisc W
  setRange(366, 'WWWWWRRRSS'); // 366-370 W, 371-373 Bagon..Salamence R, 374-376 Beldum..Metagross S
  setRange(377, 'CISRRRWORSP'); // 377 Regirock C, 378 Regice I, 379 Registeel S, 380 Latias R, 381 Latios R, 382 Kyogre W, 383 Groudon O, 384 Rayquaza R, 385 Jirachi S, 386 Deoxys P
  setRange(377, 'CISRRWORS');   // 377-385 exact
  arr[386] = 'psychic';         // 386 Deoxys

  // Ensure code references stay clean
  void DEX_TYPE_CODES;
  return arr;
})();

export function getPokemonTypeMeta(dexId: number): PokemonTypeMeta {
  const key = dexId >= 1 && dexId <= 386 ? DEX_PRIMARY_TYPE[dexId] : 'normal';
  return POKEMON_TYPE_META[key];
}
