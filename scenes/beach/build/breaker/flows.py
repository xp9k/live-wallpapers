"""Reads the files of Flow.java and draws them."""
import gzip, struct, zlib
import numpy as np
def read(path):
    try: raw = gzip.open(path, 'rb').read()
    except EOFError:
        d = zlib.decompressobj(31); raw = d.decompress(open(path, 'rb').read())
    Hb, dx, x0, y0, nx, ny, slope, shelf, flat = struct.unpack('>4d2i3d', raw[:64]); at = 64; out = []; size = nx * ny
    while at + 12 + 3 * size <= len(raw):
        go, tau = struct.unpack('>id', raw[at:at + 12])
        if not go: break
        f = np.frombuffer(raw, np.uint8, 3 * size, at + 12).reshape(3, ny, nx); at += 12 + 3 * size
        out.append((tau, f[0] / 160., f[1] / 255., (f[2].astype(float) - 128) / 40))
    x = x0 + (np.arange(nx) + .5) * dx; y = y0 + (np.arange(ny) + .5) * dx
    ground = -np.maximum(shelf, 1 - np.maximum(0, x - flat) * slope)
    return dict(H=Hb, dx=dx, x=x, y=y, ground=ground), out
def png(path, rgb):
    h, w, _ = rgb.shape; rows = np.zeros((h, w * 3 + 1), np.uint8); rows[:, 1:] = rgb.reshape(h, -1)
    c = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>2I5B', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(rows.tobytes(), 6)) + c(b'IEND', b''))
def picture(rho, air):
    r = np.clip(rho, 0, 1)[..., None]; a = air[..., None]
    water = np.array([30, 110, 170.]) * (1 - a) + np.array([240, 90, 60.]) * a
    return (np.array([255, 255, 255.]) * (1 - r) + water * r)[::-1].astype(np.uint8)
