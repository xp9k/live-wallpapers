"""Layers of the 2.5D picture. Run from the project root after build/picture/bake.cjs.

source/plate.png     the painted room, source/backdrop.png the same without curtains and near leaves
outlines.json        right curtain and near leaves on the plate
.cache/picture       the three-dimensional room without curtains, its left curtain and the cloth motion
Writes src/assets/picture.
"""
import base64
import json
import cv2
import numpy as np

HERE, RAW, OUT = 'build/picture/', '.cache/picture/', 'src/assets/picture/'
W, H = 3840, 2160
read = lambda name: cv2.imread(name)[:, :, :3].astype(np.float32) / 255
smooth = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
linear = lambda c: np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
encode = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
outlines = json.load(open(HERE + 'outlines.json'))


def save(name, picture, quality):
    # cv2 keeps the colours under transparent pixels only in lossless files: see dilate().
    data = (np.clip(picture, 0, 1) * 255 + .5).astype(np.uint8)
    cv2.imwrite(OUT + name + '.webp', data, [cv2.IMWRITE_WEBP_QUALITY, quality])


def polygon(points, blur):
    mask = np.zeros((H, W), np.uint8)
    shape = np.array(points, np.float32).reshape(-1, 2)
    cv2.fillPoly(mask, [np.round(shape * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), blur)


def dilate(colour, cover, sigma=6):
    """Colour of the nearest opaque places under the transparent ones."""
    solid = (cover > .6).astype(np.float32)
    out = colour * solid[..., None]
    for s in (1.5, sigma, sigma * 5):
        weight = cv2.GaussianBlur(solid, (0, 0), s)
        around = cv2.GaussianBlur(colour * solid[..., None], (0, 0), s) / np.maximum(weight, 1e-4)[..., None]
        fill = (out.sum(2) == 0) & (weight > 1e-3)
        out[fill] = around[fill]
    return out


plate = read(HERE + 'source/plate.png')
backdrop = read(HERE + 'source/backdrop.png')
room = read(RAW + 'room.png')

# --- The still room -----------------------------------------------------------------------
# The backdrop starts at column 1320: under the right curtain and the near leaves it is right.
still = plate.copy()
hidden = np.zeros((H, W), np.float32)
for leaf in outlines['leaves']:
    hidden = np.maximum(hidden, polygon(leaf['outline'], 1.5))
hidden = np.maximum(cv2.dilate(hidden, np.ones((9, 9))), xs > 3060)
full = plate.copy()
full[:, 1320:3640] = backdrop[:, :2320]
still += (full - still) * hidden[..., None]
# Behind the left curtain stands the three-dimensional room. Its light follows the painting
# along the left panes, row by row.
strip = slice(2086, 2176)
def tone(p, sigma):
    row = p[:, strip].mean((1, 2))[:, None].astype(np.float32)
    return cv2.GaussianBlur(np.repeat(row, 3, 1), (0, 0), sigmaX=1, sigmaY=sigma)[:, :1, None]


ratio = lambda sigma: np.clip(tone(still, sigma) / np.maximum(tone(room, sigma), .02), .75, 1.5)
board = smooth(1600, 1660, ys)[:, :1, None]
gain = ratio(80) * (1 - board) + ratio(14) * board
panes = smooth(1860, 1900, xs)[..., None]
behind = room * (1 + (gain - 1) * panes)
# The seam runs where both pictures agree best.
low, high = 2052, 2176
cost = np.abs(cv2.GaussianBlur(still - behind, (0, 0), 2)[:, low:high]).sum(2)
total = cost.copy()
for y in range(1, H):
    above = np.pad(total[y - 1], 2, constant_values=1e9)
    total[y] += np.min([above[k:k + high - low] + .02 * abs(k - 2) for k in range(5)], 0)
seam = np.zeros(H, np.float32)
at = int(total[-1].argmin())
for y in range(H - 1, -1, -1):
    seam[y] = at + low
    if y:
        a, b = max(0, at - 2), min(high - low, at + 3)
        at = a + int(total[y - 1, a:b].argmin())
seam = cv2.GaussianBlur(seam[:, None], (1, 9), 0)[:, 0]
wide = 5 + 40 * smooth(1700, 1800, ys)
share = 1 - smooth(-1, 1, (xs - seam[:, None]) / wide)
# On the wall the join lies in the dark beside the curtain.
share *= smooth(1230, 1350, xs)
still = still * (1 - share[..., None]) + behind * share[..., None]
# The right side of the window goes on behind the other curtain, down to the sill.
beside = smooth(3085, 3135, xs) * (1 - smooth(3290, 3320, xs)) * (1 - smooth(1660, 1700, ys))
tint = cv2.GaussianBlur(still[:, 3060:3100].mean((1, 2))[:, None], (0, 0), sigmaX=.1, sigmaY=160) \
    / cv2.GaussianBlur(room[:, 3100:3200].mean((1, 2))[:, None], (0, 0), sigmaX=.1, sigmaY=160)
still = still * (1 - beside[..., None]) + room * np.clip(tint, .6, 1.3)[..., None] * beside[..., None]
save('room', still, 93)

# --- Left curtain -------------------------------------------------------------------------
left = slice(1330, 2114)
shot = lambda name: np.fromfile(RAW + name, np.float32).reshape(H, W, 4)[::-1, :, 2::-1]
black, white = shot('cloth-black.raw'), shot('cloth-white.raw')
cover = np.clip(1 - (white - black).mean(2), 0, 1)
off = ((xs + .5) / W - .62) ** 2 + ((1 - (ys + .5) / H - .45) * .8) ** 2
# The same development as in src/shaders/develop.frag.
v = np.maximum(black / (1 + 1.6 * off)[..., None] * 3.75, 0) ** 1.2
light = .62 * v / (1 + v)
colour = light / np.maximum(cover, .02)[..., None]
print('left curtain, light above white:', float((colour[:, left].max(2)[cover[:, left] > .1] > 1).mean()))
colour = dilate(encode(np.clip(colour, 0, 1)), cover)
save('curtain-left', np.dstack([colour, cover])[:, left], 90)

# --- Right curtain and its shadow ---------------------------------------------------------
right = slice(3120, 3600)
sewn = polygon(outlines['curtain'], .8)
sewn = smooth(.3, .75, sewn)
save('curtain-right', np.dstack([dilate(plate, sewn), sewn])[:, right], 90)

# --- Near leaves, each on its own card ----------------------------------------------------
margin, atlas, cards = 6, np.zeros((1024, 1024, 4), np.float32), []
boxes = []
for n, leaf in enumerate(outlines['leaves']):
    shape = np.array(leaf['outline'], np.float32).reshape(-1, 2)
    x0, y0 = np.floor(shape.min(0)).astype(int) - margin
    x1, y1 = np.ceil(shape.max(0)).astype(int) + margin
    boxes.append((y1 - y0, n, x0, y0, x1, y1))
px = py = line = 0
for height, n, x0, y0, x1, y1 in sorted(boxes, reverse=True):
    if px + x1 - x0 > 1024:
        px, py, line = 0, py + line, 0
    leaf = outlines['leaves'][n]
    mask = polygon(leaf['outline'], .7) * (xs < leaf.get('right', W))
    tile = np.dstack([dilate(plate, mask), smooth(.3, .75, mask)])[y0:y1, x0:x1]
    atlas[py:py + y1 - y0, px:px + x1 - x0] = tile
    cards.append((n, [int(k) for k in (x0, y0, x1 - x0, y1 - y0, px, py, *leaf['stalk'])]))
    px, line = px + x1 - x0, max(line, height)
rows = py + line
assert rows <= 1024, rows
save('leaves', atlas, 92)

# --- Light map, red to blue (cv2 writes them backwards): shadow of the right curtain, greenery that stirs, brightness for the night ---
composed = linear(still)
c = cover[..., None] * (xs < 2114)[..., None]
composed = np.where((xs < 2114)[..., None], light, 0) + composed * (1 - c)
composed = composed * (1 - sewn[..., None]) + linear(plate) * sewn[..., None]
glow = encode(composed) @ np.array([.0722, .7152, .2126], np.float32)
small = lambda p: cv2.resize(p, (960, 540), interpolation=cv2.INTER_AREA)
green = np.maximum(polygon([2306, 1150, 2400, 1096, 2462, 1086, 2462, 1440, 2306, 1440], 18),
                   polygon([2112, 1230, 2152, 1230, 2152, 1540, 2112, 1540], 18))
save('light', np.dstack([small(cv2.GaussianBlur(glow, (0, 0), 6)), small(green), small(polygon(outlines['curtain'], 17))]), 95)
save('panes', small(np.clip((shot('panes-white.raw') - shot('panes-black.raw')).mean(2), 0, 1)), 90)
cv2.imwrite(RAW + 'composed.png', (np.clip(encode(composed), 0, 1) * 255).astype(np.uint8))

# --- Motion ---------------------------------------------------------------------------------
record = json.load(open(RAW + 'motion.json'))
LOOP, MODES, GRID, REACH = 60, 14, (18, 22), .4
pack = lambda a: base64.b64encode(a.tobytes()).decode()
nets = []
for name, net, part in (('left', record['nets'][0], left), ('right', record['nets'][1], right)):
    count = net['columns'] * net['rows']
    data = np.fromfile(RAW + f'motion-{name}.raw', np.float32).reshape(-1, count, 4)
    rest, frames = data[0], data[1:]
    gx = np.linspace(part.start, part.stop, GRID[0])
    gy = np.linspace(0, H, GRID[1])
    node = np.stack(np.meshgrid(gx, gy), -1).reshape(-1, 1, 2)
    way = node - rest[None, :, :2]
    # The eye sees the front folds: they lead, those behind them follow.
    front = np.exp((rest[:, 2] - rest[:, 2].max()) / .03)
    near = lambda sx, sy: np.exp(-(way[..., 0] / sx) ** 2 - (way[..., 1] / sy) ** 2)
    weight = (near(48, 90) + 1e-4 * near(90, 160) + 1e-9 * near(400, 500)) * front
    weight /= weight.sum(1, keepdims=True)
    move = frames[..., :2] - rest[None, :, :2]
    shine = np.log(np.clip((frames[..., 3] + .05) / (rest[:, 3] + .05), .5, 2))
    field = np.stack([np.einsum('nk,fk->fn', weight, m) for m in (move[..., 0], move[..., 1], shine * 60)], -1)
    # A picture of cloth stretches less than cloth: the folds must never turn over.
    squeeze = np.diff(field.reshape(-1, GRID[1], GRID[0], 3)[..., 0], axis=2) / np.diff(gx)[0]
    print(name, 'reach, px', np.percentile(field[..., 0], [.1, 1, 50, 99, 99.9]).round(), 'squeeze', np.percentile(squeeze, [.01, .1, 1, 99, 99.9]).round(2))
    field *= np.array([REACH, REACH, .6])
    # The end of the record melts into its beginning.
    n, tail = LOOP * record['rate'], len(frames) - LOOP * record['rate']
    k = smooth(0, 1, (np.arange(tail) + .5) / tail)[:, None, None]
    loop = field[:n].copy()
    loop[:tail] = field[n:n + tail] * (1 - k) + field[:tail] * k
    flat = loop.reshape(n, -1)
    u, s, vt = np.linalg.svd(flat, full_matrices=False)
    curve, mode = u[:, :MODES] * s[:MODES], vt[:MODES]
    print(name, 'x', loop[..., 0].min(), loop[..., 0].max(), 'y', loop[..., 1].min(), loop[..., 1].max(),
          'light', np.exp(loop[..., 2].min() / 60), np.exp(loop[..., 2].max() / 60),
          'left over, px:', np.abs(flat - curve @ mode).max(),
          'narrowest', 1 + (np.diff(loop.reshape(n, GRID[1], GRID[0], 3)[..., 0], axis=2) / np.diff(gx)[0]).min())
    peak = np.abs(mode).max(1, keepdims=True)
    curve = curve * peak.T
    scale = float(np.abs(curve).max())
    nets.append({'area': [part.start, 0, part.stop - part.start, H], 'scale': scale,
                 'modes': pack(np.round(mode / peak * 127).astype(np.int8)),
                 'curves': pack(np.round(curve / scale * 32767).astype('<i2'))})
# Leaves in the order of outlines.json: later ones hang in front.
json.dump({'grid': GRID, 'count': MODES, 'rate': record['rate'], 'frames': LOOP * record['rate'],
           'left': nets[0], 'right': nets[1], 'leaves': [card for _, card in sorted(cards)]},
          open(OUT + 'motion.json', 'w', newline='\n'), separators=(',', ':'))
