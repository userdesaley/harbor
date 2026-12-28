# Clothes, hats and things worn: cut from the body itself or turned around the neck and the head.
from hair import *
TAU = 2 * math.pi
def gauss(a, w, wrap=True):                                                       # smooth along the first axis
    k = int(w * 3); g = np.exp(-(np.arange(-k, k + 1) / w) ** 2 / 2); g /= g.sum(); q = np.concatenate([a[-k:], a, a[:k]]) if wrap else np.pad(a, [(k, k)] + [(0, 0)] * (a.ndim - 1), 'edge'); return np.apply_along_axis(lambda v: np.convolve(v, g, 'valid'), 0, q)
def fabric(name, rough=.85, sheen=.35, weave=60, wv=.25, coat=0, metal=0, sss=0, attr='col', fine=.008):
    m, t, p = nodes(name); a = node(t, 'Attribute'); a.attribute_name = attr; link(t, a.outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .18; p.inputs['Metallic'].default_value = metal; p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Scale'].default_value = .03
    if wv: c = node(t, 'TexCoord'); n = node(t, 'TexNoise', Scale=float(weave), Detail=3.0); link(t, c.outputs['Object'], n.inputs['Vector']); bump(t, p, n.outputs['Fac'], wv, fine)
    return m
def shade(P, color, var=.10, f=6.0, seed=3, extra=None, pattern=None):
    c = np.repeat((lin(color) if isinstance(color, str) else np.array(color))[None], len(P), 0) * np.exp(var * fbm(P, f, seed))[:, None]
    if extra is not None: c = c * extra[:, None]
    if pattern is not None: c = pattern(P, c)
    return np.concatenate([np.clip(c, .001, .95), np.ones((len(P), 1))], 1)
_nb = None
def cloth(b, line, off=.05, relax=8, puff=0, folds=.02, name='cloth', col=None, mat=None, ribs=0, ribdeep=.008, foldf=2.2, low=4.3, cutx=None, seed=1, pattern=None, var=.10):   # line(theta) the edge at the neck; off how far from the skin
    global _nb; V = b.V; F = FB; n = N0; c = n[F].mean(1); keep = (c[:, 1] < 6.75) & ~((np.abs(c[:, 0]) < .68) & (c[:, 1] > 6.35) & (c[:, 2] > .95)); F = F[keep]; P, F, n0 = used(V, F, n); N = normals(P, F); k = len(P); off_ = off if np.isscalar(off) else off(n0); Q = P + N * np.reshape(off_, (-1, 1)); I = np.concatenate([F[:, [0, 1, 2, 3]].ravel(), F[:, [1, 2, 3, 0]].ravel()]); J = np.concatenate([F[:, [1, 2, 3, 0]].ravel(), F[:, [0, 1, 2, 3]].ravel()]); cnt = np.bincount(I, minlength=k)
    for _ in range(relax):
        A = np.stack([np.bincount(I, Q[J, z], k) for z in range(3)], 1) / cnt[:, None]; Q = mix(Q, A, .5); d = ((Q - P) * N).sum(1); lo = .6 * np.broadcast_to(np.reshape(off_, -1), k); s = d < lo; Q[s] += N[s] * (lo - d)[s][:, None]
    P, F, a = subdivide(Q, F, dict(n0=n0), 3); n0 = a['n0']; N = normals(P, F); th = np.arctan2(n0[:, 0], n0[:, 2] - .25); f = fbm(n0 * [1, .34, 1] + .22 * fbm(n0, 1.1, 9)[:, None], foldf, 20 + seed, 2); d = folds * (1.5 * np.abs(f) ** .9 * np.sign(f)); shadow = 1 + .5 * np.clip(f, -.5, .3)
    if ribs: s = np.cos((n0[:, 0] * ribs * (.85 if abs(ribs) else 1) + .6 * noise(n0, 1.5, 4)) if ribs > 0 else th * -ribs); d = d + ribdeep * (np.abs(s) ** .6 * np.sign(s)); shadow = shadow * (1 - .28 * np.clip(-s, 0, 1))
    P = P + N * d[:, None]; ok = n0[:, 1] < line(th)
    if cutx is not None: ok &= cutx(n0)
    F = F[ok[F].all(1)]; P, F, n0, shadow = used(P, F, n0, shadow); ob = mesh(name, P, F, dict(n0=n0, col=shade(n0, col, var, 6, seed, shadow, pattern)), mat or fabric(name)); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .03; m.offset = -1; b.layers = getattr(b, 'layers', {}); b.layers[name] = (P, n0, normals(P, F)); return ob
CREW = lambda t: np.interp(np.abs(t), [0, .5, 1.1, 1.7, 2.4, 3.15], [5.93, 5.97, 6.10, 6.20, 6.24, 6.25])
def neck(b, y, off, seg=128, sm=2.5):                                              # a ring around the neck: y(theta) on the neutral neck, off away from it
    if not hasattr(b, 'nk'):
        k = (b.n0[:, 1] > 5.6) & (b.n0[:, 1] < 6.9) & ~((b.n0[:, 1] > 6.3) & (b.n0[:, 2] > .98)) & (np.abs(b.n0[:, 0]) < 1.5); i = np.where(k)[0]; n = b.n0[i]; b.nk = (i, cKDTree(np.stack([np.sin(np.arctan2(n[:, 0], n[:, 2] - .25)) * .6, np.cos(np.arctan2(n[:, 0], n[:, 2] - .25)) * .6, n[:, 1]], 1)))
    i, tree = b.nk; t = np.arange(seg) / seg * TAU; y = np.broadcast_to(y(np.where(t > math.pi, t - TAU, t)) if callable(y) else y, seg); d, j = tree.query(np.stack([np.sin(t) * .6, np.cos(t) * .6, y], 1), 12); w = np.exp(-(d / .03) ** 2) + 1e-9; w /= w.sum(1, keepdims=True); P = (b.P[i[j]] * w[..., None]).sum(1); N = nrm((b.N[i[j]] * w[..., None]).sum(1)); c = P.mean(0); O = P - c; O[:, 1] = 0; O = nrm(nrm(O) + .35 * N); O[:, 1] *= .4; P = P + nrm(O) * np.reshape(off(np.where(t > math.pi, t - TAU, t)) if callable(off) else np.full(seg, off), (-1, 1)); return gauss(P, sm)
def loft(rings, closed=True):
    R = np.array(rings); m, n = R.shape[:2]; F = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(m - 1) for i in range(n if closed else n - 1)]; return R.reshape(-1, 3), np.array(F)
