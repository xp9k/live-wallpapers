"""Step 3 of the library: python library.py <folder of .wave> <folder of .gz> <breaker.bin> <breaker.json>
Cuts the computed waves into sections that ride with the front, places the same marks in all of them, averages the runs."""
import glob, json, os, sys
import numpy as np
from pack import *
import waves, flows
KIND = [['spill'], ['weak'], ['strong']]       # cases that make the kinds 0, .5 and 1
BACK, AHEAD = -7., 5.
smooth01 = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def bell(f, sigma, axis=0):
    """Gaussian mean along an axis, sigma in samples; the ends are held."""
    if sigma <= 0: return f
    n = int(np.ceil(3 * sigma)); k = np.exp(-.5 * (np.arange(-n, n + 1) / sigma) ** 2); k /= k.sum()
    f = np.moveaxis(np.asarray(f, float), axis, 0); g = np.concatenate([np.repeat(f[:1], n, 0), f, np.repeat(f[-1:], n, 0)])
    return np.moveaxis(sum(w * g[i:i + len(f)] for i, w in enumerate(k)), 0, axis)
def pchip(x, y, at):
    x, y = np.asarray(x, float), np.asarray(y, float); h = np.diff(x); d = np.diff(y) / h; m = np.zeros_like(y)
    w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]; ok = d[:-1] * d[1:] > 0
    m[1:-1][ok] = ((w1 + w2)[ok]) / (w1[ok] / d[:-1][ok] + w2[ok] / d[1:][ok]); m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(x, at, side='right') - 1, 0, len(x) - 2); t = (at - x[i]) / h[i]
    return (1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1]
def front(x, depth, H, near):
    """First moment of the shoreward drop of the water column, like the tracker of the tank finds it."""
    dx = x[1] - x[0]; d = bell(depth, .10 * H / dx); drop = np.maximum(0, -np.gradient(d, dx)); drop[drop < .06] = 0
    for _ in range(6):
        w = drop * np.exp(-.5 * ((x - near) / (1.1 * H)) ** 2); near = (w * x).sum() / max(w.sum(), 1e-9)
    return near
def columns(px, py, x):
    """Water column above y = 0 of a surface that may fold: signed sum along it."""
    h = np.zeros(len(x)); dx = x[1] - x[0]
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(px), np.diff(py)))]); q = np.linspace(0, s[-1], len(px) * 12)
    X, Y = np.interp(q, s, px), np.interp(q, s, py); i = np.floor((.5 * (X[1:] + X[:-1]) - x[0]) / dx + .5).astype(int)
    ok = (i >= 0) & (i < len(x)); np.add.at(h, i[ok], (np.diff(X) * .5 * (Y[1:] + Y[:-1]))[ok] / dx); return h
def follow(t, x, at, wide):
    """Local straight-line fit: the smooth way of the front."""
    t, x, out = np.asarray(t), np.asarray(x), []
    for a in np.atleast_1d(at):
        s = np.interp(a, [-3, 0, 3, 8], [.5, wide, .45, .9]); w = np.exp(-.5 * ((t - a) / s) ** 2) + 1e-12; m = (w * t).sum() / w.sum(); q = (w * x).sum() / w.sum()
        out.append(q + (a - m) * (w * (t - m) * (x - q)).sum() / max(1e-9, (w * (t - m) ** 2).sum()))
    return np.array(out)
