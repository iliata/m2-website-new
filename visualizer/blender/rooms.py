# Примерните стаи на визуализатора (Фаза 4, решение 2). Пуска се от Blender 3.4+:
#   "C:/Program Files/Blender Foundation/Blender 3.4/blender.exe" -b -P visualizer/blender/rooms.py -- hol
# Изход: public/visualizer/rooms/<стая>/ beauty.jpg (стаята с неутрален сив под, от нея е и светлината по пода),
#        floor-mask.png (видимият под, без мебелите), room.json (точки „под в мм ↔ пиксел“).
# Подът е равнината z = 0; оста x на пода е по ширината на стаята, y — в дълбочина.
import bpy, bmesh, json, math, os, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ROOM = (sys.argv[sys.argv.index("--") + 1:] or ["hol"])[0]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "visualizer", "rooms", ROOM)
W, H = 1600, 1000
FLOOR_ALBEDO = 0.5  # сивият под в рендера; шейдърът дели на това

os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- материали ----------
def mat(name, color, rough=0.6, emission=None, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular"].default_value = 0.3
    if emission:
        b.inputs["Emission"].default_value = (*emission, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m

M = {
    "floor": mat("floor", (FLOOR_ALBEDO,) * 3, 1.0),
    "wall": mat("wall", (0.78, 0.75, 0.71), 0.9),
    "wall2": mat("wall2", (0.66, 0.62, 0.57), 0.9),
    "ceiling": mat("ceiling", (0.85, 0.85, 0.84), 0.9),
    "skirting": mat("skirting", (0.86, 0.85, 0.82), 0.4),
    "fabric": mat("fabric", (0.33, 0.36, 0.38), 1.0),
    "cushion": mat("cushion", (0.62, 0.55, 0.45), 1.0),
    "wood": mat("wood", (0.28, 0.17, 0.10), 0.45),
    "metal": mat("metal", (0.08, 0.08, 0.08), 0.35),
    "pot": mat("pot", (0.75, 0.72, 0.66), 0.5),
    "leaf": mat("leaf", (0.07, 0.18, 0.06), 0.7),
    "frame": mat("frame", (0.12, 0.11, 0.10), 0.5),
    "art": mat("art", (0.55, 0.42, 0.32), 0.9),
    "shade": mat("shade", (0.9, 0.87, 0.8), 0.8, emission=(1.0, 0.85, 0.6), strength=1.5),
    "linen": mat("linen", (0.82, 0.8, 0.76), 1.0),
    "duvet": mat("duvet", (0.55, 0.6, 0.6), 1.0),
    "wall2w": mat("wardrobe", (0.8, 0.78, 0.74), 0.5),
    "cabinet": mat("cabinet", (0.36, 0.42, 0.38), 0.45),
    "stone": mat("stone", (0.82, 0.8, 0.77), 0.25),
    "tile": mat("tile", (0.88, 0.87, 0.84), 0.2),
    "sky": mat("sky", (1, 1, 1), 1.0, emission=(0.85, 0.92, 1.0), strength=3.0),
}

def box(name, loc, size, material, index=0, bevel=None):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = (size[0] / 2, size[1] / 2, size[2] / 2)
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    o.pass_index = index
    if bevel:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        bpy.ops.object.shade_smooth()
        o.data.use_auto_smooth = True
        o.data.auto_smooth_angle = math.radians(40)
    return o

def cyl(name, loc, r, h, material, verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return o

# ---------- стаята ----------
RW, RD, RH = 5.0, 4.4, 2.7  # ширина (x), дълбочина (y), височина
floor = box("floor", (RW / 2, RD / 2 - 1, -0.05), (RW + 0.4, RD + 2.4, 0.1), M["floor"], index=1)
box("ceiling", (RW / 2, RD / 2, RH + 0.05), (RW + 0.4, RD + 2, 0.1), M["ceiling"])
box("wall_back", (RW / 2, RD + 0.05, RH / 2), (RW + 0.4, 0.1, RH), M["wall"])
box("wall_right", (RW + 0.05, RD / 2, RH / 2), (0.1, RD + 2, RH), M["wall2"])
# лявата стена с прозорец (отвор 1,6 × 1,5 м, от 0,8 м)
WY0, WY1, WZ0, WZ1 = 1.6, 3.2, 0.8, 2.3
box("wall_left_a", (-0.05, (WY0 - 1) / 2, RH / 2), (0.1, WY0 + 1, RH), M["wall"])
box("wall_left_b", (-0.05, (WY1 + RD + 1) / 2, RH / 2), (0.1, RD + 1 - WY1, RH), M["wall"])
box("wall_left_c", (-0.05, (WY0 + WY1) / 2, WZ0 / 2), (0.1, WY1 - WY0, WZ0), M["wall"])
box("wall_left_d", (-0.05, (WY0 + WY1) / 2, (WZ1 + RH) / 2), (0.1, WY1 - WY0, RH - WZ1), M["wall"])
box("sill", (0.02, (WY0 + WY1) / 2, WZ0 - 0.02), (0.22, WY1 - WY0 + 0.1, 0.04), M["skirting"])
box("sky", (-2.5, (WY0 + WY1) / 2, 1.5), (0.05, 8, 5), M["sky"])
# первази
for name, loc, size in [
    ("sk_back", (RW / 2, RD - 0.006, 0.04), (RW, 0.012, 0.08)),
    ("sk_right", (RW - 0.006, RD / 2, 0.04), (0.012, RD + 2, 0.08)),
    ("sk_left_a", (0.006, (WY0 - 1) / 2, 0.04), (0.012, WY0 + 1, 0.08)),
    ("sk_left_b", (0.006, (WY1 + RD + 1) / 2, 0.04), (0.012, RD + 1 - WY1, 0.08)),
    ("sk_left_c", (0.006, (WY0 + WY1) / 2, 0.04), (0.012, WY1 - WY0, 0.08)),
]:
    box(name, loc, size, M["skirting"])

# ---------- мебели (според стаята) ----------
def furniture_hol():
    SX, SY = 2.9, RD - 0.55  # диванът до задната стена
    box("sofa_base", (SX, SY, 0.22), (1.82, 0.9, 0.3), M["fabric"], bevel=0.04)
    box("sofa_seat", (SX, SY + 0.02, 0.43), (1.8, 0.8, 0.14), M["fabric"], bevel=0.04)
    box("sofa_back", (SX, SY + 0.36, 0.62), (2.2, 0.2, 0.55), M["fabric"], bevel=0.04)
    box("sofa_arm_l", (SX - 1.0, SY, 0.38), (0.2, 0.9, 0.62), M["fabric"], bevel=0.04)
    box("sofa_arm_r", (SX + 1.0, SY, 0.38), (0.2, 0.9, 0.62), M["fabric"], bevel=0.04)
    for dx in (-0.95, 0.95):
        for dy in (-0.38, 0.38):
            cyl("sofa_leg", (SX + dx, SY + dy, 0.035), 0.02, 0.07, M["metal"], 12)
    box("cushion_a", (SX - 0.55, SY + 0.2, 0.62), (0.45, 0.14, 0.4), M["cushion"], bevel=0.06)
    box("cushion_b", (SX + 0.6, SY + 0.2, 0.62), (0.45, 0.14, 0.4), M["cushion"], bevel=0.06)
    # масичка
    TX, TY = 2.8, 2.0
    box("table_top", (TX, TY, 0.4), (1.1, 0.6, 0.04), M["wood"], bevel=0.008)
    for dx in (-0.5, 0.5):
        for dy in (-0.25, 0.25):
            box("table_leg", (TX + dx, TY + dy, 0.19), (0.03, 0.03, 0.38), M["metal"])
    # растение в десния ъгъл
    cyl("pot", (4.45, RD - 0.45, 0.22), 0.2, 0.44, M["pot"])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=0.42, location=(4.45, RD - 0.45, 0.95))
    leaf = bpy.context.object
    leaf.data.materials.append(M["leaf"])
    leaf.scale = (1, 1, 1.25)
    bpy.ops.object.shade_smooth()
    tex = bpy.data.textures.new("foliage", "CLOUDS")
    tex.noise_scale = 0.12
    disp = leaf.modifiers.new("disp", "DISPLACE")
    disp.texture = tex
    disp.strength = 0.16
    # завеса до прозореца и масичка с книги до дивана
    box("curtain", (0.09, WY1 + 0.28, RH / 2 - 0.05), (0.06, 0.5, RH - 0.15), M["cushion"], bevel=0.02)
    box("side_table", (4.0, RD - 0.55, 0.25), (0.4, 0.4, 0.5), M["wood"], bevel=0.01)
    box("book_a", (4.0, RD - 0.55, 0.52), (0.26, 0.2, 0.04), M["frame"])
    box("book_b", (4.01, RD - 0.54, 0.555), (0.22, 0.17, 0.03), M["skirting"])
    # лампион вдясно от дивана
    cyl("lamp_base", (1.45, RD - 0.4, 0.015), 0.16, 0.03, M["metal"])
    cyl("lamp_pole", (1.45, RD - 0.4, 0.8), 0.012, 1.6, M["metal"], 12)
    cyl("lamp_shade", (1.45, RD - 0.4, 1.62), 0.2, 0.3, M["shade"])
    # картина над дивана
    box("frame", (SX, RD - 0.02, 1.55), (1.0, 0.03, 0.7), M["frame"])
    box("art", (SX, RD - 0.04, 1.55), (0.9, 0.01, 0.6), M["art"])


def furniture_spalnya():
    # спалня: легло с табла до задната стена, две нощни шкафчета с лампи, гардероб вдясно, пейка в края на леглото
    BX, BY = 2.6, RD - 1.1
    box("bed_base", (BX, BY, 0.17), (1.7, 2.1, 0.26), M["wood"], bevel=0.02)
    box("mattress", (BX, BY - 0.02, 0.4), (1.62, 2.0, 0.22), M["linen"], bevel=0.05)
    box("duvet", (BX, BY - 0.3, 0.53), (1.72, 1.45, 0.08), M["duvet"], bevel=0.035)
    box("headboard", (BX, RD - 0.05, 0.6), (1.85, 0.08, 1.2), M["fabric"], bevel=0.03)
    box("pillow_a", (BX - 0.42, RD - 0.38, 0.58), (0.62, 0.36, 0.14), M["linen"], bevel=0.06)
    box("pillow_b", (BX + 0.42, RD - 0.38, 0.58), (0.62, 0.36, 0.14), M["linen"], bevel=0.06)
    for sx in (-1, 1):
        nx = BX + sx * 1.18
        box("night", (nx, RD - 0.3, 0.25), (0.45, 0.4, 0.5), M["wood"], bevel=0.01)
        cyl("nl_base", (nx, RD - 0.3, 0.53), 0.06, 0.06, M["pot"])
        cyl("nl_shade", (nx, RD - 0.3, 0.7), 0.13, 0.22, M["shade"])
    # гардероб до дясната стена
    box("wardrobe", (RW - 0.32, 1.35, 1.1), (0.6, 1.8, 2.2), M["wall2w"], bevel=0.01)
    for dy in (-0.45, 0.45):
        box("handle", (RW - 0.63, 1.35 + dy * 0.12, 1.1), (0.02, 0.02, 0.3), M["metal"])
    box("bench", (BX, BY - 1.35, 0.24), (1.2, 0.4, 0.06), M["cushion"], bevel=0.02)
    for dx in (-0.52, 0.52):
        box("bench_leg", (BX + dx, BY - 1.35, 0.105), (0.04, 0.32, 0.21), M["metal"])
    box("curtain", (0.09, WY1 + 0.28, RH / 2 - 0.05), (0.06, 0.5, RH - 0.15), M["cushion"], bevel=0.02)
    box("frame", (BX, RD - 0.02, 1.62), (1.2, 0.03, 0.5), M["frame"])
    box("art", (BX, RD - 0.04, 1.62), (1.1, 0.01, 0.4), M["art"])

def furniture_kuhnya():
    # кухня: шкафове и плот по задната стена, горни шкафове, маса с четири стола, висящи лампи
    KX0, KX1 = 1.0, RW
    kw = KX1 - KX0
    box("base_cab", ((KX0 + KX1) / 2, RD - 0.3, 0.45), (kw, 0.6, 0.8), M["cabinet"], bevel=0.005)
    box("plinth", ((KX0 + KX1) / 2, RD - 0.33, 0.05), (kw, 0.54, 0.1), M["metal"])
    box("counter", ((KX0 + KX1) / 2, RD - 0.31, 0.87), (kw, 0.64, 0.04), M["stone"], bevel=0.004)
    box("upper_cab", ((KX0 + KX1) / 2 + 0.3, RD - 0.18, 1.85), (kw - 0.6, 0.35, 0.7), M["cabinet"], bevel=0.005)
    box("backsplash", ((KX0 + KX1) / 2, RD - 0.005, 1.18), (kw, 0.01, 0.6), M["tile"])
    n = 6
    for i in range(1, n):
        x = KX0 + kw * i / n
        box("gap", (x, RD - 0.6, 0.47), (0.004, 0.01, 0.72), M["frame"])
    box("sink", (KX0 + 1.2, RD - 0.3, 0.885), (0.6, 0.42, 0.01), M["metal"])
    cyl("tap", (KX0 + 1.2, RD - 0.1, 1.0), 0.015, 0.25, M["metal"], 12)
    box("hob", (KX0 + 2.7, RD - 0.3, 0.892), (0.6, 0.5, 0.008), M["metal"])
    # маса
    TX, TY = 2.4, 1.7
    box("table_top", (TX, TY, 0.75), (1.4, 0.85, 0.04), M["wood"], bevel=0.008)
    for dx in (-0.62, 0.62):
        for dy in (-0.35, 0.35):
            box("table_leg", (TX + dx, TY + dy, 0.365), (0.05, 0.05, 0.73), M["wood"])
    for cx, cy, rot in [(TX - 0.35, TY - 0.62, 0), (TX + 0.35, TY - 0.62, 0), (TX - 0.35, TY + 0.62, 1), (TX + 0.35, TY + 0.62, 1)]:
        box("chair_seat", (cx, cy, 0.45), (0.44, 0.42, 0.04), M["cushion"], bevel=0.01)
        back_y = cy - 0.2 if rot == 0 else cy + 0.2
        box("chair_back", (cx, back_y, 0.68), (0.42, 0.03, 0.42), M["cushion"], bevel=0.01)
        for dx in (-0.19, 0.19):
            for dy in (-0.18, 0.18):
                cyl("chair_leg", (cx + dx, cy + dy, 0.215), 0.012, 0.43, M["metal"], 10)
    for dx in (-0.4, 0.4):
        cyl("pend_wire", (TX + dx, TY, (RH + 1.55) / 2), 0.004, RH - 1.55, M["metal"], 6)
        cyl("pend_shade", (TX + dx, TY, 1.5), 0.14, 0.14, M["shade"])
    cyl("pot", (TX, TY, 0.85), 0.07, 0.16, M["pot"])
    box("curtain", (0.09, WY1 + 0.28, RH / 2 - 0.05), (0.06, 0.5, RH - 0.15), M["cushion"], bevel=0.02)

{"hol": furniture_hol, "spalnya": furniture_spalnya, "kuhnya": furniture_kuhnya}[ROOM]()

# ---------- светлина ----------
world = bpy.data.worlds.new("world")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.8, 0.88, 1.0, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = float(os.environ.get("WORLD", "0.25"))
sun = bpy.data.lights.new("sun", "SUN")
sun.energy = float(os.environ.get("SUN", "3.0"))
sun.angle = math.radians(1.5)
sun.color = (1.0, 0.93, 0.82)
so = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(so)
so.rotation_euler = Vector((1.0, 0.55, -1.1)).to_track_quat("-Z", "Y").to_euler()  # пада през прозореца отляво
area = bpy.data.lights.new("window", "AREA")
area.energy = float(os.environ.get("AREA", "40"))
area.shape = "RECTANGLE"
area.size, area.size_y = WY1 - WY0, WZ1 - WZ0
area.color = (0.85, 0.92, 1.0)
ao = bpy.data.objects.new("window", area)
scene.collection.objects.link(ao)
ao.location = (0.05, (WY0 + WY1) / 2, (WZ0 + WZ1) / 2)
ao.rotation_euler = (0, math.radians(-90), 0)
fill = bpy.data.lights.new("fill", "AREA")
fill.energy = float(os.environ.get("FILL", "10"))
fill.size = 3
fo = bpy.data.objects.new("fill", fill)
scene.collection.objects.link(fo)
fo.location = (2.5, 0.2, RH - 0.05)

# ---------- камера ----------
cam = bpy.data.cameras.new("cam")
cam.sensor_width = 36
co = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(co)
scene.camera = co
CAMERAS = {
    "hol": ((2.55, -0.55, 1.4), (2.6, 3.2, 0.35), 22),
    "spalnya": ((1.0, -0.55, 1.45), (3.1, 3.0, 0.3), 22),
    "kuhnya": ((1.2, -0.6, 1.5), (3.0, 3.0, 0.45), 22),
}
loc, tgt, cam.lens = CAMERAS[ROOM]
co.location = loc
target = Vector(tgt)
co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()

# ---------- рендер ----------
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.environ.get("SAMPLES", "160"))
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = float(os.environ.get("EXPOSURE", "0"))
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_depth = "8"
vl = scene.view_layers[0]
vl.use_pass_object_index = True

scene.use_nodes = True
tree = scene.node_tree
for n in list(tree.nodes):
    tree.nodes.remove(n)
rl = tree.nodes.new("CompositorNodeRLayers")
comp = tree.nodes.new("CompositorNodeComposite")
tree.links.new(rl.outputs["Image"], comp.inputs["Image"])
idm = tree.nodes.new("CompositorNodeIDMask")
idm.index = 1
idm.use_antialiasing = True
fout = tree.nodes.new("CompositorNodeOutputFile")
fout.base_path = OUT
fout.format.file_format = "PNG"
fout.format.color_mode = "BW"
fout.file_slots[0].path = "floor-mask-"
tree.links.new(rl.outputs["IndexOB"], idm.inputs["ID value"])
tree.links.new(idm.outputs["Alpha"], fout.inputs[0])

scene.render.filepath = os.path.join(OUT, "beauty.png")
bpy.ops.render.render(write_still=True)

# маската излиза като floor-mask-0001.png
for f in os.listdir(OUT):
    if f.startswith("floor-mask-") and f.endswith(".png"):
        os.replace(os.path.join(OUT, f), os.path.join(OUT, "floor-mask.png"))

# ---------- точки „под в мм ↔ пиксел“ ----------
pts = []
for x, y in [(0.6, 0.6), (4.4, 0.6), (4.4, 3.6), (0.6, 3.6), (2.5, 2.1)]:
    v = world_to_camera_view(scene, co, Vector((x, y, 0)))
    pts.append({"mm": [round(x * 1000), round(y * 1000)], "px": [round(v.x * W, 3), round((1 - v.y) * H, 3)]})
json.dump(
    {
        "id": ROOM,
        "size": [W, H],
        "lightAlbedo": FLOOR_ALBEDO,
        "floorPoints": pts,
        "plankAngle": 90,
    },
    open(os.path.join(OUT, "room.json"), "w"),
    indent=1,
)
print("готово", OUT)
