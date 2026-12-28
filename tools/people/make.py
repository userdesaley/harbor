# Renders portraits and writes them to faces/:  python3 make.py [size=576] [s=64] [names from cast.py, crew.py and extra.py ...]
import sys, time
from wear import *
import cast, crew, extra, finish as fin
from PIL import Image
MAIN = ['tomas', 'mia', 'ingrid', 'vales', 'bruno', 'vivian', 'rosa', 'radio', 'k:Marta', 'k:Silas', 'k:Nell Quayle', 'k:Hugo Sands', 'k:Walt Gannet']      # those who are shown large
for q in ('raw', 'done'): os.makedirs(D + q, exist_ok=True)
def keep(n, px):                                                                  # the file the game loads: faces/nell-quayle.webp
    f = {'k:Marta': 'marta', 'k:Silas': 'bank'}.get(n, n.replace('k:', '').lower().replace(' ', '-')); Image.open(D + f'done/{n}.png').convert('RGB').resize((px, px), Image.LANCZOS).save(D + f'../../faces/{f}.webp', quality=80, method=6)
args = [a for a in sys.argv[1:] if '=' not in a]; kw = dict(a.split('=') for a in sys.argv[1:] if '=' in a); size = int(kw.get('size', 384)); samples = int(kw.get('s', 28)); names = args or list(cast.E)
for n in names:
    P = cast.E[n]; t = time.time(); setup(size, samples)
    try: B_ = P['f']()
    except Exception as e:
        import traceback; traceback.print_exc(); print('FAILED', n); continue
    t1 = time.time(); fr = dict(wide=P.get('wide', 1)); fr.update(P.get('frame', {}))
    if len(B_) > 1: two = B_[0]; two.eyes = [B_[0].eyes[0], B_[1].eyes[1]]; two.P = np.concatenate([q.P for q in B_]); two.n0 = np.concatenate([q.n0 for q in B_]); fr.setdefault('x', 0)
    shoot(B_[0], D + f'raw/{n}.png', P['light'], fr, P.get('power', 1)); fin.finish(D + f'raw/{n}.png', P['plate'], D + f'done/{n}.png', P['crop'], **P.get('fin', {})); 
    if n == 'k:Nell Quayle':                                                       # nobody met yet: her outline in the fog
        import cv2; q = cv2.imread(D + f'raw/{n}.png', cv2.IMREAD_UNCHANGED); h = q.shape[0]; y = np.linspace(0, 1, h)[:, None, None]; q[..., :3] = (np.array([112, 96, 78]) * (1 - .35 * y)).astype(np.uint8); cv2.imwrite(D + 'raw/hidden.png', q); fin.finish(D + 'raw/hidden.png', 'dawn', D + 'done/hidden.png', (.3, .3, .5), blur=22, paint=0, sharp=0, wrap=.55, sat=.35, vig=.15); keep('hidden', 160)
    keep(n, 448 if n in MAIN else 288); print(n, 'built', round(t1 - t, 1), 'all', round(time.time() - t, 1), flush=True)
