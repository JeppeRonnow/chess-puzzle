"""
Draws the Puzzly logo: a chunky geometric knight on an electric-violet tile,
with a yellow eye. Writes every icon the app needs into assets/images.

    python scripts/generate-logo.py [--preview out.png]

Geometry lives in a 100x100 box; everything is drawn 4x oversized and
downsampled for clean edges.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

VIOLET = (108, 76, 245)
VIOLET_DEEP = (84, 54, 222)
YELLOW = (247, 201, 72)
WHITE = (255, 255, 255)
INK = (26, 31, 46)

OUT = Path(__file__).resolve().parent.parent / "assets" / "images"
SS = 4  # supersampling

# Knight facing left, in a 100x100 box.
KNIGHT_HEAD = [
    (35, 77),   # front of neck, bottom
    (39, 63),   # throat
    (28, 58),   # under the jaw
    (16, 58),   # chin
    (10, 52),   # muzzle bottom
    (11, 44),   # muzzle front
    (28, 29),   # bridge of the nose
    (36, 20),   # forehead
    (39, 8),    # ear tip
    (49, 17),   # back of ear
    (58, 19),   # crown
    (71, 28),   # mane
    (79, 45),
    (80, 62),
    (73, 77),   # back of neck, bottom
]
# Mane notches, cut into the back of the neck.
MANE_CUTS = [
    [(73.5, 32), (77.5, 40.5), (68, 38)],
    [(79.4, 49), (79.8, 57), (71, 52)],
]
NOSTRIL = (15.5, 49, 2.0)
EYE = (34, 32, 4.2)
BASE = [(25, 77, 81, 86, 4.5), (20, 86, 86, 94, 4.5)]  # x0, y0, x1, y1, radius


def knight(size, offset=(0, 0), scale=1.0, body=WHITE, eye=YELLOW, cut=VIOLET):
    """RGBA layer with the knight; `cut` fills the mane notches and nostril."""
    s = size * SS / 100 * scale
    ox, oy = offset[0] * SS, offset[1] * SS
    img = Image.new("RGBA", (size * SS, size * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pt = lambda p: (ox + p[0] * s, oy + p[1] * s)
    d.polygon([pt(p) for p in KNIGHT_HEAD], fill=body)
    for x0, y0, x1, y1, r in BASE:
        d.rounded_rectangle([pt((x0, y0)), pt((x1, y1))], radius=r * s, fill=body)
    for c in MANE_CUTS:
        d.polygon([pt(p) for p in c], fill=cut)
    cx, cy, r = NOSTRIL
    d.ellipse([pt((cx - r, cy - r)), pt((cx + r, cy + r))], fill=cut)
    cx, cy, r = EYE
    d.ellipse([pt((cx - r, cy - r)), pt((cx + r, cy + r))], fill=eye)
    return img


def tile(size, radius=0.24, gradient=True):
    """The violet rounded tile (radius as a fraction of size; 0 = full square)."""
    big = size * SS
    grad = Image.new("RGBA", (big, big))
    gd = ImageDraw.Draw(grad)
    for y in range(big):
        t = y / big
        col = tuple(round(a + (b - a) * t) for a, b in zip(VIOLET, VIOLET_DEEP)) if gradient else VIOLET
        gd.line([(0, y), (big, y)], fill=col)
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, big - 1, big - 1], radius=radius * big, fill=255)
    out = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    out.paste(grad, (0, 0), mask)
    return out


def mark(size, radius=0.24, knight_scale=0.8):
    """Tile + knight, centered, with a soft shadow under the knight."""
    base = tile(size, radius)
    pad = (1 - knight_scale) * size / 2
    k = knight(size, offset=(pad, pad + size * 0.01), scale=knight_scale, cut=VIOLET)
    shadow = k.split()[3].filter(ImageFilter.GaussianBlur(size * SS * 0.012))
    shadow_layer = Image.new("RGBA", base.size, (40, 20, 120, 0))
    shadow_layer.putalpha(shadow.point(lambda a: a * 0.35))
    base.alpha_composite(shadow_layer, (0, round(size * SS * 0.015)))
    base.alpha_composite(k)
    return base


def down(img, size):
    return img.resize((size, size), Image.LANCZOS)


def main():
    if "--preview" in sys.argv:
        path = sys.argv[sys.argv.index("--preview") + 1]
        sheet = Image.new("RGBA", (760, 300), (244, 241, 234, 255))
        sheet.alpha_composite(down(mark(256), 256), (20, 22))
        sheet.alpha_composite(down(mark(96), 96), (300, 22))
        sheet.alpha_composite(down(mark(40), 40), (300, 140))
        sheet.alpha_composite(down(mark(256, radius=0), 256), (480, 22))
        sheet.save(path)
        return

    down(mark(512), 512).save(OUT / "logo.png")
    # iOS / store icon: full-bleed square, no transparency (iOS rounds it itself).
    down(mark(1024, radius=0), 1024).convert("RGB").save(OUT / "icon.png")
    down(mark(196), 196).save(OUT / "favicon.png")
    # Splash: the tile on the app's beige background (set in app.json).
    down(mark(512), 512).save(OUT / "splash-icon.png")
    # Android adaptive icon: knight inside the 66% safe zone, plus a plain violet background.
    down(knight(1024, offset=(512 * 0.4, 512 * 0.4), scale=0.6, cut=VIOLET), 1024).save(OUT / "android-icon-foreground.png")
    Image.new("RGB", (1024, 1024), VIOLET).save(OUT / "android-icon-background.png")
    down(knight(1024, offset=(512 * 0.4, 512 * 0.4), scale=0.6, body=WHITE, eye=(0, 0, 0, 0), cut=(0, 0, 0, 0)), 1024).save(
        OUT / "android-icon-monochrome.png")
    print("wrote icons to", OUT)


if __name__ == "__main__":
    main()
