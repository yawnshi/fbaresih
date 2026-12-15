"""Generate crisp supersampled PNG icons for FB Profile Cleaner Chrome Extension.

Uses pure geometric Pillow drawing (no system font dependencies) at 4x scale
and downsamples with LANCZOS for clean anti-aliased edges at 16/32/48/128px.
"""

from pathlib import Path
from PIL import Image, ImageDraw

SIZES = (16, 32, 48, 128)
SUPERSAMPLE = 4

ROOT_DIR = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT_DIR / "icons"


def lerp_channel(a: int, b: int, t: float) -> int:
    return int(round(a + (b - a) * t))


def create_gradient_bg(px: int) -> Image.Image:
    """Create a diagonal Facebook-blue to clean-teal RGBA gradient image."""
    img = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    pixels = img.load()
    # #1d4ed8 -> #0d9488
    c0 = (29, 78, 216)
    c1 = (13, 148, 136)
    denom = max(1, (px - 1) * 2)
    for y in range(px):
        for x in range(px):
            t = (x + y) / denom
            r = lerp_channel(c0[0], c1[0], t)
            g = lerp_channel(c0[1], c1[1], t)
            b = lerp_channel(c0[2], c1[2], t)
            pixels[x, y] = (r, g, b, 255)
    return img


def draw_rounded_bar(
    draw: ImageDraw.ImageDraw,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    color: tuple[int, int, int, int],
) -> None:
    """Draw a horizontal pill bar."""
    radius = max(1, int(round((y1 - y0) / 2.0)))
    draw.rounded_rectangle([x0, y0, x1, y1], radius=radius, fill=color)


def draw_sparkle(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    outer_r: float,
    inner_r: float,
    color: tuple[int, int, int, int],
) -> None:
    """Draw a crisp 4-point star sparkle."""
    pts = [
        (cx, cy - outer_r),
        (cx + inner_r, cy - inner_r),
        (cx + outer_r, cy),
        (cx + inner_r, cy + inner_r),
        (cx, cy + outer_r),
        (cx - inner_r, cy + inner_r),
        (cx - outer_r, cy),
        (cx - inner_r, cy - inner_r),
    ]
    draw.polygon(pts, fill=color)


def render_icon(size: int) -> Image.Image:
    px = size * SUPERSAMPLE
    margin = max(1, int(round(px * 0.04)))
    radius = int(round(px * 0.24))

    mask = Image.new("L", (px, px), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle(
        [margin, margin, px - margin - 1, px - margin - 1],
        radius=radius,
        fill=255,
    )

    bg = create_gradient_bg(px)
    canvas = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    canvas.paste(bg, (0, 0), mask)

    draw = ImageDraw.Draw(canvas)

    # Subtle inner border highlight
    border_width = max(2, int(round(px * 0.025)))
    draw.rounded_rectangle(
        [
            margin + border_width // 2,
            margin + border_width // 2,
            px - margin - 1 - border_width // 2,
            px - margin - 1 - border_width // 2,
        ],
        radius=max(1, radius - border_width // 2),
        outline=(186, 230, 253, 85),
        width=border_width,
    )

    white = (248, 250, 252, 255)
    soft_white = (226, 232, 240, 210)
    mint = (110, 231, 183, 255)

    # Three horizontal post-feed bars being swept clean
    bar_h = max(4, px * (0.11 if size <= 16 else 0.095))
    x_left = px * 0.20

    draw_rounded_bar(draw, x_left, px * 0.26, px * 0.72, px * 0.26 + bar_h, white)
    draw_rounded_bar(draw, x_left, px * 0.45, px * 0.58, px * 0.45 + bar_h, soft_white)
    draw_rounded_bar(draw, x_left, px * 0.64, px * 0.46, px * 0.64 + bar_h, (226, 232, 240, 165))

    # Clean sweep sparkle on the lower-right
    draw_sparkle(draw, px * 0.72, px * 0.66, px * 0.16, px * 0.055, mint)
    if size >= 32:
        draw_sparkle(draw, px * 0.78, px * 0.34, px * 0.075, px * 0.026, (186, 230, 253, 240))

    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        out_path = ICONS_DIR / f"icon-{size}.png"
        img = render_icon(size)
        img.save(out_path, format="PNG", optimize=True)
        print(f"Generated {out_path.name} ({img.width}x{img.height})")


if __name__ == "__main__":
    main()
