# The residents who come to the quay with a story, as whole figures: the same faces, hats, hair and clothes as in the portraits, but low and light.
#   python3 figures.py [names ...]            writes models/cast/<name>.bin and .webp
# Each part of a person (trunk with the head, two arms, two legs) is built in full detail, photographed from four sides without any sun, turned into a low shell, and the pictures are laid on the shell.
import os, sys, struct, time
PEOPLE = os.environ.get('PEOPLE') or os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, PEOPLE); os.environ.setdefault('HUMANS', PEOPLE + '/src')
from wear import *
import core, hair, wear, cast, crew
from bodies import align, decimate, relax, tnorm
from scipy import ndimage as ndi
from skimage import measure
import cv2
OUT = os.environ.get('OUT') or core.D + '../../models/cast/'; TMP = os.environ.get('TMP_FIG', '/tmp/fig/'); os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
BD = mh.FACES[mh.GROUP == 'body']; SK = mh.FACES[mh.GROUP == 'helper-skirt']; BV = np.unique(BD)
TRUNK, ARM_L, ARM_R, LEG_L, LEG_R = range(5)

# ---- arms that hang, legs that stand side by side, and what belongs to which limb; the same way as in bodies.py
def hang(V):
    n0 = N0; J = lambda n: V[mh.ids(n)].mean(0); parts = []; ny = n0[:, 1]
    for sd, s in ((1, 'l'), (-1, 'r')):
        S, E, H = J(f'joint-{s}-shoulder'), J(f'joint-{s}-elbow'), J(f'joint-{s}-hand'); X = n0[:, 0] * sd; along = lambda a, b: ((n0 - a) @ (b - a)) / ((b - a) @ (b - a)); nS, nE, nH = (N0[mh.ids(f'joint-{s}-{q}')].mean(0) for q in ('shoulder', 'elbow', 'hand'))
        arm = smooth(np.interp(ny, [.8, 2, 3.9, 4.7], [3.2, 2.6, 1.7, 1.05]), np.interp(ny, [.8, 2, 3.9, 4.7], [3.3, 2.7, 2.0, 1.80]), X) * (ny < 6.4) * (ny > -1.5); fore = arm * smooth(.82, 1.12, along(nS, nE)); R1 = align(E - S, np.array([sd * .19, -1, -.02])); R2 = align(R1 @ (H - E), np.array([sd * .04, -1, .16]))
        W = S + (V - S) @ R1.T; E2 = S + R1 @ (E - S); W2 = E2 + (W - E2) @ R2.T; V = V + (W - V) * arm[:, None]; V = np.where((fore > 0)[:, None], mix(W, W2, fore[:, None]) * (arm > .999)[:, None] + V * (arm <= .999)[:, None], V)
        parts.append(dict(sd=sd, arm=arm, fore=fore, S=S, E=E2, H=E2 + R2 @ R1 @ (H - E), up=along(nS, nE), low=along(nE, nH)))
    for sd, s in ((1, 'l'), (-1, 'r')):
        S, K = J(f'joint-{s}-upper-leg'), J(f'joint-{s}-ankle'); w = smooth(1.5, -.4, ny + .5 * (np.abs(n0[:, 0]) < .1)) * smooth(-.02, .12, n0[:, 0] * sd) * (sum(p['arm'] for p in parts) < .3); a = -sd * (math.atan2(abs(K[0] - S[0]), S[1] - K[1]) - math.radians(2.6)); d = V - S; c, e = np.cos(a * w), np.sin(a * w); V = np.stack([S[0] + c * d[:, 0] - e * d[:, 1], S[1] + e * d[:, 0] + c * d[:, 1], V[:, 2]], 1)
    return V, parts
_init = Bust.__init__
def init(self, s):
    marks.append({o.name for o in bpy.data.objects}); _init(self, dict(s, pose=(0, 0, 0), body=0, place=(0, 0, 0), arms=0)); self.Vh, self.parts = hang(self.V); J = lambda n: self.Vh[mh.ids(n)].mean(0)
    self.arm = sum(p['arm'] for p in self.parts); self.wrist = sum(np.where(p['arm'] > .9, p['low'], -9) + 9 for p in self.parts) - 9; self.hip = [J('joint-l-upper-leg'), J('joint-r-upper-leg')]; self.knee = [J('joint-l-knee'), J('joint-r-knee')]; self.ny = J('joint-neck')[1]; p = self.parts[0]; self.sz = np.linalg.norm(p['E'] - p['S']) / 2.44; self.Vh = fingers(self); busts.append(self)
def fingers(b):                                                                     # closed a little and bent, as in a hand that rests
    V = b.Vh.copy(); n0 = N0
    for p, s in zip(b.parts, 'lr'):
        g = lambda f, k, X=V: X[mh.ids(f'joint-{s}-finger-{f}-{k}')].mean(0); kn = np.mean([g(q, 1, n0) for q in (2, 3, 4, 5)], 0); tip = np.mean([g(q, 4, n0) for q in (2, 3, 4, 5)], 0); i = np.where((p['arm'] > .99) & (p['low'] > .9))[0]; near = np.stack([np.minimum.reduce([seg_(n0[i], g(f, k, n0), g(f, k + 1, n0)) for k in (1, 2, 3)]) for f in range(1, 6)], 1).argmin(1); w = ((n0[i] - kn) @ (tip - kn)) / ((tip - kn) @ (tip - kn)); th = near == 0
        K, T = g(3, 1).copy(), g(3, 4).copy(); ax = nrm(T - K); d = V[i] - K; al = d @ ax; side = d - al[:, None] * ax; V[i] = V[i] - side * np.where(th, .10, .50 * smooth(0, .9, w))[:, None]
        ac = nrm(g(2, 1) - g(5, 1)); inn = np.array([-p['sd'], 0, 0.]); sg = 1 if np.cross(ac, ax) @ inn > 0 else -1
        for a0, h_ in ((.0, .32), (.42, .38)):
            a = np.where(th, 0, smooth(a0, a0 + .3, w)) * h_ * sg; c0 = K + ax * a0 * np.linalg.norm(T - K); d = V[i] - c0; c, e = np.cos(a)[:, None], np.sin(a)[:, None]; V[i] = c0 + d * c + np.cross(np.broadcast_to(ac, d.shape), d) * e + ac * (d @ ac)[:, None] * (1 - c)
    return V
