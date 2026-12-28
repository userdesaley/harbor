# Low bodies for the harbor itself: a man, a woman and a child, dressed, arms hanging, with weights for hips, knees, shoulders and elbows.
from core import *
import struct
from scipy.spatial import ConvexHull
OUT = D + '../../models/people.bin'
SHIRT, LEGS, SKIN, HAIR, SLEEVE, SKIRT, SHOE, DARKS, WHITE, HAT, LIPS = range(11); ALWAYS, ON_HAT, ON_GOWN, ON_LONG, ON_TROUSERS, ON_BALD = range(6)
def align(a, b):                                                                  # the rotation that turns a into b
    a, b = nrm(a), nrm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def verts(faces): return np.unique(faces)
def seg(P, a, b): t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)
def relax(P, F, n, k=.5, pin=None):
    I = np.concatenate([F[:, [0, 1, 2, 3]].ravel(), F[:, [1, 2, 3, 0]].ravel()]); J = np.concatenate([F[:, [1, 2, 3, 0]].ravel(), F[:, [0, 1, 2, 3]].ravel()]); m = len(P); c = np.maximum(np.bincount(I, minlength=m), 1)
    for _ in range(n): A = np.stack([np.bincount(I, P[J, z], m) for z in range(3)], 1) / c[:, None]; Q = mix(P, A, k); P = np.where(pin[:, None], P, Q) if pin is not None else Q
    return P
def decimate(P, F, tris, attrs):                                                      # to about so many triangles; what a vertex knows is looked up again at the nearest old one
    ob = mesh('d', P, F); m = ob.modifiers.new('t', 'TRIANGULATE'); t0 = sum(len(set(f)) - 2 for f in F.tolist()); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / t0); d.use_collapse_triangulate = True
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); n = len(me.vertices); q = np.empty(n * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]; f = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 3); e.to_mesh_clear(); o = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(o)
    dd, i = cKDTree(P).query(q, 3); w = 1 / (dd + 1e-4); w /= w.sum(1, keepdims=True); return q, f, {k: (v[i] * (w if v.ndim == 1 else w[..., None])).sum(1) for k, v in attrs.items()}
def tnorm(P, F): n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); o = np.zeros_like(P); [np.add.at(o, F[:, k], n) for k in range(3)]; return nrm(o)

