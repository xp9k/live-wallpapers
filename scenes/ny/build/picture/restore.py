"""Remove the film grain from the artwork and raise its resolution.

Run once after a painting changes, before textures.py, from the folder of the scene:

    python build/picture/restore.py [evening.jpg] [day.jpg]

Sources: source/evening.jpg and source/day.jpg (2752x1536, never modified).
Writes restored/evening.jpg and day.jpg (3870x2160: the same 43:24 frame, one
texel per pixel on a 4K screen and exactly two on a Full HD one).

The grain is a dense 3-5 pixel lattice on top of everything, as strong as the
wallpaper print and the lace, so a plain blur or non-local means would remove
those too. Two pretrained networks do the rough work:
  1. SCUNet (real-world denoising, PSNR weights) takes the grain off;
  2. Real-ESRGAN x2 rebuilds crisp edges from the already clean picture.
Colours and brightness of the painting are kept: anything wider than a few
pixels is taken from the source, the networks only decide the fine detail.

On their own the networks make everything look like plastic: smooth surfaces in
hard outlines. So part of what they removed goes back:
  - real texture (needles, fur, lace): whatever is stronger than the spectrum of
    the grain, measured on the flat parts of the same painting;
  - some of the remaining surface tooth, mostly on the tree, the toys and the
    fabrics (OBJECTS), a little on walls and furniture, next to none on the
    ceiling and the lamp shade, where it would read as noise.
The sharpening network is left out on OBJECTS altogether.

Requires Pillow, numpy and onnxruntime. The weights (158 MB) are downloaded to
.cache/models on the first run and checked by SHA-256. About 8 minutes on a CPU;
the output of the networks is kept in .cache/restore, so changing only the mix
below takes under a minute.
"""
import hashlib
import os
import sys
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

from textures import blur, lum, polygon_mask, smooth

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
MODELS = ROOT / '.cache/models'
STAGES = ROOT / '.cache/restore'
OUT = HERE / 'restored'
SIZE = (3870, 2160)
WEIGHTS = {
    # SCUNet, Apache License 2.0 (github.com/cszn/SCUNet), ONNX export by deepghs.
    'scunet-psnr.onnx': (
        'https://huggingface.co/deepghs/image_restoration/resolve/main/SCUNet-PSNR.onnx',
        'b0f8c12f1575bb49e39a85924152f1c6d4b527a4aae0432c9e5c7397123465e3'),
    # Real-ESRGAN x2plus, BSD 3-Clause (github.com/xinntao/Real-ESRGAN), ONNX export by SceneWorks.
    'realesrgan-x2.onnx': (
        'https://huggingface.co/SceneWorks/real-esrgan-onnx/resolve/main/real_esrgan_x2.onnx',
        '7115ba92e8a1bfa63d68558ef006ef3d91273a068d321b1439f8bb1c9179002c'),
}
TILE, OVERLAP = 512, 64
# Share of the super-resolved detail outside OBJECTS (furniture, window, TV).
SHARPNESS = .4
# Share of the removed surface tooth that goes back: flat areas, the rest, OBJECTS.
TOOTH_FLAT, TOOTH, TOOTH_OBJECTS = .05, .18, .45
DETAIL = .25  # extra contrast of the finest real detail on OBJECTS
WINDOW = 16   # block size of the texture filter, pixels
# Things with a surface of their own, in pixels of the 2752x1536 artwork.
OBJECTS = [
    # The tree with its toys, Ded Moroz, Snegurochka and the presents.
    [(438, 95), (510, 150), (500, 225), (545, 330), (590, 420), (625, 520), (660, 640), (690, 760), (735, 870),
     (755, 1000), (790, 1080), (770, 1160), (890, 1205), (905, 1370), (880, 1410), (700, 1425), (690, 1460),
     (420, 1465), (290, 1500), (110, 1500), (20, 1480), (0, 1470), (0, 1240), (60, 1230), (40, 1080), (60, 1000),
     (120, 900), (170, 760), (180, 690), (215, 590), (260, 500), (290, 400), (340, 320), (360, 230), (375, 150)],
    # The plush toy, the armchair and its blanket.
    [(2352, 1120), (2380, 1010), (2395, 960), (2490, 940), (2570, 985), (2600, 1010), (2625, 935), (2680, 925),
     (2752, 935), (2752, 1536), (2375, 1536), (2225, 1440), (2210, 1230), (2230, 1205), (2225, 1110)],
    # The rug.
    [(255, 1490), (700, 1435), (1605, 1298), (2262, 1480), (2200, 1536), (270, 1536)],
    # Branches and tinsel on the sideboard and on the TV set, toys on the shelf.
    [(1825, 370), (1870, 310), (1945, 278), (2030, 285), (2085, 330), (2160, 385), (2290, 385), (2400, 320),
     (2440, 285), (2380, 250), (2430, 180), (2600, 215), (2600, 345), (2520, 330), (2510, 480), (2450, 490),
     (2440, 330), (2290, 425), (2170, 425), (2080, 385), (1980, 455), (1870, 440), (1870, 555), (1830, 555)],
    [(1470, 755), (1560, 715), (1650, 725), (1790, 770), (1785, 800), (1690, 830), (1530, 830), (1500, 790)],
    [(1908, 822), (2390, 822), (2390, 965), (1908, 945)],
    # Plants and decorations on the window sill, curtains.
    [(820, 785), (845, 785), (860, 875), (1075, 870), (1070, 800), (1150, 745), (1248, 745), (1248, 910), (820, 925)],
    [(455, 110), (812, 148), (822, 1205), (765, 1205), (640, 700), (560, 380)],
    [(1248, 222), (1475, 248), (1465, 1225), (1248, 1225)],
]


