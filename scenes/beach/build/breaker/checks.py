"""Known numbers against the computed waves: python checks.py <folder of .wave> <case,case>"""
import sys
from library import *
for name in sys.argv[2].split(','):
    info, fr = waves.read(sys.argv[1] + '/' + name + '.wave'); tops = np.array([f[1][1].max() for f in fr]); Hb = tops.max(); end = fr[-1][0]; g = lambda x: -waves.ground(info, x)
    steep = next((k for k, f in enumerate(fr) if (np.diff(f[1][0]) < 0).any()), len(fr) - 1); x, y, u, v = fr[steep][1]; c = y.argmax()
    T = np.array([f[0] for f in fr]); xc = np.array([f[1][0][f[1][1].argmax()] for f in fr]); speed = np.polyfit(T[max(0, steep - 14):steep + 1], xc[max(0, steep - 14):steep + 1], 1)[0]
    print(f"{name}: H0 {info['H0']} slope 1:{1 / info['slope']:.0f} S0 {1.521 * info['slope'] / np.sqrt(info['H0']):.3f}; vertical face at depth {g(x[c]):.3f}, H {y[c]:.3f}, H/h {y[c] / g(x[c]):.2f}, crest speed {speed:.3f} = {speed / np.sqrt(g(x[c]) + y[c]):.2f} sqrt(g(h+H)), fastest water/crest speed {np.hypot(u, v).max() / speed:.2f}")
    if steep < len(fr) - 3:
        P = []
        for t, (x, y, u, v) in fr[steep + 1:]:
            b = np.where(np.diff(x) < 0)[0][0]; w = slice(max(0, b - 2), b + 3); P.append((t, x[w].mean(), y[w].mean(), u[w].mean(), v[w].mean()))
        P = np.array(P); late = P[:, 0] > end - .55 * (end - P[0, 0]); a = np.polyfit(P[late, 0], P[late, 4], 1)[0]
        print(f"   lip: flight {(end - P[0, 0]) / np.sqrt(Hb):.2f} sqrt(H/g), falls with {-a:.2f} g, forward speed {P[-1, 3] / speed:.2f} c, at contact {np.hypot(*P[-1, 3:]) / np.sqrt(Hb):.2f} sqrt(gH), falls {(P[:, 2].max() - P[-1, 2]) / Hb:.2f} H, reaches {(P[-1, 1] - xc[-1]) / Hb:.2f} H before the crest")
