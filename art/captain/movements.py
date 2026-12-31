# The Captain's skeleton and movements, and its pictures for the game. How to run it: docs/character-models.md.
#   blender -b build/chunky.blend -P movements.py -- build               saves captain.blend
#   blender -b captain.blend -P movements.py -- pictures figure 0 4      or team, for directions 0 to 3
import bpy, sys, math, os
from mathutils import Quaternion, Vector
V = Vector
HERE = os.path.dirname(os.path.abspath(__file__))
STAND, WALK, SWING = list(range(1, 7)), list(range(20, 30)), list(range(40, 47))
MOMENTS = STAND + WALK + SWING
DIRECTIONS, TILT, PER_UNIT = 8, math.asin(.68), 40.5
BOX, FOOT_UP, DETAIL = 160, 50, 2
scene = bpy.context.scene

def build():
    KNEE, HIP, WAIST, SH, HEAD = .30, .55, .68, 1.04, 1.36
    bones = {'hips': ((0, 0, HIP), (0, 0, WAIST), None), 'chest': ((0, 0, WAIST), (0, 0, SH), 'hips'), 'head': ((0, 0, SH+.06), (0, 0, HEAD+.2), 'chest'),
             'cape1': ((0, .24, SH), (0, .32, .78), 'chest'), 'cape2': ((0, .32, .78), (0, .42, .46), 'cape1'), 'cape3': ((0, .42, .46), (0, .52, .12), 'cape2')}
    sword = [o for o in bpy.data.objects if o.name.split('.')[0] in ('Grip', 'Pommel', 'Guard', 'Blade')]
    def middle(o): return sum((v.co for v in o.data.vertices), V()) / len(o.data.vertices)
    hand = {-1 if middle(o).x < 0 else 1: middle(o) for o in bpy.data.objects if o.name.split('.')[0] == 'Hand'}
    elbows = {-1: V((-.4675, -.02, SH-(SH-WAIST)*.62)), 1: V((.5015, .05, SH-(SH-WAIST)*.64))}
    for s, n in ((-1, 'R'), (1, 'L')):
        shoulder = V((s*.34, 0, SH-.02))
        bones['arm.'+n] = (shoulder, elbows[s], 'chest'); bones['pad.'+n] = (shoulder, shoulder+V((s*.1, 0, .05)), 'chest')
        bones['fore.'+n] = (elbows[s], hand[s], 'arm.'+n); bones['wrist.'+n] = (hand[s], hand[s]+V((0, -.1, .05)), 'fore.'+n)
        bones['leg.'+n] = ((s*.13, 0, HIP), (s*.165, -.03, KNEE), 'hips'); bones['shin.'+n] = ((s*.165, -.03, KNEE), (s*.188, .02, .05), 'leg.'+n)
    data = bpy.data.armatures.new('Skeleton'); rig = bpy.data.objects.new('Skeleton', data); scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    for n, (a, b, up) in bones.items():
        e = data.edit_bones.new(n); e.head, e.tail = a, b
        if up: e.parent = data.edit_bones[up]
    bpy.ops.object.mode_set(mode='OBJECT'); rig.show_in_front = True
    fixed = {'chest': 'Breastplate Tabard Badge Collar', 'hips': 'Tunic Hem Belt Buckle Thigh_plate', 'head': 'Face Nose Eye Brow Moustache Beard Helmet Helmet_band Crest', 'wrist.R': 'Grip Pommel Guard Blade'}
    where = {p.replace('_', ' '): b for b, ps in fixed.items() for p in ps.split()}
    sided = {'Shoulder': 'pad', 'Shoulder rim': 'pad', 'Bracer': 'fore', 'Cuff': 'fore', 'Hand': 'wrist', 'Knee': 'shin', 'Greave': 'shin', 'Boot': 'shin'}
    soles = {'R': [], 'L': []}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        kind, s = o.name.split('.')[0], 'R' if middle(o).x < 0 else 'L'
        def share(weights):  # weights(v) -> {bone: weight}
            for v in o.data.vertices:
                for b, w in weights(v.co).items():
                    if w > 0: (o.vertex_groups.get(b) or o.vertex_groups.new(name=b)).add([v.index], w, 'REPLACE')
        def bend(upper, lower, at, way, soft):
            def f(c): k = min(1, max(0, .5 + (c - at).dot(way) / soft)); return {upper: 1-k, lower: k}
            return f
        if kind in where: share(lambda c: {where[kind]: 1})
        elif kind in sided: share(lambda c: {f'{sided[kind]}.{s}': 1})
        elif kind == 'Leg': share(bend('leg.'+s, 'shin.'+s, V((0, 0, KNEE)), V((0, 0, -1)), .10))
        elif kind == 'Sleeve': e = elbows[-1 if s == 'R' else 1]; share(bend('arm.'+s, 'fore.'+s, e, (hand[-1 if s == 'R' else 1]-e).normalized(), .10))
        elif kind == 'Cape':
            stops = [('chest', SH+.03), ('cape1', .90), ('cape2', .58), ('cape3', .25)]
            def cape(c):
                if c.z >= stops[0][1]: return {'chest': 1}
                for (a, za), (b, zb) in zip(stops, stops[1:]):
                    if c.z >= zb: k = (za-c.z)/(za-zb); return {a: 1-k, b: k}
                return {'cape3': 1}
            share(cape)
        else: raise Exception('no bone for ' + o.name)
        if kind == 'Boot': soles[s] = [v.co.copy() for v in o.data.vertices if v.co.z < .06]
        o.parent = rig
        m = o.modifiers.new('Skeleton', 'ARMATURE'); m.object = rig
        with bpy.context.temp_override(object=o): bpy.ops.object.modifier_move_to_index(modifier='Skeleton', index=0)
    bpy.data.objects.remove(bpy.data.objects['Captain'])

    pb = rig.pose.bones
    for b in pb: b.rotation_mode = 'QUATERNION'
    def turn(name, forward=0, twist=0, side=0):  # degrees, on top of the standing pose
        rest = pb[name].bone.matrix_local.to_quaternion()
        q = Quaternion((0, 0, 1), math.radians(twist)) @ Quaternion((0, 1, 0), math.radians(side)) @ Quaternion((1, 0, 0), math.radians(-forward))
        pb[name].rotation_quaternion = rest.inverted() @ q @ rest
    def pose(frame, legs=(0, 0), knees=(0, 0), sword=(0, 0, 0), left=(0, 0), lean=0, twist=0, cape=(0, 0, 0), sway=0, breathe=0):
        for i, n in enumerate('RL'): turn('leg.'+n, legs[i]); turn('shin.'+n, -knees[i])
        turn('arm.R', sword[0]); turn('fore.R', sword[1]); turn('wrist.R', sword[2]); turn('pad.R', sword[0]*.38, side=-sword[0]*.12)
        turn('arm.L', left[0]); turn('fore.L', left[1]); turn('pad.L', left[0]*.35)
        turn('chest', lean, twist=twist); turn('head', -lean*.75-15, twist=-twist*.8)
        for i in range(3): turn(f'cape{i+1}', -cape[i] - (lean if i == 0 else 0)*.8, side=sway*(i+1)*.5)
        pb['hips'].location = (0, 0, 0); pb['chest'].scale = (1+breathe*.5, 1+breathe*.4, 1+breathe*.5)
        bpy.context.view_layer.update()
        low = min((pb['shin.'+n].matrix @ pb['shin.'+n].bone.matrix_local.inverted() @ c).z for n in 'RL' for c in soles[n])
        pb['hips'].location = pb['hips'].bone.matrix_local.to_quaternion().inverted() @ V((0, 0, .012-low))
        for b in pb:
            b.keyframe_insert('rotation_quaternion', frame=frame)
        pb['hips'].keyframe_insert('location', frame=frame); pb['chest'].keyframe_insert('scale', frame=frame)
    for i, f in enumerate(STAND):
        w = math.sin(math.tau*i/len(STAND))
        pose(f, sword=(1.5*w, 2*w, 0), left=(-1.5*w, 0), breathe=.022*w, cape=(1+w, 1.5*w, 2*w), sway=1.5*w)
    for i, f in enumerate(WALK):
        p = math.tau*i/len(WALK); s, c = math.sin(p), math.cos(p)
        pose(f, legs=(40*s, -40*s), knees=(8+55*max(0, c), 8+55*max(0, -c)), sword=(-14*s, 8-4*s, -6), left=(34*s, 14+10*s), lean=8, twist=-9*s,
             cape=(20+4*abs(c), 9+5*math.sin(2*p), 6+7*math.sin(2*p-1)), sway=4*s)
    swing = [((-4, -4), (4, 4), (72, 30, 0), (-8, 10), -6, -16, (2, 2, 2)), ((6, -14), (16, 6), (128, 14, 4), (-22, 20), -11, -28, (0, -3, -4)),
             ((22, -20), (26, 8), (88, -24, -40), (-10, 24), 8, 0, (14, 8, 6)), ((28, -24), (30, 6), (46, -30, -70), (12, 30), 19, 24, (26, 16, 12)),
             ((28, -24), (32, 8), (24, -20, -84), (18, 30), 21, 30, (24, 20, 18)), ((22, -18), (26, 8), (15, -12, -58), (12, 22), 13, 20, (14, 14, 16)), ((9, -8), (12, 5), (6, -4, -20), (4, 8), 5, 7, (6, 6, 8))]
    for f, (legs, knees, sword_, left, lean, twist, cape) in zip(SWING, swing): pose(f, legs, knees, sword_, left, lean, twist, cape)
    for n, f in (('stand', STAND[0]), ('walk', WALK[0]), ('swing', SWING[0])): scene.timeline_markers.new(n, frame=f)
    scene.frame_start, scene.frame_end = 1, SWING[-1]

    # what the blade sweeps, as a pale crescent for the three quick moments
    pale = bpy.data.materials.new('Sweep'); pale.use_nodes = True; t = pale.node_tree; t.nodes.clear()
    e, clear, mix, out, at = (t.nodes.new('ShaderNode'+k) for k in ('Emission', 'BsdfTransparent', 'MixShader', 'OutputMaterial', 'Attribute'))
    at.attribute_name = 'fade'; e.inputs[0].default_value = (1, .97, .85, 1); t.links.new(at.outputs['Fac'], mix.inputs[0]); t.links.new(clear.outputs[0], mix.inputs[1]); t.links.new(e.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], out.inputs[0])
    pale.surface_render_method = 'BLENDED'
    blade = next(o for o in sword if o.name.startswith('Blade')); low, high = sum((v.co for v in list(blade.data.vertices)[:4]), V())/4, sum((v.co for v in list(blade.data.vertices)[12:16]), V())/4
    w = pb['wrist.R']
    for f, back in ((SWING[2], 1.0), (SWING[3], 1.5), (SWING[4], 1.2)):
        vs, fs, fade, n = [], [], [], 14
        for i in range(n+1):
            x = f - back*(1-i/n); scene.frame_set(math.floor(x), subframe=x-math.floor(x)); m = w.matrix @ w.bone.matrix_local.inverted()
            a, b = m @ low, m @ high
            for k, strong in ((.35, 0), (.72, .45), (1.0, .85)): vs.append(a.lerp(b, k)); fade.append(strong*(i/n)**1.3)
        for i in range(n):
            for k in range(2): fs.append((i*3+k, i*3+k+1, i*3+k+4, i*3+k+3))
        me = bpy.data.meshes.new('Sweep'); me.from_pydata(vs, [], fs); at = me.attributes.new('fade', 'FLOAT', 'POINT')
        for i, q in enumerate(fade): at.data[i].value = q
        me.materials.append(pale); o = bpy.data.objects.new(f'Sweep {f}', me); scene.collection.objects.link(o); o.parent = rig; o.visible_shadow = False
        for x, hide in ((1, True), (f-1, True), (f, False), (f+1, True)): o.hide_render = o.hide_viewport = hide; o.keyframe_insert('hide_render', frame=x); o.keyframe_insert('hide_viewport', frame=x)

    # team parts are grey here, and the game colors them
    for name, grey in (('team', .82), ('cape', .36)):
        for m in bpy.data.materials:
            if m.name == f'{name} comic':
                for node in m.node_tree.nodes:
                    if node.type == 'MIX_RGB' and node.blend_type == 'MULTIPLY': node.inputs[1].default_value = (grey, grey, grey, 1)
    for o in bpy.data.objects:
        if o.type == 'MESH' and 'mat' in o:
            o.data.materials[0] = bpy.data.materials[f"{o['mat']} comic"]
            if 'Outline' in o.modifiers: o.modifiers['Outline'].show_render = True
    cam = scene.camera; look, up = V((0, math.cos(TILT), -math.sin(TILT))), V((0, math.sin(TILT), math.cos(TILT)))
    cam.rotation_euler = (math.pi/2-TILT, 0, 0); cam.data.ortho_scale = BOX/PER_UNIT; cam.location = up*((BOX/2-FOOT_UP)/PER_UNIT) - look*10
    scene.render.resolution_x = scene.render.resolution_y = BOX*DETAIL; scene.eevee.taa_render_samples = 16
    scene.frame_set(1); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'captain.blend'))

