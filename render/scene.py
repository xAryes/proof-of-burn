# The card, in real 3D: path traced in Blender, with ribbed glass that really refracts it.
#   blender -b --factory-startup -P render/scene.py -- <faces dir> <out dir> [--frames 1,40 | --range 1:700] [--res 1080] [--spp 96] [--resume] [--film crew]
# --film crew (crew.py), wall, deal, close or solo (shots.py): 4:5, with words. The faces folder then holds one folder per card: 00, 01...
import bpy, bmesh, math, sys, os, warnings
warnings.filterwarnings('ignore', category=DeprecationWarning)
from mathutils import Matrix, Quaternion, Vector
sys.path.insert(0, os.path.dirname(__file__))

a = sys.argv[sys.argv.index('--') + 1:]
from motion import FPS, LEN
opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
LAYER = opt('--layer')        # 'plate': everything but the words. 'words': only the words, in white on black (render/words.sh lays them on the plate)
FILM = opt('--film'); CREW, SKIN, CUTS = bool(FILM), [0], []
if FILM == 'crew': from crew import pose, N; SKIN = list(range(N))
elif FILM:
    from shots import FILMS; move, SKIN = FILMS[FILM]; CUTS = getattr(move, 'cuts', [])
    from motion import SEC; pose = lambda t: move(t * SEC)
else: from motion import pose
N = len(SKIN)
FACES, OUT = os.path.abspath(a[0]), os.path.abspath(a[1])
TWIST = tuple(float(v) for v in opt('--twist', '.9,.5,2.05').split(','))   # groove direction on the back
RES, SPP = int(opt('--res', 1080)), int(opt('--spp', 96))
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
W, H, T, R = 3.2, 2.016, 0.042, 0.135            # the card
PITCH, LENS_R, PANE = 0.125, 0.15, 7.0           # the glass: rib width, rib curvature, size
WALL_Z = -5.2
FROST = float(opt('--frost', .35))                 # how much the glass blurs what is far behind it

# ---------- node helpers
class G:
    """Small expression layer over shader nodes."""
    def __init__(s, tree): s.t, s.n, s.l = tree, tree.nodes, tree.links
    def node(s, kind, **kw):
        n = s.n.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.l.new(v, sock)
        elif v is not None: sock.default_value = v
    def m(s, op, x, y=None, z=None):
        n = s.node('ShaderNodeMath', operation=op)
        for i, v in enumerate((x, y, z)):
            if v is not None: s.put(n.inputs[i], v)
        return n.outputs[0]
    def add(s, *v):
        r = v[0]
        for x in v[1:]: r = s.m('ADD', r, x)
        return r
    def mul(s, *v):
        r = v[0]
        for x in v[1:]: r = s.m('MULTIPLY', r, x)
        return r
    def v(s, op, x, y=None, scale=None):
        n = s.node('ShaderNodeVectorMath', operation=op)
        s.put(n.inputs[0], x)
        if y is not None: s.put(n.inputs[1], y)
        if scale is not None: s.put(n.inputs['Scale'], scale)
        return n.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH') else n.outputs[0]
    def mix(s, f, x, y):
        n = s.node('ShaderNodeMixShader'); s.put(n.inputs[0], f); s.l.new(x, n.inputs[1]); s.l.new(y, n.inputs[2]); return n.outputs[0]
    def plus(s, x, y):
        n = s.node('ShaderNodeAddShader'); s.l.new(x, n.inputs[0]); s.l.new(y, n.inputs[1]); return n.outputs[0]
    def out(s, sh): s.l.new(sh, s.node('ShaderNodeOutputMaterial').inputs[0])

def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear()
    return m, G(m.node_tree)

# visible wavelengths, normalised so that all of them together are white
LAM = [(430, (.30, .05, 1.0)), (470, (.02, .28, 1.0)), (505, (.0, .85, .55)), (540, (.12, 1.0, .06)),
       (575, (.80, .85, .0)), (605, (1.0, .42, .0)), (645, (1.0, .06, .02))]
_sum = [sum(c[i] for _, c in LAM) for i in range(3)]
LAM = [(l, tuple(c[i] / _sum[i] for i in range(3))) for l, c in LAM]

