# Portraits: a bust from the free CC0 MakeHuman body, painted, combed and dressed in numpy, rendered with Cycles.
import bpy, math, os, sys, time, numpy as np
from mathutils import Vector
from scipy.spatial import cKDTree
import mh
D = mh.HERE
B = lambda p: np.asarray(p, float)[..., [0, 2, 1]] * [1, -1, 1]                       # model (x, up, front) to Blender (x, back, up)
N0 = mh.human(30, .5)                                                              # the neutral person: every mask and every line is drawn on this one
FB = mh.FACES[mh.GROUP == 'body']; KEEP = (N0[FB][:, :, 1] > 3.0).all(1) & (np.abs(N0[FB][:, :, 0]) < 3.0).all(1); FB = FB[KEEP]
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def lin(h):                                                                        # '#rrggbb' to linear light
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

# ---- noise
_r = np.random.default_rng(5); _perm = _r.permutation(256).astype(np.int64); _perm = np.concatenate([_perm, _perm, _perm]); _val = _r.random(256) * 2 - 1
def noise(p, f=1.0, seed=0):                                                       # smooth value noise, -1..1
    p = np.asarray(p) * f + seed * 17.13; i = np.floor(p).astype(np.int64); u = p - i; u = u * u * u * (u * (u * 6 - 15) + 10); i &= 255; out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = _val[_perm[_perm[_perm[(i[..., 0] + dx) & 255] + ((i[..., 1] + dy) & 255)] + ((i[..., 2] + dz) & 255)] & 255]
                out = out + h * (u[..., 0] if dx else 1 - u[..., 0]) * (u[..., 1] if dy else 1 - u[..., 1]) * (u[..., 2] if dz else 1 - u[..., 2])
    return out
def fbm(p, f=1.0, seed=0, n=4): return sum(noise(p, f * 2 ** k, seed + k) * .5 ** k for k in range(n)) / 1.6

# ---- meshes
def mesh(name, P, F, attrs=None, mat=None, smooth_=True, blender=False):
    me = bpy.data.meshes.new(name); me.from_pydata((P if blender else B(P)).tolist(), [], [list(dict.fromkeys(f)) for f in np.asarray(F).tolist()] if len(F) else []); me.validate()
    if smooth_: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    for k, v in (attrs or {}).items():
        v = np.asarray(v, float); t = 'FLOAT' if v.ndim == 1 else 'FLOAT_VECTOR' if v.shape[1] == 3 else 'FLOAT_COLOR'; a = me.attributes.new(k, t, 'POINT'); a.data.foreach_set('value' if t == 'FLOAT' else 'vector' if t == 'FLOAT_VECTOR' else 'color', v.ravel())
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    return ob
def subdivide(P, F, attrs, level):                                                  # Catmull-Clark; the attributes come along
    ob = mesh('tmp', P, F, attrs); m = ob.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = level; m.boundary_smooth = 'PRESERVE_CORNERS'
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); n = len(me.vertices); q = np.empty(n * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]
    f = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 4); out = {}
    for k, v in attrs.items():
        a = me.attributes[k]; w = 1 if np.ndim(v) == 1 else np.shape(v)[1]; b = np.empty(n * w); a.data.foreach_get('value' if w == 1 else 'vector' if w == 3 else 'color', b); out[k] = b if w == 1 else b.reshape(n, w)
    e.to_mesh_clear(); d = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(d); return q, f, out
def normals(P, F):
    a, b, c, d = (P[F[:, i]] for i in range(4)); n = np.cross(c - a, d - b); out = np.zeros_like(P)
    for i in range(4):
        for k in range(3): out[:, k] += np.bincount(F[:, i], n[:, k], len(P))
    return nrm(out)
def used(P, F, *more): ix = np.unique(F); m = np.full(len(P), -1); m[ix] = np.arange(len(ix)); return (P[ix], m[F], *[x[ix] for x in more])
def lathe(rings, seg=48, ell=None):                                                # rings: (radius x, radius z, height, x, z)
    P, F = [], []
    for r in rings:
        for i in range(seg): t = i / seg * 2 * math.pi; P.append([r[3] + math.sin(t) * r[0], r[2], r[4] + math.cos(t) * r[1]])
    for j in range(len(rings) - 1):
        for i in range(seg): a = j * seg + i; b = j * seg + (i + 1) % seg; F.append([a, b, b + seg, a + seg])
    return np.array(P), np.array(F)

