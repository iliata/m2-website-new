# Примерните стаи, второ поколение (каталожен вид + слоеве за визуализатора). Blender 3.4, Cycles:
#   "C:/Program Files/Blender Foundation/Blender 3.4/blender.exe" -b --factory-startup -P visualizer/blender/rooms2.py -- hol
#   ... -- hol draft            → бърза проба (половин размер, малко проби, само beauty)
#   ... -- hol draft all        → проба с всички слоеве
# Суровият изход (PNG) отива в D:/dev-cache/rooms2/out/<стая>/; после `node visualizer/blender/rooms2/finish.mjs <стая>`
# прави крайните файлове в public/visualizer/rooms2/<стая>/ (beauty.jpg, light.jpg, маските, room.json).
# Оси: x по ширината на стаята, y в дълбочина (камерата гледа към +y), z нагоре; подът е z = 0. Всичко е в метри.
# Описанието на слоевете и уговорките: docs/ROOMS2.md. Чуждите модели/текстури (само CC0): docs/ASSETS.md.
import bpy, json, math, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "rooms2"))
import lib
from lib import hexc, mat, tex_mat, box, cyl, sphere, quad, asset, inflate, soft_box, curtain
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ROOM = ARGS[0] if ARGS else "hol"
DRAFT = "draft" in ARGS
ALL = "all" in ARGS or not DRAFT
W, H = 2400, 1500
ALBEDO = 0.5  # сивото на слоя със светлината
OUT = os.path.join("D:/dev-cache/rooms2/out", ROOM + ("-draft" if DRAFT else ""))
os.makedirs(OUT, exist_ok=True)
T0 = time.time()

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
lib.set_collection(scene.collection)

# ---------- материали ----------
def role(m, r):
    m["role"] = r  # floor / wall / wall2 / door: тези повърхности се сменят във визуализатора
    return m

M = {}
def materials():
    M["wall"] = mat("wall", hexc("#f2f0ea"), 0.92, spec=0.2, bump=0.05, bump_scale=500)
    M["ceiling"] = mat("ceiling", hexc("#f6f4ef"), 0.95, spec=0.1)
    M["trim"] = mat("trim", hexc("#f4f2ec"), 0.45, spec=0.4)  # первази, каси, прозорци
    M["door"] = role(mat("door", hexc("#f3f1eb"), 0.42, spec=0.4), "door")
    M["steel"] = mat("steel", (0.55, 0.55, 0.54), 0.32, metallic=1.0)
    M["black"] = mat("black", (0.02, 0.02, 0.02), 0.45, spec=0.4)
    M["brass"] = mat("brass", hexc("#b08d57"), 0.35, metallic=1.0)
    M["floor"] = role(tex_mat("floor", "laminate_floor_02", size_m=1.7, rot_deg=0, hsv=(0.5, 0.82, 1.5), rough_mul=0.8,
                              rough_add=0.0, normal=0.6, coords="Object", used="подът по подразбиране"), "floor")
    M["oak"] = tex_mat("oak", "oak_veneer_01", size_m=0.9, hsv=(0.5, 0.7, 1.25), rough_add=0.15, used="дървото на мебелите")
    M["linen"] = tex_mat("linen", "rough_linen", size_m=0.35, tint=hexc("#d8cfc0"), gain=2.3, sheen=0.3, used="дамаската на дивана")
    M["linen_white"] = tex_mat("linen_white", "rough_linen", size_m=0.35, tint=hexc("#dcd5c8"), gain=2.0, sheen=0.3, used="спално бельо")
    M["terracotta"] = tex_mat("terracotta", "cotton_jersey", size_m=0.3, tint=hexc("#b9744f"), gain=2.0, sheen=0.3, used="възглавници")
    M["sage"] = tex_mat("sage", "cotton_jersey", size_m=0.3, tint=hexc("#8f9a7c"), gain=2.0, sheen=0.3, used="възглавници")
    M["sand"] = tex_mat("sand", "cotton_jersey", size_m=0.3, tint=hexc("#cdb797"), gain=2.0, sheen=0.3, used="възглавници, одеяло")
    M["rug"] = tex_mat("rug", "hessian_230", size_m=0.22, tint=hexc("#e3dccd"), gain=2.6, normal=1.5, used="килимът")
    M["curtain"] = lib.translucent_fabric("curtain", hexc("#efe9dc"), trans=0.3)
    M["ceramic"] = mat("ceramic", hexc("#e9e4da"), 0.35, spec=0.5)
    M["ceramic_dark"] = mat("ceramic_dark", hexc("#6f6a60"), 0.5, bump=0.1, bump_scale=120)
    M["soil"] = mat("soil", (0.03, 0.022, 0.016), 1.0, bump=0.6, bump_scale=60)
    M["paper"] = mat("paper", hexc("#f3efe6"), 0.9, spec=0.1)
    M["ground"] = mat("ground", hexc("#b9b4a8"), 0.9)
    M["shade"] = lib.translucent_fabric("shade", hexc("#f0e8d8"), trans=0.45)

def accent_mat(color, r="wall"):
    return role(mat("accent_" + r, hexc(color), 0.9, spec=0.2, bump=0.04, bump_scale=500), r)

