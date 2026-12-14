"""
Fetcher for Pokémon X/Y Era (Kalos #650 ~ #721) Pokémon and Mega Evolution Pokémon
(XY series M-EX / Primal + ME series Mega ex) from TCGdex API (https://api.tcgdex.net/v2/en/).

Outputs `src/data/tcgdex_xy_pool.json` containing:
- `kalosPokemon`: all 72 Gen 6 Kalos Pokémon (#650 ~ #721) with verified TCGdex artwork
- `megaPokemon`: all Mega & Primal Evolution Pokémon cards with regular + full-art/secret artwork
"""
import concurrent.futures
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Official Gen 6 Kalos Pokémon (#650 ~ #721): (enName, zhName, primaryType, isBasic)
KALOS_SPECIES: dict[int, tuple[str, str, str, bool]] = {
    650: ("Chespin", "哈力栗", "grass", True),
    651: ("Quilladin", "胖胖哈力", "grass", False),
    652: ("Chesnaught", "布里卡隆", "grass", False),
    653: ("Fennekin", "火狐狸", "fire", True),
    654: ("Braixen", "长尾火狐", "fire", False),
    655: ("Delphox", "妖火红狐", "fire", False),
    656: ("Froakie", "呱呱泡蛙", "water", True),
    657: ("Frogadier", "呱头蛙", "water", False),
    658: ("Greninja", "甲贺忍蛙", "water", False),
    659: ("Bunnelby", "掘掘兔", "normal", True),
    660: ("Diggersby", "掘地兔", "normal", False),
    661: ("Fletchling", "小箭雀", "normal", True),
    662: ("Fletchinder", "火箭雀", "fire", False),
    663: ("Talonflame", "烈箭鹰", "fire", False),
    664: ("Scatterbug", "粉蝶虫", "bug", True),
    665: ("Spewpa", "粉蝶蛹", "bug", False),
    666: ("Vivillon", "彩粉蝶", "bug", False),
    667: ("Litleo", "小狮狮", "fire", True),
    668: ("Pyroar", "火炎狮", "fire", False),
    669: ("Flabébé", "花蓓蓓", "fairy", True),
    670: ("Floette", "花叶蒂", "fairy", False),
    671: ("Florges", "花洁夫人", "fairy", False),
    672: ("Skiddo", "坐骑小羊", "grass", True),
    673: ("Gogoat", "坐骑山羊", "grass", False),
    674: ("Pancham", "顽皮熊猫", "fighting", True),
    675: ("Pangoro", "霸道熊猫", "fighting", False),
    676: ("Furfrou", "多丽米亚", "normal", True),
    677: ("Espurr", "妙喵", "psychic", True),
    678: ("Meowstic", "超能妙喵", "psychic", False),
    679: ("Honedge", "独剑鞘", "steel", True),
    680: ("Doublade", "双剑鞘", "steel", False),
    681: ("Aegislash", "坚盾剑怪", "steel", False),
    682: ("Spritzee", "粉香香", "fairy", True),
    683: ("Aromatisse", "芳香精", "fairy", False),
    684: ("Swirlix", "绵绵泡芙", "fairy", True),
    685: ("Slurpuff", "胖甜妮", "fairy", False),
    686: ("Inkay", "好啦鱿", "dark", True),
    687: ("Malamar", "乌贼王", "dark", False),
    688: ("Binacle", "龟脚脚", "rock", True),
    689: ("Barbaracle", "龟足巨铠", "rock", False),
    690: ("Skrelp", "垃垃藻", "poison", True),
    691: ("Dragalge", "毒藻龙", "poison", False),
    692: ("Clauncher", "铁臂枪虾", "water", True),
    693: ("Clawitzer", "钢炮臂虾", "water", False),
    694: ("Helioptile", "伞电蜥", "electric", True),
    695: ("Heliolisk", "光电伞蜥", "electric", False),
    696: ("Tyrunt", "宝宝暴龙", "rock", True),
    697: ("Tyrantrum", "怪颚龙", "rock", False),
    698: ("Amaura", "冰雪龙", "rock", True),
    699: ("Aurorus", "冰雪巨龙", "rock", False),
    700: ("Sylveon", "仙子伊布", "fairy", False),
    701: ("Hawlucha", "摔角鹰人", "fighting", True),
    702: ("Dedenne", "咚咚鼠", "electric", True),
    703: ("Carbink", "小碎钻", "rock", True),
    704: ("Goomy", "黏黏宝", "dragon", True),
    705: ("Sliggoo", "黏美儿", "dragon", False),
    706: ("Goodra", "黏美龙", "dragon", False),
    707: ("Klefki", "钥圈儿", "steel", True),
    708: ("Phantump", "小木灵", "ghost", True),
    709: ("Trevenant", "朽木妖", "ghost", False),
    710: ("Pumpkaboo", "南瓜精", "ghost", True),
    711: ("Gourgeist", "南瓜怪人", "ghost", False),
    712: ("Bergmite", "冰宝", "ice", True),
    713: ("Avalugg", "冰岩怪", "ice", False),
    714: ("Noibat", "嗡蝠", "flying", True),
    715: ("Noivern", "音波龙", "flying", False),
    716: ("Xerneas", "哲尔尼亚斯", "fairy", True),
    717: ("Yveltal", "伊裴尔塔尔", "dark", True),
    718: ("Zygarde", "基格尔德", "dragon", True),
    719: ("Diancie", "蒂安希", "rock", True),
    720: ("Hoopa", "胡帕", "psychic", True),
    721: ("Volcanion", "波尔凯尼恩", "fire", True),
}

KALOS_RR_IDS = {652, 655, 658, 671, 681, 687, 700, 701, 706, 709, 715, 716, 717, 718, 719, 720, 721}
KALOS_S_TIER = {658, 700, 716, 717, 718, 719, 720, 721, 681, 706}
KALOS_A_TIER = {650, 652, 653, 655, 656, 663, 668, 671, 675, 678, 687, 697, 699, 701, 702, 709, 715}

# All Mega / Primal Evolution species across Gen 1-6: enName -> (dexId, zhName, primaryType, popTier)
MEGA_SPECIES: dict[str, tuple[int, str, str, str]] = {
    "Venusaur": (3, "妙蛙花", "grass", "A"),
    "Charizard": (6, "喷火龙", "fire", "S"),
    "Blastoise": (9, "水箭龟", "water", "A"),
    "Beedrill": (15, "大针蜂", "bug", "B"),
    "Pidgeot": (18, "大比鸟", "normal", "B"),
    "Alakazam": (65, "胡地", "psychic", "A"),
    "Slowbro": (80, "呆壳兽", "water", "A"),
    "Gengar": (94, "耿鬼", "ghost", "S"),
    "Kangaskhan": (115, "袋兽", "normal", "B"),
    "Starmie": (121, "宝石海星", "water", "A"),
    "Pinsir": (127, "凯罗斯", "bug", "B"),
    "Gyarados": (130, "暴鲤龙", "water", "S"),
    "Aerodactyl": (142, "化石翼龙", "rock", "A"),
    "Dragonite": (149, "快龙", "dragon", "S"),
    "Mewtwo": (150, "超梦", "psychic", "S"),
    "Meganium": (154, "大竺葵", "grass", "A"),
    "Ampharos": (181, "电龙", "electric", "A"),
    "Steelix": (208, "大钢蛇", "steel", "A"),
    "Scizor": (212, "巨钳螳螂", "bug", "S"),
    "Heracross": (214, "赫拉克罗斯", "bug", "A"),
    "Houndoom": (229, "黑鲁加", "dark", "A"),
    "Tyranitar": (248, "班基拉斯", "dark", "S"),
    "Sceptile": (254, "蜥蜴王", "grass", "S"),
    "Blaziken": (257, "火焰鸡", "fire", "S"),
    "Swampert": (260, "巨沼怪", "water", "S"),
    "Gardevoir": (282, "沙奈朵", "psychic", "S"),
    "Sableye": (302, "勾魂眼", "dark", "A"),
    "Mawile": (303, "大嘴娃", "steel", "A"),
    "Aggron": (306, "波士可多拉", "steel", "A"),
    "Medicham": (308, "恰雷姆", "fighting", "A"),
    "Manectric": (310, "雷电兽", "electric", "A"),
    "Sharpedo": (319, "巨牙鲨", "water", "A"),
    "Camerupt": (323, "喷火驼", "fire", "B"),
    "Altaria": (334, "七夕青鸟", "dragon", "A"),
    "Banette": (354, "诅咒娃娃", "ghost", "A"),
    "Absol": (359, "阿勃梭鲁", "dark", "S"),
    "Glalie": (362, "冰鬼护", "ice", "B"),
    "Salamence": (373, "暴飞龙", "dragon", "S"),
    "Metagross": (376, "巨金怪", "steel", "S"),
    "Latias": (380, "拉帝亚斯", "dragon", "S"),
    "Latios": (381, "拉帝欧斯", "dragon", "S"),
    "Kyogre": (382, "盖欧卡", "water", "S"),
    "Groudon": (383, "固拉多", "ground", "S"),
    "Rayquaza": (384, "裂空座", "dragon", "S"),
    # Iconic XY-era Mega Pokémon from Sinnoh/Unova
    "Garchomp": (445, "烈咬陆鲨", "dragon", "S"),
    "Lucario": (448, "路卡利欧", "fighting", "S"),
    "Abomasnow": (460, "暴雪王", "grass", "B"),
    "Gallade": (475, "艾路雷朵", "psychic", "A"),
    "Audino": (531, "差不多娃娃", "normal", "B"),
    # Kalos Mega Pokémon
    "Chesnaught": (652, "布里卡隆", "grass", "A"),
    "Delphox": (655, "妖火红狐", "fire", "A"),
    "Greninja": (658, "甲贺忍蛙", "water", "S"),
    "Pyroar": (668, "火炎狮", "fire", "A"),
    "Malamar": (687, "乌贼王", "dark", "A"),
    "Hawlucha": (701, "摔角鹰人", "fighting", "A"),
    "Diancie": (719, "蒂安希", "rock", "S"),
    "Zygarde": (718, "基格尔德", "dragon", "S"),
}

XY_SET_FA_THRESHOLD = {
    "xy1": 140,
    "xy2": 99,
    "xy3": 104,
    "xy4": 112,
    "xy5": 144,
    "xy6": 98,
    "xy7": 84,
    "xy8": 152,
    "xy9": 113,
    "xy10": 114,
    "xy11": 107,
    "xy12": 100,
    "g1": 84,
    "me01": 133,
    "me02": 100,
    "me02.5": 200,
    "me03": 100,
    "me04": 100,
    "me05": 100,
    "me06": 100,
}


def fetch_json(url: str, timeout: int = 35, retries: int = 4):
    headers = {"User-Agent": "EmeraldTCGSim/2.0"}
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            if attempt == retries - 1:
                print(f"  [WARN] Failed {url}: {exc}", flush=True)
                return None
            time.sleep(1.0 * (attempt + 1))
    return None


def parse_local_num(local_id: str) -> int:
    m = re.match(r"^(\d+)", str(local_id or ""))
    return int(m.group(1)) if m else 0


def is_full_art_card(card: dict) -> bool:
    cid = card.get("id") or ""
    parts = cid.split("-", 1)
    if len(parts) != 2:
        return False
    set_code, local_id = parts[0], parts[1]
    if set_code == "g1" and local_id.startswith("RC"):
        return True
    num = parse_local_num(local_id)
    thresh = XY_SET_FA_THRESHOLD.get(set_code)
    return bool(thresh and num >= thresh)


def score_kalos_card(card: dict, want_special: bool, prefer_xy: bool = True) -> int:
    img = card.get("image") or ""
    if not img or "/tcgp/" in img:
        return -1000
    cid = (card.get("id") or "").lower()
    name = card.get("name") or ""
    s = 0
    if "/xy/" in img:
        s += 72 if prefer_xy else 45
    elif "/me/" in img:
        s += 66
    elif "/sv/" in img:
        s += 55
    elif "/swsh/" in img:
        s += 48
    elif "/sm/" in img:
        s += 40
    else:
        s += 15

    is_mega = name.startswith("M ") or name.startswith("Mega ") or "Primal " in name
    is_special = is_mega or bool(re.search(r"(\s|-)(EX|ex|GX|V|VMAX|VSTAR|BREAK)\b", name))

    if want_special:
        if is_mega:
            s += 95
        elif is_special:
            s += 75
        else:
            s -= 30
        if is_full_art_card(card):
            s += 25
    else:
        s += 55 if not is_special else -60

    if "tk-" in cid or "mc" in cid or "fut" in cid or "p-a-" in cid:
        s -= 40
    return s


def process_kalos_pokemon(dex_id: int):
    en_name, zh_name, ptype, is_basic = KALOS_SPECIES[dex_id]
    data = fetch_json(f"https://api.tcgdex.net/v2/en/dex-ids/{dex_id}", timeout=35, retries=4)
    cards = data.get("cards", []) if isinstance(data, dict) else []
    valid_cards = [c for c in cards if c.get("image") and "/tcgp/" not in c.get("image", "")]
    if not valid_cards:
        valid_cards = [c for c in cards if c.get("image")]
    if not valid_cards:
        return {"dexId": dex_id, "deferred": True, "reason": "No TCGdex image available"}

    best_normal = sorted(valid_cards, key=lambda c: score_kalos_card(c, False, True), reverse=True)[0]
    best_special = sorted(valid_cards, key=lambda c: score_kalos_card(c, True, True), reverse=True)[0]

    alt_candidates = [
        c for c in valid_cards
        if c.get("id") != best_normal.get("id") and c.get("id") != best_special.get("id")
    ]
    alt_candidates.sort(key=lambda c: score_kalos_card(c, True, False), reverse=True)
    best_alt = alt_candidates[0] if alt_candidates else best_special

    is_rr = dex_id in KALOS_RR_IDS
    if is_rr:
        base_rarity = "RR"
        primary_card = best_special
    else:
        primary_card = best_normal
        if dex_id in KALOS_S_TIER or dex_id in KALOS_A_TIER:
            base_rarity = "C" if is_basic else "R"
        else:
            base_rarity = "C" if is_basic else ("R" if dex_id % 4 == 0 else "U")

    if dex_id in KALOS_S_TIER:
        pop_tier = "S"
    elif dex_id in KALOS_A_TIER:
        pop_tier = "A"
    elif dex_id % 3 == 0:
        pop_tier = "C"
    else:
        pop_tier = "B"

    return {
        "dexId": dex_id,
        "deferred": False,
        "enName": en_name,
        "zhName": zh_name,
        "primaryType": ptype,
        "setId": "XY1",
        "baseRarity": base_rarity,
        "popTier": pop_tier,
        "tcgCardId": primary_card["id"],
        "tcgCardName": primary_card["name"],
        "image": primary_card["image"],
        "altImage": best_alt["image"] if best_alt else primary_card["image"],
        "exImage": best_special["image"] if best_special else primary_card["image"],
        "cardCountInTcgdex": len(valid_cards),
    }


def parse_mega_card(card_name: str):
    """Map a Mega or Primal card name to (dexId, formKey, enSpecies, zhMegaName, primaryType, popTier, isPrimal)."""
    raw = card_name.strip()
    is_primal = raw.startswith("Primal ")
    is_mega = raw.startswith("M ") or raw.startswith("Mega ")
    if not (is_mega or is_primal):
        return None

    cleaned = re.sub(r"^(Mega|M|Primal)\s+", "", raw)
    # Detect X / Y mega split forms (e.g. Mega Charizard X ex, Mega Mewtwo Y ex)
    xy_variant = ""
    m_xy = re.search(r"\s+([XY])\s*(EX|ex)?$", cleaned)
    if m_xy:
        xy_variant = f" {m_xy.group(1)}"
        cleaned = re.sub(r"\s+[XY]\s*(EX|ex)?$", "", cleaned).strip()
    else:
        cleaned = re.sub(r"(\s+|-)(EX|ex)$", "", cleaned).strip()

    sp = MEGA_SPECIES.get(cleaned)
    if not sp:
        for k, v in MEGA_SPECIES.items():
            if k.lower() == cleaned.lower():
                sp = v
                cleaned = k
                break
    if not sp:
        return None

    dex_id, zh_base, ptype, pop_tier = sp
    if is_primal:
        zh_name = f"原始{zh_base}"
        form_key = f"{dex_id}-PRIMAL"
    else:
        zh_name = f"Mega {zh_base}{xy_variant}"
        form_key = f"{dex_id}-MEGA{xy_variant.strip()}"
    return dex_id, form_key, cleaned, zh_name, ptype, pop_tier, is_primal


def build_mega_catalog():
    print("Fetching classic XY MEGA (stage=MEGA) & modern Mega Evolution (name=Mega) cards from TCGdex...", flush=True)
    xy_megas = fetch_json("https://api.tcgdex.net/v2/en/cards?stage=MEGA", timeout=40, retries=4) or []
    modern_megas = fetch_json("https://api.tcgdex.net/v2/en/cards?name=Mega", timeout=40, retries=4) or []

    # Merge physical TCG Mega cards (XY series + ME series; skip Pocket /tcgp/)
    by_id: dict[str, dict] = {}
    for c in xy_megas + modern_megas:
        img = c.get("image") or ""
        if not img or "/tcgp/" in img:
            continue
        if "/xy/" not in img and "/me/" not in img:
            continue
        by_id[c["id"]] = c

    print(f"Found {len(by_id)} physical TCG Mega / Primal cards (/xy/ + /me/).", flush=True)

    grouped: dict[str, list[dict]] = {}
    for c in by_id.values():
        parsed = parse_mega_card(c.get("name") or "")
        if not parsed:
            continue
        dex_id, form_key, en_sp, zh_name, ptype, pop_tier, is_primal = parsed
        grouped.setdefault(form_key, []).append({
            "card": c,
            "dexId": dex_id,
            "formKey": form_key,
            "enSpecies": en_sp,
            "zhName": zh_name,
            "primaryType": ptype,
            "popTier": pop_tier,
            "isPrimal": is_primal,
            "isXY": "/xy/" in (c.get("image") or ""),
            "isFullArt": is_full_art_card(c),
            "localNum": parse_local_num(c.get("localId") or ""),
        })

    curated = []
    for form_key, entries in sorted(grouped.items(), key=lambda kv: (kv[1][0]["dexId"], kv[0])):
        def reg_score(e):
            cid = e["card"]["id"]
            s = 0 if e["isFullArt"] else 45
            if e["isXY"]:
                s += 25  # Classic XY Mega art for primary Mega card
            if cid.startswith("xyp-"):
                s -= 8
            return (s, -e["localNum"] if not e["isFullArt"] else e["localNum"])

        def fa_score(e):
            cid = e["card"]["id"]
            s = 60 if e["isFullArt"] else 0
            # Ancient Origins Shiny Gold Mega Rayquaza / Primal Groudon / Primal Kyogre
            if cid in ("xy7-96", "xy7-97", "xy7-98"):
                s += 120
            if cid in ("xy2-107", "xy2-108", "xy2-109"):
                s += 80
            if e["isXY"]:
                s += 15
            return (s, e["localNum"])

        best_reg = sorted(entries, key=reg_score, reverse=True)[0]
        best_fa = sorted(entries, key=fa_score, reverse=True)[0]

        curated.append({
            "dexId": best_reg["dexId"],
            "formKey": form_key,
            "enSpecies": best_reg["enSpecies"],
            "zhName": best_reg["zhName"],
            "primaryType": best_reg["primaryType"],
            "popTier": best_reg["popTier"],
            "isPrimal": best_reg["isPrimal"],
            "tcgCardId": best_reg["card"]["id"],
            "tcgCardName": best_reg["card"]["name"],
            "image": best_reg["card"]["image"],
            "fullArtCardId": best_fa["card"]["id"],
            "fullArtImage": best_fa["card"]["image"],
            "hasDistinctFullArt": best_fa["card"]["id"] != best_reg["card"]["id"],
            "variantCount": len(entries),
        })

    print(f"Curated {len(curated)} unique Mega / Primal Pokémon forms!", flush=True)
    return curated


def main():
    t0 = time.time()
    print("Fetching 72 Kalos (Gen 6 X/Y) Pokémon (#650 ~ #721) from TCGdex...", flush=True)
    kalos_results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        futs = {pool.submit(process_kalos_pokemon, dex_id): dex_id for dex_id in range(650, 722)}
        done = 0
        for f in concurrent.futures.as_completed(futs):
            kalos_results.append(f.result())
            done += 1
            if done % 18 == 0 or done == 72:
                print(f"  Kalos Progress: {done}/72 ({time.time() - t0:.1f}s)", flush=True)

    kalos_results.sort(key=lambda x: x["dexId"])
    active_kalos = [r for r in kalos_results if not r["deferred"]]
    deferred_kalos = [r for r in kalos_results if r["deferred"]]

    mega_pokemon = build_mega_catalog()

    payload = {
        "source": "https://api.tcgdex.net/v2/en/",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "kalosCount": len(active_kalos),
        "kalosDeferredCount": len(deferred_kalos),
        "megaCount": len(mega_pokemon),
        "deferred": deferred_kalos,
        "kalosPokemon": active_kalos,
        "megaPokemon": mega_pokemon,
    }

    out_path = OUT_DIR / "tcgdex_xy_pool.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSaved {out_path} in {time.time() - t0:.1f}s", flush=True)
    print(f"Kalos Active: {len(active_kalos)}/72 | Deferred: {len(deferred_kalos)} | Mega Forms: {len(mega_pokemon)}", flush=True)
    if deferred_kalos:
        print("Deferred Kalos:", deferred_kalos, flush=True)


if __name__ == "__main__":
    main()
