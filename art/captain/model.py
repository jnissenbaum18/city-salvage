# The Captain's model, before it has a skeleton. The game uses chunky and comic. heroic and realistic, and the painted
# surface, are the others Peter compared on 30 Dec 2026. How to run it: docs/character-models.md.
#   MODEL_ONLY=1 blender -b --factory-startup -P model.py -- chunky      without MODEL_ONLY it takes sample pictures too
import bpy, sys, math, os
from mathutils import Vector, Matrix
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build'); os.makedirs(HERE, exist_ok=True)
SHAPE = sys.argv[-1]
V = Vector
P = {
 'chunky': dict(knee=.30, hip=.55, waist=.68, chest=.92, sh=1.04, head=1.36, hr=.27, shw=.34, hipw=.21, waistw=.235, chestw=.31, arm=.085, leg=.105, hand=.105, boot=.15, sl=.90, sw=.085, eye=.034, pad=.17, tall=1.86),
 'heroic': dict(knee=.52, hip=.96, waist=1.10, chest=1.37, sh=1.53, head=1.80, hr=.155, shw=.35, hipw=.185, waistw=.19, chestw=.30, arm=.078, leg=.10, hand=.078, boot=.125, sl=1.18, sw=.075, eye=.017, pad=.165, tall=2.16),
 'realistic': dict(knee=.50, hip=.92, waist=1.05, chest=1.28, sh=1.44, head=1.67, hr=.122, shw=.225, hipw=.15, waistw=.15, chestw=.195, arm=.05, leg=.073, hand=.05, boot=.095, sl=.95, sw=.048, eye=.012, pad=.095, tall=1.95),
}[SHAPE]
C = dict(steel=(.23,.27,.35), gold=(.80,.46,.08), team=(.05,.22,.72), cape=(.035,.12,.42), leather=(.20,.095,.045), cloth=(.10,.10,.14), skin=(.80,.47,.31), hair=(.15,.10,.08), eye=(.012,.012,.02), blade=(.62,.70,.82))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = bpy.data.objects.new('Captain', None); scene.collection.objects.link(root)