def refine(P, F, level=2): q, f, _ = subdivide(P, F, {}, level); return q, f
def collar(b, prof, color, mat=None, ribs=0, deep=.006, name='collar', level=2, var=.08, wob=.012, seed=2, pattern=None):   # prof: rows of (height, off, extra up)
    R = [neck(b, y, o) + [0, u, 0] for y, o, u in prof]; P, F = refine(*loft(R), level); N = normals(P, F); c = P.mean(0); t = np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2]); s = np.cos(t * ribs) if ribs else np.zeros(len(P)); P = P + N * (deep * s + wob * fbm(P, 3.0, seed))[:, None]; return mesh(name, P, F, dict(col=shade(P, color, var, 6, seed, 1 - .30 * np.clip(-s, 0, 1), pattern)), mat or fabric(name))
def rollneck(b, color, high=6.46, w=.075, ribs=44, **k): b.rolled = 1; collar(b, [(5.86, .03, 0), (5.96, .06, 0), (6.12, w * .95, 0), (6.28, w, 0), (high - .04, w * 1.05, 0), (high, w * 1.25, .015), (high - .01, w * 1.75, .015), (high - .09, w * 2.05, 0), (high - .20, w * 2.1, 0), (high - .27, w * 1.85, 0), (high - .285, w * 1.3, 0)], color, ribs=ribs, **k)
def crew(b, color, line=CREW, h=.10, w=.05, ribs=56, **k): L = lambda e: (lambda t: line(t) + e); collar(b, [(L(-.03), w * .6, 0), (L(-.02), w * 1.7, 0), (L(h * .4), w * 1.75, 0), (L(h * .85), w * 1.3, 0), (L(h), w * .7, 0), (L(h * .9), w * .2, 0)], color, ribs=ribs, **k)
def shirtcollar(b, color, open_=.20, high=6.44, spread=.5, leaf=.30, w=.045, mat=None, name='shirtcollar', tip=.16, pattern=None, thick=.02):   # a standing band that folds over, points in front
    n = 96; s = np.linspace(-1, 1, n); t = math.pi + s * (math.pi - open_); q = np.abs(s) ** 2.2; back = 1 - q; rows = []
    def at_(y, o):
        r = neck(b, lambda a: np.interp(np.mod(a, TAU), t, y), lambda a: np.interp(np.mod(a, TAU), t, o), 256, 1.5); u = np.mod(t, TAU) / TAU * 256; i = np.floor(u).astype(int); f = (u - i)[:, None]; return r[i % 256] * (1 - f) + r[(i + 1) % 256] * f
    H = high - .26 * q; rows.append(at_(H - .24, np.full(n, w * .8))); rows.append(at_(H - .10, np.full(n, w))); rows.append(at_(H, np.full(n, w * 1.2))); rows.append(at_(H + .005, np.full(n, w * 2.0)) + [0, .012, 0])
    for f in (.3, .65, 1): e = f * (leaf * (.72 + .28 * q)); r = at_(H - e, w * 2.1 + f * (.05 + spread * .16 * q)); r[:, 1] -= f * tip * smooth(.55, 1, np.abs(s)) * .9; r[:, 0] += np.sign(r[:, 0]) * f * spread * .16 * smooth(.6, 1, np.abs(s)); r[:, 2] += .03 * f * smooth(.6, 1, np.abs(s)); rows.append(r)
    P, F = refine(*loft(rows, False), 2); ob = mesh(name, P, F, dict(col=shade(P, color, .05, 6, 3, None, pattern)), mat or fabric(name, .75, .15, 90, .12)); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; return ob
def V_(low=4.9, wide=.42, top=6.05): return lambda n: ~((n[:, 2] > .25) & (np.abs(n[:, 0]) < wide * np.clip((n[:, 1] - low) / (top - low), 0, 1.4)))
def lapels(b, layer, color, low=4.9, wide=.42, top=6.05, w=.30, mat=None, name='lapel', notch=True, up=6.32, gap=.035):   # they lie on the edge of the jacket's opening
    P, n0, N = b.layers[layer]; k = (n0[:, 2] > .0); tree = cKDTree(n0[k][:, :2]); P, N = P[k], N[k]
    for sd in (1, -1):
        rows = []
        for y in np.linspace(low + .05, up, 34):
            f = np.clip((y - low) / (top - low), 0, 1.25); x0 = wide * f; g = w * (smooth(0, .55, f) * (1 - .0 * f)); g = g * (.62 if notch and abs(f - .86) < .035 else 1) * (1 - .35 * smooth(.95, 1.2, f)); r = []
            for c in np.linspace(-.05, 1, 9): d, i = tree.query([sd * (x0 + c * g), y], 6); q = np.exp(-(d / .02) ** 2) + 1e-9; q /= q.sum(); r.append((P[i] * q[:, None]).sum(0) + nrm((N[i] * q[:, None]).sum(0)) * (gap + .035 * math.sin(max(c, 0) * math.pi)))
            rows.append(r)
        Q, F = refine(*loft(np.array(rows), False), 1); ob = mesh(name, Q, F, dict(col=shade(Q, color, .06, 5, 6)), mat or fabric(name)); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .022
def strap(b, layer, path, w, color, mat=None, gap=.03, name='strap', thick=.02):          # a band over the clothes, drawn in the neutral front view
    P, n0, N = b.layers[layer]; k = n0[:, 2] > -.1; tree = cKDTree(n0[k]); P, N = P[k], N[k]; path = np.array(path, float); t = np.linspace(0, len(path) - 1, 40); C = np.stack([np.interp(t, np.arange(len(path)), path[:, z]) for z in range(3)], 1); T = nrm(np.gradient(C, axis=0)); rows = []
    for c, a in zip(C, T):
        d, i = tree.query(c, 8); q = nrm(N[i].mean(0)); s = nrm(np.cross(a, q)); r = []
        for e in np.linspace(-1, 1, 5): d, i = tree.query(c + s * e * w / 2, 8); u = np.exp(-(d / .04) ** 2) + 1e-9; u /= u.sum(); r.append((P[i] * u[:, None]).sum(0) + nrm((N[i] * u[:, None]).sum(0)) * gap)
        rows.append(r)
    Q, F = refine(*loft(np.array(rows), False), 1); ob = mesh(name, Q, F, dict(col=shade(Q, color, .06, 6, 6)), mat or fabric(name)); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick
