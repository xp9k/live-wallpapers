"""Packs the raw maps of render.cjs into src/assets/picture: python pack.py RAW OUT [--quick]

Every plate is cut to the rectangle that it fills. Colours stay colours (tone, glow); everything that
is a number is grey, several maps in one picture, so that no channel is stored at half size:
  form  one below the other: normal x, normal y (octahedral, 0..1), share of the open sky
  far   half size: logarithm of the distance, 0..1 between the two numbers of span
  sun-a, sun-b, ...  half size, in the front plate full size, four stations of light.js each: left and right above,
        left and right below
  light half size, the four circuits of the fir in the same way: v of e = v v / (1 - v v), light without colour
A plate with nothing in its middle is folded: "fold" tells which columns are left out of form, glow, sun and light.
The fir itself is no plate, see build/fir.
picture.json: rectangles, the pieces of each plate that can be seen, lamps, strings, clock.
Plates that were not drawn this time keep their pictures and their words in picture.json.
"""
import base64
import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np

raw, out = Path(sys.argv[1]), Path(sys.argv[2])
quick = '--quick' in sys.argv
model = json.loads((raw / 'model.json').read_text(encoding='utf-8'))
WIDTH, HEIGHT = model['size']
NAMES = ['far', 'middle', 'front']
QUALITY = {'tone': 90, 'form': 82, 'glow': 91, 'far': 94, 'sun': 77, 'light': 86}
# The front stands close to the eye: its stone is seen best.
BETTER = {'front': {'tone': 97, 'form': 95, 'sun': 92}, 'middle': {'tone': 94, 'form': 88, 'sun': 84}}
WHOLE_SUNS = {'front'}
CELL = max(8, WIDTH // 96)          # side of the pieces, pixels of the plate
NEAR, FAR = 3, 3000


def read(name, size=(WIDTH, HEIGHT)):
    file = raw / f'{name}.raw'
    if not file.exists() or file.stat().st_size != size[0] * size[1] * 4:
        return None
    return np.fromfile(file, np.uint8).reshape(size[1], size[0], 4)


def four(image):
    return np.vstack([np.hstack([image[..., 0], image[..., 1]]), np.hstack([image[..., 2], image[..., 3]])])


def spread(image, weight):
    """Colours run on beyond the edge, so that neither filters nor the packer mix in black."""
    image = image.astype(np.float32)
    if image.ndim == 2:
        image = image[..., None]
    w = (weight > 0).astype(np.float32)[..., None]
    levels = [(image * w, w)]
    while min(levels[-1][0].shape[:2]) > 2:
        c, k = levels[-1]
        size = ((c.shape[1] + 1) // 2, (c.shape[0] + 1) // 2)
        c2 = cv2.resize(c, size, interpolation=cv2.INTER_AREA).reshape(size[1], size[0], -1)
        k2 = cv2.resize(k, size, interpolation=cv2.INTER_AREA).reshape(size[1], size[0], 1)
        levels.append((c2, k2))
    full = None
    for c, k in reversed(levels):
        own = c / np.maximum(k, 1e-6)
        if full is None:
            full = np.where(k > 0, own, 128)
        else:
            up = cv2.resize(full, (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR).reshape(c.shape)
            full = np.where(k > 0, own, up)
    full = np.where(w > 0, image, full)
    return np.clip(full + .5, 0, 255).astype(np.uint8).squeeze()


def write(name, image, kind):
    file = out / f'{name}.webp'
    image = image[..., [2, 1, 0, 3][:image.shape[2]]] if image.ndim == 3 else image
    if not cv2.imwrite(str(file), image, [cv2.IMWRITE_WEBP_QUALITY, BETTER.get(name.split('-')[0], {}).get(kind, QUALITY[kind])]):
        raise RuntimeError(f'cannot write {file}')
    return file.stat().st_size


def shrink(image):
    return cv2.resize(image, (image.shape[1] // 2, image.shape[0] // 2), interpolation=cv2.INTER_AREA)


def gap(alpha):
    """The widest run of empty columns between two parts of a plate, a margin of it stays on either side."""
    full = np.nonzero(alpha.any(0))[0]
    if len(full) < 2:
        return None
    at = int(np.argmax(np.diff(full)))
    low, high = (int(full[at]) + 40) // 16 * 16, int(full[at + 1] - 24) // 16 * 16
    return (low, high) if high - low > 256 else None


def pieces(shown):
    """Rectangles of cells that hold anything: runs along a row, joined with equal runs below."""
    rows, columns = math.ceil(HEIGHT / CELL), math.ceil(WIDTH / CELL)
    padded = np.zeros((rows * CELL, columns * CELL), bool)
    padded[:HEIGHT, :WIDTH] = shown
    cells = padded.reshape(rows, CELL, columns, CELL).any((1, 3))
    done, live = [], {}
    for y in range(rows + 1):
        runs, x = [], 0
        while y < rows and x < columns:
            if cells[y, x]:
                start = x
                while x < columns and cells[y, x]:
                    x += 1
                runs.append((start, x))
            x += 1
        now = {}
        for run in runs:
            now[run] = live.pop(run, y)
        done += [[a, top, b - a, y - top] for (a, b), top in live.items()]
        live = now
    scale = CELL * 1280 / WIDTH
    return [[round(v * scale, 3) for v in one] for one in done]


tones = {name: read(name + '-tone') for name in NAMES}
covers = {name: tone[..., 3].copy() for name, tone in tones.items() if tone is not None}
kept = out / 'picture.json'
kept = json.loads(kept.read_text(encoding='utf-8')) if kept.exists() else {}
result = {'width': max(WIDTH, kept.get('width', 0)), 'height': max(HEIGHT, kept.get('height', 0)), 'plates': {}}
for name, plate in kept.get('plates', {}).items():
    if name in NAMES and name not in covers:
        result['plates'][name] = {'fine': kept['width'] / 1280, **plate}
total = 0
depths = {}
for index, name in enumerate(NAMES):
    if name not in covers:
        continue
    cover = covers[name]
    # What stands still before a plate hides it for ever.
    for other in NAMES[index + 1:]:
        if other in covers:
            solid = (covers[other] == 255).astype(np.uint8)
            cover = np.where(cv2.erode(solid, np.ones((13, 13), np.uint8)) > 0, 0, cover)
    ys, xs = np.nonzero(cover.any(1))[0], np.nonzero(cover.any(0))[0]
    if not len(ys):
        continue
    x0, y0 = max(0, xs[0] - 4) // 16 * 16, max(0, ys[0] - 4) // 16 * 16
    x1, y1 = min(WIDTH, (xs[-1] + 20) // 16 * 16), min(HEIGHT, (ys[-1] + 20) // 16 * 16)
    box = np.s_[y0:y1, x0:x1]
    alpha, half = cover[box], ((x1 - x0) // 2, (y1 - y0) // 2)
    halve = lambda image: cv2.resize(image, half, interpolation=cv2.INTER_AREA)
    cut = gap(alpha)
    fold = lambda image: np.delete(image, np.s_[cut[0]:cut[1]], 1) if cut else image
    sizes = {}
    tone = spread(tones[name][box][..., :3], alpha)
    sizes['tone'] = write(f'{name}-tone', np.dstack([tone, alpha]), 'tone')
    form = fold(spread(read(name + '-form')[box][..., :3], alpha))
    sizes['form'] = write(f'{name}-form', np.vstack([form[..., k] for k in range(3)]), 'form')
    glow = fold(spread(read(name + '-glow')[box][..., :3], alpha))
    sizes['glow'] = write(f'{name}-glow', glow, 'glow')
    far = read(name + '-far')
    deep = far[..., 0].astype(np.float32) + far[..., 1] / 255
    depths[name] = np.where(covers[name] > 0, NEAR * (FAR / NEAR) ** (deep / 255), 1e9)
    # Eight bits for the distances of this plate alone: fine steps.
    held = depths[name][cover > 0]
    span = [float(held.min()) * .98, float(held.max()) * 1.02]
    low, high = (255 * math.log(v / NEAR) / math.log(FAR / NEAR) for v in span)
    filled = spread((deep[box] - low) / (high - low) * 255, alpha)
    sizes['far'] = write(f'{name}-far', halve(filled), 'far')
    for part in 'abcd':
        if read(f'{name}-sun-{part}') is None:
            continue
        sun = spread(read(f'{name}-sun-{part}')[box], alpha)
        sizes['sun-' + part] = write(f'{name}-sun-{part}', four(fold(sun) if name in WHOLE_SUNS else shrink(fold(sun))), 'sun')
    light = read(name + '-light')
    if light is not None:
        sizes['light'] = write(f'{name}-light', four(shrink(fold(spread(light[box], alpha)))), 'light')
    scale = 1280 / WIDTH
    result['plates'][name] = {'rect': [round(float(v) * scale, 4) for v in (x0, y0, x1 - x0, y1 - y0)], 'span': [round(v, 3) for v in span], 'pieces': pieces(cover > 0), 'light': light is not None, 'fine': WIDTH / 1280, 'suns': 1 if name in WHOLE_SUNS else .5}
    if cut:
        result['plates'][name]['fold'] = [round(int(v) * scale, 4) for v in cut]
    total += sum(sizes.values())
    print(name, [int(x1 - x0), int(y1 - y0)], ' '.join(f'{k} {v // 1024}' for k, v in sizes.items()), 'KB', flush=True)


def seen(place, order, near=.12):
    """Is a point of the scene before everything that the plates show there?"""
    x, y, d = place
    px, py = round(x * WIDTH / 1280), round(y * HEIGHT / 720)
    if d <= 0 or not (0 <= px < WIDTH and 0 <= py < HEIGHT):
        return 0
    r = max(1, WIDTH // 1920)
    view = np.s_[max(0, py - r):py + r + 1, max(0, px - r):px + r + 1]
    front = np.ones_like(next(iter(depths.values()))[view], np.float64) * 1e9
    for name in order:
        if name in depths:
            front = np.minimum(front, depths[name][view])
    return float((front > d - near).mean())


lamps = []
for lamp, place in zip(model['lamps'], model['points']['lamps']):
    if lamp['kind'] == 'lantern' and depths and seen(place, NAMES, .45) > .1:
        lamps.append([round(place[0], 2), round(place[1], 2), round(820 / place[2], 3), round(place[2], 2), lamp['power'], *[round(v, 3) for v in lamp['colour']]])
result['halos'] = lamps if all(name in depths for name in NAMES) else kept['halos']
result['lamps'], result['bulbs'] = model['lamps'], []
result['strings'], result['clock'] = model['strings'], model['clock']
text = json.dumps(result, separators=(',', ':'))
(out / 'picture.json').write_text(text, encoding='utf-8')
print(f"lanterns {len(result['halos'])}, picture.json {len(text) // 1024} KB")
print(f'total {total / 1048576:.2f} MB, in picture.js {(sum(one.stat().st_size for one in out.glob('*.webp')) * 4 / 3 + len(text)) / 1048576:.2f} MB of 21')
