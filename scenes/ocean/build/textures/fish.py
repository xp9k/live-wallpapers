# Packs the skins that build/models/fish.cjs painted: .cache/fish -> src/assets/textures. All species stand one
# above the other in the order of fish.json. fish-skin.webp: colour, 1024 x 512 for each. fish-body.webp: grey,
# half that size, side by side relief, opacity and shine.
import json
from pathlib import Path

import cv2
import numpy as np

root = Path(__file__).resolve().parents[2]
raw, out = root / '.cache/fish', root / 'src/assets/textures'
out.mkdir(parents=True, exist_ok=True)
names = [one['name'] for one in json.loads((root / 'src/assets/models/fish.json').read_text())]
load = lambda name, kind: np.fromfile(raw / f'{name}.{kind}.raw', np.uint8).reshape(512, 1024, 3)

skin = np.concatenate([load(name, 'colour') for name in names])
cv2.imwrite(str(out / 'fish-skin.webp'), skin[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 88])
half = [cv2.resize(load(name, 'rest'), (512, 256), interpolation=cv2.INTER_AREA) for name in names]
body = np.concatenate([np.concatenate([one[..., k] for k in range(3)], axis=1) for one in half])
cv2.imwrite(str(out / 'fish-body.webp'), body, [cv2.IMWRITE_WEBP_QUALITY, 86])
for file in ('fish-skin.webp', 'fish-body.webp'):
    print(file, (out / file).stat().st_size // 1024, 'KiB')