def scarf(b, color, big=.13, y=6.16, turns=2, seed=4, mat=None, pattern=None, ends=False, name='scarf'):                            # loops of soft cloth around the neck
    r = np.random.default_rng(seed); n, m = 260, 26; t = np.linspace(0, 1, n); a = t * TAU * turns + 2.6; R1 = neck(b, 6.05, big * .95, 256); R2 = neck(b, 6.32, big * .85, 256); u = np.mod(a, TAU) / TAU * 256; i = np.floor(u).astype(int); f = (u - i)[:, None]; g = lambda R: R[i % 256] * (1 - f) + R[(i + 1) % 256] * f; h = (.5 + .42 * np.sin(a * .5 + 1))[:, None]; C = mix(g(R1), g(R2), h) + np.stack([0 * t, .03 * np.sin(a * 2 + 1) - .06 * np.cos(np.mod(a, TAU)), .05 * np.cos(np.mod(a, TAU))], 1); T = nrm(np.gradient(C, axis=0)); o = nrm(np.cross(T, [0, 1, 0])); v = np.cross(o, T); q = np.arange(m) / m * TAU; P = []
    for k in range(n): w = big * (.85 + .15 * math.sin(a[k] * 3 + 1)) * (1 + .20 * np.sin(q * 3 + a[k] * 2.0) + .10 * np.sin(q * 5 - a[k] * 3)); P.append(C[k] + o[k] * (np.cos(q) * w * .72)[:, None] + v[k] * (np.sin(q) * w * 1.15)[:, None])
    P, F = refine(*loft(P), 1); mesh(name, P, F, dict(col=shade(P, color, .10, 5, seed, None, pattern)), mat or fabric(name, .9, .5, 50, .35))

# ---- on the head: everything is built in the head's own axes and turned with it
def headinit(b):
    b.C0 = b.V[mh.ids('joint-head')].mean(0); L = (b.P - b.C0) @ b.R; n = b.n0; ear = (np.abs(n[:, 0]) > .69) & (n[:, 1] < 7.66) & (n[:, 2] < 1.05); k = (n[:, 1] > 7.0) & ~ear & ~((n[:, 1] < 7.62) & (n[:, 2] > 1.0)); b.HL = L[k]; b.hz = .5 * (b.HL[:, 2].max() + b.HL[:, 2].min()); b.top = b.HL[:, 1].max(); q = b.HL; a = np.arctan2(q[:, 0], q[:, 2] - b.hz); b.HT = cKDTree(np.stack([np.sin(a) * .7, np.cos(a) * .7, q[:, 1]], 1)); b.HR = np.hypot(q[:, 0], q[:, 2] - b.hz)
def lift_(b, y): return b.at((0, y, 1.0 if y < 8.1 else .5))                        # helper
def hy(b, y):                                                                     # height of a neutral front point in the head's axes
    f = [(p, ((b.at((0, p, np.interp(p, [7.0, 7.7, 8.0, 8.3, 8.56], [1.68, 1.50, 1.44, 1.27, .6]))) - b.C0) @ b.R)[1]) for p in (7.4, 7.7, 8.0, 8.3, 8.56)]; return np.interp(y, [q[0] for q in f], [q[1] for q in f])
def headring(b, y, off, seg=96, sm=3): t = np.arange(seg) / seg * TAU; a = np.where(t > math.pi, t - TAU, t); y = np.broadcast_to(y(a) if callable(y) else y, seg).astype(float); d, i = b.HT.query(np.stack([np.sin(t) * .7, np.cos(t) * .7, y], 1), 16); w = np.exp(-(d / .04) ** 2) + 1e-9; r = (b.HR[i] * w).sum(1) / w.sum(1); r = gauss(r[:, None], sm)[:, 0] + (off(a) if callable(off) else off); return np.stack([np.sin(t) * r, y, np.cos(t) * r + b.hz], 1)
def G(b, P): return b.C0 + np.asarray(P) @ b.R.T
def dome(base, top, n=14, p=2.3, back=0, side=0):                                      # rows from a ring up to a pole
    c = base.mean(0); rows = []
    for v in np.sin(np.linspace(0, 1, n) * math.pi / 2): k = max(1e-3, (1 - v ** p)) ** (1 / p); q = c + (base - c) * [k, 0, k]; q[:, 1] = base[:, 1] * (1 - v) + (base[:, 1] * 0 + top) * v; q = q + np.array([side, 0, -back]) * v ** 1.5; rows.append(q)
    return rows
LINE = lambda front, back, ear=None: (lambda a: mix(front, back, smooth(.4, 2.7, np.abs(a))))
def beanie(b, color, cuff='same', front=7.93, back=7.35, off=.10, high=.32, slouch=.10, cuffh=.30, ribs=46, side=0, pom=None, stripe=None):
    headinit(b); f, k = hy(b, front), hy(b, front) - (front - back); y = LINE(f, k); base = headring(b, y, off); R = dome(base, b.top + high, 18, 2.2, slouch, side); P, F = refine(*loft(R), 2); N = normals(P, F); t = np.arctan2(P[:, 0], P[:, 2] - b.hz); h = (P[:, 1] - f) / (b.top + high - f); s = np.cos(t * ribs) * smooth(1.02, .75, h); w = fbm(P * [1, 1.6, 1], 2.4, 7) * smooth(.15, .6, h); P = P + N * (.012 * s + .05 * w)[:, None]; c = shade(P, color, .10, 6, 3, (1 - .30 * np.clip(-s, 0, 1)) * (1 + .5 * np.clip(w, -.4, .2)), stripe and (lambda p, c: np.where((np.abs(((p[:, 1] - f) - stripe[1])) < stripe[2])[:, None], lin(stripe[0]), c))); m = fabric('knit', .92, .6, 45, .4); mesh('beanie', G(b, P), F, dict(col=c), m)
    q = lambda e, o: headring(b, lambda a: y(a) + e, off + o); R = [q(.0, -.05), q(-.035, .01), q(-.03, .055), q(.06, .085), q(cuffh * .55, .09), q(cuffh * .9, .075), q(cuffh, .03), q(cuffh * .93, -.02)]; P, F = refine(*loft(R), 2); N = normals(P, F); t = np.arctan2(P[:, 0], P[:, 2] - b.hz); s = np.cos(t * ribs * 1.05); P = P + N * (.014 * s + .02 * fbm(P, 2.5, 8))[:, None]; mesh('cuff', G(b, P), F, dict(col=shade(P, color if cuff == 'same' else cuff, .10, 6, 4, 1 - .34 * np.clip(-s, 0, 1))), m)
    if pom: c = np.array([side * 1.0, b.top + high + .10, b.hz - slouch]); r = b.r; v = nrm(r.normal(0, 1, (5200, 3))); T = np.linspace(.15, 1, 5)[None, :, None]; S = c + v[:, None] * .23 * T * (1 + .08 * r.normal(0, 1, (5200, 1, 1))) + r.normal(0, .006, (5200, 5, 3)); strands('pom', G(b, S), np.full((5200, 5), .008), np.repeat(shade(v * 3, pom, .15)[:, None, :3], 5, 1), hair_mat(.7, .7))
