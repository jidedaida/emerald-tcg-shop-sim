"""
Fast fetcher for Pokémon Emerald National Pokédex (#001 ~ #386) card faces from
TCGdex (https://tcgdex.dev/) + single-shot PokeAPI GraphQL Chinese names.

Any Pokémon without an available TCGdex card image is explicitly recorded in
`deferred` and excluded from active packs (per user requirement: "如果没有暂时搁置").
"""
from __future__ import annotations

import concurrent.futures
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

RR_DEX_IDS = {
    3, 6, 9, 154, 157, 160, 254, 257, 260,
    149, 248, 373, 376,
    144, 145, 146, 150, 151,
    243, 244, 245, 249, 250, 251,
    377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
    25, 65, 94, 121, 130, 143, 196, 197, 212, 229, 230, 282, 289, 306, 330, 350,
}

S_TIER_IDS = {
    6, 25, 94, 133, 150, 151, 196, 197, 249, 250, 251,
    252, 255, 258, 280, 282, 350, 373, 376, 380, 381, 382, 383, 384, 385, 386,
    130, 149, 248, 131, 143, 212, 245, 254, 257, 260, 359, 330,
}
A_TIER_IDS = {
    1, 2, 3, 4, 5, 7, 8, 9, 38, 59, 65, 68, 79, 93, 121, 123, 129, 134, 135, 136,
    144, 145, 146, 152, 154, 155, 157, 158, 160, 172, 175, 181, 195, 208, 214, 229,
    230, 243, 244, 246, 253, 256, 259, 277, 281, 286, 289, 297, 302, 303, 306, 308,
    310, 319, 321, 324, 328, 329, 334, 335, 342, 344, 346, 348, 349, 354, 356, 365,
    371, 372, 374, 375, 377, 378, 379,
}

EM1_SPECIAL_HOENN = {371, 372, 373, 374, 375, 376, 384}
EM2_SWAP_FROM_EARLY_HOENN = {318, 319, 320, 321, 349, 350, 351}


def assign_set(dex_id: int) -> str:
    if (252 <= dex_id <= 351 and dex_id not in EM2_SWAP_FROM_EARLY_HOENN) or dex_id in EM1_SPECIAL_HOENN:
        return "EM1"
    if 252 <= dex_id <= 386:
        return "EM2"
    if 41 <= dex_id <= 91:
        return "EM2"
    if 1 <= dex_id <= 151:
        return "EM3"
    if 170 <= dex_id <= 179:
        return "EM2"
    return "EM4"