def person_(age, male, height, race=None, weight=0, muscle=0, hair=.10, tris=(520, 250, 150, 880, 0, 190), shape=None, low=False):
    V = mh.human(age, male, race, muscle, weight, shape); n0 = N0; J = lambda n: V[mh.ids(n)].mean(0); parts = []
    for sd, s in ((1, 'l'), (-1, 'r')):                                             # straight arms, hanging close to the body
        S, E, H = J(f'joint-{s}-shoulder'), J(f'joint-{s}-elbow'), J(f'joint-{s}-hand'); X = n0[:, 0] * sd; along = lambda a, b: ((n0 - a) @ (b - a)) / ((b - a) @ (b - a)); nS, nE, nH = (N0[mh.ids(f'joint-{s}-{q}')].mean(0) for q in ('shoulder', 'elbow', 'hand')); arm = smooth(np.interp(n0[:, 1], [.8, 2, 3.9, 4.7], [3.2, 2.6, 1.7, 1.05]), np.interp(n0[:, 1], [.8, 2, 3.9, 4.7], [3.3, 2.7, 2.0, 1.80]), X) * (n0[:, 1] < 6.4) * (n0[:, 1] > -1.5)
        fore = arm * smooth(.82, 1.12, along(nS, nE)); R1 = align(E - S, np.array([sd * .15, -1, -.02])); R2 = align(R1 @ (H - E), np.array([sd * .02, -1, .16])); hand = arm * smooth(.92, 1.04, along(nE, nH)); d = V - S; W = S + d @ R1.T; E2 = S + R1 @ (E - S); W2 = E2 + (W - E2) @ R2.T; V = V + (W - V) * arm[:, None]; V = np.where((fore > 0)[:, None], mix(W, W2, fore[:, None]) * (arm > .999)[:, None] + V * (arm <= .999)[:, None], V)
        parts.append((sd, arm, fore, S, E2, E2 + R2 @ R1 @ (H - E)))
    for sd, s in ((1, 'l'), (-1, 'r')):                                             # the feet closer together
        S, K = J(f'joint-{s}-upper-leg'), J(f'joint-{s}-ankle'); w = smooth(1.5, -.4, n0[:, 1] + .5 * (np.abs(n0[:, 0]) < .1)) * smooth(-.02, .12, n0[:, 0] * sd) * (np.maximum(0, sum(p[1] for p in parts)) < .3); a = -sd * (math.atan2(abs(K[0] - S[0]), S[1] - K[1]) - math.radians(1.6)); d = V - S; c, e = np.cos(a * w), np.sin(a * w); V = np.stack([S[0] + c * d[:, 0] - e * d[:, 1], S[1] + e * d[:, 0] + c * d[:, 1], V[:, 2]], 1)
    y0 = V[verts(mh.FACES[mh.GROUP == 'body'])][:, 1].min(); top = V[verts(mh.FACES[mh.GROUP == 'body'])][:, 1].max(); k = height / (top - y0); toM = lambda P: (P - [0, y0, .15]) * k
    hip, knee, sho, elb = (toM(q) for q in (J('joint-l-upper-leg'), J('joint-l-knee'), parts[0][3], parts[0][4])); arm = sum(p[1] for p in parts); fore = sum(p[2] for p in parts); y = n0[:, 1]; x = np.abs(n0[:, 0])
    leg = smooth(1.35, -.30, y + .55 * (x < .15)) * (arm < .3); shin = smooth(-2.75, -3.95, y) * (arm < .3); limb1 = np.maximum(leg, arm); limb2 = np.where(arm > .3, fore, shin); side = np.where(n0[:, 0] >= 0, 1.0, -1.0); isarm = (arm > .3) * 1.0
    A = dict(n0=n0, w1=limb1, w2=limb2, arm=isarm); out = []
    def put(P, F, hue, show, t, hem=None, cuff=None, rim=None):
        at = A; ix = np.unique(F); m = np.full(len(P), -1); m[ix] = np.arange(len(ix)); q, f, a = decimate(P[ix], m[F], t, {k_: v[ix] for k_, v in at.items()}); q = toM(q)
        if hem is not None: ed = a['n0'][:, 1] < hem + .22; lv = toM(np.array([[0, V[verts(TG)][np.argmin(np.abs(n0[verts(TG)][:, 1] - hem) + 9 * (arm[verts(TG)] > .3)), 1], 0]]))[0, 1]; q[ed & (a['arm'] < .5), 1] = lv
        if cuff is not None:
            for sd, _, _, S, E, _ in parts: S, E = toM(S), toM(E); u = ((q - S) @ (E - S)) / ((E - S) @ (E - S)); e = (a['arm'] > .5) & (a['n0'][:, 0] * sd > 0) & (u > cuff - .09); q[e] += (cuff - u[e])[:, None] * (E - S)
        if rim is not None: e = (a['n0'][:, 1] > rim[0]) & (a['arm'] < .5); y_ = lambda z: rim[1] + rim[2] * z; q[e, 1] = toM(np.stack([0 * q[e, 0], y_(a['n0'][e, 2]), 0 * q[e, 0]], 1))[:, 1]
        h = hue(a['n0']) if callable(hue) else np.full(len(q), hue); out.append((q, f, tnorm(q, f), h, np.full(len(q), show), a)); return q
    TG = mh.FACES[mh.GROUP == 'helper-tights']; SK = mh.FACES[mh.GROUP == 'helper-skirt']; BD = mh.FACES[mh.GROUP == 'body']; HH = mh.FACES[mh.GROUP == 'helper-hair']; cen = lambda F: n0[F].mean(1); arm_f = lambda F: arm[F].mean(1)
    # clothes: the smooth inner suit, a little away from the body and without its muscles
    P = V.copy(); it = verts(TG); m = np.full(len(V), -1); m[it] = np.arange(len(it)); f = m[TG]; q = P[it]; N = normals(q, f); yn = y[it]; ar = arm[it]; hand = np.zeros(len(it), bool); up = np.zeros(len(V)); lw = np.zeros(len(V))
    for sd, a, fo, S, E, H in parts: nS, nE = (N0[mh.ids(f"joint-{'l' if sd > 0 else 'r'}-{z}")].mean(0) for z in ('shoulder', 'elbow')); nH = N0[mh.ids(f"joint-{'l' if sd > 0 else 'r'}-hand")].mean(0); up += (a > 0) * (((n0 - nS) @ (nE - nS)) / ((nE - nS) @ (nE - nS))); lw += (a > .9) * (((n0 - nE) @ (nH - nE)) / ((nH - nE) @ (nH - nE)))
    foot = (yn < -7.35) & (ar < .3); off = np.where(hand, .02, np.where(foot, .10, np.where(ar > .5, .13, np.where(yn < 1.9, .19, .13)))); q = relax(q, f, 6, .5, hand); ql = q + N * np.where(foot, .03, .03 + (.17 - .05 * smooth(-3, -7, yn)) * smooth(.3, -1.0, yn))[:, None]; q = q + N * off[:, None]; q = relax(q, f, 2, .4, hand); ql = relax(ql, f, 2, .4); P[it] = q; Pl = V.copy(); Pl[it] = ql
    c = cen(TG); af = arm_f(TG); hf = hand[f].mean(1) > .5; ff = foot[f].mean(1) > .5; ut = up[TG].mean(1); shirt = (c[:, 1] > .55) & (af < .5) & (c[:, 1] < 6.02); sleeve = af >= .5; upper = sleeve & (ut < .66); lower = sleeve & (ut > .44); legs = (c[:, 1] > -7.75) & (c[:, 1] < 1.25) & (af < .5)
    hem = P.copy(); w = smooth(1.6, .5, y); hem = hem + np.stack([np.sign(n0[:, 0]) * .10, 0 * y, np.sign(n0[:, 2] - .1) * .11], 1) * w[:, None]
    Pa = P.copy(); Pa[it] = Pa[it] - N * np.where(ar > .5, .050 + .10 * smooth(.62, .92, lw[it]), 0)[:, None]; hem[it] = hem[it] + N * (np.where(ar > .5, .02, 0) * smooth(.1, .5, up[it]))[:, None]; put(hem, TG[shirt | upper], SHIRT, ALWAYS, tris[3] * .42, .62, .64, (5.80, V[it][(np.abs(yn - 5.95) < .12) & (ar < .3)][:, 1].mean() + .0, -.16)); 
    for sd, a, fo, S, E, H in parts: i = it[(a[it] > .9) & (lw[it] > .80)]; ax = nrm(H - E); d = Pa[i] - E; al = d @ ax; r_ = d - al[:, None] * ax; Pa[i] = E + al[:, None] * ax + r_ * (1 - .85 * smooth(.93, 1.0, lw[i]))[:, None]
    put(Pa, TG[lower], SLEEVE, ALWAYS, tris[3] * .14); put(Pl, TG[legs], LEGS, ALWAYS, tris[3] * .30); put(P, TG[ff], SHOE, ALWAYS, tris[3] * .10, rim=(-7.62, V[it][np.abs(yn + 7.42) < .12][:, 1].mean(), 0));
    # hands: the palm, the four fingers together, the thumb
    bv = verts(BD)
    for sd, a, fo, S, E, H in parts:
        s = 'l' if sd > 0 else 'r'; g = lambda f, k: N0[mh.ids(f'joint-{s}-finger-{f}-{k}')].mean(0); wr = N0[mh.ids(f'joint-{s}-hand')].mean(0); el = N0[mh.ids(f'joint-{s}-elbow')].mean(0); hv = bv[(a[bv] > .9) & (((n0[bv] - el) @ (wr - el)) / ((wr - el) @ (wr - el)) > .86)]
        near = np.stack([np.minimum.reduce([seg(n0[hv], g(f, k), g(f, k + 1)) for k in (1, 2, 3)]) for f in range(1, 6)], 1); f = near.argmin(1); kn = np.mean([g(q, 1) for q in (2, 3, 4, 5)], 0); tip = np.mean([g(q, 4) for q in (2, 3, 4, 5)], 0); w = ((n0[hv] - kn) @ (tip - kn)) / ((tip - kn) @ (tip - kn)); thumb = (f == 0) & (seg(n0[hv], g(1, 2), g(1, 4)) < .22)
        Q = V.copy(); K, T = V[mh.ids(f'joint-{s}-finger-3-1')].mean(0), V[mh.ids(f'joint-{s}-finger-3-4')].mean(0); ax = nrm(T - K); fin = ~thumb & (w > 0); d = V[hv] - K; al = d @ ax; side = d - al[:, None] * ax; Q[hv] = V[hv] - side * (np.where(thumb, 0, .34 * smooth(0, .9, w)))[:, None]
        for part, t in ((~thumb & (w < .12), .035), (~thumb & (w > .02), .035), (thumb, .018)): ix = hv[part]; hu = ConvexHull(Q[ix]); tr = ix[hu.simplices]; n = np.cross(Q[tr[:, 1]] - Q[tr[:, 0]], Q[tr[:, 2]] - Q[tr[:, 0]]); flip = (n * hu.equations[:, :3]).sum(1) < 0; tr[flip] = tr[flip][:, ::-1]; put(Q, tr, SKIN, ALWAYS, tris[3] * t)
    # head and neck
    head = (cen(BD)[:, 1] > 5.60) & (np.abs(cen(BD)[:, 0]) < np.interp(cen(BD)[:, 1], [5.6, 5.8, 6.0], [.50, .72, .95])) & ~((cen(BD)[:, 1] > 6.62) & (cen(BD)[:, 1] < 7.0) & (np.abs(cen(BD)[:, 0]) < .20) & (cen(BD)[:, 2] < 1.32) & (cen(BD)[:, 2] > .35)); F = BD[head]; vi = verts(F); m = np.full(len(V), -1); m[vi] = np.arange(len(vi)); Vn = V.copy(); Vn[vi] -= normals(V[vi], m[F]) * (.09 * smooth(6.0, 5.8, y[vi]))[:, None]; put(Vn, F, lambda n: np.where((np.abs(n[:, 0]) < .20) & (n[:, 1] > 6.72) & (n[:, 1] < 6.87) & (n[:, 2] > 1.38), LIPS, SKIN), ALWAYS, tris[0])
    # hair: the scalp, lifted
    sc = mh.FACES[mh.region('scalp_solid')]; h0 = n0; a = np.degrees(np.arctan2(np.abs(h0[:, 0]), h0[:, 2] - .45)); line = np.interp(a, [0, 26, 44, 57, 72, 95, 120, 180], [8.12, 8.15, 7.90, 7.40, 7.40, 7.50, 7.05, 6.90]); Fh = BD[(cen(BD)[:, 1] > np.interp(np.degrees(np.arctan2(np.abs(cen(BD)[:, 0]), cen(BD)[:, 2] - .45)), [0, 26, 44, 57, 72, 95, 120, 180], [8.12, 8.15, 7.90, 7.40, 7.40, 7.50, 7.05, 6.90])) & ~((np.abs(cen(BD)[:, 0]) > .70) & (cen(BD)[:, 1] < 7.6)) & ~((cen(BD)[:, 1] < 7.95) & (np.abs(cen(BD)[:, 0]) < .52) & (cen(BD)[:, 2] > .02))]
    ih = verts(Fh); m = np.full(len(V), -1); m[ih] = np.arange(len(ih)); Nh = normals(V[ih], m[Fh]); H_ = V.copy(); up = smooth(7.6, 8.5, y[ih]); edge = smooth(0, .22, y[ih] - line[ih]); H_[ih] = V[ih] + Nh * ((hair * (.55 + .9 * up) + .02) * (.35 + .65 * edge) + .035 * noise(n0[ih], 3.2, 4))[:, None]; H_[ih] = relax(H_[ih], m[Fh], 2, .4); put(H_, Fh, HAIR, ALWAYS, tris[1])
    if len(HH):
        Fl = HH[(cen(HH)[:, 1] > 5.35) & ~((cen(HH)[:, 2] > .95))]; 
        if not low: put(V, Fl, HAIR, ON_LONG, tris[2])
        hi = verts(Fl); c = np.array([0, 0, .35]); g = n0[hi] - c; an = np.arctan2(g[:, 0], -g[:, 2]); ra = np.hypot(g[:, 0], g[:, 2]); T_ = cKDTree(np.stack([an, n0[hi][:, 1] * .8], 1)); A_, Y_ = np.meshgrid(np.linspace(-1.75, 1.75, 9), [8.0, 7.2, 6.4, 5.75]); d, j = T_.query(np.stack([A_.ravel(), Y_.ravel() * .8], 1), 6); r_ = np.median(ra[j], 1) - .07; n_ = np.stack([c[0] + np.sin(A_.ravel()) * r_, Y_.ravel(), c[2] - np.cos(A_.ravel()) * r_], 1); mv = (V[hi][j] - n0[hi][j]).mean(1); q = toM(n_ + mv); f = np.array([t for a_ in range(3) for b_ in range(8) for t in ((a_ * 9 + b_, a_ * 9 + b_ + 1, a_ * 9 + b_ + 9), (a_ * 9 + b_ + 1, a_ * 9 + b_ + 10, a_ * 9 + b_ + 9))]); nn = tnorm(q, f); 
        if (nn * (q - toM(c + [0, 7, 0]))).sum() < 0: f = f[:, ::-1]; nn = -nn
        out.append((q, f, nn, np.full(len(q), HAIR), np.full(len(q), ON_LONG), dict(n0=n_, w1=np.zeros(len(q)), w2=np.zeros(len(q)), arm=np.zeros(len(q)))))
    Fs = SK[(cen(SK)[:, 1] > -3.9)]; hs = V.copy(); i = verts(Fs); hs[i] = relax(hs[i], (lambda mm: mm[Fs])(np.bincount(i, np.arange(len(i)), len(V)).astype(int)), 3); rad = np.stack([hs[i][:, 0], 0 * i, hs[i][:, 2] - .1], 1); hs[i] = hs[i] + nrm(rad) * .10; put(hs, Fs, SKIRT, ON_GOWN, tris[5])
    # brows, eyes: a few dark and light spots, enough from where one stands
    for s in 'lr':
        e = mh.ids(f'helper-{s}-eye'); c = V[e].mean(0); r = np.ptp(V[e], 0)[1] / 2; near = cKDTree(n0[verts(F)]); vi = verts(F); sg = 1 if s == 'l' else -1
        for col, rad, z in ((WHITE, (1.0, .52), .80), (DARKS, (.50, .50), .93))[int(low):]: t = np.arange(8) / 8 * 2 * math.pi; ring = np.stack([c[0] + np.cos(t) * r * rad[0], c[1] + np.sin(t) * r * rad[1] - .01, np.full(8, c[2] + r * z)], 1); q = np.concatenate([ring, [[c[0], c[1] - .01, c[2] + r * (z + .16)]]]); f = np.array([[i, (i + 1) % 8, 8] for i in range(8)]); q = toM(q); out.append((q, f, tnorm(q, f), np.full(9, col), np.full(9, ALWAYS), dict(n0=np.tile([sg * .3, 7.5, 1.3], (9, 1)), w1=np.zeros(9), w2=np.zeros(9), arm=np.zeros(9))))
        b = np.array([[.10, 7.70], [.22, 7.765], [.36, 7.765], [.52, 7.68], [.50, 7.665], [.35, 7.725], [.22, 7.72], [.10, 7.665]]); d, j = cKDTree(n0[vi][:, :2] + (n0[vi][:, 2:] < .8) * 9).query(b * [sg, 1]); q = toM(V[vi][j] + [0, 0, .035]); f = np.array([[0, 1, 6], [0, 6, 7], [1, 2, 5], [1, 5, 6], [2, 3, 4], [2, 4, 5]]); f = f if tnorm(q, f)[:, 2].mean() > 0 else f[:, ::-1]; out.append((q, f, np.tile([0, .15, .98], (8, 1)), np.full(8, HAIR), np.full(8, ALWAYS), dict(n0=np.tile([sg * .3, 7.7, 1.4], (8, 1)), w1=np.zeros(8), w2=np.zeros(8), arm=np.zeros(8))))
    P, N, F, H, S, L, W1, W2 = [], [], [], [], [], [], [], []; b = 0
    for q, f, n, h, s, a in out: sg = np.where(a['n0'][:, 0] >= 0, 1, 0); L.append(np.where((a['w1'] > .02), 1 + sg + 2 * ((a['arm'] > .5) | (a['n0'][:, 1] > 2.2)), 0)); P.append(q); N.append(n); F.append(f + b); H.append(h); S.append(s); W1.append(np.clip(a['w1'], 0, 1)); W2.append(np.clip(a['w2'], 0, 1)); b += len(q)
    P, N, F, H, S, L, W1, W2 = (np.concatenate(z) for z in (P, N, F, H, S, L, W1, W2)); hd = toM(parts[0][5]); print(f'age {age}', len(P), 'vertices', len(F), 'triangles', 'hip', hip.round(3), 'knee', knee.round(3), 'shoulder', sho.round(3), 'elbow', elb.round(3), 'hand', hd.round(3)); return P, N, F, H, S, L, W1, W2, [height, hip[1], hip[2], knee[1], knee[2], sho[1], sho[2], elb[1], elb[2], abs(hd[0]), hd[1], hd[2]]
