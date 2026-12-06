"""One-off: turn Lukas's raw face cut-outs into the game's face PNGs (PROJECT.md §5.3).

    python scripts/process-faces.py ["Lukas Faces"] [src/assets/faces/real]

Reads every <name>.png in the input folder (transparent, head-only cut-outs of any size)
and writes a 512 × 512 transparent PNG per face with the same scale and head position in
all of them:

1. Trim to the alpha bounding box.
2. Scale so every head has the same visible area (sqrt of the opaque pixel count), so
   an open jaw or a tilted head doesn't shrink the face the way "same height" would.
3. Place it centred horizontally (on the alpha bounding box) with the top of the head
   TOP_MARGIN px from the top.
4. Save as a 255-colour palette PNG (median cut, dithered) plus one fully transparent
   index for alpha < 128. Looks the same as full RGBA at this size and is ~2.5x smaller
   (~80 KB). The hard cut-out edge is covered by the sticker outline the game bakes on.

Needs Python 3 with Pillow. Not part of the build or the npm dependencies: the processed
PNGs are committed, and the raw photos (Lukas Faces/) stay out of git.
"""

import sys
from pathlib import Path

from PIL import Image

SIZE = 512
TOP_MARGIN = 14
# Side of the square with the same area as the opaque head. 335 px leaves every head
# (about 2:3, so ~320 wide and ~480 tall) inside the 512 box with room to spare.
HEAD_SIDE = 335


def process(src: Path, dst: Path) -> str:
    im = Image.open(src).convert("RGBA")
    alpha = im.getchannel("A")
    bbox = alpha.getbbox()
    if not bbox:
        return f"{src.name}: empty, skipped"
    im = im.crop(bbox)
    alpha = im.getchannel("A")
    opaque = sum(alpha.histogram()[128:])
    scale = HEAD_SIDE / (opaque**0.5)
    w = max(1, round(im.width * scale))
    h = max(1, round(im.height * scale))
    if h > SIZE - TOP_MARGIN - 4 or w > SIZE - 8:
        # Very tall or wide cut-out: fit it instead.
        fit = min((SIZE - TOP_MARGIN - 4) / im.height, (SIZE - 8) / im.width)
        w, h = round(im.width * fit), round(im.height * fit)
    # Resize premultiplied so the transparent edge doesn't pick up dark fringes.
    small = im.convert("RGBa").resize((w, h), Image.Resampling.LANCZOS).convert("RGBA")
    out = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    out.paste(small, ((SIZE - w) // 2, TOP_MARGIN), small)
    alpha = out.getchannel("A")
    rgb = Image.new("RGB", out.size, (0, 0, 0))
    rgb.paste(out, (0, 0), out)
    q = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    clear = alpha.point(lambda a: 255 if a < 128 else 0).convert("1")
    q.paste(255, (0, 0), clear)
    q.putpalette(q.getpalette()[: 255 * 3] + [0, 0, 0])
    dst.parent.mkdir(parents=True, exist_ok=True)
    q.save(dst, optimize=True, transparency=255)
    return f"{src.name}: {im.width}x{im.height} -> {w}x{h}, {dst.stat().st_size // 1024} KB"


def main() -> None:
    src_dir = Path(sys.argv[1] if len(sys.argv) > 1 else "Lukas Faces")
    dst_dir = Path(sys.argv[2] if len(sys.argv) > 2 else "src/assets/faces/real")
    files = sorted(src_dir.glob("*.png"))
    if not files:
        sys.exit(f"No PNGs in {src_dir}")
    for f in files:
        print(process(f, dst_dir / f.name.lower()))


if __name__ == "__main__":
    main()
