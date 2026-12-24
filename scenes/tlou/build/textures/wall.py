"""Relief and colour of the plaster wall and the paint of the emblem.

The damage is measured from the original pictures (outlines traced by hand, fine cracks by shape from shading) and
rebuilt as a height map in millimetres. Colour comes from the material of each layer, so no light is left in the maps.
Run from the repository root: python build/textures/wall.py"""
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src/assets/textures'
# The original pictures: the emblem and the whole room.
SOURCE = ROOT / 'build/textures/source'

# The camera of src/modules/layout.js.
FOCAL, HORIZON, YAW = 5365.28, 1109.1, np.radians(40.9143)
EYE = np.array([0, .4534, 2.3327])
# Part of the wall with its own map: left, bottom, width and height in metres, size in pixels.
LEFT = (.87, -.17, .9, 1.23, 2048, 2800)
MM = LEFT[4] / LEFT[2] / 1000  # pixels in a millimetre


def picture(name):
    return cv2.imread(str(SOURCE / name), cv2.IMREAD_COLOR)


def to_wall(points):
    """Pixels of the 4K picture to metres on the face of the wall."""
    p = np.asarray(points, float)
    a = (p[..., 0] - 1920) / FOCAL
    x = a * np.cos(YAW) + np.sin(YAW)
    z = a * np.sin(YAW) - np.cos(YAW)
    k = -EYE[2] / z
    return np.stack([EYE[0] + k * x, EYE[1] - k * (p[..., 1] - HORIZON) / FOCAL], -1)


def to_map(points, region=LEFT):
    left, bottom, width, height, w, h = region
    p = to_wall(points)
    return np.stack([(p[..., 0] - left) / width * w, (1 - (p[..., 1] - bottom) / height) * h], -1)


def rectify(image, corner=(0, 0), scale=1, region=LEFT, blur=cv2.INTER_CUBIC):
    """Lays a picture, placed at a corner of the 4K frame, flat on the wall."""
    h, w = image.shape[:2]
    source = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    target = to_map(source * scale + corner, region).astype(np.float32)
    m = cv2.getPerspectiveTransform(source, target)
    return cv2.warpPerspective(image, m, (region[4], region[5]), flags=blur, borderMode=cv2.BORDER_REPLICATE)


# --- noise ---------------------------------------------------------------------------------------------------------

def spectrum(shape, seed, low, high, slope):
    """Seamless noise with details between low and high pixels, standard deviation 1."""
    h, w = shape
    f = np.hypot(np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None])
    f[0, 0] = 1
    a = f ** -slope * np.exp(-(f * low) ** 2) * (1 - np.exp(-(f * high) ** 2))
    n = np.fft.rfft2(np.random.default_rng(seed).normal(size=shape))
    r = np.fft.irfft2(n * a, s=shape).astype(np.float32)
    return r / r.std()


