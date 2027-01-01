# The Thornbeasts: every neutral monster, built from numbers and posed without a skeleton, a picture at a time.
# How to run it: docs/character-models.md. A look at one kind: blender -b --factory-startup -P model.py -- beast 0,10,13 1
import bpy, bmesh, sys, math, os, random
from mathutils import Vector as V, Matrix
KINDS, WHICH, WAYS = (sys.argv[sys.argv.index('--')+1:] + ['all', 'all'])[:3]
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'build'); os.makedirs(OUT, exist_ok=True)
TILT = math.asin(.68)
C = dict(hide=(.125,.055,.20), belly=(.24,.115,.31), dark=(.045,.02,.075), bone=(.74,.62,.44), mouth=(.30,.015,.03))
CALM, HOT = (1.0,.78,.25), (1.0,.22,.02)
# l: half length, w: half width, h: height of the back, head, leg, how many thorns and how long they are.
# unit: how many map pixels one Blender unit is. detail: how many pixels are taken for each of those.
SIZES = dict(
    minion=dict(l=.50, w=.36, h=.52, head=.38, leg=.12, sp=7, sl=.46, unit=17.5, detail=2),
    beast=dict(l=.76, w=.40, h=.70, head=.40, leg=.14, sp=13, sl=.56, unit=17.5, detail=2),
    brute=dict(l=.86, w=.60, h=.92, head=.42, leg=.20, sp=22, sl=.58, unit=26, detail=2),
    littleBoss=dict(l=1.0, w=.64, h=1.0, head=.46, leg=.21, sp=26, sl=.60, unit=32, detail=1.5),
    bigMonster=dict(l=1.0, w=.66, h=1.14, head=.46, leg=.20, sp=30, sl=.66, unit=38.5, detail=1.5),
)
SPAN = 7.0   # units across each picture
FOOT = .17   # how far below the middle the ground under it is, as a part of the picture

def mat(name, color, kind='comic'):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n, l = t.nodes.new, t.links.new
    e, o = n('ShaderNodeEmission'), n('ShaderNodeOutputMaterial'); l(e.outputs[0], o.inputs[0])
    if kind == 'comic':
        d, r, ramp, x = n('ShaderNodeBsdfDiffuse'), n('ShaderNodeShaderToRGB'), n('ShaderNodeValToRGB'), n('ShaderNodeMixRGB')
        d.inputs[0].default_value = (1,1,1,1); l(d.outputs[0], r.inputs[0]); l(r.outputs[0], ramp.inputs[0])
        q = ramp.color_ramp; q.interpolation = 'CONSTANT'; q.elements[0].color = (.42,.40,.58,1); q.elements[1].position = .30; q.elements[1].color = (1,1,1,1); y = q.elements.new(.80); y.color = (1.45,1.38,1.42,1)
        x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[1].default_value = (*color,1); l(ramp.outputs[0], x.inputs[2]); l(x.outputs[0], e.inputs[0])
    else: e.inputs[0].default_value = (*color,1)
    if kind == 'ink': m.use_backface_culling = True; m.use_backface_culling_shadow = True
    if kind == 'pale':
        clear, mix = n('ShaderNodeBsdfTransparent'), n('ShaderNodeMixShader'); at = n('ShaderNodeAttribute'); at.attribute_name = 'fade'
        l(at.outputs['Fac'], mix.inputs[0]); l(clear.outputs[0], mix.inputs[1]); l(e.outputs[0], mix.inputs[2]); l(mix.outputs[0], o.inputs[0]); m.surface_render_method = 'BLENDED'
    return m