def grating(g, uvx, uvy, d=1250., rough=.13, zero=(.1, .1, .11, 1), gain=1.0, twist=(0.9, 0.5, 0.35)):
    """A diffraction grating: every wavelength reflects the room at its own angle (sin shift = wavelength / groove spacing)."""
    ang = g.add(g.mul(uvx, twist[0]), g.mul(uvy, twist[1]), twist[2])
    c = g.node('ShaderNodeCombineXYZ'); g.put(c.inputs[0], g.m('COSINE', ang)); g.put(c.inputs[1], g.m('SINE', ang))
    tr = g.node('ShaderNodeVectorTransform', vector_type='VECTOR', convert_from='OBJECT', convert_to='WORLD'); g.put(tr.inputs[0], c.outputs[0])
    tang = g.v('NORMALIZE', tr.outputs[0])
    N = g.node('ShaderNodeNewGeometry').outputs['Normal']
    z = g.node('ShaderNodeBsdfAnisotropic'); g.put(z.inputs['Color'], zero); g.put(z.inputs['Roughness'], .16)
    sh = z.outputs[0]
    for order in (1, -1):
        for lam, col in LAM:
            b = g.node('ShaderNodeBsdfAnisotropic')
            g.put(b.inputs['Color'], (*[min(1, x * gain) for x in col], 1)); g.put(b.inputs['Roughness'], rough)
            g.put(b.inputs['Normal'], g.v('NORMALIZE', g.v('ADD', N, g.v('SCALE', tang, scale=order * lam / d / 2))))
            sh = g.plus(sh, b.outputs[0])
    return sh

def face(name, back, folder):
    m, g = material(name)
    p = g.node('ShaderNodeSeparateXYZ'); g.put(p.inputs[0], g.node('ShaderNodeTexCoord').outputs['Object'])
    x, y = p.outputs[0], p.outputs[1]
    u = g.add(g.mul(x, (-1 if back else 1) / W), .5); v = g.add(g.mul(y, 1 / H), .5)
    uv = g.node('ShaderNodeCombineXYZ'); g.put(uv.inputs[0], u); g.put(uv.inputs[1], v)
    def tex(f, data):
        n = g.node('ShaderNodeTexImage', interpolation='Cubic', extension='EXTEND'); n.image = bpy.data.images.load(f'{folder}/{f}.png')
        if data: n.image.colorspace_settings.name = 'Non-Color'
        g.put(n.inputs[0], uv.outputs[0]); return n.outputs[0]
    side = 'back' if back else 'front'
    ink, foil = tex(f'{side}-ink', False), tex(f'{side}-foil', True)
    f = g.node('ShaderNodeSeparateColor'); g.put(f.inputs[0], foil)
    stamp, lam = f.outputs[0], f.outputs[1]
    # printed stock under a satin laminate; the stamped foil sits a hair above it
    b = g.node('ShaderNodeBsdfPrincipled')
    g.put(b.inputs['Base Color'], ink); g.put(b.inputs['Roughness'], .42 if back else .5)
    g.put(b.inputs['Coat Weight'], .2 if back else .35); g.put(b.inputs['Coat Roughness'], .09)
    bump = g.node('ShaderNodeBump'); g.put(bump.inputs['Strength'], .35); g.put(bump.inputs['Distance'], .004); g.put(bump.inputs['Height'], stamp)
    g.put(b.inputs['Coat Normal'], bump.outputs[0])
    sh = b.outputs[0]
    if back: sh = g.mix(g.mul(stamp, .62), sh, grating(g, x, y, d=900., rough=.24, zero=(.34, .35, .38, 1), gain=4.2, twist=TWIST))
    else:    # stamped foil on the number and the best days, a thin hologram over the picture
        k = g.m('MAXIMUM', stamp, g.mul(g.m('GREATER_THAN', lam, .02), g.add(.10, g.mul(lam, .24))))
        sh = g.mix(k, sh, grating(g, x, y, d=900., rough=.15, zero=(.03, .03, .035, 1), gain=1.35))
    g.out(sh)
    return m

def edge():
    m, g = material('edge')
    b = g.node('ShaderNodeBsdfPrincipled')
    g.put(b.inputs['Base Color'], (.82, .83, .86, 1)); g.put(b.inputs['Metallic'], 1.); g.put(b.inputs['Roughness'], .16)
    g.out(b.outputs[0]); return m

# ---------- card
bm = bmesh.new(); pts = []
for cx, cy, s in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
    for i in range(17):
        t = (s + i / 16) * math.pi / 2
        pts.append(bm.verts.new((cx * (W / 2 - R) + R * math.cos(t), cy * (H / 2 - R) + R * math.sin(t), -T / 2)))