def weights(name):
    url, digest = WEIGHTS[name]
    path = MODELS / name
    if not path.exists():
        MODELS.mkdir(parents=True, exist_ok=True)
        print('Downloading', url)
        part = path.with_suffix('.part')
        urllib.request.urlretrieve(url, part)
        part.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise SystemExit(f'{path}: unexpected checksum, delete the file and retry.')
    return path


def load(name):
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = max(1, (os.cpu_count() or 2) - 2)
    return ort.InferenceSession(str(weights(name)), options, providers=['CPUExecutionProvider'])


def starts(length):
    """Tile origins covering the whole length; the last tile ends at the edge."""
    step = TILE - OVERLAP
    return sorted({min(i, length - TILE) for i in range(0, length - OVERLAP, step)})


def run(session, image, scale):
    """Tiled inference; overlaps are cross-faded, so no seams show."""
    h, w, _ = image.shape
    out = np.zeros((h * scale, w * scale, 3), np.float32)
    total = np.zeros((h * scale, w * scale, 1), np.float32)
    n = TILE * scale
    ramp = np.minimum(np.arange(n) + .5, n - np.arange(n) - .5) / (OVERLAP * scale)
    ramp = np.clip(ramp, 1e-3, 1).astype(np.float32)
    window = (ramp[:, None] * ramp[None, :])[..., None]
    name = session.get_inputs()[0].name
    tiles = [(y, x) for y in starts(h) for x in starts(w)]
    for i, (y, x) in enumerate(tiles, 1):
        tile = image[y:y + TILE, x:x + TILE].transpose(2, 0, 1)[None]
        result = session.run(None, {name: tile})[0][0].transpose(1, 2, 0)
        box = (slice(y * scale, y * scale + n), slice(x * scale, x * scale + n))
        out[box] += result * window
        total[box] += window
        print(f'\r  tile {i}/{len(tiles)}', end='', flush=True)
    print()
    return out / total


def resize(image, size):
    """Lanczos in float, channel by channel (no 8-bit rounding: no banding)."""
    return np.stack([np.asarray(Image.fromarray(image[..., c], 'F').resize(size, Image.LANCZOS))
                     for c in range(3)], -1)


def match(detail, reference, sigma):
    """Fine detail of one picture over the colours and brightness of the other."""
    return detail + blur(reference - detail, sigma)