def seg_(P, a, b): t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)
marks, busts = [], []; Bust.__init__ = init

# ---- clothes for the whole body: like cloth() in wear.py, but with sleeves and a hem
def suit(b, faces, off, name, col, mat, relaxed=8, folds=.02, ribs=0, ribdeep=.008, foldf=2.2, seed=1, pattern=None, var=.10, keep=None, level=2, loose=None, posed=False):
    V = b.Vh; P, F, n0, arm, wr = used(V, faces, N0, b.arm, np.maximum(b.wrist, -2)); N = normals(P, F); k = len(P); o = np.broadcast_to(np.reshape(off if np.isscalar(off) else off(n0), -1), k).astype(float).copy()
    if loose is not None: o += loose(n0, arm)
    Q = P + N * o[:, None]; I = np.concatenate([F[:, [0, 1, 2, 3]].ravel(), F[:, [1, 2, 3, 0]].ravel()]); J = np.concatenate([F[:, [1, 2, 3, 0]].ravel(), F[:, [0, 1, 2, 3]].ravel()]); cnt = np.maximum(np.bincount(I, minlength=k), 1)
    for _ in range(relaxed): A = np.stack([np.bincount(I, Q[J, z], k) for z in range(3)], 1) / cnt[:, None]; Q = mix(Q, A, .5); d = ((Q - P) * N).sum(1); lo = .6 * o; s = d < lo; Q[s] += N[s] * (lo - d)[s][:, None]
    P, F, a = subdivide(Q, F, dict(n0=n0, arm=arm, wr=wr), level); n0 = a['n0']; N = normals(P, F); th = np.arctan2(n0[:, 0], n0[:, 2] - .25); f = fbm(n0 * [1, .34, 1] + .22 * fbm(n0, 1.1, 9)[:, None], foldf, 20 + seed, 2); shadow = 1 + .30 * np.clip(f, -.5, .3); d = folds * 1.5 * np.abs(f) ** .9 * np.sign(f)
    if ribs: s = np.cos(np.where(a['arm'] > .5, n0[:, 1] * 38, n0[:, 0] * ribs * .85) + .6 * noise(n0, 1.5, 4)); d = d + ribdeep * (np.abs(s) ** .6 * np.sign(s)); shadow = shadow * (1 - .28 * np.clip(-s, 0, 1))
    P = P + N * d[:, None]
    if keep is not None: ok = keep(n0, th, a['arm'], a['wr']); F = F[ok[F].all(1)]
    P, F, n0, shadow = used(P, F, n0, shadow); ob = mesh(name, P, F, dict(n0=n0, col=shade(n0, col, var * .55, 6, seed, shadow, (lambda q, c: pattern(P, c)) if posed else pattern)), mat or fabric(name)); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .03; m.offset = -1; return P, F, n0
_c0 = N0[BD].mean(1)
STYLE = {}                                                                          # what is different for a layer: hem, tail (how far a coat hangs down), cuff
def cloth(b, line, off=.05, relax=8, puff=0, folds=.02, name='cloth', col=None, mat=None, ribs=0, ribdeep=.008, foldf=2.2, low=4.3, cutx=None, seed=1, pattern=None, var=.10):
    st = dict(hem=.55, tail=None, cuff=.90, wide=.0); st.update(STYLE.get(name, {})); c = _c0; f = BD[(c[:, 1] < 6.75) & ~((np.abs(c[:, 0]) < .68) & (c[:, 1] > 6.35) & (c[:, 2] > .95)) & (c[:, 1] > min(st['hem'], .55) - .6)]
    def keep(n, th, arm, wr): ok = (n[:, 1] < line(th)) & (np.where(arm > .5, wr < st['cuff'], n[:, 1] > st['hem'])); return ok & cutx(n) if cutx is not None else ok
    loose = lambda n, arm: np.where(arm > .4, .05 + .05 * smooth(0, 1, arm), .03 + (.09 + st['wide']) * smooth(4.4, 1.2, n[:, 1]))
    P, F, n0 = suit(b, f, off, name, col, mat, relax, folds, ribs, ribdeep, foldf, seed, pattern, var, keep, 2, loose); b.layers = getattr(b, 'layers', {}); b.layers[name] = (P, n0, normals(P, F))
    if st['tail'] is not None: tail(b, name, P, n0, col, st['tail'], mat, st.get('flare', .22), st.get('slit'), seed, var, ribs, ribdeep)