class Maker:
    def __init__(s, kind, p):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        s.scene = bpy.context.scene; s.root = bpy.data.objects.new('Root', None); s.scene.collection.objects.link(s.root)
        s.kind, s.p, s.hot = kind, p, p['hot']; s.up = lambda p: V(p)
        s.M = {k: mat(k, c) for k, c in C.items()}; s.M['ink'] = mat('ink', (.008,.009,.018), 'ink')
        s.M['glow'] = mat('glow', HOT if s.hot else CALM, 'flat'); s.M['sweep'] = mat('sweep', (1,.80,.55), 'pale')
        s.rnd = random.Random(sum(map(ord, kind)))
    def obj(s, m, bm, smooth=True, line=1):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(m); bm.to_mesh(me); bm.free()
        for f in me.polygons: f.use_smooth = smooth
        o = bpy.data.objects.new(m, me); s.scene.collection.objects.link(o); o.parent = s.root
        me.materials.append(s.M[m]); me.materials.append(s.M['ink'])
        if line: q = o.modifiers.new('Outline','SOLIDIFY'); q.thickness = s.line*line; q.offset = 1; q.use_flip_normals = True; q.use_rim = False; q.material_offset = 1
        return o
    line = .02
    def ball(s, m, at, r, turn=(0,0,0), line=1, free=False):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=1); r = (r,)*3 if isinstance(r,(int,float)) else r
        R = Matrix.Identity(3)
        for ax, a in zip('XYZ', turn): R = Matrix.Rotation(math.radians(a),3,ax) @ R
        for v in bm.verts:
            p = R @ V((v.co.x*r[0], v.co.y*r[1], v.co.z*r[2])) + V(at); v.co = p if free else s.up(p)
        return s.obj(m, bm, line=line)
    def tube(s, m, pts, rs, line=1, free=False, n=22, smooth=True):
        # a smooth curve through the points
        P = [V(p) for p in pts]; Q, W = [], []
        for i in range(len(P)-1):
            a, b, c, d = P[max(0,i-1)], P[i], P[i+1], P[min(len(P)-1,i+2)]
            for j in range(6):
                t = j/6; Q.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)); W.append(rs[i]+(rs[i+1]-rs[i])*t)
        Q.append(P[-1]); W.append(rs[-1])
        if not free: Q = [s.up(p) for p in Q]
        bm = bmesh.new(); loops = []; ref = V((.13,.27,.95))
        for i, p in enumerate(Q):
            d = (Q[min(i+1,len(Q)-1)] - Q[max(i-1,0)]).normalized(); a = d.cross(ref).normalized(); b = d.cross(a)
            loops.append([bm.verts.new(p + (a*math.cos(math.tau*k/n)+b*math.sin(math.tau*k/n))*max(W[i],.002)) for k in range(n)])
        for u, w in zip(loops, loops[1:]):
            for k in range(n): bm.faces.new((u[k], u[(k+1)%n], w[(k+1)%n], w[k]))
        bm.faces.new(loops[0]); bm.faces.new(loops[-1]); return s.obj(m, bm, line=line, smooth=smooth)
    def spike(s, m, at, way, long, r, bend=(0,0,0), n=8, free=False):
        a = V(at); w = V(way).normalized(); return s.tube(m, [a - w*r*.5, a + w*long*.5 + V(bend)*long*.18, a + w*long + V(bend)*long*.55], [r, r*.62, .004], free=free, n=n)
    def eyes(s, at, gap, r, angry=True):
        r *= 1.25 if s.hot else 1
        for x in (-1, 1): s.ball('glow', V(at)+V((x*gap,0,0)), (r*1.1, r*.8, r*.75), turn=(0, x*(-22 if angry else 0), 0), line=.6)
    def fan(s, inner, outer, fade):
        bm = bmesh.new(); lay = bm.verts.layers.float.new('fade'); vs = []
        for a, b, f in zip(inner, outer, fade):
            row = []
            for k, q in ((0,0),(.45,.55),(1,1)): v = bm.verts.new(V(a).lerp(V(b),k)); v[lay] = f*q; row.append(v)
            vs.append(row)
        for a, b in zip(vs, vs[1:]):
            for k in range(2): bm.faces.new((a[k],a[k+1],b[k+1],b[k]))
        o = s.obj('sweep', bm, line=0); o.visible_shadow = False
    def leaning(s, deg, about=.6, shift=(0,0,0), axis='X'):
        R = Matrix.Rotation(math.radians(deg),3,axis); o = V((0,0,about)); s.up = lambda p: R @ (V(p)-o) + o + V(shift)