# ---- materials
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; return m, t, p
def link(t, a, b): t.links.new(a, b)
def node(t, kind, **kw):
    n = t.nodes.new('ShaderNode' + kind)
    for k, v in kw.items():
        if k in n.inputs: n.inputs[k].default_value = v
        else: setattr(n, k, v)
    return n
def bump(t, p, height, strength, dist=.01, under=None):
    b = node(t, 'Bump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist; link(t, height, b.inputs['Height'])
    if under: link(t, under.outputs[0], b.inputs['Normal'])
    link(t, b.outputs[0], p.inputs['Normal']); return b
def skin_mat(rough=.46, wet=0, sss=.22):
    m, t, p = nodes('skin'); a = node(t, 'Attribute'); a.attribute_name = 'col'; link(t, a.outputs['Color'], p.inputs['Base Color']); r = node(t, 'Attribute'); r.attribute_name = 'rough'; link(t, r.outputs['Fac'], p.inputs['Roughness'])
    p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Radius'].default_value = (1, .32, .16); p.inputs['Subsurface Scale'].default_value = .045; p.inputs['Specular IOR Level'].default_value = .42
    n0 = node(t, 'Attribute'); n0.attribute_name = 'n0'; v = node(t, 'TexVoronoi', Scale=34.0); link(t, n0.outputs['Vector'], v.inputs['Vector']); b1 = bump(t, p, v.outputs['Distance'], .16, .006)
    n = node(t, 'TexNoise', Scale=16.0, Detail=6.0); link(t, n0.outputs['Vector'], n.inputs['Vector']); bump(t, p, n.outputs['Fac'], .22, .012, b1); return m
def plain(name, color, rough=.6, metal=0, coat=0, sheen=0, attr=None, bumps=None, coords='Object'):
    m, t, p = nodes(name); c = lin(color) if isinstance(color, str) else color; p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat
    p.inputs['Sheen Weight'].default_value = sheen
    if attr: a = node(t, 'Attribute'); a.attribute_name = attr; link(t, a.outputs['Color'], p.inputs['Base Color'])
    return m, t, p

# ---- the person
class Bust:
    def __init__(self, s):
        self.s = s; self.r = np.random.default_rng(s.get('seed', 1)); V = mh.human(s.get('age', 30), s.get('male', 1.0), s.get('race'), s.get('muscle', 0), s.get('weight', 0), s.get('shape'), s.get('expr'))
        self.scale = 1.0; y0 = V[mh.ids('joint-l-eye')].mean(0)[1]
        yaw, tilt, nod = (math.radians(a) for a in s.get('pose', (0, 0, 0))); piv = np.array([0, V[mh.ids('joint-neck')].mean(0)[1], .25]); w = smooth(5.55, 6.75, N0[:, 1])[:, None]
        for ax, a in ((1, yaw), (0, nod), (2, tilt)):                               # turn the head, the shoulders stay
            c, q = np.cos(a * w[:, 0]), np.sin(a * w[:, 0]); d = V - piv; o = d.copy(); i, j = {1: (2, 0), 0: (1, 2), 2: (0, 1)}[ax]; o[:, i] = c * d[:, i] - q * d[:, j]; o[:, j] = q * d[:, i] + c * d[:, j]; V = np.where(w > 0, o + piv, V)
        for sd, j in ((1, 'l'), (-1, 'r')):                                          # the arms hang down
            q = V[mh.ids(f'joint-{j}-shoulder')].mean(0); a = -sd * math.radians(s.get('arms', 34)); k = smooth(1.02, 1.78, N0[:, 0] * sd) * (N0[:, 1] < 6.6); d = V - q; c, e = np.cos(a * k), np.sin(a * k); V = np.stack([q[0] + c * d[:, 0] - e * d[:, 1], q[1] + e * d[:, 0] + c * d[:, 1], V[:, 2]], 1)
        by = math.radians(s.get('body', 0)); BR = self._rot(by, 0, 0); mv = np.array(s.get('place', (0, 0, 0)), float); V = V @ BR.T + mv; self.BR = BR; self.mv = mv
        self.V = V; self.R = BR @ self._rot(yaw, nod, tilt); self.eyes = [V[mh.ids(f'helper-{k}-eye')].mean(0) for k in 'lr']; self.er = [np.ptp(V[mh.ids(f'helper-{k}-eye')], axis=0)[1] / 2 for k in 'lr']
        def part(n):
            f = mh.FACES[mh.region(n)]; a = np.bincount(FB.ravel(), minlength=len(V)); b = np.bincount(f.ravel(), minlength=len(V)); return np.where(a > 0, b / np.maximum(a, 1), 0)
        P, F, n0, lips, lids = used(V, FB, N0, part('lips_solid'), part('eyelids_solid')); P, F, a = subdivide(P, F, dict(n0=n0, lips=np.clip(lips, 0, 1), lids=np.clip(lids, 0, 1)), 3)
        self.P, self.F, self.n0, self.lips, self.lids = P, F, a['n0'], a['lips'], a['lids']; self.N = normals(P, F); self.wrinkle(); self.N = normals(self.P, self.F); self.tree = cKDTree(self.P)
    def _rot(self, yaw, nod, tilt):
        M = np.eye(3)
        for ax, a in ((1, yaw), (0, nod), (2, tilt)):
            i, j = {1: (2, 0), 0: (1, 2), 2: (0, 1)}[ax]; Q = np.eye(3); Q[i, i] = Q[j, j] = math.cos(a); Q[i, j] = -math.sin(a); Q[j, i] = math.sin(a); M = Q @ M
        return M
    # lines of the face, drawn on the neutral front view: points, width, depth
    def wrinkle(self):
        L = self.s.get('lines', {}); n = self.n0; x = np.abs(n[:, 0]); y = n[:, 1]; front = smooth(.55, .95, n[:, 2]); wob = noise(n, 5.0, 3) * .02; d = np.zeros(len(n)); r = self.r
        def groove(pts, w, depth, side=0):
            nonlocal d; pts = np.array(pts, float); best = np.full(len(n), 9.0); at = np.zeros(len(n)); X = x if side == 0 else n[:, 0] * side; tot = np.linalg.norm(np.diff(pts, axis=0), axis=1); run = 0
            box = (X > pts[:, 0].min() - .2) & (X < pts[:, 0].max() + .2) & (y > pts[:, 1].min() - .2) & (y < pts[:, 1].max() + .2) & (front > 0); ix = np.where(box)[0]
            for a, b, l in zip(pts[:-1], pts[1:], tot):
                q = np.stack([X[ix] - a[0], y[ix] + wob[ix] - a[1]], 1); u = (b - a) / l; t = np.clip(q @ u, 0, l); e = np.linalg.norm(q - t[:, None] * u, axis=1); k = e < best[ix]; best[ix[k]] = e[k]; at[ix[k]] = run + t[k]; run += l
            f = np.sin(np.clip(at / run, 0, 1) * math.pi) ** .6; g = np.exp(-(best / w) ** 2) - .42 * np.exp(-((best - 1.9 * w) / (1.1 * w)) ** 2); d -= depth * f * g * front
        k = L.get('forehead', 0)
        if k:
            for i, yy in enumerate((7.86, 7.95, 8.04, 8.12)): groove([(-.02, yy - .012), (.14, yy + .012), (.30, yy + .02), (.42 - .03 * i, yy - .025)], .016, .012 * k * (1 - .12 * i))
        k = L.get('crow', 0)
        if k:
            for a, b in (((.50, 7.51), (.64, 7.57)), ((.505, 7.475), (.655, 7.475)), ((.495, 7.44), (.63, 7.38)), ((.47, 7.40), (.58, 7.30))): groove([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .008), b], .011, .0095 * k)
        k = L.get('frown', 0)
        if k: groove([(.052, 7.62), (.062, 7.70), (.055, 7.78)], .014, .013 * k); groove([(-.02, 7.53), (.03, 7.545), (.07, 7.53)], .013, .008 * k)
        k = L.get('fold', 0)
        if k: groove([(.165, 7.17), (.235, 7.06), (.30, 6.94), (.335, 6.82)], .024, .022 * k)
        k = L.get('marion', 0)
        if k: groove([(.27, 6.80), (.30, 6.70), (.285, 6.60)], .018, .013 * k)
        k = L.get('bag', 0)
        if k: groove([(.15, 7.40), (.23, 7.325), (.33, 7.30), (.43, 7.335), (.48, 7.39)], .017, .012 * k); groove([(.16, 7.36), (.26, 7.24), (.37, 7.19), (.45, 7.21)], .02, .008 * k)
        k = L.get('cheek', 0)
        if k: groove([(.42, 7.12), (.45, 6.98), (.43, 6.84)], .02, .011 * k); groove([(.50, 7.10), (.52, 6.98), (.50, 6.86)], .02, .007 * k)
        if L.get('scar'):
            groove(L['scar'], .012, .012, 1); self.scar = L['scar']
        rough = L.get('rough', 0); d += rough * .006 * fbm(n, 9.0, 8) * front; self.P = self.P + self.N * d[:, None]; self.groove = d
    def paint(self):
        s, n = self.s, self.n0; x, y, z = np.abs(n[:, 0]), n[:, 1], n[:, 2]; base = lin(s['skin']) if isinstance(s['skin'], str) else np.array(s['skin']); g = lambda cx, cy, rx, ry, f=.5: np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)) * smooth(f, f + .5, z)
        warm = s.get('blush', 1); red = np.array([1.12, .74, .70]) if base.mean() > .25 else np.array([1.10, .84, .80]); c = np.repeat(base[None], len(n), 0); T = lambda m, k: np.power(k, np.clip(m, 0, 1.6)[:, None])
        c = c * (1 + .10 * fbm(n, 2.2, 1)[:, None]) * T(.5 + .5 * fbm(n, 5.0, 2), np.array([1.03, .97, .95]))
        c = c * T(warm * (.95 * g(.36, 7.14, .20, .17) + .9 * g(0, 7.13, .12, .12, 1.0) + .35 * g(0, 6.62, .2, .1)), red) * T(.45 * g(0, 7.95, .5, .22), np.array([1.02, 1.01, .94]))
        ear = smooth(.62, .70, x) * smooth(7.0, 7.15, y) * smooth(7.75, 7.6, y) * smooth(1.05, .9, z); c = c * T(.8 * ear * warm, red)
        c = c * T(s.get('tired', .5) * (g(.29, 7.36, .17, .07) + .7 * g(.14, 7.47, .06, .09)) + .4 * self.lids, np.array([.80, .66, .70]))
        k = s.get('lipcolor'); lip = self.lip_mask(); inner = self.inside(); c = mix(c, (lin(k) if k else base * np.array([.86, .50, .47]))[None] * (1 + .1 * fbm(n, 14, 4)[:, None]), (lip * s.get('lipmix', .72))[:, None])
        c = mix(c, np.array([.16, .035, .03])[None], inner[:, None])
        b = s.get('stubble', 0); m = self.beard_mask(.13); c = mix(c, np.array([.10, .10, .11]) if base.mean() > .2 else base * .5, (b * m * (.75 + .25 * fbm(n, 30, 6)))[:, None])
        sc = self.scalp_mask(s.get('hair', {}).get('recede', 0)); c = mix(c, lin(s.get('hair', {}).get('color', '#333333'))[None], (s.get('hair', {}).get('shade', .55) * sc)[:, None])
        f = s.get('freckles', 0)
        if f: q = noise(n, 26, 11) * .6 + noise(n, 41, 12) * .4; c = c * T(1.3 * f * smooth(.30, .46, q) * (g(.24, 7.17, .30, .20) + .3 * smooth(.9, 1.2, z)), np.array([.80, .60, .46]))
        f = s.get('spots', 0)
        if f: q = noise(n, 9, 21) * .55 + noise(n, 17, 22) * .45; c = c * T(f * smooth(.34, .5, q) * smooth(.5, 1, z), np.array([.80, .66, .55]))
        if s.get('weather'): q = fbm(n, 24, 31); c = c * T(s['weather'] * smooth(.05, .5, q) * (g(.36, 7.15, .22, .2) + g(0, 7.15, .12, .14)), np.array([1.08, .66, .62]))
        c = c * (1 - .9 * np.clip(-self.groove * 16, 0, .32))[:, None]
        if hasattr(self, 'scar'):
            a = np.array(self.scar, float); q = np.stack([n[:, 0], y], 1); e = np.full(len(n), 9.0)
            for u, v in zip(a[:-1], a[1:]): w = v - u; t = np.clip(((q - u) @ w) / (w @ w), 0, 1); e = np.minimum(e, np.linalg.norm(q - u - t[:, None] * w, axis=1))
            c = mix(c, base * np.array([1.12, .86, .82]), (.75 * np.exp(-(e / .016) ** 2) * smooth(.8, 1.1, z))[:, None])
        r = np.full(len(n), s.get('rough', .50)); r -= .10 * g(0, 7.2, .10, .3, 1.0) + .06 * g(0, 7.95, .3, .15); r = mix(r, s.get('liprough', .36), lip); self.col = np.concatenate([np.clip(c, .002, .95), np.ones((len(n), 1))], 1); self.rough = np.clip(r, .2, .9)
    def inside(self):                                                               # behind the lips: something else lies in front of it
        n = self.n0; k = np.where((np.abs(n[:, 0]) < .27) & (n[:, 1] > 6.66) & (n[:, 1] < 6.97) & (n[:, 2] > .3))[0]; g = {}; q = np.floor(n[k][:, :2] / .03).astype(int); key = (q[:, 0] + 100) * 1000 + q[:, 1]; o = np.argsort(key); u, st = np.unique(key[o], return_index=True); top = np.maximum.reduceat(n[k][o][:, 2], st); m = dict(zip(u, top)); ma = np.array([max(m.get(a + d, -9) for d in (0, 1, -1, 1000, -1000)) for a in key]); out = np.zeros(len(n)); out[k] = smooth(.07, .12, ma - n[k][:, 2]); return out
    def lip_mask(self, soft=.010):
        n = self.n0; x, y, z = np.abs(n[:, 0]), n[:, 1], n[:, 2]; f = self.s.get('fulllips', 0) * .012; top = np.interp(x, [0, .035, .11, .17, .215], [6.868 + f, 6.884 + f, 6.866 + f, 6.842 + f * .6, 6.812]); bot = np.interp(x, [0, .08, .15, .19, .215], [6.712 - f, 6.720 - f, 6.750 - f, 6.782, 6.812])
        return smooth(top + soft, top - soft, y) * smooth(bot - soft, bot + soft, y) * smooth(.232, .205, x) * smooth(1.22, 1.30, z)
    def beard_mask(self, soft=.04):
        n = self.n0; x, y, z = np.abs(n[:, 0]), n[:, 1], n[:, 2]; top = np.interp(x, [0, .12, .2, .3, .42, .55, .66, .72], [7.04, 7.05, 7.03, 6.98, 6.98, 7.12, 7.38, 7.45]); m = smooth(top + soft, top - .02 - soft, y + .03 * noise(n, 8, 9)) * smooth(6.12, 6.34, y - .25 * smooth(1.0, .5, z)) * smooth(.42, .56, z) * smooth(.75, .69, x)
        return m * (1 - smooth(.05, .5, self.lip_mask(.02))) * (1 - .8 * np.exp(-((x / .09) ** 2 + ((y - 6.60) / .035) ** 2)))
    def scalp_mask(self, recede=0, soft=.05):
        n = self.n0; x, y, z = n[:, 0], n[:, 1], n[:, 2]; a = np.degrees(np.arctan2(np.abs(x), z - .45)); r = recede
        H = np.interp(a, [0, 14, 26, 36, 44, 50, 57, 64, 72, 82, 95, 108, 120, 135, 155, 180], [8.15 + .30 * r, 8.17 + .30 * r, 8.18 + .34 * r, 8.08 + .36 * r, 7.92 + .28 * r, 7.74 + .14 * r, 7.45, 7.28, 7.32, 7.58, 7.60, 7.42, 7.10, 6.96, 6.90, 6.88])
        m = smooth(-soft, soft, y - H + .03 * noise(n, 11, 5)) * smooth(6.75, 6.85, y); ear = (np.abs(x) > .70) & (y < 7.62) & (z < 1.0) & (z > .2); return np.where(ear, 0, m)
    def build(self, line=None, hide=.10):
        self.paint(); F = self.F
        if line is not None: t = np.arctan2(self.n0[:, 0], self.n0[:, 2] - .25); ok = self.n0[:, 1] > line(t) - hide; F = F[ok[F].any(1)]
        P, F, n0, col, rough = used(self.P, F, self.n0, self.col, self.rough); return mesh('skin', P, F, dict(n0=n0, col=col, rough=rough), skin_mat(sss=self.s.get('sss', .22)))
    def near(self, p, k=1):                                                         # signed height above the skin and its normal
        d, i = self.tree.query(p); n = self.N[i]; return np.einsum('ij,ij->i', p - self.P[i], n), n, i
    def roots(self, mask, count):                                                   # random points on the skin where the mask is, denser where it is stronger
        F = self.F; m = mask[F].mean(1); a, b, c, d = (self.P[F[:, i]] for i in range(4)); w = m * .5 * (np.linalg.norm(np.cross(b - a, c - a), axis=1) + np.linalg.norm(np.cross(c - a, d - a), axis=1)); w = w / w.sum()
        f = self.r.choice(len(F), count, p=w); u, v = self.r.random((2, count, 1)); q = F[f]; W = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v]; get = lambda A: sum(A[q[:, i]] * W[i] for i in range(4)); return get(self.P), nrm(get(self.N)), get(self.n0)