# ---------- обвивката на стаята ----------
class Shell:
    """Кутията на стаята: стени с отвори, таван, под, первази. Акцентната стена е задната (y = RD)."""
    def __init__(self, RW, RD, RH, accent, windows_left=(), windows_right=(), door=None, skirting=True, accent2=None):
        self.RW, self.RD, self.RH = RW, RD, RH
        T = 0.25
        # под: една равнина, малко под стените
        self.floor = quad("floor", [(-0.1, -0.1, 0), (RW + 0.1, -0.1, 0), (RW + 0.1, RD + 0.1, 0), (-0.1, RD + 0.1, 0)], M["floor"])
        box("ceiling", (-T, -T, RH), (RW + T, RD + T, RH + 0.1), M["ceiling"])
        box("ground", (-40, -40, -0.4), (40, 40, -0.3), M["ground"])
        back_holes = []
        self.door = None
        if door:
            dx0 = door
            self.door = (dx0, dx0 + 0.8)
            back_holes = [(dx0 - 0.04, dx0 + 0.84, -1, 2.05)]
        lib.wall_x("wall_back", RD, -T, RW + T, 0, RH, T, back_holes, M["wall"])
        lib.wall_x("wall_front", 0, -T, RW + T, 0, RH, -T, [], M["wall"])
        lib.wall_y("wall_left", 0, 0, RD, 0, RH, -T, list(windows_left), M["wall"])
        lib.wall_y("wall_right", RW, 0, RD, 0, RH, T, list(windows_right), M["wall"])
        # акцентната стена: тънка равнина пред задната стена (за да е маската ѝ само нейна)
        hole = [(back_holes[0][0], back_holes[0][1], -1, 2.05)] if door else []
        us = [0, RW] + ([hole[0][0], hole[0][1]] if door else [])
        vs = [0, RH] + ([2.05] if door else [])
        self.accent = lib.grid_plane("accent", (0, RD - 0.0015, 0), (1, 0, 0), (0, 0, 1), us, vs, hole, accent)
        if accent2:
            lib.grid_plane("accent2", (RW - 0.0015, 0, 0), (0, 1, 0), (0, 0, 1), [0, RD], [0, RH], [], accent2)
        for i, (y0, y1, z0, z1) in enumerate(windows_left):
            lib.window_y(f"winL{i}", 0, y0, y1, z0, z1, -1, M["trim"], M["trim"] if z0 > 0.3 else None, mullions=1 if y1 - y0 < 2.6 else 2)
            self.portal((-0.2, (y0 + y1) / 2, (z0 + z1) / 2), (y1 - y0, z1 - z0), (0, math.radians(-90), 0))
        for i, (y0, y1, z0, z1) in enumerate(windows_right):
            lib.window_y(f"winR{i}", RW, y0, y1, z0, z1, 1, M["trim"], M["trim"] if z0 > 0.3 else None, mullions=1 if y1 - y0 < 2.6 else 2)
            self.portal((RW + 0.2, (y0 + y1) / 2, (z0 + z1) / 2), (y1 - y0, z1 - z0), (0, math.radians(90), 0))
        if door:
            self.build_door(dx0)
        if skirting:
            sk = lambda n, lo, hi: box(n, lo, hi, M["trim"], bevel=0.003)
            segs = [(0, RW)] if not door else [(0, dx0 - 0.11), (dx0 + 0.91, RW)]
            for i, (a, b) in enumerate(segs):
                if b - a > 0.02:
                    sk(f"sk_back{i}", (a, RD - 0.014, 0), (b, RD, 0.08))
            for side, x, holes in (("l", 0, windows_left), ("r", RW - 0.014, windows_right)):
                cuts = sorted([(h[0], h[1]) for h in holes if h[2] < 0.08])
                y = 0
                for j, (a, b) in enumerate(cuts + [(RD, RD)]):
                    if a - y > 0.02:
                        sk(f"sk_{side}{j}", (x, y, 0), (x + 0.014, a, 0.08))
                    y = b
            sk("sk_front", (0, 0, 0), (RW, 0.014, 0.08))

    def portal(self, loc, size, rot):
        l = bpy.data.lights.new("portal", "AREA")
        l.shape = "RECTANGLE"
        l.size, l.size_y = size[1], size[0]
        l.cycles.is_portal = True
        o = bpy.data.objects.new("portal", l)
        scene.collection.objects.link(o)
        o.location, o.rotation_euler = loc, rot

    def build_door(self, dx0, handle_left=True):
        RD = self.RD
        yl = RD + 0.012  # лицето на крилото е 12 мм зад стената
        self.door_y = yl
        self.door_leaf = box("door_leaf", (dx0, yl, 0.008), (dx0 + 0.8, yl + 0.04, 2.008), M["door"], bevel=0.0015, segs=2)
        # облицовка на отвора и каси (первази на вратата)
        box("door_jamb_l", (dx0 - 0.04, RD - 0.012, 0), (dx0 - 0.003, RD + 0.12, 2.05), M["trim"])
        box("door_jamb_r", (dx0 + 0.803, RD - 0.012, 0), (dx0 + 0.84, RD + 0.12, 2.05), M["trim"])
        box("door_jamb_t", (dx0 - 0.04, RD - 0.012, 2.011), (dx0 + 0.84, RD + 0.12, 2.05), M["trim"])
        box("door_cas_l", (dx0 - 0.105, RD - 0.016, 0), (dx0 - 0.035, RD, 2.046), M["trim"])
        box("door_cas_r", (dx0 + 0.835, RD - 0.016, 0), (dx0 + 0.905, RD, 2.046), M["trim"])
        box("door_cas_t", (dx0 - 0.105, RD - 0.016, 2.045), (dx0 + 0.905, RD, 2.115), M["trim"])
        box("door_dark", (dx0 - 0.04, RD + 0.1, 0), (dx0 + 0.84, RD + 0.12, 2.05), M["black"])
        hx = dx0 + (0.065 if handle_left else 0.735)
        s = 1 if handle_left else -1
        cyl("handle_rose", (hx, yl, 1.05), 0.026, 0.008, M["steel"], axis="Y", bevel=0.002).rotation_euler = (math.radians(90), 0, 0)
        cyl("handle_neck", (hx, yl, 1.05), 0.009, 0.045, M["steel"], verts=24).rotation_euler = (math.radians(90), 0, 0)
        box("handle_lever", (min(hx - 0.01 * s, hx + 0.125 * s), yl - 0.052, 1.041), (max(hx - 0.01 * s, hx + 0.125 * s), yl - 0.036, 1.059), M["steel"], bevel=0.006)

    def door_quad(self):
        x0, x1 = self.door
        y = self.door_y
        return [(x0, y, 2.008), (x1, y, 2.008), (x1, y, 0.008), (x0, y, 0.008)]

# ---------- направено от нас: мебели и дреболии ----------
def pot(name, x, y, r, h, material=None, taper=0.82):
    material = material or M["ceramic"]
    cyl(name, (x, y, 0), r * taper, h, material, r2=r, bevel=0.008)
    cyl(name + "_soil", (x, y, h - 0.03), r * 0.93, 0.012, M["soil"])

def floor_lamp(x, y, h=1.55, power=40):
    cyl("fl_base", (x, y, 0), 0.15, 0.018, M["black"], bevel=0.004)
    cyl("fl_pole", (x, y, 0.018), 0.009, h - 0.3, M["black"], verts=16)
    cyl("fl_shade", (x, y, h - 0.32), 0.2, 0.3, M["shade"], r2=0.16, verts=64).data.materials[0] = M["shade"]
    bulb(x, y, h - 0.17, power)

def bulb(x, y, z, power=30, r=0.04):
    l = bpy.data.lights.new("bulb", "POINT")
    l.energy = power
    l.color = (1.0, 0.78, 0.55)
    l.shadow_soft_size = r
    o = bpy.data.objects.new("bulb", l)
    scene.collection.objects.link(o)
    o.location = (x, y, z)

def table_lamp(x, y, z, power=3):
    sphere("tl_base", (x, y, z + 0.11), 0.09, M["ceramic"], scale=(1, 1, 1.25))
    cyl("tl_neck", (x, y, z + 0.2), 0.008, 0.1, M["brass"], verts=12)
    cyl("tl_shade", (x, y, z + 0.27), 0.15, 0.2, M["shade"], r2=0.11, verts=64)
    bulb(x, y, z + 0.37, power, 0.03)

def round_table(name, x, y, r, h, top=None, legs=None, n=3):
    top = top or M["oak"]
    cyl(name + "_top", (x, y, h - 0.028), r, 0.028, top, verts=96, bevel=0.006)
    for i in range(n):
        a = math.radians(90 + 360 * i / n)
        cyl(f"{name}_leg{i}", (x + math.cos(a) * r * 0.68, y + math.sin(a) * r * 0.68, 0), 0.016, h - 0.028, legs or top, r2=0.02, verts=16)

def book(name, x, y, z, w, d, t, color, rot=0.0):
    c = mat(name + "_c", hexc(color), 0.7, spec=0.2)
    o1 = box(name + "_pages", (-w / 2 + 0.004, -d / 2 + 0.003, 0.003), (w / 2 - 0.002, d / 2 - 0.003, t - 0.003), M["paper"])
    o2 = box(name + "_cover", (-w / 2, -d / 2, 0), (w / 2, d / 2, t), c, bevel=0.0015, segs=2)
    # корицата е куха отпред: страниците се подават с 1 мм от трите страни
    o1.scale = (1.0, 1.012, 1.0)
    for o in (o1, o2):
        o.location = (x, y, z)
        o.rotation_euler = (0, 0, math.radians(rot))