# ---------------------------------------------------------------- how it stands at each moment
# 0-3 standing, 4-11 walking, 12-13 winding up, 14-17 the strike and coming back from it
def moments(kind):
    k = SIZES[kind]; l, w, h = k['l'], k['w'], k['h']; big = kind not in ('minion', 'beast')
    front = [V((x*w*.86, -l*.55, .08)) for x in (-1, 1)]; back = [V((x*w*.80, l*.66, .08)) for x in (-1, 1)]
    calm = dict(deg=0, shift=V((0,0,0)), open=.05, hot=False, tail=0, front=front, back=back, sweep=0)
    if big:   # one claw goes up, and comes down across the front
        wind = dict(deg=-17, shift=V((0,.26,.02)), open=.6, hot=True, tail=1, front=[front[0], V((w*1.75,-l*.20,h*2.35))], back=back, sweep=0)
        hit = dict(deg=24, shift=V((0,-.42,.04)), open=1, hot=True, tail=1, front=[front[0], V((w*.10,-l*2.15,.34))], back=back, sweep=0)
    else:     # it rears up with both claws high, and pounces
        wind = dict(deg=-46, shift=V((0,.22,.10)), open=.8, hot=True, tail=.4, front=[V((x*w*1.55,-l*1.05,h*2.15)) for x in (-1,1)], back=back, sweep=0)
        hit = dict(deg=10, shift=V((0,-.62,.02)), open=1, hot=True, tail=1, front=[V((x*w*.80,-l*2.35,.16)) for x in (-1,1)], back=[p+V((0,-.12,0)) for p in back], sweep=0)
    def blend(a, b, t, **more):
        far = lambda p, q: p.lerp(q, t)
        return dict(deg=a['deg']+(b['deg']-a['deg'])*t, shift=far(a['shift'],b['shift']), open=a['open']+(b['open']-a['open'])*t, hot=b['hot'] if t>.4 else a['hot'], tail=a['tail']+(b['tail']-a['tail'])*t,
                    front=[far(p,q) for p,q in zip(a['front'],b['front'])], back=[far(p,q) for p,q in zip(a['back'],b['back'])], sweep=0) | more
    out = []
    for i in range(4): out.append(blend(calm, calm, 0, shift=V((0,0,.035*math.sin(math.tau*i/4))), tail=.12*math.cos(math.tau*i/4), deg=1.2*math.sin(math.tau*i/4)))
    for i in range(8):   # legs that cross the body move together, as a dog trots
        def foot(p, late):
            t = (i/8+late) % 1; reach = l*.42
            return p + (V((0, -reach+2*reach*t*2, 0)) if t < .5 else V((0, reach-2*reach*(t-.5)*2, h*.34*math.sin(math.pi*(t-.5)*2))))
        out.append(blend(calm, calm, 0, shift=V((0,0,.055*abs(math.sin(math.tau*i/8)))), deg=3+2.5*math.sin(math.tau*i/4), tail=.3+.2*math.sin(math.tau*i/8),
                         front=[foot(front[0],0), foot(front[1],.5)], back=[foot(back[0],.5), foot(back[1],0)]))
    out += [blend(calm, wind, .6), wind, blend(wind, hit, .72, sweep=.75), dict(hit, sweep=1), blend(hit, calm, .12, sweep=.35, hot=True), blend(hit, calm, .62, hot=False)]
    return out

