# The skippers, and those who appear in the beginning.
from cast import *
def face_(b, eye_, brow, bcount=400, bthick=1, blen=.085, lash=.9, lashc='#2a1c14', bw=.0034, bgrey=0, wild=.18, arch=0, teeth_=False):
    eyes(b, eye_); brows(b, brow, count=bcount, thick=bthick, length=blen, w=bw, grey=bgrey, wild=wild, arch=arch); lashes(b, lashc, lash); teeth(b) if teeth_ else None
SM = lambda a=.5, open_=0, up=.15, eye_=.32: {'mouth-corner-puller': a, **({'mouth-upward-retraction': open_} if open_ else {}), 'eyebrows-*-up': up, 'eye-*-opened-up': eye_}
def P_(name, **k): return person('k:' + name, **k)
def go(age, male, skin, seed, race=None, weight=0, muscle=0, body=0, pose=(0, 0, 0), lines=None, shape=None, expr=None, hair=None, **k):
    sh = {'eyes/*eye-scale': .32}; sh.update(shape or {}); b = Bust(dict(age=age, male=male, skin=skin, seed=seed, race=race or {'caucasian': 1}, weight=weight, muscle=muscle, body=body, pose=pose, lines=lines or {}, shape=sh, expr=expr or SM(), hair=hair or dict(color='#333333', shade=.4), **k)); b.build(CREW); return b

@P_('Ada Finch', plate='sea', crop=(.2, .5, .7), light='day', wide=.90)
def f():
    b = go(58, 0, '#dea98b', 21, body=12, pose=(-18, -4, 3), weight=-.1, blush=1.2, freckles=.4, weather=.5, tired=.4, lines=dict(crow=.8, forehead=.3, fold=.45, bag=.3), hair=dict(color='#9a9993', shade=.4), expr=SM(.62), lipcolor='#b0605a', shape={'nose/nose-scale-vert': .2}); face_(b, '#4f7f6a', '#8d877c', 300, .8, .08, bgrey=.4)
    short(b, '#a3a19a', grey=.55, length=.46, count=15000, sweep=.95, up=.28, sides=.75, wave=.02); earring(b, '#d0a040', .06, 'hoop'); sweater(b, '#24405a', 'crew'); scarf(b, '#b8382b', .095, turns=1.7, seed=8); return [b]
@P_('Tom Harrow', plate='quay', crop=(.75, .75, .6), light='day', wide=.9)
def f():
    b = go(41, 1, '#c98e6a', 22, body=-14, pose=(20, 2, -2), muscle=.3, stubble=.5, weather=.6, tired=.5, lines=dict(crow=.55, forehead=.45, fold=.3, frown=.3), hair=dict(color='#5a4024', shade=.5), expr=SM(.35), shape={'chin/chin-width': .4, 'chin/chin-cleft': .5}); face_(b, '#5c7a4e', '#5a4024', 460, 1.15, .09)
    short(b, '#6b4c2a', length=.40, sweep=.7, up=.5, sides=.4, mess=.18, light='#9a7240', lightmix=.25); tee(b, '#e6dfd0'); jacket(b, '#5a5f3c', 4.9, .34, w=.26, mat='shell', notch=False); return [b]
@P_('Mira Vane', plate='pier', crop=(.2, .5, .6), light='gold', wide=.92)
def f():
    b = go(33, 0, '#c78f68', 23, race={'caucasian': .7, 'asian': .3}, body=14, pose=(-20, -2, 2), blush=.9, tired=.2, hair=dict(color='#1d120c', shade=.6), lipcolor='#a14a46', expr=SM(.5, up=.1), shape={'cheek/*cheek-bones': .3}); face_(b, '#5a4020', '#22150e', 400, .8, .075, 1.2)
    falling(b, '#2a1a10', length=2.9, part=.12, back=.75, wave=.05, turns=3, count=17000, light='#5a3820', lightmix=.2, flare=.03, layer=.10, clear=lambda n: 1.0 * (n[:, 1] < 8.0)); ballcap(b, '#e9e4d6', '#24405a', logo='#24405a'); tee(b, '#eee8da', '#24405a', stripes('#eee8da', '#24405a', 28)); return [b]
