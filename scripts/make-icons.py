"""Final app icons (PROJECT.md §10, §12 M8): Little Lukas with Lukas's real face.

    python scripts/make-icons.py      (or: npm run icons)

Reads src/assets/faces/real/happy.png and writes public/icons/icon-180.png, icon-192.png,
icon-512.png and icon-maskable-512.png. The look matches the game: the photo head with a
white sticker outline, a soft shadow and pink cheeks, on a round shirt body, on the Soft Sky
pastel background. The head fills most of the icon so it reads at Home Screen size.

Everything is drawn once at 1024 px and scaled down (Lanczos), so edges stay smooth.
The icons are opaque (iOS fills transparent icon pixels with black). The maskable one keeps
the whole figure inside the 80% safe circle.

Needs Python 3 with Pillow (like scripts/process-faces.py). Not part of the build: the PNGs
are committed. Re-run only if the face or the design changes.
"""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
FACE = ROOT / "src" / "assets" / "faces" / "real" / "happy.png"
OUT = ROOT / "public" / "icons"
S = 1024  # master size

SKY_TOP = (207, 232, 255)  # #CFE8FF
SKY_BOTTOM = (253, 225, 238)  # #FDE1EE
SHIRT = (62, 123, 250)  # #3E7BFA, Blueberry (the tutorial's drink colour)
INK = (74, 58, 80)  # #4A3A50, his outline colour in the game
BLUSH = (255, 111, 160)  # #FF6FA0

# Where the face sits in its 512 image (src/data/faces.ts FACE_ANCHORS).
CHEEK_Y, CHEEK_DX, CHEEK_R = 0.64, 0.19, 0.075


def background() -> Image.Image:
    bg = Image.new("RGB", (S, S))
    px = bg.load()
    for y in range(S):
        t = y / (S - 1)
        c = tuple(round(a + (b - a) * t) for a, b in zip(SKY_TOP, SKY_BOTTOM))
        for x in range(S):
            px[x, y] = c
    # A soft white glow behind his head so the face pops.
    glow = Image.new("L", (S, S), 0)
    ImageDraw.Draw(glow).ellipse((S * 0.14, S * 0.02, S * 0.86, S * 0.74), fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.08))
    return Image.composite(Image.new("RGB", (S, S), (255, 255, 255)), bg, glow)


def figure(scale: float, cy: float) -> Image.Image:
    """Little Lukas on a transparent S×S layer. Design units are 0..1 of the square;
    `scale` shrinks the figure about its centre, `cy` moves that centre (fraction of S)."""

    def P(u: float, v: float) -> tuple[float, float]:
        return (S * (0.5 + (u - 0.5) * scale), S * (cy + (v - 0.5) * scale))

    def L(d: float) -> float:
        return S * d * scale

    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # --- round shirt body (drawn past the bottom edge) ---
    body = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(body)
    x0, y0 = P(0.5 - 0.37, 0.665)
    x1, y1 = P(0.5 + 0.37, 0.665 + 0.66)
    ink = L(0.014)
    d.ellipse((x0 - ink, y0 - ink, x1 + ink, y1 + ink), fill=INK + (255,))
    d.ellipse((x0, y0, x1, y1), fill=SHIRT + (255,))
    # A soft highlight on the tummy.
    hl = Image.new("L", (S, S), 0)
    hx, hy = P(0.37, 0.81)
    ImageDraw.Draw(hl).ellipse((hx - L(0.09), hy - L(0.05), hx + L(0.09), hy + L(0.05)), fill=90)
    hl = hl.filter(ImageFilter.GaussianBlur(L(0.02)))
    body = Image.composite(Image.new("RGBA", (S, S), (255, 255, 255, 255)), body, ImageChops.multiply(hl, body.getchannel("A")))
    layer = Image.alpha_composite(layer, body)

    # --- the photo head: sticker outline + shadow + face + blush ---
    face = Image.open(FACE).convert("RGBA")
    fw = round(L(0.69))  # the 512 image's size on the icon: head ≈ 64% of the icon tall
    face = face.resize((fw, fw), Image.LANCZOS)
    fx, fy = P(0.5, 0.0)
    fx, fy = round(fx - fw / 2), round(fy + L(0.355) - fw / 2)

    # Blush on the cheeks (soft radial spots), only where the face is.
    blush = Image.new("L", (fw, fw), 0)
    bd = ImageDraw.Draw(blush)
    for side in (-1, 1):
        cx, cyy, r = fw * (0.5 + side * CHEEK_DX), fw * CHEEK_Y, fw * CHEEK_R * 1.3
        bd.ellipse((cx - r, cyy - r * 0.8, cx + r, cyy + r * 0.8), fill=60)
    blush = blush.filter(ImageFilter.GaussianBlur(fw * 0.03))
    blush = ImageChops.multiply(blush, face.getchannel("A"))
    pink = Image.new("RGBA", (fw, fw), BLUSH + (255,))
    pink.putalpha(blush)
    face = Image.alpha_composite(face, pink)

    alpha = face.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    pad = round(fw * 0.08)
    big = Image.new("L", (fw + 2 * pad, fw + 2 * pad), 0)
    big.paste(alpha, (pad, pad))
    # White sticker outline: grow the silhouette by ~4.5% of the face image (as in the game).
    grow = max(3, round(fw * 0.045))
    sticker = big
    while grow > 0:
        step = min(grow, 12)
        sticker = sticker.filter(ImageFilter.MaxFilter(step * 2 + 1))
        grow -= step
    sticker = sticker.filter(ImageFilter.GaussianBlur(1.2))
    # Soft drop shadow under the sticker.
    shadow = sticker.filter(ImageFilter.GaussianBlur(fw * 0.025)).point(lambda a: round(a * 0.3))
    sh = Image.new("RGBA", sticker.size, (58, 46, 63, 255))
    sh.putalpha(shadow)
    layer.alpha_composite(sh, (fx - pad, fy - pad + round(fw * 0.02)))
    white = Image.new("RGBA", sticker.size, (255, 255, 255, 255))
    white.putalpha(sticker)
    layer.alpha_composite(white, (fx - pad, fy - pad))
    layer.alpha_composite(face, (fx, fy))
    return layer


def render(scale: float, cy: float) -> Image.Image:
    img = background().convert("RGBA")
    img.alpha_composite(figure(scale, cy))
    return img.convert("RGB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    full = render(1.0, 0.5)
    # Maskable: the whole figure (head and shoulders) inside the central 80% circle.
    mask = render(0.74, 0.535)
    for name, img, size in (
        ("icon-180.png", full, 180),
        ("icon-192.png", full, 192),
        ("icon-512.png", full, 512),
        ("icon-maskable-512.png", mask, 512),
    ):
        img.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    main()