def material(name, style):
    m = bpy.data.materials.new(f'{name} {style}'); m.use_nodes = True; m.use_fake_user = True
    t = m.node_tree; t.nodes.clear(); n, l = t.nodes.new, t.links.new
    metal = name in ('steel', 'gold', 'blade')
    lit = n('ShaderNodeBsdfDiffuse'); lit.inputs[0].default_value = (1, 1, 1, 1)
    rgb = n('ShaderNodeShaderToRGB'); l(lit.outputs[0], rgb.inputs[0])
    ramp = n('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    def mix(kind, a, b, amount=1):
        x = n('ShaderNodeMixRGB'); x.blend_type = kind; x.inputs[0].default_value = amount
        for i, v in ((1, a), (2, b)):
            if isinstance(v, tuple): x.inputs[i].default_value = v
            else: l(v, x.inputs[i])
        return x.outputs[0]
    base = (*C[name], 1)
    if style == 'comic':
        ramp.color_ramp.interpolation = 'CONSTANT'
        e[0].color = (.36, .36, .50, 1); e[1].position = .30; e[1].color = (1, 1, 1, 1)
        if metal: x = e.new(.86); x.color = (1.9, 1.85, 1.75, 1)
        l(rgb.outputs[0], ramp.inputs[0])
        out = mix('MULTIPLY', base, ramp.outputs[0])
    else:
        # strokes break up the light's edges and the color, shadows go cool and lights warm
        where = n('ShaderNodeTexCoord'); size = n('ShaderNodeMapping'); size.inputs['Scale'].default_value = (9, 9, 3.2); size.inputs['Rotation'].default_value = (.5, .4, 0)
        l(where.outputs['Object'], size.inputs[0])
        strokes = n('ShaderNodeTexNoise'); strokes.inputs['Scale'].default_value = 1.5; strokes.inputs['Detail'].default_value = 3; l(size.outputs[0], strokes.inputs['Vector'])
        light = n('ShaderNodeMath'); light.operation = 'MULTIPLY_ADD'; light.inputs[1].default_value = .55; light.inputs[2].default_value = -.275; l(strokes.outputs[0], light.inputs[0])
        total = n('ShaderNodeMath'); total.operation = 'ADD'; l(rgb.outputs[0], total.inputs[0]); l(light.outputs[0], total.inputs[1])
        e[0].color = (.17, .17, .33, 1); e[1].color = (1.55, 1.42, 1.15, 1) if not metal else (2.3, 2.15, 1.8, 1)
        for at, c in ((.22, (.40, .36, .50)), (.45, (.82, .78, .78)), (.72, (1.12, 1.05, .95))): x = e.new(at); x.color = (*c, 1)
        l(total.outputs[0], ramp.inputs[0])
        out = mix('MULTIPLY', base, ramp.outputs[0])
        spots = n('ShaderNodeTexNoise'); spots.inputs['Scale'].default_value = 7; spots.inputs['Detail'].default_value = 6; l(where.outputs['Object'], spots.inputs['Vector'])
        worn = n('ShaderNodeValToRGB'); w = worn.color_ramp.elements; w[0].position, w[1].position = .38, .62; w[0].color, w[1].color = (.88, .86, .88, 1), (1.05, 1.04, 1.02, 1); l(spots.outputs[0], worn.inputs[0])
        out = mix('MULTIPLY', out, worn.outputs[0])
        place = n('ShaderNodeNewGeometry'); split = n('ShaderNodeSeparateXYZ'); l(place.outputs['Position'], split.inputs[0])
        up = n('ShaderNodeMapRange'); up.inputs['From Max'].default_value = P['tall']; up.inputs['To Min'].default_value = .62; up.inputs['To Max'].default_value = 1.12; l(split.outputs['Z'], up.inputs[0])
        grey = n('ShaderNodeCombineColor'); [l(up.outputs[0], grey.inputs[i]) for i in range(3)]
        out = mix('MULTIPLY', out, grey.outputs[0])
        edge = n('ShaderNodeLayerWeight'); edge.inputs[0].default_value = .25
        rim = n('ShaderNodeValToRGB'); r = rim.color_ramp.elements; r[0].position, r[1].position = .55, .95; r[0].color, r[1].color = (0, 0, 0, 1), (.16, .22, .34, 1); l(edge.outputs['Facing'], rim.inputs[0])
        out = mix('ADD', out, rim.outputs[0])
    if name == 'eye': out = mix('MIX', base, base)
    glow, end = n('ShaderNodeEmission'), n('ShaderNodeOutputMaterial')
    l(out, glow.inputs[0]); l(glow.outputs[0], end.inputs[0])
    return m
MATS = {(k, s): material(k, s) for k in C for s in ('comic', 'painted')}
ink = bpy.data.materials.new('Ink'); ink.use_nodes = True; t = ink.node_tree; t.nodes.clear()
a, b = t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial'); a.inputs[0].default_value = (.008, .009, .018, 1); t.links.new(a.outputs[0], b.inputs[0])
ink.use_backface_culling = True; ink.use_backface_culling_shadow = True
parts = []

def add(name, mat, verts, faces, smooth=2, line=1, thick=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.parent = root
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    for p in me.polygons: p.use_smooth = True
    if thick: m = o.modifiers.new('Thick', 'SOLIDIFY'); m.thickness = thick; m.offset = 0
    if smooth: m = o.modifiers.new('Smooth', 'SUBSURF'); m.levels = m.render_levels = smooth
    o['mat'], o['line'] = mat, line
    me.materials.append(MATS[mat, 'comic']); me.materials.append(ink)
    parts.append(o); return o

def rings(name, mat, rows, n=20, square=2.0, **k):
    """A body made of rings: (centre, side vector, front vector)."""
    vs, fs = [], []
    for c, a, b in rows:
        for i in range(n):
            t = math.tau * i / n; x, y = math.cos(t), math.sin(t)
            f = (abs(x) ** square + abs(y) ** square) ** (-1 / square)
            vs.append(V(c) + V(a) * x * f + V(b) * y * f)
    for r in range(len(rows) - 1):
        for i in range(n): j = (i + 1) % n; fs.append((r*n+i, r*n+j, (r+1)*n+j, (r+1)*n+i))
    fs.append(tuple(range(n))); fs.append(tuple((len(rows)-1)*n+i for i in range(n)))
    return add(name, mat, vs, fs, **k)
def stack(name, mat, rows, **k):  # (z, half width, half depth, y)
    return rings(name, mat, [((0, y, z), (w, 0, 0), (0, d, 0)) for z, w, d, y in rows], **k)
def tube(name, mat, pts, radii, **k):
    pts = [V(p) for p in pts]; rows = []
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]).normalized()
        s = d.cross(V((0, 1, 0)) if abs(d.y) < .9 else V((1, 0, 0))).normalized(); f = d.cross(s)
        rows.append((p, s * radii[i], f * radii[i]))
    a, b = rows[0], rows[-1]  # a second ring close by keeps the ends from shrinking to a point
    rows = [a, (a[0] + (rows[1][0]-a[0])*.06, a[1], a[2])] + rows[1:-1] + [(b[0] + (rows[-2][0]-b[0])*.06, b[1], b[2]), b]
    return rings(name, mat, rows, n=16, **k)
