# 3D къщата (Фаза 5). Пуска се от Blender 3.4+ без прозорец:
#   "C:/Program Files/Blender Foundation/Blender 3.4/blender.exe" -b --factory-startup -P visualizer/blender/house/house.py -- <режим>
# Режими:
#   gate    → D:/dev-cache/house/gate.png — рендер от ъгъла на _start/images/dollhouse.jpg (проверката на качеството)
#   stills  → public/house/rooms/<стая>.jpg (1600×1000) и public/house/house.jpg (цялата къща)
#   export  → D:/dev-cache/house/house-raw.glb + public/house/house.json (после: node visualizer/blender/house/optimize.mjs)
# Мебелите и текстурите са само CC0 (docs/ASSETS.md): D:/dev-cache/house/assets (fetch-assets.mjs) и gen (textures.mjs).
# Оси: x — по ширината на къщата, y — в дълбочина (0 = отворената предна страна), z — нагоре. Мерки в метри.
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix

MODE = (sys.argv[sys.argv.index("--") + 1:] or ["gate"])[0] if "--" in sys.argv else "gate"
ARGS = sys.argv[sys.argv.index("--") + 2:] if "--" in sys.argv else []
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
CACHE = os.environ.get("HOUSE_CACHE", "D:/dev-cache/house")
MODELS = os.path.join(CACHE, "assets", "polyhaven", "models")
GEN = os.path.join(CACHE, "gen")
PUBLIC = os.path.join(ROOT, "public", "house")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COL = scene.collection

# ---------- размерите на къщата ----------
D = 4.0          # дълбочина на стаите
H = 2.7          # височина на стаите
SLAB = 0.3       # плоча между етажите
Z1 = H + SLAB    # подът на втория етаж
W = 12.0         # ширина на къщата
T = 0.2          # стена
BASE = 0.3       # основата под първия етаж
ROOMS = {
    # стая: x0, x1 (вътрешни), z на пода, y0, y1
    "hol": (0.2, 5.3, 0.0, 0.0, D),
    "kuhnya": (5.5, 9.1, 0.0, 0.0, D),
    "koridor": (9.3, 11.8, 0.0, 0.0, D),
    "spalnya": (0.2, 4.75, Z1, 0.0, D),
    "banya": (4.95, 7.85, Z1, 0.0, D),
    "kabinet": (8.05, 11.8, Z1, 0.0, D),
    "terasa": (12.0, 16.0, 0.0, 0.25, 3.85),
}

# ---------- материали ----------
def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)

MATS = {}
def mat(name, color="#ffffff", rough=0.7, tex=None, metallic=0.0, emission=None, strength=1.0, spec=0.3):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(color), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Specular"].default_value = spec
    if tex:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(tex if os.path.isabs(tex) else os.path.join(GEN, tex), check_existing=True)
        n.location = (-400, 300)
        m.node_tree.links.new(n.outputs["Color"], b.inputs["Base Color"])
    if emission:
        b.inputs["Emission"].default_value = (*lin(emission), 1)
        b.inputs["Emission Strength"].default_value = strength
    MATS[name] = m
    return m

WALL = "#ece6df"
M_cut = lambda: mat("cut", "#e3e1de", 0.9)             # разрязаните ръбове и външните стени
M_wall = lambda: mat("wall", WALL, 0.9)
M_ceiling = lambda: mat("ceiling", "#f1eeea", 0.9)
M_white = lambda: mat("white", "#f2f0ec", 0.45)
M_wood = lambda: mat("wood_light", "#ffffff", 0.5, tex="wood_light.jpg")
M_black = lambda: mat("black", "#1b1b1c", 0.4)
M_chrome = lambda: mat("chrome", "#c9ccce", 0.2, metallic=1.0)
M_glass = lambda: mat("window", "#dfeaf0", 0.1, emission="#dcebf3", strength=0.9)
M_lamp = lambda: mat("lamp", "#fff3df", 0.6, emission="#ffe2b0", strength=4.0)
M_terra = lambda: mat("terracotta", "#b9623f", 0.75)

# ---------- геометрия ----------
GROUPS = {}
GROUP = ["shell"]

def _finish(bm, name, material, uv=1.0, smooth=False):
    me = bpy.data.meshes.new(name)
    layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        a, b = [i for i in range(3) if i != ax]
        for l in f.loops:
            l[layer].uv = (l.vert.co[a] / uv, l.vert.co[b] / uv)
        f.smooth = smooth
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    me.use_auto_smooth = True
    me.auto_smooth_angle = math.radians(35)
    o = bpy.data.objects.new(name, me)
    COL.objects.link(o)
    GROUPS.setdefault(GROUP[0], []).append(o)
    return o