def tail(b, name, P0, n0, col, low, mat, flare=.22, slit=None, seed=1, var=.1, ribs=0, ribdeep=0, top=1.0, m=180, k=36):
    y = lambda q: q; B0 = b.Vh[BV][(b.arm[BV] < .3)]; s = (np.abs(n0[:, 1] - top - .18) < .16) & (np.abs(n0[:, 0]) < 2.5); zc = .12; T = np.linspace(-np.pi, np.pi, m, endpoint=False)
    def ring(Q, how): a = np.arctan2(Q[:, 0], Q[:, 2] - zc); R = np.hypot(Q[:, 0], Q[:, 2] - zc); i = np.round((a + np.pi) / (2 * np.pi) * m).astype(int) % m; o = np.full(m, np.nan); [o.__setitem__(j, how(R[i == j])) for j in np.unique(i)]; g = np.isfinite(o); o = np.interp(np.arange(m * 3), np.where(np.tile(g, 3))[0], np.tile(o[g], 3))[m:2 * m]; return o
    def soft(o, n): f = np.fft.rfft(o); f[n:] = 0; return np.fft.irfft(f, m)
    dy = b.Vh[BV][:, 1] - N0[BV][:, 1]; w = np.abs(N0[BV][:, 1] - top) < .4; dy = np.median(dy[w & (b.arm[BV] < .3)]); y0, y1 = top + dy, low + dy; r0 = soft(ring(P0[s], np.median), 14); G = [np.stack([np.sin(T) * (r0 - e), np.full(m, y0 + h_), zc + np.cos(T) * (r0 - e)], 1) for h_, e in ((.34, .06), (.22, .03), (.10, .012))]; Y = np.linspace(y0, y1, k)
    for j, yy in enumerate(Y): t = j / (k - 1); w = np.abs(B0[:, 1] - yy) < .22; rb = soft(ring(B0[w], np.max), 9) + .13; r = r0 + flare * t; r = np.log(np.exp(12 * r) + np.exp(12 * rb)) / 12 if t > 0 else r; r = mix(r0, r, smooth(0, .30, t)); r = r + .035 * smooth(.05, 1, t) * np.sin(T * 8 + 1.6 * np.sin(T * 3 + seed) + .5 * t); G.append(np.stack([np.sin(T) * r, np.full(m, yy + .015 * t * np.sin(T * 3 + seed)), zc + np.cos(T) * r], 1))
    P = np.concatenate(G); I = np.arange(m); J = (I + 1) % m; F = np.concatenate([np.stack([a * m + I, (a + 1) * m + I, (a + 1) * m + J, a * m + J], 1) for a in range(k + 2)]); q = P - [0, dy, 0]; sh = 1 + .06 * np.sin(np.arctan2(P[:, 0], P[:, 2] - zc) * 8 + 1.6 * np.sin(np.arctan2(P[:, 0], P[:, 2] - zc) * 3 + seed)) * smooth(y0, y1, P[:, 1])
    if ribs: s_ = np.cos(q[:, 0] * ribs * .85 + .6 * noise(q, 1.5, 4)); sh = sh * (1 - .28 * np.clip(-s_, 0, 1))
    def cut(p, c): return c if slit is None else np.where(((np.abs(p[:, 0]) < slit[0] * smooth(top + .1, low, p[:, 1])) & (p[:, 2] > 0))[:, None], lin(slit[1])[None] * .8, c)
    ob = mesh(name + '-tail', P, F, dict(n0=q, col=shade(q, col, var * .55, 6, seed, sh, cut)), mat or fabric(name)); mo = ob.modifiers.new('t', 'SOLIDIFY'); mo.thickness = .03; mo.offset = -1
def skirt(b, col, top, low, mat, off=.1, name='skirt', open_=0, flare=0, seed=2, folds=.05, pattern=None, front=False):
    c = N0[SK].mean(1); f = SK[(c[:, 1] < top) & (c[:, 1] > low - .3) & ((c[:, 2] > -.1) | (not front))]; P, F, n0 = used(b.Vh, f, N0); P = relax_(P, F, 4); r = np.stack([P[:, 0], 0 * P[:, 0], P[:, 2] - .1], 1); P = P + nrm(r) * (off + flare * smooth(top, low, n0[:, 1]))[:, None]; P, F, a = subdivide(P, F, dict(n0=n0), 2); n0 = a['n0']; N = normals(P, F); t = np.arctan2(n0[:, 0], n0[:, 2])
    N = N * np.sign((N * np.stack([P[:, 0], 0 * P[:, 0], P[:, 2] - .1], 1)).sum(1).mean()); P = P + N * (folds * smooth(top, low, n0[:, 1]) * np.sin(t * 9 + 2 * noise(n0, .8, seed)))[:, None]; ok = (n0[:, 1] > low) & ~((np.abs(n0[:, 0]) < open_ * smooth(top - .2, low, n0[:, 1])) & (n0[:, 2] > 0)); F = F[ok[F].all(1)]; P, F, n0 = used(P, F, n0)
    ob = mesh(name, P, F, dict(n0=n0, col=shade(n0, col, .08, 4, seed, 1 + .10 * np.sin(np.arctan2(n0[:, 0], n0[:, 2]) * 9), pattern)), mat or fabric(name)); m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = .03
def relax_(P, F, n): return relax(P, F, n)
def trousers(b, col, off=.10, mat=None, hem=-7.35, boots=None, folds=.045, wide=.06, seed=4, ribs=0, belt=None):
    c = _c0; f = BD[(c[:, 1] < 1.9) & (c[:, 1] > -7.9) & (b.arm[BD].mean(1) < .3)]; keep = lambda n, th, arm, wr: (n[:, 1] < 1.35) & (n[:, 1] > hem); suit(b, f, lambda n: off + wide * smooth(-2.5, -6.5, n[:, 1]) + .04 * smooth(.6, -.4, n[:, 1]), 'trousers', col, mat or fabric('trousers', .85, .25, 120, .25), 10, folds, ribs, .008, 2.6, seed, None, .10, keep)
def shoes(b, col, top=-7.25, sole='#1a1613', off=.075, rough=.45, flare=0, name='shoes', coat=0):
    c = _c0; f = BD[(c[:, 1] < top + .5) & (b.arm[BD].mean(1) < .3)]; P, F, n0 = suit(b, f, lambda n: off + flare * smooth(top - .6, top, n[:, 1]) + .05 * smooth(-7.6, -8.1, n[:, 1]), name, col, plain(name, col, rough, coat=coat, attr='col')[0], 14, .012, 0, 0, 2.2, 5, lambda p, q: np.where((p[:, 1] < p[:, 1].min() + .24 * b.sz)[:, None], lin(sole)[None], q), .05, lambda n, th, arm, wr: n[:, 1] < top, posed=True)
def hands(b, skin, glove=None):
    f = BD[(b.wrist[BD].min(1) > .80) & (b.arm[BD].min(1) > .9)]; P, F, n0 = used(b.Vh, f, N0); P, F, a = subdivide(P, F, dict(n0=n0), 2); n0 = a['n0']; mesh('hand', P, F, dict(n0=n0, col=np.concatenate([np.repeat((lin(glove) if glove else lin(skin) * [1.0, .94, .90])[None], len(P), 0) * (1 + .10 * fbm(n0, 5, 3)[:, None]), np.ones((len(P), 1))], 1)), plain('hand', skin, .5, attr='col')[0])