# ---- eyes
def eye(b, k, color, look=(0, 0), ring=.75):
    c, R = b.eyes[k], b.er[k] * 1.0; seg, rings = 96, 72; P, col = [], []; ir = .50; base = lin(color); r = np.random.default_rng(3); fib = r.random(96); T = np.linspace(0, math.pi, rings); A = np.arange(seg) / seg * 2 * math.pi
    t, a = np.meshgrid(T, A, indexing='ij'); s = np.sin(t); rad = np.where(t < math.pi / 2, s, 1); bul = 1 + .055 * smooth(ir * 1.12, ir * .3, rad) * (t < math.pi / 2); p = np.stack([np.cos(a) * s * bul, np.sin(a) * s * bul, np.cos(t) * bul], -1) * R
    q = rad / ir; f = (np.interp(a, np.append(A, 2 * math.pi), np.append(fib, fib[0]))); white = np.array([.80, .74, .70]) * (1 - .10 * smooth(1.0, 2.0, q)[..., None] * np.array([0, 1, 1])); iris = base * (.62 + .95 * f[..., None] * smooth(.35, .75, q)[..., None]) * (1.1 - .45 * smooth(.6, 1.0, q)[..., None]); iris = mix(iris, base * np.array([1.5, 1.15, .7]), (.35 * smooth(.62, .42, q))[..., None])
    iris = mix(iris, np.array([.006, .006, .007]), smooth(.42, .37, q)[..., None]); iris = mix(iris, base * .15, (ring * smooth(.84, .97, q))[..., None]); C = mix(iris, white, smooth(.96, 1.06, q)[..., None]); C = np.concatenate([C, np.ones((*C.shape[:2], 1))], -1)
    F = [[j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i] for j in range(rings - 1) for i in range(seg)]; front = nrm(np.array(look, float)); up = np.array([0, 1, 0]); sx = nrm(np.cross(up, front)); uy = np.cross(front, sx); W = p.reshape(-1, 3) @ np.stack([sx, uy, front])
    m, tr, pr = nodes('eye'); at = node(tr, 'Attribute'); at.attribute_name = 'col'; link(tr, at.outputs['Color'], pr.inputs['Base Color']); pr.inputs['Roughness'].default_value = .28; pr.inputs['Coat Weight'].default_value = 1; pr.inputs['Coat Roughness'].default_value = .02; pr.inputs['Coat IOR'].default_value = 1.45; pr.inputs['Subsurface Weight'].default_value = .08; pr.inputs['Subsurface Scale'].default_value = .02
    return mesh('eye', W + c, F, dict(col=C.reshape(-1, 4)), m)

