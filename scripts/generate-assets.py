"""
Generate crisp, pixel-exact brand & store graphics for PitchScope:
- extension/icons/icon-16.png, icon-48.png, icon-128.png
- web/dist/favicon.ico
- web/dist/og-image.png (1200x630)
- store-assets/promo-tile-440x280.png (440x280 RGB PNG)
- store-assets/screenshot-1-popup-1280x800.png (1280x800 RGB PNG)
- store-assets/screenshot-2-whitelabel-report-1280x800.png (1280x800 RGB PNG)
- store-assets/screenshot-3-ai-geo-pitch-1280x800.png (1280x800 RGB PNG)
- store-assets/pinterest-pin-1000x1500.png (1000x1500 RGB PNG)
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
EXT_ICONS = ROOT / "extension" / "icons"
WEB_DIST = ROOT / "web" / "dist"
STORE = ROOT / "store-assets"

for d in (EXT_ICONS, WEB_DIST, STORE):
    d.mkdir(parents=True, exist_ok=True)

# Editorial Precision Instrument Palette
INK = (17, 19, 21)
PAPER = (248, 247, 244)
SURFACE = (255, 255, 255)
LINE = (223, 221, 211)
MUTED = (82, 88, 102)
ACCENT = (217, 72, 15)
PASS_BG = (204, 251, 241)
PASS_FG = (15, 118, 110)
WARN_BG = (254, 243, 199)
WARN_FG = (146, 64, 14)
FAIL_BG = (254, 226, 226)
FAIL_FG = (153, 27, 27)


def get_font(size: int, bold: bool = False, mono: bool = False):
    candidates = []
    if mono:
        candidates += [
            "C:/Windows/Fonts/consolab.ttf" if bold else "C:/Windows/Fonts/consola.ttf",
            "C:/Windows/Fonts/lucon.ttf",
        ]
    else:
        candidates += [
            "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_brand_icon(size: int) -> Image.Image:
    # Render at 4x supersampling for crisp anti-aliased edges
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    pad = int(s * 0.06)
    rad = int(s * 0.22)
    d.rounded_rectangle([pad, pad, s - pad, s - pad], radius=rad, fill=INK)

    # Vermilion diagnostic scope ring + hairline reticle + check needle
    cx, cy = s // 2, s // 2
    r_outer = int(s * 0.30)
    stroke = max(4, int(s * 0.075))
    d.ellipse([cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer], outline=ACCENT, width=stroke)

    # Precision tick marks
    tick = int(s * 0.11)
    t_w = max(3, int(s * 0.055))
    d.line([cx, pad + int(s * 0.08), cx, pad + int(s * 0.08) + tick], fill=PAPER, width=t_w)
    d.line([cx, s - pad - int(s * 0.08) - tick, cx, s - pad - int(s * 0.08)], fill=PAPER, width=t_w)
    d.line([pad + int(s * 0.08), cy, pad + int(s * 0.08) + tick, cy], fill=PAPER, width=t_w)
    d.line([s - pad - int(s * 0.08) - tick, cy, s - pad - int(s * 0.08), cy], fill=PAPER, width=t_w)

    # Inner emerald verification dot
    r_in = int(s * 0.105)
    d.ellipse([cx - r_in, cy - r_in, cx + r_in, cy + r_in], fill=(20, 184, 166))

    return img.resize((size, size), Image.Resampling.LANCZOS)


def generate_icons():
    icon_128 = draw_brand_icon(128)
    icon_48 = draw_brand_icon(48)
    icon_16 = draw_brand_icon(16)
    icon_128.save(EXT_ICONS / "icon-128.png", "PNG")
    icon_48.save(EXT_ICONS / "icon-48.png", "PNG")
    icon_16.save(EXT_ICONS / "icon-16.png", "PNG")

    # Multi-size favicon.ico
    icon_32 = draw_brand_icon(32)
    icon_32.save(WEB_DIST / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])


def draw_badge(d, x, y, text, bg, fg):
    f = get_font(15, bold=True, mono=True)
    bbox = d.textbbox((0, 0), text, font=f)
    w = (bbox[2] - bbox[0]) + 18
    h = (bbox[3] - bbox[1]) + 10
    d.rounded_rectangle([x, y, x + w, y + h], radius=5, fill=bg)
    d.text((x + 9, y + 4), text, fill=fg, font=f)
    return w


def draw_bar(d, x, y, w, pct, color):
    d.rounded_rectangle([x, y, x + w, y + 10], radius=5, fill=(234, 232, 224))
    fill_w = max(8, int(w * (pct / 100.0)))
    d.rounded_rectangle([x, y, x + fill_w, y + 10], radius=5, fill=color)


def generate_og_image():
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)

    # Subtle grid lines
    for gx in range(60, w, 60):
        d.line([(gx, 0), (gx, h)], fill=(238, 236, 228), width=1)

    # Top accent strip
    d.rectangle([0, 0, w, 10], fill=ACCENT)

    # Left column
    icon = draw_brand_icon(54).convert("RGB")
    img.paste(icon, (64, 58))
    d.text((134, 65), "PitchScope", fill=INK, font=get_font(34, bold=True))
    d.text((64, 134), "FOR WEB, SEO & CRO AGENCIES", fill=ACCENT, font=get_font(18, bold=True, mono=True))

    d.text((64, 174), "Turn any prospect site", fill=INK, font=get_font(52, bold=True))
    d.text((64, 234), "into a white-label audit", fill=INK, font=get_font(52, bold=True))
    d.text((64, 294), "in 10 seconds.", fill=ACCENT, font=get_font(52, bold=True))

    d.text((64, 382), "42 checks: SEO · AI Search (GEO / llms.txt) · Speed · CRO · WCAG", fill=MUTED, font=get_font(21))
    d.text((64, 418), "Branded PDF/HTML reports + auto-written cold pitch emails.", fill=MUTED, font=get_font(21))

    # CTA pill
    d.rounded_rectangle([64, 486, 470, 548], radius=10, fill=INK)
    d.text((92, 504), "FREE EXTENSION  ·  PRO $39 ONE-TIME", fill=SURFACE, font=get_font(18, bold=True, mono=True))

    # Right diagnostic card
    cx, cy, cw, ch = 720, 74, 420, 482
    d.rounded_rectangle([cx + 8, cy + 8, cx + cw + 8, cy + ch + 8], radius=16, fill=(224, 222, 214))
    d.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=16, fill=SURFACE, outline=INK, width=2)

    d.text((cx + 24, cy + 22), "CLIENT DOSSIER PREVIEW", fill=MUTED, font=get_font(14, bold=True, mono=True))
    d.text((cx + 24, cy + 48), "acme-roofing.example", fill=INK, font=get_font(24, bold=True, mono=True))
    d.rounded_rectangle([cx + cw - 114, cy + 20, cx + cw - 24, cy + 82], radius=10, fill=PAPER, outline=INK, width=2)
    d.text((cx + cw - 92, cy + 24), "61", fill=ACCENT, font=get_font(34, bold=True))
    d.text((cx + cw - 98, cy + 62), "GRADE C", fill=INK, font=get_font(12, bold=True, mono=True))

    pillars = [
        ("SEO & Discoverability", 64, ACCENT),
        ("AI Search & GEO Readiness", 42, (217, 119, 6)),
        ("Speed & Core Web Vitals", 58, (217, 119, 6)),
        ("Conversion & UX (CRO)", 67, ACCENT),
        ("WCAG Accessibility & Trust", 71, PASS_FG),
    ]
    py = cy + 112
    for label, pct, col in pillars:
        d.text((cx + 24, py), label, fill=INK, font=get_font(16, bold=True))
        d.text((cx + cw - 58, py), f"{pct}", fill=INK, font=get_font(16, bold=True, mono=True))
        draw_bar(d, cx + 24, py + 25, cw - 48, pct, col)
        py += 50

    d.line([(cx + 24, py + 6), (cx + cw - 24, py + 6)], fill=LINE, width=1)
    draw_badge(d, cx + 24, py + 20, "FAIL", FAIL_BG, FAIL_FG)
    d.text((cx + 96, py + 23), "Blocks GPTBot & PerplexityBot", fill=INK, font=get_font(15, bold=True))
    draw_badge(d, cx + 24, py + 58, "FAIL", FAIL_BG, FAIL_FG)
    d.text((cx + 96, py + 61), "No CTA visible above the fold", fill=INK, font=get_font(15, bold=True))

    img.save(WEB_DIST / "og-image.png", "PNG")


def generate_promo_tile():
    w, h = 440, 280
    img = Image.new("RGB", (w, h), INK)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 8], fill=ACCENT)

    icon = draw_brand_icon(56).convert("RGB")
    img.paste(icon, (28, 30))
    d.text((98, 34), "PitchScope", fill=SURFACE, font=get_font(28, bold=True))
    d.text((98, 68), "WHITE-LABEL AUDIT STUDIO", fill=(253, 186, 116), font=get_font(12, bold=True, mono=True))

    d.text((28, 114), "42-Point Website, AI Search", fill=SURFACE, font=get_font(24, bold=True))
    d.text((28, 146), "& WCAG Client PDF Reports", fill=SURFACE, font=get_font(24, bold=True))

    draw_badge(d, 28, 198, "SEO", PASS_BG, PASS_FG)
    draw_badge(d, 90, 198, "AI / GEO", WARN_BG, WARN_FG)
    draw_badge(d, 194, 198, "CRO", PASS_BG, PASS_FG)
    draw_badge(d, 256, 198, "WCAG 2.2", FAIL_BG, FAIL_FG)

    d.text((28, 242), "1-Click Scan  ·  White-Label PDF  ·  Pitch Email", fill=(203, 213, 225), font=get_font(13, mono=True))
    img.save(STORE / "promo-tile-440x280.png", "PNG")


def draw_browser_chrome(d, w, h, url_text):
    d.rectangle([0, 0, w, 54], fill=(28, 31, 36))
    for i, c in enumerate([(239, 68, 68), (245, 158, 11), (16, 185, 129)]):
        d.ellipse([20 + i * 22, 20, 34 + i * 22, 34], fill=c)
    d.rounded_rectangle([110, 12, w - 160, 42], radius=8, fill=(44, 49, 58))
    d.text((128, 19), url_text, fill=(226, 232, 240), font=get_font(15, mono=True))


def generate_screenshot_1():
    w, h = 1280, 800
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    draw_browser_chrome(d, w, h, "https://acme-roofing-demo.example/")

    # Left: callout headline & value props over muted prospect website canvas
    d.text((64, 112), "1-CLICK LIVE BROWSER EXTENSION", fill=ACCENT, font=get_font(18, bold=True, mono=True))
    d.text((64, 150), "Audit any live site", fill=INK, font=get_font(52, bold=True))
    d.text((64, 212), "in 10 seconds.", fill=INK, font=get_font(52, bold=True))
    d.text((64, 294), "Inspects live rendered DOM, /llms.txt, robots.txt AI", fill=MUTED, font=get_font(23))
    d.text((64, 328), "crawlers, Core Web Vitals, above-the-fold CTAs,", fill=MUTED, font=get_font(23))
    d.text((64, 362), "and real WCAG 2.2 computed color contrast.", fill=MUTED, font=get_font(23))

    bullets = [
        "Zero broad host permissions (activeTab only)",
        "Works on staging, localhost & password-protected sites",
        "100% local privacy — nothing uploaded to our servers",
        "1-click export to White-Label PDF, HTML, CSV & Pitch Email",
    ]
    by = 434
    for b in bullets:
        d.rounded_rectangle([64, by + 5, 78, by + 19], radius=4, fill=PASS_FG)
        d.text((94, by), b, fill=INK, font=get_font(20, bold=True))
        by += 48

    # Right: realistic 440px Popup mock rendered crisply
    px, py, pw, ph = 752, 76, 468, 680
    d.rounded_rectangle([px + 10, py + 10, px + pw + 10, py + ph + 10], radius=16, fill=(215, 212, 202))
    d.rounded_rectangle([px, py, px + pw, py + ph], radius=16, fill=PAPER, outline=INK, width=2)
    d.rounded_rectangle([px, py, px + pw, py + 62], radius=16, fill=INK)
    d.rectangle([px, py + 40, px + pw, py + 62], fill=INK)

    icon = draw_brand_icon(34).convert("RGB")
    img.paste(icon, (px + 18, py + 14))
    d.text((px + 62, py + 13), "PitchScope", fill=SURFACE, font=get_font(20, bold=True))
    d.text((px + 62, py + 38), "42-Point Website, AI Search & WCAG Audit", fill=(203, 213, 225), font=get_font(12))
    d.rounded_rectangle([px + pw - 68, py + 19, px + pw - 18, py + 43], radius=12, fill=ACCENT)
    d.text((px + pw - 56, py + 23), "PRO", fill=SURFACE, font=get_font(13, bold=True, mono=True))

    # Score hero inside popup
    sx, sy = px + 18, py + 82
    d.rounded_rectangle([sx, sy, px + pw - 18, sy + 132], radius=10, fill=SURFACE, outline=INK, width=2)
    d.rounded_rectangle([sx + 12, sy + 14, sx + 122, sy + 118], radius=8, fill=PAPER, outline=LINE, width=1)
    d.text((sx + 40, sy + 24), "61", fill=ACCENT, font=get_font(44, bold=True))
    d.text((sx + 34, sy + 82), "GRADE C", fill=INK, font=get_font(14, bold=True, mono=True))
    draw_badge(d, sx + 138, sy + 16, "24 PASS", PASS_BG, PASS_FG)
    draw_badge(d, sx + 228, sy + 16, "9 WARN", WARN_BG, WARN_FG)
    draw_badge(d, sx + 314, sy + 16, "9 FAIL", FAIL_BG, FAIL_FG)
    d.text((sx + 138, sy + 52), "18 actionable fixes found across 42 checks.", fill=MUTED, font=get_font(14))
    d.rounded_rectangle([sx + 138, sy + 80, px + pw - 32, sy + 118], radius=7, fill=ACCENT)
    d.text((sx + 178, sy + 90), "Open White-Label Report", fill=SURFACE, font=get_font(15, bold=True))

    # Pillar card inside popup
    cy = sy + 148
    d.rounded_rectangle([sx, cy, px + pw - 18, cy + 258], radius=10, fill=SURFACE, outline=LINE, width=1)
    d.text((sx + 14, cy + 12), "5-Pillar Scorecard", fill=INK, font=get_font(16, bold=True))
    pillars = [
        ("SEO & Discoverability", 64, ACCENT),
        ("AI Search & GEO Readiness", 42, (217, 119, 6)),
        ("Speed & Core Web Vitals", 58, (217, 119, 6)),
        ("Conversion & UX (CRO)", 67, ACCENT),
        ("WCAG Accessibility & Trust", 71, PASS_FG),
    ]
    ry = cy + 44
    for label, pct, col in pillars:
        d.text((sx + 14, ry), label, fill=INK, font=get_font(14, bold=True))
        d.text((px + pw - 62, ry), str(pct), fill=INK, font=get_font(15, bold=True, mono=True))
        draw_bar(d, sx + 14, ry + 22, pw - 96, pct, col)
        ry += 41

    # Quick wins card
    qy = cy + 272
    d.rounded_rectangle([sx, qy, px + pw - 18, py + ph - 18], radius=10, fill=SURFACE, outline=LINE, width=1)
    d.text((sx + 14, qy + 12), "Top Priority Fixes", fill=INK, font=get_font(16, bold=True))
    draw_badge(d, sx + 14, qy + 44, "FAIL", FAIL_BG, FAIL_FG)
    d.text((sx + 84, qy + 46), "Above-the-Fold Primary Call-to-Action", fill=INK, font=get_font(14, bold=True))
    draw_badge(d, sx + 14, qy + 82, "FAIL", FAIL_BG, FAIL_FG)
    d.text((sx + 84, qy + 84), "Blocks GPTBot & PerplexityBot in robots.txt", fill=INK, font=get_font(14, bold=True))
    draw_badge(d, sx + 14, qy + 120, "FAIL", FAIL_BG, FAIL_FG)
    d.text((sx + 84, qy + 122), "Missing JSON-LD LocalBusiness Schema", fill=INK, font=get_font(14, bold=True))

    img.save(STORE / "screenshot-1-popup-1280x800.png", "PNG")


def generate_screenshot_2():
    w, h = 1280, 800
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    draw_browser_chrome(d, w, h, "chrome-extension://pitchscope/src/report.html")

    # Studio header
    d.rectangle([0, 54, w, 108], fill=INK)
    d.text((28, 70), "PitchScope Report Studio   [PRO ACTIVE]", fill=SURFACE, font=get_font(19, bold=True))
    d.rounded_rectangle([w - 390, 65, w - 210, 97], radius=6, fill=ACCENT)
    d.text((w - 368, 72), "Print / Save PDF", fill=SURFACE, font=get_font(15, bold=True))
    d.rounded_rectangle([w - 196, 65, w - 24, 97], radius=6, fill=SURFACE)
    d.text((w - 176, 72), "Export CRM CSV", fill=INK, font=get_font(15, bold=True))

    # Left sidebar: White-Label Controls
    d.rounded_rectangle([24, 128, 360, 772], radius=12, fill=SURFACE, outline=LINE, width=1)
    d.text((44, 148), "White-Label Agency Brand", fill=INK, font=get_font(19, bold=True))
    fields = [
        ("Agency Name", "Northwind Digital Studio"),
        ("Brand Color", "#0F766E  (Emerald)"),
        ("CTA Button", "Approve 48-Hour Fix Sprint"),
        ("CTA Link", "https://northwind.co/sprint"),
        ("Watermark", "REMOVED (100% White-Label)"),
    ]
    fy = 194
    for lbl, val in fields:
        d.text((44, fy), lbl, fill=MUTED, font=get_font(13, bold=True))
        d.rounded_rectangle([44, fy + 20, 340, fy + 54], radius=7, fill=PAPER, outline=LINE, width=1)
        d.text((54, fy + 28), val, fill=INK, font=get_font(14, mono=True))
        fy += 72

    d.rounded_rectangle([44, 578, 340, 748], radius=10, fill=(240, 253, 250), outline=PASS_FG, width=2)
    d.text((58, 594), "Before vs. After Diff", fill=PASS_FG, font=get_font(16, bold=True))
    d.text((58, 624), "Baseline: 61 -> Current: 94/100", fill=INK, font=get_font(14, bold=True, mono=True))
    d.text((58, 654), "+33 pts score lift", fill=PASS_FG, font=get_font(22, bold=True))
    d.text((58, 692), "11 previously failing checks resolved", fill=MUTED, font=get_font(14))
    d.text((58, 716), "Ready for client retention PDF!", fill=MUTED, font=get_font(14))

    # Right: Branded White-Label Executive Dossier
    dx, dy, dw, dh = 384, 128, 872, 644
    d.rounded_rectangle([dx, dy, dx + dw, dy + dh], radius=12, fill=SURFACE, outline=INK, width=2)
    d.rounded_rectangle([dx + 28, dy + 26, dx + 60, dy + 58], radius=6, fill=PASS_FG)
    d.text((dx + 34, dy + 33), "NW", fill=SURFACE, font=get_font(14, bold=True, mono=True))
    d.text((dx + 72, dy + 31), "Northwind Digital Studio", fill=INK, font=get_font(20, bold=True))
    d.text((dx + 28, dy + 72), "EXECUTIVE WEBSITE, AI SEARCH (GEO) & CONVERSION AUDIT", fill=PASS_FG, font=get_font(14, bold=True, mono=True))
    d.text((dx + 28, dy + 96), "acme-roofing-demo.example", fill=INK, font=get_font(34, bold=True))

    d.rounded_rectangle([dx + dw - 204, dy + 24, dx + dw - 28, dy + 132], radius=10, fill=PAPER, outline=INK, width=2)
    d.text((dx + dw - 146, dy + 34), "61", fill=PASS_FG, font=get_font(48, bold=True))
    d.text((dx + dw - 188, dy + 98), "GRADE C · 24/42 PASS", fill=INK, font=get_font(12, bold=True, mono=True))

    d.line([(dx + 28, dy + 150), (dx + dw - 28, dy + 150)], fill=INK, width=2)

    # 5 pillar boxes horizontally
    box_w = 154
    p_data = [("SEO", 64), ("AI / GEO", 42), ("Speed", 58), ("CRO", 67), ("WCAG", 71)]
    for i, (name, sc) in enumerate(p_data):
        bx = dx + 28 + i * (box_w + 11)
        by = dy + 172
        d.rounded_rectangle([bx, by, bx + box_w, by + 112], radius=8, fill=PAPER, outline=LINE, width=1)
        d.text((bx + 12, by + 12), name, fill=MUTED, font=get_font(14, bold=True))
        d.text((bx + 12, by + 38), f"{sc}/100", fill=INK, font=get_font(24, bold=True))
        draw_bar(d, bx + 12, by + 84, box_w - 24, sc, PASS_FG if sc >= 70 else ACCENT)

    d.text((dx + 28, dy + 310), "Top Priority Quick Wins (48-Hour Remediation Scope)", fill=INK, font=get_font(20, bold=True))
    items = [
        ("FAIL", FAIL_BG, FAIL_FG, "01 · Above-the-Fold Primary CTA Missing", "No quote/estimate button visible without scrolling — add high-contrast hero CTA."),
        ("FAIL", FAIL_BG, FAIL_FG, "02 · AI Search Crawlers Blocked in robots.txt", "GPTBot & PerplexityBot blocked — unblock & publish /llms.txt for AI search citations."),
        ("FAIL", FAIL_BG, FAIL_FG, "03 · Missing LocalBusiness & FAQ JSON-LD Schema", "0 structured data blocks — add LocalBusiness + FAQ schema for rich search snippets."),
    ]
    iy = dy + 348
    for tag, bg, fg, title, desc in items:
        d.rounded_rectangle([dx + 28, iy, dx + dw - 28, iy + 82], radius=8, fill=PAPER, outline=LINE, width=1)
        draw_badge(d, dx + 42, iy + 14, tag, bg, fg)
        d.text((dx + 112, iy + 14), title, fill=INK, font=get_font(16, bold=True))
        d.text((dx + 42, iy + 48), desc, fill=MUTED, font=get_font(15))
        iy += 94

    img.save(STORE / "screenshot-2-whitelabel-report-1280x800.png", "PNG")


def generate_screenshot_3():
    w, h = 1280, 800
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    draw_browser_chrome(d, w, h, "https://pitchscope.louis-gilson.workers.dev/")

    d.text((64, 96), "AI SEARCH (GEO) + COLD PITCH WORKFLOW", fill=ACCENT, font=get_font(18, bold=True, mono=True))
    d.text((64, 132), "Instant personalized pitch emails & CRM CSV exports", fill=INK, font=get_font(40, bold=True))

    # Left card: Auto-generated cold pitch email
    lx, ly, lw, lh = 64, 212, 570, 520
    d.rounded_rectangle([lx, ly, lx + lw, ly + lh], radius=14, fill=SURFACE, outline=INK, width=2)
    d.text((lx + 24, ly + 22), "AUTO-GENERATED COLD PITCH EMAIL", fill=ACCENT, font=get_font(15, bold=True, mono=True))
    d.rounded_rectangle([lx + 24, ly + 56, lx + lw - 24, ly + 100], radius=8, fill=PAPER, outline=LINE, width=1)
    d.text((lx + 36, ly + 68), "Subject: Quick acme-roofing.example audit (61/100)", fill=INK, font=get_font(15, bold=True))

    email_lines = [
        "Hi acme-roofing.example team,",
        "",
        "I ran a quick 42-point technical, AI search (GEO), and",
        "conversion audit on your homepage (61/100, Grade C).",
        "Three fast fixes stood out immediately:",
        "",
        "1. Above-the-Fold CTA — No quote button visible.",
        "2. AI Crawlers Blocked — robots.txt blocks GPTBot.",
        "3. Missing JSON-LD Schema — 0 LocalBusiness tags.",
        "",
        "Happy to send the full 42-point PDF report — reply",
        "'send it' if you want a copy.",
    ]
    ey = ly + 122
    for line in email_lines:
        d.text((lx + 26, ey), line, fill=INK if line else MUTED, font=get_font(16))
        ey += 27

    d.rounded_rectangle([lx + 24, ly + lh - 64, lx + 260, ly + lh - 20], radius=8, fill=ACCENT)
    d.text((lx + 56, ly + lh - 52), "Copy Full Pitch Email", fill=SURFACE, font=get_font(16, bold=True))

    # Right card: AI Search / GEO & Bulk CRM CSV preview
    rx, ry, rw, rh = 664, 212, 552, 520
    d.rounded_rectangle([rx, ry, rx + rw, ry + rh], radius=14, fill=INK)
    d.text((rx + 26, ry + 24), "2026 AI SEARCH & GEO CHECKS", fill=(253, 186, 116), font=get_font(15, bold=True, mono=True))
    geo_items = [
        ("PASS", PASS_BG, PASS_FG, "/llms.txt Discovery File", "Checks presence & content length at site root"),
        ("FAIL", FAIL_BG, FAIL_FG, "AI Crawler Access Rules", "Detects GPTBot, ClaudeBot & PerplexityBot blocks"),
        ("FAIL", FAIL_BG, FAIL_FG, "JSON-LD Entity Graph", "Validates Organization, LocalBusiness & FAQ schema"),
        ("PASS", PASS_BG, PASS_FG, "Bulk Prospect CRM CSV", "Export domain, 5 scores, top 3 issues & pitch email"),
    ]
    gy = ry + 72
    for tag, bg, fg, title, sub in geo_items:
        d.rounded_rectangle([rx + 26, gy, rx + rw - 26, gy + 92], radius=10, fill=(30, 35, 42))
        draw_badge(d, rx + 42, gy + 16, tag, bg, fg)
        d.text((rx + 114, gy + 16), title, fill=SURFACE, font=get_font(18, bold=True))
        d.text((rx + 42, gy + 54), sub, fill=(203, 213, 225), font=get_font(15))
        gy += 106

    img.save(STORE / "screenshot-3-ai-geo-pitch-1280x800.png", "PNG")


def generate_pinterest_pin():
    w, h = 1000, 1500
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 18], fill=ACCENT)

    icon = draw_brand_icon(74).convert("RGB")
    img.paste(icon, (72, 72))
    d.text((166, 86), "PitchScope", fill=INK, font=get_font(42, bold=True))

    d.text((72, 196), "FREE CHROME EXTENSION + WEB SCANNER", fill=ACCENT, font=get_font(22, bold=True, mono=True))
    d.text((72, 242), "Close More Web &", fill=INK, font=get_font(76, bold=True))
    d.text((72, 326), "SEO Clients With", fill=INK, font=get_font(76, bold=True))
    d.text((72, 410), "10-Second Audits", fill=ACCENT, font=get_font(76, bold=True))

    # Central dossier visual
    cx, cy, cw, ch = 72, 540, 856, 660
    d.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=22, fill=SURFACE, outline=INK, width=3)
    d.text((cx + 40, cy + 36), "42-POINT CLIENT AUDIT REPORT", fill=MUTED, font=get_font(20, bold=True, mono=True))
    d.text((cx + 40, cy + 74), "SEO · AI Search (GEO) · Speed · CRO · WCAG", fill=INK, font=get_font(30, bold=True))

    rows = [
        ("01", "AI Search / GEO Check", "Flags blocked GPTBot, ClaudeBot & missing /llms.txt"),
        ("02", "White-Label PDF Export", "Your agency logo, brand color & custom CTA button"),
        ("03", "Auto Cold Pitch Email", "4-line personalized email citing top 3 real site issues"),
        ("04", "Before & After Progress", "Prove +30 pt score lifts to retain monthly clients"),
    ]
    ry = cy + 150
    for num, title, sub in rows:
        d.rounded_rectangle([cx + 40, ry, cx + cw - 40, ry + 106], radius=12, fill=PAPER, outline=LINE, width=1)
        d.text((cx + 64, ry + 20), num, fill=ACCENT, font=get_font(28, bold=True, mono=True))
        d.text((cx + 128, ry + 18), title, fill=INK, font=get_font(26, bold=True))
        d.text((cx + 128, ry + 58), sub, fill=MUTED, font=get_font(20))
        ry += 122

    # Footer CTA
    d.rounded_rectangle([72, 1260, w - 72, 1412], radius=18, fill=INK)
    d.text((112, 1292), "Try the Live URL Scanner Free Today", fill=SURFACE, font=get_font(36, bold=True))
    d.text((112, 1348), "pitchscope.louis-gilson.workers.dev", fill=(253, 186, 116), font=get_font(26, bold=True, mono=True))

    img.save(STORE / "pinterest-pin-1000x1500.png", "PNG")


def generate_pinterest_pin_geo():
    w, h = 1000, 1500
    img = Image.new("RGB", (w, h), INK)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 18], fill=ACCENT)

    icon = draw_brand_icon(74).convert("RGB")
    img.paste(icon, (72, 72))
    d.text((166, 86), "PitchScope", fill=SURFACE, font=get_font(42, bold=True))

    d.text((72, 196), "FREE 5-SECOND AI SEARCH (GEO) TOOL", fill=(253, 186, 116), font=get_font(22, bold=True, mono=True))
    d.text((72, 244), "Is Your Website", fill=SURFACE, font=get_font(76, bold=True))
    d.text((72, 328), "Silently Blocking", fill=SURFACE, font=get_font(76, bold=True))
    d.text((72, 412), "AI Search Bots?", fill=ACCENT, font=get_font(76, bold=True))

    cx, cy, cw, ch = 72, 544, 856, 650
    d.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=22, fill=PAPER)
    d.text((cx + 40, cy + 36), "INSTANT ROBOTS.TXT + LLMS.TXT CHECKER", fill=ACCENT, font=get_font(20, bold=True, mono=True))
    d.text((cx + 40, cy + 74), "Audit All 6 AI Crawlers + JSON-LD", fill=INK, font=get_font(30, bold=True))

    bots = [
        ("GPTBot", "BLOCKED", FAIL_BG, FAIL_FG, "ChatGPT Search & training crawler"),
        ("PerplexityBot", "BLOCKED", FAIL_BG, FAIL_FG, "Perplexity AI answer citations"),
        ("ClaudeBot", "ALLOWED", PASS_BG, PASS_FG, "Anthropic web discovery crawler"),
        ("/llms.txt File", "MISSING", WARN_BG, WARN_FG, "Auto-generates ready-to-paste starter file"),
    ]
    ry = cy + 150
    for name, st, bg, fg, desc in bots:
        d.rounded_rectangle([cx + 40, ry, cx + cw - 40, ry + 104], radius=12, fill=SURFACE, outline=LINE, width=1)
        d.text((cx + 66, ry + 20), name, fill=INK, font=get_font(26, bold=True, mono=True))
        draw_badge(d, cx + cw - 205, ry + 24, st, bg, fg)
        d.text((cx + 66, ry + 62), desc, fill=MUTED, font=get_font(20))
        ry += 120

    d.rounded_rectangle([72, 1260, w - 72, 1412], radius=18, fill=ACCENT)
    d.text((112, 1290), "Check Any Domain Free (No Signup)", fill=SURFACE, font=get_font(36, bold=True))
    d.text((112, 1348), "pitchscope.louis-gilson.workers.dev/ai-search-audit", fill=SURFACE, font=get_font(21, bold=True, mono=True))

    img.save(STORE / "pinterest-pin-2-geo-llmstxt.png", "PNG")


def generate_pinterest_pin_pitch():
    w, h = 1000, 1500
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, w, 18], fill=PASS_FG)

    icon = draw_brand_icon(74).convert("RGB")
    img.paste(icon, (72, 72))
    d.text((166, 86), "PitchScope", fill=INK, font=get_font(42, bold=True))

    d.text((72, 196), "FREE AGENCY COLD OUTREACH GENERATOR", fill=PASS_FG, font=get_font(22, bold=True, mono=True))
    d.text((72, 244), "Turn Any URL Into", fill=INK, font=get_font(74, bold=True))
    d.text((72, 326), "3 Proof-Backed", fill=INK, font=get_font(74, bold=True))
    d.text((72, 408), "Client Pitch Emails", fill=PASS_FG, font=get_font(74, bold=True))

    cx, cy, cw, ch = 72, 540, 856, 656
    d.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=22, fill=SURFACE, outline=INK, width=3)
    d.text((cx + 40, cy + 36), "PASTE PROSPECT URL -> GET 3 REAL ANGLES", fill=MUTED, font=get_font(20, bold=True, mono=True))

    angles = [
        ("ANGLE 1", "AI Search & GEO Visibility", "Cites blocked AI bots, missing /llms.txt & JSON-LD"),
        ("ANGLE 2", "Conversion & Lead Leaks", "Flags missing hero CTA, form friction & tracking gaps"),
        ("ANGLE 3", "WCAG 2.2 & Speed Quick Wins", "Highlights low contrast, slow TTFB & unlabeled fields"),
    ]
    ry = cy + 106
    for tag, title, sub in angles:
        d.rounded_rectangle([cx + 40, ry, cx + cw - 40, ry + 150], radius=14, fill=PAPER, outline=LINE, width=1)
        draw_badge(d, cx + 66, ry + 22, tag, PASS_BG, PASS_FG)
        d.text((cx + 66, ry + 62), title, fill=INK, font=get_font(28, bold=True))
        d.text((cx + 66, ry + 102), sub, fill=MUTED, font=get_font(21))
        ry += 170

    d.rounded_rectangle([72, 1260, w - 72, 1412], radius=18, fill=INK)
    d.text((112, 1290), "Generate Free Client Pitches Now", fill=SURFACE, font=get_font(36, bold=True))
    d.text((112, 1348), "pitchscope.louis-gilson.workers.dev/agency-pitch-generator", fill=(253, 186, 116), font=get_font(19, bold=True, mono=True))

    img.save(STORE / "pinterest-pin-3-agency-pitch.png", "PNG")


if __name__ == "__main__":
    generate_icons()
    generate_og_image()
    generate_promo_tile()
    generate_screenshot_1()
    generate_screenshot_2()
    generate_screenshot_3()
    generate_pinterest_pin()
    generate_pinterest_pin_geo()
    generate_pinterest_pin_pitch()
    print("Generated all PitchScope icons, OG image, promo tile, 3 screenshots, and 3 Pinterest pins.")