def box(name, c, s, material, bevel=0.0, uv=1.0, rot=0.0, seg=3):
    """Кутия с център c и размер s; bevel — закръгляне на ръбовете; rot — завъртане около z (градуси)"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(s) * 0.49), segments=seg, profile=0.5, affect="EDGES")
    if rot:
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(rot), 3, "Z"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    return _finish(bm, name, material, uv, smooth=bool(bevel))

def cyl(name, c, r, h, material, r2=None, seg=24, axis="Z", uv=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if axis == "X":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
    if axis == "Y":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    return _finish(bm, name, material, uv, smooth=True)

def ball(name, c, s, material, seg=20):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=0.5)
    bmesh.ops.scale(bm, vec=s, verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    return _finish(bm, name, material, smooth=True)

def plane(name, x0, x1, y0, y1, z, material, tile=1.5, swap=False):
    """Хоризонтална плоскост; UV в метри / tile (swap — дъските по y)"""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))]
    bm.faces.new(vs)
    o = _finish(bm, name, material)
    uvl = o.data.uv_layers["UVMap"].data
    for i, l in enumerate(o.data.loops):
        co = o.data.vertices[l.vertex_index].co
        uvl[i].uv = (co.y / tile, co.x / tile) if swap else (co.x / tile, co.y / tile)
    return o

class Room:
    def __init__(self, rid):
        self.id = rid
        self.x0, self.x1, self.z, self.y0, self.y1 = ROOMS[rid]
        self.w = self.x1 - self.x0
    def p(self, x, y, z=0.0):
        """Място в стаята: x от лявата стена, y от предния ръб, z от пода"""
        return (self.x0 + x, self.y0 + y, self.z + z)

# ---------- готови модели (Poly Haven, CC0) ----------
ASSETS = {}
# колко от триъгълниците остават (моделите са правени за близък план, тук са малки)
DECIMATE = {"potted_plant_02": 0.22, "potted_plant_01": 0.09, "potted_plant_04": 0.4, "ceramic_vase_01": 0.2, "ceramic_vase_03": 0.2,
            "wicker_basket_01": 0.25, "desk_lamp_arm_01": 0.3, "side_table_tall_01": 0.5}
def asset(mid, loc, rot=0.0, scale=1.0, recolor=None, name=None):
    """Модел от Poly Haven, стъпил на loc (долният център на модела). recolor: {част от името на материала: (цвят, грапавост)}"""
    if mid not in ASSETS:
        d = os.path.join(MODELS, mid)
        g = [f for f in os.listdir(d) if f.endswith(".gltf")][0]
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(d, g))
        new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == "MESH"]
        others = [o.name for o in new if o.type != "MESH"]
        for o in meshes:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
        with bpy.context.temp_override(active_object=meshes[0], selected_editable_objects=meshes, selected_objects=meshes, object=meshes[0]):
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            if len(meshes) > 1:
                bpy.ops.object.join()
        base = meshes[0]
        for nm in others:
            if nm in bpy.data.objects:
                bpy.data.objects.remove(bpy.data.objects[nm])
        if mid in DECIMATE:
            mod = base.modifiers.new("dec", "DECIMATE")
            mod.ratio = DECIMATE[mid]
            with bpy.context.temp_override(active_object=base, object=base, selected_objects=[base]):
                bpy.ops.object.modifier_apply(modifier="dec")
        xs = [v.co for v in base.data.vertices]
        mn = Vector((min(v.x for v in xs), min(v.y for v in xs), min(v.z for v in xs)))
        mx = Vector((max(v.x for v in xs), max(v.y for v in xs), max(v.z for v in xs)))
        base.data.transform(Matrix.Translation((-(mn.x + mx.x) / 2, -(mn.y + mx.y) / 2, -mn.z)))
        base.name = base.data.name = mid
        for m in base.data.materials:
            m["asset"] = mid
        if recolor:
            for m in base.data.materials:
                for key, (color, rough) in recolor.items():
                    if key in m.name:
                        b = m.node_tree.nodes["Principled BSDF"]
                        for inp in ("Base Color", "Roughness", "Metallic"):
                            for l in list(b.inputs[inp].links):
                                m.node_tree.links.remove(l)
                        b.inputs["Base Color"].default_value = (*lin(color), 1)
                        b.inputs["Roughness"].default_value = rough
                        b.inputs["Metallic"].default_value = 0
                        m["recolored"] = True
        ASSETS[mid] = base
        base.hide_render = True
        base.hide_viewport = True
        COL.objects.unlink(base)
    o = bpy.data.objects.new(name or f"{mid}_{GROUP[0]}", ASSETS[mid].data)
    COL.objects.link(o)
    o.location = loc
    o.rotation_euler = (0, 0, math.radians(rot))
    o.scale = (scale,) * 3
    o["asset"] = mid
    return o

# ---------- конструкцията ----------
def shell():
    GROUP[0] = "shell"
    cut, wall = M_cut(), M_wall()
    # плочите: основа, между етажите, таван
    box("slab_ground", (W / 2, (D + T) / 2, -BASE / 2), (W, D + T, BASE), cut)
    box("slab_mid", (W / 2, (D + T) / 2, H + SLAB / 2), (W, D + T, SLAB), M_ceiling())
    box("slab_top", (W / 2, (D + T) / 2, Z1 + H + 0.1), (W, D + T, 0.2), M_ceiling())
    # задната стена и външните
    box("wall_back", (W / 2, D + T / 2, (Z1 + H) / 2), (W, T, Z1 + H), cut)
    box("wall_left", (T / 2, D / 2, (Z1 + H) / 2), (T, D, Z1 + H), cut)
    box("wall_right", (W - T / 2, D / 2, (Z1 + H) / 2), (T, D, Z1 + H), cut)
    # преградите
    for x0, x1, z in ((5.3, 5.5, 0.0), (9.1, 9.3, 0.0), (4.75, 4.95, Z1), (7.85, 8.05, Z1)):
        box("wall_in", ((x0 + x1) / 2, D / 2, z + H / 2), (x1 - x0, D, H), cut)
    # вътрешната боя: тънки плоскости пред стените (свой цвят за всяка стая)
    tint = {"hol": "#e2d9d1", "kuhnya": "#e6e2db", "koridor": "#ddd6ce", "spalnya": "#e6d6d0", "banya": "#e4e8e1", "kabinet": "#dfd9cf"}
    for rid, color in tint.items():
        r = Room(rid)
        m = mat(f"paint_{rid}", color, 0.92)
        box(f"paint_back_{rid}", r.p(r.w / 2, D - 0.004, H / 2), (r.w, 0.008, H), m)
        box(f"paint_left_{rid}", r.p(0.004, D / 2, H / 2), (0.008, D, H), m)
        box(f"paint_right_{rid}", r.p(r.w - 0.004, D / 2, H / 2), (0.008, D, H), m)
        # первази
        sk = mat("skirting", "#f2f0ec", 0.45)
        box(f"sk_back_{rid}", r.p(r.w / 2, D - 0.016, 0.045), (r.w, 0.016, 0.09), sk)
        box(f"sk_left_{rid}", r.p(0.016, D / 2, 0.045), (0.016, D, 0.09), sk)
        box(f"sk_right_{rid}", r.p(r.w - 0.016, D / 2, 0.045), (0.016, D, 0.09), sk)
    # подовете: отделни плоскости с име floor_<стая> (в сайта се сменят с истински подове)
    floors = {
        "hol": ("floor_hol.jpg", 1.5, False), "kuhnya": ("floor_kuhnya.jpg", 1.5, False), "koridor": ("floor_koridor.jpg", 1.5, True),
        "spalnya": ("floor_spalnya.jpg", 1.5, False), "kabinet": ("floor_kabinet.jpg", 1.5, False), "banya": ("tiles_white.jpg", 1.6, False),
        "terasa": ("floor_terasa.jpg", 1.3, True),
    }
    for rid, (tex, tile, swap) in floors.items():
        r = Room(rid)
        plane(f"floor_{rid}", r.x0, r.x1, r.y0, r.y1, r.z + 0.004, mat(f"floor_{rid}", "#ffffff", 0.55 if rid != "banya" else 0.25, tex=tex), tile, swap)
    # терасата: основа под дъските
    r = Room("terasa")
    box("deck_base", r.p(r.w / 2, (r.y1 - r.y0) / 2, -0.06), (r.w, r.y1 - r.y0, 0.12), mat("deck_side", "#6e4630", 0.7))

def roof():
    GROUP[0] = "roof"
    z = Z1 + H + 0.2
    x0, x1, y0, y1 = -0.45, W + 0.45, 0.0, D + T + 0.45
    rz = z + 2.5
    ra, rb, ry = 3.4, W - 3.4, (y0 + y1) / 2 + 0.4
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), (ra, ry, rz), (rb, ry, rz))]
    faces = {"front": (0, 1, 5, 4), "right": (1, 2, 5), "back": (2, 3, 4, 5), "left": (3, 0, 4), "under": (3, 2, 1, 0)}
    colors = {"front": "#7f1727", "right": "#b53a47", "back": "#b53a47", "left": "#cf565e", "under": "#e9e7e3"}
    me = bpy.data.meshes.new("roof")
    for i, (k, idx) in enumerate(faces.items()):
        f = bm.faces.new([v[j] for j in idx])
        f.material_index = i
        me.materials.append(mat(f"roof_{k}", colors[k], 0.85))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("roof", me)
    COL.objects.link(o)
    GROUPS.setdefault("roof", []).append(o)

# ---------- дребни неща, които се повтарят ----------
def rug(r, name, x, y, sx, sy, color, rot=0.0):
    GROUP[0] = "shell"  # килимите са в картата на сенките, заедно с пода
    o = box(f"rug_{name}", r.p(x, y, 0.012), (sx, sy, 0.016), mat(f"rug_{name}", color, 1.0), rot=rot)
    GROUP[0] = r.id
    return o

def frame(r, name, x, z, w, h, art, wall="back"):
    """Картина на задната или лявата стена"""
    fm = M_black()
    am = mat(f"art_{art}", "#ffffff", 0.8, tex=f"art_{art}.jpg")
    if wall == "back":
        box(f"frame_{name}", r.p(x, D - 0.025, z), (w, 0.03, h), fm)
        o = box(f"art_{name}", r.p(x, D - 0.043, z), (w - 0.06, 0.006, h - 0.06), am)
    else:
        box(f"frame_{name}", r.p(0.025, x, z), (0.03, w, h), fm)
        o = box(f"art_{name}", r.p(0.043, x, z), (0.006, w - 0.06, h - 0.06), am)
    # картинката да легне цяла върху лицето
    uvl = o.data.uv_layers["UVMap"].data
    cs = [o.data.vertices[l.vertex_index].co for l in o.data.loops]
    ax = 0 if wall == "back" else 1
    a0, a1 = min(c[ax] for c in cs), max(c[ax] for c in cs)
    z0, z1 = min(c.z for c in cs), max(c.z for c in cs)
    for i, c in enumerate(cs):
        uvl[i].uv = ((c[ax] - a0) / (a1 - a0), (c.z - z0) / (z1 - z0))

def pendant(r, x, y, drop=0.75, size=0.28):
    cyl("pendant_cord", r.p(x, y, H - drop / 2), 0.006, drop, M_black(), seg=6)
    ball("pendant_shade", r.p(x, y, H - drop - size * 0.35), (size, size, size * 0.85), M_lamp())

def floor_lamp(r, x, y):
    cyl("flamp_base", r.p(x, y, 0.015), 0.14, 0.03, M_black())
    cyl("flamp_pole", r.p(x, y, 0.75), 0.012, 1.5, M_black(), seg=8)
    cyl("flamp_shade", r.p(x, y, 1.6), 0.2, 0.3, M_lamp(), r2=0.14)

def table_lamp(r, x, y, z):
    cyl("tlamp_base", r.p(x, y, z + 0.09), 0.05, 0.18, mat("ceramic", "#d9d2c6", 0.35), r2=0.03)
    cyl("tlamp_shade", r.p(x, y, z + 0.27), 0.11, 0.17, M_lamp(), r2=0.075)

def books(r, x, y, z, n, colors=("#7f1727", "#31405a", "#c9a27a", "#e9e3da", "#2f3b33", "#a9b8a2"), lay=False):
    for i in range(n):
        c = colors[(i * 7 + int(x * 10)) % len(colors)]
        h = 0.2 + ((i * 37) % 7) * 0.012
        if lay:
            box("book", r.p(x, y, z + 0.02 + i * 0.04), (0.24, 0.17, 0.038), mat(f"book_{c}", c, 0.8))
        else:
            box("book", r.p(x + i * 0.04, y, z + h / 2), (0.035, 0.16, h), mat(f"book_{c}", c, 0.8))

def window(r, x, z, w, h):
    box("win_frame", r.p(x, D - 0.02, z), (w + 0.12, 0.05, h + 0.12), M_white())
    box("win_glass", r.p(x, D - 0.048, z), (w, 0.01, h), M_glass())
    box("win_bar_v", r.p(x, D - 0.055, z), (0.04, 0.02, h), M_white())
    box("win_sill", r.p(x, D - 0.08, z - h / 2 - 0.08), (w + 0.2, 0.16, 0.035), M_white())

def door(r, x):
    dm = mat("door", "#f0ede8", 0.45)
    box("door_frame_l", r.p(x - 0.49, D - 0.03, 1.04), (0.07, 0.06, 2.08), dm)
    box("door_frame_r", r.p(x + 0.49, D - 0.03, 1.04), (0.07, 0.06, 2.08), dm)
    box("door_frame_t", r.p(x, D - 0.03, 2.11), (1.05, 0.06, 0.07), dm)
    box("door_leaf", r.p(x, D - 0.025, 1.02), (0.9, 0.04, 2.04), dm)
    for zc, hh in ((1.5, 0.85), (0.5, 0.75)):
        box("door_panel", r.p(x, D - 0.05, zc), (0.66, 0.012, hh), dm, bevel=0.004, seg=1)
    cyl("door_handle", r.p(x + 0.34, D - 0.085, 1.02), 0.012, 0.13, M_black(), seg=10, axis="X")

# ---------- стаите ----------
def hol():
    r = Room("hol"); GROUP[0] = r.id
    window(r, 2.35, 1.55, 1.9, 1.2)
    lm = mat("curtain", "#d8cfc4", 1.0)
    for cx in (1.15, 3.55):
        for i in range(4):
            cyl("curtain", r.p(cx - 0.15 + i * 0.1, D - 0.13, 1.27), 0.055, 2.45, lm, seg=10)
    cyl("curtain_rod", r.p(2.35, D - 0.13, 2.52), 0.012, 3.0, M_black(), seg=8, axis="X")
    asset("sofa_02", r.p(2.35, 3.05), scale=1.3, recolor={"sofa": ("#1c3168", 0.8)})
    rug(r, "hol", 2.45, 1.75, 2.7, 1.7, "#f1ede6")
    asset("coffee_table_round_01", r.p(2.45, 1.7), scale=0.72)
    asset("potted_plant_04", r.p(2.3, 1.75, 0.355), scale=1.1)
    books(r, 2.65, 1.6, 0.355, 2, lay=True)
    asset("mid_century_lounge_chair", r.p(0.85, 1.7), rot=-60, scale=0.95)
    asset("potted_plant_02", r.p(4.55, 3.4), scale=1.35)
    floor_lamp(r, 0.55, 3.45)
    asset("side_table_tall_01", r.p(4.05, 2.95), scale=0.8)
    asset("ceramic_vase_01", r.p(4.05, 2.95, 0.61), scale=0.8)
    # ниска етажерка на лявата стена
    box("console", r.p(0.26, 2.75, 0.3), (0.4, 1.3, 0.5), M_white(), bevel=0.01)
    box("console_top", r.p(0.26, 2.75, 0.565), (0.44, 1.36, 0.03), M_wood())
    for dy in (-0.55, 0.55):
        box("console_leg", r.p(0.26, 2.75 + dy, 0.03), (0.3, 0.04, 0.06), M_black())
    books(r, 0.2, 2.45, 0.58, 3, lay=True)
    asset("ceramic_vase_03", r.p(0.26, 3.1, 0.58), scale=0.9)
    frame(r, "hol_a", 2.3, 1.5, 0.6, 0.8, 1, wall="left")
    pendant(r, 2.45, 1.8, 0.6, 0.42)

def kuhnya():
    r = Room("kuhnya"); GROUP[0] = r.id
    white, wood = M_white(), M_wood()
    green = mat("kitchen_green", "#27352d", 0.5)
    # висок шкаф с вградена фурна вляво
    box("tall", r.p(0.36, D - 0.32, 1.1), (0.68, 0.62, 2.2), white, bevel=0.006, seg=1)
    box("oven", r.p(0.36, D - 0.635, 1.25), (0.56, 0.012, 0.5), M_black())
    box("oven_handle", r.p(0.36, D - 0.66, 1.56), (0.44, 0.02, 0.02), M_chrome())
    # долни шкафове с плот
    x0, x1 = 0.72, r.w - 0.02
    cx, cw = (x0 + x1) / 2, x1 - x0
    box("base", r.p(cx, D - 0.31, 0.46), (cw, 0.6, 0.8), white)
    box("plinth", r.p(cx, D - 0.29, 0.03), (cw, 0.54, 0.06), M_black())
    n = 5
    for i in range(n):
        dx = x0 + (i + 0.5) * cw / n
        box("front", r.p(dx, D - 0.618, 0.46), (cw / n - 0.012, 0.018, 0.78), white, bevel=0.004, seg=1)
        box("handle", r.p(dx, D - 0.635, 0.8), (0.16, 0.014, 0.014), M_black())
    box("worktop", r.p(cx, D - 0.32, 0.88), (cw, 0.64, 0.04), wood)
    box("splash", r.p(cx, D - 0.012, 1.18), (cw, 0.012, 0.56), mat("splash", "#ffffff", 0.3, tex="tiles_green.jpg"), uv=0.9)
    # горни шкафове
    for i in range(n):
        dx = x0 + (i + 0.5) * cw / n
        box("upper", r.p(dx, D - 0.18, 1.83), (cw / n - 0.012, 0.35, 0.72), white, bevel=0.004, seg=1)
    # мивка и котлон
    box("sink", r.p(cx - 0.75, D - 0.33, 0.902), (0.55, 0.4, 0.006), mat("steel", "#aeb2b5", 0.3, metallic=1.0))
    cyl("tap", r.p(cx - 0.75, D - 0.1, 1.04), 0.014, 0.28, M_chrome(), seg=10)
    cyl("tap_spout", r.p(cx - 0.75, D - 0.19, 1.17), 0.012, 0.2, M_chrome(), seg=10, axis="Y")
    box("hob", r.p(cx + 0.6, D - 0.33, 0.902), (0.58, 0.5, 0.006), M_black())
    for dx, dy in ((-0.14, -0.11), (0.14, -0.11), (-0.14, 0.12), (0.14, 0.12)):
        cyl("hob_ring", r.p(cx + 0.6 + dx, D - 0.33 + dy, 0.906), 0.085, 0.003, mat("hob_ring", "#3a3a3c", 0.3), seg=20)
    cyl("kettle", r.p(cx + 0.05, D - 0.3, 0.99), 0.09, 0.18, mat("ceramic", "#d9d2c6", 0.35), r2=0.065)
    asset("potted_plant_04", r.p(x1 - 0.25, D - 0.3, 0.9), scale=1.0)
    # островът
    box("island", r.p(1.85, 1.8, 0.45), (1.85, 0.78, 0.82), green, bevel=0.006, seg=1)
    box("island_plinth", r.p(1.85, 1.8, 0.02), (1.75, 0.68, 0.04), M_black())
    box("island_top", r.p(1.85, 1.8, 0.885), (2.0, 0.92, 0.05), wood, bevel=0.006, seg=1)
    for sx in (1.4, 2.3):
        cyl("stool_seat", r.p(sx, 1.12, 0.68), 0.17, 0.045, wood, seg=28)
        for a in range(3):
            ang = a * 2.094 + 0.5
            cyl("stool_leg", r.p(sx + math.cos(ang) * 0.12, 1.12 + math.sin(ang) * 0.12, 0.33), 0.012, 0.66, M_black(), seg=8)
        cyl("stool_ring", r.p(sx, 1.12, 0.24), 0.125, 0.012, M_black(), seg=20)
    # купа с плодове и дъска на острова
    cyl("bowl", r.p(1.5, 1.85, 0.945), 0.11, 0.07, mat("ceramic", "#d9d2c6", 0.35), r2=0.16, seg=24)
    for i, c in enumerate(("#c8452f", "#d8a13a", "#8aa04a", "#c8452f")):
        ball("fruit", r.p(1.5 + math.cos(i * 1.6) * 0.06, 1.85 + math.sin(i * 1.6) * 0.06, 0.985), (0.075,) * 3, mat(f"fruit_{c}", c, 0.5), seg=12)
    box("board", r.p(2.3, 1.9, 0.92), (0.4, 0.26, 0.02), mat("board", "#b88a5a", 0.6), bevel=0.006, seg=1, rot=12)
    rug(r, "kuhnya", 1.85, 0.72, 1.5, 0.6, "#ebe6dc")
    pendant(r, 1.35, 1.8, 0.85, 0.26)
    pendant(r, 2.35, 1.8, 0.85, 0.26)

def koridor():
    r = Room("koridor"); GROUP[0] = r.id
    door(r, 1.45)
    # пейка с чекмеджета на лявата стена
    box("bench", r.p(0.24, 1.9, 0.24), (0.42, 1.5, 0.4), M_white(), bevel=0.008, seg=1)
    box("bench_top", r.p(0.24, 1.9, 0.46), (0.46, 1.56, 0.04), M_wood())
    box("bench_gap", r.p(0.455, 1.9, 0.24), (0.006, 0.01, 0.38), M_black())
    box("bench_cushion", r.p(0.24, 1.55, 0.515), (0.4, 0.6, 0.07), mat("cushion_wine", "#8a2433", 0.95), bevel=0.025)
    asset("wicker_basket_01", r.p(0.24, 2.35, 0.48), scale=0.95, rot=90)
    # закачалка и огледало
    box("rack", r.p(0.03, 1.9, 1.7), (0.03, 1.3, 0.12), M_wood())
    for i in range(5):
        cyl("peg", r.p(0.08, 1.4 + i * 0.25, 1.7), 0.014, 0.08, M_black(), seg=8, axis="X")
    coat = mat("coat", "#c9b79c", 1.0)
    box("coat", r.p(0.12, 1.4, 1.3), (0.12, 0.34, 0.85), coat, bevel=0.05)
    box("coat2", r.p(0.11, 2.15, 1.38), (0.1, 0.3, 0.7), mat("coat_blue", "#31405a", 1.0), bevel=0.045)
    box("mirror_frame", r.p(0.02, 3.2, 1.25), (0.03, 0.6, 1.5), M_wood())
    box("mirror", r.p(0.038, 3.2, 1.25), (0.006, 0.52, 1.42), mat("mirror", "#dfe6ea", 0.05, metallic=1.0))
    rug(r, "koridor", 1.4, 1.75, 0.85, 2.1, "#e9e2d6")
    # стойка за чадъри и саксия до вратата
    cyl("umbrella_stand", r.p(2.2, 3.7, 0.25), 0.11, 0.5, M_black(), seg=20)
    cyl("umbrella", r.p(2.17, 3.7, 0.55), 0.018, 0.85, mat("cushion_wine", "#8a2433", 0.95), seg=8)
    frame(r, "kor_a", 0.75, 1.55, 0.5, 0.62, 2, wall="back")
    pendant(r, 1.4, 1.9, 0.5, 0.3)

def spalnya():
    r = Room("spalnya"); GROUP[0] = r.id
    wood = M_wood()
    bx, by = 2.55, 2.85
    box("headboard", r.p(bx, D - 0.04, 1.0), (2.9, 0.07, 1.25), mat("headboard", "#cdb9a9", 0.95), bevel=0.02)
    box("bed_frame", r.p(bx, by, 0.17), (1.95, 2.2, 0.3), wood, bevel=0.01, seg=1)
    box("mattress", r.p(bx, by + 0.02, 0.43), (1.8, 2.05, 0.24), mat("sheet", "#f4f2ee", 0.95), bevel=0.07, seg=4)
    box("blanket", r.p(bx, by - 0.38, 0.47), (1.86, 1.36, 0.22), mat("blanket", "#e3a3a8", 0.95), bevel=0.08, seg=4)
    box("blanket_fold", r.p(bx, by + 0.36, 0.57), (1.86, 0.22, 0.05), mat("sheet", "#f4f2ee", 0.95), bevel=0.024, seg=3)
    for dx in (-0.45, 0.45):
        box("pillow", r.p(bx + dx, by + 0.78, 0.62), (0.72, 0.42, 0.16), mat("sheet", "#f4f2ee", 0.95), bevel=0.075, seg=4)
    box("pillow_wine", r.p(bx, by + 0.6, 0.64), (0.42, 0.14, 0.3), mat("cushion_wine", "#8a2433", 0.95), bevel=0.06, seg=4, rot=0)
    for dx in (-1.35, 1.35):
        asset("side_table_01", r.p(bx + dx, D - 0.32), scale=0.95)
        table_lamp(r, bx + dx, D - 0.3, 0.525)
    books(r, bx + 1.35, D - 0.5, 0.53, 2, lay=True)
    rug(r, "spalnya", bx, 1.5, 2.5, 1.2, "#efe9e2")
    # скамейка пред леглото
    box("foot_bench", r.p(bx, 1.45, 0.38), (1.3, 0.4, 0.1), mat("bench_fabric", "#b9aa98", 1.0), bevel=0.035)
    for dx in (-0.55, 0.55):
        box("foot_leg", r.p(bx + dx, 1.45, 0.165), (0.04, 0.34, 0.33), M_black())
    # гардероб на лявата стена
    box("wardrobe", r.p(0.32, 2.5, 1.15), (0.6, 2.4, 2.3), M_white(), bevel=0.006, seg=1)
    for i in range(1, 4):
        box("wardrobe_gap", r.p(0.622, 1.3 + i * 0.6, 1.15), (0.006, 0.008, 2.26), mat("gap", "#bdb8b0", 0.8))
        box("wardrobe_handle", r.p(0.635, 1.3 + i * 0.6 - 0.05, 1.15), (0.016, 0.016, 0.3), M_black())
    asset("potted_plant_02", r.p(0.5, 0.75), scale=1.0)
    frame(r, "sp_a", bx, 2.05, 0.9, 0.6, 2, wall="back")
    pendant(r, bx, 2.1, 0.55, 0.4)

def banya():
    r = Room("banya"); GROUP[0] = r.id
    tile = mat("tiles_green", "#ffffff", 0.25, tex="tiles_green.jpg")
    box("tile_back", r.p(r.w / 2, D - 0.012, H / 2), (r.w, 0.012, H), tile, uv=1.2)
    box("tile_left", r.p(0.012, D - 1.0, 0.6), (0.012, 2.0, 1.2), tile, uv=1.2)
    enamel = mat("enamel", "#f6f5f2", 0.18, spec=0.5)
    # свободностояща вана: закръглена кутия с вдлъбнатина
    tub = box("tub", r.p(1.15, 2.75, 0.31), (1.75, 0.82, 0.6), enamel, bevel=0.2, seg=6)
    cut = box("tub_cut", r.p(1.15, 2.75, 0.48), (1.55, 0.62, 0.5), enamel, bevel=0.16, seg=6)
    GROUPS[r.id].remove(cut)
    mod = tub.modifiers.new("cut", "BOOLEAN")
    mod.object = cut
    mod.operation = "DIFFERENCE"
    with bpy.context.temp_override(active_object=tub, object=tub, selected_objects=[tub]):
        bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(cut)
    for p in tub.data.polygons:
        p.use_smooth = True
    box("tub_water", r.p(1.15, 2.75, 0.5), (1.5, 0.58, 0.01), mat("water", "#cfe3e6", 0.05))
    cyl("tub_tap", r.p(0.2, 3.25, 0.5), 0.02, 1.0, M_chrome(), seg=10)
    cyl("tub_spout", r.p(0.32, 3.2, 0.98), 0.016, 0.26, M_chrome(), seg=10, axis="X")
    # шкаф с мивка и кръгло огледало на задната стена
    box("vanity", r.p(2.25, D - 0.27, 0.52), (0.95, 0.5, 0.5), M_wood(), bevel=0.006, seg=1)
    box("vanity_top", r.p(2.25, D - 0.27, 0.79), (1.0, 0.54, 0.04), enamel)
    box("basin", r.p(2.25, D - 0.3, 0.86), (0.5, 0.36, 0.11), enamel, bevel=0.05, seg=4)
    cyl("basin_tap", r.p(2.25, D - 0.08, 0.93), 0.014, 0.22, M_chrome(), seg=10)
    cyl("basin_spout", r.p(2.25, D - 0.14, 1.03), 0.011, 0.14, M_chrome(), seg=10, axis="Y")
    cyl("mirror_round_frame", r.p(2.25, D - 0.025, 1.6), 0.36, 0.02, M_black(), seg=40, axis="Y")
    cyl("mirror_round", r.p(2.25, D - 0.04, 1.6), 0.335, 0.012, mat("mirror", "#dfe6ea", 0.05, metallic=1.0), seg=40, axis="Y")
    # тоалетна на лявата стена (отпред)
    box("wc_tank", r.p(0.1, 0.95, 0.58), (0.17, 0.38, 0.42), enamel, bevel=0.03)
    ball("wc_bowl", r.p(0.38, 0.95, 0.24), (0.52, 0.37, 0.46), enamel)
    cyl("wc_foot", r.p(0.34, 0.95, 0.09), 0.13, 0.18, enamel, r2=0.15, seg=20)
    ball("wc_lid", r.p(0.39, 0.95, 0.435), (0.5, 0.38, 0.07), enamel)
    # кърпи, постелка, цвете
    cyl("towel_rail", r.p(0.05, 1.95, 1.15), 0.01, 0.6, M_chrome(), seg=8, axis="Y")
    box("towel", r.p(0.06, 1.95, 0.95), (0.03, 0.42, 0.5), mat("cushion_wine", "#8a2433", 0.95), bevel=0.012)
    rug(r, "banya", 1.2, 1.95, 1.1, 0.6, "#dfe3da")
    asset("potted_plant_02", r.p(2.55, 1.0), scale=0.9)
    asset("ceramic_vase_03", r.p(2.6, D - 0.25, 0.81), scale=0.6)
    cyl("stool", r.p(1.95, 2.3, 0.22), 0.16, 0.44, M_wood(), seg=24)
    box("stool_towel", r.p(1.95, 2.3, 0.47), (0.24, 0.2, 0.06), mat("sheet", "#f4f2ee", 0.95), bevel=0.02)
    pendant(r, 1.45, 2.0, 0.45, 0.3)

def kabinet():
    r = Room("kabinet"); GROUP[0] = r.id
    wood = M_wood()
    asset("steel_frame_shelves_03", r.p(2.3, D - 0.4), scale=0.95)
    # нещата по рафтовете (височините са според модела: 0.4, 1.0, 1.5 м)
    books(r, 1.45, D - 0.4, 0.1, 7)
    books(r, 2.75, D - 0.4, 1.02, 6)
    asset("ceramic_vase_01", r.p(1.5, D - 0.4, 1.52), scale=0.7)
    asset("potted_plant_04", r.p(3.0, D - 0.4, 1.52), scale=1.2)
    # бюро: светъл плот, черни крака
    dx, dy = 2.25, 2.35
    box("desk_top", r.p(dx, dy, 0.745), (1.75, 0.78, 0.045), wood, bevel=0.005, seg=1)
    for sx in (-0.82, 0.82):
        box("desk_leg", r.p(dx + sx, dy, 0.36), (0.045, 0.72, 0.72), M_black())
    box("desk_drawer", r.p(dx + 0.5, dy, 0.63), (0.55, 0.6, 0.18), M_white(), bevel=0.005, seg=1)
    box("laptop_base", r.p(dx - 0.1, dy - 0.08, 0.777), (0.34, 0.24, 0.014), mat("alu", "#b9bcc0", 0.35, metallic=1.0))
    box("laptop_lid", r.p(dx - 0.1, dy + 0.07, 0.89), (0.34, 0.012, 0.23), mat("alu", "#b9bcc0", 0.35, metallic=1.0))
    box("laptop_screen", r.p(dx - 0.1, dy + 0.062, 0.89), (0.32, 0.004, 0.21), mat("screen", "#23303d", 0.2))
    asset("desk_lamp_arm_01", r.p(dx + 0.65, dy + 0.15, 0.768), rot=200, scale=0.7)
    books(r, dx - 0.65, dy + 0.1, 0.768, 3, lay=True)
    cyl("mug", r.p(dx + 0.25, dy - 0.2, 0.815), 0.04, 0.09, mat("cushion_wine", "#8a2433", 0.95), seg=16)
    asset("modern_arm_chair_01", r.p(dx - 0.1, 1.45), rot=160, scale=0.92, recolor={"pillow": ("#b53a47", 0.9)})
    asset("potted_plant_02", r.p(0.55, 3.2), scale=1.25)
    rug(r, "kabinet", dx, 1.7, 2.1, 1.4, "#e6ddd0")
    frame(r, "kab_a", 2.2, 1.55, 0.6, 0.8, 1, wall="left")
    pendant(r, dx, 2.2, 0.5, 0.36)

def terasa():
    r = Room("terasa"); GROUP[0] = r.id
    dpt = r.y1 - r.y0
    asset("outdoor_table_chair_set_01", r.p(1.55, 1.6), rot=70, scale=1.0)
    cyl("stand", r.p(3.25, dpt - 0.7, 0.2), 0.2, 0.4, M_black(), r2=0.24, seg=24)
    asset("potted_plant_02", r.p(3.25, dpt - 0.7, 0.4), scale=1.6)
    asset("potted_plant_04", r.p(1.5, 1.62, 0.73), scale=1.0)
    asset("potted_plant_01", r.p(0.55, dpt - 0.55), scale=1.25)
    # парапет: стълбчета и стъкло отзад и вдясно
    rail = M_black()
    glass = mat("rail_glass", "#dfeaec", 0.08)
    for i in range(5):
        box("post", r.p(0.03 + i * (r.w - 0.06) / 4, dpt - 0.03, 0.5), (0.04, 0.04, 1.0), rail)
    box("rail_top", r.p(r.w / 2, dpt - 0.03, 1.0), (r.w, 0.05, 0.04), rail)
    for i in range(1, 4):
        box("post", r.p(r.w - 0.03, i * (dpt - 0.06) / 4, 0.5), (0.04, 0.04, 1.0), rail)
    box("rail_top", r.p(r.w - 0.03, dpt / 2 + 0.45, 1.0), (0.05, dpt - 0.9, 0.04), rail)
    # лампа на стената на къщата
    box("wall_lamp", (W + 0.05, 2.0, 2.0), (0.1, 0.14, 0.24), M_black())
    box("wall_lamp_glow", (W + 0.07, 2.0, 1.97), (0.08, 0.1, 0.12), M_lamp())

# ---------- сглобяване ----------
def join(name, objs):
    objs = [o for o in objs if o.name in bpy.data.objects]
    if not objs:
        return None
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        if len(objs) > 1:
            bpy.ops.object.join()
    o = objs[0]
    o.name = o.data.name = name
    o.data.use_auto_smooth = True
    o.data.auto_smooth_angle = math.radians(35)
    return o

def build():
    shell(); roof()
    hol(); kuhnya(); koridor(); spalnya(); banya(); kabinet(); terasa()
    out = {}
    for g, objs in GROUPS.items():
        out[g] = join(g if g in ("shell", "roof") else f"room_{g}", objs)
    return out

# ---------- светлина ----------
def lights(soft=True):
    w = bpy.data.worlds.new("world")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    bg.inputs[0].default_value = (1.0, 0.985, 0.97, 1)
    bg.inputs[1].default_value = 0.62
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    COL.objects.link(sun)
    sun.data.energy = 1.5
    sun.data.angle = math.radians(18)
    sun.data.color = (1.0, 0.96, 0.9)
    # отпред, отляво и отгоре: влиза в стаите през отворената страна
    sun.rotation_euler = (math.radians(58), 0, math.radians(-28))
    # топла светлина във всяка стая (невидима за камерата)
    for rid in ROOMS:
        if rid == "terasa":
            continue
        r = Room(rid)
        l = bpy.data.lights.new(f"fill_{rid}", "AREA")
        l.energy = 7 * r.w
        l.color = (1.0, 0.92, 0.82)
        l.size = r.w * 0.7
        l.size_y = 1.6
        l.shape = "RECTANGLE"
        o = bpy.data.objects.new(f"fill_{rid}", l)
        COL.objects.link(o)
        o.location = r.p(r.w / 2, 1.3, H - 0.06)
        o.visible_camera = False

def cycles(samples=160):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = "GPU"
                break
        except Exception:
            pass
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.image_settings.file_format = "PNG"

def backdrop(color="#f2efec"):
    """Земя, която само хваща сянката, и равен фон като на одобрената снимка"""
    GROUP[0] = "ground"
    g = box("ground", (8, 2, -BASE - 0.01), (80, 60, 0.02), mat("ground", color, 1.0))
    g.is_shadow_catcher = True
    scene.render.film_transparent = True
    scene.use_nodes = True
    nt = scene.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    rl = nt.nodes.new("CompositorNodeRLayers")
    ao = nt.nodes.new("CompositorNodeAlphaOver")
    ao.inputs[1].default_value = (*lin(color), 1)
    out = nt.nodes.new("CompositorNodeComposite")
    nt.links.new(rl.outputs["Image"], ao.inputs[2])
    nt.links.new(ao.outputs["Image"], out.inputs["Image"])

def camera(name="cam"):
    c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    COL.objects.link(c)
    scene.camera = c
    return c

def render(path, w, h, fmt="PNG"):
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = fmt
    if fmt == "JPEG":
        scene.render.image_settings.quality = 88
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("saved", path)

def gate_camera():
    """Същият изглед като dollhouse.jpg: успоредна проекция, камерата е вдясно (13,5°) и отгоре (21°).
    Долният преден ляв ъгъл на основата попада на същото място в кадъра, както в одобрената снимка."""
    c = camera()
    yaw, pitch = math.radians(13.5), math.radians(21.0)
    f = Vector((-math.sin(yaw) * math.cos(pitch), math.cos(yaw) * math.cos(pitch), -math.sin(pitch)))
    rgt = Vector((math.cos(yaw), math.sin(yaw), 0))
    up = rgt.cross(f)
    mpp = 12.0 * math.cos(yaw) / 1440           # метри на пиксел: къщата е 1440 px широка в снимката (2000 px)
    corner = Vector((0, 0, -BASE))              # в снимката е на (6, 968)
    center = corner - rgt * ((6 - 1000) * mpp) - up * ((620 - 968) * mpp)
    c.data.type = "ORTHO"
    c.data.ortho_scale = 2000 * mpp
    c.location = center - f * 120
    c.rotation_euler = f.to_track_quat("-Z", "Y").to_euler()
    c.data.clip_end = 500
    return c

def look_at(c, loc, target):
    c.location = loc
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

# ---------- режимите ----------
os.makedirs(PUBLIC, exist_ok=True)
parts = build()

if MODE == "gate":
    lights(); cycles(200); backdrop(); gate_camera()
    render(os.path.join(CACHE, "gate.png"), 2000, 1240)

elif MODE == "stills":
    lights(); cycles(160); backdrop()
    only = ARGS
    c = camera()
    os.makedirs(os.path.join(PUBLIC, "rooms"), exist_ok=True)
    for rid in ROOMS:
        if only and rid not in only:
            continue
        r = Room(rid)
        dpt = r.y1 - r.y0
        c.data.lens = 30
        dist = max(r.w * 0.98 + 0.5, 4.4)
        look_at(c, (r.x0 + r.w / 2 + 0.7, r.y0 - dist, r.z + 1.75), (r.x0 + r.w / 2, r.y0 + dpt * 0.5, r.z + 1.15))
        render(os.path.join(PUBLIC, "rooms", f"{rid}.jpg"), 1600, 1000, "JPEG")
    if not only or "house" in only:
        gate_camera()
        render(os.path.join(PUBLIC, "house.jpg"), 2000, 1240, "JPEG")

elif MODE == "export":
    shell_o = parts["shell"]
    # 1) втора UV карта за сенките и изпичане на засенчването (AO) за стените, подовете и килимите
    cycles(96)
    me = shell_o.data
    lm = me.uv_layers.new(name="lm")
    me.uv_layers.active = lm
    bpy.context.view_layer.objects.active = shell_o
    shell_o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0025, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    SIZE = 2048
    img = bpy.data.images.new("lm", SIZE, SIZE, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    grp = bpy.data.node_groups.new("glTF Settings", "ShaderNodeTree")
    grp.inputs.new("NodeSocketFloat", "Occlusion")
    for m in me.materials:
        nt = m.node_tree
        uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = "lm"; uvn.location = (-900, -300)
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img; tn.location = (-650, -300)
        gn = nt.nodes.new("ShaderNodeGroup"); gn.node_tree = grp; gn.location = (-300, -300)
        nt.links.new(uvn.outputs["UV"], tn.inputs["Vector"])
        nt.links.new(tn.outputs["Color"], gn.inputs["Occlusion"])
        for n in nt.nodes:
            n.select = False
        tn.select = True
        nt.nodes.active = tn
    # светла основа: небе отвсякъде + слаба посока, без таванните лампи (в сайта светлината е на живо)
    w = bpy.data.worlds.new("world"); scene.world = w
    w.light_settings.distance = 2.2
    parts["roof"].hide_render = True
    scene.cycles.bake_type = "AO"
    scene.render.bake.margin = 6
    scene.render.bake.use_clear = True
    bpy.ops.object.bake(type="AO")
    img.filepath_raw = os.path.join(CACHE, "lm.png")
    img.file_format = "PNG"
    img.save()
    parts["roof"].hide_render = False
    me.uv_layers.active = me.uv_layers["UVMap"]
    me.uv_layers["UVMap"].active_render = True
    # 2) подовете и килимите — отделни обекти с имена (floor_<стая>)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="MATERIAL")
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in list(bpy.context.selected_objects) + [shell_o]:
        mname = o.data.materials[0].name
        o.name = o.data.name = mname if mname.startswith(("floor_", "rug_")) else f"shell_{mname}"
    # 3) по-леки материали на готовите модели: само цвят (без карти за релеф и грапавост)
    KEEP_NORMAL = ("sofa_02",)
    for m in bpy.data.materials:
        if not m.get("asset") or not m.use_nodes:
            continue
        b = m.node_tree.nodes.get("Principled BSDF")
        if not b:
            continue
        rough = 0.6
        for inp in ("Roughness", "Metallic", "Normal"):
            if inp == "Normal" and m["asset"] in KEEP_NORMAL:
                continue
            for l in list(b.inputs[inp].links):
                m.node_tree.links.remove(l)
        if not m.get("recolored"):
            b.inputs["Roughness"].default_value = rough
            b.inputs["Metallic"].default_value = 0.0
    # 4) GLB + описанието на стаите за сайта (three.js: x, y нагоре, z = −y на Blender)
    for o in list(bpy.data.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    raw = os.path.join(CACHE, "house-raw.glb")
    bpy.ops.export_scene.gltf(filepath=raw, export_format="GLB", export_apply=True, export_cameras=False, export_lights=False,
                              export_yup=True, export_image_format="AUTO", export_extras=False)
    info = {"rooms": {}, "house": {"width": W, "depth": D + T, "height": Z1 + H + 0.2}}
    for rid in ROOMS:
        r = Room(rid)
        info["rooms"][rid] = {
            "min": [round(r.x0, 3), round(r.z, 3), round(-r.y1, 3)],
            "max": [round(r.x1, 3), round(r.z + (H if rid != "terasa" else 1.6), 3), round(-r.y0, 3)],
            "floor": f"floor_{rid}",
        }
    json.dump(info, open(os.path.join(PUBLIC, "house.json"), "w"), indent=1)
    print("saved", raw)
