"""Dirt of the nine window panes, three by three, seen from the room, upper row first.
glass-film: dust that rain and hands have spread, glass-marks: dried runs, drops, scratches."""
import cv2, numpy as np
from pathlib import Path

N = 512
OUT = Path(__file__).resolve().parents[2] / 'src/assets/textures'
rng = np.random.default_rng(1913)
Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
FY, FX = np.fft.fftfreq(2 * N)[:, None], np.fft.rfftfreq(2 * N)[None]


def noise(lx, ly):
    field = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((2 * N, 2 * N)))
                          * np.exp(-2 * np.pi**2 * ((FX * lx / 3)**2 + (FY * ly / 3)**2)), (2 * N, 2 * N))
    field = field[:N, :N].astype(np.float32)
    return (field - field.mean()) / field.std()


def step(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def line(points, strength, width):
    """A thin line, drawn eight times finer and averaged."""
    layer = np.zeros((N, N), np.uint8)
    cv2.polylines(layer, [np.int32(np.asarray(points) * 16)], False, 255, max(1, int(width)), cv2.LINE_AA, 4)
    layer = cv2.GaussianBlur(layer, (0, 0), .55 + .3 * width)
    return layer.astype(np.float32) / 255 * strength


def pane(dust, runs, wiped, web=False, crack=False):
    left, right, up, down = X, N - 1 - X, Y, N - 1 - Y
    cloud = .5 * noise(260, 220) + .3 * noise(90, 120) + .16 * noise(30, 40) + .1 * noise(9, 12)
    # Dust stays where a cloth or the rain does not reach.
    ragged = 1 + .35 * noise(70, 70) + .18 * noise(18, 22)
    edge = 1.1 * np.exp(-down / (46 * ragged.clip(.3))) + .55 * np.exp(-up / (22 * ragged.clip(.3)))
    edge += .6 * np.exp(-left / (17 * ragged.clip(.3))) + .6 * np.exp(-right / (20 * ragged.clip(.3)))
    corner = np.exp(-np.minimum.reduce([np.hypot(left, down), np.hypot(right, down), np.hypot(left, up) * 1.4, np.hypot(right, up) * 1.4])
                    / (62 * ragged.clip(.3)))
    film = dust * step(-1.1, 1.5, cloud + .5) + (.16 + .3 * dust) * edge + .5 * corner
    marks = np.zeros((N, N), np.float32)
    # Broad strokes of a hand or a rag: streaks along arcs.
    for _ in range(wiped):
        cx, cy, radius = rng.uniform(-.4, 1.4) * N, rng.uniform(1.0, 1.9) * N, rng.uniform(.6, 1.3) * N
        far, angle = np.hypot(X - cx, Y - cy), np.arctan2(Y - cy, X - cx)
        wide = rng.uniform(35, 80)
        streak = np.interp(far, np.arange(3 * N), np.convolve(rng.standard_normal(3 * N), [.25, .5, .25], 'same')).astype(np.float32)
        touch = np.exp(-((far - radius) / wide)**2) * step(.1, .5, np.sin(3 * angle + rng.uniform(0, 6)) + .3 * noise(80, 80))
        film *= 1 - .5 * touch
        marks += .12 * touch * np.clip(streak, 0, 3)
    # Rain dries in runs: clear in the middle, chalky along both sides and at the end.
    for _ in range(runs):
        x, y = rng.uniform(.02, .98) * N, rng.uniform(-.1, .75) * N
        length, wide = rng.lognormal(4.7, .6), rng.uniform(1.2, 4.2)
        ys = np.arange(y, min(N, y + length), 6.)
        if len(ys) < 3:
            continue
        xs = x + np.cumsum(rng.normal(0, .5, len(ys))) + 2.5 * np.sin(ys / rng.uniform(40, 90) + rng.uniform(0, 6))
        course, body = np.interp(Y[:, 0], ys, xs), step(ys[0], ys[0] + 30, Y) * (1 - step(ys[-1] - 2, ys[-1] + 2, Y))
        off = np.abs(X - course[:, None])
        film *= 1 - .45 * body * np.exp(-(off / wide)**2)
        marks += rng.uniform(.12, .42) * body * np.exp(-((off - wide) / .9)**2) * (.65 + .35 * noise(3, 24)).clip(0)
        marks += rng.uniform(.1, .4) * np.exp(-(((X - xs[-1]) / wide)**2 + ((Y - ys[-1]) / (1.6 * wide))**2 - .8)**2 * 3)
    for _ in range(int(70 + 160 * dust)):
        x, y, r = *rng.uniform(4, N - 4, 2), rng.lognormal(.6, .55)
        ring = np.exp(-((np.hypot(X - x, Y - y) - r) / .8)**2)
        marks += rng.uniform(.08, .35) * ring
    specks = np.zeros((N, N), np.float32)
    for _ in range(130):
        x, y = rng.uniform(3, N - 3, 2)
        cv2.circle(specks, (int(x * 16), int(y * 16)), int(rng.uniform(.4, 1.3) * 16), float(rng.uniform(.2, .8)), -1, cv2.LINE_AA, 4)
    marks += specks * .7
    for _ in range(rng.integers(3, 8)):
        a, turn, length = rng.uniform(.1, .9, 2) * N, rng.uniform(0, 6.3), rng.uniform(30, 190)
        t = np.linspace(0, 1, 12)[:, None]
        way = np.stack([np.cos(turn + .25 * t[:, 0]), np.sin(turn + .25 * t[:, 0])], 1)
        marks += line(a + way * t * length, rng.uniform(.3, .7), 1)
    if web:
        # An abandoned cobweb with dust in it, spun in the upper corner.
        hub = np.array([.42 * N, .26 * N])
        spokes = [np.array(p) * N for p in ([.02, .05], [.02, .42], [.22, .98], [.36, 1.02], [.72, .8], [.99, .5], [.98, .1], [.5, -.02])]
        for s in spokes:
            sag = np.array([rng.normal(0, 5), 9])
            t = np.linspace(0, 1, 16)[:, None]
            marks += line(hub + (s - hub) * t + sag * 4 * t * (1 - t), .62, 1)
        for k in range(1, 8):
            ring = []
            for a, b in zip(spokes, spokes[1:] + spokes[:1]):
                if rng.random() < .3:
                    if len(ring) > 1:
                        marks += line(ring, .28, 1)
                    ring = []
                    continue
                r = k * .085 + rng.normal(0, .012)
                p, q = hub + (a - hub) * r, hub + (b - hub) * r
                t = np.linspace(0, 1, 7)[:, None]
                ring += list(p + (q - p) * t + (hub - (p + q) / 2) * .22 * 4 * t * (1 - t))
            if len(ring) > 1:
                marks += line(ring, .28, 1)
    if crack:
        # One long crack with a branch: a bright and a dark edge.
        t = np.linspace(-.02, 1.02, 60)
        y = N * (.17 + .05 * np.sin(5 * t) + .09 * t - .16 * t**3) + np.cumsum(rng.normal(0, 1.3, 60))
        path = np.stack([t * N, y], 1)
        marks += line(path, 1., 1) + line(path[18:30] * [1, 0] + np.stack([np.linspace(0, 34, 12), y[18] - np.linspace(0, 96, 12)], 1), .8, 1)
        film += .1 * step(0, 6, Y - np.interp(X[0], path[:, 0], path[:, 1])[None])
    return np.clip(film, 0, 1), np.clip(marks, 0, 1)


rows = [[(.26, 9, 1), (.30, 24, 1), (.78, 34, 2)],
        [(.30, 8, 1), (.34, 10, 2, False, True), (.16, 5, 1)],
        [(.12, 8, 2), (.09, 8, 1), (.48, 12, 3, True)]]
sheets = [[pane(*kind) for kind in row] for row in rows]
for index, (name, quality) in enumerate((('glass-film', 80), ('glass-marks', 84))):
    picture = np.vstack([np.hstack([cell[index] for cell in row]) for row in sheets])
    cv2.imwrite(str(OUT / f'{name}.webp'), (picture * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
