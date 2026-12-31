"""Draws the pixel pictures in public/art. Run: python3 tools/pixel-art.py
Everything is drawn here from shapes, so the art is our own."""
import math, random
from PIL import Image

NAVY, DEEP, BLUE, SKY, PALE, WHITE = (31,45,140), (52,78,184), (90,141,240), (166,200,251), (226,238,255), (246,249,255)
INK, PANEL = (11,13,20), (23,26,37)
BAYER = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]
dith = lambda x, y, t: t > (BAYER[y % 4][x % 4] + 0.5) / 16

def mix(a, b, t): return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))

def sky(img, stops, height):
    """Bands of colour that melt into each other with a checker dither."""
    w = img.width
    px = img.load()
    for y in range(height):
        f = y / max(1, height - 1)
        for i in range(len(stops) - 1):
            a, b = stops[i], stops[i + 1]
            if a[0] <= f <= b[0]:
                t = (f - a[0]) / max(1e-6, b[0] - a[0])
                for x in range(w):
                    # four steps between each pair keeps the bands soft but clearly pixel
                    step = t * 4
                    low = math.floor(step) / 4
                    c = mix(a[1], b[1], min(1, low + (0.25 if dith(x, y, step % 1) else 0)))
                    px[x, y] = c + (255,)
                break

def cloud(img, cx, base, scale, seed, tone=(WHITE, PALE, SKY)):
    rnd = random.Random(seed)
    blobs = []
    for i in range(7):
        r = scale * (0.55 + rnd.random() * 0.55) * (1 - abs(i - 3) * 0.13)
        blobs.append((cx + (i - 3) * scale * 0.72 + rnd.uniform(-2, 2), base - r * 0.55, r))
    px = img.load()
    top = min(y - r for _, y, r in blobs)
    for y in range(max(0, int(top)), min(img.height, int(base) + 1)):
        for x in range(max(0, int(cx - scale * 4)), min(img.width, int(cx + scale * 4))):
            best = None
            for bx, by, r in blobs:
                d = math.hypot(x - bx, y - by)
                if d <= r:
                    # light comes from the top left
                    lit = ((by - y) + (bx - x) * 0.4) / r
                    best = lit if best is None else max(best, lit)
            if best is None: continue
            depth = (base - y) / max(1, base - top)
            v = best * 0.6 + depth
            if v > 0.62: c = tone[0]
            elif v > 0.42: c = tone[0] if dith(x, y, (v - 0.42) / 0.2) else tone[1]
            elif v > 0.22: c = tone[1] if dith(x, y, (v - 0.22) / 0.2) else tone[2]
            else: c = tone[2]
            px[x, y] = c + (255,)

def rect(img, x, y, w, h, c):
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(img.width, x + w), min(img.height, y + h)
    if x1 > x0 and y1 > y0: img.paste(c + (255,), (x0, y0, x1, y1))