def legs(b, skin, top=-1, bottom=-8, col=None):                                      # bare or in stockings
    c = _c0; f = BD[(c[:, 1] < top) & (c[:, 1] > bottom) & (b.arm[BD].mean(1) < .3)]; P, F, n0 = used(b.Vh, f, N0); P = P + normals(P, F) * .02; P, F, a = subdivide(P, F, dict(n0=n0), 1); mesh('legs', P, F, dict(n0=a['n0'], col=shade(a['n0'], col or skin, .05)), plain('legs', skin, .6, attr='col')[0])

# ---- from everything that is in the scene to five parts
H = .05                                                                             # the edge of a voxel, in decimetres
HELD = dict(hat=ARM_R, letter=ARM_L)                                                    # what somebody carries
FREE = ('fly',); FINE = ('lash', 'brow', 'fly', 'lens')                               # not drawn at all; drawn, but too fine for the shell
def tris_of(ob):
    me = ob.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]; me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', t); return P, t.reshape(-1, 3)
def strands_of(ob): d = ob.data; q = np.empty(len(d.points) * 3, np.float32); d.position_data.foreach_get('vector', q); n = len(d.curves); return (q.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]).reshape(n, -1, 3)
def sample(P, F, r):                                                                # points on a surface, close enough together to leave no voxel out
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; ar = .5 * np.linalg.norm(np.cross(b - a, c - a), axis=1); m = r.poisson(ar / H ** 2 * 5) + 1; i = np.repeat(np.arange(len(F)), m); u, v = r.random((2, len(i), 1)); s = u + v > 1; u, v = np.where(s, 1 - u, u), np.where(s, 1 - v, v); return a[i] + (b[i] - a[i]) * u + (c[i] - a[i]) * v
class Shape:
    def __init__(self, b, obs, only=()):
        self.b = b; r = np.random.default_rng(1); V = b.Vh; self.lo = np.array([-4.2, V[BV][:, 1].min() - .5, -3.2]); self.n = np.ceil((np.array([4.2, 10.2, 3.6]) - self.lo) / H).astype(int); self.tree = cKDTree(V[BV]); self.tree0 = cKDTree(N0[BV]); n0 = N0[BV]; arm = b.arm[BV]; sg = N0[BV][:, 0] >= 0
        leg = smooth(1.35, -.30, n0[:, 1] + .55 * (np.abs(n0[:, 0]) < .15)) * (arm < .3); self.w1 = np.maximum(arm, leg); self.w2 = np.where(arm > .3, sum(p['fore'] for p in b.parts)[BV], smooth(-2.75, -3.95, n0[:, 1])); self.lab = np.where(arm > .5, np.where(sg, ARM_L, ARM_R), np.where(leg > .55, np.where(sg, LEG_L, LEG_R), TRUNK)); self.n0 = n0
        E = mh.FACES[np.isin(mh.GROUP, ['body', 'helper-l-eye', 'helper-r-eye'])]; body = ndi.binary_fill_holes(self.vox(sample(V, np.concatenate([E[:, [0, 1, 2]], E[:, [0, 2, 3]]]), r))); ix = np.argwhere(body); d, i = self.tree.query(self.at(ix)); L = np.full(self.n, -1, np.int8); L[tuple(ix.T)] = self.lab[i]; self.occ = [L == k for k in range(5)]; self.obs = [[] for _ in range(5)]
        for sd, a, l, hip in ((1, ARM_L, LEG_L, 0), (-1, ARM_R, LEG_R, 1)):          # a round end at the joint, so that nothing opens when it bends
            p = b.parts[0 if sd > 0 else 1]; self.joint = getattr(self, 'joint', []) + [(a, p['S'], sd)]; self.ball(l, b.hip[hip] + np.array([sd * -.02, -.45, .08]) * b.sz, .66 * b.big_leg * b.sz)
        skin_ = []; hair_ = []; cp_ = []; cc_ = []
        for ob in obs:
            nm = ob.name.split('.')[0]
            if nm in FREE: bpy.data.objects.remove(ob); continue
            if ob.type == 'CURVES':
                S = strands_of(ob); self.obs[TRUNK].append(ob)
                if nm not in FINE: hair_.append(S[::3].reshape(-1, 3))
                if nm in FINE: continue
                t = np.linspace(0, 1, 4)[None, None, :-1, None]; Q = (S[:, :-1, None] * (1 - t) + S[:, 1:, None] * t).reshape(-1, 3); ij = np.floor((Q - self.lo) / H).astype(int); ok = ((ij >= 0) & (ij < self.n)).all(1); C = np.zeros(self.n, np.float32); np.add.at(C, tuple(ij[ok].T), 1); C = ndi.gaussian_filter(C, .9); th = np.percentile(C[C > .3], 80) * HAIRCUT.get(nm, .16); self.occ[TRUNK] |= C > th; continue
            P, T = tris_of(ob)
            if nm.endswith('-tail') or nm == 'skirt': self.occ[TRUNK] |= self.solid(self.vox(sample(P, T, r)))
            if nm == 'apron': self.occ[TRUNK] |= ndi.binary_dilation(self.vox(sample(P, T, r)), iterations=2)
            if nm not in FINE: skin_.append(P)
            a = ob.data.attributes.get('col')
            if a and a.domain == 'POINT' and nm not in FINE and nm not in ('hand', 'apron'): c = np.empty(len(P) * 4, np.float32); a.data.foreach_get('color', c); cp_.append(P); cc_.append(c.reshape(-1, 4))
            if nm.endswith('-tail') or nm in ('skirt', 'apron') or nm in only: lab = np.full(len(T), TRUNK)
            elif nm in HELD: lab = np.full(len(T), HELD[nm]); soft = lab < 0
            else:
                a0 = ob.data.attributes.get('n0'); d, i = self.tree0.query(self.read0(a0, len(P))[T].mean(1)) if a0 else self.tree.query(P[T].mean(1)); lab = self.lab[i]; soft = (self.w1[i] > .12) & (self.w1[i] < .9)
            for k in np.unique(lab):
                sel = lab == k
                if k != TRUNK: sel = sel | (soft & (np.sign(P[T].mean(1)[:, 0]) == (1 if k in (ARM_L, LEG_L) else -1)) & ((P[T].mean(1)[:, 1] > 2.5) == (k in (ARM_L, ARM_R))))
                if nm not in FINE: self.occ[k] |= self.vox(sample(P, T[sel], r))
            if len(np.unique(lab)) == 1: self.obs[lab[0]].append(ob)
            else:
                for k in np.unique(lab): self.obs[k].append(self.cut(ob, lab, k, T))
                ob.hide_render = True
        self.cp, self.cc = np.concatenate(cp_), np.concatenate(cc_); self.caps(np.concatenate(skin_)); self.hair = cKDTree(np.concatenate(hair_)) if hair_ else None
        for l in (LEG_L, LEG_R):                                                      # shoes with a flat sole
            y = np.where(self.occ[l].any((0, 2)))[0].min(); m = max(3, int(.34 * b.sz / H)); self.occ[l][:, y:y + m] |= self.occ[l][:, y:y + m].any(1)[:, None]
    def read0(self, a, n): q = np.empty(n * 3, np.float32); a.data.foreach_get('vector', q); return q.reshape(-1, 3)
    def caps(self, G):                                                                 # the shoulders: as round as the coat over them, on the arm and, a little smaller, on the trunk
        for a, S, sd in self.joint:
            d = G - S; r = np.linalg.norm(d, axis=1); u = d / np.maximum(r, 1e-6)[:, None]; w = (u @ nrm(np.array([sd * .75, .66, 0]))) > .80; w &= r < 1.4 * self.b.sz; R = np.percentile(r[w], 40) if w.sum() > 20 else .6 * self.b.sz; self.ball(a, S, R - .03); self.ball(TRUNK, S, R - .09)
            t = np.linspace(0, math.pi, 13)[1:-1]; q = np.linspace(0, 2 * math.pi, 24, endpoint=False); u = np.concatenate([[[0, 1, 0]], np.stack([np.sin(t)[:, None] * np.cos(q), np.repeat(np.cos(t)[:, None], 24, 1), np.sin(t)[:, None] * np.sin(q)], -1).reshape(-1, 3), [[0, -1, 0]]]); j = np.arange(24); k = (j + 1) % 24; F = [[0, 1 + b_, 1 + a_, 1 + a_] for a_, b_ in zip(j, k)] + [[1 + i * 24 + a_, 1 + i * 24 + b_, 25 + i * 24 + b_, 25 + i * 24 + a_] for i in range(10) for a_, b_ in zip(j, k)] + [[265, 241 + a_, 241 + b_, 241 + b_] for a_, b_ in zip(j, k)]
            P = S + u * (R - .10); near = np.linalg.norm(self.cp - S, axis=1) < R + .45; c = np.median(self.cc[near], 0) if near.any() else np.array([.5, .5, .5, 1]); o = mesh('cap', P, F, dict(col=np.repeat(c[None], len(P), 0)), fabric('cap', .85, .2, 60, .2)); self.obs[a].append(o); self.obs[TRUNK].append(o)      # the same in the pictures: no look into an empty sleeve
    def solid(self, v):                                                                # what hangs around the legs is filled, so that the shell is no thin sheet
        ys = np.where(v.any((0, 2)))[0]
        for y in ys: q = ndi.binary_closing(np.pad(v[:, y], 14), np.hypot(*np.mgrid[-12:13, -12:13]) <= 12)[14:-14, 14:-14]; v[:, y] = ndi.binary_fill_holes(q | v[:, y])
        return v
    def at(self, i): return self.lo + (i + .5) * H
    def vox(self, P): v = np.zeros(self.n, bool); i = np.floor((P - self.lo) / H).astype(int); ok = ((i >= 0) & (i < self.n)).all(1); v[tuple(i[ok].T)] = True; return v
    def ball(self, k, c, r): i = np.floor((c - r - self.lo) / H).astype(int); j = np.ceil((c + r - self.lo) / H).astype(int); g = np.stack(np.meshgrid(*[np.arange(a, b_) for a, b_ in zip(i, j)], indexing='ij'), -1); m = np.linalg.norm(self.at(g) - c, axis=-1) < r; self.occ[k][tuple(g[m].T)] = True
    def cut(self, ob, lab, k, T):                                                      # a copy of the object with the faces of one part, and a little more at the seam
        me = ob.data; q = np.zeros(len(me.polygons), int); tp = np.empty(len(me.loop_triangles), int); me.loop_triangles.foreach_get('polygon_index', tp); keep = np.zeros(len(me.polygons), bool); keep[tp[lab == k]] = True; vs = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vs); ls = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', ls); own = np.repeat(np.arange(len(ls)), ls)
        for _ in range(4): t = np.zeros(len(me.vertices), bool); t[vs[keep[own]]] = True; keep = np.bincount(own, t[vs], len(ls)) > 0
        import bmesh; o = ob.copy(); o.data = me.copy(); bpy.context.scene.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.where(~keep)[0]], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
    def shell(self, k):
        v = ndi.binary_closing(np.pad(self.occ[k], 4), ndi.generate_binary_structure(3, 1), 3)[4:-4, 4:-4, 4:-4] | self.occ[k]; v = ndi.binary_fill_holes(v); lb, n = ndi.label(v)
        if n > 1: s = ndi.sum(v, lb, range(1, n + 1)); v = np.isin(lb, 1 + np.where(s > max(60, s.max() * .002))[0])
        self.occ[k] = v; g = ndi.gaussian_filter(np.pad(v, 2).astype(np.float32), .85); P, F, _, _ = measure.marching_cubes(g, .40); F = F[:, ::-1]; P = self.lo + (P - 2 + .5) * H; n_ = tnorm(P, F); c = P + n_ * H
        i = np.clip(np.floor((c - self.lo) / H).astype(int), 0, self.n - 1); F = F if v[tuple(i.T)].mean() < .5 else F[:, ::-1]; return P, F