@P_('Jonas Pike', plate='piergold', crop=(.2, .7, .6), light='day', wide=.90)
def f():
    b = go(47, 1, '#d79b7a', 24, body=-10, pose=(14, 4, 3), weight=.4, weather=.9, freckles=.5, blush=1.3, tired=.4, lines=dict(crow=.7, forehead=.4, fold=.3), hair=dict(color='#8a4418', shade=.3), expr=SM(.55), shape={'nose/nose-scale-horiz': .4}); face_(b, '#5b8296', '#8a4a20', 460, 1.2, .10, .8, '#6a4020')
    beard(b, '#96481a', length=.40, count=12000, curl_=.018, grey=.06); short(b, '#96481a', length=.32, clear=lambda n: n[:, 1] < 7.95); beanie(b, '#6d757a', high=.18, slouch=.08); sweater(b, '#e8e0cc', 'crew'); coat(b, '#e0a92e', 'oil'); return [b]
@P_('Edda Holm', plate='light', crop=(.4, .55, .72), light='soft', wide=.92)
def f():
    b = go(52, 0, '#e2b093', 25, body=16, pose=(-22, -1, 1), muscle=.2, blush=1.2, weather=.5, tired=.35, lines=dict(crow=.6, forehead=.25, fold=.35, bag=.2), hair=dict(color='#b08c50', shade=.3), expr=SM(.45), shape={'chin/chin-width': .2}); face_(b, '#5f8aa2', '#9c7a48', 320, .8, .08)
    T = swept(b, '#b48e50', (.55, 7.10, -.10), grey=.22, light='#ddbd80', lightmix=.35, greycolor='#ddd6c4'); q = lambda x, y, z: b.at((x, 6.8, .2)) + b.R @ np.array([x - 0, y - 6.8, z - .2]); s = neck(b, 5.95, .22, 128); braid(b, [T, T + b.BR @ np.array([.10, -.42, .10]), T + b.BR @ np.array([.16, -.80, .52]), T + b.BR @ np.array([.10, -1.35, .92]), T + b.BR @ np.array([.02, -2.0, 1.02])], '#b48e50', R=.115, grey=.22, light='#ddbd80', lightmix=.35, greycolor='#ddd6c4', turns=5); flyaway(b, '#d8b878', 140, .3); sweater(b, '#33506a', 'crew', 0, yoke('#33506a', '#efe8d8', '#a93226')); return [b]
@P_('Sam Okoro', plate='big', crop=(.3, .6, .7), light='day', wide=.94, power=1.35)
def f():
    b = go(38, 1, '#8d5a39', 26, race={'african': 1}, body=-14, pose=(18, 1, -2), muscle=.4, blush=.5, stubble=.0, rough=.42, lines=dict(crow=.25), hair=dict(color='#0b0807', shade=.8), expr=SM(.62, .22)); face_(b, '#2e1a10', '#0c0807', 460, 1.05, .075, 1, '#050303', teeth_=True)
    beard(b, '#0c0908', length=.045, count=11000, curl_=.008, out_=.8, locks=2000, tight=.1); short(b, '#0c0908', length=.05, count=14000, up=.6, tight=0, clear=lambda n: n[:, 1] < 7.95); peaked(b, '#1f3247', '#16222f', '#0c1015', cord='#d9a63a'); sweater(b, '#efe9da'); return [b]
@P_('Lena Marsh', plate='town', crop=(.3, .7, .6), light='day', wide=.92)
def f():
    b = go(28, 0, '#e3b295', 27, body=12, pose=(-16, -4, -3), blush=1.2, freckles=.8, tired=.15, hair=dict(color='#6a2c12', shade=.4), lipcolor='#b8655c', expr=SM(.65, .15)); face_(b, '#5c8060', '#7a3a1a', 340, .75, .075, 1.1, '#3a2014', teeth_=True)
    T = swept(b, '#7c3514', (.62, 7.20, -.25), light='#b0592a', lightmix=.25); tail(b, T, '#7c3514', length=1.9, away=(.55, -.35, .45), light='#b0592a', lightmix=.25, wave=.05, turns=2.5, band='#33506a', fall=.30, spread=.13, count=3600); flyaway(b, '#a85428', 220, .35); tee(b, '#efe9dc'); coat(b, '#4a7a58', 'shell', zipc='#3b6447'); return [b]
