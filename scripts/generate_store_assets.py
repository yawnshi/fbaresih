"""Generate crisp Chrome Web Store graphics for FBaresih — Post Cleaner for Facebook.

Outputs opaque RGB PNGs with exact CWS dimensions:
  - store-assets/promo-tile-440x280.png (440x280)
  - store-assets/screenshot-1-hud.png (1280x800)
  - store-assets/screenshot-2-popup-options.png (1280x800)
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT_DIR / "icons"
OUT_DIR = ROOT_DIR / "store-assets"


def load_font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    candidates = (
        [
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "/System/Library/Fonts/SFNS.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        if bold
        else [
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/System/Library/Fonts/SFNS.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    )
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                pass
    return ImageFont.load_default()


def load_mono(size: int) -> ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/consola.ttf",
        "C:/Windows/Fonts/cour.ttf",
        "/System/Library/Fonts/Menlo.ttc",
        "/System/Library/Fonts/Supplemental/Courier New.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                pass
    return ImageFont.load_default()


def make_gradient(width: int, height: int, c0: tuple[int, int, int], c1: tuple[int, int, int]) -> Image.Image:
    img = Image.new("RGB", (width, height), c0)
    px = img.load()
    denom = max(1, width + height - 2)
    for y in range(height):
        for x in range(width):
            t = (x + y) / denom
            px[x, y] = (
                int(round(c0[0] + (c1[0] - c0[0]) * t)),
                int(round(c0[1] + (c1[1] - c0[1]) * t)),
                int(round(c0[2] + (c1[2] - c0[2]) * t)),
            )
    return img


def draw_pill(
    draw: ImageDraw.ImageDraw,
    xy: tuple[int, int],
    text: str,
    font: ImageFont.ImageFont,
    bg: tuple[int, int, int],
    fg: tuple[int, int, int],
    border: tuple[int, int, int] | None = None,
    pad_x: int = 12,
    pad_y: int = 5,
) -> int:
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x0, y0 = xy
    x1 = x0 + tw + pad_x * 2
    y1 = y0 + th + pad_y * 2
    draw.rounded_rectangle([x0, y0, x1, y1], radius=(y1 - y0) // 2, fill=bg, outline=border, width=1)
    draw.text((x0 + pad_x, y0 + pad_y - 1), text, font=font, fill=fg)
    return x1


def paste_icon(canvas: Image.Image, size: int, pos: tuple[int, int]) -> None:
    icon_path = ICONS_DIR / "icon-128.png"
    icon = Image.open(icon_path).convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    canvas.paste(icon, pos, icon)


def generate_promo_tile() -> None:
    w, h = 440, 280
    img = make_gradient(w, h, (11, 17, 32), (17, 56, 78))
    draw = ImageDraw.Draw(img)

    # Subtle accent card glow
    draw.rounded_rectangle([18, 18, w - 18, h - 18], radius=18, fill=(15, 23, 42), outline=(45, 78, 118), width=2)
    paste_icon(img, 64, (40, 44))

    f_title = load_font(30, bold=True)
    f_sub = load_font(15, bold=False)
    f_pill = load_font(12, bold=True)

    draw.text((120, 46), "FBaresih", font=f_title, fill=(248, 250, 252))
    draw.text((120, 84), "Post Cleaner for Facebook", font=f_sub, fill=(148, 163, 184))

    draw.text(
        (40, 134),
        "Bulk-clean or sweep profile posts safely",
        font=load_font(14, bold=True),
        fill=(226, 232, 240),
    )
    draw.text(
        (40, 156),
        "with Dry Run previews & Keep Post toggles.",
        font=load_font(14, bold=False),
        fill=(148, 163, 184),
    )

    x = 40
    x = draw_pill(draw, (x, 204), "Dry Run Safe", f_pill, (78, 42, 12), (252, 211, 77), (180, 110, 24)) + 8
    x = draw_pill(draw, (x, 204), "Keep Posts", f_pill, (6, 78, 59), (110, 231, 183), (16, 185, 129)) + 8
    draw_pill(draw, (x, 204), "EN + ID", f_pill, (30, 58, 138), (191, 219, 254), (59, 130, 246))

    out = OUT_DIR / "promo-tile-440x280.png"
    img.save(out, format="PNG", optimize=True)
    print(f"Generated {out.name} ({img.width}x{img.height})")


def generate_screenshot_hud() -> None:
    w, h = 1280, 800
    img = make_gradient(w, h, (9, 13, 24), (15, 23, 42))
    draw = ImageDraw.Draw(img)

    f_h1 = load_font(24, bold=True)
    f_sub = load_font(14, bold=False)
    f_bold = load_font(14, bold=True)
    f_sm = load_font(12, bold=False)
    f_sm_b = load_font(12, bold=True)
    f_mono = load_mono(11)

    # Top feature banner
    paste_icon(img, 36, (36, 22))
    draw.text((84, 20), "FBaresih — Safe Dry Run Preview & Keep Post Toggles", font=f_h1, fill=(248, 250, 252))
    draw.text(
        (84, 50),
        "Preview posts on your profile wall, protect memories with one click, then run Live Cleanup.",
        font=f_sub,
        fill=(148, 163, 184),
    )

    # Browser frame
    bx0, by0, bx1, by1 = 36, 86, 1244, 768
    draw.rounded_rectangle([bx0, by0, bx1, by1], radius=14, fill=(24, 25, 26), outline=(51, 65, 85), width=2)
    draw.rounded_rectangle([bx0, by0, bx1, by0 + 42], radius=14, fill=(36, 37, 38))
    draw.rectangle([bx0, by0 + 28, bx1, by0 + 42], fill=(36, 37, 38))
    for i, col in enumerate([(239, 68, 68), (245, 158, 11), (34, 197, 94)]):
        draw.ellipse([bx0 + 18 + i * 18, by0 + 15, bx0 + 30 + i * 18, by0 + 27], fill=col)
    draw.rounded_rectangle([bx0 + 90, by0 + 9, bx0 + 520, by0 + 33], radius=10, fill=(24, 25, 26))
    draw.text((bx0 + 106, by0 + 13), "https://www.facebook.com/me", font=f_sm, fill=(176, 179, 184))

    # Left profile sidebar card
    draw.rounded_rectangle([62, 150, 320, 410], radius=10, fill=(36, 37, 38), outline=(58, 59, 60))
    draw.text((82, 168), "Profile Posts", font=load_font(18, bold=True), fill=(228, 230, 235))
    draw.text((82, 200), "Intro", font=f_bold, fill=(228, 230, 235))
    draw.text((82, 224), "Your personal profile timeline", font=f_sm, fill=(176, 179, 184))
    draw.rounded_rectangle([82, 262, 300, 298], radius=8, fill=(58, 59, 60))
    draw.text((146, 272), "Edit profile", font=f_sm_b, fill=(228, 230, 235))
    draw.rounded_rectangle([82, 312, 300, 348], radius=8, fill=(58, 59, 60))
    draw.text((140, 322), "Manage posts", font=f_sm_b, fill=(228, 230, 235))

    # Three mock wall post cards in the center column
    posts = [
        (
            "Graduation Day 2024 — Thank you everyone!",
            "June 14, 2024  ·  Friends",
            True,
            (16, 185, 129),
            "✓ Kept",
        ),
        (
            "Old status update from 2019 — checking in",
            "March 12, 2019  ·  Friends",
            False,
            (245, 158, 11),
            "Keep post",
        ),
        (
            "Shared a throwback link — weekend playlist",
            "November 4, 2018  ·  Only me",
            False,
            (71, 85, 105),
            "Keep post",
        ),
    ]

    py = 150
    for text, date_str, kept, outline_col, pill_lbl in posts:
        px0, px1, py1 = 344, 836, py + 186
        draw.rounded_rectangle(
            [px0, py, px1, py1],
            radius=12,
            fill=(36, 37, 38),
            outline=outline_col,
            width=2,
        )
        draw.ellipse([px0 + 16, py + 16, px0 + 52, py + 52], fill=(59, 130, 246))
        draw.text((px0 + 64, py + 16), "Alex Rivera", font=f_bold, fill=(228, 230, 235))
        draw.text((px0 + 64, py + 36), date_str, font=f_sm, fill=(176, 179, 184))

        # Keep pill + ... icon
        pill_bg = (5, 150, 105) if kept else (15, 23, 42)
        pill_fg = (255, 255, 255) if kept else (248, 250, 252)
        pill_bd = (52, 211, 153) if kept else (148, 163, 184)
        draw_pill(draw, (px1 - 148, py + 16), pill_lbl, load_font(11, bold=True), pill_bg, pill_fg, pill_bd, pad_x=10, pad_y=4)
        draw.text((px1 - 40, py + 14), "...", font=load_font(18, bold=True), fill=(176, 179, 184))

        draw.text((px0 + 18, py + 76), text, font=load_font(16, bold=False), fill=(241, 245, 249))
        draw.line([px0 + 16, py + 138, px1 - 16, py + 138], fill=(58, 59, 60), width=1)
        draw.text((px0 + 28, py + 150), "Like          Comment          Share", font=f_sm_b, fill=(176, 179, 184))
        py += 204

    # Floating FBaresih HUD Panel on the right
    hx0, hy0, hx1, hy1 = 864, 150, 1218, 742
    draw.rounded_rectangle([hx0, hy0, hx1, hy1], radius=14, fill=(15, 23, 42), outline=(71, 85, 105), width=2)
    header_grad = make_gradient(hx1 - hx0, 44, (29, 78, 216), (13, 148, 136))
    img.paste(header_grad, (hx0, hy0))
    draw.rounded_rectangle([hx0, hy0, hx1, hy1], radius=14, outline=(71, 85, 105), width=2)
    draw.ellipse([hx0 + 14, hy0 + 18, hx0 + 22, hy0 + 26], fill=(56, 189, 248))
    draw.text((hx0 + 30, hy0 + 13), "FBaresih", font=f_bold, fill=(255, 255, 255))

    # Page + Mode badges
    draw_pill(draw, (hx0 + 14, hy0 + 56), "My Profile Posts", f_sm_b, (6, 78, 59), (110, 231, 183))
    draw_pill(draw, (hx1 - 92, hy0 + 56), "DRY RUN", f_sm_b, (120, 53, 15), (252, 211, 77))

    # Strategy box
    draw.text((hx0 + 14, hy0 + 92), "CLEANUP STRATEGY", font=load_font(10, bold=True), fill=(148, 163, 184))
    draw.rounded_rectangle([hx0 + 14, hy0 + 110, hx1 - 14, hy0 + 142], radius=8, fill=(30, 41, 59), outline=(71, 85, 105))
    draw.text((hx0 + 24, hy0 + 118), "Move to Trash / Delete (+ Fallback)", font=f_sm, fill=(248, 250, 252))

    # Dry run toggle
    draw.rounded_rectangle([hx0 + 14, hy0 + 154, hx1 - 14, hy0 + 202], radius=8, fill=(69, 36, 12), outline=(180, 110, 24))
    draw.text((hx0 + 24, hy0 + 160), "Dry Run Mode (Safe)", font=f_sm_b, fill=(254, 243, 199))
    draw.text((hx0 + 24, hy0 + 178), "Scans posts without deleting", font=load_font(11), fill=(203, 213, 225))

    # Start button
    draw.rounded_rectangle([hx0 + 14, hy0 + 214, hx1 - 14, hy0 + 248], radius=8, fill=(37, 99, 235))
    draw.text((hx0 + 124, hy0 + 223), "Start Dry Run", font=f_sm_b, fill=(255, 255, 255))

    # Stats row
    stat_items = [("2", "DRY MATCH"), ("1", "SKIPPED"), ("0", "ERRORS")]
    sw = (hx1 - hx0 - 40) // 3
    for idx, (val, lbl) in enumerate(stat_items):
        sx0 = hx0 + 14 + idx * (sw + 6)
        draw.rounded_rectangle([sx0, hy0 + 260, sx0 + sw, hy0 + 312], radius=8, fill=(30, 41, 59), outline=(51, 65, 85))
        draw.text((sx0 + sw // 2 - 6, hy0 + 266), val, font=load_font(18, bold=True), fill=(248, 250, 252))
        draw.text((sx0 + 14, hy0 + 292), lbl, font=load_font(10, bold=True), fill=(148, 163, 184))

    # Status line + Kept bar
    draw.rounded_rectangle([hx0 + 14, hy0 + 324, hx1 - 14, hy0 + 354], radius=8, fill=(30, 41, 59))
    draw.text((hx0 + 24, hy0 + 331), "Finished: 3 scanned, 2 matched, 1 skipped.", font=f_sm, fill=(203, 213, 225))

    draw.rounded_rectangle([hx0 + 14, hy0 + 364, hx1 - 14, hy0 + 394], radius=8, fill=(6, 78, 59), outline=(52, 211, 153))
    draw.text((hx0 + 24, hy0 + 371), "Kept on wall: 1 post", font=f_sm_b, fill=(167, 243, 208))
    draw.text((hx1 - 58, hy0 + 371), "Clear", font=f_sm_b, fill=(226, 232, 240))

    # Clickable log list
    draw.rounded_rectangle([hx0 + 14, hy0 + 404, hx1 - 14, hy0 + 536], radius=8, fill=(2, 6, 23), outline=(51, 65, 85))
    log_rows = [
        ("dry_run: Move to trash — Old status...", "Keep", False, (245, 158, 11)),
        ("dry_run: Move to trash — Shared link...", "Keep", False, (245, 158, 11)),
        ("skipped: excluded_post — Graduation...", "Kept ✓", True, (100, 116, 139)),
    ]
    ly = hy0 + 412
    for ltxt, btn_txt, is_kept, stripe in log_rows:
        draw.rounded_rectangle([hx0 + 22, ly, hx1 - 22, ly + 34], radius=5, fill=(24, 34, 52))
        draw.rectangle([hx0 + 22, ly, hx0 + 26, ly + 34], fill=stripe)
        draw.text((hx0 + 32, ly + 10), ltxt, font=f_mono, fill=(203, 213, 225))
        draw_pill(
            draw,
            (hx1 - 84, ly + 6),
            btn_txt,
            load_font(10, bold=True),
            (5, 150, 105) if is_kept else (15, 23, 42),
            (255, 255, 255),
            (52, 211, 153) if is_kept else (100, 116, 139),
            pad_x=7,
            pad_y=3,
        )
        ly += 40

    # Footer buttons
    for idx, flbl in enumerate(["Export JSON", "Reset Logs", "Options"]):
        fx0 = hx0 + 14 + idx * 112
        draw.rounded_rectangle([fx0, hy1 - 42, fx0 + 102, hy1 - 14], radius=7, fill=(30, 41, 59), outline=(71, 85, 105))
        draw.text((fx0 + 16, hy1 - 35), flbl, font=f_sm_b, fill=(226, 232, 240))

    out = OUT_DIR / "screenshot-1-hud.png"
    img.save(out, format="PNG", optimize=True)
    print(f"Generated {out.name} ({img.width}x{img.height})")


def generate_screenshot_popup_options() -> None:
    w, h = 1280, 800
    img = make_gradient(w, h, (9, 13, 24), (17, 36, 56))
    draw = ImageDraw.Draw(img)

    f_h1 = load_font(24, bold=True)
    f_sub = load_font(14, bold=False)
    f_bold = load_font(14, bold=True)
    f_sm = load_font(12, bold=False)
    f_sm_b = load_font(12, bold=True)

    paste_icon(img, 36, (36, 22))
    draw.text((84, 20), "FBaresih — Quick Navigation Popup, Settings & Local Audit Log", font=f_h1, fill=(248, 250, 252))
    draw.text(
        (84, 50),
        "Jump straight to Activity Log Bulk Cleanup or Profile Sweep, tune pacing, and export JSON/CSV logs.",
        font=f_sub,
        fill=(148, 163, 184),
    )

    # Left: Toolbar Popup Card
    px0, py0, px1, py1 = 48, 110, 428, 690
    draw.rounded_rectangle([px0, py0, px1, py1], radius=16, fill=(15, 23, 42), outline=(71, 85, 105), width=2)
    pgrad = make_gradient(px1 - px0, 62, (29, 78, 216), (13, 148, 136))
    img.paste(pgrad, (px0, py0))
    draw.rounded_rectangle([px0, py0, px1, py1], radius=16, outline=(71, 85, 105), width=2)
    draw.text((px0 + 18, py0 + 12), "FBaresih", font=load_font(17, bold=True), fill=(255, 255, 255))
    draw.text((px0 + 18, py0 + 36), "Post Cleaner for Facebook", font=f_sm, fill=(224, 242, 254))
    draw_pill(draw, (px1 - 92, py0 + 20), "DRY RUN", f_sm_b, (120, 53, 15), (252, 211, 77))

    # Popup Current Tab card
    draw.rounded_rectangle([px0 + 16, py0 + 78, px1 - 16, py0 + 258], radius=12, fill=(30, 41, 59), outline=(51, 65, 85))
    draw.text((px0 + 30, py0 + 92), "Current Tab", font=f_bold, fill=(248, 250, 252))
    draw_pill(draw, (px1 - 122, py0 + 88), "My Profile", f_sm_b, (6, 78, 59), (110, 231, 183))
    for i, (val, lbl) in enumerate([("24", "Cleaned"), ("3", "Skipped"), ("0", "Errors")]):
        sx = px0 + 30 + i * 108
        draw.rounded_rectangle([sx, py0 + 130, sx + 96, py0 + 188], radius=8, fill=(15, 23, 42), outline=(51, 65, 85))
        draw.text((sx + 34, py0 + 138), val, font=load_font(20, bold=True), fill=(248, 250, 252))
        draw.text((sx + 24, py0 + 166), lbl, font=f_sm, fill=(148, 163, 184))
    draw.rounded_rectangle([px0 + 30, py0 + 204, px1 - 30, py0 + 242], radius=8, fill=(37, 99, 235))
    draw.text((px0 + 114, py0 + 215), "Toggle Floating Panel", font=f_sm_b, fill=(255, 255, 255))

    # Popup Quick Navigation card
    draw.rounded_rectangle([px0 + 16, py0 + 274, px1 - 16, py0 + 506], radius=12, fill=(30, 41, 59), outline=(51, 65, 85))
    draw.text((px0 + 30, py0 + 288), "Quick Navigation (Recommended Order)", font=f_sm_b, fill=(248, 250, 252))
    draw.rounded_rectangle([px0 + 30, py0 + 320, px1 - 30, py0 + 360], radius=8, fill=(37, 99, 235))
    draw.text((px0 + 48, py0 + 332), "1. Activity Log — Manage Posts (Fast Bulk)", font=f_sm_b, fill=(255, 255, 255))
    draw.rounded_rectangle([px0 + 30, py0 + 372, px1 - 30, py0 + 412], radius=8, fill=(15, 23, 42), outline=(71, 85, 105))
    draw.text((px0 + 56, py0 + 384), "2. My Profile — Posts Timeline Sweep", font=f_sm_b, fill=(226, 232, 240))
    draw.rounded_rectangle([px0 + 30, py0 + 424, px0 + 182, py0 + 462], radius=8, fill=(15, 23, 42), outline=(71, 85, 105))
    draw.text((px0 + 66, py0 + 435), "Tagged Posts", font=f_sm_b, fill=(226, 232, 240))
    draw.rounded_rectangle([px0 + 194, py0 + 424, px1 - 30, py0 + 462], radius=8, fill=(15, 23, 42), outline=(71, 85, 105))
    draw.text((px0 + 240, py0 + 435), "Trash / Bin", font=f_sm_b, fill=(226, 232, 240))

    draw.rounded_rectangle([px0 + 16, py0 + 522, px1 - 16, py0 + 562], radius=8, fill=(30, 41, 59), outline=(71, 85, 105))
    draw.text((px0 + 124, py0 + 534), "Settings & Audit Log", font=f_sm_b, fill=(248, 250, 252))

    # Right: Options & Audit Log Panel
    ox0, oy0, ox1, oy1 = 468, 110, 1232, 742
    draw.rounded_rectangle([ox0, oy0, ox1, oy1], radius=16, fill=(15, 23, 42), outline=(71, 85, 105), width=2)
    ograd = make_gradient(ox1 - ox0, 62, (29, 78, 216), (13, 148, 136))
    img.paste(ograd, (ox0, oy0))
    draw.rounded_rectangle([ox0, oy0, ox1, oy1], radius=16, outline=(71, 85, 105), width=2)
    draw.text((ox0 + 22, oy0 + 12), "FBaresih — Settings & Audit Log", font=load_font(17, bold=True), fill=(255, 255, 255))
    draw.text((ox0 + 22, oy0 + 36), "Configure strategy, EN/ID labels, pacing, kept posts, and export logs.", font=f_sm, fill=(224, 242, 254))

    # Settings card
    draw.rounded_rectangle([ox0 + 20, oy0 + 80, ox1 - 20, oy0 + 266], radius=12, fill=(30, 41, 59), outline=(51, 65, 85))
    draw.text((ox0 + 36, oy0 + 94), "Cleanup Strategy, Language & Pacing", font=f_bold, fill=(248, 250, 252))
    fields = [
        ("Default Action", "Move to Trash / Delete (+ Fallback)"),
        ("Facebook UI Language", "Auto (English + Bahasa Indonesia)"),
        ("Delay Range", "1800 ms – 3500 ms  ·  Cooldown every 25 actions"),
        ("Comment Protection", "6-layer guard active (comments & replies protected)"),
    ]
    fy = oy0 + 126
    for k, v in fields:
        draw.text((ox0 + 36, fy), k, font=f_sm_b, fill=(148, 163, 184))
        draw.text((ox0 + 220, fy), v, font=f_sm, fill=(241, 245, 249))
        fy += 32

    # Kept Posts card
    draw.rounded_rectangle([ox0 + 20, oy0 + 282, ox1 - 20, oy0 + 420], radius=12, fill=(30, 41, 59), outline=(51, 65, 85))
    draw.text((ox0 + 36, oy0 + 296), "Kept / Excluded Wall Posts", font=f_bold, fill=(248, 250, 252))
    draw_pill(draw, (ox0 + 240, oy0 + 292), "2 kept", f_sm_b, (6, 78, 59), (110, 231, 183))
    draw.text((ox0 + 36, oy0 + 332), "• Graduation Day 2024 — Thank you everyone!", font=f_sm, fill=(226, 232, 240))
    draw.text((ox0 + 36, oy0 + 360), "• Family trip album 2022", font=f_sm, fill=(226, 232, 240))
    draw.text((ox0 + 36, oy0 + 390), "Kept posts stay protected even if you click Reset Logs.", font=load_font(11), fill=(148, 163, 184))

    # Local Audit Log card
    draw.rounded_rectangle([ox0 + 20, oy0 + 436, ox1 - 20, oy1 - 20], radius=12, fill=(30, 41, 59), outline=(51, 65, 85))
    draw.text((ox0 + 36, oy0 + 450), "Local Audit Log (100% On-Device)", font=f_bold, fill=(248, 250, 252))
    draw_pill(draw, (ox1 - 294, oy0 + 446), "Export JSON", f_sm_b, (15, 23, 42), (226, 232, 240), (71, 85, 105))
    draw_pill(draw, (ox1 - 196, oy0 + 446), "Export CSV", f_sm_b, (15, 23, 42), (226, 232, 240), (71, 85, 105))
    draw_pill(draw, (ox1 - 106, oy0 + 446), "Reset Logs", f_sm_b, (185, 28, 28), (255, 255, 255))

    rows = [
        ("2026-12-13 21:14", "activity_log_bulk", "cleaned", "trash x25 · Bulk toolbar"),
        ("2026-12-13 21:16", "profile_timeline", "cleaned", "trash · Move to trash"),
        ("2026-12-13 21:16", "profile_timeline", "skipped", "excluded_post · Graduation Day 2024"),
        ("2026-12-13 21:17", "profile_timeline", "cleaned", "hide · Hide from profile"),
    ]
    ry = oy0 + 492
    for ts, mode, outc, detail in rows:
        draw.rounded_rectangle([ox0 + 34, ry, ox1 - 34, ry + 26], radius=5, fill=(15, 23, 42))
        draw.text((ox0 + 44, ry + 5), f"{ts}   {mode:<18}  {outc:<8}  {detail}", font=load_mono(11), fill=(203, 213, 225))
        ry += 32

    out = OUT_DIR / "screenshot-2-popup-options.png"
    img.save(out, format="PNG", optimize=True)
    print(f"Generated {out.name} ({img.width}x{img.height})")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    generate_promo_tile()
    generate_screenshot_hud()
    generate_screenshot_popup_options()


if __name__ == "__main__":
    main()