def build(s):
    K, p = SIZES[s.kind], s.p; l, w, h, hd = K['l'], K['w'], K['h'], K['head']; big = s.kind not in ('minion','beast')
    s.leaning(p['deg'], h, p['shift'])
    s.ball('hide', (0, l*.38, h), (w*.86, l*.62, w*.88)); s.ball('hide', (0, -l*.30, h+.10*big+.04), (w*1.08, l*.60, w*1.10)); s.ball('belly', (0, -l*.10, h-w*.34), (w*.74, l*.74, w*.66))
    hz = h + (.22 if big else .18); hy = -l*.92; o = p['open']
    s.tube('hide', [(0,-l*.45,h+.05),(0,hy+.02,hz)], [w*.80, hd*.80]); s.ball('hide', (0,hy,hz), (hd, hd*.98, hd*.88))
    s.ball('hide', (0,hy-hd*.80,hz-.02+o*.05), (hd*.56,hd*.62,hd*.34)); s.ball('dark', (0,hy-hd*1.36,hz+.05+o*.05), hd*.15)
    s.ball('mouth', (0,hy-hd*.72,hz-hd*.28-o*hd*.10), (hd*.50,hd*.58,hd*(.10+.30*o))); s.ball('belly', (0,hy-hd*.62,hz-hd*.42-o*hd*.36), (hd*.50,hd*.60,hd*.17), turn=(o*22,0,0))
    for x in (-1,1):
        for j in range(3): s.spike('bone', (x*hd*.40, hy-hd*(.55+.28*j), hz-hd*.18+o*.03), (x*.1,0,-1), hd*.22, hd*.075)
        s.spike('bone', (x*hd*.46,hy-hd*.88,hz-hd*.40-o*hd*.32), (x*.55,-.45,1), hd*.60, hd*.12, (x*-.3,0,.5))
        s.spike('hide', (x*hd*.62,hy+hd*.35,hz+hd*.55), (x*.8,.35,.8), hd*.62, hd*.24)
    s.eyes((0,hy-hd*.72,hz+hd*.36), hd*.44, hd*(.21 if big else .27))
    n = K['sp']
    for i in range(n):   # the thorns stand up when it's angry
        t = i/(n-1); a = ((i*2.4) % 2 - 1)*(.95 if big else .75); y = -l*.62 + t*l*1.35; r = w*(1.10 - .30*max(0,t-.3)); q = s.rnd.uniform(.75,1.2)*(1.15-.45*t)*(1.15 if s.hot else 1)
        s.spike('bone' if i%3 else 'belly', (math.sin(a)*r*.86, y, h+.04+math.cos(a)*r*.86), (math.sin(a)*.9, .55-(.35 if s.hot else 0), math.cos(a)), K['sl']*q, w*(.17 if big else .22))
    G = s.up
    for i, x in enumerate((-1,1)):
        k = K['leg']; f = p['back'][i]; hip = G((x*w*.62,l*.55,h-.05))
        s.tube('hide', [hip, hip.lerp(f,.5)+V((x*.10,.10,.02)), f+V((0,.02,.04))], [k*1.9,k*1.05,k*.95], free=True); s.ball('dark', f+V((0,-.05,0)), (k*1.3,k*1.6,.09), free=True)
        paw = p['front'][i]; k *= 1.25; a = G((x*w*.80,-l*.42,h)); up = paw.z > h
        s.tube('hide', [a, a.lerp(paw,.5)+V((x*.12,.08 if not s.hot else -.02,.04)), paw+V((0,.03,.06))], [k*1.8,k*1.2,k*1.1], free=True); s.ball('dark', paw, (k*1.45,k*1.6,k*.95), free=True)
        for j in (-1,0,1): s.spike('bone', paw+V((j*k*.85,-k*1.2,0)), (j*.2,-1,.15 if up else -.3), k*((2.0 if big else 2.5) if s.hot else 1.2), k*(.36 if big else .45), free=True)
    s.up = lambda q: V(q) + V((0,p['shift'].y*.5,0)); t = p['tail']
    s.tube('hide', [(0,l*.86,h+.02),(.06,l*1.25,h+.10+.24*t),(.16,l*1.55,h+.02+.60*t)], [w*.26,w*.15,.03]); s.up = G
    if s.kind == 'littleBoss':
        for x in (-1,1): s.tube('bone', [(x*hd*.55,hy+.02,hz+hd*.55),(x*hd*1.35,hy-.02,hz+hd*.75),(x*hd*1.75,hy-hd*.75,hz+hd*1.15)], [hd*.26,hd*.20,.01])
    if s.kind == 'bigMonster':   # antlers of thorn
        for x in (-1,1):
            s.tube('bone', [(x*hd*.42,hy+.05,hz+hd*.65),(x*hd*1.45,hy+.16,hz+hd*1.40),(x*hd*2.0,hy+.02,hz+hd*2.6)], [hd*.23,hd*.18,.01])
            for f, way in ((.30,(x*.25,-.9,.8)),(.55,(x*1,-.1,.65)),(.78,(-x*.5,-.35,1))): at = V((x*hd*(.6+1.4*f),hy+.12,hz+hd*(.65+1.8*f))); s.spike('bone', at, way, hd*.95, hd*.14)
    if p['sweep']:   # the pale marks its claws leave in the air
        part = p['sweep']; N = 12
        if big:
            for j in (-1,0,1):
                r = .95+.17*j; arc = [V((math.cos(a)*r*l*1.5, -l*1.15-math.sin(a)*r*l*1.05, .30+1.25*(1-i/(N-1)))) for i, a in enumerate(.35+1.6*q/(N-1) for q in range(N))]
                s.fan(arc, [q+V((0,0,.17)) for q in arc], [part*(i/(N-1))**.8 for i in range(N)])
        else:
            for x in (-1,1):
                for j in (-.16,0,.16):
                    arc = [V((x*w*.95+j, -l*1.0-l*1.35*math.sin(a), .20+h*2.0*math.cos(a))) for a in (math.pi/2*i/(N-1) for i in range(N))]
                    s.fan(arc, [q+V((.07,0,.05)) for q in arc], [part*(i/(N-1))**.8 for i in range(N)])