@P_('Rufus Bell', plate='rest', crop=(.6, .6, .7), light='day', wide=.98)
def f():
    b = go(60, 1, '#d69a78', 28, body=10, pose=(-12, 4, 2), weight=1, blush=1.4, weather=.9, tired=.4, lines=dict(crow=.8, forehead=.5, fold=.4, bag=.4), hair=dict(color='#a08070', shade=.1, recede=1.8), expr=SM(.75), shape={'nose/nose-scale-horiz': .7, 'head/head-fat': .5, 'ears/*ear-scale': .3}); face_(b, '#5a7f98', '#a2674a', 420, 1.2, .10, .8, '#6a4a34', bgrey=.4, wild=.3)
    beard(b, '#9a5634', length=.52, count=13000, grey=.5, curl_=.03, locks=200); short(b, '#9a7a66', grey=.6, recede=1.9, length=.16, count=8000, clear=lambda n: n[:, 1] < 7.95); shirt(b, '#a8382c', plaid('#a8382c', '#3a1512', '#1c1210'), cpat=None); straps(b, 'shirt', '#33506e'); return [b]
@P_('Ines Calder', plate='dusk', crop=(.3, .6, .6), light='gold', wide=.92)
def f():
    b = go(44, 0, '#bd845e', 29, race={'caucasian': .75, 'african': .1, 'asian': .15}, body=-14, pose=(20, -3, -2), blush=.9, tired=.35, lines=dict(crow=.35, fold=.25, forehead=.15), hair=dict(color='#120b08', shade=.65), lipcolor='#8f3432', lipmix=.8, expr=SM(.42, up=.05), shape={'cheek/*cheek-bones': .5, 'nose/nose-hump': .3}); face_(b, '#3d2412', '#150d09', 420, .9, .08, 1.2)
    T = swept(b, '#1a100b', (0, 8.60, -.05), light='#3d2415', lightmix=.15, grey=.05); bun(b, T, '#1a100b', .34, axis=(0, 1, -.15), light='#3d2415', lightmix=.15); flyaway(b, '#2a1a10', 160, .3); earring(b, '#d9a63a', .085, 'hoop'); sweater(b, '#7c2f3c'); return [b]
@P_('Otto Brandt', plate='gold', crop=(.55, .65, .7), light='gold', wide=.94)
def f():
    b = go(66, 1, '#d29a7a', 30, body=14, pose=(-16, 1, 0), weight=.45, blush=1.2, weather=.6, spots=.4, tired=.5, stubble=.3, lines=dict(crow=.8, forehead=.5, fold=.55, bag=.55, cheek=.3, frown=.3), hair=dict(color='#9b988f', shade=.3), expr=SM(.35), shape={'nose/nose-scale-horiz': .5, 'nose/nose-scale-vert': .3}); face_(b, '#6b8494', '#a5a094', 480, 1.4, .12, .7, '#6a5a4c', bgrey=.6, wild=.3)
    moustache(b, '#a8a398', count=4200, length=.40, grey=.6, thick=1.5, handle=-.1); short(b, '#a8a59c', grey=.6, length=.24, clear=lambda n: n[:, 1] < 7.95); peaked(b, '#1b2128', '#12161b', '#0a0c0f', cord='#d9a63a'); sweater(b, '#d9d2c2'); jacket(b, '#1e2a3a', 4.7, .42, w=.32, mat='wool'); return [b]
@P_('Nell Quayle', plate='pier', crop=(.75, .6, .6), light='day', wide=.90)
def f():
    b = go(31, 0, '#e0ad8f', 31, body=-14, pose=(20, -1, 3), muscle=.2, blush=1.2, freckles=1, weather=.4, tired=.35, hair=dict(color='#4a2412', shade=.45), lipcolor='#ad625a', expr={'mouth-corner-puller': .42, 'eyebrows-left-up': .4, 'eye-*-opened-up': .3}, shape={'nose/nose-scale-vert': -.1, 'chin/chin-prominent': .3}); face_(b, '#4d7a8c', '#5a2c16', 360, .85, .08, 1.05, '#2e1810')
    falling(b, '#5a2a14', length=1.6, part=.0, cut=6.55, back=.9, wave=.04, turns=2.2, count=14000, light='#9a5028', lightmix=.25, layer=.08, flare=.06, clear=lambda n: 1.0 * (n[:, 1] < 8.1)); beanie(b, '#e0a92e', high=.22, slouch=.12); sweater(b, '#efe8d8', 'roll'); coat(b, '#2f5670', 'shell', zipc='#264659'); return [b]