low = bm.faces.new(pts)
ex = bmesh.ops.extrude_face_region(bm, geom=[low])
bmesh.ops.translate(bm, verts=[v for v in ex['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, T))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f in bm.faces: f.material_index = 0 if f.normal.z > .5 else 1 if f.normal.z < -.5 else 2; f.smooth = abs(f.normal.z) < .5
me = bpy.data.meshes.new('card'); bm.to_mesh(me)
rim, cards, skins = edge(), [], {}
for i in range(N):
    mesh, k = me.copy(), SKIN[i]; folder = f'{FACES}/{k:02d}' if CREW else FACES
    if k not in skins: skins[k] = face(f'front{k}', False, folder), face(f'back{k}', True, folder), rim
    card = bpy.data.objects.new(f'card{i}', mesh); S.collection.objects.link(card); cards.append(card)
    for m in skins[k]: mesh.materials.append(m)
    bv = card.modifiers.new('bevel', 'BEVEL'); bv.width = .009; bv.segments = 3; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(60); bv.material = 2; bv.harden_normals = True

# ---------- ribbed glass: a flat back and convex ribs towards the camera, one closed sheet
n = int(PANE / PITCH); seg = 14; prof = []
sag = LENS_R - math.sqrt(LENS_R ** 2 - (PITCH / 2) ** 2)
for r in range(-n // 2, n // 2 + 1):
    for i in range(seg):
        q = (i / seg - .5) * PITCH
        prof.append((r * PITCH + q, math.sqrt(LENS_R ** 2 - q * q) - LENS_R + sag))
x0, x1 = prof[0][0], prof[-1][0]
prof += [(x1, -.03), (x0, -.03)]
vs = [(x, s * PANE / 2, z) for s in (-1, 1) for x, z in prof]; k = len(prof)
fs = [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)] + [tuple(range(k))[::-1], tuple(range(k, 2 * k))]
gm = bpy.data.meshes.new('glass'); gm.from_pydata(vs, [], fs)
bm = bmesh.new(); bm.from_mesh(gm); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f in bm.faces: f.smooth = len(f.verts) == 4
for e in bm.edges:
    if len(e.link_faces) == 2 and e.calc_face_angle(0) > .5: e.smooth = False
bm.to_mesh(gm)
glass = bpy.data.objects.new('glass', gm); S.collection.objects.link(glass)
m, g = material('glass')
gl = g.node('ShaderNodeBsdfRefraction'); g.put(gl.inputs['Roughness'], FROST); g.put(gl.inputs['IOR'], 1.46)
tr = g.node('ShaderNodeBsdfTransparent'); g.put(tr.inputs[0], (.92, .92, .92, 1))
g.out(g.mix(g.node('ShaderNodeLightPath').outputs['Is Shadow Ray'], gl.outputs[0], tr.outputs[0])); gm.materials.append(m)

# ---------- the wall of light: slow sheets with one sharp edge
m, g = material('wall')
p = g.node('ShaderNodeSeparateXYZ'); g.put(p.inputs[0], g.node('ShaderNodeTexCoord').outputs['Object']); x, y = p.outputs[0], p.outputs[1]
ph = g.node('ShaderNodeValue'); ph.name = 'phase'; ph = ph.outputs[0]
level = g.node('ShaderNodeValue'); level.name = 'level'; level = level.outputs[0]
def sheet(y0, slope, amp, k, turn, off, up, down, gain):
    c = g.add(y0, g.mul(x, slope), g.mul(amp, g.m('SINE', g.add(g.mul(x, k), g.mul(ph, turn), off))), g.mul(amp * .35, g.m('SINE', g.add(g.mul(x, k * 1.9), g.mul(ph, -turn), off * 2))))
    d = g.m('SUBTRACT', y, c)
    return g.mul(gain, g.m('MINIMUM', g.m('EXPONENT', g.mul(d, -1 / up)), g.m('EXPONENT', g.mul(d, 1 / down))))
lum = g.add(sheet(-2.5, .55, .8, .5, 1, .3, .8, .12, 1.0), sheet(2.0, .62, .8, .45, 1, 2.2, .16, 1.0, .26), .0015)
em = g.node('ShaderNodeEmission'); g.put(em.inputs[0], (1, 1, 1, 1)); g.put(em.inputs[1], g.mul(lum, .5, level)); g.out(em.outputs[0])
wm = bpy.data.meshes.new('wall'); q = 12; wm.from_pydata([(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [], [(0, 1, 2, 3)]); wm.materials.append(m)
wall = bpy.data.objects.new('wall', wm); wall.location.z = WALL_Z; S.collection.objects.link(wall)

# ---------- studio: softboxes only, black room
lights = []
def box(name, loc, size, power, target=(0, 0, .4)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power
    o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); lights.append((l, power)); return o
box('key', (-4.2, 3.6, 5.2), (4.2, 3.0), 510).visible_glossy = False   # lights the paper only; the strips make the reflections
box('strip right', (5.6, .4, 3.4), (.7, 5.0), 170)
box('strip left', (-5.8, -.6, 1.6), (.5, 4.5), 110)
box('top', (.6, 6.0, 1.5), (5.0, .9), 150)
box('low', (1.5, -5.0, 4.6), (4.0, 1.2), 130)
S.world = bpy.data.worlds.new('black'); S.world.use_nodes = True
S.world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)

# ---------- the name, which also comes through the glass
m, g = material('title')
im = g.node('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{FACES}/00/title.png' if CREW else f'{FACES}/title.png'); g.put(im.inputs[0], g.node('ShaderNodeTexCoord').outputs['UV'])
tl = g.node('ShaderNodeValue'); tl.name = 'level'
em = g.node('ShaderNodeEmission'); g.put(em.inputs[0], (1, 1, 1, 1)); g.put(em.inputs[1], g.mul(tl.outputs[0], .95))
g.out(g.mix(g.mul(im.outputs['Alpha'], g.m('MINIMUM', g.mul(tl.outputs[0], 4), 1)), g.node('ShaderNodeBsdfTransparent').outputs[0], em.outputs[0]))
tm = bpy.data.meshes.new('title'); a_, b_ = 1.6, 1.6 * im.image.size[1] / im.image.size[0]
tm.from_pydata([(-a_, -b_, 0), (a_, -b_, 0), (a_, b_, 0), (-a_, b_, 0)], [], [(0, 1, 2, 3)])
uvl = tm.uv_layers.new(); [setattr(uvl.data[i], 'uv', c_) for i, c_ in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
tm.materials.append(m); title = bpy.data.objects.new('title', tm); S.collection.objects.link(title)

# ---------- the words: each one a sheet that comes through the glass
words, EM, LEFT = [], .27, -1.4       # height of the type, left edge
if CREW:
    from crew import ALL_WORDS; WORDS = ALL_WORDS[FILM]
    ends = {}
    for i, w in enumerate(WORDS):
        m, g = material(f'word{i}')
        im = g.node('ShaderNodeTexImage', interpolation='Cubic', extension='CLIP'); im.image = bpy.data.images.load(f'{FACES}/words/{FILM}/{i}.png'); g.put(im.inputs[0], g.node('ShaderNodeTexCoord').outputs['UV'])
        lv = g.node('ShaderNodeValue'); lv.name = 'level'
        em = g.node('ShaderNodeEmission'); g.put(em.inputs[0], (1, 1, 1, 1)); g.put(em.inputs[1], .95)
        g.out(g.mix(g.mul(im.outputs['Alpha'], lv.outputs[0]), g.node('ShaderNodeBsdfTransparent').outputs[0], em.outputs[0]))
        iw, ih = im.image.size; px = min(EM / 240, 3.12 / (iw - 100))          # a long word is set a little smaller
        x = LEFT + (ends[w['after']] + .24 * EM if w.get('after') else 0); ends[w['text']] = x - LEFT + (iw - 100) * px
        y = 1.14 if w['line'] == 1 else 1.14 - 1.04 * EM
        a_, b_, c_, d_ = x - 40 * px, y - (ih - 200) * px, x + (iw - 40) * px, y + 200 * px
        mesh = bpy.data.meshes.new(f'word{i}'); mesh.from_pydata([(a_, b_, 0), (c_, b_, 0), (c_, d_, 0), (a_, d_, 0)], [], [(0, 1, 2, 3)])
        uvl = mesh.uv_layers.new(); [setattr(uvl.data[q_], 'uv', v_) for q_, v_ in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
        mesh.materials.append(m); o = bpy.data.objects.new(f'word{i}', mesh); o.visible_shadow = o.visible_glossy = o.visible_diffuse = False; S.collection.objects.link(o); words.append(o)

# ---------- camera
cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); S.collection.objects.link(cam); S.camera = cam
cam.location = (0, 0, 11.5); cd.lens = 85; cd.sensor_width = 36
cd.dof.use_dof = True; cd.dof.aperture_fstop = .3     # wide open: the ribs go soft once the card is in front of them

# ---------- motion, baked on every frame so the shutter sees the true path
S.render.fps = FPS; S.frame_start, S.frame_end = 1, LEN
for card in cards: card.rotation_mode = 'QUATERNION'
prev = [None] * N
node = lambda mat, n: bpy.data.materials[mat].node_tree.nodes[n].outputs[0]
def key(sock, v, f): sock.default_value = v; sock.keyframe_insert('default_value', frame=f)
for f in range(0, LEN + 2):
    P = pose(max(0, f - 1) / LEN)
    gone = P['title'][1] > 0 and P['studio'] <= 0
    for i, (loc, rot, size) in enumerate(P['cards'] if CREW else [(P['loc'], P['rot'], 1)]):
        card, qn = cards[i], rot.copy()
        if prev[i] and prev[i].dot(qn) < 0: qn.negate()
        prev[i] = qn; card.location, card.rotation_quaternion, card.scale, card.hide_render = loc, qn, (size,) * 3, gone or bool(P.get('hide') and P['hide'][i])
        for k in ('location', 'rotation_quaternion', 'scale', 'hide_render'): card.keyframe_insert(k, frame=f)
    if CREW:
        cd.dof.aperture_fstop = P['stop']; cd.dof.keyframe_insert('aperture_fstop', frame=f)
        q = Quaternion()
        if 'aim' in P:                                                         # looks at a point, upright
            z_ = (Vector(P['cam']) - Vector(P['aim'])).normalized(); x_ = Vector((0, 1, 0)).cross(z_).normalized(); q = Matrix((x_, z_.cross(x_), z_)).transposed().to_quaternion()
        q = q @ Quaternion((0, 0, 1), math.radians(P['tilt'])); cam.rotation_mode = 'QUATERNION'
        if f and cam.rotation_quaternion.dot(q) < 0: q.negate()
        cam.rotation_quaternion = q; cam.keyframe_insert('rotation_quaternion', frame=f)
        for i, (z, lit) in enumerate(P['words']):
            if LAYER == 'plate': lit = 0
            words[i].location = (0, 0, z - .012 * i); words[i].hide_render = lit <= 0; key(node(f'word{i}', 'level'), lit, f)
            for k in ('location', 'hide_render'): words[i].keyframe_insert(k, frame=f)
    cam.location = P['cam']; cam.keyframe_insert('location', frame=f)
    cd.dof.focus_distance = (Vector(P['cam']) - Vector(P['aim'])).length if P.get('aim') and 'stop' in P and P['stop'] == 1.5 else P['cam'][2] - P['focus']; cd.dof.keyframe_insert('focus_distance', frame=f)
    key(node('wall', 'phase'), P['phase'], f); key(node('wall', 'level'), 0 if LAYER == 'words' else P['wall'], f)
    title.location = (0, 0, P['title'][0]); title.keyframe_insert('location', frame=f); key(node('title', 'level'), P['title'][1], f)
    title.hide_render = P['title'][1] <= 0 or LAYER == 'words'; title.keyframe_insert('hide_render', frame=f)
    for l, power in lights: l.energy = 0 if LAYER == 'words' else power * P['studio']; l.keyframe_insert('energy', frame=f)

# ---------- render
S.render.engine = 'CYCLES'; c = S.cycles
pr = bpy.context.preferences.addons['cycles'].preferences; c.device = 'CPU'
for kind in ('METAL', 'OPTIX', 'CUDA', 'HIP', 'ONEAPI'):          # the first graphics card that answers, else the processor
    try: pr.compute_device_type = kind; pr.get_devices()
    except Exception: continue
    if any(d.type == kind for d in pr.devices):
        for d in pr.devices: d.use = d.type == kind
        c.device = 'GPU'; break
print('rendering on', c.device)
c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = c.device == 'GPU'
c.max_bounces = 10; c.transmission_bounces = 8; c.glossy_bounces = 4; c.diffuse_bounces = 2; c.transparent_max_bounces = 16
c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.blur_glossy = .3
S.render.use_motion_blur = True; S.render.motion_blur_shutter = .5
S.render.use_persistent_data = True
S.render.resolution_x, S.render.resolution_y = RES, RES * 5 // 4 if CREW else RES; S.render.resolution_percentage = 100
S.view_settings.view_transform = 'Khronos PBR Neutral'
S.render.image_settings.file_format = 'PNG'
if '--range' in a: s, e = map(int, opt('--range').split(':')); frames = range(s, e + 1)
else: frames = [int(x) for x in opt('--frames', '1').split(',')]
for f in frames:
    path = f'{OUT}/{f:04d}.png'
    if LAYER == 'words' and all(lit <= 0 for _, lit in pose((f - 1) / LEN)['words']): continue        # nothing written on this one
    if '--resume' in a and os.path.exists(path): continue
    S.render.use_motion_blur = not any(abs((f - 1) / FPS - c_) < 1.01 / FPS for c_ in CUTS)      # no smear across a cut
    S.frame_set(f); S.render.filepath = path; bpy.ops.render.render(write_still=True)
