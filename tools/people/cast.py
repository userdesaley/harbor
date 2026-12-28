# The people of the harbor: who they are, as numbers.
from wear import *
import finish as fin
E = {}
def person(name, plate, crop, light='day', **k):
    def deco(f): E[name] = dict(f=f, plate=plate, crop=crop, light=light, **k); return f
    return deco
def eyes(b, color, off=(0, 0), **k):                                               # they look at the camera, or a little past it
    m = np.array(b.eyes).mean(0); cam = np.array([off[0] * 12, m[1] + .3 + off[1] * 12, m[2] + 13]);
    for i in (0, 1): eye(b, i, color, cam - b.eyes[i], **k)
KNIT = lambda: fabric('wool', .92, .6, 45, .4)
SMILE = {'mouth-corner-puller': .55, 'eyebrows-*-up': .10}

@person('tomas', 'piergold', (.6, .75, .60), 'gold', wide=.86)
def tomas():
    b = Bust(dict(age=66, male=1, muscle=.2, weight=.25, skin='#cb9270', body=-10, pose=(18, 3, 3), lines=dict(forehead=.6, crow=1, frown=.35, fold=.6, bag=.6, rough=.5), weather=.8, spots=.4, tired=.45, stubble=.35, seed=3, hair=dict(color='#8a8781', shade=.3, recede=.6),
        shape={'nose/nose-scale-horiz': .45, 'nose/nose-hump': .35, 'nose/nose-width3': .3, 'ears/*ear-scale': .5, 'chin/chin-width': .3, 'eyes/*eye-scale': .35, 'eyebrows/eyebrows-trans': .3, 'cheek/*cheek-volume': .4}, expr={'mouth-corner-puller': .55, 'eye-*-opened-up': .42, 'eyebrows-left-up': .35}))
    b.build(CREW); eyes(b, '#5b7f8f'); brows(b, '#a09c94', grey=.5, thick=1.35, length=.12, w=.0042, wild=.32, raise_=.01); lashes(b, '#5a4a40', .8); beard(b, '#908b83', grey=.75, length=.46, count=12000); short(b, '#8a8781', grey=.8, recede=.6, length=.30, clear=lambda n: n[:, 1] < 7.9)
    cloth(b, CREW, .07, name='sweater', col='#2f4a63', ribs=62, folds=.035, mat=KNIT()); rollneck(b, '#2f4a63', mat=KNIT()); beanie(b, '#a93226', front=8.0, high=.26, slouch=.16); return [b]

@person('mia', 'pier', (.85, .6, .55), 'day', wide=.95)
def mia():
    b = Bust(dict(age=10, male=0, race={'asian': .45, 'caucasian': .4, 'african': .15}, weight=.1, skin='#c98d63', body=10, pose=(-16, -5, 2), blush=1.0, freckles=.55, tired=.1, seed=5, rough=.48, hair=dict(color='#2c1a10', shade=.6), lipcolor='#b5655a', lipmix=.6,
        shape={'eyes/*eye-scale': .5, 'cheek/*cheek-volume': .5, 'nose/nose-scale-horiz': -.1}, expr={'mouth-corner-puller': .62, 'eye-*-opened-up': .3, 'eyebrows-*-up': .2}))
    b.build(CREW); teeth(b); eyes(b, '#4a2c18'); brows(b, '#3d2617', count=230, thick=.62, length=.07, w=.0027); lashes(b, '#1a100a', 1.15)
    for sd in (1, -1): T = swept(b, '#3a2215', (.86 * sd, 7.62, .22), count=8000, part=lambda q, sd=sd: q[:, 0] * sd > .01 * noise(q, 12, 3), light='#6a3f22', lightmix=.12, fly=.1); tail(b, T, '#3a2215', count=2400, length=.95, away=(sd * .9, -.45, .05), spread=.11, wave=.03, turns=1.5, light='#6a3f22', lightmix=.12, band='#c2352a', fall=.42, cloth=.16)
    flyaway(b, '#3a2215', 160, .28); cloth(b, CREW, .05, name='tee', col='#e9e3d4', folds=.01, pattern=stripes('#e9e3d4', '#35587a', 30)); crew(b, '#35587a', h=.07, w=.03, ribs=60); O = fabric('oilskin', .42, .1, 30, .06, coat=.25); cloth(b, lambda t: CREW(t) + .03, .12, name='coat', col='#e0a92e', folds=.028, cutx=V_(4.9, .26, 6.1), mat=O); hood(b, '#e0a92e', .15, O); return [b]