@P_('Hugo Sands', plate='gold', crop=(.2, .65, .7), light='gold', wide=.90)
def f():
    b = go(36, 1, '#cd966f', 32, body=16, pose=(-22, -4, -3), muscle=.35, blush=.8, tired=.2, stubble=.35, hair=dict(color='#2c1c10', shade=.5), expr={'mouth-corner-puller': .55, 'eyebrows-left-up': .65, 'eyebrows-right-down': .15, 'eye-*-opened-up': .1}, shape={'chin/chin-width': .5, 'chin/chin-prominent': .4, 'chin/chin-cleft': .4}); face_(b, '#5a4426', '#2c1c10', 440, 1.0, .08)
    short(b, '#38220f', length=.62, sweep=.15, front=-1.1, up=.30, sides=.5, count=17000, light='#6a4522', lightmix=.2, tight=.55, mess=.05); beard(b, '#38220f', length=.045, count=4200, locks=1500, tight=.1, mask=b.beard_mask() * smooth(.24, .16, np.abs(b.n0[:, 0])) * smooth(6.40, 6.48, b.n0[:, 1]) * smooth(6.74, 6.69, b.n0[:, 1])); shirt(b, '#efece4', open_=.55, spread=.8); jacket(b, '#3d6f94', 4.4, .42, w=.28); return [b]
@P_('Priya Rao', plate='sea', crop=(.55, .5, .7), light='gold', wide=.92)
def f():
    b = go(35, 0, '#a5714a', 33, race={'caucasian': .6, 'asian': .25, 'african': .15}, body=12, pose=(-18, -3, 2), blush=.8, tired=.3, hair=dict(color='#0a0706', shade=.75), lipcolor='#93423e', expr=SM(.58, .12), shape={'eyes/*eye-scale': .45}); face_(b, '#2b180d', '#0b0706', 460, 1.0, .08, 1.35, '#050303', teeth_=True)
    falling(b, '#0e0a09', length=2.9, part=.0, back=.9, wave=.012, count=19000, layer=.07, rough=.24, light='#2c1a12', lightmix=.15, jitter=.04, flare=.03, cloth=.28); earring(b, '#d9a63a', .04); tee(b, '#efe9dc'); coat(b, '#1f7f86', 'shell', zipc='#19666c'); return [b]
@P_('Walt Gannet', plate='piergold', crop=(.8, .7, .6), light='gold', wide=.92)
def f():
    b = go(63, 1, '#c98d6b', 34, body=-14, pose=(20, 3, 4), weight=-.5, blush=1.0, weather=1, spots=.5, tired=.7, stubble=.9, lines=dict(crow=1, forehead=.8, fold=.8, bag=.7, cheek=.8, frown=.5, marion=.5), hair=dict(color='#8d8a82', shade=.35), expr={'mouth-corner-puller': .5, 'eyebrows-right-up': .5, 'eye-*-slit': .10}, shape={'nose/nose-scale-vert': .7, 'nose/nose-hump': .7, 'nose/nose-scale-horiz': .2, 'cheek/*cheek-volume': -.5, 'ears/*ear-scale': .7}); face_(b, '#6a7a80', '#8f8b82', 440, 1.2, .11, .7, '#5a4a3c', bgrey=.6, wild=.32)
    short(b, '#96938b', grey=.6, length=.30, clear=lambda n: n[:, 1] < 7.9); peaked(b, '#ece6d6', '#1f2f40', '#0c1015', badge='#d9a63a', soft=.05); sweater(b, '#59636b', 'crew'); jacket(b, '#3a3a34', 4.8, .36, w=.26, mat='wool'); return [b]
@P_('Greta Lund', plate='light', crop=(.7, .55, .7), light='day', wide=.94)
def f():
    b = go(61, 0, '#e2b196', 35, body=14, pose=(-18, 0, -2), weight=.3, muscle=.2, blush=1.4, weather=.7, tired=.4, lines=dict(crow=.8, forehead=.4, fold=.5, bag=.4), hair=dict(color='#c9c1ac', shade=.2), lipcolor='#b0625a', expr=SM(.5), shape={'chin/chin-width': .3, 'nose/nose-scale-horiz': .3}); face_(b, '#5f90ac', '#b7ab90', 300, .85, .08, .8, '#5a4a3c', bgrey=.3)
    T = swept(b, '#cfc7b0', (0, 7.75, -.72), grey=.5, greycolor='#e6e2d8'); bun(b, T, '#cfc7b0', .30, grey=.5, greycolor='#e6e2d8', axis=(0, .2, -1)); flyaway(b, '#d8d2c2', 160, .3); sweater(b, '#8d9698', 'crew', 0, yoke('#8d9698', '#f1ebdd', '#33506a')); return [b]
