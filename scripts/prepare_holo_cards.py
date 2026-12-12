"""
Prepare genuine 4-layer Holo Card Studio assets (background.png, subject.png,
lineart.png, text.png + card-config.json) for our flagship Emerald SAR/UR cards:
  1. rayquaza-sar  (裂空座 ex · SAR)
  2. metagross-sar (巨金怪 ex · SAR)
  3. rayquaza-ur   (裂空座 ex · UR 黑金秘稀)

Uses border-seeded flood-fill + anti-aliased alpha matte so interior white/silver
details (claws, Metagross silver X-cross) stay 100% opaque while exterior white
becomes cleanly transparent.
"""
import collections
import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ARTIFACT_DIR = Path(r"C:\Users\Oscar\.gemini\antigravity\brain\822df7b8-af8d-454a-8200-e439737eaa96")
SKILL_TYPO = Path(r"C:\Users\Oscar\.gemini\config\skills\holo-card-studio\scripts\holographic\generate_typography.py")

RAY_BG_SRC = ARTIFACT_DIR / "background_1797092171047.jpg"
RAY_SUB_SRC = ARTIFACT_DIR / "rayquaza_ukiyoe_foreground_1797092317338.jpg"
META_SUB_SRC = ARTIFACT_DIR / "metagross_subject_raw_1797092188291.jpg"

TARGET_W, TARGET_H = 1024, 1536


