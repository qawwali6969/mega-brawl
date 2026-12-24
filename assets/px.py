"""Small offline pixel-art toolkit: lit 3D shapes, palette reduction and outlines."""
import numpy as np
from PIL import Image

INK = (17, 13, 30)
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + .5) / 16 - .5


def rgb(value):
    value = value.lstrip('#')
    return np.array([int(value[i:i+2], 16) for i in (0, 2, 4)], float)


def noise(w, h, cell, seed=0, wrap=True):
    """Value noise in 0..1, tileable across the width when the cell divides it."""
    rng = np.random.default_rng(seed)
    gw, gh = max(1, w // cell), h // cell + 2
    grid = rng.random((gh, gw))
    x, y = np.arange(w) / cell, np.arange(h) / cell
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = x - x0, (y - y0)[:, None]
    a, b = x0 % gw, (x0 + 1) % gw
    top = grid[y0][:, a] * (1 - fx) + grid[y0][:, b] * fx
    low = grid[y0 + 1][:, a] * (1 - fx) + grid[y0 + 1][:, b] * fx
    return top * (1 - fy) + low * fy


# --- signed distance shapes; p is (..., 3) with y up and z toward the camera ---
def box(p, c, half, r=0.):
    q = np.abs(p - c) - (np.array(half, float) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def ball(p, c, r):
    return np.linalg.norm(p - c, axis=-1) - r


def tube(p, a, b, r, r2=None):
    a, b = np.array(a, float), np.array(b, float)
    pa, ba = p - a, b - a
    t = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return np.linalg.norm(pa - ba * t[..., None], axis=-1) - (r if r2 is None else r + (r2 - r) * t)


def cyl(p, c, radius, half, axis=2, r=.5):
    q = p - c
    others = [i for i in range(3) if i != axis]
    d = np.stack([np.hypot(q[..., others[0]], q[..., others[1]]) - radius + r,
                  np.abs(q[..., axis]) - half + r], -1)
    return np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(d.max(-1), 0) - r


def poly2(x, y, points):
    pts = np.array(points, float)
    d = np.full(x.shape, 1e9)
    sign = np.ones(x.shape)
    for i in range(len(pts)):
        a, b = pts[i], pts[i - 1]
        ex, ey = b - a
        wx, wy = x - a[0], y - a[1]
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        c1, c2, c3 = y >= a[1], y < b[1], ex * wy > ey * wx
        sign = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -sign, sign)
    return sign * np.sqrt(d)


def prism(p, points, half, r=1.5, z=0.):
    """A side profile extruded along z with rounded edges."""
    d = np.stack([poly2(p[..., 0], p[..., 1], points) + r, np.abs(p[..., 2] - z) - half + r], -1)
    return np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(d.max(-1), 0) - r


class Mat:
    def __init__(self, color, kind='matte', tex=None):
        self.color, self.kind, self.tex = rgb(color), kind, tex


def _march(parts, p):
    best = np.full(p.shape[:-1], 1e9)
    which = np.zeros(p.shape[:-1], int)
    for i, (shape, _) in enumerate(parts):
        d = shape(p)
        closer = d < best
        best = np.where(closer, d, best)
        which = np.where(closer, i, which)
    return best, which


def render(parts, w, h, anchor=None, yaw=0., pitch=0., ss=3, colors=28, dither=10., outline=True,
           light=(-.45, .75, .55), rim='#6c7cff'):
    """Render [(sdf, Mat)] to a w×h RGBA pixel sprite; `anchor` is the screen point of the origin."""
    ax, ay = anchor or (w / 2, h - 2)
    cy, sy_, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    turn = np.array([[cy, 0, sy_], [0, 1, 0], [-sy_, 0, cy]]) @ np.array([[1, 0, 0], [0, cp, sp], [0, -sp, cp]])
    xs = (np.arange(w * ss) + .5) / ss - ax
    ys = ay - (np.arange(h * ss) + .5) / ss
    gx, gy = np.meshgrid(xs, ys)
    far = float(max(w, h) * 1.5)
    origin = np.stack([gx, gy, np.full(gx.shape, far)], -1) @ turn.T
    ray = np.array([0, 0, -1.]) @ turn.T
    flat = origin.reshape(-1, 3)
    t = np.zeros(len(flat))
    alive = np.arange(len(flat))
    hit = np.zeros(len(flat), bool)
    for _ in range(220):
        d, _m = _march(parts, flat[alive] + ray * t[alive, None])
        t[alive] += d * .8
        hit[alive[d < .12]] = True
        alive = alive[(d >= .12) & (t[alive] < far * 2)]
        if not len(alive):
            break
    color = np.zeros((len(flat), 3))
    index = np.flatnonzero(hit)
    p = flat[index] + ray * t[index, None]
    if len(index):
        _d, which = _march(parts, p)
        e = .25
        n = np.stack([_march(parts, p + o)[0] - _march(parts, p - o)[0] for o in np.eye(3) * e], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        key = np.array(light, float)
        key = turn @ (key / np.linalg.norm(key))
        diffuse = np.clip(n @ key, 0, 1)
        view = -ray
        refl = 2 * (n @ view)[:, None] * n - view
        up = refl[:, 1]
        spec = np.clip(refl @ key, 0, 1)
        occl = np.clip(_march(parts, p + n * 3)[0] / 3, .35, 1)
        edge = (1 - np.clip(n @ view, 0, 1)) ** 2 * np.clip(n @ (turn @ np.array([.9, .1, -.1])), 0, 1)
        for i, (_shape, mat) in enumerate(parts):
            on = which == i
            if not on.any():
                continue
            base = np.broadcast_to(mat.color, (on.sum(), 3)).copy()
            if mat.tex:
                base = mat.tex(p[on], base)
            dif, sp_, u, o = diffuse[on, None], spec[on, None], up[on], occl[on, None]
            if mat.kind == 'emit':
                out = base
            elif mat.kind in ('paint', 'metal', 'glass'):
                sky = np.where((u > .02)[:, None], 150 + 100 * np.clip(u * 1.6, 0, 1)[:, None] * [.75, .85, 1],
                               np.array([60, 44, 52]) * np.clip(1 + u, 0, 1)[:, None])
                band = np.exp(-((u - .06) / .09) ** 2)[:, None]
                if mat.kind == 'metal':
                    out = base * (.22 + .55 * dif) + sky * base / 255 * .55 + band * 80 + sp_ ** 14 * 190
                elif mat.kind == 'paint':
                    out = base * (.28 + .78 * dif) + sky * .13 + band * (base * .35 + 35) + sp_ ** 22 * 200
                else:
                    out = base * (.45 + .3 * dif) + sky * .32 + band * 55 + sp_ ** 30 * 220
                out = out * (.55 + .45 * o)
            else:
                out = base * (.34 + .82 * dif) * (.5 + .5 * o) + sp_ ** 8 * 26
            out = out + edge[on, None] * rgb(rim) * .7
            color[index[on]] = out
    color = np.clip(color, 0, 255).reshape(h, ss, w, ss, 3)
    cover = hit.reshape(h, ss, w, ss)
    weight = cover.sum((1, 3))
    mean = (color * cover[..., None]).sum((1, 3)) / np.maximum(weight, 1)[..., None]
    art = finish(mean, weight * 2 >= ss * ss, colors, dither)
    return ink(art) if outline else art


def finish(color, solid, colors=28, dither=10.):
    """Reduce an RGB array to a limited palette with ordered dithering and hard alpha."""
    h, w = solid.shape
    color = np.clip(color + BAYER[np.arange(h)[:, None] % 4, np.arange(w)[None, :] % 4, None] * dither, 0, 255)
    image = Image.fromarray(color.astype(np.uint8), 'RGB')
    if solid.any():
        swatch = Image.fromarray(color[solid].astype(np.uint8)[None], 'RGB')
        pal = swatch.quantize(colors, method=Image.Quantize.MEDIANCUT, kmeans=3)
        image = image.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
    out = image.convert('RGBA')
    out.putalpha(Image.fromarray(solid.astype(np.uint8) * 255, 'L'))
    return Image.composite(out, Image.new('RGBA', (w, h)), out.getchannel('A'))


def ink(art, color=INK):
    a = np.array(art)
    solid = a[..., 3] > 0
    near = np.zeros_like(solid)
    near[1:] |= solid[:-1]
    near[:-1] |= solid[1:]
    near[:, 1:] |= solid[:, :-1]
    near[:, :-1] |= solid[:, 1:]
    a[near & ~solid] = (*color, 255)
    return Image.fromarray(a, 'RGBA')


def image(rgba):
    return Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA')


def ramp(value, stops, alpha_below=None):
    """Map a 0..1 field onto hard palette bands."""
    value = np.clip(value, 0, .9999)
    table = np.array([rgb(s) for s in stops])
    out = np.zeros((*value.shape, 4))
    out[..., :3] = table[(value * len(stops)).astype(int)]
    out[..., 3] = 255
    if alpha_below is not None:
        out[value < alpha_below] = 0
    return out
