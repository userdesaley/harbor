# Hair made of strands: each one grows from its root, follows a comb, falls, and never enters the head.
from core import *

def strands(name, P, radius, col, mat):                                           # P: strands x points x 3
    n, k = P.shape[:2]; hc = bpy.data.hair_curves.new(name); hc.add_curves([k] * n); hc.position_data.foreach_set('vector', B(P).ravel().astype(np.float32))
    a = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(radius, np.float32).ravel())
    c = hc.attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([col, np.ones((*col.shape[:2], 1))], -1).astype(np.float32).ravel())
    ob = bpy.data.objects.new(name, hc); bpy.context.scene.collection.objects.link(ob); hc.materials.append(mat); return ob
def hair_mat(rough=.34, radial=.45, name='hair', tint=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.remove(t.nodes['Principled BSDF']); h = node(t, 'BsdfHairPrincipled'); h.parametrization = 'COLOR'; a = node(t, 'Attribute'); a.attribute_name = 'col'; link(t, a.outputs['Color'], h.inputs['Color'])
    h.inputs['Roughness'].default_value = rough; h.inputs['Radial Roughness'].default_value = radial; h.inputs['Random Roughness'].default_value = .2; link(t, h.outputs[0], t.nodes['Material Output'].inputs['Surface']); return m
def tones(r, n, k, color, grey=0, greycolor='#cfcdc6', vary=.22, tip=None, light=None, lightmix=0):   # colour of every point
    c = np.repeat(lin(color)[None], n, 0) * np.exp(r.normal(0, vary, (n, 1)))
    if light: q = r.random(n) < lightmix; c[q] = lin(light) * np.exp(r.normal(0, vary * .6, (q.sum(), 1)))
    q = r.random(n) < grey; c[q] = lin(greycolor) * np.exp(r.normal(0, .10, (q.sum(), 1))); C = np.repeat(c[:, None], k, 1); t = np.linspace(0, 1, k)[None, :, None]
    if tip is not None: C = mix(C, lin(tip)[None, None], .55 * t ** 1.5)
    return np.clip(C * (.72 + .28 * smooth(0, .3, t)), .001, .9)

def grow(b, P, N, n0, length, comb, steps=36, stiff=.72, fall=.10, lift=.25, layer=.05, jitter=.10, cut=None, target=None, reach=.05, cloth=0, follow=1.0, base=.004, keep=None):
    # comb(n0, t, p) gives the wanted direction in the face's own axes; fall is the weight; layer how thick the hair lies; cut a height where it ends; target a point it runs to
    n = len(P); r = b.r; L = np.broadcast_to(length, n).astype(float) * np.exp(r.normal(0, .07, n)); st = (L / steps)[:, None]; lay = r.random(n)[:, None] ** .8 * layer + base; R = b.R; tow = lambda v: v @ R.T
    d0 = tow(comb(n0, 0, P)); d0 = d0 - (d0 * N).sum(1, keepdims=True) * N; d = nrm(nrm(d0) * (1 - lift) + N * lift + r.normal(0, jitter, (n, 3))); out = np.empty((n, steps + 1, 3)); out[:, 0] = P - N * .004; p = P.copy(); alive = np.ones(n, bool); last = np.full(n, steps); wild = r.normal(0, 1, (n, 3)) * jitter
    for i in range(1, steps + 1):
        t = i / steps; w = tow(comb(n0, t, p)); w = nrm(w); g = np.array([0, -1, 0]) * fall * (.35 + t)
        if target is not None: w = nrm(target - p)
        d = nrm(d * stiff + w * (1 - stiff) * follow + g + wild * .22 + r.normal(0, jitter * .25, (n, 3))); q = p + d * st; h, nn, ix = b.near(q); off = lay[:, 0] * smooth(0, .12, t + .02) + cloth * smooth(6.35, 6.05, b.n0[ix][:, 1]); m = (h < off) & (h > -.35); q[m] += nn[m] * (off - h)[m][:, None]; v = q - p; d = nrm(mix(d, nrm(v), .6))
        if cut is not None: dead = alive & (q[:, 1] < cut + lay[:, 0] * .4 + wild[:, 0] * .25); last[dead] = i - 1; alive &= ~dead
        if target is not None: dead = alive & (np.linalg.norm(q - target, axis=1) < reach); last[dead] = i; alive &= ~dead
        if keep is not None: dead = alive & ~keep(q); last[dead] = i - 1; alive &= ~dead
        p = np.where(alive[:, None] | (last == i)[:, None], q, p); out[:, i] = p
    ok = last > 1; return out[ok], last[ok], ok
def fit(out, last, k):                                                            # every strand to k points over its living part
    n = len(out); t = np.linspace(0, 1, k)[None] * last[:, None]; i = np.minimum(np.floor(t).astype(int), out.shape[1] - 2); f = (t - i)[..., None]; a = np.arange(n)[:, None]; return out[a, i] * (1 - f) + out[a, i + 1] * f
def clump(r, P, count, tight=.6, start=.15, power=1.2, twist=0):                    # locks: strands lean towards the middle of their lock
    n, k = P.shape[:2]; c = r.choice(n, min(count, n), replace=False); _, i = cKDTree(P[c, 0]).query(P[:, 0]); G = P[c][i]; t = np.linspace(0, 1, k)[None, :, None]; w = tight * smooth(start, 1, t) ** power * (.6 + .4 * r.random((n, 1, 1))); o = P - G; return G + o * (1 - w), i
def curl(r, P, radius, turns, ident=None, start=.1, spread=.6):                        # a spring around each strand; strands of one lock share the phase
    n, k = P.shape[:2]; T = nrm(np.gradient(P, axis=1)); up = np.where(np.abs(T[..., 1:2]) > .9, [1.0, 0, 0], [0, 1.0, 0]); a = nrm(np.cross(T, up)); c = np.cross(T, a); t = np.linspace(0, 1, k)[None]; ph = (r.random(ident.max() + 1)[ident] if ident is not None else r.random(n)) * 2 * math.pi + r.normal(0, spread, n); tr = np.broadcast_to(turns, n) * np.exp(r.normal(0, .12, n)); sg = np.where((ident if ident is not None else np.arange(n)) % 2, 1, -1)
    w = (ph[:, None] + sg[:, None] * t * tr[:, None] * 2 * math.pi); q = np.broadcast_to(radius, n)[:, None] * smooth(0, start + 1e-6, t); return P + (np.cos(w) * q)[..., None] * a + (np.sin(w) * q)[..., None] * c
def width(n, k, w, tip=.25, r=None):
    t = np.linspace(0, 1, k)[None]; return w * (1 - (1 - tip) * t ** 1.6) * (np.exp(r.normal(0, .2, (n, 1))) if r is not None else np.ones((n, 1)))

# ---- brows, lashes, beards
def brows(b, color, count=420, thick=1.0, length=.085, raise_=0, grey=0, arch=0, w=.0036, long=1.0, wild=.18):
    for sd in (1, -1):
        n0 = b.n0; x = n0[:, 0] * sd; c = np.interp(x, [.10, .18, .30, .42, .54], [7.70, 7.735, 7.765 + arch * .5, 7.755 + arch, 7.68 + arch * .4]) + raise_; h = np.interp(x, [.08, .12, .2, .36, .5, .56], [0, .036, .040, .032, .016, .004]) * thick
        m = np.exp(-((n0[:, 1] - c) / np.maximum(h, 1e-3)) ** 4) * (x > .085) * (x < .56) * (n0[:, 2] > .9); m = np.where(h > .004, m, 0)
        if m.sum() < 1: continue
        P, N, q = b.roots(m, int(count * thick ** .5)); X = q[:, 0] * sd; dy = np.interp(X, [.1, .16, .3, .45, .55], [1.5, .75, .12, -.35, -.6]) - (q[:, 1] - np.interp(X, [.10, .18, .30, .42, .54], [7.70, 7.735, 7.765, 7.755, 7.68]) - raise_) * 9
        D_ = np.stack([np.full(len(q), sd), dy, np.zeros(len(q)) - .1], 1); out, last, ok = grow(b, P, N, q, length * long * np.interp(X, [.1, .2, .45, .55], [.8, 1, .9, .6]), lambda a, t, p: D_, steps=8, stiff=.75, fall=.03, lift=.30, layer=.02, jitter=wild, base=.006); S = fit(out, last, 6); strands('brow', S, width(len(S), 6, w, .2, b.r), tones(b.r, len(S), 6, color, grey), hair_mat(.5))
def lashes(b, color='#1c1512', long=1.0, count=110, lower=.45, w=.0030):
    V = b.V
    for k, sd in (('l', 0), ('r', 1)):
        c = b.eyes[sd]
        for j, up in ((2, 1), (1, -1)):
            f = mh.FACES[mh.GROUP == f'helper-{k}-eyelashes-{j}']; i = np.unique(f); q = V[i]; d = np.linalg.norm(q - c, axis=1); x = q[:, 0]; o = np.argsort(x); near = d < np.interp(x, x[o], np.convolve(np.pad(d[o], 6, 'edge'), np.ones(13) / 13, 'valid')); a, e = q[near], q[~near]; a = a[np.argsort(a[:, 0])]; e = e[np.argsort(e[:, 0])]; m = int(count * (1 if up > 0 else .7)); t = np.sort(b.r.random(m)) * (.94) + .03
            f1 = lambda A, t: np.stack([np.interp(t, np.linspace(0, 1, len(A)), A[:, z]) for z in range(3)], 1); s, z = f1(a, t), f1(e, t); v = z - s; L = np.linalg.norm(v, axis=1, keepdims=True); v = nrm(v + b.r.normal(0, .12, v.shape) * L); L = L * long * (1 if up > 0 else lower) * np.exp(b.r.normal(0, .15, L.shape)); T = np.linspace(0, 1, 6)[None, :, None]; bend = np.array([0, up * .30, 0]) * L[:, None] * T ** 2; S = s[:, None] + v[:, None] * L[:, None] * T + bend
            strands('lash', S, width(m, 6, w * (1 if up > 0 else .7), .15), np.broadcast_to(lin(color), (m, 6, 3)), hair_mat(.5))
def beard(b, color, count=9000, length=.42, grey=0, mask=None, w=.0052, curl_=.012, down=1.0, out_=.35, greycolor='#d8d5cd', locks=260, tight=.5, taper=None, mous=True):
    n0 = b.n0; m = b.beard_mask() if mask is None else mask; P, N, q = b.roots(m, count); x, y = np.abs(q[:, 0]), q[:, 1]; L = length * np.interp(y, [6.2, 6.45, 6.7, 7.0, 7.4], [.75, 1.0, .95, .62, .32]) * np.interp(x, [0, .3, .6, .75], [1.1, 1, .7, .45]); lip = np.exp(-((y - 7.02) / .06) ** 2) * (x < .34); L = np.where(lip > .4, np.minimum(length * .42, .15), L)
    def comb(a, t, p):
        d = np.stack([np.sign(a[:, 0]) * np.interp(x, [0, .15, .4, .7], [.05, .35, .25, .05]), np.full(len(a), -down), np.interp(x, [0, .4, .7], [.55, .45, .30]) * out_ * 2 * (1 - t)], 1); d[lip > .4] = np.stack([np.sign(a[:, 0]) * (.6 + x * 2), np.full(len(a), -.75), np.full(len(a), .25)], 1)[lip > .4]; return d
    o, last, ok = grow(b, P, N, q, L, comb, steps=20, stiff=.70, fall=.05, lift=.45, layer=.05, jitter=.16, base=.01); S = fit(o, last, 12); S, i = clump(b.r, S, locks, tight, .1, 1); S = curl(b.r, S, curl_, 1.6 + 2.2 * b.r.random(len(S)), i, .25, .5); strands('beard', S, width(len(S), 12, w, .3, b.r), tones(b.r, len(S), 12, color, grey, greycolor), hair_mat(.42, .55)); return S
def moustache(b, color, count=2600, length=.34, grey=0, w=.0055, handle=.0, thick=1.0):   # handle turns the ends up
    n0 = b.n0; x, y = np.abs(n0[:, 0]), n0[:, 1]; m = smooth(.36, .28, x) * np.exp(-((y - np.interp(x, [0, .1, .3], [7.02, 7.035, 6.985])) / (.045 * thick)) ** 4) * (n0[:, 2] > 1.2) * (1 - b.lip_mask(.01)); P, N, q = b.roots(m, count); X = np.abs(q[:, 0]); L = length * np.interp(X, [0, .1, .3], [1.0, 1, .8]); sg = np.where(np.abs(q[:, 0]) < .012, np.sign(b.r.random(len(q)) - .5), np.sign(q[:, 0]))
    def comb(a, t, p): return np.stack([sg * (.85 + .4 * t), np.full(len(a), -.85 * (1 - t) + handle * 2.6 * t * t - .15), .35 - .5 * t * np.ones(len(a))], 1)
    o, last, ok = grow(b, P, N, q, L, comb, steps=20, stiff=.62, fall=.02, lift=.45, layer=.05, jitter=.09, base=.02); S = fit(o, last, 12); S, i = clump(b.r, S, 90, .55, .1); strands('moustache', S, width(len(S), 12, w, .25, b.r), tones(b.r, len(S), 12, color, grey, '#d8d5cd'), hair_mat(.40, .5))

# ---- the hair of the head
CROWN = np.array([.04, 8.50, .02])
def short(b, color, count=15000, length=.34, grey=0, recede=0, sweep=.6, up=.35, w=.0048, locks=500, sides=.45, tight=.45, wave=0, front=1.0, clear=None, top=1.0, fall=.03, mess=.12, light=None, lightmix=0):
    m = b.scalp_mask(recede);
    if clear is not None: m = m * clear(b.n0)
    P, N, q = b.roots(m, count); y = q[:, 1]; L = length * mix(sides, top, smooth(7.65, 8.2, y)); fr = smooth(.35, 1.2, q[:, 2]) * smooth(7.7, 8.1, y)
    def comb(a, t, p): v = a - CROWN; v[:, 1] -= .15; d = nrm(v); d[:, 1] -= .25; g = np.stack([np.full(len(a), sweep), np.full(len(a), .15 - .5 * t), np.full(len(a), .75 * front)], 1); return mix(d, nrm(g), (fr * .8)[:, None])
    o, last, ok = grow(b, P, N, q, L, comb, steps=20, stiff=.66, fall=fall, lift=up * 1.0, layer=.05 + .07 * up, jitter=mess); S = fit(o, last, 12); S, i = clump(b.r, S, locks, tight, .1, 1)
    if wave: S = curl(b.r, S, wave, 1.3, i, .3, .4)
    strands('short', S, width(len(S), 12, w, .3, b.r), tones(b.r, len(S), 12, color, grey, light=light, lightmix=lightmix), hair_mat()); return S
def curls(b, color, count=9000, length=.75, grey=0, w=.0055, radius=.045, turns=5, locks=420, out_=.8, fall=.07, recede=0, clear=None, sideways=0, cut=None, vary=.22, light=None, lightmix=0, tight=.75, back=.2):
    m = b.scalp_mask(recede);
    if clear is not None: m = m * clear(b.n0)
    P, N, q = b.roots(m, count); L = length * np.interp(q[:, 1], [6.9, 7.5, 8.2], [.55, .8, 1.0]); c0 = np.array([0, 7.9, .45])
    def comb(a, t, p): d = nrm(a - c0); d = d * [1.0, 1.0, .8]; d[:, 2] -= back * smooth(.6, 1.2, a[:, 2]); d[:, 0] += sideways * np.sign(a[:, 0]); return d
    if cut is not None: cut = b.at((0, cut, .0))[1]
    o, last, ok = grow(b, P, N, q, L, comb, steps=40, stiff=.72, fall=fall, lift=out_, layer=.06, jitter=.10, cut=cut, cloth=.12); S = fit(o, last, 44); S, i = clump(b.r, S, locks, tight, .02, .6); S = curl(b.r, S, radius * (.6 + .8 * b.r.random(locks)[i]), turns * np.exp(b.r.normal(0, .2, locks))[i], i, .12, .35); strands('curls', S, width(len(S), 44, w, .4, b.r), tones(b.r, len(S), 44, color, grey, vary=vary, light=light, lightmix=lightmix), hair_mat(.36, .5)); return S
def falling(b, color, count=15000, length=2.0, grey=0, part=.12, cut=None, w=.0050, locks=420, tight=.45, layer=.10, wave=.0, turns=1.5, back=.35, fall=.16, recede=0, clear=None, tuck=0, light=None, lightmix=0, vary=.18, inward=0, vol=.3, cloth=.14, tip=None, rough=.30, jitter=.06, side=.32, flare=.02):   # long or bobbed hair with a parting
    m = b.scalp_mask(recede);
    if clear is not None: m = m * clear(b.n0)
    P, N, q = b.roots(m, count); sd = np.where(q[:, 0] > part + .02 * noise(q, 9, 7), 1.0, -1.0); topw = smooth(7.7, 8.3, q[:, 1])
    def comb(a, t, p):
        k = smooth(.04, side, t); d = np.stack([sd * (.95 * topw + .10), np.full(len(a), -.55 * (1 - topw) - .25), -back * np.ones(len(a)) * (.4 + topw)], 1); e = np.stack([sd * (flare - inward * smooth(.5, 1, t) * 2.0), np.full(len(a), -1.0), -.10 * back * np.ones(len(a))], 1); return mix(d, e, k)
    if cut is not None: cut = b.at((0, cut, .3) if cut < 6.5 else (.0, cut, .0))[1]
    b.c = np.array([0, 7.55, .45]); o, last, ok = grow(b, P, N, q, length, comb, steps=60, stiff=.74, fall=fall, lift=vol, layer=layer, jitter=jitter, cut=cut, cloth=cloth); S = fit(o, last, 30); S, i = clump(b.r, S, locks, tight, .2, 1.1)
    d, j = b.tree.query(S[:, 8:].reshape(-1, 3)); q0 = b.n0[j]; bad = ((np.abs(q0[:, 0]) < .34) & (q0[:, 2] > .70) & (q0[:, 1] < 6.72) & (d < .16)).reshape(len(S), -1).any(1); S, i = S[~bad], i[~bad]   # none may cross the throat
    if wave: S = curl(b.r, S, wave, turns, i, .45, .3)
    strands('falling', S, width(len(S), 30, w, .4, b.r), tones(b.r, len(S), 30, color, grey, vary=vary, light=light, lightmix=lightmix, tip=tip), hair_mat(rough, .42)); return S
def swept(b, color, tie, count=13000, grey=0, w=.0048, layer=.045, clear=None, recede=0, reach=.10, part=None, light=None, lightmix=0, fly=.0, vary=.2, sag=.05, greycolor='#cfcdc6'):   # combed tight to a knot; tie in the neutral face's axes
    m = b.scalp_mask(recede);
    if clear is not None: m = m * clear(b.n0)
    P, N, q = b.roots(m, count)
    if part is not None: k = part(q); P, N, q = P[k], N[k], q[k]
    T = b.at(tie); D0 = nrm(T - P); o, last, ok = grow(b, P, N, q, np.linalg.norm(T - P, axis=1) * 1.75, lambda a, t, p: D0 @ b.R, steps=44, stiff=.55, fall=sag, lift=.16, layer=layer, jitter=.05, target=T + b.r.normal(0, reach * .35, P.shape), reach=reach * .7); S = fit(o, last, 24); S, i = clump(b.r, S, 380, .35, .1)
    strands('swept', S, width(len(S), 24, w, .8, b.r), tones(b.r, len(S), 24, color, grey, greycolor, vary=vary, light=light, lightmix=lightmix), hair_mat(.32, .42)); return T
def tail(b, T, color, count=2600, length=1.3, grey=0, away=(0, .2, -1), spread=.09, w=.0052, fall=.20, wave=.02, turns=2, cloth=.14, locks=120, light=None, lightmix=0, out_=.5, tight=.5, puff=1.0, band='#a93226'):   # a ponytail or a bunch from a tie
    r = b.r; a = nrm(np.array(away, float)) @ b.R.T; u = nrm(np.cross(a, [0, 1, .1])); v = np.cross(a, u); th, rr = r.random(count) * 2 * math.pi, np.sqrt(r.random(count)) * spread * .55; o = u * np.cos(th)[:, None] * rr[:, None] + v * np.sin(th)[:, None] * rr[:, None]; P = T + o; N = nrm(a + o / spread * out_)
    q = np.zeros((count, 3)); S, last, ok = grow(b, P, N, q, length * (.75 + .25 * r.random(count)), lambda n, t, p: (a + o / spread * out_ * puff * (1 - t)) @ b.R, steps=34, stiff=.78, fall=fall, lift=.95, layer=.05, jitter=.07, cloth=cloth); S = fit(S, last, 26); S, i = clump(r, S, locks, tight, .25)
    if wave: S = curl(r, S, wave, turns, i, .3, .5)
    strands('tail', S, width(len(S), 26, w, .35, r), tones(r, len(S), 26, color, grey, light=light, lightmix=lightmix), hair_mat(.32, .42))
    if band: ring(b, T, a, spread * .62, spread * .26, band)
def ring(b, c, axis, R, r, color, rough=.6):
    P, F = [], []; a = nrm(np.array(axis, float)); u = nrm(np.cross(a, [0, 1, .1])); v = np.cross(a, u); A, C = 40, 14
    for i in range(A):
        for j in range(C): t, s = i / A * 2 * math.pi, j / C * 2 * math.pi; q = u * math.cos(t) + v * math.sin(t); P.append(c + q * (R + r * math.cos(s)) + a * r * 1.3 * math.sin(s)); F.append([i * C + j, i * C + (j + 1) % C, (i + 1) % A * C + (j + 1) % C, (i + 1) % A * C + j])
    return mesh('ring', np.array(P), F, None, plain('band', color, rough)[0])
def bun(b, T, color, R=.30, count=3200, grey=0, w=.0055, axis=(0, .5, -1), flat=.75, light=None, lightmix=0, turns=1.6, greycolor='#cfcdc6'):   # wound around the knot
    r = b.r; a = nrm(np.array(axis, float)) @ b.R.T; u = nrm(np.cross(a, [0, 1, .1])); v = np.cross(a, u); c = T + a * R * flat * .55; k = 30; t = np.linspace(0, 1, k)[None]; ph = r.random((count, 1)) * 2 * math.pi; lat = np.arccos(1 - 1.55 * r.random((count, 1))); th = ph + t * turns * 2 * math.pi * .5; la = lat + .35 * np.sin(t * math.pi * 2 + ph * 2) * .5 - .25 * t; s, z = np.sin(la), np.cos(la); rad = R * (1 + .04 * r.normal(0, 1, (count, 1)) + .05 * np.sin(th * 1 + la * 5)); S = c + ((np.cos(th) * s * rad)[..., None] * u + (np.sin(th) * s * rad)[..., None] * v + (z * rad * flat)[..., None] * a); strands('bun', S, width(count, k, w, .6, r), tones(r, count, k, color, grey, greycolor, light=light, lightmix=lightmix), hair_mat(.32, .42))
    P, F = [], []; mesh('core', *lathe([(max(.01, R * .93 * math.sin(x)), max(.01, R * .93 * math.sin(x)), 0, 0, 0) for x in np.linspace(.02, 3.1, 4)], 8), None, None) if False else None
    q = []; f = []; A, C = 32, 16
    for i in range(C + 1):
        for j in range(A): x, y = i / C * math.pi, j / A * 2 * math.pi; q.append(c + (u * math.cos(y) * math.sin(x) + v * math.sin(y) * math.sin(x)) * R * .95 + a * math.cos(x) * R * .95 * flat)
    for i in range(C):
        for j in range(A): f.append([i * A + j, i * A + (j + 1) % A, (i + 1) * A + (j + 1) % A, (i + 1) * A + j])
    mesh('core', np.array(q), f, None, plain('core', lin(color) * .5, .8)[0]); return c
def braid(b, path, color, R=.085, count=3600, grey=0, w=.0050, turns=6, light=None, lightmix=0, end=.35, band=None, greycolor='#cfcdc6', taper=.45):   # three locks around a path (points in the model's axes)
    r = b.r; path = np.array(path, float); s = np.linspace(0, 1, len(path)); k = 90; t = np.linspace(0, 1, k); from scipy.interpolate import CubicSpline; C = CubicSpline(s, path)(t); T = nrm(np.gradient(C, axis=0)); u = nrm(np.cross(T, [0, .1, 1])); v = np.cross(T, u); i = r.integers(0, 3, count); ph = i * 2 * math.pi / 3; w_ = t[None] * turns * 2 * math.pi + ph[:, None]; siz = (1 - (1 - taper) * t[None]); ox = R * .95 * np.sin(w_) * siz; oz = R * .55 * np.sin(2 * w_) * siz
    th, rr = r.random(count) * 2 * math.pi, np.sqrt(r.random(count)) * R * .72; tw = th[:, None] + t[None] * turns * 2.2; jx, jz = np.cos(tw) * rr[:, None] * siz, np.sin(tw) * rr[:, None] * siz * .85; S = C[None] + (ox + jx)[..., None] * u[None] + (oz + jz)[..., None] * v[None] + r.normal(0, .003, (count, 1, 3)); strands('braid', S, width(count, k, w, .8, r), tones(r, count, k, color, grey, greycolor, light=light, lightmix=lightmix), hair_mat(.33, .42))
    if band: ring(b, C[-1], T[-1], R * .42, R * .2, band)
    m = 700; e = C[-1]; a = T[-1]; th, rr = r.random(m) * 2 * math.pi, np.sqrt(r.random(m)) * R * .4; o = u[-1] * (np.cos(th) * rr)[:, None] + v[-1] * (np.sin(th) * rr)[:, None]; q = np.linspace(0, 1, 10)[None, :, None]; S = e + o[:, None] * (1 + 1.6 * q - 1.2 * q * q) + a * end * q * (.7 + .3 * r.random((m, 1, 1))); strands('end', S, width(m, 10, w, .3, r), tones(r, m, 10, color, grey, greycolor, light=light, lightmix=lightmix), hair_mat(.33, .42))
def flyaway(b, color, count=260, length=.5, w=.0028, grey=0, clear=None, fall=.05, recede=0):   # single loose hairs, they make the rest believable
    m = b.scalp_mask(recede); m = m if clear is None else m * clear(b.n0); P, N, q = b.roots(m, count); o, last, ok = grow(b, P, N, q, length * (.5 + b.r.random(count)), lambda a, t, p: nrm(a - np.array([0, 7.8, .5])) + [0, -.4, 0], steps=20, stiff=.85, fall=fall, lift=.75, layer=.10, jitter=.28); S = fit(o, last, 14); strands('fly', S, width(len(S), 14, w, .3, b.r), tones(b.r, len(S), 14, color, grey), hair_mat(.4))
def at(self, p):                                                                  # a point given near the neutral head, moved with this head
    p = np.array(p, float); d, i = cKDTree(self.n0).query(p, 24); w = np.exp(-(d / max(d.min() + .05, .12)) ** 2); w /= w.sum(); return (self.P[i] * w[:, None]).sum(0) + self.R @ (p - (self.n0[i] * w[:, None]).sum(0))
Bust.at = at

def teeth(b, color='#e9e2d3', lower=False, gap=0):                                  # an arch behind the lips, moved along with the jaw
    g = 'helper-lower-teeth' if lower else 'helper-upper-teeth'; i = mh.ids(g); A = np.concatenate([N0[i], np.ones((len(i), 1))], 1); M = np.linalg.lstsq(A, b.V[i], rcond=None)[0]; a = np.linspace(-1.35, 1.35, 181); E = [0, .062, .115, .165, .215, .262, .31]; x = .305 * np.sin(a); z = 1.00 + .415 * np.cos(a); u = np.abs(x); w = np.array([min(abs(q - e) for e in E) for q in u]); rows, col = [], []
    for v in np.linspace(0, 1, 13):
        r = .020 * (1 - np.exp(-(w / .010) ** 2)) * (1 - .3 * v); e = 6.835 + .010 * np.exp(-(w / .012) ** 2) + .012 * (u > .115) if not lower else 6.86; y = (e + v * .17) if not lower else (e - v * .16); n = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); P = np.stack([x, y, z], 1) + n * (r - .03 * (1 - math.sin(min(1, v * 3 + .15) * math.pi / 2)))[:, None]; rows.append(P); c = lin(color)[None] * (.55 + .45 * (1 - np.exp(-(w / .006) ** 2)))[:, None] * np.array([1, 1 - .10 * v, 1 - .22 * v]); c = mix(c, np.array([.42, .13, .11])[None], smooth(.62, .8, v)); col.append(c)
    P = np.array(rows).reshape(-1, 3); n = len(a); F = [[j * n + k, j * n + k + 1, (j + 1) * n + k + 1, (j + 1) * n + k] for j in range(12) for k in range(n - 1)]; m, t, p = nodes('teeth'); at = node(t, 'Attribute'); at.attribute_name = 'col'; link(t, at.outputs['Color'], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .22; p.inputs['Subsurface Weight'].default_value = .15; p.inputs['Subsurface Scale'].default_value = .02
    return mesh('teeth', np.concatenate([P, np.ones((len(P), 1))], 1) @ M, F, dict(col=np.concatenate([np.array(col).reshape(-1, 3), np.ones((len(P), 1))], 1)), m)