@person('ingrid', 'light', (.55, .55, .72), 'day', wide=.90)
def ingrid():
    b = Bust(dict(age=44, male=0, weight=-.05, skin='#e0af92', body=-12, pose=(20, -3, 1), blush=1.15, tired=.55, weather=.35, freckles=.35, seed=7, lines=dict(crow=.55, forehead=.22, fold=.32, bag=.25), hair=dict(color='#a98a55', shade=.35), lipcolor='#b2675c', lipmix=.55,
        shape={'eyes/*eye-scale': .35, 'nose/nose-scale-vert': .1, 'head/head-oval': .5, 'cheek/*cheek-bones': .3}, expr={'mouth-corner-puller': .5, 'eye-*-opened-up': .35, 'eyebrows-*-up': .15}))
    b.build(CREW); eyes(b, '#58819a'); brows(b, '#8a6d42', count=360, thick=.85, length=.08); lashes(b, '#3a2a1c', 1)
    falling(b, '#a8783a', count=19000, length=2.0, part=-.18, cut=6.50, layer=.09, grey=.10, light='#dbb06c', lightmix=.4, back=.95, wave=.022, turns=1.6, inward=.12, side=.30, flare=.05, tight=.5)
    flyaway(b, '#c9a86c', 150, .3); glasses(b, '#2b3b45', 'round', w=.225, h=.20); cloth(b, CREW, .11, name='parka', col='#3f7a57', folds=.03, mat=fabric('parka', .7, .2, 70, .15)); rollneck(b, '#e8e0cc', high=6.42, mat=KNIT()); hood(b, '#3f7a57', .12, fabric('parka2', .7, .2, 70, .15), inner=.16); placket(b, 'parka', '#356a4b', .14, 5.78); headphones(b); return [b]

@person('bruno', 'town', (.62, .72, .62), 'gold', wide=1.0)
def bruno():
    b = Bust(dict(age=50, male=1, weight=.95, muscle=.1, skin='#cc8f68', body=12, pose=(-16, 4, -2), blush=1.35, weather=.7, stubble=.75, seed=9, lines=dict(crow=.8, forehead=.35, fold=.5, bag=.35), hair=dict(color='#1d1612', shade=.5, recede=.4), lipcolor='#a85a50',
        shape={'eyes/*eye-scale': .3, 'nose/nose-scale-horiz': .6, 'nose/nose-scale-vert': .1, 'head/head-fat': .6, 'cheek/*cheek-volume': .6, 'chin/chin-width': .4}, expr={'mouth-corner-puller': .65, 'mouth-upward-retraction': .2, 'eye-*-opened-up': .35, 'eyebrows-*-up': .3}))
    b.build(CREW); teeth(b); eyes(b, '#4a2f1b'); brows(b, '#1d1612', count=480, thick=1.4, length=.10, w=.0042, grey=.08); lashes(b); moustache(b, '#1d1612', count=3400, length=.52, handle=.55, thick=1.25, grey=.10); short(b, '#1d1612', grey=.22, recede=.4, length=.20, clear=lambda n: n[:, 1] < 8.0)
    cloth(b, CREW, .09, name='jacket', col='#e9e2d2', folds=.028, mat=fabric('linen', .85, .2, 90, .25)); placket(b, 'jacket', '#e4dccb', .5, 5.8, buttons='#b9b0a0', r=.045); scarf(b, '#b8382b', big=.12, y=6.1, turns=1.6, seed=3); kerchief(b, '#f1ece0', front=8.06, back=7.55, off=.06, dots='#b8382b', high=.05); return [b]

@person('vivian', 'dusk', (.75, .62, .60), 'dusk', wide=.86)
def vivian():
    b = Bust(dict(age=43, male=0, weight=-.25, skin='#dba98c', body=16, pose=(-26, -2, -2), blush=.7, tired=.35, seed=11, lines=dict(crow=.2, fold=.18, frown=.15), hair=dict(color='#0c0b0d', shade=.7), lipcolor='#8f1f26', lipmix=.92, liprough=.28, rough=.44,
        shape={'eyes/*eye-scale': .3, 'cheek/*cheek-bones': .7, 'cheek/*cheek-volume': -.4, 'chin/chin-triangle': .4, 'nose/nose-scale-horiz': -.35, 'eyebrows/eyebrows-angle': .6, 'eyes/*eye-corner2': .35}, expr={'mouth-corner-puller': .22, 'eyebrows-left-up': .45, 'eye-*-opened-up': .12}))
    b.build(CREW); eyes(b, '#6d7f77'); brows(b, '#1a1210', count=360, thick=.56, length=.07, arch=.03, wild=.10); lashes(b, '#080606', 1.4, count=150)
    falling(b, '#0d0b0e', count=20000, length=2.3, part=.20, cut=6.15, layer=.06, back=.62, wave=0, vary=.10, tight=.55, vol=.22, rough=.22, jitter=.03, inward=.25)
    cloth(b, lambda t: CREW(t) - .0, .05, name='shirt', col='#ece7de', folds=.015, mat=fabric('silk', .45, .3, 120, .06)); shirtcollar(b, '#f3efe7', open_=.62, high=6.40, spread=.55, leaf=.28); cloth(b, lambda t: CREW(t) + .02, .12, name='blazer', col='#17181d', folds=.03, cutx=V_(4.7, .40), mat=fabric('suit', .62, .35, 110, .12)); lapels(b, 'blazer', '#15161a', 4.7, .40, w=.34); earring(b, '#f3ece0', .035, 'pearl'); return [b]