def peaked(b, color, band, visor, front=7.98, back=7.62, off=.06, wide=.16, high=.36, badge='#d9a63a', cord=None, tilt=.0, soft=.02, visorlen=.52, gloss=.25, visordrop=.20, mat=None):   # a captain's or a fisherman's cap
    headinit(b); f, k = hy(b, front), hy(b, front) - (front - back); y = LINE(f, k); q = lambda e, o: headring(b, lambda a: y(a) + e, off + o); H = .24
    P, F = refine(*loft([q(0, -.03), q(-.01, .02), q(.02, .035), q(H - .02, .045), q(H, .03)]), 2); mesh('band', G(b, P), F, dict(col=shade(P, band, .06, 6, 2)), fabric('band', .7, .3, 80, .2))
    lo = q(H, .03); c = lo.mean(0); up = lo.copy(); up[:, 1] = (f + k) / 2 + H + .10 + (lo[:, 1] - (f + k) / 2 - H) * .55 + .10 * smooth(-.2, .8, lo[:, 2] - b.hz); wd = c + (up - c) * [1 + wide / .75, 1, 1 + wide / .85]; T = b.top + high; rows = [lo, mix(lo, wd, .5) - [0, .03, 0], wd, wd + [0, .05, 0]]; m = wd.mean(0)
    for v in (.12, .3, .5, .7, .88, .985): r = m + (wd - m) * [1 - v, 0, 1 - v]; r[:, 1] = mix(wd[:, 1] + .05, T, smooth(0, .9, v) * .55 + .45 * v ** .6) ; rows.append(r)
    P, F = refine(*loft(rows), 2); N = normals(P, F); P = P + N * (soft * fbm(P, 2.6, 5))[:, None]; mesh('crown', G(b, P), F, dict(col=shade(P, color, .05, 5, 3)), mat or fabric('capcloth', .75, .3, 80, .2))
    n, rr = 41, []; a = np.linspace(-1.05, 1.05, n); e = q(.0, .035); s = np.mod(a, TAU) / TAU * 96; i = np.floor(s).astype(int); g = (s - i)[:, None]; E = e[i % 96] * (1 - g) + e[(i + 1) % 96] * g
    for v in np.linspace(0, 1, 8): w = np.abs(np.cos(a / 1.05 * math.pi / 2)) ** .62; r = E + np.stack([np.sin(a) * v * .10, -visordrop * v ** 1.15 - .02 * v + .05 * v * (1 - np.cos(a)) * -1.4, visorlen * v * w], 1); rr.append(r)
    P, F = refine(*loft(rr, False), 2); ob = mesh('visor', G(b, P), F, None, plain('visor', visor, gloss, coat=.6)[0]); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .03
    if cord: P, F = loft([q(.035 + .02 * math.cos(x), .055 + .02 * math.sin(x)) for x in np.linspace(0, TAU, 9)]); i = np.abs(np.arctan2(P[:, 0], P[:, 2] - b.hz)) < 1.25; F = F[i[F].all(1)]; mesh('cord', G(b, P), F, None, plain('cord', cord, .35, .8)[0])
    if badge: c = q(H * .62, .055)[0]; anchor(b, c + [0, .02, .015], .105, badge)
def tube(b, pts, r, mat, glob=True, seg=10, closed=False):                                 # a wire along points in the head's axes
    C = np.array(pts, float); n = len(C); T = nrm(np.gradient(C, axis=0)); u = nrm(np.cross(T, [.12, .31, .94])); v = np.cross(T, u); a = np.arange(seg) / seg * TAU; R = [C[i] + (u[i][None] * np.cos(a)[:, None] + v[i][None] * np.sin(a)[:, None]) * (r if np.isscalar(r) else r[i]) for i in range(n)]; P, F = loft(R)
    return mesh('tube', G(b, P) if glob else P, F, None, mat)
def ball(b, c, r, mat, glob=True, sq=(1, 1, 1), n=20):
    P, F = lathe([(max(1e-3, math.sin(x)) * r * sq[0], max(1e-3, math.sin(x)) * r * sq[2], math.cos(x) * r * sq[1], 0, 0) for x in np.linspace(0, math.pi, n)], n); P = P + np.array(c); return mesh('ball', G(b, P) if glob else P, F, None, mat)