def ball(name, mat, at, size, rot=None, n=20, keep=None, **k):
    vs, fs, rows = [], [], n // 2 + 1
    for r in range(rows):
        for i in range(n):
            u, w = math.pi * (r + .02) / (rows - 1 + .04), math.tau * i / n
            v = V((math.sin(u)*math.cos(w)*size[0], math.sin(u)*math.sin(w)*size[1], math.cos(u)*size[2]))
            vs.append(v)
    def ok(f): return keep is None or keep(sum((vs[i] for i in f), V()) / len(f))
    for r in range(rows - 1):
        for i in range(n):
            j = (i+1) % n; f = (r*n+i, r*n+j, (r+1)*n+j, (r+1)*n+i)
            if ok(f): fs.append(f)
    if keep is None: fs += [tuple(range(n)), tuple((rows-1)*n+i for i in range(n))]
    elif ok(range(n)): fs.append(tuple(range(n)))
    m = rot or Matrix.Identity(3)
    return add(name, mat, [m @ v + V(at) for v in vs], fs, **{'smooth': 1, **k})

p = type('P', (), P)
lx = p.hipw * .62
foot = lx + p.leg * .55
for s in (-1, 1):
    hip, knee, ankle = V((s*lx, 0, p.hip)), V((s*(lx+foot)/2*1.04, -.05*(p.hip/.9), p.knee)), V((s*foot, .02, p.boot*.75))
    tube('Leg', 'cloth', [hip, hip.lerp(knee, .5), knee, knee.lerp(ankle, .4), ankle], [p.leg*1.2, p.leg*1.15, p.leg*.9, p.leg*.92, p.leg*.7])
    tube('Greave', 'steel', [knee.lerp(ankle, .12), knee.lerp(ankle, .4), knee.lerp(ankle, .95)], [p.leg*1.12, p.leg*1.2, p.leg*.88])
    ball('Knee', 'steel', knee + V((0, -p.leg*.45, 0)), (p.leg*.85, p.leg*.65, p.leg*.85))
    b = p.boot
    rings('Boot', 'leather', [((s*foot, y*b, z*b), (w*b, 0, 0), (0, 0, h*b)) for y, z, w, h in ((.75, .42, .3, .32), (.62, .5, .52, .48), (.1, .56, .56, .55), (-.6, .42, .60, .41), (-1.15, .32, .5, .31), (-1.3, .3, .28, .2))], n=16, square=2.8)