@person('rosa', 'sea', (.75, .55, .70), 'gold', wide=.98, frame=dict(up=.10))
def rosa():
    b = Bust(dict(age=36, male=0, muscle=.35, race={'african': .85, 'caucasian': .15}, skin='#8b5838', body=-14, pose=(22, -4, 3), blush=.6, tired=.25, seed=13, rough=.42, lines=dict(crow=.35, fold=.18, scar=[(.36, 7.30), (.42, 7.16), (.45, 6.98)]), hair=dict(color='#0e0a08', shade=.75), lipcolor='#7c3b34', lipmix=.6,
        shape={'eyes/*eye-scale': .3, 'cheek/*cheek-bones': .4}, expr={'mouth-corner-puller': .55, 'mouth-upward-retraction': .28, 'eye-*-opened-up': .25, 'eyebrows-right-up': .35}))
    b.build(CREW); teeth(b); eyes(b, '#3a2113'); brows(b, '#0e0a08', count=420, thick=.95, length=.075); lashes(b, '#070504', 1.1)
    curls(b, '#1a100b', count=8000, length=.50, radius=.040, turns=5, out_=.8, fall=.12, light='#4a2a18', lightmix=.18, clear=lambda n: smooth(8.02, 8.12, n[:, 1] + .30 * smooth(1.0, .2, n[:, 2]))); band(b, '#2b7a78', 7.98, 7.45, .05, .34)
    cloth(b, CREW, .06, name='suit', col='#1c2126', folds=.012, mat=fabric('neoprene', .55, .25, 90, .08)); collar(b, [(5.96, .04, 0), (6.1, .07, 0), (6.3, .075, 0), (6.36, .06, .01), (6.35, .02, 0)], '#c8503c', mat=fabric('neoprene2', .55, .25, 90, .08)); earring(b, '#e0b050', .075, 'hoop'); return [b]

@person('vales', 'big', (.30, .55, .70), 'gold', wide=.70, frame=dict(x=-.04, up=.06))
def vales():
    o = Bust(dict(age=66, male=0, weight=.25, skin='#dfab8b', place=(.62, -.02, .30), body=-14, pose=(4, -8, 2), blush=1.3, tired=.45, spots=.2, seed=15, lines=dict(crow=.8, forehead=.35, fold=.55, bag=.45, cheek=.3), hair=dict(color='#c9c6be', shade=.3), lipcolor='#b04a4c', lipmix=.7,
        shape={'eyes/*eye-scale': .35, 'cheek/*cheek-volume': .4, 'nose/nose-scale-horiz': .1}, expr={'mouth-corner-puller': .6, 'mouth-upward-retraction': .2, 'eye-*-opened-up': .3, 'eyebrows-*-up': .25}))
    o.build(CREW); teeth(o); eyes(o, '#5b7560'); brows(o, '#b9b2a4', count=260, thick=.7, length=.07); lashes(o, '#4a3c34', .9)
    short(o, '#d2cfc6', grey=.7, length=.42, count=12000, sweep=.5, up=.12, wave=.03, sides=.8, clear=lambda n: n[:, 1] < 8.05); glasses(o, '#b08a3c', 'soft', w=.22, h=.18, metal=1, r=.012); brim(o, '#ead6a0', '#7c4f79', front=8.10, back=7.72, w=.50, high=.30, drop=.10); cloth(o, CREW, .09, name='cardigan', col='#8b5a86', ribs=50, folds=.03, mat=KNIT()); crew(o, '#8b5a86', h=.10, w=.05); beads(o, 6.02, .10, .036)
    h = Bust(dict(age=70, male=1, weight=.2, skin='#d39c7b', place=(-.60, .22, -.40), body=14, pose=(-6, 5, 1), blush=1.2, spots=.6, weather=.5, tired=.5, stubble=.18, seed=17, lines=dict(crow=1, forehead=.6, fold=.6, bag=.6, cheek=.4, frown=.2), hair=dict(color='#cfccc4', shade=.12, recede=1.6),
        shape={'eyes/*eye-scale': .3, 'nose/nose-scale-vert': .3, 'nose/nose-scale-horiz': .3, 'ears/*ear-scale': .7}, expr={'mouth-corner-puller': .6, 'eye-*-opened-up': .3, 'eyebrows-*-up': .3}))
    h.build(CREW); eyes(h, '#5a86a0'); brows(h, '#c9c5bb', count=460, thick=1.3, length=.12, grey=.5, wild=.3); lashes(h, '#5a4a40', .7); moustache(h, '#cfcac0', count=2600, length=.26, grey=.6, thick=1.0); short(h, '#cfccc4', grey=.7, recede=1.9, length=.20, count=9000, clear=lambda n: (n[:, 1] < 8.02 + .25 * smooth(.6, -.2, n[:, 2])))
    cloth(h, CREW, .05, name='shirt', col='#dfe8ee', folds=.02); shirtcollar(h, '#e8eff3', open_=.40, high=6.42); cloth(h, lambda t: CREW(t) + .02, .12, name='blazer', col='#24405a', folds=.03, cutx=V_(4.6, .40), mat=fabric('suit', .75, .35, 90, .15)); lapels(h, 'blazer', '#24405a', 4.6, .40, w=.30); scarf(h, '#8b5a86', big=.075, turns=1, seed=6); return [o, h]
