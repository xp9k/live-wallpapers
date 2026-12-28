"""Reads the files of Bem.java."""
import struct
import numpy as np
def read(path):
    raw = open(path, 'rb').read()
    H0, slope, shelf, flat, L = struct.unpack('>5d', raw[:40]); at = 40; frames = []
    while at + 16 <= len(raw):
        m, k, t = struct.unpack('>iid', raw[at:at + 16]); end = at + 16 + 32 * m + 24 * k
        if end > len(raw): break
        frames.append((t, np.frombuffer(raw, '>f8', 4 * m, at + 16).reshape(m, 4).T.astype(float))); at = end
    return dict(H0=H0, slope=slope, shelf=shelf, flat=flat, L=L), frames
def ground(info, x):
    return -np.maximum(info['shelf'], 1 - np.maximum(0, x - info['flat']) * info['slope'])
