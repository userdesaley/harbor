# The free (CC0) MakeHuman base body: load it, morph it, and find the parts of the face.
import json, gzip, os, glob, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'; SRC = os.environ.get('HUMANS', HERE + 'src') + '/'                # clones of makehuman and mpfb2, see docs/PEOPLE.md
MH = SRC + 'makehuman/makehuman/data/'; MP = SRC + 'mpfb2/src/mpfb/data/'; CACHE = HERE + 'cache/'
os.makedirs(CACHE, exist_ok=True)

def _load():
    p = CACHE + 'base.npz'
    if os.path.exists(p):
        d = np.load(p, allow_pickle=True); return d['V'], d['F'], d['T'], d['UV'], d['G']
    V, UV, F, T, G, g = [], [], [], [], [], ''
    for line in open(MH + '3dobjs/base.obj'):
        q = line.split()
        if not q: continue
        if q[0] == 'v': V.append([float(x) for x in q[1:4]])
        elif q[0] == 'vt': UV.append([float(x) for x in q[1:3]])
        elif q[0] == 'g': g = q[1]
        elif q[0] == 'f':
            a = [x.split('/') for x in q[1:]]; a = a + a[-1:] if len(a) == 3 else a
            F.append([int(x[0]) - 1 for x in a]); T.append([int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in a]); G.append(g)
    V, F, T, UV, G = np.array(V), np.array(F), np.array(T), np.array(UV), np.array(G)
    np.savez(p, V=V, F=F, T=T, UV=UV, G=G); return V, F, T, UV, G
BASE, FACES, FUV, UV, GROUP = _load()

_t = {}
def target(name):
    if name not in _t:
        p = CACHE + name.replace('/', '__') + '.npz'
        if os.path.exists(p): d = np.load(p); _t[name] = d['i'], d['d']
        else:
            f = MH + 'targets/' + name + '.target'; a = [l.split() for l in open(f) if l.strip() and l[0] != '#']
            i, d = np.array([int(x[0]) for x in a], dtype=int), np.array([[float(y) for y in x[1:4]] for x in a], dtype=float).reshape(-1, 3); np.savez(p, i=i, d=d); _t[name] = i, d
    return _t[name]
def has(name): return os.path.exists(MH + 'targets/' + name + '.target')
def both(name): return ['l-' + name, 'r-' + name]

def ages(y):
    a = (y - 1) / 48 if y < 25 else (y - 25) / 130 + 0.5
    if a < 0.5: young = max(0, (a - 0.1875) * 3.2); child = max(0, min(1, 5.333 * a) - young); return dict(baby=max(0, 1 - a * 5.333), child=child, young=young, old=0)
    return dict(baby=0, child=0, young=2 - 2 * a, old=max(0, 2 * a - 1))
def tri(v, lo, mid, hi):                                                          # -1..1 to weights of three shapes
    return {lo: max(0, -v), mid: 1 - abs(v), hi: max(0, v)}

def human(age=30, male=1.0, race=None, muscle=0.0, weight=0.0, shape=None, expr=None):
    V = BASE.copy(); race = race or {'caucasian': 1}; s = sum(race.values())
    def add(name, w):
        if abs(w) < 1e-4: return
        i, d = target(name); V[i] += d * w
    for a, wa in ages(age).items():
        for g, wg in (('male', male), ('female', 1 - male)):
            for r, wr in race.items(): add(f'macrodetails/{r}-{g}-{a}', wa * wg * wr / s)
            for m, wm in tri(muscle, 'min', 'average', 'max').items():
                for w, ww in tri(weight, 'min', 'average', 'max').items(): add(f'macrodetails/universal-{g}-{a}-{m}muscle-{w}weight', wa * wg * wm * ww)
    # shape: 'nose/nose-hump': 0.4 or, for a pair of sides, 'cheek/*cheek-bones': -0.3. A plus takes the -incr (or second) target, a minus the -decr one.
    PAIR = [('decr', 'incr'), ('down', 'up'), ('in', 'out'), ('backward', 'forward'), ('concave', 'convex'), ('compress', 'uncompress')]
    for k, w in (shape or {}).items():
        for side in (('l-', 'r-') if '*' in k else ('',)):
            n = k.replace('*', side); done = False
            for lo, hi in PAIR:
                t = f'{n}-{hi if w > 0 else lo}'
                if has(t): add(t, abs(w)); done = True; break
            if not done:
                assert has(n), n; add(n, w)
    for k, w in (expr or {}).items():                                              # expressions exist for each race
        for side in (('left', 'right') if '*' in k else ('',)):
            for r, wr in race.items(): add(f'expression/units/{r}/{k.replace("*", side)}', w * wr / s)
    return V

def ids(group): return np.unique(FACES[GROUP == group])
def center(V, group): return V[ids(group)].mean(0)
def region(name):                                                                  # faces of a part, as vertices with a weight 0..1 by how many of their faces belong to it
    d = json.load(gzip.open(MP + f'uv_layers/{name}.json.gz')); f = np.array([int(k) for k in d]); return f
if __name__ == '__main__':
    V = human(30); print(V.min(0), V.max(0)); H = [center(V, g) for g in ('joint-head', 'joint-l-eye', 'joint-r-eye', 'joint-mouth', 'joint-jaw', 'joint-neck', 'joint-head-2')]
    for g, h in zip(('head', 'l-eye', 'r-eye', 'mouth', 'jaw', 'neck', 'head-2'), H): print(g, h.round(3))
    f = region('scalp_solid'); print('scalp faces', f.min(), f.max(), set(GROUP[f])); print('lips', set(GROUP[region('lips_solid')]))
    b = np.unique(FACES[GROUP == 'body']); print('body', len(b), 'groups', sorted(set(GROUP))[:8])