def pictures(tag, first, last, few=False):
    rig = bpy.data.objects['Skeleton']; out = os.path.join(HERE, 'build', 'frames'); os.makedirs(out, exist_ok=True)
    if tag == 'team':
        def flat(kind, cull):
            m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a, b = t.nodes.new(kind), t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(a.outputs[0], b.inputs[0]); m.use_backface_culling = cull; return m
        white, hole, edge = flat('ShaderNodeEmission', False), flat('ShaderNodeHoldout', False), flat('ShaderNodeHoldout', True)
        for o in list(bpy.data.objects):
            if o.name.startswith('Sweep'): bpy.data.objects.remove(o)
            elif o.type == 'MESH': o.data.materials[0] = white if o['mat'] in ('team', 'cape') else hole; o.data.materials[1] = edge
    for d in range(first, last):
        rig.rotation_euler.z = math.pi/2 - d*math.tau/DIRECTIONS
        for i, f in enumerate(MOMENTS):
            if few and i not in (0, 6, 8, 11, 13, 16, 17, 18, 19, 20): continue
            scene.frame_set(f); scene.render.filepath = os.path.join(out, f'{tag}-{d}-{i:02}.png'); bpy.ops.render.render(write_still=True)

job, *rest = sys.argv[sys.argv.index('--')+1:]
build() if job == 'build' else pictures(rest[0], int(rest[1]), int(rest[2]), 'few' in rest)