HAIRCUT = {}
def low(P, F, tris):
    ob = mesh('d', P, F, smooth_=False); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / len(F)); d.use_collapse_triangulate = True; e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); n = len(me.vertices); q = np.empty(n * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]; f = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, 3); e.to_mesh_clear(); o = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(o); return q, f
def split(P, F, y, over=.08):                                                        # two meshes that overlap a little at a height
    c = P[F][..., 1]; out = []
    for m in (c.min(1) < y + over, c.max(1) > y - over): f = F[m]; q, g = used(P, f)[:2]; out.append((q, g))
    return out

# ---- the pictures: straight on, from four sides, in a light that comes from everywhere
VIEWS = dict(front=(0, 0, 1), left=(1, 0, 0), right=(-1, 0, 0), back=(0, 0, -1))
def photo(obs, box, view, px, path, samples=40):                                       # box: lo, hi of the part; px: pixels to a decimetre
    sc = bpy.context.scene; d = np.array(VIEWS[view], float); lo, hi = map(np.array, box); c = (lo + hi) / 2; ax = np.cross([0, 1, 0], d); w = abs((hi - lo) @ np.abs(ax)); h = hi[1] - lo[1]; W, HH = max(4, int(math.ceil(w * px))), max(4, int(math.ceil(h * px)))
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVES'): o.hide_render = o not in obs
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(W, HH) / px; cam.data.clip_end = 100; cam.location = Vector(B((c + d * 30)[None])[0]); aim(cam, c); sc.render.resolution_x, sc.render.resolution_y = W * SS, HH * SS; sc.render.filepath = path; sc.cycles.samples = samples
    bpy.ops.render.render(write_still=True); q = cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255; bpy.data.objects.remove(cam); a = q[..., 3:]; q = np.concatenate([q[..., :3] * 1.0, a], -1); q = cv2.resize(np.concatenate([q[..., :3] * a, a], -1), (W, HH), interpolation=cv2.INTER_AREA); a = q[..., 3]; rgb = q[..., :3] / np.maximum(a, 1e-3)[..., None]; ok = a > .75
    if not ok.any(): ok = a >= a.max()
    i = ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True); rgb = rgb[tuple(i)]; return np.clip(rgb, 0, 1), (c, ax, W, HH, px)