def anchor(b, c, s, color): m = plain('badge', color, .30, .9)[0]; t = np.linspace(-1, 1, 15); tube(b, [c + np.array([0, y, 0]) * s for y in np.linspace(-.8, .7, 6)], .11 * s, m); tube(b, [c + np.array([x * .75, -.8 + .55 * x * x, 0]) * s for x in t], .10 * s, m); tube(b, [c + np.array([x * .42, .42, 0]) * s for x in np.linspace(-1, 1, 4)], .09 * s, m); a = np.linspace(0, TAU, 16); tube(b, [c + np.array([math.cos(x) * .2, .9 + math.sin(x) * .2, 0]) * s for x in a], .07 * s, m)
def brim(b, color, band, front=8.03, back=7.72, off=.05, w=.62, high=.42, wave=.05, drop=.14, straw=True, ribbon=True, name='sunhat'):   # straw or felt, with a wide brim
    headinit(b); f, k = hy(b, front), hy(b, front) - (front - back); y = LINE(f, k); base = headring(b, y, off); R = dome(base, b.top + high, 16, 3.2); P, F = refine(*loft(R), 2); N = normals(P, F); g = (np.sin(P[:, 1] * 150) * .5 + np.sin(np.arctan2(P[:, 0], P[:, 2] - b.hz) * 130) * .5) if straw else 0 * P[:, 0]; P = P + N * (.004 * g + .012 * fbm(P, 2, 3))[:, None]; m = fabric(name, .8, .1 if straw else .5, 60, .25); mesh(name, G(b, P), F, dict(col=shade(P, color, .12, 9, 3, 1 + .16 * g if straw else None)), m)
    c = base.mean(0); rows = []; t = np.arange(96) / 96 * TAU
    for v in np.linspace(0, 1, 12): r = base + nrm((base - c) * [1, 0, 1]) * (w * v); r[:, 1] += -drop * v ** 1.4 + wave * v * np.sin(t * 2 + 1) * .8 + wave * .6 * v * np.sin(t * 3); rows.append(r)
    P, F = refine(*loft(rows), 2); d = np.hypot(P[:, 0], P[:, 2] - b.hz); g = (np.sin(d * 150) * .6 + np.sin(np.arctan2(P[:, 0], P[:, 2] - b.hz) * 170) * .4) if straw else 0 * d; P[:, 1] += .004 * g; ob = mesh('brim', G(b, P), F, dict(col=shade(P, color, .12, 9, 5, 1 + .18 * g if straw else None)), m); q = ob.modifiers.new('t', 'SOLIDIFY'); q.thickness = .02
    if ribbon: q = lambda e, o: headring(b, lambda a: y(a) + e, off + o); P, F = refine(*loft([q(.015, .0), q(.02, .02), q(.17, .018), q(.175, .0)]), 1); mesh('ribbon', G(b, P), F, dict(col=shade(P, band, .05, 5, 3)), fabric('ribbon', .45, .6, 90, .1))
def kerchief(b, color, front=8.02, back=7.30, off=.045, dots='#f4eddc', knot=True, high=.05, name='kerchief', folds=.02, pattern=None, dotr=.045):   # tied around the head
    headinit(b); f, k = hy(b, front), hy(b, front) - (front - back); y = LINE(f, k); base = headring(b, y, off); rows = dome(base, b.top + high + off, 18, 2.0); P, F = refine(*loft(rows), 2); N = normals(P, F); t = np.arctan2(P[:, 0], P[:, 2] - b.hz); h = (P[:, 1] - y(t)) / (b.top - f); fo = fbm(np.stack([np.sin(t) * 2, h * 3.0, np.cos(t) * 2], 1), 1.6, 5); P = P + N * (folds * fo + .012 * np.cos(np.clip(h, 0, .3) * 60) * smooth(.3, .0, h))[:, None]; c = shade(P, color, .06, 5, 3, 1 + .5 * np.clip(fo, -.4, .2))
    if dots: g = np.stack([t * .78 / .19, (P[:, 1]) / .17], 1); g[:, 0] += .5 * (np.floor(g[:, 1]) % 2); d = np.hypot(*((g - np.floor(g) - .5) * [.19, .17]).T); c[:, :3] = mix(c[:, :3], lin(dots)[None], smooth(dotr, dotr - .010, d)[:, None])
    if pattern: c[:, :3] = pattern(P, t, h, c[:, :3])
    m = fabric(name, .72, .3, 90, .15); mesh(name, G(b, P), F, dict(col=c), m)
    if knot: z = headring(b, y, off + .05)[48]; ball(b, z, .10, plain('knot', color, .75, sheen=.3)[0], sq=(1.25, .9, .8))
def glasses(b, color='#2b3b45', shape='round', w=.215, h=.185, r=.016, metal=.0, z=.115, y=-.015, tint=None, half=False, chain=None):
    headinit(b); m = plain('frame', color, .28, metal, .5)[0]; E = [(e - b.C0) @ b.R for e in b.eyes]; R = b.er[0]; zf = max(E[0][2], E[1][2]) + R + z; a = np.linspace(0, TAU, 49); p = {'round': 2.0, 'soft': 2.8, 'square': 4.5, 'cat': 3.0, 'pilot': 2.4}[shape]; mid = (E[0] + E[1]) / 2; edge = []
    for e, sd in zip(E, (1, -1)):
        c = np.array([e[0] * 1.03, e[1] + y, zf]); co, si = np.cos(a), np.sin(a); x = np.sign(co) * np.abs(co) ** (2 / p) * w; v = np.sign(si) * np.abs(si) ** (2 / p) * h
        if shape == 'cat': v = v + .055 * np.clip(co, 0, 1) ** 2 * (si > -.2)
        if shape == 'pilot': v = v - .03 * np.clip(-co, 0, 1); x = x * (1 + .10 * si)
        if half: v = np.where(v > .3 * h, .3 * h, v)
        q = np.stack([c[0] + sd * x, c[1] + v, c[2] - .16 * (np.abs(sd * x + c[0]) / .5) ** 2 * .9 + .03], 1); tube(b, q, r, m); edge.append((c, sd)); f = [[i, (i + 1) % 48, 48, 48] for i in range(48)]; P = np.concatenate([q[:48], q[:48].mean(0)[None]]); g = bpy.data.materials.new('lens'); g.use_nodes = True; t = g.node_tree; t.nodes.remove(t.nodes['Principled BSDF']); mx = node(t, 'MixShader'); tr = node(t, 'BsdfTransparent'); gl = node(t, 'BsdfGlossy'); gl.inputs['Roughness'].default_value = .03; tr.inputs['Color'].default_value = (*(lin(tint) if tint else (.96, .98, .98)), 1); mx.inputs[0].default_value = .05; link(t, tr.outputs[0], mx.inputs[1]); link(t, gl.outputs[0], mx.inputs[2]); link(t, mx.outputs[0], t.nodes['Material Output'].inputs['Surface']); mesh('lens', G(b, P), f, None, g)
        x1 = c[0] + sd * w * .98; ear = np.array([sd * (np.interp(.5, [0, 1], [.70, .78])), E[0][1] + .06, E[0][2] - .72]); tube(b, [np.array([x1, c[1] + .06, q[0][2]]), np.array([sd * .64, c[1] + .07, zf - .28]), mix(np.array([sd * .64, c[1] + .07, zf - .28]), ear, .5) + [sd * .01, 0, 0], ear], r * .95, m)
    x = abs(E[0][0]) * 1.03 - w; tube(b, [np.array([s * x, mid[1] + y + .035 + .03 * (1 - s * s), zf + .02]) for s in np.linspace(-1, 1, 9)], r * .95, m)