@P_('Amos Teal', plate='gold', crop=(.8, .65, .7), light='day', wide=.94, power=1.12)
def f():
    b = go(68, 1, '#6e452c', 36, race={'african': 1}, body=-12, pose=(16, 2, 2), weight=.1, blush=.5, tired=.4, rough=.44, lines=dict(crow=.9, forehead=.7, fold=.6, bag=.5, cheek=.3), hair=dict(color='#b9b6ae', shade=.25), expr=SM(.68), shape={'ears/*ear-scale': .4}); face_(b, '#2b1810', '#a8a59c', 400, 1.1, .09, .8, '#0c0807', bgrey=.7, wild=.3)
    beard(b, '#c9c6bd', length=.16, count=13000, grey=.7, curl_=.02, out_=.8, locks=900, tight=.3); short(b, '#c2bfb6', length=.10, count=15000, up=.6, grey=.6, clear=lambda n: n[:, 1] < 7.95); flatcap(b, '#6a5a44'); sweater(b, '#2a7f80', 'roll'); return [b]
@P_('Yara Haddad', plate='dusk', crop=(.8, .6, .6), light='gold', wide=1.0)
def f():
    b = go(30, 0, '#c08a63', 37, race={'caucasian': .85, 'african': .15}, body=12, pose=(-16, -4, 3), blush=1.0, tired=.25, hair=dict(color='#140c08', shade=.7), lipcolor='#9c4742', expr=SM(.62, .2), shape={'nose/nose-hump': .35, 'nose/nose-scale-vert': .2}); face_(b, '#4a2e14', '#160d08', 480, 1.05, .085, 1.35, '#080504', teeth_=True)
    curls(b, '#1c110a', count=9500, length=1.05, radius=.045, turns=6, out_=.30, fall=.42, cut=6.1, light='#4a2c18', lightmix=.2, back=.75, sideways=.25); sweater(b, '#c98f2c', 'crew'); earring(b, '#d9a63a', .07, 'hoop'); return [b]
@P_('Finn Corrie', plate='quay', crop=(.3, .75, .6), light='day', wide=.94)
def f():
    b = go(22, 1, '#e4b196', 38, body=-14, pose=(18, -3, -4), weight=-.2, blush=1.3, freckles=1.1, tired=.1, hair=dict(color='#9a4416', shade=.35), expr=SM(.7, .25), shape={'ears/*ear-scale': .5, 'ears/*ear-wing': .6}); face_(b, '#5a8f9c', '#a3541f', 320, .8, .075, .9, '#7a4a24', teeth_=True)
    curls(b, '#a84a16', count=9000, length=.42, radius=.032, turns=3.5, out_=.75, fall=.05, light='#d9782e', lightmix=.25, back=-.35); tee(b, '#efe9dc'); coat(b, '#6f9fb8', 'cotton', big=.16, low=5.2, wide=.18); return [b]
@P_('Dora Kemp', plate='town', crop=(.75, .7, .6), light='soft', wide=.98)
def f():
    b = go(49, 0, '#dfaa8c', 39, body=12, pose=(-14, -2, -3), weight=.9, blush=1.4, weather=.4, tired=.3, lines=dict(crow=.5, fold=.35, bag=.2), hair=dict(color='#5a3419', shade=.45), lipcolor='#b5564f', expr=SM(.75, .22), shape={'cheek/*cheek-volume': .5}); face_(b, '#5c4423', '#5a3419', 360, .85, .08, 1, teeth_=True)
    curls(b, '#6a3d1c', count=9000, length=.60, radius=.045, turns=4, out_=.5, fall=.20, cut=6.75, light='#9a6430', lightmix=.25, grey=.08, back=.4, sideways=.3); sweater(b, '#efe8d8', 'crew'); coat(b, '#b8382b', 'oil'); return [b]
@P_('Luca Moretti', plate='rest', crop=(.2, .6, .7), light='gold', wide=.92)
def f():
    b = go(34, 1, '#c28a62', 40, body=14, pose=(-20, -2, 2), muscle=.4, blush=.9, stubble=.8, tired=.3, lines=dict(crow=.2), hair=dict(color='#120b08', shade=.6), expr=SM(.62), shape={'nose/nose-hump': .4, 'nose/nose-scale-vert': .25, 'chin/chin-width': .3}); face_(b, '#4a2f16', '#130c08', 520, 1.2, .085, 1.2)
    short(b, '#1a100a', length=.60, sweep=.5, front=-.4, up=.6, sides=.42, wave=.05, count=16000, light='#3d2414', lightmix=.2, tight=.6); beard(b, '#160e09', length=.06, count=12000, locks=2000, tight=.1); tee(b, '#efe9dc', '#1f3550', stripes('#efe9dc', '#1f3550', 34)); scarf(b, '#a93226', .07, turns=1.2, seed=9); return [b]