def blocks(a):
    """All WINDOW x WINDOW blocks of a plane at a quarter-window step (a view)."""
    return np.lib.stride_tricks.sliding_window_view(a, (WINDOW, WINDOW))[::WINDOW // 4, ::WINDOW // 4]


def block_power(a, window):
    """Power spectrum of each block, averaged over neighbouring frequencies."""
    power = np.abs(np.fft.fft2(a * window)) ** 2
    return sum(np.roll(power, (i, j), (-2, -1)) for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9


def texture(removed, flat, bright):
    """The part of the removed detail that is not grain.

    The grain has the same spectrum everywhere; it is measured on flat, not too
    dark blocks. In every block each frequency is kept as far as it rises above it.
    """
    n, step = WINDOW, WINDOW // 4
    pad = ((n, n), (n, n))
    hann = np.hanning(n + 1)[:n]
    window = np.sqrt(np.outer(hann, hann)).astype(np.float32)
    detail = blocks(np.pad(lum(removed), pad, mode='reflect'))
    samples = blocks(np.pad(flat * bright, pad, mode='reflect')).min((-2, -1)) > .9
    chosen = detail[samples]
    chosen = chosen[::max(1, len(chosen) // 4000)]
    assert len(chosen) > 200, 'no flat area to measure the grain on'
    grain = block_power(chosen, window).mean(0)
    rows, cols = detail.shape[:2]
    gain = np.empty(detail.shape, np.float32)
    for i in range(rows):
        gain[i] = np.clip(1 - 1.6 * grain / np.maximum(block_power(detail[i], window), 1e-12), 0, 1)
    # Neighbouring blocks share their gains: single waves must not pop up.
    gain = (gain + np.roll(gain, 1, 0) + np.roll(gain, -1, 0) + np.roll(gain, 1, 1) + np.roll(gain, -1, 1)) / 5
    out = np.zeros(removed.shape, np.float32)
    for c in range(3):
        plane = np.pad(removed[..., c], pad, mode='reflect')
        source = blocks(plane)
        total, weight = np.zeros_like(plane), np.zeros_like(plane)
        for i in range(rows):
            kept = np.fft.ifft2(np.fft.fft2(source[i] * window) * gain[i]).real * window
            for k in range(4):  # blocks a whole window apart do not overlap: add them at once
                part = kept[k::4]
                box = (slice(i * step, i * step + n), slice(k * step, k * step + len(part) * n))
                total[box] += part.transpose(1, 0, 2).reshape(n, -1)
                weight[box] += np.tile(window * window, (1, len(part)))
        out[..., c] = (total / np.maximum(weight, 1e-3))[n:-n, n:-n]
    return out


def compose(image, clean, sharp):
    """Mix of the clean picture, the sharpened one and the returned texture."""
    shape = image.shape[:2]
    light = lum(clean)
    fine = light - blur(light, 3)
    # Flat: no detail at all nearby (ceiling, lamp shade, glass of the sideboard).
    flat = 1 - smooth(1. / 255, 2.4 / 255, np.sqrt(np.maximum(blur(fine * fine, 12), 0)))
    objects = polygon_mask(shape, OBJECTS, 8)
    flat = np.minimum(flat, 1 - objects)
    removed = image - clean
    real = texture(removed, flat, light > .12) * (1 - flat)[..., None]
    # Tooth is mostly brightness: coloured specks would look like noise again.
    tooth = removed - real
    grey = lum(tooth)[..., None]
    tooth = grey + (tooth - grey) * .4
    share = TOOTH + (TOOTH_FLAT - TOOTH) * flat + (TOOTH_OBJECTS - TOOTH) * objects
    added = real + tooth * share[..., None] + (clean - blur(clean, 1.5)) * (DETAIL * objects)[..., None]
    plain = resize(clean, SIZE)
    crisp = resize(np.repeat((SHARPNESS * (1 - objects))[..., None], 3, -1), SIZE)
    return np.clip(plain + (sharp - plain) * crisp + resize(added, SIZE), 0, 1)


def stage(source, name, model, make):
    """Output of a network, kept between runs while the painting and the weights are the same."""
    key = hashlib.sha256(source.read_bytes() + WEIGHTS[model][1].encode() + str((TILE, OVERLAP, SIZE)).encode())
    path = STAGES / f'{source.stem}-{name}-{key.hexdigest()[:12]}.npy'
    if not path.exists():
        STAGES.mkdir(parents=True, exist_ok=True)
        print(f'  {name}')
        np.save(path, np.clip(make(load(model)), 0, 1).astype(np.float16))
    return np.load(path).astype(np.float32)


def restore(source):
    image = np.asarray(Image.open(source).convert('RGB'), np.float32) / 255
    clean = stage(source, 'clean', 'scunet-psnr.onnx',
                  lambda model: match(run(model, image, 1), image, 6))
    sharp = stage(source, 'sharp', 'realesrgan-x2.onnx',
                  lambda model: match(resize(run(model, clean, 2), SIZE), resize(clean, SIZE), 6))
    return compose(image, clean, sharp)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or ['evening.jpg', 'day.jpg']:
        print(name)
        picture = restore(HERE / 'source' / name)
        Image.fromarray((picture * 255 + .5).astype(np.uint8)).save(
            OUT / name, 'JPEG', quality=95, subsampling=0, optimize=True)
        print(f'  {OUT / name}: {(OUT / name).stat().st_size // 1024} KiB')


if __name__ == '__main__':
    sys.exit(main())