LOW = (90, 56, 0, 260, 0, 40)                                                          # the same people for the eye that is far away
def pack(L):
    b = struct.pack('<4sI', b'FOLK', len(L))
    for P, N, F, H, S, G, W1, W2, J in L:
        b += struct.pack('<II12f', len(P), len(F), *J); q = np.round(P * 12000).astype('<i2'); assert np.abs(P).max() * 12000 < 32767; b += np.concatenate([q, np.zeros((len(q), 1), '<i2')], 1).astype('<i2').tobytes(); b += np.concatenate([np.round(N * 127).astype(np.int8), np.zeros((len(N), 1), np.int8)], 1).tobytes(); b += np.stack([H, S * 16 + G, np.round(W1 * 255), np.round(W2 * 255)], 1).astype(np.uint8).tobytes(); f = F.astype('<u2').tobytes(); b += f + b'\0' * (-len(f) % 4)
    return b
if __name__ == '__main__':
    setup(64, 1); L = [person_(36, 1, 1.80, muscle=.05, weight=.05), person_(33, 0, 1.68, weight=-.05), person_(9, .5, 1.28, tris=(420, 200, 120, 640, 0, 150))]; L += [person_(36, 1, 1.80, muscle=.05, weight=.05, tris=LOW, low=True), person_(33, 0, 1.68, weight=-.05, tris=LOW, low=True), person_(9, .5, 1.28, tris=LOW, low=True)]; os.makedirs(os.path.dirname(OUT), exist_ok=True); d = pack(L); open(OUT, 'wb').write(d); print(len(d), 'bytes')