@P_('Wren Abbott', plate='night', crop=(.35, .6, .6), light='dusk', wide=.90, power=1.15)
def f():
    b = go(25, 0, '#dcae93', 41, body=-14, pose=(22, -2, 4), weight=-.2, blush=.9, tired=.3, hair=dict(color='#15100f', shade=.6), lipcolor='#9c5552', expr={'mouth-corner-puller': .32, 'eyebrows-right-up': .35, 'eye-*-opened-up': .25}, shape={'chin/chin-triangle': .3}); face_(b, '#5f8a70', '#171110', 380, .85, .075, 1.3, '#080505')
    short(b, '#1c1514', length=.52, sweep=.9, up=.18, sides=.7, count=15000, light='#2f6f74', lightmix=.10, clear=lambda n: n[:, 1] < 8.12); beanie(b, '#d0672c', high=.24, slouch=.14); earring(b, '#c9ced2', .028); tee(b, '#ded8ca'); coat(b, '#2b2f36', 'cotton', big=.17, low=5.3, wide=.16); return [b]
@P_('Isak Dahl', plate='dawn', crop=(.3, .55, .7), light='soft', wide=.94)
def f():
    b = go(29, 1, '#dba888', 42, body=14, pose=(-18, 0, 3), muscle=.45, blush=1.1, weather=.4, tired=.25, hair=dict(color='#a07a3c', shade=.35), expr=SM(.45), shape={'chin/chin-width': .4}); face_(b, '#5b8aa6', '#9a7238', 420, 1.0, .085, .9, '#6a4c2a')
    T = swept(b, '#b08440', (0, 8.30, -.45), light='#dcb670', lightmix=.35); bun(b, T, '#b08440', .20, 2200, axis=(0, .8, -.6), light='#dcb670', lightmix=.35); beard(b, '#b5722f', length=.24, count=12000, curl_=.016, locks=400); flyaway(b, '#d0a860', 160, .3); sweater(b, '#737c82', 'roll'); return [b]
@P_('Maeve Doyle', plate='pier', crop=(.4, .5, .6), light='soft', wide=.98)
def f():
    b = go(39, 0, '#e6b69b', 43, body=-12, pose=(18, -3, -3), blush=1.3, freckles=.9, tired=.25, lines=dict(crow=.25, fold=.18), hair=dict(color='#8a2f10', shade=.35), lipcolor='#b5504a', expr=SM(.55)); face_(b, '#4f8a62', '#94441e', 340, .8, .08, 1.1, '#4a2413')
    falling(b, '#96340f', length=2.9, part=-.15, back=.75, wave=.075, turns=3.4, count=19000, light='#d06a28', lightmix=.3, layer=.13, flare=.10, tight=.65, cloth=.28); sweater(b, '#efe8d8', 'crew'); coat(b, '#2f6b4a', 'shell', zipc='#275a3e'); return [b]
@P_('Silas Rook', plate='night', crop=(.7, .6, .6), light='dusk', wide=.90, power=1.15)
def f():
    b = go(56, 1, '#cf9c80', 44, body=14, pose=(-22, 1, -1), weight=-.4, blush=.7, weather=.6, tired=.8, stubble=.8, lines=dict(crow=.7, forehead=.5, fold=.7, bag=.6, frown=.6, cheek=.5), hair=dict(color='#2b2928', shade=.5), expr={'mouth-corner-puller': .15, 'eye-*-opened-up': .15}, shape={'cheek/*cheek-bones': .6, 'cheek/*cheek-volume': -.6, 'nose/nose-scale-vert': .5}); face_(b, '#77868c', '#2b2726', 460, 1.2, .10, .8, bgrey=.2, wild=.25)
    falling(b, '#2e2b2b', length=1.6, part=.0, cut=6.75, back=1.6, wave=.02, grey=.38, count=13000, layer=.05, recede=.8, flare=.0, vol=.15); sweater(b, '#2a2d31'); highcollar(b, '#1b1e23', 'wool'); jacket(b, '#1b1e23', 4.5, .42, w=.30, mat='wool'); return [b]