# ---- the picture
def setup(size, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 6; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 4
    s.render.resolution_x = s.render.resolution_y = size; s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.threads_mode = 'AUTO'; return s
def aim(o, at): o.rotation_euler = (Vector(B(np.array(at, float)[None])[0]) - o.location).to_track_quat('-Z', 'Y').to_euler()
def area(at, target, size, e, c):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = e; l.color = c if not isinstance(c, str) else tuple(lin(c)); o = bpy.data.objects.new('l', l); o.location = Vector(B(np.array(at, float)[None])[0]); aim(o, target); bpy.context.scene.collection.objects.link(o); return o
LIGHT = {                                                                          # key, fill, rim, sky: place around the face, size, power, colour
    'day': dict(key=((-5.5, 5.0, 7.0), 3.0, 900, (1, .90, .78)), fill=((7, .5, 6), 6, 170, (.62, .80, 1)), rim=((4.5, 4.5, -6), 2.5, 900, (1, .93, .82)), rim2=((-6, 2, -5), 3, 250, (.7, .85, 1)), sky=(.42, .55, .70, .42)),
    'gold': dict(key=((-6.5, 2.4, 6.5), 2.4, 900, (1, .74, .48)), fill=((7, 1, 6), 6, 170, (.58, .72, 1)), rim=((5.0, 3.5, -5.5), 2.2, 1100, (1, .72, .42)), rim2=((-6, 2, -5), 3, 200, (.8, .8, 1)), sky=(.42, .48, .66, .40)),
    'dusk': dict(key=((-5.0, 3.6, 7.0), 2.0, 620, (1, .80, .62)), fill=((7, 1, 5.5), 5, 200, (.45, .58, 1)), rim=((5.0, 3.0, -5.5), 2.0, 900, (.55, .70, 1)), rim2=((-6, 2, -5), 2, 380, (1, .55, .32)), sky=(.22, .30, .52, .42)),
    'soft': dict(key=((-5.0, 4.6, 7.0), 4.0, 780, (1, .92, .83)), fill=((7, 1, 6), 6, 150, (.68, .84, 1)), rim=((5, 4.5, -5.5), 3.0, 720, (1, .95, .88)), rim2=((-6, 2, -5), 3, 220, (.85, .92, 1)), sky=(.46, .56, .68, .38)),
}
def shoot(b, path, light='day', frame=None, power=1.0, turn=0):
    sc = bpy.context.scene; f = np.array(b.eyes).mean(0); top = b.P[:, 1].max(); chin = b.P[(b.n0[:, 1] > 6.35) & (np.abs(b.n0[:, 0]) < .1) & (b.n0[:, 2] > 1.1), 1].min(); fr = dict(up=0.0, wide=1.0, x=0.0); fr.update(frame or {}); h = (top - chin) * 1.92 * fr['wide']; mid = np.array([b.P[:, 0].mean() * 0 + f[0] * .6 + fr['x'], (top + chin) / 2 - .10 * h + fr['up'], f[2] - .5])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 90; cam.data.sensor_width = 36; dist = h * 90 / 36; t = math.radians(turn); at = mid + np.array([math.sin(t) * dist, .035 * dist, math.cos(t) * dist]); cam.location = Vector(B(at[None])[0]); aim(cam, mid)
    L = LIGHT[light]
    for k in ('key', 'fill', 'rim', 'rim2'): p, size, e, c = L[k]; area(mid + np.array(p), f, size, e * power, c)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*L['sky'][:3], 1); bg.inputs[1].default_value = L['sky'][3]; sc.render.filepath = path
    t0 = time.time(); bpy.ops.render.render(write_still=True); print('rendered', os.path.basename(path), round(time.time() - t0, 1), 's'); return at