d = p.chestw * .68
hem = p.hip - (p.hip - p.knee) * .42
stack('Tunic', 'team', [(hem, p.hipw*1.52, p.hipw*1.30, 0), (hem+.02, p.hipw*1.52, p.hipw*1.30, 0), (p.hip, p.hipw*1.30, p.hipw*1.05, 0), (p.waist, p.waistw*1.02, p.waistw*.80, 0)])
stack('Hem', 'gold', [(hem-.02, p.hipw*1.60, p.hipw*1.38, 0), (hem+.035, p.hipw*1.59, p.hipw*1.37, 0)], smooth=1)
stack('Breastplate', 'steel', [(p.waist-.01, p.waistw*1.03, p.waistw*.82, 0), (p.waist+.03, p.waistw*1.05, p.waistw*.84, 0), (p.waist*.5+p.chest*.5, p.chestw*.92, d*.95, -.01), (p.chest, p.chestw*1.03, d*1.10, -.015), (p.sh, p.chestw*.86, d*.85, 0), (p.sh+p.chestw*.18, p.chestw*.42, d*.55, .01)])
stack('Belt', 'leather', [(p.waist-.045, p.waistw*1.14, p.waistw*.93, 0), (p.waist-.035, p.waistw*1.16, p.waistw*.95, 0), (p.waist+.02, p.waistw*1.13, p.waistw*.92, 0), (p.waist+.03, p.waistw*1.10, p.waistw*.90, 0)], smooth=1)
ball('Buckle', 'gold', (0, -p.waistw*.95, p.waist-.008), (p.waistw*.27, .028, p.waistw*.25))
# plates over the thighs, and a gold line across the chest
for s in (-1, 1):
    top, low = p.waist-.05, p.hip-(p.hip-p.knee)*.28
    vs, fs = [], []
    for r in range(4):
        z = top + (low-top)*r/3; k = 1.16 + .40*r/3
        for i in range(5):
            a = math.radians(-78 + 96*i/4) ; w = p.hipw*k*(1.0 if r < 3 else .97)
            vs.append((s*math.cos(a)*w, math.sin(a)*w*.86, z - (.03 if r == 3 and i in (1, 2, 3) else 0)))
    for r in range(3):
        for i in range(4): fs.append((r*5+i, r*5+i+1, r*5+i+6, r*5+i+5))
    add('Thigh plate', 'steel', vs, fs, smooth=1, thick=.022)
vs, fs = [], []
rows = [(p.sh+.01, p.chestw*.88, d*.92), (p.chest, p.chestw*1.03, d*1.10), (p.waist*.5+p.chest*.5, p.chestw*.92, d*.97), (p.waist+.02, p.waistw*1.05, p.waistw*.86)]
for z, w, e in rows:
    for i in range(7):
        a = math.radians(-90 + 33*(i-3)/3); vs.append((math.cos(a)*(w+.018), math.sin(a)*(e+.018)-.012, z))
for j in range(3):
    for i in range(6): fs.append((j*7+i, j*7+i+1, j*7+i+8, j*7+i+7))
add('Tabard', 'team', vs, fs, smooth=2, thick=.018)
ball('Badge', 'gold', (0, -d*1.12-.035, p.chest+.01), (p.chestw*.24, .022, p.chestw*.28), n=12)
stack('Collar', 'steel', [(p.sh+p.chestw*.10, p.chestw*.50, d*.68, .01), (p.sh+p.chestw*.30, p.hr*.62, p.hr*.62, 0), (p.sh+p.chestw*.38, p.hr*.66, p.hr*.66, 0)], smooth=1)
# arms: the sword hand forward and out, the other a fist by the hip
arms = {-1: (V((-(p.shw+p.arm*1.5), -.02, p.sh-(p.sh-p.waist)*.62)), V((-(p.shw+p.arm*2.0), -.26*(p.tall/1.95), p.waist-(p.sh-p.waist)*.02))),
         1: (V((p.shw+p.arm*1.9, .05, p.sh-(p.sh-p.waist)*.64)), V((p.shw+p.arm*1.3, -.13, p.waist-(p.sh-p.waist)*.30)))}