def headphones(b, color='#2a2f34', pad='#1a1a1c', accent='#c8503c'):                         # resting around the neck
    m = plain('phones', color, .4, coat=.4)[0]; k = plain('pad', pad, .8)[0]; R = neck(b, lambda a: np.interp(np.abs(a), [0, 1.2, 3.15], [6.02, 6.12, 6.34]), .16, 128); i = np.arange(20, 109); tube(b, R[i], .035, m, False); tube(b, R[i] + [0, .035, 0], .02, plain('acc', accent, .5)[0], False)
    for j in (18, 110): c = R[j] + [0, -.03, .05]; a = nrm(R[j] - R.mean(0)) * [1, 0, 1]; a = nrm(a + [0, -.1, .3]); ring(b, c, a, .15, .06, pad, .8); ring(b, c + a * .07, a, .10, .055, color, .4); ball(b, c + a * .09, .11, m, False, (1, 1, .6))
def earring(b, color='#e0b050', r=.035, kind='ball', drop=.07):
    m = plain('ear', color, .15 if kind != 'pearl' else .22, 1 if kind != 'pearl' else 0, .8)[0]
    for sd in (1, -1):
        k = np.where((b.n0[:, 0] * sd > .66) & (b.n0[:, 1] < 7.22) & (b.n0[:, 1] > 6.95) & (b.n0[:, 2] < .95))[0]; i = k[np.argmin(b.n0[k][:, 1] - .2 * np.abs(b.n0[k][:, 0]))]; c = b.P[i] + b.N[i] * .01 + np.array([sd * .02, -drop * .4, .02])
        if kind == 'hoop': a = np.linspace(0, TAU, 24); tube(b, [c + [sd * .01, -r - r * math.cos(x), r * math.sin(x)] for x in a], r * .14, m, False)
        else: ball(b, c + [0, -drop * .3, 0], r, m, False)
def beads(b, y=6.0, off=.05, r=.035, color='#f3ece0', n=46, pearl=True, sag=.10, half=True):
    R = neck(b, lambda a: y + np.interp(np.abs(a), [0, 1.6, 3.15], [-sag, .10, .24]), off + r * .6, 256); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([R, R[:1]]), axis=0), axis=1))]); m = plain('bead', color, .22 if pearl else .4, 0, .7)[0]; Q = np.concatenate([R, R[:1]])
    for s in np.arange(0, L[-1], r * 2.05): p = np.array([np.interp(s, L, Q[:, z]) for z in range(3)]);  p[2] > R[:, 2].mean() - .1 and ball(b, p, r, m, False, n=12)
def placket(b, layer, color, w=.16, top=5.9, low=4.4, x=0, gap=.025, mat=None, buttons=None, n=4, r=.035, metal=0): strap(b, layer, [(x, y, 1.0) for y in np.linspace(top, low, 6)], w, color, mat, gap, 'placket'); [button(b, layer, x, y, r, buttons, metal, gap + .03) for y in np.linspace(top - .10, low, n)] if buttons else None
def button(b, layer, x, y, r, color, metal=0, gap=.0): P, n0, N = b.layers[layer]; k = n0[:, 2] > .2; i = np.where(k)[0][np.argmin(np.hypot(n0[k][:, 0] - x, n0[k][:, 1] - y))]; ring(b, P[i] + N[i] * (.02 + gap), N[i], r * .75, r * .32, color, .35); ball(b, P[i] + N[i] * (.012 + gap), r * .8, plain('btn', color, .35, metal, .3)[0], False, (1, 1, .4), 12)

def hood(b, color, big=.17, mat=None, y=6.18, low=5.98, seed=5, name='hood', lining=None, inner=0):    # a hood lying on the back and the shoulders
    def off(k): return lambda a: inner + big * k * np.interp(np.abs(a), [0, .5, 1.2, 2.2, 3.15], [.35, .55, .95, 1.5, 1.8])
    L = lambda e: (lambda a: np.interp(np.abs(a), [0, .6, 1.5, 3.15], [low, low + .06, y, y + .10]) + e); m = mat or fabric(name); collar(b, [(L(-.10), off(.35), 0), (L(-.05), off(.95), 0), (L(.02), off(1.35), 0), (L(.10), off(1.45), .02), (L(.17), off(1.15), .04), (L(.17), off(.75), .035), (L(.10), off(.5), 0), (L(.0), off(.3), 0)], color, m, wob=.05, seed=seed, name=name)
def stripes(a, c, f=26, axis=1, w=0.0): return lambda P, q: np.where((np.sin(P[:, axis] * f) > w)[:, None], lin(a)[None] * (q / np.maximum(q.mean(0), 1e-4)).mean(1, keepdims=True), lin(c)[None] * (q / np.maximum(q.mean(0), 1e-4)).mean(1, keepdims=True))

def band(b, color, front, back, off=.05, h=.3, dots='#f4eddc', dotr=.04, name='headband', knot=True):   # a folded cloth around the head
    headinit(b); f, k = hy(b, front), hy(b, front) - (front - back); y = LINE(f, k); q = lambda e, o: headring(b, lambda a: y(a) + e, off + o); P, F = refine(*loft([q(0, -.02), q(-.012, .02), q(.02, .04), q(h * .33, .055), q(h * .5, .045), q(h * .7, .055), q(h - .02, .035), q(h, .01), q(h - .02, -.02)]), 2); N = normals(P, F); t = np.arctan2(P[:, 0], P[:, 2] - b.hz); P = P + N * (.016 * fbm(np.stack([np.sin(t) * 1.2, P[:, 1] * 4, np.cos(t) * 1.2], 1), 2.2, 4))[:, None]; c = shade(P, color, .06, 5, 3)
    if dots: g = np.stack([t * .78 / .16, P[:, 1] / .13], 1); g[:, 0] += .5 * (np.floor(g[:, 1]) % 2); d = np.hypot(*((g - np.floor(g) - .5) * [.16, .13]).T); c[:, :3] = mix(c[:, :3], lin(dots)[None], smooth(dotr * .8, dotr * .8 - .010, d)[:, None])
    mesh(name, G(b, P), F, dict(col=c), fabric(name, .72, .3, 90, .15))
    if knot: z = q(h * .5, .06)[48]; ball(b, z, .10, plain('knot', color, .75, sheen=.3)[0], sq=(1.25, .9, .8))