@P_('Tilda Frost', plate='light', crop=(.3, .55, .72), light='soft', wide=.92)
def f():
    b = go(68, 0, '#e4b69c', 45, body=-14, pose=(18, -4, 2), weight=0, blush=1.3, spots=.25, tired=.4, lines=dict(crow=.9, forehead=.45, fold=.6, bag=.45, cheek=.4), hair=dict(color='#e4e2dc', shade=.1), lipcolor='#b65c58', expr=SM(.62)); face_(b, '#5f93ac', '#cfcac0', 280, .75, .075, .8, '#6a5a4e', bgrey=.5)
    falling(b, '#e2e0da', length=1.7, part=.15, cut=6.72, back=.95, wave=.015, grey=.6, count=17000, layer=.09, flare=.03, vary=.06, inward=.1); glasses(b, '#3f7f9a', 'round', w=.225, h=.20, r=.018); sweater(b, '#8fb8cc', 'roll'); return [b]
@P_('Ravi Menon', plate='big', crop=(.7, .6, .7), light='day', wide=.92)
def f():
    b = go(45, 1, '#94623e', 46, race={'caucasian': .6, 'african': .2, 'asian': .2}, body=12, pose=(-16, 0, -2), weight=.25, blush=.7, stubble=.45, tired=.5, lines=dict(crow=.4, forehead=.3, fold=.3, bag=.3), hair=dict(color='#0b0807', shade=.7), expr=SM(.55)); face_(b, '#2a170c', '#0c0807', 520, 1.2, .085, 1.1, '#050303')
    short(b, '#0f0b0a', length=.52, sweep=1.3, front=.2, up=.22, sides=.45, count=17000, grey=.07, tight=.5, mess=.05); moustache(b, '#0f0b0a', count=3000, length=.20, thick=1.15, grey=.05); shirt(b, '#f2efe8', open_=.25); tie(b, '#1d2c38'); epaulettes(b, 'shirt'); return [b]
@P_('Bess Tolliver', plate='gold', crop=(.4, .65, .7), light='gold', wide=1.0, power=1.12)
def f():
    b = go(55, 0, '#7f5033', 47, race={'african': 1}, body=-12, pose=(16, -3, -3), weight=.55, blush=.6, tired=.3, rough=.43, lines=dict(crow=.5, fold=.4, bag=.2), hair=dict(color='#4a4644', shade=.5), lipcolor='#8c3a36', lipmix=.7, expr=SM(.75, .25)); face_(b, '#2b1810', '#1a1210', 380, .85, .075, 1.2, '#050303', teeth_=True, bgrey=.15)
    curls(b, '#3a3330', count=8500, length=.42, radius=.032, turns=5, out_=.85, fall=.04, grey=.45, back=-.1); band(b, '#d0604a', 7.98, 7.45, .05, .34, dots='#f4eddc'); earring(b, '#d9a63a', .08, 'hoop'); tee(b, '#efe6d2'); cloth(b, lambda t: CREW(t) + .02, .11, name='jacket', col='#4a6a8a', folds=.03, cutx=V_(4.6, .30), mat=CL['denim']()); shirtcollar(b, '#4a6a8a', open_=.62, high=6.34, spread=.8, leaf=.34, w=.10, mat=CL['denim']()); return [b]
@P_('Kai Nakoa', plate='sea', crop=(.85, .5, .7), light='gold', wide=.94)
def f():
    b = go(30, 1, '#a06c46', 48, race={'asian': .55, 'african': .2, 'caucasian': .25}, body=14, pose=(-18, -2, 3), muscle=.6, weight=.2, blush=.8, tired=.15, stubble=.5, hair=dict(color='#0c0807', shade=.7), expr=SM(.72, .28), shape={'nose/nose-scale-horiz': .4}); face_(b, '#2f1c10', '#0e0907', 500, 1.15, .085, 1.1, '#050303', teeth_=True)
    T = swept(b, '#120c0a', (0, 8.25, -.5), light='#3a2214', lightmix=.15); bun(b, T, '#120c0a', .24, 2400, axis=(0, .7, -.7)); beard(b, '#120c0a', length=.09, count=8000, locks=1500, tight=.1, mask=b.beard_mask() * smooth(.42, .26, np.abs(b.n0[:, 0]))); tee(b, '#2f6b8a'); necklace(b); flyaway(b, '#1a120e', 160, .3); return [b]