def flight(path, track=None):
    """Sections before the contact from the potential flow. Returns times in sqrt(H/g) and u-sampled curves in units of H."""
    info, frames = waves.read(path); tops = np.array([f[1][1].max() for f in frames]); Hb = tops.max(); unit = np.sqrt(Hb)
    end = frames[-1][0]; peak = tops.argmax(); u = places(); taus, curves, speeds, info_ = [], [], [], []; near = None; marks = []; raw = []
    for n, (t, (x, y, U, V)) in enumerate(frames):
        tau = (t - end) / unit
        if tau < FIRST - .6: continue
        H = tops[n] if n < peak else Hb; c = y.argmax(); g = np.arange(x[c] - 6 * Hb, x[c] + 7 * Hb, .01 * Hb)
        near = front(g, columns(x, y, g), Hb, x[c] + .6 * Hb if near is None else near + .2 * Hb)
        s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
        q = np.linspace(np.interp(x[c] - 8 * H, x[:c], s[:c]), np.interp(x[c] + 9 * H, x[c + 60:], s[c + 60:]), 6000); X, Y = np.interp(q, s, x), np.interp(q, s, y)
        dX, dY = np.gradient(X), np.gradient(Y); k = Y.argmax(); face = slice(k, len(q)); back = np.where(dX[face] < 0)[0]
        if len(back): tip, deep = k + back[0], k + back[-1]
        else: tip = deep = k + (dY[face] / np.maximum(dX[face], 1e-9)).argmin()
        raw.append((X, Y, q)); marks.append((q[k], q[tip], q[deep], H, near)); taus.append(tau); speeds.append((U, V, x, y))
    taus = np.array(taus); M = np.array(marks); steps = np.gradient(taus)
    found = M[:, 4].copy()
    if track is not None: M[:, 4] = track(taus)
    for (X, Y, q), (a, b, d, H, x0) in zip(raw, M):
        # Before there is a lip the marks lie a little apart on the steep face.
        mid, gap = .5 * (b + d), max(d - b, .22 * H); b, d = mid - .5 * gap, mid + .5 * gap; a = min(a, b - .25 * H)
        first, last = np.interp(x0 + BACK * H, X[:q.searchsorted(a)], q[:q.searchsorted(a)]), np.interp(x0 + AHEAD * H, X[q.searchsorted(d) + 1:], q[q.searchsorted(d) + 1:])
        at = pchip([0, .10, .22, .33, .40, .60, .80, .90, 1], [first, a - .60 * (a - first), a - .24 * (a - first), a - .065 * (a - first), a, b, d, d + .20 * (last - d), last], u)
        curves.append(np.column_stack([(np.interp(at, q, X) - x0) / H, np.interp(at, q, Y) / H]))
    return dict(taus=taus, curves=np.array(curves), H=Hb, unit=unit, x0=M[:, 4], found=found, end=end, frames=frames, speeds=speeds, info=info)
def before(path, track=None):
    f = flight(path, track); want = moments()[:CONTACT + 1]; c = f['curves']; c = bell(c, 1.0) * smooth01(-.05, -.6, f['taus'])[:, None, None] + c * (1 - smooth01(-.05, -.6, f['taus']))[:, None, None]
    i = np.clip(np.searchsorted(f['taus'], want, side='right') - 1, 0, len(c) - 2); t = np.clip((want - f['taus'][i]) / (f['taus'][i + 1] - f['taus'][i]), 0, 1)[:, None, None]
    return f, c[i] * (1 - t) + c[i + 1] * t
def thickness(c):
    """Distance through the sheet to the other side, along the surface points that look away from each other."""
    d = np.gradient(c, axis=0); n = np.column_stack([-d[:, 1], d[:, 0]]) / np.maximum(1e-6, np.hypot(*d.T))[:, None]
    v = c[None] - c[:, None]; r = np.linalg.norm(v, axis=2); inward = -(v * n[:, None]).sum(2) / np.maximum(r, 1e-6); against = (n[:, None] * n[None]).sum(2)
    r = np.where((inward > .6) & (against < -.1), r, 9.); return np.minimum(r.min(1), 1.5)

# After the contact: runs of the particle solver.
GRID = np.arange(BACK - .5, AHEAD + .5, .02)
def runs(files):
    """Of every picture: its time, the water column, the top of the water that holds together, its air. x absolute, everything in units of H later."""
    out = []
    for path in files:
        g, frames = flows.read(path); H, dx, x = g['H'], g['dx'], g['x']; least = max(2, int(round(.05 * H / dx))); near = None; rows = np.arange(len(g['y']))[:, None]
        for tau, r, a, u in frames:
            r = np.minimum(r, 1.1); s = (r + np.roll(r, 1, 1) + np.roll(r, -1, 1) + np.roll(r, 1, 0) + np.roll(r, -1, 0)) / 5
            wet = s > .42; hold = wet.copy()
            for k in range(1, least): hold[k:] &= wet[:-k]     # this cell and those below it are water
            hold[:least] = False; top = np.where(hold.any(0), np.where(hold, rows, 0).max(0), 0); i = np.arange(len(x)); t1 = np.minimum(top + 1, len(rows) - 1)
            part = np.clip((s[top, i] - .42) / np.maximum(1e-3, s[top, i] - s[t1, i]), 0, 1); T = g['y'][0] + (top + part) * dx
            deep = r.sum(0) * dx + g['ground']; white = sum((a * r)[np.maximum(0, top - k), i] for k in range(5)) / np.maximum(.5, sum(r[np.maximum(0, top - k), i] for k in range(5)))
            guess = near + .1 * H if near is not None else x[T.argmax()] + .5 * H; near = front(x, deep, H, guess); out.append(dict(tau=tau, x=x, top=T, air=white, near=near, H=H, run=path))
    return out
