"""Bindings of the old books: an atlas of 8 x 4 cells, each a cover, a spine and a cover side by side
(shares .36, .28, .36). The last cell is the edge of a block of pages.
Run from the project root: python build/textures/books.py"""
import cv2
import numpy as np

W, H, COLS, ROWS = 128, 256, 8, 4
rng = np.random.default_rng(1902)
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = (x + .5) / W, (y + .5) / H


def noise(sx, sy):
    n = cv2.GaussianBlur(rng.standard_normal((H * 2, W * 2)).astype(np.float32), (0, 0), sigmaX=sx, sigmaY=sy)[H // 2:H // 2 + H, W // 2:W // 2 + W]
    return (n - n.mean()) / n.std()


def smooth(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


lin = lambda c: (np.array(c, np.float32) / 255) ** 2.2
gold, paper = lin((150, 118, 62)), lin((186, 160, 118))
# colour, kind: l leather with raised bands, c cloth, p paper boards; ornament colour or label colour
designs = [
    ((150, 118, 76), 'p', None), ((52, 54, 58), 'l', (120, 104, 78)), ((122, 88, 50), 'c', None), ((82, 38, 32), 'l', None),
    ((40, 38, 38), 'c', (140, 124, 96)), ((112, 68, 46), 'c', None), ((74, 70, 56), 'c', None), ((58, 54, 48), 'c', (158, 138, 104)),
    ((70, 44, 34), 'l', (132, 82, 48)), ((104, 50, 38), 'c', None), ((78, 64, 44), 'c', (120, 98, 60)), ((92, 78, 40), 'c', None),
    ((78, 54, 36), 'c', None), ((44, 50, 52), 'c', (128, 122, 108)), ((112, 38, 36), 'c', None), ((132, 92, 56), 'c', (164, 134, 92)),
    ((108, 34, 30), 'c', None), ((92, 86, 70), 'l', (34, 34, 36)), ((152, 108, 70), 'c', None), ((98, 52, 40), 'l', (150, 92, 52)),
    ((52, 54, 44), 'c', (112, 100, 72)), ((92, 38, 32), 'l', (150, 110, 58)), ((38, 40, 40), 'l', (96, 80, 50)), ((104, 84, 58), 'p', None),
    ((116, 94, 60), 'p', (60, 46, 34)), ((50, 58, 54), 'c', None), ((100, 50, 38), 'l', None), ((142, 110, 56), 'c', None),
    ((64, 44, 34), 'c', (140, 112, 78)), ((108, 54, 38), 'c', None), ((78, 78, 78), 'c', (146, 128, 98)), None]
sheet = np.zeros((H * ROWS, W * COLS, 3), np.float32)
rough = np.zeros((H * ROWS, W * COLS), np.float32)
for i, design in enumerate(designs):
    if design is None:
        lines = noise(.45, 30) * .16 + noise(1.6, 40) * .10 + noise(14, 30) * .10
        c = lin((158, 128, 88)) * np.exp(lines - .35 * smooth(.93, 1, u) - .35 * smooth(.07, 0, u))[..., None]
        r = np.full((H, W), .95)
    else:
        base, kind, mark = design
        base = lin(base)
        spine = np.clip((u - .36) / .28, 0, 1)
        on = (u > .36) & (u < .64)
        weave = noise(.5, .5) * (.10 if kind == 'c' else .05) + noise(5, 5) * .08 + noise(26, 34) * .26 + noise(9, 14) * .14
        c = base * np.exp(weave)[..., None]
        # Light has faded the spine, hands have darkened the middle of the covers.
        c = c * np.where(on, 1.12, .94 - .12 * np.exp(-((v - .5) / .3) ** 2))[..., None]
        ink = np.zeros((H, W), np.float32)
        if kind == 'l':
            for b in (.12, .30, .50, .70, .88):
                c *= (1 - .32 * np.exp(-((np.abs(v - b) - .016) / .006) ** 2) * on)[..., None]
                ink = np.maximum(ink, .75 * np.exp(-((np.abs(v - b) - .027) / .0035) ** 2) * on)
            if mark:
                patch = on * smooth(.325, .335, v) * (1 - smooth(.465, .475, v))
                c = c + (lin(mark) * np.exp(weave)[..., None] - c) * (patch * .9)[..., None]
        elif mark:
            for b in (.05, .075, .93):
                ink = np.maximum(ink, .8 * np.exp(-((v - b) / .004) ** 2) * on)
        # A worn title: short strokes across the spine, not letters.
        t0 = .35 if kind == 'l' else rng.uniform(.14, .24)
        for row in range(rng.integers(2, 5)):
            yy, half = t0 + .026 * row, rng.uniform(.18, .34)
            strokes = (np.sin(spine * rng.uniform(55, 80) + row * 7) + .6 * np.sin(spine * 131 + row)) > .1
            ink = np.maximum(ink, .85 * on * strokes * (np.abs(spine - .5) < half) * (np.abs(v - yy) < .008))
        ink *= np.clip(.55 + .45 * noise(6, 6), 0, 1)
        c = c + ((lin(mark) if mark and kind == 'c' else gold) - c) * (ink * .7)[..., None]
        # Rubbed hinges, head, foot and corners show the board and the thread.
        hinge = np.exp(-((u - .36) / .012) ** 2) + np.exp(-((u - .64) / .012) ** 2)
        side = smooth(.035, 0, np.minimum(v, 1 - v)) + .8 * smooth(.03, 0, np.minimum(u, 1 - u))
        worn = np.clip((.75 * hinge + 1.1 * side) * (.55 + .5 * noise(4, 9)) + .5 * smooth(1.7, 2.6, noise(2.5, 7)), 0, 1)
        c = c + (paper * .42 + base * .6 - c) * (np.clip(worn * 1.25, 0, 1) * .7)[..., None]
        # Scuffs and rubbed nap on the covers, a grey bloom of dust and mould.
        scuff = smooth(.7, 2.0, noise(3, 9) * .7 + noise(14, 20) * .7)
        c = c + (c.mean(-1, keepdims=True) * np.array([1.9, 1.7, 1.45]) + .010 - c) * (scuff * .5)[..., None]
        c = c * np.exp(-.8 * smooth(.5, 2.0, noise(12, 16)))[..., None]
        r = np.clip((.55 if kind == 'l' else .82) + .15 * worn + .05 * weave, .4, 1)
    p, q = (i // COLS) * H, (i % COLS) * W
    sheet[p:p + H, q:q + W] = c
    rough[p:p + H, q:q + W] = r
# Old dyes: dull and brown.
sheet = sheet * .72 + .004
sheet = sheet + (sheet.mean(-1, keepdims=True) * np.array([1.22, 1.0, .74]) - sheet) * .48
cv2.imwrite('src/assets/textures/books.webp', (np.clip(sheet, 0, 1) ** (1 / 2.2) * 255).round().astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 92])