@P_('Olive Strand', plate='quay', crop=(.9, .75, .6), light='day', wide=.92)
def f():
    b = go(23, 0, '#e2b497', 49, race={'caucasian': .8, 'asian': .2}, body=-12, pose=(16, -4, 4), blush=1.2, freckles=.4, tired=.1, hair=dict(color='#a5742e', shade=.3), lipcolor='#bd6a62', expr=SM(.68, .2)); face_(b, '#6a7a44', '#96703a', 300, .75, .075, 1.1, '#4a3420', teeth_=True)
    for sd in (1, -1): T = swept(b, '#bd8a42', (.78 * sd, 7.12, .10), count=9000, part=lambda q, sd=sd: q[:, 0] * sd > .012 * noise(q, 12, 3), light='#e6c07a', lightmix=.35); braid(b, [T, T + b.BR @ np.array([sd * .10, -.40, .12]), T + b.BR @ np.array([sd * .02, -.85, .50]), T + b.BR @ np.array([-sd * .10, -1.45, .80]), T + b.BR @ np.array([-sd * .12, -2.0, .88])], '#bd8a42', R=.085, light='#e6c07a', lightmix=.35, turns=6, count=2600, band='#4d8a62')
    flyaway(b, '#d8b070', 200, .3); tee(b, '#f0ead9', None, stripes('#f0ead9', '#a93226', 26)); straps(b, 'tee', '#7c8748', 'cotton'); return [b]
@P_('Gil Fairway', plate='town', crop=(.1, .7, .6), light='day', wide=.98)
def f():
    b = go(52, 1, '#dba384', 50, body=12, pose=(-14, 1, 4), weight=.8, blush=1.4, weather=.6, tired=.3, lines=dict(crow=.6, fold=.4, forehead=.2), hair=dict(color='#5a4630', shade=.3), expr=SM(.75), shape={'nose/nose-scale-horiz': .4, 'cheek/*cheek-volume': .4}); face_(b, '#5a7f98', '#6a5238', 420, 1.0, .09, .8, bgrey=.2)
    beard(b, '#6a5238', length=.22, count=12000, grey=.35, curl_=.018, locks=500); short(b, '#6a5238', grey=.3, length=.24, clear=lambda n: n[:, 1] < 7.9); glasses(b, '#5a4030', 'soft', w=.22, h=.17, r=.016); brim(b, '#c9b98f', '#4d8a62', 8.04, 7.70, .06, .34, .16, .03, .14, False, True); shirt(b, '#5f8fae', None); return [b]

# ---- only in the stories
@P_('Silas', plate='rest', crop=(.85, .5, .6), light='soft', wide=.92)
def f():
    b = go(57, 1, '#dcae92', 51, body=-12, pose=(16, 2, 0), weight=.05, blush=.7, tired=.6, spots=.2, lines=dict(crow=.4, forehead=.45, fold=.5, bag=.5, frown=.35, marion=.3), hair=dict(color='#57534e', shade=.4, recede=.9), expr={'mouth-corner-puller': .16, 'eye-*-opened-up': .2, 'eyebrows-*-up': .1}, shape={'nose/nose-scale-vert': .4, 'nose/nose-scale-horiz': -.2, 'chin/chin-width': -.2}); face_(b, '#6f7f86', '#57524c', 380, .9, .085, .8, bgrey=.35)
    short(b, '#6a665f', grey=.4, recede=1.0, length=.46, sweep=1.3, front=-.2, up=.08, sides=.4, count=15000, mess=.04, tight=.4); glasses(b, '#c0c4c6', 'square', w=.205, h=.13, r=.010, metal=1); shirt(b, '#eef1f2', open_=.20, leaf=.22, spread=.35); tie(b, '#6b2430'); jacket(b, '#5b6269', 4.6, .40, w=.26); return [b]
@P_('Marta', plate='dawn', crop=(.35, .5, .75), light='gold', wide=.94)
def f():
    b = go(66, 0, '#d8a383', 52, body=14, pose=(-18, -4, 3), weight=.1, blush=1.2, weather=.8, spots=.3, freckles=.3, tired=.35, lines=dict(crow=1, forehead=.45, fold=.55, bag=.4, cheek=.4), hair=dict(color='#bdb8ab', shade=.2), lipcolor='#b0605a', expr=SM(.78, .2)); face_(b, '#4f8590', '#b0a898', 320, .85, .085, .9, '#4a3a30', bgrey=.5, teeth_=True)
    T = swept(b, '#c4bfb2', (.1, 7.35, -.72), grey=.55); braid(b, [T, T + b.BR @ np.array([.35, -.42, .02]), T + b.BR @ np.array([.55, -.80, .55]), T + b.BR @ np.array([.42, -1.35, 1.15]), T + b.BR @ np.array([.34, -2.0, 1.30])], '#c4bfb2', R=.10, grey=.55, turns=6); flyaway(b, '#d6d2c8', 260, .4); peaked(b, '#2a4058', '#1c2c3c', '#10161c', cord='#c9a24a', soft=.05); sweater(b, '#e9dfc8', 'roll'); coat(b, '#c98f2c', 'oil'); return [b]