def remove_white_backdrop(img: Image.Image, pad_scale: float = 1.0, bg_thresh: int = 236, hole_min_area: int = 250) -> Image.Image:
    """
    Flood-fill from outer border pixels to cleanly separate pure-white exterior
    from interior white/silver highlights (claws, metallic X).
    Then apply gentle edge anti-aliasing and white-halo decontamination.
    """
    rgba = img.convert("RGBA")
    if pad_scale < 1.0:
        # Shrink slightly onto white canvas so subject has extra tilt margin
        nw, nh = int(TARGET_W * pad_scale), int(TARGET_H * pad_scale)
        resized = rgba.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (TARGET_W, TARGET_H), (255, 255, 255, 255))
        canvas.paste(resized, ((TARGET_W - nw) // 2, (TARGET_H - nh) // 2))
        rgba = canvas
    else:
        rgba = rgba.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)

    w, h = rgba.size
    pix = rgba.load()

    def is_whiteish(r, g, b, thresh):
        return r >= thresh and g >= thresh and b >= thresh and (max(r, g, b) - min(r, g, b)) <= 22

    # BFS flood fill from all 4 borders
    visited = bytearray(w * h)
    q = collections.deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = pix[x, y]
            if is_whiteish(r, g, b, bg_thresh):
                visited[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx]:
                r, g, b, _ = pix[x, y]
                if is_whiteish(r, g, b, bg_thresh):
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, _ = pix[nx, ny]
                    if is_whiteish(r, g, b, bg_thresh):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Also remove large interior pure-white pockets enclosed by coils/limbs/ribbons
    # (Rayquaza's claws & Metagross's silver X have shading/tint and stay untouched!)
    pure_visited = bytearray(w * h)
    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if visited[idx] or pure_visited[idx]:
                continue
            r, g, b, _ = pix[x, y]
            if r >= 244 and g >= 244 and b >= 244 and (max(r, g, b) - min(r, g, b)) <= 10:
                # Flood fill this interior white component
                comp = []
                cq = collections.deque([(x, y)])
                pure_visited[idx] = 1
                while cq:
                    cx, cy = cq.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if not visited[nidx] and not pure_visited[nidx]:
                                nr, ng, nb, _ = pix[nx, ny]
                                if nr >= 238 and ng >= 238 and nb >= 238 and (max(nr, ng, nb) - min(nr, ng, nb)) <= 16:
                                    pure_visited[nidx] = 1
                                    cq.append((nx, ny))
                # Only punch out genuinely large background pockets (> hole_min_area px)
                if len(comp) > hole_min_area:
                    for cx, cy in comp:
                        visited[cy * w + cx] = 1

    # Build initial alpha mask (0 for exterior & enclosed white pockets, 255 for subject)
    alpha_mask = Image.new("L", (w, h), 255)
    am = alpha_mask.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            if visited[row + x]:
                am[x, y] = 0

    # Soften 1-2px edge pixels that are near-white bordering transparent exterior
    # to eliminate white JPEG halos around dark sumi-e outlines
    for _ in range(2):
        to_fade = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                if am[x, y] > 0:
                    # Check if adjacent to exterior
                    if am[x - 1, y] == 0 or am[x + 1, y] == 0 or am[x, y - 1] == 0 or am[x, y + 1] == 0:
                        r, g, b, _ = pix[x, y]
                        lum = 0.299 * r + 0.587 * g + 0.114 * b
                        sat = max(r, g, b) - min(r, g, b)
                        if lum > 205 and sat < 28:
                            to_fade.append((x, y, 0))
                        elif lum > 160 and sat < 35:
                            # Semi-transparent + darken slightly to prevent white fringe
                            new_a = int(max(0, min(255, (235 - lum) * 3.0)))
                            to_fade.append((x, y, new_a))
        for x, y, na in to_fade:
            am[x, y] = na

    # Slight 0.6px Gaussian blur on alpha for smooth edges, then apply
    alpha_smooth = alpha_mask.filter(ImageFilter.GaussianBlur(radius=0.6))
    rgba.putalpha(alpha_smooth)
    return rgba


def extract_lineart(subject_rgba: Image.Image) -> Image.Image:
    """
    Extract pixel-registered dark sumi-e contours on pure white background.
    holo-card-studio shader reads dark pixels (r < 0.25) as glowing linework!
    """
    w, h = subject_rgba.size
    rgb = subject_rgba.convert("RGB")
    alpha = subject_rgba.split()[3]
    gray = ImageOps.grayscale(rgb)

    # Combine dark ink pixels + high-contrast edge detection
    edges = gray.filter(ImageFilter.FIND_EDGES)
    edges_inv = ImageOps.invert(edges)

    out = Image.new("RGB", (w, h), (255, 255, 255))
    gp = gray.load()
    ep = edges_inv.load()
    ap = alpha.load()
    op = out.load()

    for y in range(h):
        for x in range(w):
            if ap[x, y] < 40:
                continue
            g = gp[x, y]
            e = ep[x, y]
            # Dark sumi-e outlines have low luminance (g < 75)
            if g < 78:
                val = int(max(0, min(255, (g / 78.0) * 65)))
                op[x, y] = (val, val, val)
            elif e < 140 and g < 130:
                val = int(min(255, 70 + (e / 140.0) * 140))
                op[x, y] = (val, val, val)
    return out


def make_metagross_background(ray_bg: Image.Image) -> Image.Image:
    """
    Craft a painterly Prussian-blue & copper-gold volcanic twilight sky/clouds
    background for Metagross strictly from the pillar-free left & right ukiyo-e
    cloud/starry-sky margins with smooth horizontal crossfade.
    """
    bg = ray_bg.convert("RGB").resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
    # Left pillar-free margin: x=0..325, Right pillar-free margin: x=685..1024
    left_clean = bg.crop((0, 0, 325, TARGET_H)).resize((600, TARGET_H), Image.Resampling.LANCZOS)
    right_clean = bg.crop((685, 0, TARGET_W, TARGET_H)).resize((600, TARGET_H), Image.Resampling.LANCZOS)

    canvas = Image.new("RGB", (TARGET_W, TARGET_H))
    canvas.paste(left_clean, (0, 0))
    # Crossfade right_clean across center overlap (x = 424..600) so seam is invisible
    mask_r = Image.new("L", (600, TARGET_H), 255)
    mr = mask_r.load()
    for x in range(180):
        a = int(255 * (x / 180.0))
        for y in range(TARGET_H):
            mr[x, y] = a
    canvas.paste(right_clean, (TARGET_W - 600, 0), mask_r)

    # Shift palette from Emerald-Gold to Prussian Cobalt-Steel + Copper Meteor twilight
    r, g, b = canvas.split()
    new_r = r.point(lambda v: int(min(255, v * 0.80 + 10)))
    new_g = g.point(lambda v: int(min(255, v * 0.78 + 8)))
    new_b = b.point(lambda v: int(min(255, v * 1.32 + 22)))
    graded = Image.merge("RGB", (new_r, new_g, new_b))
    graded = ImageEnhance.Contrast(graded).enhance(1.16)

    # Darken upper 18% & lower 18% gently for crisp gold typography legibility
    vignette = Image.new("RGBA", (TARGET_W, TARGET_H), (0, 0, 0, 0))
    vp = vignette.load()
    for y in range(TARGET_H):
        a = 0
        if y < 290:
            a = int(120 * (1.0 - y / 290.0) ** 1.3)
        elif y > TARGET_H - 290:
            a = int(145 * ((y - (TARGET_H - 290)) / 290.0) ** 1.3)
        if a > 0:
            for x in range(TARGET_W):
                vp[x, y] = (8, 14, 28, a)
    final = Image.alpha_composite(graded.convert("RGBA"), vignette).convert("RGB")
    return final


def make_black_gold_edition(bg_rgb: Image.Image, sub_rgba: Image.Image):
    """Create a luxurious Black-Gold UR (Ultra Rare) mineral-gold edition."""
    # Background: obsidian charcoal with burnished gold highlights
    bg_g = ImageOps.grayscale(bg_rgb)
    bg_gold = ImageOps.colorize(bg_g, black="#07080d", mid="#2f2410", white="#f5cc6a")
    bg_gold = ImageEnhance.Contrast(bg_gold).enhance(1.22)

    # Subject: deep obsidian ink + gleaming gold leaf relief
    sub_rgb = sub_rgba.convert("RGB")
    sub_a = sub_rgba.split()[3]
    sub_g = ImageOps.grayscale(sub_rgb)
    sub_gold = ImageOps.colorize(sub_g, black="#100d07", mid="#b98a2f", white="#fff0b5")
    sub_gold = ImageEnhance.Contrast(sub_gold).enhance(1.18)
    sub_gold_rgba = sub_gold.convert("RGBA")
    sub_gold_rgba.putalpha(sub_a)
    return bg_gold, sub_gold_rgba


def build_card(slug: str, bg: Image.Image, sub: Image.Image, lineart: Image.Image, cfg: dict):
    for base_dir in (ROOT / "holo-cards" / slug, ROOT / "public" / "holo-cards" / slug):
        assets = base_dir / "assets"
        assets.mkdir(parents=True, exist_ok=True)
        bg.save(assets / "background.png")
        sub.save(assets / "subject.png")
        lineart.save(assets / "lineart.png")
        (base_dir / "card-config.json").write_text(
            json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        # Generate authentic holo-card-studio typography layer
        subprocess.run([sys.executable, str(SKILL_TYPO), str(base_dir)], check=True)

    # Also save a flat composite preview in holo-cards/<slug>/preview.png for visual inspection
    proj = ROOT / "holo-cards" / slug
    comp = bg.convert("RGBA")
    comp = Image.alpha_composite(comp, sub)
    txt = Image.open(proj / "assets" / "text.png").convert("RGBA")
    comp = Image.alpha_composite(comp, txt)
    comp.convert("RGB").save(proj / "preview.png")
    print(f"Built holo card: {slug} -> {proj / 'preview.png'}")


def main():
    ray_bg = Image.open(RAY_BG_SRC).convert("RGB").resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
    ray_sub = remove_white_backdrop(Image.open(RAY_SUB_SRC), pad_scale=0.96, bg_thresh=235)
    ray_line = extract_lineart(ray_sub)

    build_card(
        "rayquaza-sar",
        ray_bg,
        ray_sub,
        ray_line,
        {
            "mode": "holographic",
            "title": "裂空座 ex",
            "subtitle": "EM1 · SAR 特别插画稀有",
            "technique": "画龙点睛",
            "tagline": "降临天空之柱 · 撕裂臭氧云海",
            "edition": "139 / 114 · SAR",
            "collection": "丰缘启程 · 绿宝石全息典藏",
            "description": "全彩浮世绘与水墨动漫勾勒的多层镭射收藏卡。",
            "parameters": {
                "subjectScale": 1.05,
                "subjectDepth": 0.42,
                "backgroundDepth": -0.26,
                "foil": 1.0,
                "particles": 1.0,
                "glow": 0.90,
            },
            "safeArea": {"scale": 1.02, "offset": [-0.01, -0.01]},
        },
    )

    meta_bg = make_metagross_background(ray_bg)
    meta_sub = remove_white_backdrop(Image.open(META_SUB_SRC), pad_scale=0.90, bg_thresh=234, hole_min_area=1800)
    meta_line = extract_lineart(meta_sub)

    build_card(
        "metagross-sar",
        meta_bg,
        meta_sub,
        meta_line,
        {
            "mode": "holographic",
            "title": "巨金怪 ex",
            "subtitle": "EM1 · SAR 特别插画稀有",
            "technique": "彗星拳",
            "tagline": "流星瀑布铁壁 · 冠军大吾王牌",
            "edition": "140 / 114 · SAR",
            "collection": "丰缘启程 · 绿宝石全息典藏",
            "description": "全彩浮世绘与水墨动漫勾勒的多层镭射收藏卡。",
            "parameters": {
                "subjectScale": 1.04,
                "subjectDepth": 0.44,
                "backgroundDepth": -0.24,
                "foil": 1.0,
                "particles": 1.0,
                "glow": 0.88,
            },
            "safeArea": {"scale": 1.02, "offset": [-0.01, -0.01]},
        },
    )

    ur_bg, ur_sub = make_black_gold_edition(ray_bg, ray_sub)
    build_card(
        "rayquaza-ur",
        ur_bg,
        ur_sub,
        ray_line,
        {
            "mode": "holographic",
            "title": "裂空座 ex",
            "subtitle": "EM1 · UR 黑金极度稀有",
            "technique": "苍穹霸主",
            "tagline": "黑金浮雕秘稀 · 绿宝石镇店神卡",
            "edition": "145 / 114 · UR",
            "collection": "丰缘启程 · 黑金殿堂秘稀",
            "description": "黑金矿物浮世绘与水墨勾勒的多层镭射秘稀卡。",
            "parameters": {
                "subjectScale": 1.05,
                "subjectDepth": 0.45,
                "backgroundDepth": -0.28,
                "foil": 1.0,
                "particles": 1.0,
                "glow": 0.95,
            },
            "safeArea": {"scale": 1.02, "offset": [-0.01, -0.01]},
        },
    )


if __name__ == "__main__":
    main()