def cells(shape, seed, size, jitter=.95):
    """Distance to the nearest and to the second nearest seed in cells, and the height of a broken facet, 0..1."""
    h, w = shape
    rng = np.random.default_rng(seed)
    gy, gx = np.mgrid[-1:h // size + 2, -1:w // size + 2]
    points = np.stack([gx, gy], -1).reshape(-1, 2) + rng.uniform(-.5, .5, (gx.size, 2)) * jitter + .5
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    near = np.full((2, h, w), 1e9, np.float32)
    row = w // size + 3
    cy, cx = (yy // size).astype(int) + 1, (xx // size).astype(int) + 1
    facet = np.c_[rng.uniform(size=len(points)), rng.normal(size=(len(points), 2)) * .3].astype(np.float32)
    best = np.zeros((h, w), np.float32)
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            k = np.clip(cy + j, 0, h // size + 2) * row + np.clip(cx + i, 0, row - 1)
            dx = points[k, 0].astype(np.float32) * size - xx
            dy = points[k, 1].astype(np.float32) * size - yy
            d = np.hypot(dx, dy)
            value = facet[k, 0] + (facet[k, 1] * dx + facet[k, 2] * dy) / size
            closer = d < near[0]
            near[1] = np.where(closer, near[0], np.minimum(near[1], d))
            best = np.where(closer, value, best)
            near[0] = np.where(closer, d, near[0])
    return near[0] / size, near[1] / size, best


def blur(a, sigma):
    if sigma < 12:
        return cv2.GaussianBlur(a, (0, 0), sigma, borderType=cv2.BORDER_REFLECT)
    k = max(2, int(sigma / 5))
    small = cv2.resize(a, (a.shape[1] // k, a.shape[0] // k), interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), sigma / k, borderType=cv2.BORDER_REFLECT)
    return cv2.resize(small, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def warp(a, dx, dy):
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return cv2.remap(a, xx + dx.astype(np.float32), yy + dy.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


# --- measuring -----------------------------------------------------------------------------------------------------

def relief(light, toward=(.55, .835), keep=.12, floor=.0006):
    """Shape from shading: the picture is lit from the upper left, so brightness is the slope along that direction."""
    pad = 64
    p = np.pad(light, pad, mode='reflect')
    ky = np.fft.fftfreq(p.shape[0])[:, None] * 2 * np.pi
    kx = np.fft.rfftfreq(p.shape[1])[None] * 2 * np.pi
    along = 1j * (kx * toward[0] + ky * toward[1])
    f = np.fft.rfft2(p) * np.conj(along) / (np.abs(along) ** 2 + keep * (kx * kx + ky * ky) + floor)
    f[0, 0] = 0
    return np.fft.irfft2(f, s=p.shape)[pad:-pad, pad:-pad].astype(np.float32)


def shape(polygon, region=LEFT, grow=0):
    """Signed distance in millimetres to an outline traced in the picture, positive inside."""
    m = np.zeros((region[5], region[4]), np.uint8)
    cv2.fillPoly(m, [np.round(to_map(polygon, region) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    inside = cv2.distanceTransform((m > 127).astype(np.uint8), cv2.DIST_L2, 5)
    outside = cv2.distanceTransform((m <= 127).astype(np.uint8), cv2.DIST_L2, 5)
    return (inside - outside) / MM + grow


def lines(paths, region=LEFT):
    """Distance in millimetres to the nearest of the traced lines."""
    m = np.full((region[5], region[4]), 255, np.uint8)
    for path in paths:
        cv2.polylines(m, [np.round(to_map(path, region) * 16).astype(np.int32)], False, 0, 1, cv2.LINE_8, 4)
    return cv2.distanceTransform(m, cv2.DIST_L2, 5) / MM


# --- the damage, traced in pixels of the 4K picture ----------------------------------------------------------------

EARTH = [(-240, 1868), (20, 1858), (48, 1862), (62, 1885), (85, 1908), (112, 1920), (140, 1917), (165, 1907), (190, 1905),
    (212, 1912), (232, 1938), (262, 1956), (290, 1968), (312, 1990), (340, 2003), (372, 2004), (412, 1999), (415, 1955),
    (417, 1930), (440, 1936), (470, 1948), (490, 1930), (500, 1908), (540, 1908), (548, 1917), (572, 1917), (588, 1906),
    (604, 1899), (655, 1893), (705, 1884), (765, 1876), (772, 1886), (786, 1888), (792, 1901), (803, 1894), (850, 1889),
    (862, 1876), (868, 1866), (890, 1857), (903, 1845), (900, 1830), (884, 1800), (874, 1782), (882, 1766), (896, 1760),
    (906, 1770), (915, 1780), (936, 1783), (938, 1789), (926, 1803), (916, 1813), (916, 1838), (930, 1843), (926, 1870),
    (924, 1938), (940, 1953), (966, 1976), (986, 1964), (1010, 1978), (1042, 1986), (1078, 1995), (1086, 1980), (1108, 1957),
    (1122, 1935), (1141, 1915), (1152, 1905), (1146, 1893), (1130, 1889), (1112, 1903), (1096, 1916), (1086, 1902),
    (1080, 1882), (1086, 1856), (1102, 1845), (1110, 1830), (1110, 1806), (1102, 1796), (1086, 1778), (1073, 1772),
    (1081, 1740), (1086, 1712), (1106, 1698), (1122, 1701), (1158, 1702), (1166, 1680), (1180, 1664), (1200, 1654),
    (1212, 1644), (1214, 1633), (1228, 1626), (1242, 1637), (1256, 1646), (1264, 1667), (1268, 1688), (1278, 1700),
    (1300, 1716), (1302, 1726), (1262, 1728), (1235, 1728), (1216, 1736), (1218, 1745), (1238, 1752), (1250, 1768),
    (1252, 1790), (1272, 1800), (1284, 1815), (1275, 1828), (1290, 1850), (1292, 1870), (1300, 1885), (1330, 1905),
    (1390, 1890), (1440, 1925), (1500, 1915), (1600, 1960), (1600, 3400), (-240, 3400)]
# Pieces of plaster that still stick to the earth.
ISLANDS = [
    [(1160, 1704), (1190, 1703), (1216, 1712), (1212, 1728), (1196, 1744), (1180, 1738), (1168, 1722)],
    [(322, 2062), (342, 2012), (398, 2004), (426, 2012), (434, 2040), (424, 2070), (396, 2086), (384, 2062), (350, 2066)],
    [(736, 1970), (746, 1962), (756, 1980), (752, 1996), (742, 1990)],
    [(1262, 2035), (1300, 2012), (1350, 2018), (1420, 2010), (1470, 2090), (1440, 2240), (1350, 2260), (1300, 2190), (1290, 2080)],
    [(-240, 1892), (20, 1892), (30, 1930), (28, 1995), (0, 2005), (-240, 2005)],
    [(606, 2064), (640, 2050), (680, 2026), (692, 2030), (688, 2046), (650, 2066), (612, 2078)]]
# Plaster broken into crumbs.
RUBBLE = [
    [(30, 1800), (60, 1785), (100, 1772), (140, 1778), (165, 1795), (178, 1840), (182, 1870), (165, 1885), (140, 1905),
        (100, 1895), (70, 1870), (40, 1845)],
    [(250, 1900), (290, 1870), (340, 1860), (380, 1810), (440, 1790), (480, 1755), (520, 1785), (522, 1840), (500, 1890),
        (470, 1935), (420, 1925), (360, 1930), (330, 1960), (280, 1950)],
    [(1000, 1650), (1060, 1640), (1130, 1645), (1200, 1640), (1195, 1660), (1160, 1690), (1100, 1690), (1050, 1700),
        (1000, 1760), (950, 1760), (930, 1715), (980, 1700)],
    [(1285, 1810), (1345, 1790), (1420, 1800), (1400, 1880), (1300, 1870)],
    [(1040, 5), (1145, 55), (1190, 65), (1350, 60), (1400, 110), (1350, 200), (1290, 170), (1200, 160), (1110, 130), (1060, 70)]]
# Chips in the upper corner and a gap behind the loose slab: only the coat is gone there.
HOLES = [
    [(757, 1606), (749, 1639), (746, 1680), (751, 1712), (740, 1716), (727, 1707), (724, 1689), (732, 1662), (745, 1632), (752, 1614)],
    [(975, 128), (990, 132), (1018, 150), (1020, 162), (1000, 172), (985, 160), (968, 160)],
    [(1078, 178), (1095, 170), (1116, 188), (1108, 198), (1084, 196)],
    [(1062, 234), (1084, 246), (1082, 256), (1064, 250)],
    [(1052, 270), (1074, 268), (1068, 288), (1060, 284)],
    [(1110, 296), (1122, 276), (1150, 274), (1166, 288), (1172, 318), (1180, 328), (1150, 326), (1118, 326)],
    [(1280, 326), (1300, 318), (1318, 302), (1342, 304), (1352, 288), (1362, 296), (1358, 392), (1346, 398), (1342, 432),
        (1334, 400), (1300, 390), (1298, 340)],
    [(815, 1868), (828, 1865), (836, 1876), (826, 1884), (812, 1880)],
    [(1266, 1632), (1276, 1628), (1282, 1638), (1274, 1646), (1264, 1642)],
    [(1326, 1628), (1338, 1630), (1336, 1646), (1326, 1644)],
    [(1306, 1764), (1320, 1750), (1342, 1762), (1336, 1774), (1310, 1774)]]
# Edges of the paint coat that stand off the wall: depth and reach of the hollow, then the edge with its high side on the left.
LIPS = [
    (3.6, 5, [(1035, 975), (1060, 966), (1095, 962), (1130, 958), (1150, 957), (1165, 960), (1200, 968), (1230, 971), (1250, 968),
        (1268, 967), (1290, 974), (1320, 978), (1338, 981)]),
    (2.4, 5, [(932, 1122), (942, 1126), (950, 1133), (956, 1126), (967, 1126), (973, 1115)]),
    (2.4, 6, [(959, 1195), (967, 1201), (975, 1198), (982, 1204), (995, 1201), (1007, 1206), (1015, 1200), (1027, 1203), (1044, 1211)]),
    (2, 6, [(1017, 1075), (1025, 1077), (1040, 1065), (1042, 1047), (1040, 1037), (1046, 1022), (1044, 1010), (1050, 995)]),
    (1.1, 9, [(1162, 905), (1161, 890), (1175, 875), (1195, 869), (1220, 870), (1235, 877), (1247, 890), (1265, 900)]),
    (1.8, 5, [(1265, 947), (1280, 956), (1292, 967), (1310, 972), (1325, 979)]),
    (2.6, 7, [(1265, 1025), (1275, 1035), (1290, 1040), (1302, 1036), (1307, 1047), (1320, 1062), (1330, 1072), (1345, 1075)]),
    (2.6, 7, [(1220, 1165), (1232, 1172), (1240, 1177), (1247, 1186), (1262, 1191), (1275, 1186)]),
    (1.2, 6, [(1252, 1122), (1254, 1140), (1247, 1155), (1248, 1170)]),
    (1.6, 5, [(1265, 1315), (1275, 1322), (1285, 1325), (1297, 1337)]),
    (2.6, 7, [(380, 1362), (415, 1376), (468, 1394), (506, 1418), (545, 1438), (574, 1447), (615, 1462), (648, 1476), (668, 1494),
        (692, 1506), (706, 1503), (727, 1509), (756, 1515), (792, 1521), (818, 1529), (851, 1535), (886, 1538), (909, 1535),
        (945, 1540), (974, 1538), (995, 1531)]),
    (1.9, 9, [(854, 1503), (874, 1491), (898, 1482), (924, 1465), (939, 1444), (959, 1440), (977, 1432), (995, 1444), (1004, 1454),
        (1027, 1464), (1045, 1471), (1065, 1485), (1074, 1503)]),
    (1.7, 7, [(1140, 1487), (1156, 1466), (1175, 1456), (1200, 1441), (1212, 1428), (1231, 1430), (1240, 1434)]),
    (1.2, 4, [(279, 690), (321, 691), (357, 686), (393, 704), (411, 719), (436, 733)]),
    (1.2, 5, [(329, 1033), (346, 1020), (371, 1019)]), (1.3, 4, [(396, 1061), (414, 1069), (432, 1067)]),
    (.9, 6, [(314, 1204), (357, 1197), (379, 1186), (404, 1181)]), (1, 5, [(150, 1420), (210, 1418), (260, 1404), (300, 1412), (340, 1420)])]
# A slab of plaster that has come loose.
SLAB = [(736, 1530), (757, 1548), (768, 1571), (777, 1590), (793, 1592), (808, 1604), (821, 1622), (826, 1648), (841, 1666),
    (850, 1700), (853, 1744), (814, 1733), (782, 1724), (765, 1722), (755, 1712), (750, 1692), (747, 1665), (749, 1638), (756, 1608),
    (746, 1580), (733, 1556)]
# Cracks: width and depth in millimetres, then the line.
CRACKS = [
    (3.2, 7, [(945, 1876), (975, 1863), (1000, 1851), (1020, 1845), (1045, 1840), (1060, 1848), (1080, 1855)]),
    (2.6, 7, [(1056, 1874), (1070, 1877), (1082, 1874)]),
    (1.4, 4, [(925, 1922), (948, 1921), (962, 1918), (976, 1909)]),
    (1.4, 4, [(958, 1949), (985, 1952)]),
    (.9, 3, [(998, 1915), (1010, 1905), (1040, 1905), (1058, 1912), (1080, 1912)]),
    (1.1, 4, [(692, 1704), (709, 1712), (736, 1721), (762, 1724)]),
    (1.6, 6, [(748, 1717), (782, 1726), (814, 1734), (835, 1738), (862, 1750)]),
    (1.8, 6, [(478, 1757), (484, 1768), (482, 1782), (500, 1786), (526, 1788), (523, 1828), (508, 1846)]),
    (1.8, 5, [(333, 1730), (335, 1750)]),
    (2.3, 6, [(829, 1658), (823, 1630), (808, 1602), (792, 1593), (777, 1587), (766, 1570)]),
    (1.1, 4, [(900, 1696), (873, 1685), (845, 1671), (828, 1655), (824, 1638)]),
    (1.7, 4, [(524, 1611), (551, 1605), (574, 1601)]),
    (.9, 2.5, [(733, 1532), (753, 1547), (765, 1562), (773, 1582)]),
    (1.2, 3, [(727, 1547), (742, 1576), (753, 1603)]),
    (.8, 1.8, [(1250, 1494), (1281, 1499), (1300, 1492), (1312, 1501), (1331, 1504)]),
    (.6, 1.6, [(357, 686), (368, 672), (407, 651)]),
    (1.2, 4, [(383, 1815), (389, 1838), (378, 1860)]),
    (1, 3, [(240, 1748), (266, 1765), (298, 1788)]),
    (2.2, 6, [(352, 1936), (378, 1926), (404, 1914), (430, 1902), (452, 1886)]),
    (2, 6, [(1185, 1655), (1210, 1668), (1262, 1700), (1290, 1714), (1330, 1722), (1352, 1732), (1400, 1728)]),
    (2.4, 6, [(1000, 0), (1050, 14), (1090, 26), (1120, 40), (1146, 58), (1150, 70), (1190, 70), (1212, 80), (1240, 80),
        (1262, 72), (1300, 78), (1330, 66), (1400, 70)]),
    (1.4, 4, [(1268, 4), (1276, 24), (1282, 56)]),
    (1.2, 4, [(944, 36), (960, 46), (982, 50), (1005, 58), (1040, 72), (1060, 76)])]
# Marks of a tool in the undercoat.
GROOVES = [
    (6, 5, [(1046, 2140), (1068, 2110), (1092, 2080), (1112, 2045), (1136, 2000), (1160, 1980), (1184, 1958)]),
    (5, 6, [(1112, 2140), (1142, 2105), (1162, 2085), (1190, 2050), (1214, 2022), (1232, 2008), (1250, 2000)]),
    (4, 5, [(1162, 2085), (1164, 2110), (1170, 2126), (1180, 2134)]),
    (4, 5, [(1236, 2008), (1244, 2032)]),
    (5, 5, [(1280, 1960), (1284, 1990), (1288, 2050), (1300, 2076), (1312, 2084)]),
    (5, 4, [(118, 1958), (146, 1974), (175, 1977), (202, 1968), (236, 1955)]),
    (5, 4, [(236, 2054), (262, 2048), (290, 2038), (322, 2030)]),
    (4, 5, [(484, 2116), (502, 2102), (524, 2084)]),
    (3, 3, [(608, 2062), (640, 2054), (662, 2038), (690, 2008)]),
    (3, 4, [(350, 2080), (352, 2108)]), (3, 3, [(822, 1946), (827, 1980)])]


def lip(path, region=LEFT, reach=30):
    """Distance in millimetres to a traced edge, negative on its high side (left of the way along the edge)."""
    p, mm = to_map(np.float64(path), region), region[4] / region[2] / 1000
    x0, y0 = np.maximum(p.min(0) - reach * mm, 0).astype(int)
    x1, y1 = (p.max(0) + reach * mm).astype(int)
    yy, xx = np.mgrid[y0:min(y1, region[5]), x0:min(x1, region[4])].astype(np.float32)
    best, side = np.full(xx.shape, 1e9, np.float32), np.zeros(xx.shape, np.float32)
    for a, b in zip(p[:-1], p[1:]):
        d = b - a
        t = np.clip(((xx - a[0]) * d[0] + (yy - a[1]) * d[1]) / (d @ d), 0, 1)
        gap = np.hypot(xx - a[0] - t * d[0], yy - a[1] - t * d[1])
        turn = d[0] * (yy - a[1]) - d[1] * (xx - a[0])
        # Where two pieces are equally near, the one seen less at a slant decides.
        gap = gap - 1e-4 * np.abs(turn) / np.hypot(*d)
        side = np.where(gap < best, turn, side)
        best = np.minimum(best, gap)
    ends = np.minimum(np.hypot(xx - p[0][0], yy - p[0][1]), np.hypot(xx - p[-1][0], yy - p[-1][1])) / mm
    return (slice(y0, y0 + xx.shape[0]), slice(x0, x0 + xx.shape[1])), np.where(side > 0, best, -best) / mm, ends


# --- layers --------------------------------------------------------------------------------------------------------

def gash(path, width, depth, rag, swell, region=LEFT):
    """Height of a crack: the edge on the left of its way is sharp and stands off a little, the other one is worn.
    The crack swells and narrows on its way and runs out at both ends."""
    box, d, ends = lip(path, region)
    p = to_map(np.float64(path), region)
    length = np.hypot(*np.diff(p, axis=0).T).sum() / region[4] * region[2] * 1000
    taper = step(0, min(28, .45 * length), ends)
    w = width * np.clip(.8 + .45 * swell[box], .25, 1.8) * (.12 + .88 * taper)
    d = d + rag[box] * min(1, .35 + .2 * width)
    cut = step(-.12, .15, d) * (1 - step(w * .5, w * 1.5 + .3, d))
    return box, .4 * np.exp(np.minimum(d, 0) / 4) * (d < 0) * taper - depth * (.3 + .7 * taper) * cut


def branches(path, seed, every=60):
    """Short side cracks that leave a traced one at random places."""
    p, rng = np.float64(path), np.random.default_rng(seed)
    way = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    for _ in range(int(way[-1] / every + rng.uniform())):
        s = rng.uniform(.12, .9) * way[-1]
        k = np.searchsorted(way, s) - 1
        at = mix(p[k], p[k + 1], (s - way[k]) / (way[k + 1] - way[k]))
        turn = np.arctan2(*(p[k + 1] - p[k])[::-1]) + rng.choice((-1, 1)) * rng.uniform(.4, 1.2)
        side = [at]
        for _ in range(rng.integers(3, 8)):
            turn += rng.normal() * .45
            side.append(side[-1] + rng.uniform(4, 11) * np.array([np.cos(turn), np.sin(turn)]))
        yield side


def linear(image):
    return (np.clip(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255, 0, 1)) ** 2.2


def window_of(box, soft, region=LEFT):
    """1 inside a box of the picture, fading to 0 at its edge."""
    x0, y0, x1, y1 = box
    d = shape([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], region)
    return step(0, soft, d)


def cracks_of(light, mask, low, high, size, width=1.4):
    """Finds thin dark lines: the darkest direction of a long narrow filter, kept when the line is long enough.
    Returns the surroundings of the lines and the dark core of the lines, 0..1."""
    yy, xx = np.mgrid[-20:21, -20:21].astype(np.float32)
    best = np.full(light.shape, -1e9, np.float32)
    for k in range(16):
        a = np.pi * k / 16
        along, across = xx * np.cos(a) + yy * np.sin(a), yy * np.cos(a) - xx * np.sin(a)
        thin = np.exp(-(along / 7) ** 2 / 2 - (across / width) ** 2 / 2)
        wide = np.exp(-(along / 7) ** 2 / 2 - (across / width / 3.2) ** 2 / 2)
        best = np.maximum(best, cv2.filter2D(light, -1, wide / wide.sum() - thin / thin.sum(), borderType=cv2.BORDER_REFLECT))
    best *= mask
    n, label, box, _ = cv2.connectedComponentsWithStats((best > low).astype(np.uint8), connectivity=8)
    top = np.zeros(n, np.float32)
    np.maximum.at(top, label.ravel(), best.ravel())
    keep = (np.hypot(box[:, 2], box[:, 3]) > size) & (top > high)
    keep[0] = False
    line = keep[label].astype(np.float32)
    near = cv2.dilate(line, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
    soft = cv2.GaussianBlur(light, (0, 0), width * .45)
    disc = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(width * 5) | 1, int(width * 5) | 1))
    dark = cv2.morphologyEx(soft, cv2.MORPH_CLOSE, disc) - soft
    close = blur(cv2.dilate(line, np.ones((3, 3), np.uint8)), 1.2)
    core = step(1.6 * high, 5.5 * high, dark * mask) * np.clip(close * 1.4, 0, 1)
    # Loose specks are grain, not cracks.
    _, label, box, _ = cv2.connectedComponentsWithStats((core > .12).astype(np.uint8), connectivity=8)
    return np.clip(blur(near, 4), 0, 1), core * step(.3 * size, .7 * size, np.hypot(box[:, 2], box[:, 3]))[label]


def scan_paint():
    """Slope of the painted wall around the emblem, its stains, and the paint itself."""
    art = linear(rectify(picture('emblem.png'), *ART))
    known = window_of((128, 440, 1342, 1692), 14)
    paint = step(2.2, 4.5, over_wall(art)) * window_of((240, 630, 1260, 1560), 2)
    dry = known * (1 - cv2.dilate(paint, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))))
    log = np.log(art + .0012)
    weight = blur(dry, 30) + 1e-3
    light = (log - blur(log * dry, 30) / weight) * cv2.erode(dry, np.ones((5, 5)))
    near, line = cracks_of(light, dry, .072, .125, 46)
    fine = cv2.GaussianBlur(light, (0, 0), .6)
    slope = fine * near + blur(light, 3) * (1 - near) * .5
    return art, dry, slope, line, light


def shock(a, steps):
    """Turns the soft slopes of an enlarged picture into facets with sharp edges."""
    for _ in range(steps):
        s = cv2.GaussianBlur(a, (0, 0), 1.6)
        bend = cv2.Laplacian(s, cv2.CV_32F, ksize=3)
        k = np.ones((3, 3), np.uint8)
        a = np.where(bend > 0, mix(a, cv2.erode(a, k), .45), mix(a, cv2.dilate(a, k), .45))
    return a


def scan_rubble():
    """Coarse relief of the broken parts from the original frame."""
    frame = cv2.bilateralFilter(picture('room.png'), 9, 22, 5)
    frame = linear(rectify(frame))
    known = np.maximum(window_of((-80, 1630, 1342, 2134), 14), window_of((700, 14, 1342, 470), 60))
    log = np.log(frame + .0015)
    light = (log - blur(log * known, 40) / (blur(known, 40) + 1e-3)) * known
    _, line = cracks_of(light, known, .09, .2, 30, 2.6)
    return shock(relief(np.clip(light, -1.2, .9), keep=.2, floor=.0012) / MM, 2), line, log, known


def torn(distance, seed, rough=1):
    """Makes a traced outline break like dry plaster."""
    n = distance.shape
    return distance + rough * (1.5 * spectrum(n, seed, 9, 70, 1.6) + .42 * spectrum(n, seed + 1, 1.5, 12, 1.2))


def left_wall():
    size = (LEFT[5], LEFT[4])
    art, dry, slope, fissure, _ = scan_paint()
    rubble_relief, break_, frame, broken = scan_rubble()
    wx, wy = 9 * spectrum(size, 43, 24, 140, 2), 9 * spectrum(size, 44, 24, 140, 2)

    earth = shape(EARTH)
    for k, island in enumerate(ISLANDS):
        earth = np.minimum(earth, -shape(island))
    earth = torn(earth, 50, .8)
    hole = torn(np.maximum.reduce([shape(p) for p in HOLES]), 54, .5)
    crumbs = step(-3, 5, torn(np.maximum.reduce([shape(p) for p in RUBBLE]), 58, 2))

    # The paint coat: slow waves of the trowel, measured cracks and scabs.
    film = 1.1 * spectrum(size, 60, 260, 2200, 2) + .16 * spectrum(size, 61, 30, 240, 1.6) + relief(slope) / MM * 1.5
    film -= 3.2 * fissure
    rag = .8 * spectrum(size, 64, 7, 40, 1.5) + .3 * spectrum(size, 65, 2, 9, 1)
    for depth, reach, path in LIPS:
        box, d, ends = lip(path)
        d = d + rag[box]
        hollow = np.where(d > 0, depth * np.exp(-d / reach), -.22 * depth * np.exp(d / 3)) * step(-.25, .15, np.abs(d))
        film[box] -= hollow * step(0, 9, ends)
    # Below it the plaster is bare, uneven and pitted.
    bare = step(-26, 22, coat_wear(size))
    coat = film - bare * (.7 + .5 * spectrum(size, 63, 16, 220, 1.5))
    coat += rubble_relief * broken * mix(1.1, 1.7, crumbs) - .35 * chipped(art) - 7 * break_
    slab = shape(SLAB) + rag * .6
    # It bends away from the wall at its lower left.
    (x0, y0), (x1, y1) = to_map([(752, 1560), (850, 1630)])
    away = step(y0, y1, np.arange(size[0]))[:, None] * (1 - .85 * step(x0, x1, np.arange(size[1])))[None]
    coat += step(-.4, .4, slab) * away.astype(np.float32) * (1.2 + 2.8 * (1 - np.exp(-np.maximum(slab, 0) / 7)))
    big, middle, small = (cells(size, 66 + k, s)[2] for k, s in enumerate((44, 19, 8)))
    lump = 6 * big + 3.4 * middle + 1.2 * small - 7.4
    coat += crumbs * (.7 * np.clip(warp(lump, wx, wy), -8, 1.6) + .22 * spectrum(size, 69, 2, 16, 1.2))
    swell = spectrum(size, 70, 12, 90, 1.5)
    twigs = [(.9, 2.6, side) for k, (_, _, path) in enumerate(LIPS + CRACKS) for side in branches(path, 500 + k)]
    for width, depth, path in CRACKS + twigs:
        box, cut = gash(path, width, depth, rag, swell)
        coat[box] += cut
    # The rim of the coat is chipped, with a ledge of the first layer in places.
    rim = np.clip(-earth, 0, None)
    chip = step(-.2, 1.1, spectrum(size, 72, 8, 60, 1.4))
    coat -= np.exp(-(rim / 1.7) ** 2) * (.6 + 2.6 * chip)

    # Earth and lime behind the plaster: lumps, small stones and marks of a tool.
    ground = -10.5 + 1.9 * spectrum(size, 80, 90, 900, 2) + .7 * spectrum(size, 81, 14, 110, 1.7) + .1 * spectrum(size, 82, 1.4, 12, .9)
    clod = np.clip(warp(cells(size, 83, 52)[2] + .5 * cells(size, 84, 17)[2], wx, wy) - .95, 0, 1)
    ground += 5 * clod * step(.2, 1.4, spectrum(size, 85, 60, 420, 1.5))
    # Broken lumps gather under the edge of the coat and in heaps between.
    heap = step(-.3, 1.1, spectrum(size, 88, 60, 420, 1.7) + 1.1 * np.exp(-np.clip(earth, 0, None) / 26) - .25)
    stones = 7 * cells(size, 120, 40)[2] + 4 * cells(size, 121, 17)[2] + 1.5 * cells(size, 122, 7)[2] - 6.6
    ground += heap * np.clip(warp(stones, wx, wy), -4.5, 4.5) + rubble_relief * broken * 2.6 - 4.5 * break_
    for width, depth, path in GROOVES:
        box, cut = gash(path, width * 1.3, depth * 1.5, rag * 1.5, swell)
        ground[box] += cut
    # A coarse undercoat still holds along the edge, in steps.
    reach = np.clip(3 + 8 * spectrum(size, 86, 40, 320, 1.8), 0, 26)
    ledge = step(-.3, .3, torn(np.minimum(earth, reach - earth), 87, .5))
    ground = mix(ground, np.maximum(ground, -5.6 + .9 * spectrum(size, 89, 3, 60, 1.2)), ledge)
    # Flakes of plaster stick in the dirt.
    near, next_, face = cells(size, 123, 30)
    small_near, small_next, small_face = cells(size, 124, 13)
    bits = np.maximum(step(.80, .83, warp(face, wx, wy)) * step(.05, .13, warp(next_ - near, wx, wy)),
        step(.84, .88, warp(small_face, wx, wy)) * step(.05, .2, warp(small_next - small_near, wx, wy)))
    bits *= step(-.2, .9, spectrum(size, 125, 50, 380, 1.7) + .9 * np.exp(-np.clip(earth, 0, None) / 40)) * (1 - ledge)
    ground += bits * 2.2
    open_ = np.maximum(step(-.22, .22, earth), step(-.2, .2, hole))
    height = np.maximum(mix(np.minimum(coat, 5), np.minimum(ground, coat - .6), open_), -18)
    return height, colour_left(size, open_, bare, crumbs, rim, height, frame, broken, art, dry, ledge, bits)


def coat_wear(size):
    """How far the blue paint is worn off, in millimetres from the edge of the worn band."""
    band = shape([(-240, 1760), (180, 1730), (420, 1720), (600, 1770), (700, 1752), (860, 1735), (1000, 1668), (1200, 1660), (1600, 1650),
        (1600, 3400), (-240, 3400)])
    return band + 13 * spectrum(size, 90, 40, 420, 1.7)


ART = ((120, 420), 1280 / 1254)
# Reflectance of the layers, linear blue, green, red.
FILM, PLASTER, SOIL, LIME = ((.050, .047, .033), (.066, .070, .054), (.012, .026, .029), (.10, .11, .097))


def layer(colour, tone):
    return np.float32(colour)[None, None] * tone[..., None]


def over_wall(art):
    """Brightness of the emblem against the bare wall around it, whatever light falls there."""
    soft = cv2.GaussianBlur(art, (0, 0), .6)
    bare = 1 - cv2.dilate((soft > .009).astype(np.float32), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    return soft / (blur(soft * bare, 60) / (blur(bare, 60) + 1e-3) + 2e-4)


def chipped(art):
    """Where the emblem has flaked off and took the blue paint with it."""
    ratio = over_wall(art)
    paint = (ratio > 5).astype(np.uint8)
    whole = cv2.morphologyEx(paint, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (27, 27)))
    whole = cv2.morphologyEx(whole, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (29, 29)))
    core = cv2.erode(whole, np.ones((9, 9), np.uint8))
    lost = core * (1 - cv2.dilate(paint, np.ones((3, 3), np.uint8))) * step(1.3, 2, blur(ratio, 3))
    return cv2.GaussianBlur(lost.astype(np.float32), (0, 0), 1)


def stain(log, known, sigma, wide=170):
    """Brightness of the surface without the slow fall of the light across the room."""
    weight = blur(known, sigma) + 1e-3
    near = blur(log * known, sigma) / weight
    far = blur(log * known, wide) / (blur(known, wide) + 1e-3)
    return np.clip(near - far, -.8, .8) * step(.1, .9, blur(known, sigma * 2))


def colour_left(size, earth, bare, crumbs, rim, height, frame, broken, art, dry, ledge, bits):
    grain = spectrum(size, 100, 1.2, 9, .8)
    cloud = spectrum(size, 101, 30, 700, 1.7)
    drip = cv2.resize(spectrum((size[0] // 12, size[1]), 102, 5, 60, 1.6), size[::-1], interpolation=cv2.INTER_CUBIC)
    drip *= step(.3, 1.8, spectrum(size, 109, 90, 700, 1.6))
    scanned = blur(window_of((190, 560, 1300, 1660), 60), 60)
    seen = stain(np.log(art + .0012), dry, 5) * scanned + stain(frame, broken, 6) * broken * (1 - scanned)
    tone = np.exp(seen * .75 + .13 * cloud + .06 * drip + .05 * grain)
    warm = step(-.4, 2, spectrum(size, 103, 60, 800, 1.8))
    film = layer(FILM, tone)
    film = mix(film, layer((.035, .042, .037), tone), warm[..., None] * .6)
    film = mix(film, layer((.066, .084, .080), tone), (chipped(art) * .8)[..., None])
    plaster = layer(PLASTER, tone * np.exp(.45 * crumbs * np.clip((height - blur(height, 12)) / 2, -1, 1) + .10 * spectrum(size, 104, 4, 90, 1.4)))
    # Fresh fractures are pale, old hollows hold brown dust.
    fresh = np.exp(-rim / 2.2) * step(-.5, 1.2, spectrum(size, 105, 10, 80, 1.3)) + .4 * crumbs * step(0, 1.5, spectrum(size, 106, 4, 40, 1.2))
    plaster = mix(plaster, layer(LIME, 1 + .1 * grain), np.clip(fresh * .7, 0, .7)[..., None])
    # Pale dust lies on what stands out of the dirt.
    raised = np.clip((height - blur(height, 16)) / 3, -1, 1)
    soil = layer(SOIL, np.exp(.8 * raised + seen * .5 + .16 * spectrum(size, 107, 6, 260, 1.6) + .09 * grain))
    lime = step(.9, 2.1, spectrum(size, 108, 8, 160, 1.5)) * step(-11, -7, height)
    soil = mix(soil, layer((.048, .064, .066), 1 + .1 * grain), (.6 * lime)[..., None])
    soil = mix(soil, layer((.031, .042, .040), tone), (.8 * ledge)[..., None])
    soil = mix(soil, plaster * 1.1, (.85 * bits)[..., None])
    result = mix(mix(film, plaster, bare[..., None]), soil, earth[..., None])
    # Black dirt sits in the cracks.
    hollow = step(.15, 1.6, blur(height, 4) - height)
    return mix(result, layer((.008, .011, .012), np.ones(size, np.float32)), (hollow * .5)[..., None])


# --- the right side, the grain and the emblem ----------------------------------------------------------------------

RIGHT = (3.5, -.47, .75, 1.92, 1200, 3072)
SIGN = (1.012, .222, .556, .48, 1408, 1216)


# The right wall is traced as well: the picture of it is so compressed that its blocks would become relief.
# Cracks as width and depth in millimetres and the path in pixels of the 4K picture.
RIGHT_CRACKS = [
    (1.8, 2.4, [(3540, 452), (3552, 440), (3563, 431), (3573, 433), (3582, 438), (3590, 440), (3600, 432), (3609, 424), (3620, 419),
        (3630, 424), (3640, 431), (3652, 437), (3664, 440), (3674, 446), (3686, 451), (3697, 443)]),
    (1.8, 2.2, [(3686, 451), (3690, 462), (3687, 478), (3683, 492), (3685, 508), (3683, 524)]),
    (1.2, 1.5, [(3700, 505), (3706, 520), (3711, 540), (3712, 555), (3720, 570), (3723, 588), (3729, 602), (3733, 618)]),
    (1, 1.2, [(3788, 495), (3790, 535), (3798, 555), (3800, 580), (3803, 605)]),
    (1.6, 2, [(3586, 790), (3600, 775), (3612, 762), (3618, 755), (3616, 735), (3612, 712), (3620, 691), (3632, 695)]),
    (1.6, 1.8, [(3645, 710), (3655, 722), (3663, 733), (3668, 742), (3674, 756), (3674, 770), (3690, 768), (3703, 766), (3713, 761)]),
    (1.5, 1.8, [(3664, 765), (3663, 780), (3660, 792), (3652, 797)]),
    (2, 2.4, [(3615, 803), (3623, 820), (3633, 838), (3643, 852), (3652, 872), (3658, 888), (3660, 900), (3655, 915), (3649, 928),
        (3646, 938), (3651, 951), (3650, 968)]),
    (1.2, 1.4, [(3664, 844), (3656, 857), (3652, 872)]), (1.2, 1.4, [(3620, 858), (3627, 872), (3633, 884), (3641, 896)]),
    (1.7, 2.2, [(3723, 863), (3721, 885), (3716, 897), (3706, 905), (3694, 908), (3692, 918), (3695, 928)]),
    (2, 2.4, [(3743, 857), (3744, 875), (3746, 890), (3735, 899), (3726, 894)]),
    (3, 2.6, [(3780, 846), (3780, 860), (3771, 874), (3762, 885), (3758, 900), (3757, 918), (3755, 938)]),
    (1.1, 1.4, [(3727, 957), (3733, 970), (3738, 980), (3734, 1000)]),
    (1.7, 2, [(3612, 992), (3610, 1015), (3603, 1033), (3590, 1029), (3580, 1034), (3574, 1039)]),
    (1, 1.2, [(3795, 1003), (3780, 1015), (3772, 1027), (3762, 1031)]),
    (1.2, 1.4, [(3589, 895), (3592, 908), (3588, 922), (3577, 930), (3582, 948)]),
    (2.4, 2.6, [(3631, 1073), (3629, 1090), (3630, 1100), (3623, 1108), (3615, 1117), (3623, 1124), (3632, 1127)]),
    (1.6, 2, [(3630, 1100), (3642, 1104), (3653, 1111), (3664, 1109), (3670, 1102)]),
    (1.8, 2, [(3636, 1106), (3638, 1131), (3647, 1139), (3654, 1147)]),
    (1, 1.2, [(3727, 1080), (3729, 1100), (3727, 1117)]), (1.3, 1.6, [(3758, 1165), (3770, 1168), (3782, 1164), (3794, 1160)]),
    (1.2, 1.5, [(3790, 1213), (3803, 1200), (3808, 1185), (3804, 1170), (3800, 1140), (3803, 1120), (3812, 1105), (3817, 1090),
        (3826, 1075), (3835, 1060), (3840, 1045), (3852, 1030)]),
    (1.7, 2, [(3746, 1165), (3750, 1185), (3754, 1205), (3757, 1230), (3755, 1250), (3753, 1275), (3760, 1300), (3763, 1332)]),
    (3, 3.2, [(3649, 1290), (3646, 1315), (3641, 1340), (3636, 1355), (3630, 1370), (3630, 1385), (3632, 1402), (3637, 1412),
        (3634, 1432), (3630, 1450), (3629, 1470), (3631, 1490), (3637, 1505), (3641, 1520), (3638, 1535)]),
    (1.4, 1.8, [(3638, 1407), (3643, 1402), (3647, 1395)]),
    (1.9, 2.6, [(3673, 1290), (3680, 1287), (3692, 1290), (3704, 1291), (3712, 1287), (3717, 1275), (3721, 1258)]),
    (1.3, 1.6, [(3721, 1258), (3728, 1251), (3738, 1252), (3741, 1262), (3737, 1275), (3728, 1290)]),
    (1.2, 1.5, [(3675, 1292), (3673, 1322), (3676, 1345)]), (1, 1.1, [(3700, 1296), (3695, 1315), (3691, 1333)]),
    (1, 1.2, [(3715, 1425), (3730, 1437), (3741, 1446), (3743, 1456)]),
    (1.8, 2.5, [(3641, 1537), (3652, 1547), (3667, 1562), (3676, 1557), (3688, 1560), (3700, 1561), (3710, 1553), (3717, 1547),
        (3728, 1551), (3740, 1550), (3750, 1541), (3758, 1534)]),
    (1.7, 2.2, [(3748, 1550), (3746, 1565), (3740, 1580), (3738, 1595), (3725, 1600), (3717, 1612), (3712, 1632)]),
    (1.1, 1.4, [(3710, 1563), (3717, 1570), (3712, 1590), (3705, 1608)]),
    (1.5, 1.8, [(3594, 1395), (3590, 1420), (3591, 1450), (3589, 1480)]),
    (1.6, 2, [(3575, 1594), (3585, 1585), (3597, 1576), (3608, 1570)]),
    (1.6, 2, [(3790, 1592), (3791, 1605), (3796, 1618), (3797, 1640)]),
    (1.4, 1.8, [(3805, 1613), (3813, 1622), (3825, 1634), (3835, 1632), (3842, 1618), (3858, 1612)]),
    (1.8, 2.2, [(3609, 1612), (3612, 1630), (3614, 1645), (3610, 1660), (3598, 1671), (3590, 1682), (3588, 1697), (3591, 1715)]),
    (2, 2.4, [(3697, 1669), (3684, 1677), (3672, 1684), (3665, 1697), (3670, 1712), (3672, 1728), (3667, 1745), (3671, 1762), (3675, 1776)]),
    (1.4, 1.8, [(3648, 1660), (3655, 1675), (3652, 1692), (3658, 1705)]), (1.2, 1.5, [(3636, 1675), (3640, 1690), (3637, 1705)]),
    (2.6, 2.8, [(3660, 1750), (3663, 1765), (3667, 1780), (3666, 1800), (3660, 1815), (3655, 1828), (3645, 1833), (3635, 1842),
        (3622, 1850), (3610, 1856), (3604, 1865)]),
    (1.5, 1.8, [(3655, 1880), (3662, 1862), (3672, 1845), (3680, 1820), (3687, 1805), (3697, 1790), (3707, 1785), (3716, 1780)]),
    (1.5, 2, [(3732, 1782), (3740, 1776), (3748, 1785), (3758, 1791), (3765, 1778), (3777, 1786)]),
    (1.8, 2.2, [(3797, 1700), (3793, 1718), (3791, 1730), (3798, 1742), (3795, 1762), (3788, 1778), (3784, 1795), (3780, 1802)]),
    (1.1, 1.4, [(3798, 1745), (3810, 1757), (3816, 1775), (3800, 1783), (3790, 1795)]),
    (1.1, 1.4, [(3700, 1935), (3712, 1929), (3720, 1932)]), (1.4, 1.6, [(3730, 1977), (3722, 1995), (3720, 2010), (3717, 2020)]),
    (1.1, 1.3, [(3640, 1985), (3655, 1970), (3665, 1955), (3672, 1940)]), (1, 1.2, [(3568, 2020), (3578, 2030), (3592, 2037)]),
    (1.3, 1.6, [(3653, 172), (3665, 178), (3680, 184), (3692, 178)]),
    (1.5, 1.8, [(3687, 265), (3684, 282), (3688, 298), (3698, 306), (3712, 308)]),
    (1.4, 1.6, [(3790, 278), (3792, 300), (3789, 315), (3797, 325)])]
# Torn edges of the coat: depth in millimetres, how far the hollow below reaches, and the path.
RIGHT_LIPS = [
    (1.5, 9, [(3780, 1540), (3795, 1530), (3797, 1510), (3806, 1495), (3812, 1478), (3803, 1465), (3797, 1447), (3783, 1430), (3788, 1412),
        (3793, 1395), (3794, 1365), (3790, 1345), (3805, 1345), (3810, 1328), (3818, 1315), (3835, 1300)]),
    (1.1, 8, [(3603, 225), (3617, 227), (3621, 245), (3625, 265), (3625, 278), (3618, 293), (3618, 318), (3612, 335), (3612, 350),
        (3620, 365), (3615, 378), (3610, 388), (3595, 383), (3580, 377)]),
    (1.1, 8, [(3594, 1920), (3595, 1900), (3602, 1893), (3612, 1888), (3620, 1893), (3633, 1888), (3645, 1890), (3658, 1890), (3664, 1882),
        (3672, 1868), (3680, 1853)][::-1]),
    (.9, 7, [(3578, 1503), (3590, 1508), (3602, 1502), (3616, 1497), (3628, 1502), (3634, 1507)][::-1])]
# Places where the top coat is gone and a darker one shows.
RIGHT_WORN = [
    [(3749, 621), (3758, 612), (3770, 604), (3783, 602), (3784, 614), (3790, 625), (3786, 640), (3786, 655), (3783, 668), (3775, 683),
        (3768, 677), (3752, 675), (3740, 663), (3750, 645)],
    [(3792, 630), (3800, 638), (3804, 650), (3800, 657), (3792, 648)],
    [(3835, 1300), (3818, 1315), (3810, 1328), (3805, 1345), (3790, 1345), (3794, 1365), (3793, 1395), (3784, 1430), (3797, 1447),
        (3812, 1478), (3797, 1510), (3795, 1532), (3808, 1550), (3806, 1600), (3870, 1625), (3990, 1560), (3990, 1330)],
    [(3738, 1597), (3746, 1578), (3752, 1590), (3750, 1620), (3722, 1650), (3712, 1640), (3718, 1612)],
    [(3758, 215), (3770, 203), (3800, 200), (3795, 245), (3765, 235)],
    [(3688, 1185), (3698, 1187), (3700, 1210), (3695, 1235), (3688, 1232)], [(3670, 540), (3678, 534), (3683, 542), (3676, 556), (3670, 552)]]


def right_wall():
    """Calm plaster with the traced damage in it."""
    size = (RIGHT[5], RIGHT[4])
    # The curtain hides the left side: the damage goes on there, mirrored and shifted.
    def everywhere(traced):
        for *kind, path in traced:
            yield *kind, path
            if min(path)[0] < 3690:
                down = 830 if max(y for _, y in path) < 1330 else -1130
                yield *kind, [(7120 - x, y + down) for x, y in path[::-1]]
    rag = .6 * spectrum(size, 204, 8, 46, 1.5) + .28 * spectrum(size, 205, 1.8, 9, 1)
    swell = spectrum(size, 207, 12, 90, 1.5)
    # Waves of the trowel and thin scales of the last coat.
    height = .8 * spectrum(size, 206, 200, 2000, 2) + .13 * spectrum(size, 208, 26, 200, 1.6)
    worn = torn(np.maximum.reduce([shape(path, RIGHT) for _, path in everywhere((0, p) for p in RIGHT_WORN)]), 211, .6)
    edge = .14 * spectrum(size, 214, 4, 24, 1.4)
    scales = step(-.03, .03, spectrum(size, 213, 24, 260, 1.8) + edge - .75) + step(-.04, .04, spectrum(size, 216, 10, 90, 1.6) + edge - 1.3)
    skin = np.maximum(step(-.25, .25, worn), .42 * scales)
    height -= .5 * step(-.25, .25, worn) + .6 * scales
    for depth, reach, path in everywhere(RIGHT_LIPS):
        box, d, ends = lip(path, RIGHT)
        d = d + rag[box]
        height[box] -= np.where(d > 0, depth * np.exp(-d / reach), -.2 * depth * np.exp(d / 3)) * step(-.3, .3, np.abs(d)) * step(0, 9, ends)
    cracks, line = list(everywhere(RIGHT_CRACKS)), np.zeros(size, np.float32)
    twigs = [(.8, 1.2, side) for k, (_, _, path) in enumerate(cracks) for side in branches(path, 700 + k, 110)]
    for width, depth, path in cracks + twigs:
        box, cut = gash(path, width, depth, rag, swell, RIGHT)
        height[box] += cut
        line[box] = np.maximum(line[box], np.clip(-cut / 2.4, 0, 1))
    tone = np.exp(.09 * spectrum(size, 209, 30, 800, 1.7) + .05 * spectrum(size, 215, 6, 60, 1.4) + .04 * spectrum(size, 210, 1.4, 12, .8) - .5 * line)
    colour = layer((.126, .164, .157), tone)
    return height, mix(colour, layer((.092, .125, .131), tone), (.75 * skin)[..., None])


def grain_tile(n=1024):
    """Two seamless reliefs: the skin of the painted plaster, laid from patches of the real one, and coarse earth."""
    _, dry, _, _, light = scan_paint()
    near, _ = cracks_of(light, dry, .06, .09, 30)
    clean = cv2.erode((dry * (1 - near) > .97).astype(np.uint8), np.ones((9, 9)))
    side, hop = 176, 128
    full = cv2.erode(np.pad(clean, 1), np.ones((side, side), np.uint8), anchor=(0, 0))[1:-1, 1:-1]
    ys, xs = np.nonzero(full[:-side, :-side])
    rng = np.random.default_rng(300)
    ramp = np.sin(np.clip((np.arange(side) + .5) / (side - hop), 0, 1) * np.pi / 2)
    ramp = ramp * ramp[::-1]
    window = (ramp[:, None] * ramp[None]).astype(np.float32)
    skin = np.zeros((n, n), np.float32)
    light = light - blur(light, 9)
    for j in range(0, n, hop):
        for i in range(0, n, hop):
            k = rng.integers(len(ys))
            patch = light[ys[k]:ys[k] + side, xs[k]:xs[k] + side]
            patch = patch - patch.mean()
            rows, cols = np.arange(j, j + side) % n, np.arange(i, i + side) % n
            skin[np.ix_(rows, cols)] += patch / patch.std() * window
    def integrate(a):
        ky, kx = np.fft.fftfreq(n)[:, None] * 2 * np.pi, np.fft.rfftfreq(n)[None] * 2 * np.pi
        along = 1j * (kx * .55 + ky * .835)
        return np.fft.irfft2(np.fft.rfft2(a) * np.conj(along) / (np.abs(along) ** 2 + .15 * (kx * kx + ky * ky) + .012), s=a.shape)
    skin = integrate(skin)
    square = (n, n)
    sand = spectrum(square, 310, 1.6, 9, .6)
    earth = .55 * spectrum(square, 311, 6, 60, 1.5) + .5 * step(.4, 2.2, sand) + .16 * spectrum(square, 312, 1.1, 5, .5) - .6 * step(1.2, 2.4, spectrum(square, 313, 3, 14, 1))
    return [np.clip(a / a.std() * 36 + 128, 0, 255) for a in (skin, earth)]


def thin_lines(light, width):
    """Answer of a long narrow filter turned to 16 directions: high on thin dark lines."""
    yy, xx = np.mgrid[-14:15, -14:15].astype(np.float32)
    best = np.full(light.shape, -1e9, np.float32)
    for a in np.pi * np.arange(16) / 16:
        along, across = xx * np.cos(a) + yy * np.sin(a), yy * np.cos(a) - xx * np.sin(a)
        thin = np.exp(-(along / 3.6) ** 2 / 2 - (across / width) ** 2 / 2)
        wide = np.exp(-(along / 3.6) ** 2 / 2 - (across / width / 3) ** 2 / 2)
        best = np.maximum(best, cv2.filter2D(light, -1, wide / wide.sum() - thin / thin.sum(), borderType=cv2.BORDER_REFLECT))
    return best


def joined(mask):
    """Length in pixels of the piece of line that every pixel belongs to."""
    _, label, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    size = np.hypot(stats[:, 2], stats[:, 3])
    size[0] = 0
    return size[label].astype(np.float32)


def plates(light, inside):
    """Splits the paint into plates of all sizes, from crumbs to pieces of two centimetres: small chips that keep to
    the edges in the picture, joined with neighbours of the same brightness. Returns a label per pixel, 0 without paint."""
    soft = light.astype(np.float32)
    for _ in range(3):
        soft = cv2.bilateralFilter(soft, 7, .35, 1.6)
    rng = np.random.default_rng(400)
    free, seeds = inside > .5, []
    ys, xs = np.nonzero(free)
    for k in rng.permutation(len(ys)):
        y, x = ys[k], xs[k]
        if free[y, x]:
            r = int(np.clip(rng.lognormal(1.35, .5), 2, 12))
            seeds.append((x, y, r))
            free[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1] = False
    seeds = np.float32(seeds)
    n, reach = len(seeds) + 1, seeds[:, 2] * 1.2
    tone = soft[seeds[:, 1].astype(int), seeds[:, 0].astype(int)]
    h, w = light.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # Without the noise the borders between chips would be smooth arcs.
    ragged = xx + 1.6 * spectrum(light.shape, 407, 1, 7, .8), yy + 1.6 * spectrum(light.shape, 408, 1, 7, .8)
    for _ in range(4):
        best, label = np.full((h, w), 1e9, np.float32), np.zeros((h, w), np.int32)
        for k, (x, y) in enumerate(seeds[:, :2]):
            r = 3 * reach[k] + 4
            part = np.s_[max(0, int(y - r)):int(y + r) + 1, max(0, int(x - r)):int(x + r) + 1]
            far = np.hypot(ragged[0][part] - x, ragged[1][part] - y) / reach[k] + 3 * np.abs(soft[part] - tone[k])
            closer = far < best[part]
            best[part][closer] = far[closer]
            label[part][closer] = k + 1
        label[inside < .05] = 0
        area = np.bincount(label.ravel(), minlength=n) + 1e-3
        middle = lambda a: (np.bincount(label.ravel(), a.ravel(), minlength=n) / area)[1:]
        seeds[:, 0], seeds[:, 1], tone = middle(xx), middle(yy), middle(soft)
    pairs = np.vstack([np.stack([label[:, 1:], label[:, :-1]], -1).reshape(-1, 2), np.stack([label[1:], label[:-1]], -1).reshape(-1, 2)])
    pairs = np.unique(np.sort(pairs[(pairs.min(1) > 0) & (pairs[:, 0] != pairs[:, 1])], 1), axis=0)
    pairs = pairs[np.argsort(np.abs(tone[pairs[:, 0] - 1] - tone[pairs[:, 1] - 1]))]
    root, limit = np.arange(n), 48 * rng.lognormal(0, 1.3, n)
    def top(i):
        while root[i] != i:
            i = root[i]
        return i
    for a, b in pairs:
        if abs(tone[a - 1] - tone[b - 1]) > .12:
            break
        a, b = top(a), top(b)
        if a != b and area[a] + area[b] < max(limit[a], limit[b]):
            root[b] = a
            area[a] += area[b]
            limit[a] = max(limit[a], limit[b])
    return np.array([top(i) for i in range(n)])[label]


# The long open crack of the left upper wing, traced in pixels of the 4K picture.
SPLIT = [(450, 744), (472, 755), (492, 782), (515, 792), (535, 799), (555, 801), (585, 797), (592, 793), (612, 795), (625, 786),
    (645, 785)]


def sign():
    """The paint of the emblem: its thickness and how well it still covers the wall, both 0..1.
    The bare wall next to the paint tells the light of the picture, so what is left is the paint alone."""
    art = linear(rectify(picture('emblem.png'), *ART, SIGN))
    ratio = over_wall(art)
    frame = window_of((240, 636, 1250, 1556), 2, SIGN)
    cover = step(2.2, 5.5, ratio) * frame
    # The bright stains of the wall are no paint: only what hangs together with a thick spot stays.
    _, label = cv2.connectedComponents((cover > .1).astype(np.uint8), connectivity=8)
    thick = np.unique(label[ratio > 9])
    cover *= np.isin(label, thick[thick > 0])
    inside = cv2.erode(cover, np.ones((3, 3)))
    log = np.log(ratio + .3).astype(np.float32)
    mean = lambda a, s: blur(a * inside, s) / (blur(inside, s) + 1e-3)
    light = (log - mean(log, 9)) * inside

    # Lines run as in the picture, but only the long ones divide the paint: the plates between them get all sizes.
    ridge = lambda a: np.maximum(a - .75 * blur(a, 2.6), 0) * inside
    crack, rim = ridge(np.maximum(thin_lines(light, 1), thin_lines(light, 1.8))), ridge(thin_lines(-light, .9))
    hair = step(.035, .07, crack) * step(14, 34, joined(crack > .05))
    # The longest and deepest open, wider here and closed there.
    deep = crack > .085
    wide = step(-1.2, 1.4, spectrum(log.shape, 403, 6, 30, 1))
    gap = step(.05, .10, crack) * step(16, 40, joined(deep) * cv2.dilate(deep.astype(np.float32), np.ones((3, 3))))
    split = step(9, 4, lines([SPLIT], SIGN) * MM) * step(.02, .05, crack)
    gap = np.maximum(gap, cv2.dilate(split, np.ones((3, 3))) * mix(.7, 1, wide))
    gap = np.maximum(gap, .9 * cv2.dilate(gap, np.ones((3, 3))) * wide) * mix(.6, 1, wide)
    lifted = step(.075, .12, rim) * step(8, 20, joined(rim > .07))

    # Flakes of all sizes are gone, more of them where the paint is worn; crumbs lie along the edges.
    worn = step(.1, -.7, mean(log, 14) - np.log(15))
    chip = np.maximum(spectrum(log.shape, 404, 4, 16, 1.4), spectrum(log.shape, 405, 6, 40, 1.6))
    lost = step(0, .3, chip - mix(2.8, 1.7, worn))

    # A plate is a flat piece that has come loose a little: a bright one leans towards the light, which comes from the upper left.
    label = plates(light, inside)
    area = np.bincount(label.ravel()) + 1e-3
    middle = lambda a: (np.bincount(label.ravel(), a.ravel()) / area)[label]
    yy, xx = np.mgrid[0:log.shape[0], 0:log.shape[1]].astype(np.float32)
    bright = middle(light)
    lean = .15 * np.clip(bright, -.5, .5) * ((xx - middle(xx)) * .64 + (yy - middle(yy)) * .77)
    lean = blur(.13 * np.tanh(lean / .13), .5)
    away = cv2.distanceTransform((cover < .5).astype(np.uint8), cv2.DIST_L2, 5)
    crumb = step(0, .3, spectrum(log.shape, 406, 1, 6, .8) - 1.9 - away / 7) * (away < 16) * frame

    crust = .85 * spectrum(log.shape, 401, 1, 9, .7) + .15 * spectrum(log.shape, 402, 5, 40, 1.5)
    body = .58 + lean - .055 * hair - .34 * gap + .07 * lifted + .014 * crust
    # Where only a trace of the paint is left it has no thickness.
    full = step(4, 10, blur(ratio, 1))
    body = np.maximum(step(.3, .7, cover) * mix(.12, body, full) * (1 - .8 * lost), .4 * crumb)

    # Clouds of dirt and thin places. Finer than a plate nothing is taken from the picture, or its light would come along;
    # every plate gets a share of dirt of its own.
    own = np.random.default_rng(409).normal(0, .15, len(area))[label]
    clouds = mean(log, 6) + .65 * bright + own
    # More dirt has settled on the tip of the right wing.
    dirt = mix(1, .7, step(.62, .86, xx / log.shape[1])) - .26 * hair - .24 * np.clip(crust, -1.5, 2.5) * mix(.8, 1.5, worn)
    coat = np.clip(np.exp(clouds) / 30.5 * dirt, 0, 1) * step(.3, .7, cover) * (1 - .85 * lost) * (1 - .9 * gap)
    # Where flakes came off a stain stays.
    gone = cv2.morphologyEx(cover, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    stain = gone * step(1.9, 2.8, blur(ratio, 1.2)) * np.clip(blur(ratio, 1.5), 0, 4) / 34
    return body, np.maximum(np.maximum(coat, stain), .3 * crumb) * frame


# --- files ---------------------------------------------------------------------------------------------------------

def save(name, image, quality):
    image = np.clip(np.round(image), 0, 255).astype(np.uint8)
    path = OUT / (name + '.webp')
    cv2.imwrite(str(path), image, [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(f'{path.name:24s} {image.shape[1]}x{image.shape[0]} {path.stat().st_size / 1024:.0f} KB')


def save_surface(name, height, colour, region, quality):
    """Slopes are stored apart from the height: they need all of the 8 bits."""
    k = region[4] / region[2] / 1000
    gx = np.gradient(height, axis=1) * k
    gy = -np.gradient(height, axis=0) * k
    size = np.sqrt(1 + gx * gx + gy * gy)
    save(name + '-slope', np.vstack([gx / size, gy / size]) * 127 + 128, quality[0])
    save(name + '-height', (height + 20) * 10, quality[1])
    save(name + '-colour', np.clip(colour / CEILING, 0, 1) ** (1 / 2.2) * 255, quality[2])


# The brightest reflectance of the colour maps.
CEILING = .4

if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    save_surface('wall-left', *left_wall(), LEFT, (70, 80, 80))
    save_surface('wall-right', *right_wall(), RIGHT, (34, 60, 60))
    save('wall-grain', np.vstack(grain_tile()), 58)
    save('emblem-paint', np.vstack(sign()) * 255, 80)
