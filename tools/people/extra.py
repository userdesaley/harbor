# Things that speak: the radio of the harbor office.
from cast import *
def cube(c, s, mat, bev=.04, rot=(0, 0, 0)):
    x, y, z = np.array(s) / 2; P = np.array([[i * x, j * y, k * z] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float); F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    for ax, a in enumerate(rot): c_, s_ = math.cos(a), math.sin(a); i, j = [(1, 2), (2, 0), (0, 1)][ax]; q = P.copy(); q[:, i] = c_ * P[:, i] - s_ * P[:, j]; q[:, j] = s_ * P[:, i] + c_ * P[:, j]; P = q
    ob = mesh('cube', P + np.array(c), F, None, mat, smooth_=False); m = ob.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 4; [setattr(p, 'use_smooth', True) for p in ob.data.polygons]; ob.data.set_sharp_from_angle(angle=.7) if hasattr(ob.data, 'set_sharp_from_angle') else None; return ob
def glow(color, power): m = bpy.data.materials.new('glow'); m.use_nodes = True; t = m.node_tree; t.nodes.remove(t.nodes['Principled BSDF']); e = node(t, 'Emission'); e.inputs['Color'].default_value = (*lin(color), 1); e.inputs['Strength'].default_value = power; link(t, e.outputs[0], t.nodes['Material Output'].inputs['Surface']); return m
class Thing: pass
@person('radio', 'night', (.35, .55, .75), 'dusk', wide=1)
def radio():
    b = Thing(); b.eyes = [np.array([0, 0, 0.]), np.array([0, 0, 0.])]; b.P = np.array([[0, 1.15, 0], [0, -1.15, 0]], float); b.n0 = np.array([[0, 7, 1.4], [0, 6.5, 1.4]]); body = plain('body', '#2c3338', .42, .1, .3)[0]; dark = plain('dark', '#101416', .6)[0]; wood = plain('wood', '#6b4527', .55)[0]; brass = plain('brass', '#c99a3c', .28, 1)[0]
    cube((0, 0, 0), (2.5, 1.35, .9), body, .10); cube((-.62, .22, .46), (.95, .62, .06), dark, .03); cube((-.62, .22, .492), (.84, .50, .01), glow('#ff9a3c', 1.2), .01)
    seg = {'1': [(.0, .0, .05, .36)], '6': [(-.10, .0, .05, .36), (0, .16, .24, .05), (0, 0, .24, .05), (0, -.16, .24, .05), (.10, -.08, .05, .18)]}
    for ch, x in (('1', -.82), ('6', -.50)): [cube((x + a, .22 + y, .503), (w, h, .01), plain('ink', '#1a0d04', .8)[0], .004) for a, y, w, h in seg[ch]]
    for i in range(6): cube((.62, .42 - i * .11, .46), (.95, .045, .04), dark, .015)
    for x in (-1.0, -.62, -.24): P, F = lathe([(.001, .001, .22, 0, 0), (.11, .11, .22, 0, 0), (.13, .13, .16, 0, 0), (.14, .14, 0, 0, 0)], 32); mesh('knob', P[:, [0, 2, 1]] * [1, 1, 1] + [x, -.40, .45], F, None, brass if x == -1.0 else dark)
    ball(b, (.98, -.42, .47), .045, glow('#ff4a2c', 9), False); cube((0, -1.0, .1), (7, .5, 3.2), wood, .06)
    m = body; cube((1.62, -.28, .72), (.52, .85, .34), m, .14, (0, 0, -.18)); [cube((1.62 + .02 * i, -.08 - i * .07, .905), (.28, .03, .02), dark, .008, (0, 0, -.18)) for i in range(4)]
    t = np.linspace(0, 1, 420); X = 1.60 - 1.05 * t; Y = -.74 + .06 * np.cos(t * TAU * 24) - .02; Z = .85 + .06 * np.sin(t * TAU * 24) + .25 * np.sin(t * math.pi); tube(b, np.stack([X, Y, Z], 1), .022, dark, False, 8); return [b]
