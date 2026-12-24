# Packs what bake.cjs took from the three-dimensional cave into the pictures of the 2.5D version:
# .cache/picture -> src/assets/picture. All pictures start at the top left.
import json
from pathlib import Path

import cv2
import numpy as np

root = Path(__file__).resolve().parents[2]
raw, out = root / '.cache/picture', root / 'src/assets/picture'
out.mkdir(parents=True, exist_ok=True)
scene = json.loads((raw / 'scene.json').read_text())
W, H = 2560, 1440
grey = np.float32([.2126, .7152, .0722])


def load(name, width=W, height=H, channels=4):
    data = np.fromfile(raw / f'{name}.raw', np.float32).reshape(height, width, channels)[::-1].copy()
    broken = ~np.isfinite(data).all(2)
    if broken.any():
        # A handful of points without a normal: they take the colour of their neighbours.
        data[broken] = 0
        near = cv2.blur(data, (5, 5)) / np.maximum(cv2.blur((~broken).astype(np.float32), (5, 5)), .04)[..., None]
        data[broken] = near.reshape(data.shape)[broken]
    return data


def save(name, picture, quality=90):
    """0..1; colours are red, green, blue. Quality 101 keeps every bit."""
    picture = np.clip(picture * 255 + .5, 0, 255).astype(np.uint8) if picture.dtype != np.uint8 else picture
    if picture.ndim == 3:
        picture = picture[..., ::-1]
    cv2.imwrite(str(out / f'{name}.webp'), picture, [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(name, picture.shape, round((out / f'{name}.webp').stat().st_size / 1024), 'KiB')


scale = {}


def curve(name, light, top):
    scale[name] = float(top)
    return np.clip(light / top, 0, 1) ** (1 / 2.2)


# Light that comes back of a white sky.
sky = np.maximum(load('sky')[..., :3], 0) / scene['white']
save('sky', curve('sky', sky, np.percentile(sky, 99.97)), 92)

# Light that comes back of the bare beam goes with the cosine between the beam and one direction.
# The beam turns in one plane, so its angle there and the strongest answer say everything.
angles = np.radians(np.float32(scene['angles']))[:, None, None]
shots = np.stack([np.maximum(load(f'direct-{k}')[..., :3], 0) for k in range(len(angles))])
light = shots @ grey
seen, s, c = light > 1e-4, np.sin(angles), np.cos(angles)
ss, sc, cc = (seen * s * s).sum(0), (seen * s * c).sum(0), (seen * c * c).sum(0)
x, y = (light * s).sum(0), (light * c).sum(0)
det = ss * cc - sc * sc
good = det > 1e-2
p = np.where(good, (cc * x - sc * y) / np.maximum(det, 1e-2), x)
q = np.where(good, (ss * y - sc * x) / np.maximum(det, 1e-2), y)
facing, strength = np.arctan2(p, q), np.hypot(p, q)
strength[np.abs(facing) > np.radians(168)] = 0
hue = shots.sum(0) / np.maximum(light.sum(0), 1e-5)[..., None]
beam = hue * np.minimum(strength, np.percentile(strength, 99.95))[..., None]
save('beam', curve('beam', beam, np.percentile(beam, 99.95)), 90)
save('facing', facing / (2 * np.pi) + .5, 90)

# When the beam comes to a pixel and when it leaves: the two longest times, 12 bits each.
steps = scene['shares']
begins, ends = np.zeros((2, H, W), np.float32), np.zeros((2, H, W), np.float32)
start, before = np.full((H, W), -1, np.float32), np.zeros((H, W), np.float32)
width = []


def keep(where, first, last):
    long = last - first
    for slot in (0, 1):
        better = where & (long > ends[slot] - begins[slot])
        if slot == 0:
            begins[1][better], ends[1][better] = begins[0][better], ends[0][better]
        begins[slot][better], ends[slot][better] = first[better], last[better]
        where = where & ~better


for k in range(steps + 1):
    now = np.zeros((H, W), np.float32) if k == steps else \
        np.fromfile(raw / f'share-{k}.raw', np.uint8).reshape(H, W)[::-1].astype(np.float32) / 255
    crossing = k - 1 + (.5 - before) / np.where(now == before, 1, now - before)
    rises, falls = (now > .5) & (before <= .5), (now <= .5) & (before > .5)
    start[rises] = crossing[rises]
    # A gap of a moment is a hair before the light, not a shadow.
    keep(falls, start, crossing)
    width.append(((now > .1) & (now < .9)).sum() / max(1, rises.sum() + falls.sum()))
    before = now
print('soft edge in steps', np.median(width))
swap = (ends[1] > 0) & (begins[1] < begins[0])
for pair in (begins, ends):
    pair[0][swap], pair[1][swap] = pair[1][swap], pair[0][swap]


def calm(times, lit):
    """The soft edge was drawn with noise: neighbours agree on a time."""
    middle = cv2.medianBlur(times, 5)
    return np.where(lit & (np.abs(middle - times) < 3), middle, times)


for slot in (0, 1):
    lit = ends[slot] - begins[slot] > .6
    first, last = (np.where(lit, np.clip(calm(t[slot], lit) / (steps - 1) * 4095, 0, 4095), 0).round().astype(np.uint16) for t in (begins, ends))
    save(f'times-{slot + 1}', np.dstack([first >> 4, last >> 4, (first & 15) << 4 | last & 15]).astype(np.uint8), 101)

# What the walls throw back of the beam, against what they throw back of the sky.
small = np.maximum(cv2.resize(sky, (320, 180), interpolation=cv2.INTER_AREA), 2e-5)
tiles = [cv2.GaussianBlur(load(f'bounce-{k}', 320, 180, 3), (0, 0), 1.2) / cv2.GaussianBlur(small, (0, 0), 1.2) for k in range(scene['bounces'])]
tiles = np.stack(tiles)
save('bounce', curve('bounce', np.vstack([np.hstack(tiles[k:k + 4]) for k in range(0, 12, 4)]), np.percentile(tiles, 99.9)), 92)

# The visible air, one picture for every ten minutes; the last one is the air under the sky.
mists = [load(f'mist-{k}', 480, 270, 1)[..., 0] for k in range(scene['mists'])]
top = max(m.max() for m in mists)
under = load('mist-sky', 480, 270, 1)[..., 0]
scale['mistSky'] = float(under.max())
mists = [cv2.GaussianBlur(m, (0, 0), .8) / top for m in mists] + [under / under.max()]
mists += [np.zeros_like(under)] * (72 - len(mists))
scale['mist'] = float(top)
save('mist', np.vstack([np.hstack(mists[k:k + 8]) for k in range(0, 72, 8)]) ** .5, 88)
save('depth', np.clip(1.5 / load('depth', 1280, 720, 1)[..., 0], 0, 1), 95)

# Plants: their own light with the colours carried on beyond the edge, then cover, sway and number.
plants, sway = load('plant-sky'), load('sway')
cover = np.clip(plants[..., 3], 0, 1)


def spread(picture, cover):
    done, sums, weights = picture.copy(), picture * 1., cover * 1.
    for size in (3, 5, 9, 17, 33):
        a = cv2.blur(sums, (size, size)).reshape(picture.shape)
        b = cv2.blur(weights, (size, size))
        empty = (weights <= .02) & (b > 1e-4)
        done[empty] = a[empty] / b[empty][..., None]
        sums[empty], weights[empty] = done[empty], 1
    return done


own = np.where(cover[..., None] > .02, plants[..., :3] / np.maximum(cover, .02)[..., None], 0)
own = spread(own * (cover[..., None] > .02), (cover > .02).astype(np.float32)) / scene['white']
save('plants', curve('plants', own, np.percentile(own[cover > .5], 99.8)), 88)
move = np.where(cover[..., None] > .02, sway[..., :2] / np.maximum(cover, .02)[..., None], 0)
move = spread(move, (cover > .02).astype(np.float32))
scale['sway'] = float(np.percentile(move[..., 0][cover > .5], 99.8))
save('sway', np.dstack([cover, np.clip(move[..., 0] / scale['sway'], 0, 1), np.clip(move[..., 1], 0, 1)]), 101)
cell = 40
full = cv2.dilate(cover, np.ones((13, 13)))[:H // cell * cell].reshape(H // cell, cell, W // cell, cell).max((1, 3)) > .02
ratio = float(np.median((load('plant-direct')[..., :3] @ grey)[cover > .9] / np.maximum((own @ grey)[cover > .9], 1e-5)))

short = lambda v: round(v, 4) if isinstance(v, float) else [short(i) for i in v] if isinstance(v, list) else {k: short(i) for k, i in v.items()} if isinstance(v, dict) else v
(out / 'scene.json').write_text(json.dumps({
    'first': scene['first'], 'last': scene['last'], 'mists': scene['mists'], 'bounces': scene['bounces'],
    'scale': {k: round(v, 6) for k, v in scale.items()}, 'plantBeam': round(ratio, 3),
    'exposures': [round(float(np.log(v)), 4) for v in scene['exposures']], 'cells': [W // cell, H // cell],
    'plants': [int(i) for i in np.flatnonzero(full)], 'flies': short(scene['flies'])}, separators=(',', ':')) + '\n')
print(scale, 'plants in the beam', ratio, 'cells', full.sum(), 'of', full.size, (out / 'scene.json').stat().st_size)
