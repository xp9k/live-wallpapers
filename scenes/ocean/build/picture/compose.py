# Packs what bake.cjs took from the three-dimensional reef into the pictures and meshes of the
# 2.5D version: .cache/picture -> src/assets/picture. All pictures start at the top left.
import json
from pathlib import Path

import cv2
import numpy as np

root = Path(__file__).resolve().parents[2]
raw, out = root / '.cache/picture', root / 'src/assets/picture'
out.mkdir(parents=True, exist_ok=True)
scene = json.loads((raw / 'scene.json').read_text())
grey = np.float32([.2126, .7152, .0722])
density, half = scene['density'], scene['half']
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def encode(light):
    light = np.clip(light, 0, 1)
    return np.where(light <= .0031308, light * 12.92, 1.055 * np.maximum(light, 1e-9) ** (1 / 2.4) - .055)


def decode(value):
    return np.where(value <= .04045, value / 12.92, ((value + .055) / 1.055) ** 2.4)


def save(name, picture, quality):
    """0..1; colours are red, green, blue."""
    picture = np.clip(picture * 255 + .5, 0, 255).astype(np.uint8)
    if picture.ndim == 3:
        picture = picture[..., ::-1]
    cv2.imwrite(str(out / f'{name}.webp'), picture, [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(name, picture.shape, round((out / f'{name}.webp').stat().st_size / 1024), 'KiB')


def spread(picture, cover):
    """Colours go on beyond the edge, so that filtering finds no dark rim there."""
    done, sums, weights = picture / np.maximum(cover, 1e-3)[..., None], picture.copy(), cover.copy()
    known = cover > .04
    for size in (3, 5, 9, 17, 33, 65):
        a = cv2.blur(sums, (size, size)).reshape(picture.shape)
        b = cv2.blur(weights, (size, size))
        empty = ~known & (b > 1e-4)
        done[empty] = a[empty] / b[empty][..., None]
        known |= empty
    done[~known] = 0
    return done


# Cards, tall ones first, in rows of one sheet.
cards = []
for k, card in enumerate(scene['cards']):
    x0, y0, x1, y1 = card['box']
    w, h = x1 - x0, y1 - y0
    sun, shade, bright = (np.maximum(np.fromfile(raw / f'card-{k}-{part}.raw', np.float32).reshape(h, w, 4)[::-1], 0) for part in range(3))
    far = np.fromfile(raw / f'card-{k}-3.raw', np.float32).reshape(h, w)[::-1]
    cards.append((card, sun, shade, bright, far))
wide, rim = 3072, 8
places, x, y, row = {}, 0, 0, 0
for k in sorted(range(len(cards)), key=lambda k: -cards[k][1].shape[0]):
    h, w = cards[k][1].shape[:2]
    if x + w + 2 * rim > wide:
        x, y, row = 0, y + row, 0
    places[k] = (x + rim, y + rim)
    x, row = x + w + 2 * rim, max(row, h + 2 * rim)
tall = -(-(y + row) // 64) * 64
colour, cover = np.zeros((tall, wide, 3), np.float32), np.zeros((tall, wide), np.float32)
light = np.zeros((tall, wide, 3), np.float32)

# What nearer cards hide for sure, whatever the eye and the current do: it is never drawn.
view = [round(2 * v * density) for v in half]
hidden, behind = np.zeros(view[::-1], np.uint8), {}
for k in reversed(range(len(cards))):
    card, sun = cards[k][:2]
    x0, y0, x1, y1 = card['box']
    spot = np.s_[view[1] - y1:view[1] - y0, x0:x1]
    behind[k] = hidden[spot].copy()
    solid = np.zeros_like(hidden)
    solid[spot] = cv2.morphologyEx((sun[..., 3] > .97).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
    moves = card['names'][0].startswith('anemone') or (card['thing'] or {}).get('species') in (0, 2)
    hidden |= cv2.erode(solid, np.ones((2 * (70 if moves else 26) + 1,) * 2), borderValue=0)

mesh, index, area = [], [], [0, 0]
for k, (card, sun, shade, bright, far) in enumerate(cards):
    h, w = far.shape
    u, v = places[k]
    pad = lambda a: np.pad(a, ((rim, rim), (rim, rim)) + ((0, 0),) * (a.ndim - 2))
    spot = np.s_[v - rim:v + h + rim, u - rim:u + w + rim]
    a = pad(sun[..., 3])
    colour[spot], cover[spot] = spread(pad(sun[..., :3]), a), a
    # How much of the light is sun, and how much the caustics add for a flux of 1.
    full = sun[..., :3] @ grey
    known = np.maximum(full, 1e-4)
    share = np.clip(1 - (shade[..., :3] @ grey) / known, 0, 1)
    answer = np.clip(((bright[..., :3] @ grey) / known - 1) / .3 / 1.5, 0, 1)
    light[spot] = spread(pad(np.dstack([share, answer, share * 0]) * sun[..., 3:]), a)

    # The mesh of the card follows the distance of what is painted on it.
    x0, y0, x1, y1 = card['box']
    nx, ny = max(2, round(w / 32)), max(2, round(h / 32))
    weight = np.where(far < 39, sun[..., 3], 0).astype(np.float32)
    sums, weights = cv2.GaussianBlur(np.where(far < 39, far, 0) * weight, (0, 0), 14), cv2.GaussianBlur(weight, (0, 0), 14)
    for size in (0, 30, 60, 120):
        if size:
            sums, weights = (np.where(weights > 1e-3, kept, cv2.GaussianBlur(kept, (0, 0), size)) for kept in (sums, weights))
    distance = np.where(weights > 1e-4, sums / np.maximum(weights, 1e-4), card['d'])
    thing, name = card['thing'], card['names'][0]
    first = len(mesh)
    for j in range(ny + 1):
        for i in range(nx + 1):
            px, py = w * i / nx, h * j / ny
            d = float(distance[min(h - 1, int(py)), min(w - 1, int(px))])
            tx, ty = (x0 + px) / density - half[0], (y1 - py) / density - half[1]
            push, seed, within, shine = (0, 0), 0, (0, 0), 0
            if name.startswith('anemone'):
                height = 1 - py / h
                push, seed, within = (.16 * height ** 2 * h / density * d, .03 * height * h / density * d), k * 5.3, (height, px / w * 3)
            if thing or name.startswith('far'):
                shine = float(np.exp(-.1 * max(0, d - 1.6)))
            if thing:
                D, (W, H, _), (cx, cy) = thing['d'], thing['size'], thing['at']
                up = (ty * D - cy) / H
                side = (tx * D - cx) / W - thing['shear'] * up
                height = min(1, max(0, up + .5))
                bend = height ** 2 * {0: .024, 2: .049}.get(thing['species'], 0)
                # Seen from the middle distance of the coral.
                push, seed, within = (bend * W * d / D, bend * H * d / D), thing['seed'], (height, side)
                shine *= .26 + .74 * float(smooth(.04, .64, height))
            mesh.append((tx, ty, d, (u + px) / wide, (v + py) / tall, *push, seed, *within, shine))
    seen = cv2.dilate(sun[..., 3], np.ones((5, 5)))
    for j in range(ny):
        for i in range(nx):
            cell = np.s_[h * j // ny:-(-h * (j + 1) // ny), w * i // nx:-(-w * (i + 1) // nx)]
            area[0] += seen[cell].size
            if seen[cell].max() < .02 or behind[k][cell].min():
                continue
            area[1] += seen[cell].size
            a = first + j * (nx + 1) + i
            index += [a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2]
save('reef', encode(colour), 90)
save('reef-cover', cover, 90)
save('reef-light', cv2.resize(light, (wide // 2, tall // 2), interpolation=cv2.INTER_AREA), 82)

# Sand and rock without the moving light, as in water.frag.
load = lambda name: cv2.cvtColor(cv2.imread(str(root / 'src/assets' / name), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGR2RGB if 'lagoon' in name else cv2.COLOR_BGRA2RGBA).astype(np.float32) / 255
lagoon, zones, details = load('environment/lagoon.png'), load('textures/zones.png'), load('textures/normal-roughness-ao.png')
H, W = lagoon.shape[:2]
contact = cv2.resize(np.uint8(scene['contact']).reshape(512, 768)[::-1], (W, H)).astype(np.float32) / 255
water, sand = zones[..., 0], zones[..., 1]
save('floor', encode(decode(lagoon) * (1 + (contact - 1) * .89 * (1 - water))[..., None]), 92)
save('floor-cover', 1 - water, 92)
power = (.38 + 1.11 * sand) * details[..., 3] * (1 - water)
save('floor-light', np.dstack([power / 1.5, sand, details[..., 0]]), 88)
nx, ny = 72, 48
soft = cv2.resize(cv2.resize(zones[..., :2], (W // 8, H // 8), interpolation=cv2.INTER_AREA), (nx + 1, ny + 1))
floor, floor_index = [], []
for j in range(ny + 1):
    for i in range(nx + 1):
        # The distance of water.vert.
        u, v, (r, g) = i / nx, j / ny, soft[j, i]
        bottom = min(23, 1.62 / max(.05, v - .49))
        reef = 13 + (4.45 - 13) * float(smooth(.03, .46, abs(u - .42))) - 2.4 * (v - .5) + .22 * np.sin(42 * u + v * 13) + .16 * np.sin(47 * v - 9 * u)
        d = min(bottom, reef) * (1 - g) + bottom * g
        floor.append(((u - .5) * 1.5, .5 - v, d + (26 - d) * r))
        if i < nx and j < ny:
            left, top = (half[0] - .75) * density + i / nx * 1.5 * density, (half[1] - .5) * density + j / ny * density
            if hidden[int(top):int(top + density / ny) + 1, int(left):int(left + 1.5 * density / nx) + 1].min():
                continue
            a = j * (nx + 1) + i
            floor_index += [a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2]

# One file for all meshes: numbers, then indices.
data, parts = bytearray(), {}


def keep(name, numbers, indices):
    numbers, indices = np.asarray(numbers, np.float32), np.asarray(indices, np.uint16)
    parts[name] = [len(data), numbers.size, len(data) + numbers.nbytes, indices.size]
    data.extend(numbers.tobytes() + indices.tobytes() + b'\0' * (-indices.nbytes % 4))


keep('cards', mesh, index)
keep('floor', floor, floor_index)
for species, fish in enumerate(scene['fish']):
    take = lambda name, size: np.float32(fish[name]).reshape(-1, size)
    keep(f'fish{species}', np.hstack([take('position', 3), take('uv', 2), take('part', 1), take('normal', 3)]), fish['index'])
(out / 'meshes.bin').write_bytes(data)
short = [{k: round(v, 3) for k, v in one.items()} for one in scene['obstacles']]
(out / 'scene.json').write_text(json.dumps({'parts': parts, 'obstacles': short}, separators=(',', ':')) + '\n')
print('painted', area, 'of', view[0] * view[1])
print('cards', len(cards), 'points', len(mesh), 'triangles', len(index) // 3, 'sheet', wide, tall, 'meshes', len(data), {k: v[3] // 3 for k, v in parts.items()})