for kind in (SIZES if KINDS == 'all' else KINDS.split(',')):
    K = SIZES[kind]; all_ = moments(kind)
    for m in (range(len(all_)) if WHICH == 'all' else map(int, WHICH.split(','))):
        s = Maker(kind, all_[m]); build(s); sc = s.scene
        sun = bpy.data.lights.new('Sun','SUN'); sun.energy, sun.angle = 3.6,.06; o = bpy.data.objects.new('Sun',sun); o.rotation_euler=(math.radians(48),math.radians(-34),0); sc.collection.objects.link(o)
        world = bpy.data.worlds.new('W'); sc.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[1].default_value = 0
        cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type='ORTHO'; cam.data.ortho_scale = SPAN
        cam.rotation_euler=(math.pi/2-TILT,0,0); cam.location = V((0,math.sin(TILT),math.cos(TILT)))*(FOOT*SPAN) - V((0,math.cos(TILT),-math.sin(TILT)))*12
        R = sc.render; R.engine='BLENDER_EEVEE'; R.film_transparent=True; R.image_settings.file_format='PNG'; R.image_settings.color_mode='RGBA'; R.resolution_x=R.resolution_y=round(SPAN*K['unit']*K['detail']); sc.view_settings.view_transform='Standard'; sc.eevee.taa_render_samples=16
        for d in (range(8) if WAYS == 'all' else map(int, WAYS.split(','))):
            s.root.rotation_euler.z = math.pi/2 - d*math.tau/8; R.filepath = os.path.join(OUT, f'{kind}-{d}-{m:02}.png'); bpy.ops.render.render(write_still=True)
