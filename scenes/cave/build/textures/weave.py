"""Shared helpers of the cloth textures: periodic noise, normals from height, saving."""
import cv2
import numpy as np

OUT = 'src/assets/textures/'


def noise(n, cells, seed, octaves=4, gain=.5):
    """Smooth noise that repeats over the tile, about -1..1. cells: waves along x and y."""
    rng = np.random.default_rng(seed)
    out, k = np.zeros((n, n), np.float32), 1.
    cx, cy = cells if isinstance(cells, tuple) else (cells, cells)
    for _ in range(octaves):
        if max(cx, cy) > n // 2:
            break
        g = rng.random((cy, cx)).astype(np.float32) * 2 - 1
        pad = 3
        g = np.pad(g, pad, mode='wrap')
        x = (np.arange(n) + .5) * cx / n - .5 + pad
        y = (np.arange(n) + .5) * cy / n - .5 + pad
        mx, my = np.meshgrid(x.astype(np.float32), y.astype(np.float32))
        out += k * cv2.remap(g, mx, my, cv2.INTER_CUBIC)
        k *= gain
        cx, cy = cx * 2, cy * 2
    return out / (1 + gain + gain * gain)


def blur(a, s):
    r = int(s * 3) + 1
    p = cv2.copyMakeBorder(a, r, r, r, r, cv2.BORDER_WRAP)
    return cv2.GaussianBlur(p, (0, 0), s)[r:-r, r:-r]


def fibres(n, count, length, seed, spread=np.pi, angle=0., width=1):
    """Short loose hairs in all directions, 0..1, repeating over the tile."""
    rng = np.random.default_rng(seed)
    big = np.zeros((n * 2, n * 2), np.float32)
    for _ in range(count):
        a = angle + (rng.random() - .5) * spread
        bend = (rng.random() - .5) * 1.6
        x, y = rng.random(2) * n
        m = 6
        pts = []
        for i in range(m + 1):
            pts.append((x + n / 2, y + n / 2))
            x += np.cos(a) * length / m
            y += np.sin(a) * length / m
            a += bend / m
        cv2.polylines(big, [np.round(np.array(pts) * 16).astype(np.int32)], False, float(rng.uniform(.4, 1)), width, cv2.LINE_AA, 4)
    # Fold what sticks out back into the tile.
    q = n // 2
    big = np.maximum.reduce([np.roll(big, (dy, dx), (0, 1)) for dy in (0, n) for dx in (0, n)])
    return big[q:q + n, q:q + n]


def normal(height, strength):
    """height in pixels; the red channel points to +u, green to +v (up in the picture)."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * .5 * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * .5 * strength
    v = np.dstack([-dx, dy, np.ones_like(dx)])
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    return v * .5 + .5


def save(name, rgb, quality):
    import os
    from PIL import Image
    a = np.clip(rgb * 255 + .5, 0, 255).astype(np.uint8)
    Image.fromarray(a).save(OUT + name, quality=quality, method=6)
    print(name, os.path.getsize(OUT + name) // 1024, 'KiB')


def linear(c):
    c = np.asarray(c, np.float32) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