SS = 2
def world(strength=.78):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = strength; w.cycles_visibility.glossy = False; bpy.context.scene.view_settings.view_transform = 'Standard'; bpy.context.scene.view_settings.look = 'None'
    for d, e in (((.35, 1.0, .9), .75),): l = bpy.data.lights.new('sun', 'SUN'); l.energy = e; l.angle = 1.6; o = bpy.data.objects.new('sun', l); o.location = Vector(B(np.array(d)[None] * 20)[0]); aim(o, (0, 0, 0)); bpy.context.scene.collection.objects.link(o)
def pack(sizes, W):                                                                   # shelves, the highest first
    o = sorted(range(len(sizes)), key=lambda i: -sizes[i][1]); at = [None] * len(sizes); x = y = h = 0
    for i in o:
        w, k = sizes[i]
        if x + w > W: x = 0; y += h; h = 0
        at[i] = (x, y); x += w; h = max(h, k)
    return at, y + h

# ---- a person
FIG = {}
def figure(name, src, height, which=0, big_leg=1, style={}, hair_={}, only=(), under=(), clear=None):
    def deco(f): FIG[name] = dict(src=src, height=height, which=which, extra=f, big_leg=big_leg, style=style, hair=hair_, only=only, under=under, clear=clear); return f
    return deco
TRIS = {'head': 2300, 'body': 1150, ARM_L: 400, ARM_R: 400, LEG_L: 320, LEG_R: 320}
PX = {'head': dict(front=72, left=46, right=46, back=30), 'body': dict(front=40, left=24, right=24, back=20), ARM_L: dict(front=30, left=28, right=16, back=18), ARM_R: dict(front=30, left=16, right=28, back=18), LEG_L: dict(front=20, left=18, right=10, back=12), LEG_R: dict(front=20, left=10, right=18, back=12)}
def under(b, obs):
    import bmesh; t = cKDTree(N0[BV])
    for ob in obs:
        P, _ = tris_of(ob); a = ob.data.attributes['n0']; q = np.empty(len(P) * 3, np.float32); a.data.foreach_get('vector', q); d, i = t.query(q.reshape(-1, 3)); arm = b.arm[BV][i]; wr = b.wrist[BV][i]; ok = np.where(arm > .5, wr > .72, (np.abs(P[:, 0]) < .95 * b.sz) & (P[:, 2] > .2)); bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[j] for j in np.where(~ok)[0]], context='VERTS'); bm.to_mesh(ob.data); bm.free()
def build(name):
    G_ = FIG[name]; t0 = time.time(); setup(64, 16); marks.clear(); busts.clear(); STYLE.clear(); STYLE.update(G_['style']); HAIRCUT.clear(); HAIRCUT.update(G_['hair'])
    for m in (wear, cast, crew): m.cloth = cloth
    cut = G_['clear']; cast.short = (lambda b, *a, **k: hair.short(b, *a, **{**k, 'clear': cut})) if cut else hair.short
    cast.E[G_['src']]['f'](); obs = list(bpy.data.objects); ends = marks + [{o.name for o in obs}]; mine = [o for o in obs if o.name in ends[G_['which'] + 1] - ends[G_['which']]]
    for o in obs:
        if o not in mine: bpy.data.objects.remove(o)
    if G_['under']: under(busts[G_['which']], [o for o in mine if o.name.split('.')[0] in G_['under']])
    b = busts[G_['which']]; b.big_leg = G_['big_leg']; G_['extra'](b); obs = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVES')]; print(name, len(obs), 'things', round(time.time() - t0, 1), 's', flush=True); return b, obs