# ---- whole outfits
def plaid(a, c, d, f=17): return lambda P, q: (lambda u, v, s: (mix(mix(np.repeat(lin(a)[None], len(P), 0), lin(c)[None], (.55 * u)[:, None]), lin(c)[None], (.55 * v)[:, None]) * (1 - .0) + 0) * s[:, None] * np.where((np.abs(np.sin(P[:, 0] * f * .5 + .5)) < .09) | (np.abs(np.sin(P[:, 1] * f * .5 + .4)) < .09), 0, 1)[:, None] + lin(d)[None] * np.where((np.abs(np.sin(P[:, 0] * f * .5 + .5)) < .09) | (np.abs(np.sin(P[:, 1] * f * .5 + .4)) < .09), 1, 0)[:, None] * s[:, None])((np.sin(P[:, 0] * f) > 0) * 1.0, (np.sin(P[:, 1] * f) > 0) * 1.0, (q / np.maximum(q.mean(0), 1e-4)).mean(1))
def yoke(base, a, c, top=6.0):                                                     # the round pattern of an Icelandic sweater
    def f(P, q):
        s = (q / np.maximum(q.mean(0), 1e-4)).mean(1, keepdims=True); d = (top + .22 * np.clip(-(P[:, 2] - .3), 0, 1)) - P[:, 1] + .30 * np.maximum(np.abs(P[:, 0]) - .45, 0); t = np.arctan2(P[:, 0], P[:, 2] - .25); z = np.abs(((t * 16 / TAU * 2) % 2) - 1); o = np.repeat(lin(base)[None], len(P), 0)
        for lo, hi, col, w in ((.10, .15, a, 0), (.19, .42, c, .16), (.27, .48, a, .13), (.52, .57, c, 0), (.61, .80, a, -.12), (.86, .90, c, 0)): m = (d > lo + w * z) & (d < hi + w * z - (.10 if w else 0)); o[m] = lin(col)
        return o * s
    return f
CL = dict(wool=lambda: fabric('wool', .92, .6, 45, .4), cotton=lambda: fabric('cotton', .82, .3, 110, .18), denim=lambda: fabric('denim', .85, .25, 140, .35), oil=lambda: fabric('oil', .42, .1, 30, .06, coat=.25), suit=lambda: fabric('suit', .72, .35, 110, .14), shell=lambda: fabric('shell', .62, .2, 80, .12), leather=lambda: fabric('leather', .45, .1, 40, .25, coat=.15))
def sweater(b, color, neckl='roll', ribs=58, pattern=None, trim=None, high=6.44, off=.08): cloth(b, CREW, off, name='sweater', col=color, ribs=ribs, folds=.03, mat=CL['wool'](), pattern=pattern); (rollneck(b, trim or color, high=high, mat=CL['wool']()) if neckl == 'roll' else crew(b, trim or color, h=.10, w=.05, mat=CL['wool']()))
def tee(b, color, trim=None, pattern=None): cloth(b, CREW, .045, name='tee', col=color, folds=.012, pattern=pattern, mat=CL['cotton']()); crew(b, trim or color, h=.07, w=.028, ribs=0, mat=CL['cotton']())
def shirt(b, color, pattern=None, open_=.42, buttons='#e8e2d6', cpat=None, high=6.40, spread=.55, under=None, leaf=.29):
    if under: tee(b, under)
    L = (lambda t: CREW(t) + .02); cloth(b, L, .065, name='shirt', col=color, folds=.022, pattern=pattern, mat=CL['cotton'](), cutx=V_(5.35, .16, 6.0) if open_ > .3 else None); shirtcollar(b, color, open_=open_, high=high, spread=spread, leaf=leaf, pattern=cpat); placket(b, 'shirt', color, .15, 5.38 if open_ > .3 else 5.9, gap=.014, mat=CL['cotton'](), buttons=buttons, n=3, r=.03)
def jacket(b, color, low=4.6, wide=.40, w=.30, mat='suit', off=.125, lapel=True, notch=True): cloth(b, lambda t: CREW(t) + .02, off, name='jacket', col=color, folds=.028, cutx=V_(low, wide), mat=CL[mat]()); lapels(b, 'jacket', color, low, wide, w=w, notch=notch, mat=CL[mat]()) if lapel else None
def coat(b, color, mat='oil', hoodc=None, big=.15, inner=None, closed=False, zipc=None, buttons=None, low=5.0, wide=.24):
    cloth(b, lambda t: CREW(t) + .03, .125, name='coat', col=color, folds=.028, cutx=None if closed else V_(low, wide, 6.1), mat=CL[mat]()); hood(b, hoodc or color, big, CL[mat](), inner=(.12 if getattr(b, 'rolled', 0) else 0) if inner is None else inner)
    if zipc: placket(b, 'coat', zipc, .12, 5.75 if closed else low + .02, gap=.02, mat=CL[mat](), buttons=buttons, n=3, r=.045)
def highcollar(b, color, mat='suit', w=.10, high=6.42, flare=.05, name='highcollar'):          # a turned-up coat collar, open in front
    n = 96; o = .55; s = np.linspace(-1, 1, n); t = math.pi + s * (math.pi - o); rows = []
    for y, f in ((5.98, .9), (6.10, 1.15), (6.26, 1.25), (high, 1.55), (high + .02, 1.9), (high - .02, 2.1), (6.22, 2.1), (6.05, 2.2), (5.95, 2.0)):
        q = np.abs(s) ** 3; ring_ = neck(b, lambda a, y=y: np.interp(np.mod(a, TAU), t, y - .10 * q), lambda a, f=f: np.interp(np.mod(a, TAU), t, w * f + flare * q * (y - 5.9)), 256, 1.5); u = np.mod(t, TAU) / TAU * 256; i = np.floor(u).astype(int); g = (u - i)[:, None]; rows.append(ring_[i % 256] * (1 - g) + ring_[(i + 1) % 256] * g)
    P, F = refine(*loft(rows, False), 2); ob = mesh(name, P, F, dict(col=shade(P, color, .06)), CL[mat]()); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .03