def middle(values, weights):
    """Weighted median over the first axis."""
    o = np.argsort(values, 0); v = np.take_along_axis(values, o, 0); w = np.cumsum(np.broadcast_to(weights[:, None], values.shape)[o, np.arange(values.shape[1])], 0); w /= w[-1]
    k = (w < .5).sum(0); return v[np.minimum(k, len(v) - 1), np.arange(values.shape[1])]
def after(pics, track):
    """Average surface and air on GRID at the moments after the contact."""
    want = moments()[AFTER:]; last = max(p['tau'] for p in pics); T, W = [], []
    tau = np.array([p['tau'] for p in pics]); H = pics[0]['H']
    # Later the fronts of the runs drift apart: each is laid at its own.
    own = tau * 0.; names = np.array([p['run'] for p in pics]); near = np.array([p['near'] for p in pics])
    for one in set(names): m = names == one; own[m] = follow(tau[m], near[m], tau[m], .3)
    own = track(tau) + (own - track(tau)) * smooth01(1.5, 4, tau)
    S = np.array([np.interp(o + GRID * H, p['x'], p['top']) / H for o, p in zip(own, pics)]); D = np.array([np.interp(o + GRID * H, p['x'], p['air']) for o, p in zip(own, pics)])
    for t in want:
        t = min(t, last - .1); wide = .06 + .10 * t; w = np.exp(-.5 * ((tau - t) / wide) ** 2); ok = w > .05
        blur = lambda f, s: bell(f, s / .02); T.append(blur(middle(S[ok], w[ok]), .012 + .016 * t)); W.append(blur((D[ok] * w[ok, None]).sum(0) / w[ok].sum(), .05 + .03 * t))
    return np.array(T), np.array(W)

def outline(c):
    """Highest water of a folded section over GRID."""
    h = np.full(len(GRID), -9.)
    for a, b in zip(c[:-1], c[1:]):
        lo, hi = sorted((a[0], b[0])); m = (GRID >= lo) & (GRID <= hi)
        if hi > lo: h[m] = np.maximum(h[m], a[1] + (b[1] - a[1]) * (GRID[m] - a[0]) / (b[0] - a[0]))
    return np.where(h > -1, h, np.interp(GRID, GRID[h > -1], h[h > -1]))
def splash_marks(T, want, contact):
    """Places of the crest, the top of the splash and its foot in the averaged surfaces, one row per moment."""
    out = []; x = GRID; at = contact + .06; crest = x[:np.searchsorted(x, contact)][T[0][:np.searchsorted(x, contact)].argmax()]
    for t, f in zip(want, T):
        beside = (x > crest - .25) & (x < crest + .06)
        if 0 < t < 3: crest = .4 * crest + .6 * x[beside][f[beside].argmax()]
        tops = np.where((f[1:-1] > f[:-2]) & (f[1:-1] >= f[2:]) & (x[1:-1] > max(crest + .3, at - .6)) & (x[1:-1] < at + .7))[0] + 1
        tops = [i for i in tops if f[i] - f[np.searchsorted(x, crest):i].min() > .015]
        if t < 3.4 and tops:
            i = max(tops, key=lambda i: f[i]); back = np.searchsorted(x, crest); M = f[i]; at = x[i]; valley = x[back + f[back:i + 1].argmin()]
        elif t < 3.4: M = f[np.searchsorted(x, at)]; valley = at - .09     # nothing has risen yet: the place where it will
        else: near = (x > crest - 1.4) & (x < crest + 1.6); M = f[near].max(); valley = None
        ahead = (x > (valley if valley is not None else crest)) & (x < crest + 2.8)
        if t > 3: ahead = (x > -2) & (x < 2.2)
        top = x[ahead & (f >= .86 * M)].max(); foot = min(x[ahead & (f >= max(.05, .17 * M))].max(), top + 1.7, at + .2 + .9 * max(t, 0)); out.append((crest, top, foot, M, 9 if valley is None else valley))
    out = np.array(out); join = smooth01(2.2, 4.2, want); a = out[:, 0] * (1 - join) + (out[:, 1] - 1.05) * join
    return np.column_stack([a, out[:, 1], out[:, 2]]), out[:, 3], out[:, 4]