def make(name, save=True):
    t0 = time.time(); b, obs = build(name); S = Shape(b, obs, FIG[name]['only']); world(); [setattr(n.inputs['Sheen Weight'], 'default_value', .06) for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED']; V = b.Vh; y0 = min(V[BV][:, 1].min(), np.argwhere(S.occ[LEG_L]).min(0)[1] * H + S.lo[1]); top = V[BV][:, 1].max(); k = FIG[name]['height'] / (top - y0); toM = lambda P: (P - [0, y0, .15]) * k
    pieces = []; print('   shaped', round(time.time() - t0, 1), 's', flush=True)
    for part in range(5):
        P, F = S.shell(part)
        if part == TRUNK: lo_, hi_ = split(P, F, b.ny - .39 * b.sz); pieces += [('body', part, *low(*lo_, TRIS['body'])), ('head', part, *low(*hi_, TRIS['head']))]
        else: pieces.append((part, part, *low(P, F, TRIS[part])))
    shots, sizes, keys = {}, [], []
    for key, part, P, F in pieces:
        box = (P.min(0) - .06, P.max(0) + .06)
        for v in VIEWS: img, how = photo(S.obs[part], box, v, PX[key][v], f'{TMP}{name}.png'); shots[key, v] = (img, how); keys.append((key, v)); sizes.append((img.shape[1] + 2, img.shape[0] + 2))
    W = 512; at, HT = pack(sizes, W); HT = int(math.ceil(HT / 16) * 16); A = np.zeros((HT, W, 3), np.float32); A[:] = .5; pos = {}
    for (key, v), (x, y) in zip(keys, at): img = shots[key, v][0]; h, w = img.shape[:2]; A[y:y + h + 2, x:x + w + 2] = np.pad(img, ((1, 1), (1, 1), (0, 0)), 'edge'); pos[key, v] = (x + 1, y + 1)
    out = []; base = 0; print('   photographed', round(time.time() - t0, 1), 's', flush=True)
    for key, part, P, F in pieces:
        N = tnorm(P, F); fn = nrm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])); c = P[F].mean(1); sc = []; occ = S.occ[part]
        for v, d in VIEWS.items():                                                   # which picture shows a triangle best, and is nothing in front of it?
            d = np.array(d, float); ax = 0 if d[0] else 2; sg = d[ax]; g = np.moveaxis(occ, ax, 0); g = g[::-1] if sg > 0 else g; first = np.argmax(g, 0); first = np.where(g.any(0), first, 9999); i = np.clip(np.floor((c - S.lo) / H).astype(int), 0, S.n - 1); o = [z for z in range(3) if z != ax]; dep = first[i[:, o[0]], i[:, o[1]]]; mine = (S.n[ax] - 1 - i[:, ax]) if sg > 0 else i[:, ax]; hid = (mine - dep) * H > .16
            sc.append(fn @ d * (1.25 if v == 'front' else .8 if v == 'back' else 1) - 1.2 * hid)
        best = np.argmax(np.array(sc), 0)
        for j, v in enumerate(VIEWS):
            f = F[best == j]
            if not len(f): continue
            q, g = used(P, f)[:2]; n = N[np.unique(f)]; img, (cc, ax, w, h, px) = shots[key, v]; x, y = pos[key, v]; uv = np.stack([(q - cc) @ ax * px + w / 2 + x, -(q[:, 1] - cc[1]) * px + h / 2 + y], 1) / [W, HT]
            ids = np.where(S.lab == part)[0]; dd, i = cKDTree(V[BV][ids]).query(q, 4); i = ids[i]; ww = 1 / (dd + .02); ww /= ww.sum(1, keepdims=True); w2 = (S.w2[i] * ww).sum(1) if part else np.zeros(len(q)); w1 = np.ones(len(q)) if part else np.zeros(len(q)); hd = np.maximum(smooth(b.ny - .10 * b.sz, b.ny + .50 * b.sz, q[:, 1]), smooth(.24, .10, S.hair.query(q)[0]) if S.hair else 0) if part == TRUNK else np.zeros(len(q)); limb = {TRUNK: 0, LEG_L: 2, LEG_R: 1, ARM_L: 4, ARM_R: 3}[part]
            out.append((toM(q), n, uv, np.stack([np.full(len(q), limb), w1 * 255, w2 * 255, hd * 255], 1), g + base)); base += len(q)
    P, N, U, Q, F = (np.concatenate(z) for z in zip(*out)); p = b.parts[0]; J = lambda q: toM(np.array(q)); neck_ = toM(V[mh.ids('joint-neck')].mean(0)); JO = [FIG[name]['height'], *J(b.hip[0]), *J(b.knee[0]), *J(p['S']), *J(p['E']), J(p['H'])[1], *neck_[1:], P[:, 1].max()]
    img = (np.clip(A, 0, 1) * 255).astype(np.uint8); cv2.imwrite(f'{TMP}{name}-atlas.png', img)
    if save:
        nv, nf = len(P), len(F); data = struct.pack('<4sII17f', b'CAST', nv, nf, *JO) + np.concatenate([np.round(P * 10000).astype('<i2'), np.zeros((nv, 1), '<i2')], 1).tobytes() + np.concatenate([np.round(N * 127).astype(np.int8), np.zeros((nv, 1), np.int8)], 1).tobytes() + np.round(np.clip(U, 0, 1) * 65535).astype('<u2').tobytes() + np.round(Q).astype(np.uint8).tobytes() + F.astype('<u2').tobytes(); assert np.abs(P).max() < 3.27 and nv < 65536; open(OUT + name + '.bin', 'wb').write(data)
        from PIL import Image; Image.fromarray(img[..., ::-1]).save(OUT + name + '.webp', quality=84, method=6)
        print(f'   {name}: {nv} vertices, {nf} triangles, {len(data) // 1024} KB and {os.path.getsize(OUT + name + ".webp") // 1024} KB, picture {W} x {HT}, {round(time.time() - t0)} s', flush=True)
    return b, S, pieces