def wall_art(name, x, y, z, w, h, shapes, facing=-1, frame=None):
    """Картина на стена по x (лицето гледа към -y при facing=-1): дъбова рамка, паспарту, абстрактни форми. Без текст."""
    frame = frame or M["oak"]
    f, d = 0.018, 0.028
    ya, yb = (y - d, y) if facing < 0 else (y, y + d)
    yf = y - d if facing < 0 else y + d
    box(name + "_fl", (x - w / 2, ya, z - h / 2), (x - w / 2 + f, yb, z + h / 2), frame, bevel=0.002)
    box(name + "_fr", (x + w / 2 - f, ya, z - h / 2), (x + w / 2, yb, z + h / 2), frame, bevel=0.002)
    box(name + "_fb", (x - w / 2, ya, z - h / 2), (x + w / 2, yb, z - h / 2 + f), frame, bevel=0.002)
    box(name + "_ft", (x - w / 2, ya, z + h / 2 - f), (x + w / 2, yb, z + h / 2), frame, bevel=0.002)
    yp = y - 0.008 if facing < 0 else y + 0.008
    quad(name + "_paper", [(x - w / 2, yp, z - h / 2), (x + w / 2, yp, z - h / 2), (x + w / 2, yp, z + h / 2), (x - w / 2, yp, z + h / 2)], M["paper"])
    for i, (kind, cx, cz, sw, sh, color) in enumerate(shapes):
        m = mat(f"{name}_s{i}", hexc(color), 0.95, spec=0.05)
        yy = yp + facing * 0.0006 * (i + 1)
        px, pz = x + cx * w, z + cz * h
        pts = []
        if kind == "circle":
            pts = [(px + math.cos(a) * sw * w / 2, yy, pz + math.sin(a) * sw * w / 2) for a in [2 * math.pi * k / 72 for k in range(72)]]
        elif kind == "arch":  # правоъгълник с полукръг отгоре
            rw = sw * w / 2
            pts = [(px - rw, yy, pz - sh * h / 2), (px + rw, yy, pz - sh * h / 2)]
            pts += [(px + math.cos(a) * rw, yy, pz + sh * h / 2 - rw + math.sin(a) * rw) for a in [math.pi * k / 36 for k in range(37)]]
        elif kind == "rect":
            pts = [(px - sw * w / 2, yy, pz - sh * h / 2), (px + sw * w / 2, yy, pz - sh * h / 2), (px + sw * w / 2, yy, pz + sh * h / 2), (px - sw * w / 2, yy, pz + sh * h / 2)]
        elif kind == "half":  # полукръг
            rw = sw * w / 2
            pts = [(px + math.cos(a) * rw, yy, pz + math.sin(a) * rw) for a in [math.pi * k / 36 for k in range(37)]]
        quad(f"{name}_shape{i}", pts, m)

def place(o, loc, rot=(0, 0, 0)):
    o.location = loc
    o.rotation_euler = tuple(math.radians(a) for a in rot)
    return o

def sofa(cx, yb, w=2.3, fabric=None):
    """Диван с гръб към y = yb, обърнат към камерата (-y). Възглавниците са надути с плат-симулация."""
    fabric = fabric or M["linen"]
    D, arm = 0.96, 0.17
    y0 = yb - D
    for sx in (-1, 1):
        for sy in (y0 + 0.08, yb - 0.08):
            cyl("sofa_leg", (cx + sx * (w / 2 - 0.09), sy, 0), 0.016, 0.13, M["oak"], r2=0.024, verts=16)
    box("sofa_base", (cx - w / 2, y0, 0.13), (cx + w / 2, yb, 0.325), fabric, bevel=0.025, segs=4)
    for sx in (-1, 1):
        xa, xb = sorted((cx + sx * w / 2, cx + sx * (w / 2 - arm)))
        soft_box("sofa_arm", (xa, y0, 0.2), (xb, yb, 0.66), fabric, bevel=0.07, subdiv=1)
    soft_box("sofa_back", (cx - w / 2 + 0.05, yb - 0.2, 0.2), (cx + w / 2 - 0.05, yb, 0.82), fabric, bevel=0.08, subdiv=1)
    inner = w - 2 * arm
    n = 2
    cw = inner / n
    for i in range(n):
        x = cx - inner / 2 + cw * (i + 0.5)
        soft_box(f"sofa_seat{i}", (x - cw / 2 + 0.006, y0 - 0.01, 0.315), (x + cw / 2 - 0.006, yb - 0.2, 0.5), fabric, bevel=0.05, subdiv=2, noise=0.012)
        back = inflate(f"sofa_backc{i}", (cw - 0.08, 0.46, 0.1), fabric, pressure=5.0, res=12, stiff=25)
        place(back, (x + 0.01 * (i - 0.5), yb - 0.3, 0.74), (78, 0, 0))

def cushion(name, loc, rot, material, size=0.46, pressure=7.0):
    return place(inflate(name, (size, size, 0.1), material, pressure=pressure, res=12), loc, rot)

def rug(x0, y0, x1, y1):
    box("rug", (x0, y0, 0), (x1, y1, 0.012), M["rug"], bevel=0.005)

# ---------- стаите ----------
def room_hol():
    RW, RD, RH = 5.6, 6.6, 2.7
    s = Shell(RW, RD, RH, accent_mat("#b3baa4"), windows_left=[(0.9, 2.9, 0.12, 2.42), (3.55, 5.85, 0.12, 2.42)], door=4.32)
    # пердета на корниз пред лявата стена
    cyl("rod", (0.11, 0.5, 2.55), 0.011, 6.0, M["black"], verts=16, axis="Y")
    curtain("curtain_a", (0.11, 5.88), (0.11, 6.5), 0.015, 2.54, M["curtain"], folds=7, amp=0.04, seed=3)
    curtain("curtain_b", (0.11, 2.95), (0.11, 3.5), 0.015, 2.54, M["curtain"], folds=6, amp=0.04, seed=5)
    curtain("curtain_c", (0.11, 0.3), (0.11, 0.85), 0.015, 2.54, M["curtain"], folds=6, amp=0.04, seed=7)
    # диван, възглавници
    SX, SYB = 2.35, RD - 0.06
    sofa(SX, SYB, 2.45)
    cushion("cush_a", (SX - 0.82, SYB - 0.5, 0.71), (68, 0, 12), M["terracotta"], 0.46)
    cushion("cush_b", (SX - 0.47, SYB - 0.56, 0.68), (62, 0, -8), M["sand"], 0.4)
    cushion("cush_c", (SX + 0.84, SYB - 0.5, 0.71), (68, 0, -10), M["sage"], 0.46)
    # килим и масички
    rug(1.45, 3.85, 3.4, 5.15)
    round_table("ct_a", 2.2, 4.45, 0.42, 0.36)
    round_table("ct_b", 2.78, 4.12, 0.27, 0.44, top=M["black"], legs=M["black"])
    asset("ceramic_vase_02", (2.1, 4.52, 0.36), scale=0.75, used="хол — вазата на масичката")
    book("book_a", 2.33, 4.3, 0.36, 0.2, 0.27, 0.025, "#c9b8a0", rot=18)
    book("book_b", 2.335, 4.305, 0.385, 0.17, 0.24, 0.02, "#8c6f5a", rot=9)
    asset("wooden_bowl_01", (2.78, 4.12, 0.44), scale=0.7, used="хол — купата на малката масичка")
    # кресло до прозореца, растение в ъгъла
    asset("modern_arm_chair_01", (1.05, 4.75, 0), rot=58, recolor={"pillow": dict(flat=hexc("#b58555"), rough=0.5)}, used="хол — креслото")
    pot("pot_tree", 0.62, 6.08, 0.2, 0.36, M["ceramic"])
    asset("pachira_aquatica_01", (0.62, 6.08, 0.33), rot=40, scale=0.95, parts=["_d"], used="хол — дръвчето в ъгъла")
    # масичка с лампа и растение между дивана и вратата, кошница
    asset("side_table_01", (3.87, RD - 0.32, 0), scale=0.8, used="хол — масичката до дивана")
    table_lamp(3.8, RD - 0.3, 0.47)
    asset("potted_plant_04", (4.0, RD - 0.42, 0.47), scale=0.8, used="хол — малкото растение")
    asset("wicker_basket_02", (3.9, RD - 0.34, 0.03), scale=0.8, parts=["_base"], used="хол — кошницата")
    # нисък шкаф до дясната стена с ваза, книги и растение
    cab = asset("modern_wooden_cabinet", (RW - 0.25, 4.75, 0), rot=90, scale=0.85, used="хол — ниският шкаф вдясно")
    ch = cab["dims"][2]
    asset("ceramic_vase_01", (RW - 0.27, 5.45, ch), scale=0.9, used="хол — вазата на шкафа")
    pot("pot_cal", RW - 0.27, 4.2, 0.1, 0.17, M["ceramic_dark"])
    asset("calathea_orbifolia_01", (RW - 0.27, 4.2, ch + 0.14), scale=0.8, parts=["_a"], used="хол — растението на шкафа")
    for o in [o for o in scene.objects if o.name.startswith("pot_cal")]:
        o.location.z += ch
    book("book_c", RW - 0.26, 4.85, ch, 0.21, 0.28, 0.03, "#7f8a70", rot=92)
    book("book_d", RW - 0.265, 4.86, ch + 0.03, 0.19, 0.25, 0.022, "#d9c7a3", rot=84)
    # картини над дивана
    wall_art("art_a", SX - 0.42, RD - 0.002, 1.62, 0.62, 0.82, [("arch", -0.05, -0.08, 0.5, 0.6, "#c58b6b"), ("circle", 0.2, 0.22, 0.26, 0, "#d9c7a3"), ("rect", 0.0, -0.36, 0.8, 0.012, "#5d5a4e")])
    wall_art("art_b", SX + 0.42, RD - 0.002, 1.62, 0.62, 0.82, [("half", 0.0, -0.2, 0.62, 0, "#7f8a70"), ("circle", -0.12, 0.2, 0.3, 0, "#c58b6b"), ("rect", 0.18, 0.02, 0.12, 0.5, "#d9c7a3")])
    return dict(
        shell=s, cam=((2.85, 0.5, 1.35), 28, -0.105),
        sun=dict(dir=(1.0, -0.42), elev=37, strength=float(os.environ.get("SUN", 1.4)), sky=float(os.environ.get("SKY", 0.2)),
                 exposure=float(os.environ.get("EXPOSURE", 1.4))),
        fill=dict(loc=(2.8, 0.3, 1.6), target=(2.8, 6.6, 1.55), power=22),
        floor_pts=[(0.6, 3.2), (5.0, 3.2), (5.0, 6.2), (0.6, 6.2), (2.8, 4.7), (2.8, 3.2), (2.8, 6.2)],
    )