def trace(f, marks, held=0.):
    """The surface as a curve by its marks. held: the places .80 to .92 wait at the foot, where the tube takes them."""
    a, b, d = marks; x = GRID; s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(f)))]); S = lambda v: np.interp(v, x, s)
    first, last, a, b, d = S(BACK), S(AHEAD), S(a), S(b), S(d)
    q = pchip([0, .10, .22, .33, .40, .60, .80, .90, 1], [first, a - .60 * (a - first), a - .24 * (a - first), a - .065 * (a - first), a, b, d, d + .20 * (last - d), last], places())
    q = q * (1 - held) + held * np.where(places() > .80, d + (last - d) * np.clip((places() - .92) / .08, 0, 1) ** 2, q)
    return np.column_stack([np.interp(q, s, x), np.interp(q, s, f)]), q
def build(name, wavedir, flowdir, seeds='*'):
    pics = runs(sorted(glob.glob(os.path.join(flowdir, name + '-' + seeds + '.gz')))); f = flight(os.path.join(wavedir, name + '.wave')); H = f['H']; u = places()
    # One way of the front through the contact, from both solvers.
    ta = np.concatenate([f['taus'], [p['tau'] for p in pics if p['tau'] > -.3]]); xa = np.concatenate([f['found'], [p['near'] for p in pics if p['tau'] > -.3]])
    fine = np.arange(FIRST - .7, LAST + 1, .05); way = follow(ta, xa, fine, .3); reach = max(p['tau'] for p in pics); track = lambda t: np.interp(t, fine, way)
    f, pre = before(os.path.join(wavedir, name + '.wave'), track); want = moments()[AFTER:]; T, W = after(pics, track); contact = pre[-1][76, 0]
    # Both solvers show the same water at the contact. The small difference between their surfaces fades away in a while.
    g = outline(pre[-1]); g = bell(np.where((GRID > contact - .45) & (GRID < contact + .12), 0, np.clip(g - T[0], -.12, .12)), 4)
    T = T + g * (1 - smooth01(0, 1.6, want))[:, None]
    # Thin sheets reach higher in this plane than in nature, where they tear along the shore and lose their way in the air.
    marks, M, dip = splash_marks(T, want, contact); top = max([0, *M[(want < 3.4) & (dip < 9)]]); limit = .92
    soft = .035 + .03 * smooth01(.3, 1, want)
    for k, t in enumerate(want):
        g = T[k]; early = smooth01(.1, .5, t) * (1 - smooth01(3.2, 4.2, t))
        if top > limit and dip[k] < 9: g = g - (g - np.minimum(g, .4)) * (1 - (limit - .4) / (top - .4)) * (1 - smooth01(3.2, 4.2, t)) * smooth01(dip[k] - .06, dip[k] + .06, GRID)
        T[k] = g * (1 - early) + bell(g, soft[k] / .02) * early
    marks, M, dip = splash_marks(T, want, contact); marks[1:] = bell(marks, 1.2)[1:]; closed = smooth01(.0, 1.2, want); sunk = smooth01(.85, 1.3, want); gone = smooth01(1.3, 2.1, want); marks[:, 1] = np.maximum(marks[:, 1], marks[:, 0] + .3); marks[:, 2] = np.maximum(marks[:, 2], marks[:, 1] + .05)
    post, air = [], []
    for k, t in enumerate(want):
        c, q = trace(T[k], marks[k], 1 - gone[k]); post.append(c); air.append(np.interp(c[:, 0], GRID, W[k]))
    post, air = np.array(post), np.array(air)
    # The tube goes on for a while behind the sheet and closes: from the foot of the splash back under the surface, once around the
    # hollow and to the foot again. Later all these places wait at the foot and spread over the trough.
    below = (u > .80) & (pre[-1][:, 0] > contact); land = u[below].min()     # the place on the face under the tip
    q = np.linspace(.605, land, 400); tube = np.column_stack([np.interp(q, u, pre[-1][:, k]) for k in (0, 1)]); step = np.diff(tube, axis=0)
    turn = np.abs(np.diff(np.unwrap(np.arctan2(step[:, 1], step[:, 0])), prepend=0)); turn[0] = 0
    s = np.concatenate([[0], np.cumsum(np.hypot(*step.T) + .16 * turn)]); v = (u - .80) / .12; inside = (v > 0) & (v < 1); w = np.clip((v - .14) / .72, 0, 1)
    tube = np.column_stack([np.interp(w * s[-1], s, tube[:, k]) for k in (0, 1)]); root = tube[inside][-1] - [0, .03]; off = np.clip(np.minimum(v, 1 - v) / .14, 0, 1)
    for k, t in enumerate(want):
        if t >= 1.3: break
        foot = np.array([marks[k][2], np.interp(marks[k][2], GRID, T[k])]); at = root + [np.interp(t, want, marks[:, 0]) - marks[0, 0], 0]; at = at + (foot - at) * sunk[k]
        c = at + (tube - root) * (1 - closed[k]); c = foot + (c - foot) * off[:, None]
        c[:, 1] = np.minimum(c[:, 1], np.interp(c[:, 0], GRID, T[k]) - .025 * off); post[k][inside] = c[inside]
    # Air: from the solver, and the thrown sheet tears into drops. The rim of the lip is ragged just before it lands.
    white = np.zeros((MOMENTS, PLACES))
    for k, t in enumerate(want):
        # It whitens from the contact outwards: ahead with the splash, back over the sheet that goes on falling.
        reach_ = smooth01(0, 3.2, t); left, right = .57 - .15 * reach_, .64 + .17 * smooth01(0, .8, t)
        thrown = smooth01(-.05, .45, t) * smooth01(left - .07, left + .03, u) * (1 - smooth01(right, right + .07, u)) * (.93 - .28 * smooth01(4, 13, t))
        a = np.clip(1.35 * air[k], 0, 1); white[AFTER + k] = 1 - (1 - a) * (1 - thrown) if t < 3 else np.maximum(a, thrown) * smooth01(3, 6, t) + (1 - (1 - a) * (1 - thrown)) * (1 - smooth01(3, 6, t))
    for k, t in enumerate(moments()[:CONTACT + 1]): white[k] = np.maximum(white[k], .55 * smooth01(-.7, 0, t) * np.exp(-((u - .6) / .035) ** 2))
    late = smooth01(1.8, 3, want)[:, None, None]; post = post * (1 - late) + bell(post, 1.1) * late
    curve = np.concatenate([pre, post])
    w = np.array([thickness(c) for c in curve]); w = bell(np.log(np.maximum(w, .02)), 2.2, 1); w = np.exp(np.concatenate([bell(w[:AFTER], 1.), bell(w[AFTER:], 1.)]))
    out = np.concatenate([curve, bell(white, 1.5, 1)[..., None], w[..., None]], 2)
    # The computed bore goes on unchanged where a run was not long enough.
    return out, dict(contact=contact, reach=reach, marks=marks, M=M, track=(fine, way), flight=f, top=top)