for s, (elbow, hand) in arms.items():
    sh = V((s*p.shw, 0, p.sh-.02))
    tube('Sleeve', 'cloth', [sh, sh.lerp(elbow, .5), elbow, elbow.lerp(hand, .3)], [p.arm*1.1, p.arm*1.12, p.arm*.88, p.arm*.85])
    tube('Bracer', 'steel', [elbow.lerp(hand, .12), elbow.lerp(hand, .45), elbow.lerp(hand, .9)], [p.arm*1.18, p.arm*1.2, p.arm*.88])
    tube('Cuff', 'gold', [elbow.lerp(hand, .08), elbow.lerp(hand, .2)], [p.arm*1.32, p.arm*1.30], smooth=1)
    ball('Hand', 'leather', hand, (p.hand, p.hand*1.05, p.hand*.95))
    tilt = Matrix.Rotation(math.radians(s*22), 3, 'Y')
    k = 1.14 if s > 0 else 1  # the shield side's plate is bigger
    for j, (drop, f) in enumerate(((.075, .92), (0, 1.08))):
        at = sh + V((s*(.03+drop*.55)*p.pad/.165, -.005, (.035-drop*1.1)*p.pad/.165))
        size = (p.pad*f*k, p.pad*f*.95*k, p.pad*f*.80*k)
        ball('Shoulder', 'steel', at, size, tilt, keep=lambda v, z=size[2]: v.z > -.12*z, thick=.02)
        ring = [((at + tilt @ V((0, 0, z))), tilt @ V((size[0]*1.09, 0, 0)), tilt @ V((0, size[1]*1.09, 0))) for z in (-.20*size[2], .06*size[2])]
        rings('Shoulder rim', 'gold', ring, n=40, smooth=0)
# head
h, r = V((0, -.01, p.head)), p.hr
ball('Face', 'skin', h + V((0, -r*.02, -r*.08)), (r*.84, r*.88, r*.98))
ball('Nose', 'skin', h + V((0, -r*.93, -r*.12)), (r*.12, r*.16, r*.17), line=0)
for s in (-1, 1):
    ball('Eye', 'eye', h + V((s*r*.30, -r*.85, r*.04)), (p.eye, p.eye*.6, p.eye*1.35), line=0)
    tube('Brow', 'hair', [h + V((s*r*.12, -r*.94, r*.17)), h + V((s*r*.32, -r*.90, r*.25)), h + V((s*r*.52, -r*.75, r*.22))], [r*.045, r*.06, r*.035], line=0)
    tube('Moustache', 'hair', [h + V((0, -r*.97, -r*.28)), h + V((s*r*.22, -r*.93, -r*.33)), h + V((s*r*.42, -r*.74, -r*.46))], [r*.07, r*.09, r*.04], line=0)
ball('Beard', 'hair', h + V((0, -r*.17, -r*.36)), (r*.80, r*.80, r*.88), keep=lambda v: v.z < -.10*r or (abs(v.x) > r*.52 and v.z < .35*r and v.y < .2*r), thick=r*.10, line=1)
def shell(v):  # open at the face, with cheek guards
    front = v.y < -.25*r
    return v.z > -.62*r and not (front and v.z < .30*r and abs(v.x) < .66*r)
ball('Helmet', 'steel', h + V((0, .01, r*.06)), (r*1.06, r*1.10, r*1.12), n=32, keep=shell, thick=r*.10)
band = [(h + V((0, .01, z*r)), V((w*r, 0, 0)), V((0, w*r*1.03, 0))) for z, w in ((.32, 1.15), (.50, 1.10))]
rings('Helmet band', 'gold', band, n=48, smooth=0)
# crest, from brow to nape
vs, fs, n = [], [], 13
for i in range(n):
    a = math.radians(-62 + 190*i/(n-1)); q = i/(n-1)
    out = 1.16 + ((.50 if p.hr > .2 else .85)*math.sin(math.pi*min(1, q*.86+.13))**.8)
    for f, w in ((1.10, .10), ((1.10+out)/2, .15), (out, .07)):
        c = V((0, math.sin(a)*r*f, math.cos(a)*r*f*1.02 + .06*r))
        for s in (-1, 1): vs.append(h + c + V((s*w*r, 0, 0)))
for i in range(n-1):
    a, b = i*6, (i+1)*6
    for x, y in ((0, 2), (2, 4), (4, 5), (5, 3), (3, 1), (1, 0)): fs.append((a+x, a+y, b+y, b+x))
fs += [(0, 2, 4, 5, 3, 1), tuple((n-1)*6+x for x in (0, 2, 4, 5, 3, 1))]
add('Crest', 'team', vs, fs, smooth=2)
# cape
vs, fs, nx, nz = [], [], 17, 10
for j in range(nz):
    q = j/(nz-1); z = (p.sh+.05) + (.12*p.tall/2 - p.sh - .05)*q
    wide = p.shw*(.80 + .62*q)
    for i in range(nx):
        u = 2*i/(nx-1) - 1
        fold = math.sin(u*9.5+.6)*.030*q + math.sin(u*5)*.018*q
        y = d*.95 + .05 + .26*q**1.4 - (abs(u)**2.2)*(.10+.06*q) + fold
        vs.append((u*wide + .10*q*q, y, z + .02*math.sin(u*7)*q))