def fetch_json(url: str, timeout: int = 8, retries: int = 2, data: bytes | None = None):
    headers = {"User-Agent": "EmeraldTCGSim/1.0"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=data, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == retries - 1:
                return None
            time.sleep(0.35 * (attempt + 1))
    return None


def fetch_all_species_meta() -> dict[int, dict]:
    """Single-shot GraphQL query to PokeAPI for all 386 species' zh-Hans/en names & evolution info."""
    query = """
    {
      pokemon_v2_pokemonspecies(where: {id: {_lte: 386}}, order_by: {id: asc}) {
        id
        evolves_from_species_id
        pokemon_v2_pokemonspeciesnames(where: {language_id: {_in: [4, 9, 12]}}) {
          language_id
          name
        }
      }
    }
    """
    payload = json.dumps({"query": query}).encode("utf-8")
    res = fetch_json("https://beta.pokeapi.co/graphql/v1beta", timeout=15, retries=2, data=payload)
    meta = {}
    if res and "data" in res:
        for sp in res["data"].get("pokemon_v2_pokemonspecies", []):
            names = {n["language_id"]: n["name"] for n in sp.get("pokemon_v2_pokemonspeciesnames", [])}
            zh = names.get(12) or names.get(4)  # 12=zh-Hans, 4=zh-Hant
            en = names.get(9)
            meta[sp["id"]] = {
                "zhName": zh,
                "enName": en,
                "isBasic": sp.get("evolves_from_species_id") is None,
            }
    print(f"Loaded species metadata for {len(meta)}/386 Pokemon via GraphQL.", flush=True)
    return meta


def score_card(card: dict, want_ex: bool) -> int:
    img = card.get("image") or ""
    if not img:
        return -1000
    cid = (card.get("id") or "").lower()
    name = card.get("name") or ""
    s = 0
    if "/sv/" in img: s += 58
    elif "/swsh/" in img: s += 52
    elif "/sm/" in img: s += 42
    elif "/xy/" in img: s += 36
    elif "/ex/" in img: s += 32
    elif "/bw/" in img: s += 26
    elif "/dp/" in img or "/pl/" in img or "/hgss/" in img: s += 22
    else: s += 12

    is_special = bool(re.search(r"\b(ex|EX|GX|V|VMAX|VSTAR|Mega|Tag Team)\b", name))
    if want_ex:
        s += 60 if is_special else -20
    else:
        s += 40 if not is_special else -40

    if "tk-" in cid or "mc" in cid or "fut" in cid:
        s -= 35
    return s


def matches_species(name: str, species: str) -> bool:
    # Allow e.g. trainer prefixes, regional forms and typographic apostrophes.
    def canonical(text):
        return re.sub(r"[.’' -]", "", text.casefold())
    return bool(species) and canonical(species) in canonical(name)


def process_pokemon(dex_id: int, sp_meta: dict, previous: dict):
    en_cards = fetch_json(f"https://api.tcgdex.net/v2/en/cards?dexId=eq:{dex_id}", timeout=8, retries=2)
    if not en_cards or not isinstance(en_cards, list):
        return {"dexId": dex_id, "deferred": True, "reason": "TCGdex empty or unreachable"}

    meta = sp_meta.get(dex_id) or previous
    valid_cards = [
        c for c in en_cards if isinstance(c, dict) and c.get("id")
        and (c.get("image") or "").startswith("https://assets.tcgdex.net/")
        and matches_species(c.get("name") or "", meta.get("enName") or "")
    ]
    if not valid_cards:
        return {"dexId": dex_id, "deferred": True, "reason": "No TCGdex image available"}

    best_normal = sorted(valid_cards, key=lambda c: score_card(c, False), reverse=True)[0]
    best_ex = sorted(valid_cards, key=lambda c: score_card(c, True), reverse=True)[0]

    alt_candidates = [
        c for c in valid_cards
        if c.get("id") != best_normal.get("id") and c.get("id") != best_ex.get("id")
    ]
    alt_candidates.sort(key=lambda c: score_card(c, True), reverse=True)
    best_alt = alt_candidates[0] if alt_candidates else best_ex

    en_name = meta["enName"]
    zh_name = meta.get("zhName") or en_name
    is_basic = meta.get("isBasic", (dex_id % 3 == 1))

    is_rr = previous.get("baseRarity") == "RR" if previous else dex_id in RR_DEX_IDS
    if is_rr:
        base_rarity = "RR"
        primary_card = best_ex
    else:
        primary_card = best_normal
        if dex_id in S_TIER_IDS or dex_id in A_TIER_IDS:
            base_rarity = "C" if is_basic else "R"
        else:
            if is_basic:
                base_rarity = "C"
            else:
                base_rarity = "R" if (dex_id % 5 in (0, 2)) else "U"

    if dex_id in S_TIER_IDS:
        pop_tier = "S"
    elif dex_id in A_TIER_IDS:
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
        # These fields determine template IDs, pack composition and prices in existing saves.
        "setId": previous.get("setId", assign_set(dex_id)),
        "baseRarity": previous.get("baseRarity", base_rarity),
        "popTier": previous.get("popTier", pop_tier),
        "tcgCardId": primary_card["id"],
        "tcgCardName": primary_card["name"],
        "image": primary_card["image"],
        "altImage": best_alt["image"] if best_alt else primary_card["image"],
        "exImage": best_ex["image"] if best_ex else primary_card["image"],
        "cardCountInTcgdex": len(valid_cards),
    }


def main():
    t0 = time.time()
    out_path = OUT_DIR / "tcgdex_pool.json"
    previous = {}
    if out_path.exists():
        pool = json.loads(out_path.read_text(encoding="utf-8"))
        previous = {p["dexId"]: p for p in pool["pokemon"]}
    sp_meta = fetch_all_species_meta()
    print("Fetching TCGdex cards for #001 ~ #386...", flush=True)

    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        futs = {pool.submit(process_pokemon, i, sp_meta, previous.get(i, {})): i for i in range(1, 387)}
        done = 0
        for f in concurrent.futures.as_completed(futs):
            results.append(f.result())
            done += 1
            if done % 64 == 0 or done == 386:
                print(f"  Progress: {done}/386 ({time.time() - t0:.1f}s)", flush=True)

    results.sort(key=lambda x: x["dexId"])
    active = [r for r in results if not r["deferred"]]
    deferred = [r for r in results if r["deferred"]]

    by_set = {}
    by_rarity = {}
    for p in active:
        by_set[p["setId"]] = by_set.get(p["setId"], 0) + 1
        by_rarity[p["baseRarity"]] = by_rarity.get(p["baseRarity"], 0) + 1

    payload = {
        "source": "https://tcgdex.dev/",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "totalDexTarget": 386,
        "activeCount": len(active),
        "deferredCount": len(deferred),
        "bySet": by_set,
        "byBaseRarity": by_rarity,
        "deferred": deferred,
        "pokemon": active,
    }

    missing = [d["dexId"] for d in deferred if d["dexId"] in previous]
    if missing:
        raise RuntimeError(f"Refusing to remove existing species: {missing}; retry the fetch")
    tmp = out_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(out_path)
    print(f"\nSaved {out_path} in {time.time() - t0:.1f}s", flush=True)
    print(f"Active: {len(active)} / 386 | Deferred: {len(deferred)}", flush=True)
    print("By Set:", by_set, flush=True)
    print("By Base Rarity:", by_rarity, flush=True)
    if deferred:
        print("Deferred:", [(d["dexId"], d["reason"]) for d in deferred[:15]], flush=True)


if __name__ == "__main__":
    main()