def forget(own, strong):
    """A bore forgets how it broke: after some heights all of them are the same quasi-steady front, best seen in the strongest."""
    w = smooth01(4.2, 8, moments())[:, None, None]; return own * (1 - w) + strong * w
if __name__ == '__main__':
    wavedir, flowdir, binary, numbers = sys.argv[1:5]; kinds, lips = [], []
    for (name,) in KIND:
        out, more = build(name, wavedir, flowdir); kinds.append(out); f = more['flight']; H = f['H']; tip = out[:CONTACT + 1, 76]
        t = moments()[:CONTACT + 1]; way, speed = more['track']; v = np.gradient(tip[:, :2], t, axis=0)[-2] + [np.interp(-.1, way, np.gradient(speed, way)) / H, 0]
        lips.append([float(more['contact']), float(tip[:, 1].max() - tip[-1, 1]), float(np.hypot(*v)), float(np.sqrt(2 * max(.02, more['M'][moments()[AFTER:] < 2.6].max() - more['M'][0])))])
        print(name, 'H', round(H, 3), 'runs to', round(more['reach'], 2), 'splash', round(more['top'], 2), 'lip', np.round(lips[-1], 2))
    kinds = [forget(one, kinds[-1]) for one in kinds]; pack(kinds, binary); json.dump(dict(row=CONTACT, steps=[1 / STEP0, 1 / STEP1], lip=lips), open(numbers, 'w'))