def city(img, horizon, seed, colour, lit, lo, hi, chance):
    rnd = random.Random(seed)
    x = -4
    while x < img.width:
        w, h = rnd.randint(10, 24), rnd.randint(lo, hi)
        rect(img, x, horizon - h, w, h + 60, colour)
        kind = rnd.random()
        if kind < 0.3: rect(img, x + w // 2 - 3, horizon - h - 4, 6, 4, colour)      # water tank
        elif kind < 0.45: rect(img, x + w // 3, horizon - h - 9, 1, 9, colour)       # aerial
        for wy in range(horizon - h + 3, horizon - 2, 5):
            for wx in range(x + 2, x + w - 3, 4):
                if rnd.random() < chance: rect(img, wx, wy, 2, 2, lit)
        x += w + rnd.randint(0, 2)

def kite(img, x, y, s):
    px = img.load()
    for dy in range(-s, s + 1):
        half = s - abs(dy)
        for dx in range(-half, half + 1):
            if 0 <= x + dx < img.width and 0 <= y + dy < img.height:
                px[x + dx, y + dy] = (WHITE if dx < 0 else SKY) + (255,)
    for dy in range(-s, s + 1): px[x, y + dy] = NAVY + (255,)
    for dx in range(-s, s + 1): px[x + dx, y] = NAVY + (255,)
    for i in range(1, s * 5):
        tx, ty = x + round(math.sin(i / 3.2) * 2) - i // 3, y + s + i
        if 0 <= tx < img.width and 0 <= ty < img.height and i % 2: px[tx, ty] = PALE + (255,)

def tank(img, x, base):
    """A rooftop water tank on a stand."""
    top = base - 44
    rect(img, x + 3, base - 10, 2, 10, INK); rect(img, x + 27, base - 10, 2, 10, INK); rect(img, x + 1, base - 11, 30, 2, INK)
    rect(img, x + 2, top + 5, 28, 28, (30, 36, 74))
    rect(img, x + 5, top + 2, 22, 3, (30, 36, 74)); rect(img, x + 12, top, 8, 2, INK)
    for band in (top + 11, top + 19, top + 27):
        rect(img, x + 2, band, 28, 1, (62, 76, 138))
    rect(img, x + 5, top + 6, 2, 26, (74, 90, 160))

def cassette(img, x, y):
    """A tape deck on the ledge: the B side."""
    rect(img, x, y, 46, 28, INK); rect(img, x + 1, y + 1, 44, 26, (44, 52, 92))
    rect(img, x + 4, y + 4, 38, 13, PALE); rect(img, x + 4, y + 4, 38, 3, BLUE)
    rect(img, x + 11, y + 9, 24, 6, NAVY)
    for cx in (x + 14, x + 31):
        rect(img, cx - 2, y + 10, 4, 4, WHITE); rect(img, cx - 1, y + 11, 2, 2, INK)
    for i in range(6): rect(img, x + 8 + i * 5, y + 20, 3, 4, SKY if i % 2 else WHITE)
    rect(img, x + 6, y - 2, 6, 2, SKY); rect(img, x + 15, y - 2, 6, 2, WHITE)

def lights(img, x0, x1, y, sag):
    px = img.load()
    n = x1 - x0
    for i in range(n + 1):
        x = x0 + i
        yy = round(y + math.sin(math.pi * i / n) * sag)
        if 0 <= x < img.width and 0 <= yy < img.height - 3:
            px[x, yy] = INK + (255,)
            if i % 13 == 6:
                rect(img, x - 1, yy + 1, 3, 3, (255, 236, 170))
                px[x, yy + 2] = WHITE + (255,)

def hero(w, h, name, wide):
    img = Image.new("RGBA", (w, h))
    horizon = h - (58 if wide else 82)
    sky(img, [(0, NAVY), (0.34, DEEP), (0.62, BLUE), (0.86, SKY), (1, PALE)], h)
    rnd = random.Random(7)
    px = img.load()
    for _ in range(w * h // 900):
        x, y = rnd.randrange(w), rnd.randrange(int(h * 0.34))
        px[x, y] = (PALE if rnd.random() < 0.7 else WHITE) + (255,)
    if wide:
        cloud(img, 38, 150, 21, 1); cloud(img, 432, 128, 24, 5); cloud(img, 118, 196, 17, 9)
        cloud(img, 372, 196, 18, 3); cloud(img, 240, 214, 13, 11); cloud(img, 46, 92, 7, 4)
    else:
        cloud(img, 10, 190, 17, 1); cloud(img, 188, 166, 19, 5); cloud(img, 96, 232, 13, 9); cloud(img, 52, 150, 6, 4)
    city(img, horizon, 21, (96, 130, 214), PALE, 14, 40 if wide else 46, 0.12)
    city(img, horizon + 14, 8, (43, 62, 150), (255, 232, 168), 8, 30, 0.16)
    # the roof we are standing on
    floor = h - (26 if wide else 54)
    rect(img, 0, floor - 6, w, h - floor + 6, PANEL)
    rect(img, 0, floor - 6, w, 2, (74, 88, 150))
    rnd = random.Random(3)
    for y in range(floor, h, 6):
        for x in range(((y // 6) % 2) * 8 - 8, w, 16):
            rect(img, x, y, 1, 6, INK)
        rect(img, 0, y, w, 1, INK)
    if wide:
        tank(img, 34, floor - 6)
        cassette(img, w - 86, floor - 34)
        rect(img, w - 30, floor - 60, 1, 54, INK); lights(img, w - 190, w - 30, floor - 60, 14)
        kite(img, 392, 62, 9)
    else:
        cassette(img, w - 58, floor - 34)
        rect(img, 8, floor - 64, 1, 58, INK); lights(img, 8, 96, floor - 62, 12)
        kite(img, 132, 180, 7)
    img.convert("RGB").save(f"public/art/{name}.png", optimize=True)

def clouds_strip():
    img = Image.new("RGBA", (320, 46), (0, 0, 0, 0))
    for i, (x, s) in enumerate([(16, 13), (78, 9), (142, 16), (214, 10), (270, 14), (318, 9)]):
        cloud(img, x, 45, s, 20 + i)
    img.save("public/art/clouds.png", optimize=True)

def globe():
    r = 118
    img = Image.new("RGBA", (r * 2 + 2, r + 30), (0, 0, 0, 0))
    px = img.load()
    rnd = random.Random(12)
    land = [(rnd.uniform(-0.9, 0.9), rnd.uniform(-1.0, 0.1), rnd.uniform(0.08, 0.24)) for _ in range(34)]
    for y in range(img.height):
        for x in range(img.width):
            nx, ny = (x - r - 1) / r, (y - r - 1) / r
            d = math.hypot(nx, ny)
            if d > 1: continue
            wob = math.sin(x * 0.31) * 0.022 + math.sin(y * 0.47 + x * 0.11) * 0.025 + math.sin((x - y) * 0.19) * 0.018
            ground = any(math.hypot(nx - lx, (ny - ly) * 1.5) + wob < lr for lx, ly, lr in land)
            light = -(nx * 0.45 + ny * 0.75) + (1 - d * d) * 0.45
            ramp = [(58, 92, 196), (110, 152, 238), SKY, PALE] if ground else [NAVY, DEEP, (66, 106, 214), BLUE]
            v = max(0, min(0.999, light * 0.72 + 0.12)) * 3
            i = int(v)
            if dith(x, y, v - i): i = min(3, i + 1)
            px[x, y] = ramp[i] + (255,)
            if not ground and rnd.random() < 0.012: px[x, y] = SKY + (255,)
    img.save("public/art/globe.png", optimize=True)

hero(480, 290, "roof-wide", True)
hero(200, 372, "roof-tall", False)
clouds_strip()
globe()

# The app's own mark, a cassette, as the home-screen icons.
MARK = ["################", "#..............#", "#.############.#", "#.#..........#.#", "#.#.##....##.#.#",
        "#.#.##....##.#.#", "#.#..........#.#", "#.############.#", "#....######....#", "#...#.#..#.#...#", "################"]

def icon(size):
    img = Image.new("RGB", (size, size), NAVY)
    cell = size * 2 // 3 // 16
    left, top = (size - cell * 16) // 2, (size - cell * len(MARK)) // 2
    for y, row in enumerate(MARK):
        for x, c in enumerate(row):
            if c == "#":
                img.paste((246, 249, 255), (left + x * cell, top + y * cell, left + (x + 1) * cell, top + (y + 1) * cell))
    img.save(f"public/icon-{size}.png", optimize=True)

icon(192)
icon(512)