WOOL = lambda: fabric('w2', .92, .6, 45, .4)
JEANS = lambda: fabric('denim', .85, .25, 140, .35)
def hand_at(b, sd): p = b.parts[0 if sd > 0 else 1]; return p['H'], nrm(p['H'] - p['E'])
@figure('tomas', 'tomas', 1.76, style=dict(sweater=dict(hem=1.0, tail=-.25, flare=.02)), clear=lambda n: n[:, 1] < 7.9 - .75 * smooth(.6, -.7, n[:, 2]))
def f(b): trousers(b, '#4a4034', .12, hem=-4.7); shoes(b, '#2c3a34', top=-4.3, off=.17, flare=.10, coat=.3, rough=.4); hands(b, '#cb9270')
@figure('mia', 'mia', 1.38, style=dict(tee=dict(hem=.2), coat=dict(hem=1.0, tail=-1.6, cuff=.84, flare=.34)), hair_=dict(tail=.10), under=('tee',))
def f(b): trousers(b, '#3f5f86', .10, JEANS(), hem=-5.0); shoes(b, '#b8382b', top=-4.6, off=.17, flare=.12, coat=.5, rough=.3); hands(b, '#c98d63')
@figure('ingrid', 'ingrid', 1.72, style=dict(parka=dict(hem=1.0, tail=-1.2, flare=.20)), under=('sweater',))
def f(b): trousers(b, '#33485e', .09, JEANS(), hem=-6.6); shoes(b, '#6b4a2e', top=-6.3, off=.13, flare=.05); hands(b, '#e0af92')
@figure('odette', 'vales', 1.60, 0, style=dict(cardigan=dict(hem=1.0, tail=-.1, flare=.10)), under=('shirt',))
def f(b): skirt(b, '#5a5068', 1.2, -4.2, fabric('tweed', .85, .3, 90, .3), .10, flare=.22); legs(b, '#c9a48c', 0, -7.6, '#b08d7a'); shoes(b, '#4a3040', top=-7.5, off=.06, rough=.35); hands(b, '#dfab8b')
@figure('henry', 'vales', 1.79, 1, style=dict(shirt=dict(cuff=.95), blazer=dict(hem=1.0, tail=-.55, flare=.08, cuff=.88, slit=(.34, '#b8a684'))), under=('shirt',))
def f(b): trousers(b, '#b8a684', .10, hem=-7.3); shoes(b, '#5a3a26', top=-7.1, off=.09, rough=.35); hands(b, '#d39c7b')
@figure('bruno', 'bruno', 1.74, style=dict(jacket=dict(hem=1.0, tail=-.3, flare=.05)), clear=lambda n: n[:, 1] < 8.0 - .60 * smooth(.6, -.7, n[:, 2]))
def f(b):
    have = {o.name for o in bpy.data.objects}; kerchief(b, '#f1ece0', front=8.06, back=7.50, off=.15, dots='#b8382b', high=.09); import bmesh      # behind, where no portrait looks, the head comes through the cloth
    for o in [o for o in bpy.data.objects if o.name not in have]: P, _ = tris_of(o); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(P[:, 2] > -.05)[0]], context='VERTS'); bm.to_mesh(o.data); bm.free()
    trousers(b, '#3d4650', .12, hem=-7.3); skirt(b, '#f3eee2', 1.35, -3.4, fabric('apron', .85, .2, 90, .25), .34, 'apron', front=True, folds=.03); shoes(b, '#26211e', top=-7.0, off=.12); hands(b, '#cc8f68')
@figure('vivian', 'vivian', 1.74, style=dict(shirt=dict(cuff=.96), blazer=dict(hem=1.0, tail=-.45, flare=.10, cuff=.89, slit=(.26, '#15161a'))), under=('shirt',))
def f(b): trousers(b, '#15161a', .07, fabric('suit3', .7, .3, 110, .12), hem=-7.35, wide=.12); shoes(b, '#0d0d10', top=-7.2, off=.05, rough=.2, coat=.6); hands(b, '#dba98c')
@figure('rosa', 'rosa', 1.71, style=dict(suit=dict(hem=-7.3, wide=-.09, cuff=.92)))
def f(b): shoes(b, '#23292e', top=-6.9, off=.09, rough=.6); hands(b, '#8b5838')
@figure('bank', 'k:Silas', 1.79, style=dict(shirt=dict(cuff=.95), jacket=dict(hem=1.0, tail=-.55, flare=.08, cuff=.88, slit=(.30, '#555c63'))), under=('shirt',))
def f(b):
    trousers(b, '#555c63', .10, fabric('suit4', .75, .3, 110, .14), hem=-7.3); shoes(b, '#191613', top=-7.1, off=.09, rough=.25, coat=.5); hands(b, '#dcae92')
    c, d = hand_at(b, -1); c = c + np.array([-.10, -.95, .25]); R = [(.02, .02, .0), (.50, .56, .0), (.60, .68, -.05), (.62, .70, -.32), (.66, .74, -.46), (1.02, 1.14, -.50), (1.04, 1.16, -.46), (.68, .76, -.40)]; P, F = lathe([(x, z, y, 0, 0) for x, z, y in R], 40); q = align(np.array([0, 1, 0]), np.array([-1, .12, .15])); P, F = refine(P, F, 1); P = P @ q.T + c; mesh('hat', P, F, dict(col=shade(P, '#3b4046', .06)), fabric('felt', .9, .4, 60, .2))
    c, d = hand_at(b, 1); c = c + np.array([.02, -1.0, .35]); x, y, z = .035, .42, .62; P = np.array([[i, j, k] for i in (-x, x) for j in (-y, y) for k in (-z, z)], float); F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]; mesh('letter', P + c, F, dict(col=np.tile([*lin('#efe6cf'), 1], (8, 1))), fabric('paper', .9, .1, 60, .05), False)

if __name__ == '__main__':
    if sys.argv[1:2] == ['list']:
        for n in FIG: b, obs = build(n); print('  ', ' '.join(sorted({o.name.split('.')[0] for o in obs})), flush=True)
    else:
        for n in sys.argv[1:] or list(FIG): make(n)
