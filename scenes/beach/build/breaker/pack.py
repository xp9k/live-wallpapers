"""Packs sections of breaking waves into src/assets/surf/breaker.bin.
The file holds half floats, RGBA: x, y, air, thickness; 128 places along the surface, 64 moments, 3 kinds."""
import numpy as np
PLACES, MOMENTS, KINDS = 128, 64, 3
FIRST, LAST, SCALE = -6., 14., 1.5   # moments lie closer together around the contact: tau = SCALE sinh(...)
A, B = np.arcsinh(FIRST / SCALE), np.arcsinh(LAST / SCALE)
CONTACT = int(round(-A / (B - A) * (MOMENTS - 1)))          # this row is the contact itself
AFTER = CONTACT + 1                                         # the contact once more, with the marks as they lie from now on
STEP0, STEP1 = -A / CONTACT, B / (MOMENTS - 1 - AFTER)      # nearly the same, see breaker.glsl
def moments():
    i = np.arange(MOMENTS)
    return SCALE * np.sinh(np.where(i < AFTER, (i - CONTACT) * STEP0, (i - AFTER) * STEP1))
def places():
    return np.linspace(0., 1., PLACES)
def pack(data, path):
    data = np.asarray(data, np.float32)
    assert data.shape == (KINDS, MOMENTS, PLACES, 4), data.shape
    assert np.isfinite(data).all()
    data.astype('<f2').tofile(path)
if __name__ == '__main__':
    print(CONTACT, STEP0, STEP1, np.round(moments(), 2))