def straps(b, layer, color, mat='denim', bib=5.35):                                    # overalls
    for sd in (1, -1): strap(b, layer, [(sd * .62, 6.12, .15), (sd * .60, 6.05, .45), (sd * .52, 5.85, .8), (sd * .44, 5.6, 1.0), (sd * .40, 5.3, 1.1), (sd * .38, 5.0, 1.1)], .17, color, CL[mat](), .04); button(b, layer, sd * .40, bib + .02, .055, '#c9a24a', 1, .06)
    P, n0, N = b.layers[layer]; k = (n0[:, 2] > .3) & (np.abs(n0[:, 0]) < .62) & (n0[:, 1] < bib + .1); ix = np.where(k)[0]; tree = cKDTree(n0[ix][:, :2]); rows = []
    for y in np.linspace(bib, 3.9, 24): r = []; [r.append((lambda d, i: P[ix[i]].mean(0) + nrm(N[ix[i]].mean(0)) * .045)(*tree.query([x, y], 5))) for x in np.linspace(-.56, .56, 24)]; rows.append(r)
    Q, F = refine(*loft(np.array(rows), False), 1); ob = mesh('bib', Q, F, dict(col=shade(Q, color, .08)), CL[mat]()); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .02
def ballcap(b, color, visor=None, front=8.02, back=7.62, off=.05, high=.10, logo=None, visorlen=.62, back_=False):
    headinit(b); f, k = hy(b, front), hy(b, front) - (front - back); y = LINE(f, k); base = headring(b, y, off); P, F = refine(*loft(dome(base, b.top + high, 16, 2.25)), 2); N = normals(P, F); t = np.arctan2(P[:, 0], P[:, 2] - b.hz); se = np.exp(-(np.sin(t * 3) / .06) ** 2); P = P + N * (-.006 * se + .008 * fbm(P, 2.5, 3))[:, None]; m = CL['cotton'](); mesh('ballcap', G(b, P), F, dict(col=shade(P, color, .05, 6, 3, 1 - .25 * se)), m); ball(b, [0, b.top + high + .005, b.hz], .045, plain('btn', color, .8)[0], sq=(1, .5, 1))
    n = 41; a = np.linspace(-1.0, 1.0, n) + (math.pi if back_ else 0); s = np.mod(a, TAU) / TAU * 96; i = np.floor(s).astype(int); g = (s - i)[:, None]; e = headring(b, lambda q: y(q) + .03, off + .01); E_ = e[i % 96] * (1 - g) + e[(i + 1) % 96] * g; rr = []; q = np.linspace(-1, 1, n); sg = -1 if back_ else 1
    for v in np.linspace(0, 1, 9): rr.append(E_ + np.stack([np.sin(a) * v * .06, -.10 * v ** 1.2 - .10 * v * np.abs(q) ** 2.2 + .015 * v, sg * visorlen * v * np.abs(np.cos(q * math.pi / 2)) ** .45], 1))
    P, F = refine(*loft(rr, False), 2); ob = mesh('visor', G(b, P), F, dict(col=shade(P, visor or color, .05)), m); q = ob.modifiers.new('t', 'SOLIDIFY'); q.thickness = .022
    if logo: c = headring(b, lambda q: y(q) + .24, off + .03)[0]; anchor(b, c + [0, .0, -.0], .12, logo)
def flatcap(b, color, front=7.98, back=7.60, off=.06, pattern=None, high=.10):                      # a tweed cap
    headinit(b); f, k = hy(b, front), hy(b, front) - (front - back); y = LINE(f, k); base = headring(b, y, off); rows = dome(base, b.top + high, 18, 2.6); R = []
    for j, r in enumerate(rows): v = j / (len(rows) - 1); q = r.copy(); fr = smooth(.0, 1.0, q[:, 2] - b.hz); q[:, 2] += .30 * fr * np.sin(min(1, v * 1.25) * math.pi) ** .8 * (1 - v * .5); q[:, [0]] = b.HL[:, 0].mean() + (q[:, [0]] - b.HL[:, 0].mean()) * (1 + .10 * math.sin(v * math.pi)); q[:, 1] -= .16 * fr * v; R.append(q)
    P, F = refine(*loft(R), 2); N = normals(P, F); P = P + N * (.02 * fbm(P, 2.2, 4))[:, None]; m = fabric('tweed', .92, .5, 60, .4); mesh('flatcap', G(b, P), F, dict(col=shade(P, color, .16, 22, 4, None, pattern)), m); n = 41; a = np.linspace(-.95, .95, n); s = np.mod(a, TAU) / TAU * 96; i = np.floor(s).astype(int); g = (s - i)[:, None]; e = headring(b, lambda q: y(q) + .01, off + .0); E_ = e[i % 96] * (1 - g) + e[(i + 1) % 96] * g; rr = []
    for v in np.linspace(0, 1, 7): rr.append(E_ + np.stack([np.sin(a) * v * .05, np.full(n, -.12 * v), .40 * v * np.abs(np.cos(np.linspace(-1, 1, n) * math.pi / 2)) ** .5], 1))
    P, F = refine(*loft(rr, False), 2); ob = mesh('visor', G(b, P), F, dict(col=shade(P, color, .16, 22, 4, None, pattern)), m); q = ob.modifiers.new('t', 'SOLIDIFY'); q.thickness = .035
def souwester(b, color, front=8.0, back=7.55, high=.10): brim(b, color, color, front, back, .06, .40, high, .02, .16, False, False, 'souwester')
def epaulettes(b, layer, color='#1d2c38', gold='#d9a63a', n=3):
    for sd in (1, -1):
        P = [(sd * .62, 6.12, .22), (sd * .85, 5.96, .22), (sd * 1.10, 5.80, .22), (sd * 1.32, 5.64, .22)]; strap(b, layer, P, .24, color, CL['suit'](), .05)
        for k in range(n): u = .93 - k * .13; p0 = np.array(P[-2]) * (1 - u) + np.array(P[-1]) * u; strap(b, layer, [p0 + np.array([-sd * .025, .016, 0]), p0, p0 + np.array([sd * .025, -.016, 0])], .245, gold, plain('gold', gold, .35, .8)[0], .072, thick=.01)
def tie(b, color, layer='shirt', pattern=None): strap(b, layer, [(0, 5.98, .9), (0, 5.7, 1.0), (0, 5.3, 1.1), (0, 4.8, 1.1), (0, 4.4, 1.1)], .20, color, fabric('silk', .45, .4, 120, .06), .05, 'tie'); p = b.at((0, 6.0, .84)); ball(b, p + b.BR @ np.array([0, 0, .09]), .095, plain('knot', color, .5, sheen=.4)[0], False, (1.05, .95, .6))
def necklace(b, color='#b08a5a', bead='#f0e6d2', y=5.95): beads(b, y, .04, .022, color, pearl=False, sag=.18); p = neck(b, lambda a: y - .30 + 0 * a, .07, 128)[0]; ball(b, p, .05, plain('shell', bead, .3)[0], False, (1, 1.4, .5))