for j in range(nz-1):
    for i in range(nx-1): fs.append((j*nx+i, j*nx+i+1, (j+1)*nx+i+1, (j+1)*nx+i))
add('Cape', 'cape', vs, fs, smooth=2, thick=.022)
# sword, leaning out and forward so that it shows from every side
g = arms[-1][1]; way = V((-.42, -.50, .76)).normalized()
side = way.cross(V((0, 1, 0))).normalized(); flat = way.cross(side).normalized()
def along(k): return g + way*k
hl = p.hand
tube('Grip', 'leather', [along(-hl*1.7), along(hl*1.35)], [p.sw*.42, p.sw*.42], smooth=1)
ball('Pommel', 'gold', along(-hl*1.95), (p.sw*.62,)*3)
rings('Guard', 'gold', [(along(hl*1.35)+side*x*p.sw*2.5, way*p.sw*w, flat*p.sw*w) for x, w in ((-1, .30), (-.9, .42), (0, .36), (.9, .42), (1, .30))], n=12, smooth=1)
vs, fs = [], []
start = hl*1.4
for k, w in ((0, 1), (.80, .88), (.92, .62), (1, .02)):
    c = along(start + p.sl*k)
    vs += [c + side*p.sw*w, c + flat*p.sw*.30*min(1, w*1.2), c - side*p.sw*w, c - flat*p.sw*.30*min(1, w*1.2)]
for i in range(3):
    for j in range(4): fs.append((i*4+j, i*4+(j+1) % 4, (i+1)*4+(j+1) % 4, (i+1)*4+j))
fs += [(0, 1, 2, 3), (12, 13, 14, 15)]
blade = add('Blade', 'blade', vs, fs, smooth=0)
for q in blade.data.polygons: q.use_smooth = False

for o in parts:
    if o['line']:
        m = o.modifiers.new('Outline', 'SOLIDIFY'); m.thickness = .0085*p.tall; m.offset = 1; m.use_flip_normals = True; m.use_rim = False; m.material_offset = 1; m.material_offset_rim = 1
sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy, sun.angle = 3.6, .06
o = bpy.data.objects.new('Sun', sun); o.rotation_euler = (math.radians(48), math.radians(-34), 0); scene.collection.objects.link(o)
world = bpy.data.worlds.new('World'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[1].default_value = 0
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.type = 'ORTHO'
R = scene.render; R.engine = 'BLENDER_EEVEE'; R.film_transparent = True; R.image_settings.file_format = 'PNG'; R.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
def aim(tilt, height, wide, px):
    look, up = V((0, math.cos(tilt), -math.sin(tilt))), V((0, math.sin(tilt), math.cos(tilt)))
    cam.rotation_euler = (math.pi/2 - tilt, 0, 0); cam.data.ortho_scale = wide; cam.location = up*height*math.cos(tilt) - look*10
    R.resolution_x, R.resolution_y = px
def shoot(name, turn):
    root.rotation_euler.z = math.radians(turn); R.filepath = os.path.join(HERE, name); bpy.ops.render.render(write_still=True)
T = p.tall
for style in () if os.environ.get('MODEL_ONLY') else ('comic', 'painted'):
    for o in parts:
        o.data.materials[0] = MATS[o['mat'], style]
        if 'Outline' in o.modifiers: o.modifiers['Outline'].show_render = style == 'comic'
    scene.eevee.taa_render_samples = 32
    aim(math.radians(14), T*.52, T*1.30, (880, 880)); shoot(f'{SHAPE}-{style}-big.png', 22)
    aim(math.asin(.68), T*.5, T*1.9, (480, 480))
    for i, turn in enumerate((0, 90, 205, 45)): shoot(f'{SHAPE}-{style}-game{i}.png', turn)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, f'{SHAPE}.blend'))
