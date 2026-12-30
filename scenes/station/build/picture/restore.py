"""Raises a painting of 1280 x 720 to 3840 x 2160 with the crisp edges of a cel drawing.

    python build/picture/restore.py build/picture/painting.png build/picture/painting-4k.webp

A pretrained network (Real-ESRGAN x4plus anime 6B) redraws the edges. It also washes the colours
out a little, so everything wider than a few pixels is taken from the painting itself.
Requires numpy, opencv-python and onnxruntime. The weights (18 MB) are downloaded to .cache/models
on the first run and checked by SHA-256. Under a minute on a processor.
"""
import hashlib
import os
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SIZE = (3840, 2160)
# Real-ESRGAN, BSD 3-Clause (github.com/xinntao/Real-ESRGAN), ONNX export by RekluzLabs.
WEIGHTS = ('realesrgan-anime6b.onnx',
           'https://huggingface.co/RekluzLabs/realesrgan_anime6b.onnx/resolve/main/realesrgan_anime6b.onnx',
           '45bd54934aeabe8df744c8fdacb9e8846c9b55cb4e60c499db77405d1625a667')
TILE, EDGE, SCALE = 320, 32, 4


def weights():
    name, url, digest = WEIGHTS
    path = ROOT / '.cache/models' / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        print('Downloading', url)
        part = path.with_suffix('.part')
        urllib.request.urlretrieve(url, part)
        part.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise SystemExit(f'{path}: unexpected checksum, delete the file and retry.')
    return str(path)


def starts(length):
    return sorted({min(i, length - TILE) for i in range(0, length - EDGE, TILE - 2 * EDGE)})


def enlarge(image):
    """Four times larger, in tiles that fade into each other. 0..1, any order of colours but RGB is what the network knows."""
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = max(1, (os.cpu_count() or 2) - 2)
    net = ort.InferenceSession(weights(), options, providers=['CPUExecutionProvider'])
    name = net.get_inputs()[0].name
    wide = np.pad(image, ((EDGE, EDGE), (EDGE, EDGE), (0, 0)), mode='reflect').astype(np.float32)
    h, w, _ = wide.shape
    out, total = np.zeros((h * SCALE, w * SCALE, 3), np.float32), np.zeros((h * SCALE, w * SCALE, 1), np.float32)
    n = TILE * SCALE
    ramp = (np.minimum(np.arange(n) + .5, n - np.arange(n) - .5) / SCALE - EDGE / 2) / (EDGE / 2)
    ramp = np.clip(ramp, 1e-3, 1).astype(np.float32)
    window = (ramp[:, None] * ramp[None])[..., None]
    for y in starts(h):
        for x in starts(w):
            tile = wide[y:y + TILE, x:x + TILE].transpose(2, 0, 1)[None]
            box = (slice(y * SCALE, y * SCALE + n), slice(x * SCALE, x * SCALE + n))
            out[box] += net.run(None, {name: tile})[0][0].transpose(1, 2, 0) * window
            total[box] += window
    edge = EDGE * SCALE
    return np.clip(out / total, 0, 1)[edge:-edge, edge:-edge]


def restore(image):
    """image: RGB, 0..1, 1280 x 720 -> 3840 x 2160."""
    large = cv2.resize(enlarge(image), SIZE, interpolation=cv2.INTER_AREA)
    # The colours of the painting: compared where both are equally soft.
    small = cv2.resize(large, image.shape[1::-1], interpolation=cv2.INTER_AREA)
    shift = cv2.GaussianBlur(image - small, (0, 0), 3)
    return np.clip(large + cv2.resize(shift, SIZE, interpolation=cv2.INTER_CUBIC), 0, 1)


if __name__ == '__main__':
    source, target = sys.argv[1:3]
    image = cv2.imread(source)[..., ::-1].astype(np.float32) / 255
    result = restore(image)
    Path(target).parent.mkdir(parents=True, exist_ok=True)
    # A WebP is written without loss: the plates are cut from it.
    cv2.imwrite(target, (result[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 101] if target.endswith('.webp') else [])
    print(target, result.shape)