def group(objs, loc, rot=0.0):
    """Мести и върти (около z) група обекти, направени около (0, 0, 0)."""
    from mathutils import Matrix
    m = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rot), 4, "Z")
    for o in objs:
        o.matrix_basis = m @ o.matrix_basis

def drape(name, size, center, z, colliders, material, frames=45, res=56, thickness=0.03):
    """Завивка: платно, пуснато върху матрака с плат-симулация."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=res, y_segments=res, size=0.5)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], 0))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.location = (center[0], center[1], z)
    for c in colliders:
        c.modifiers.new("col", "COLLISION")
        c.collision.thickness_outer = 0.012
        c.collision.cloth_friction = 30
    cl = o.modifiers.new("cloth", "CLOTH")
    st = cl.settings
    st.quality = 8
    st.mass = 0.4
    st.tension_stiffness = st.compression_stiffness = 12
    st.shear_stiffness = 4
    st.bending_stiffness = 2.5
    cl.collision_settings.distance_min = 0.012
    cl.collision_settings.use_self_collision = False
    cl.point_cache.frame_start, cl.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = new
    for c in colliders:
        c.modifiers.remove(c.modifiers["col"])
    for p in new.polygons:
        p.use_smooth = True
    new.materials.clear()
    new.materials.append(material)
    tex = bpy.data.textures.new(name + "_wr", "CLOUDS")
    tex.noise_scale = 0.22
    dm = o.modifiers.new("wr", "DISPLACE")
    dm.texture = tex
    dm.strength = 0.03
    dm.texture_coords = "GLOBAL"
    so = o.modifiers.new("solid", "SOLIDIFY")
    so.thickness = thickness
    so.offset = 1
    sb = o.modifiers.new("sub", "SUBSURF")
    sb.levels = sb.render_levels = 1
    scene.frame_set(1)
    return o

def bed(cx, yb, w=1.7, length=2.1):
    """Легло с табла към y = yb. Матрак, надути възглавници, завивка от плат-симулация."""
    y0 = yb - length - 0.06
    frame = box("bed_frame", (cx - w / 2 - 0.04, y0, 0.16), (cx + w / 2 + 0.04, yb - 0.06, 0.3), M["oak"], bevel=0.008)
    for sx in (-1, 1):
        for yy in (y0 + 0.1, yb - 0.2):
            cyl("bed_leg", (cx + sx * (w / 2 - 0.06), yy, 0), 0.02, 0.16, M["oak"], r2=0.028, verts=16)
    soft_box("bed_head", (cx - w / 2 - 0.08, yb - 0.1, 0.16), (cx + w / 2 + 0.08, yb - 0.005, 1.12), M["linen"], bevel=0.04, subdiv=1)
    mattress = soft_box("mattress", (cx - w / 2, y0 + 0.03, 0.3), (cx + w / 2, yb - 0.1, 0.52), M["linen_white"], bevel=0.05, subdiv=1)
    drape("duvet", (w + 0.56, length - 0.3), (cx, y0 + (length - 0.3) / 2 - 0.16), 0.62, [mattress, frame], M["linen_white"], thickness=0.045)
    soft_box("throw", (cx - w / 2 - 0.06, y0 + 0.2, 0.545), (cx + w / 2 + 0.06, y0 + 0.72, 0.6), M["sand"], bevel=0.022, subdiv=2, noise=0.02, noise_scale=0.2)
    for i, sx in enumerate((-1, 1)):
        p = inflate(f"pillow{i}", (0.72, 0.46, 0.1), M["linen_white"], pressure=5.0, res=12)
        place(p, (cx + sx * 0.4, yb - 0.3, 0.72), (58, 0, sx * -3))
    place(inflate("pillow_s0", (0.5, 0.36, 0.09), M["sage"], pressure=6.0, res=12), (cx - 0.3, yb - 0.5, 0.68), (50, 0, 6))
    place(inflate("pillow_s1", (0.5, 0.36, 0.09), M["terracotta"], pressure=6.0, res=12), (cx + 0.34, yb - 0.5, 0.68), (50, 0, -8))
    return y0

def chair(x, y, rot, pad=None):
    objs = [box("ch_seat", (-0.21, -0.21, 0.42), (0.21, 0.21, 0.45), M["oak"], bevel=0.012)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            objs.append(cyl("ch_leg", (sx * 0.175, sy * 0.175, 0), 0.013, 0.42, M["oak"], r2=0.018, verts=16))
        objs.append(cyl("ch_post", (sx * 0.175, 0.19, 0.45), 0.013, 0.37, M["oak"], r2=0.011, verts=16))
    objs.append(box("ch_back", (-0.2, 0.175, 0.66), (0.2, 0.2, 0.82), M["oak"], bevel=0.01))
    objs.append(soft_box("ch_pad", (-0.19, -0.19, 0.45), (0.19, 0.17, 0.48), pad or M["linen"], bevel=0.012, subdiv=1))
    group(objs, (x, y, 0), rot)

def dining_table(x, y, w=1.5, d=0.82, h=0.75):
    box("dt_top", (x - w / 2, y - d / 2, h - 0.035), (x + w / 2, y + d / 2, h), M["oak"], bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl("dt_leg", (x + sx * (w / 2 - 0.1), y + sy * (d / 2 - 0.1), 0), 0.02, h - 0.035, M["oak"], r2=0.03, verts=20)

def tile_mat(name, axis, tw, th, color, grout="#cfcac0", rough=0.18, offset=0.5, r=None):
    """Плочки върху стена: axis "xz" (стена по x) или "yz" (стена по y). Размер на плочката tw × th метра."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    nt.links.new(sep.outputs["X" if axis == "xz" else "Y"], comb.inputs["X"])
    nt.links.new(sep.outputs["Z"], comb.inputs["Y"])
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = offset
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Brick Width"].default_value = tw
    br.inputs["Row Height"].default_value = th
    br.inputs["Mortar Size"].default_value = 0.0025
    br.inputs["Mortar Smooth"].default_value = 0.1
    c1 = hexc(color)
    br.inputs["Color1"].default_value = (*c1, 1)
    br.inputs["Color2"].default_value = (c1[0] * 0.95, c1[1] * 0.95, c1[2] * 0.95, 1)
    br.inputs["Mortar"].default_value = (*hexc(grout), 1)
    nt.links.new(comb.outputs[0], br.inputs["Vector"])
    nt.links.new(br.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.6
    bp.inputs["Distance"].default_value = 0.002
    bp.invert = True
    nt.links.new(br.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    if r:
        m["role"] = r
    return m

def lift(prefix, dz):
    for o in scene.objects:
        if o.name.startswith(prefix):
            o.location.z += dz

def room_spalnya():
    RW, RD, RH = 5.2, 6.2, 2.7
    s = Shell(RW, RD, RH, accent_mat("#cfbcad"), windows_left=[(0.9, 2.9, 0.12, 2.42), (3.3, 5.5, 0.12, 2.42)], door=4.1)
    cyl("rod", (0.11, 0.5, 2.55), 0.011, 5.6, M["black"], verts=16, axis="Y")
    curtain("curtain_a", (0.11, 5.52), (0.11, 6.1), 0.015, 2.54, M["curtain"], folds=7, amp=0.04, seed=3)
    curtain("curtain_b", (0.11, 2.92), (0.11, 3.28), 0.015, 2.54, M["curtain"], folds=5, amp=0.04, seed=5)
    curtain("curtain_c", (0.11, 0.3), (0.11, 0.85), 0.015, 2.54, M["curtain"], folds=6, amp=0.04, seed=7)
    BX, BYB = 2.15, RD - 0.03
    y0 = bed(BX, BYB, 1.7, 2.1)
    for sx, nm in ((-1, "l"), (1, "r")):
        asset("side_table_01", (BX + sx * 1.22, RD - 0.3, 0), scale=0.82, name="night_" + nm, used="спалня — нощните шкафчета")
    table_lamp(BX - 1.22, RD - 0.28, 0.455, power=2.5)
    asset("ceramic_vase_04", (BX + 1.16, RD - 0.3, 0.455), scale=0.7, used="спалня — вазата на шкафчето")
    book("book_n", BX + 1.26, RD - 0.33, 0.235, 0.17, 0.24, 0.025, "#8f9a7c", rot=8)
    book("book_n2", BX + 1.26, RD - 0.33, 0.26, 0.16, 0.23, 0.02, "#d9c7a3", rot=-4)
    pot("pot_tree", 0.55, 5.35, 0.19, 0.34, M["ceramic_dark"])
    asset("pachira_aquatica_01", (0.55, 5.35, 0.31), rot=200, scale=1.0, parts=["_d"], used="спалня — растението до прозореца")
    asset("wicker_basket_02", (RW - 0.4, 5.1, 0), scale=1.5, parts=["_base"], used="спалня — кошницата")
    pot("pot_p2", RW - 0.45, 4.3, 0.17, 0.3, M["ceramic_dark"])
    asset("potted_plant_01", (RW - 0.45, 4.3, 0.24), scale=1.0, parts=["_stem", "_leaves"], used="спалня — дръвчето вдясно")
    wall_art("art_a", BX, RD - 0.002, 1.78, 1.0, 0.62, [("half", -0.2, -0.12, 0.34, 0, "#b9744f"), ("circle", 0.22, 0.1, 0.2, 0, "#e3d2ad"), ("rect", 0.0, -0.3, 0.86, 0.01, "#5d5a4e"), ("arch", 0.05, -0.1, 0.1, 0.36, "#8f9a7c")])
    return dict(
        shell=s, cam=((2.6, 0.5, 1.35), 28, -0.105),
        sun=dict(dir=(1.0, -0.42), elev=37, strength=float(os.environ.get("SUN", 1.15)), sky=float(os.environ.get("SKY", 0.2)),
                 exposure=float(os.environ.get("EXPOSURE", 1.4))),
        fill=dict(loc=(2.6, 0.3, 1.6), target=(2.6, 6.2, 1.55), power=22),
        floor_pts=[(0.6, 3.2), (4.6, 3.2), (4.6, 5.8), (0.6, 5.8), (2.6, 4.5), (2.6, 3.2), (4.6, 4.5)],
    )

def room_kuhnya():
    RW, RD, RH = 5.0, 5.8, 2.7
    s = Shell(RW, RD, RH, accent_mat("#e2d8c6"), windows_left=[(0.8, 2.6, 0.9, 2.42), (3.2, 5.0, 0.9, 2.42)])
    front = mat("front", hexc("#f0ede6"), 0.5, spec=0.4)
    front_sage = mat("front_sage", hexc("#9aa48c"), 0.55, spec=0.4)
    top = M["oak"]
    D, HB = 0.6, 0.86
    yb = RD
    BX1 = 3.8  # долните шкафове са от 0 до BX1, после две високи колони до дясната стена
    box("plinth", (0, yb - D + 0.06, 0), (BX1, yb, 0.1), M["black"])
    box("carcass", (0, yb - D + 0.02, 0.1), (BX1, yb, HB), M["black"])
    n = 6
    fw = BX1 / n
    for i in range(n):
        x0, x1 = i * fw + 0.002, (i + 1) * fw - 0.002
        if i in (1, 4):  # чекмеджета
            for z0, z1 in ((0.102, 0.36), (0.364, 0.62), (0.624, HB - 0.002)):
                box(f"front{i}", (x0, yb - D, z0), (x1, yb - D + 0.02, z1), front_sage, bevel=0.002, segs=2)
                box(f"pull{i}", ((x0 + x1) / 2 - 0.09, yb - D - 0.022, z1 - 0.05), ((x0 + x1) / 2 + 0.09, yb - D - 0.012, z1 - 0.04), M["brass"], bevel=0.003)
        else:
            box(f"front{i}", (x0, yb - D, 0.102), (x1, yb - D + 0.02, HB - 0.002), front_sage, bevel=0.002, segs=2)
            hx = x1 - 0.045 if i % 2 == 0 else x0 + 0.035
            box(f"pull{i}", (hx, yb - D - 0.022, HB - 0.24), (hx + 0.01, yb - D - 0.012, HB - 0.06), M["brass"], bevel=0.003)
    box("worktop", (0, yb - D - 0.02, HB), (BX1, yb, HB + 0.035), top, bevel=0.004)
    box("sink", (0.75, yb - 0.5, HB + 0.0352), (1.3, yb - 0.12, HB + 0.037), mat("sink", (0.3, 0.3, 0.3), 0.3, metallic=1.0))
    box("sink_in", (0.78, yb - 0.47, HB + 0.0354), (1.27, yb - 0.15, HB + 0.038), mat("sink_in", (0.12, 0.12, 0.12), 0.35, metallic=1.0))
    cyl("tap_a", (1.025, yb - 0.08, HB + 0.035), 0.014, 0.3, M["steel"], verts=20)
    cyl("tap_b", (1.025, yb - 0.08, HB + 0.32), 0.012, 0.18, M["steel"], verts=20).rotation_euler = (math.radians(90), 0, 0)
    box("hob", (2.3, yb - 0.52, HB + 0.0352), (2.9, yb - 0.1, HB + 0.04), mat("hob", (0.01, 0.01, 0.01), 0.12, spec=0.6), bevel=0.002, segs=2)
    for i in range(2):
        x0 = BX1 + i * 0.6
        box(f"tall{i}", (x0 + 0.002, yb - D, 0.102), (x0 + 0.598, yb, 2.3), front, bevel=0.002, segs=2)
        hx = x0 + (0.55 if i == 0 else 0.04)
        box(f"tallpull{i}", (hx, yb - D - 0.022, 0.95), (hx + 0.01, yb - D - 0.012, 1.35), M["brass"], bevel=0.003)
    box("tall_plinth", (BX1, yb - D + 0.06, 0), (RW, yb, 0.1), M["black"])
    box("tall_fill", (BX1, yb - D + 0.01, 2.3), (RW, yb, RH), front)
    # дъбов рафт над плота (стената под и над него остава свободна за плочки)
    box("shelf", (0.35, yb - 0.2, 1.52), (2.0, yb, 1.555), top, bevel=0.004)
    asset("ceramic_vase_02", (0.6, yb - 0.1, 1.555), scale=0.6, used="кухня — на рафта")
    asset("ceramic_vase_01", (0.85, yb - 0.1, 1.555), scale=0.55, used="кухня — на рафта")
    asset("wooden_bowl_01", (1.25, yb - 0.11, 1.555), scale=0.65, used="кухня — на рафта")
    pot("pot_sh", 1.75, yb - 0.1, 0.07, 0.11, M["ceramic"])
    lift("pot_sh", 1.555)
    asset("calathea_orbifolia_01", (1.75, yb - 0.1, 1.555 + 0.09), scale=0.5, parts=["_b"], used="кухня — растението на рафта")
    b1 = box("board_a", (-0.14, -0.012, 0), (0.14, 0.012, 0.42), M["oak"], bevel=0.006)
    b1.location = (3.3, yb - 0.05, HB + 0.035)
    b1.rotation_euler = (math.radians(-8), 0, 0)
    b2 = box("board_b", (-0.1, -0.01, 0), (0.1, 0.01, 0.3), mat("walnut", hexc("#6b4a33"), 0.5), bevel=0.006)
    b2.location = (3.5, yb - 0.08, HB + 0.035)
    b2.rotation_euler = (math.radians(-10), 0, 0)
    asset("potted_plant_04", (0.3, yb - 0.25, HB + 0.035), scale=1.0, used="кухня — на плота")
    asset("jug_01", (1.75, yb - 0.3, HB + 0.035), scale=0.8, rot=30, recolor={"*": dict(flat=hexc("#e9e4da"), rough=0.3)}, used="кухня — каната на плота")
    TX, TY = 2.25, 3.75
    dining_table(TX, TY)
    chair(TX - 0.38, TY - 0.62, 180 + 8)
    chair(TX + 0.4, TY - 0.6, 180 - 6)
    chair(TX - 0.36, TY + 0.62, 4)
    chair(TX + 0.38, TY + 0.6, -5)
    asset("ceramic_vase_04", (TX - 0.1, TY + 0.02, 0.75), scale=0.8, used="кухня — на масата")
    asset("wooden_bowl_01", (TX + 0.35, TY - 0.05, 0.75), scale=0.9, used="кухня — на масата")
    for dx in (-0.38, 0.38):
        cyl("pend_wire", (TX + dx, TY, 1.75), 0.003, RH - 1.75, M["black"], verts=8)
        cyl("pend_shade", (TX + dx, TY, 1.55), 0.17, 0.2, M["ceramic_dark"], r2=0.05, verts=64, bevel=0.004)
        bulb(TX + dx, TY, 1.5, 3, 0.03)
    pot("pot_k", RW - 0.42, 4.3, 0.17, 0.3, M["ceramic"])
    asset("pachira_aquatica_01", (RW - 0.42, 4.3, 0.27), rot=120, scale=0.8, parts=["_a"], used="кухня — дръвчето вдясно")
    return dict(
        shell=s, cam=((2.5, 0.35, 1.4), 27, -0.105),
        sun=dict(dir=(1.0, -0.5), elev=33, strength=float(os.environ.get("SUN", 1.4)), sky=float(os.environ.get("SKY", 0.2)),
                 exposure=float(os.environ.get("EXPOSURE", 1.5))),
        fill=dict(loc=(2.5, 0.3, 1.6), target=(2.5, 5.8, 1.55), power=22),
        floor_pts=[(0.6, 2.8), (4.4, 2.8), (4.4, 5.0), (0.6, 5.0), (2.5, 4.0), (2.5, 2.8), (4.4, 4.0)],
    )

def room_banya():
    RW, RD, RH = 3.6, 3.9, 2.5
    M["floor"] = role(tex_mat("floor_bath", "marble_01", size_m=1.5, hsv=(0.5, 0.45, 1.25), rough_mul=0.7, normal=0.5,
                              coords="Object", used="подът по подразбиране в банята"), "floor")
    tiles = tile_mat("tiles_back", "xz", 0.6, 0.3, "#ece8df", r="wall")
    tiles2 = tile_mat("tiles_right", "yz", 0.6, 0.3, "#a9b39c", grout="#c9cdbd", r="wall2")
    s = Shell(RW, RD, RH, tiles, windows_left=[(1.6, 3.0, 1.15, 2.15)], door=0.3, skirting=False, accent2=tiles2)
    chrome = mat("chrome", (0.8, 0.8, 0.8), 0.08, metallic=1.0)
    fixtures = []
    # --- умивалник (място: задната стена, x 1,55–2,35) ---
    BXc, top_z = 1.95, 0.86
    basin = soft_box("basin", (BXc - 0.3, RD - 0.44, top_z - 0.13), (BXc + 0.3, RD, top_z), M["ceramic"], bevel=0.03, subdiv=1)
    cut = sphere("basin_cut", (BXc, RD - 0.23, top_z + 0.045), 0.25, M["ceramic"], scale=(1.0, 0.68, 0.5))
    bo = basin.modifiers.new("bool", "BOOLEAN")
    bo.object = cut
    bo.operation = "DIFFERENCE"
    cut.hide_render = True
    fixtures.append(basin)
    fixtures.append(cyl("basin_tap_a", (BXc, RD - 0.06, top_z), 0.016, 0.14, chrome, verts=24))
    t = cyl("basin_tap_b", (BXc, RD - 0.06, top_z + 0.125), 0.011, 0.13, chrome, verts=24)
    t.rotation_euler = (math.radians(100), 0, 0)
    fixtures.append(t)
    fixtures.append(cyl("basin_trap", (BXc, RD - 0.2, top_z - 0.36), 0.016, 0.24, chrome, verts=20))
    tr = cyl("basin_trap_b", (BXc, RD - 0.2, top_z - 0.34), 0.016, 0.2, chrome, verts=20)
    tr.rotation_euler = (math.radians(-90), 0, 0)
    fixtures.append(tr)
    # --- тоалетна (място: задната стена, x 2,70–3,20) ---
    TXc = 2.95
    bowl = soft_box("wc_bowl", (TXc - 0.18, RD - 0.54, 0.08), (TXc + 0.18, RD, 0.4), M["ceramic"], bevel=0.11, subdiv=2)
    seat = soft_box("wc_seat", (TXc - 0.185, RD - 0.545, 0.4), (TXc + 0.185, RD - 0.06, 0.43), M["ceramic"], bevel=0.012, subdiv=1)
    plate = box("wc_plate", (TXc - 0.12, RD - 0.012, 0.98), (TXc + 0.12, RD, 1.14), M["ceramic"], bevel=0.004)
    b1 = cyl("wc_btn", (TXc - 0.04, RD - 0.012, 1.06), 0.03, 0.004, chrome, verts=32)
    b1.rotation_euler = (math.radians(90), 0, 0)
    fixtures += [bowl, seat, plate, b1]
    # огледало (остава и в празния вариант)
    mir = cyl("mirror", (BXc, RD - 0.004, 1.55), 0.3, 0.014, mat("mirror", (0.9, 0.9, 0.9), 0.02, metallic=1.0), verts=96)
    mir.rotation_euler = (math.radians(90), 0, 0)
    mf = cyl("mirror_frame", (BXc, RD - 0.002, 1.55), 0.315, 0.01, M["oak"], verts=96)
    mf.rotation_euler = (math.radians(90), 0, 0)
    # дясна стена: закачалка с кърпи, табуретка с кърпи, кошница, растение
    towel = tex_mat("towel", "terry_cloth", size_m=0.25, tint=hexc("#e6e0d4"), gain=3.6, used="баня — кърпите")
    towel2 = tex_mat("towel2", "terry_cloth", size_m=0.25, tint=hexc("#b98f74"), gain=3.6, used="баня — кърпите")
    cyl("rail", (RW - 0.07, 2.4, 1.25), 0.011, 0.9, M["black"], verts=16, axis="Y")
    for yy in (2.4, 3.3):
        cyl("rail_post", (RW - 0.07, yy, 1.25), 0.008, 0.07, M["black"], verts=12, axis="X")
    soft_box("towel_a", (RW - 0.1, 2.5, 0.72), (RW - 0.04, 2.85, 1.27), towel, bevel=0.02, subdiv=1, noise=0.01, noise_scale=0.12)
    soft_box("towel_b", (RW - 0.1, 2.93, 0.86), (RW - 0.04, 3.23, 1.27), towel2, bevel=0.02, subdiv=1, noise=0.01, noise_scale=0.12)
    asset("wooden_stool_01", (0.5, 2.95, 0), scale=1.0, used="баня — табуретката")
    for i, (c, w) in enumerate(((towel, 0.3), (towel2, 0.28), (towel, 0.26))):
        soft_box(f"towel_s{i}", (0.5 - w / 2, 2.95 - 0.11, 0.445 + i * 0.05), (0.5 + w / 2, 2.95 + 0.11, 0.495 + i * 0.05), c, bevel=0.018, subdiv=1)
    asset("wicker_basket_02", (1.32, RD - 0.3, 0), scale=1.4, parts=["_base"], used="баня — кошницата")
    pot("pot_b", 0.35, 3.5, 0.15, 0.28, M["ceramic_dark"])
    asset("calathea_orbifolia_01", (0.35, 3.5, 0.25), scale=1.1, parts=["_a"], used="баня — растението")
    cl = bpy.data.lights.new("ceil", "AREA")
    cl.shape = "DISK"
    cl.size = 0.5
    cl.energy = float(os.environ.get("CEIL", 5))
    cl.color = (1.0, 0.95, 0.88)
    clo = bpy.data.objects.new("ceil", cl)
    scene.collection.objects.link(clo)
    clo.location = (1.8, 2.2, RH - 0.04)
    zq = lambda x0, x1, z0, z1: [(x0, RD, z1), (x1, RD, z1), (x1, RD, z0), (x0, RD, z0)]
    return dict(
        shell=s, cam=((1.25, 0.2, 1.4), 24, -0.148), cam_yaw=-12,
        sun=dict(dir=(1.0, 0.25), elev=30, strength=float(os.environ.get("SUN", 1.2)), sky=float(os.environ.get("SKY", 0.2)),
                 exposure=float(os.environ.get("EXPOSURE", 2.1))),
        fill=dict(loc=(1.2, 0.25, 1.6), target=(2.2, 3.9, 1.4), power=5, size=(2.0, 1.4)),
        floor_pts=[(0.4, 2.4), (3.2, 2.4), (3.2, 3.7), (0.4, 3.7), (1.8, 3.0), (1.8, 2.4), (3.2, 3.0)],
        direction=0,
        extra_quads={"wall2": ([(RW, 0, RH), (RW, RD, RH), (RW, RD, 0), (RW, 0, 0)], (RD, RH))},
        zones={
            "basin": (zq(1.55, 2.35, 0.4, 1.0), (0.8, 0.6), {"wall": "wall", "note": "окачен умивалник; горният ръб на макета е на 860 мм от пода"}),
            "toilet": (zq(2.70, 3.20, 0.0, 0.6), (0.5, 0.6), {"wall": "wall", "note": "окачена тоалетна; седалката на макета е на 430 мм от пода, издава се 545 мм от стената"}),
        },
        variants={"": [], "-empty": fixtures},
        variants_info={"-empty": "същата стая без умивалника и тоалетната: beauty-empty.jpg, light-empty.jpg, *-mask-empty.png"},
    )

ROOMS = {"hol": room_hol, "spalnya": room_spalnya, "kuhnya": room_kuhnya, "banya": room_banya}

# ---------- сглобяване ----------
materials()
cfg = ROOMS[ROOM]()
shell = cfg["shell"]

# светлина: небе (Nishita, без слънчев диск) + отделно слънце за остри, но меки сенки
world = bpy.data.worlds.new("world")
scene.world = world
world.use_nodes = True
nt = world.node_tree
sky = nt.nodes.new("ShaderNodeTexSky")
sky.sky_type = "NISHITA"
sky.sun_disc = False
sky.sun_elevation = math.radians(cfg["sun"]["elev"])
sdx, sdy = cfg["sun"]["dir"]
sky.sun_rotation = math.atan2(-sdx, sdy)  # приблизително към слънцето
bg = nt.nodes["Background"]
nt.links.new(sky.outputs[0], bg.inputs["Color"])
bg.inputs["Strength"].default_value = cfg["sun"]["sky"]
sun = bpy.data.lights.new("sun", "SUN")
sun.energy = cfg["sun"]["strength"]
sun.angle = math.radians(float(os.environ.get("SUN_ANGLE", 2.5)))
sun.color = (1.0, 0.955, 0.89)
so = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(so)
el = math.radians(cfg["sun"]["elev"])
hd = Vector((sdx, sdy, 0)).normalized() * math.cos(el)
travel = Vector((hd.x, hd.y, -math.sin(el)))
so.rotation_euler = travel.to_track_quat("-Z", "Y").to_euler()

# мек допълващ източник зад камерата (като фотографски софтбокс), за да не е задната стена тъмна
if cfg.get("fill"):
    fl = bpy.data.lights.new("fill", "AREA")
    fl.shape = "RECTANGLE"
    fl.size, fl.size_y = cfg["fill"].get("size", (3.5, 1.6))
    fl.energy = float(os.environ.get("FILL", cfg["fill"]["power"]))
    fl.color = (0.93, 0.96, 1.0)
    fl.spread = math.radians(cfg["fill"].get("spread", 75))
    fo = bpy.data.objects.new("fill", fl)
    scene.collection.objects.link(fo)
    fo.location = cfg["fill"]["loc"]
    fo.rotation_euler = (Vector(cfg["fill"]["target"]) - Vector(cfg["fill"]["loc"])).to_track_quat("-Z", "Y").to_euler()
    fo.visible_camera = False

# камера: хоризонтална (вертикалите остават вертикални), кадърът е свален с shift_y
cam = bpy.data.cameras.new("cam")
cam.sensor_width = 36
cam.sensor_fit = "HORIZONTAL"
co = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(co)
scene.camera = co
loc, cam.lens, cam.shift_y = cfg["cam"]
co.location = loc
co.rotation_euler = (math.radians(90), 0, math.radians(cfg.get("cam_yaw", 0)))
cam.clip_start = 0.05

# рендер
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
GPU = False
for t in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = t
        prefs.get_devices()
        if any(d.type == t for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == t
            scene.cycles.device = "GPU"
            GPU = True
            break
    except Exception as e:
        print("няма", t, e)
print("GPU:", GPU)
SAMPLES = int(os.environ.get("SAMPLES", 40 if DRAFT else 320))
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.02 if DRAFT else 0.006
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
scene.cycles.max_bounces = 10
scene.cycles.diffuse_bounces = 6
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 6
scene.cycles.sample_clamp_indirect = 8
scene.cycles.blur_glossy = 1.0
scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = 50 if DRAFT else 100
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = cfg["sun"]["exposure"]
scene.view_settings.gamma = 1.0
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.color_depth = "8"
scene.render.film_transparent = False
bpy.context.view_layer.update()

def render(name):
    t = time.time()
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("РЕНДЕР %s %.0f s" % (name, time.time() - t))
    return time.time() - t

def swap(fn):
    """Сменя материалите на всички мрежи според fn(материал) -> нов материал; връща как да се върнат."""
    saved = []
    for me in bpy.data.meshes:
        if me.users == 0:
            continue
        if not me.materials:
            me.materials.append(None)
        saved.append((me, list(me.materials)))
        for i, m in enumerate(me.materials):
            me.materials[i] = fn(m)
    def restore():
        for me, mats in saved:
            for i, m in enumerate(mats):
                me.materials[i] = m
    return restore

times = {}
hidden_sets = cfg.get("variants", {"": []})  # име на вариант -> скрити обекти (банята: без санитария)
for suffix, hide in hidden_sets.items():
    for o in hide:
        o.hide_render = True
    times["beauty" + suffix] = render("beauty" + suffix)
    if ALL:
        grey = lib.diffuse("grey", ALBEDO)
        restore = swap(lambda m: grey if m is not None and m.get("role") else m)
        times["light" + suffix] = render("light" + suffix)
        restore()
        # маски: само излъчване, без светлини. masks: R = под, G = стена, B = врата; masks2: R = втората стена
        black = lib.emit("mask_black", (0, 0, 0), 0)
        chan = {"floor": lib.emit("mask_r", (1, 0, 0)), "wall": lib.emit("mask_g", (0, 1, 0)), "door": lib.emit("mask_b", (0, 0, 1))}
        chan2 = {"wall2": chan["floor"]}
        keep = dict(samples=scene.cycles.samples, den=scene.cycles.use_denoising, exp=scene.view_settings.exposure, ad=scene.cycles.use_adaptive_sampling,
                    bg=bg.inputs["Strength"].default_value, dith=scene.render.dither_intensity, mb=scene.cycles.max_bounces)
        scene.cycles.samples = 64
        scene.cycles.use_denoising = False
        scene.cycles.use_adaptive_sampling = False
        scene.cycles.max_bounces = 0
        scene.view_settings.exposure = 0
        scene.render.dither_intensity = 0
        bg.inputs["Strength"].default_value = 0
        lights = [o for o in scene.objects if o.type == "LIGHT"]
        for o in lights:
            o.hide_render = True
        for nm, table in (("masks", chan), ("masks2", chan2)):
            if nm == "masks2" and not any(m.get("role") == "wall2" for m in bpy.data.materials):
                continue
            restore = swap(lambda m: table.get(m.get("role"), black) if m is not None else black)
            times[nm + suffix] = render(nm + suffix)
            restore()
        for o in lights:
            o.hide_render = False
        scene.cycles.samples, scene.cycles.use_denoising, scene.view_settings.exposure = keep["samples"], keep["den"], keep["exp"]
        scene.cycles.use_adaptive_sampling, scene.render.dither_intensity, scene.cycles.max_bounces = keep["ad"], keep["dith"], keep["mb"]
        bg.inputs["Strength"].default_value = keep["bg"]
    for o in hide:
        o.hide_render = False

# ---------- room.json: точките се проектират с камерата ----------
def px(p):
    v = world_to_camera_view(scene, co, Vector(p))
    return [round(v.x * W, 2), round((1 - v.y) * H, 2)]

RW, RD, RH = shell.RW, shell.RD, shell.RH
floor_pts = [{"mm": [round(x * 1000), round(y * 1000)], "px": px((x, y, 0))} for x, y in cfg["floor_pts"]]
info = {
    "id": ROOM,
    "size": [W, H],
    "colorSpace": "srgb",
    "lightAlbedo": ALBEDO,
    "files": {"beauty": "beauty.jpg", "light": "light.jpg", "floorMask": "floor-mask.png", "wallMask": "wall-mask.png", "doorMask": "door-mask.png"},
    "floor": {"points": floor_pts, "defaultDirectionDeg": cfg.get("direction", 90)},
    "wall": {"quadPx": [px(p) for p in cfg.get("wall_quad", [(0, RD, RH), (RW, RD, RH), (RW, RD, 0), (0, RD, 0)])],
             "widthMm": round(cfg.get("wall_size", (RW, RH))[0] * 1000), "heightMm": round(cfg.get("wall_size", (RW, RH))[1] * 1000)},
    # старата уговорка на rooms.py (пет и повече точки „под в мм ↔ пиксел“), за съвместимост
    "floorPoints": floor_pts,
    "plankAngle": cfg.get("direction", 90),
    "camera": {"positionMm": [round(c * 1000) for c in loc], "lensMm": cam.lens, "sensorWidthMm": 36, "shiftY": cam.shift_y},
}
if shell.door:
    info["door"] = {"quadPx": [px(p) for p in shell.door_quad()], "widthMm": 800, "heightMm": 2000}
else:
    del info["files"]["doorMask"]
for key, (q, size) in cfg.get("extra_quads", {}).items():
    info[key] = {"quadPx": [px(p) for p in q], "widthMm": round(size[0] * 1000), "heightMm": round(size[1] * 1000)}
    info["files"][key + "Mask"] = key + "-mask.png"
if cfg.get("zones"):
    info["zones"] = {k: {"quadPx": [px(p) for p in q], "widthMm": round(size[0] * 1000), "heightMm": round(size[1] * 1000), **extra}
                     for k, (q, size, extra) in cfg["zones"].items()}
if len(hidden_sets) > 1:
    info["variants"] = cfg.get("variants_info", {})
info["render"] = {"samples": SAMPLES, "seconds": {k: round(v) for k, v in times.items()}, "draft": DRAFT}
json.dump(info, open(os.path.join(OUT, "room.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
json.dump({k: sorted(v) for k, v in lib.USED_ASSETS.items()}, open(os.path.join(OUT, "assets-used.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print("ГОТОВО %s за %.0f s → %s" % (ROOM, time.time() - T0, OUT))
