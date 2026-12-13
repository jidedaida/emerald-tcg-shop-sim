"""Convert public/holo-cards PNG assets to high-quality WebP + lightweight preview thumbnails."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUB_HOLO = ROOT / "public" / "holo-cards"

def main():
    total_before = 0
    total_after = 0
    for card_dir in sorted(PUB_HOLO.iterdir()):
        assets = card_dir / "assets"
        if not assets.is_dir():
            continue
        # Convert each layer PNG -> WebP
        for name, quality in [
            ("background", 88),
            ("subject", 90),
            ("lineart", 86),
            ("text", 92),
        ]:
            src = assets / f"{name}.png"
            dst = assets / f"{name}.webp"
            if src.exists():
                total_before += src.stat().st_size
                img = Image.open(src)
                img.save(dst, "WEBP", quality=quality, method=6)
                total_after += dst.stat().st_size
                print(f"{card_dir.name}/{name}: {src.stat().st_size/1024:.1f} KB -> {dst.stat().st_size/1024:.1f} KB")

        # Also create a crisp 480x720 flat preview thumbnail for compact CardTile / covers
        bg_p = assets / "background.webp"
        sub_p = assets / "subject.webp"
        txt_p = assets / "text.webp"
        if bg_p.exists() and sub_p.exists() and txt_p.exists():
            comp = Image.open(bg_p).convert("RGBA")
            comp = Image.alpha_composite(comp, Image.open(sub_p).convert("RGBA"))
            comp = Image.alpha_composite(comp, Image.open(txt_p).convert("RGBA"))
            thumb = comp.convert("RGB").resize((480, 720), Image.Resampling.LANCZOS)
            thumb_dst = assets / "preview.webp"
            thumb.save(thumb_dst, "WEBP", quality=84, method=6)
            total_after += thumb_dst.stat().st_size
            print(f"{card_dir.name}/preview.webp: {thumb_dst.stat().st_size/1024:.1f} KB")

        # Remove bulky PNG copies from public/ (originals remain in holo-cards/)
        for png in assets.glob("*.png"):
            png.unlink()

    print(f"Total public/holo-cards: {total_before/1024:.1f} KB -> {total_after/1024:.1f} KB ({(1 - total_after/max(1,total_before))*100:.1f}% reduction)")

if __name__ == "__main__":
    main()
