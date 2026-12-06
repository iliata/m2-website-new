# Общи помощници за примерните стаи (rooms2): материали, геометрия, готови модели (Poly Haven, CC0), пердета.
# Ползва се от visualizer/blender/rooms2.py. Blender 3.4, Cycles.
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

ASSET_ROOT = "D:/dev-cache/rooms2/assets/polyhaven"
MODELS = os.path.join(ASSET_ROOT, "models")
TEXTURES = os.path.join(ASSET_ROOT, "textures")
USED_ASSETS = {}  # id -> къде е ползван (за отчета)


def srgb(c):
    # sRGB (0..1) -> линейно
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def hexc(h):
    h = h.lstrip("#")
    return srgb(tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))


# ---------- материали ----------
def mat(name, color, rough=0.6, metallic=0.0, spec=0.5, bump=0.0, bump_scale=300.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Specular"].default_value = spec
    b.inputs["Sheen"].default_value = sheen
    if bump:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = bump_scale
        n.inputs["Detail"].default_value = 6
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.002
        nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def emit(name, color, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*color, 1)
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def diffuse(name, albedo):
    # идеално матов сив материал (за слоя със светлината)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    d.inputs["Color"].default_value = (albedo, albedo, albedo, 1)
    d.inputs["Roughness"].default_value = 0.0
    nt.links.new(d.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def translucent_fabric(name, color, trans=0.35, rough=1.0):
    # плат за пердета: пропуска светлина, но през него не се вижда
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    d.inputs["Color"].default_value = (*color, 1)
    d.inputs["Roughness"].default_value = rough
    t = nt.nodes.new("ShaderNodeBsdfTranslucent")
    t.inputs["Color"].default_value = (*color, 1)
    mx = nt.nodes.new("ShaderNodeMixShader")
    mx.inputs["Fac"].default_value = trans
    nt.links.new(d.outputs[0], mx.inputs[1])
    nt.links.new(t.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.inputs["Scale"].default_value = 900
    wv.inputs["Distortion"].default_value = 1.5
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.15
    bp.inputs["Distance"].default_value = 0.001
    nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], d.inputs["Normal"])
    return m


def tex_files(tid):
    d = os.path.join(TEXTURES, tid)
    out = {}
    for f in os.listdir(d):
        for key, tag in (("diff", "_diff_"), ("nor", "_nor_gl_"), ("rough", "_rough_")):
            if tag in f:
                out[key] = os.path.join(d, f)
    return out


def tex_mat(name, tid, size_m=1.0, rot_deg=0.0, tint=None, gain=2.2, tint_mix=1.0, rough_mul=1.0, rough_add=0.0,
            normal=1.0, sheen=0.0, coords="Object", hsv=None, spec=0.5, used=""):
    # Материал от текстура на Poly Haven. size_m: колко метра покрива една плочка на текстурата.
    # tint: линеен цвят, който заменя цвета на текстурата (остава само шарката ѝ, усилена с gain).
    USED_ASSETS.setdefault("tex:" + tid, set()).add(used or name)
    f = tex_files(tid)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    L = nt.links
    b = nt.nodes["Principled BSDF"]
    b.inputs["Specular"].default_value = spec
    b.inputs["Sheen"].default_value = sheen
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / size_m, 1 / size_m, 1 / size_m)
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(rot_deg))
    L.new(tc.outputs[coords], mp.inputs["Vector"])

    def img(path, cs):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(path, check_existing=True)
        n.image.colorspace_settings.name = cs
        if coords == "Object":
            n.projection = "BOX"
            n.projection_blend = 0.15
        L.new(mp.outputs[0], n.inputs["Vector"])
        return n

    d = img(f["diff"], "sRGB")
    col = d.outputs["Color"]
    if hsv:
        h = nt.nodes.new("ShaderNodeHueSaturation")
        h.inputs["Hue"].default_value, h.inputs["Saturation"].default_value, h.inputs["Value"].default_value = hsv
        L.new(col, h.inputs["Color"])
        col = h.outputs["Color"]
    if tint:
        bw = nt.nodes.new("ShaderNodeRGBToBW")
        L.new(col, bw.inputs[0])
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = gain
        L.new(bw.outputs[0], mul.inputs[0])
        mx = nt.nodes.new("ShaderNodeMixRGB")
        mx.blend_type = "MULTIPLY"
        mx.inputs["Fac"].default_value = 1.0
        mx.inputs["Color1"].default_value = (*tint[:3], 1)
        L.new(mul.outputs[0], mx.inputs["Color2"])
        mx2 = nt.nodes.new("ShaderNodeMixRGB")
        mx2.inputs["Fac"].default_value = tint_mix
        L.new(col, mx2.inputs["Color1"])
        L.new(mx.outputs[0], mx2.inputs["Color2"])
        col = mx2.outputs[0]
    L.new(col, b.inputs["Base Color"])
    if "rough" in f:
        r = img(f["rough"], "Non-Color")
        ma = nt.nodes.new("ShaderNodeMath")
        ma.operation = "MULTIPLY_ADD"
        ma.inputs[1].default_value = rough_mul
        ma.inputs[2].default_value = rough_add
        ma.use_clamp = True
        L.new(r.outputs["Color"], ma.inputs[0])
        L.new(ma.outputs[0], b.inputs["Roughness"])
    else:
        b.inputs["Roughness"].default_value = min(1.0, 0.6 * rough_mul + rough_add)
    if "nor" in f and normal:
        n = img(f["nor"], "Non-Color")
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = normal
        L.new(n.outputs["Color"], nm.inputs["Color"])
        L.new(nm.outputs[0], b.inputs["Normal"])
    return m


# ---------- геометрия ----------
COL = None


def set_collection(c):
    global COL
    COL = c


def _link(o):
    COL.objects.link(o)
    return o


def box(name, lo, hi, material, bevel=None, segs=3):
    # кутия между два ъгъла (метри)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    lo, hi = Vector(lo), Vector(hi)
    size = hi - lo
    for v in bm.verts:
        v.co = Vector((lo.x + (v.co.x + 0.5) * size.x, lo.y + (v.co.y + 0.5) * size.y, lo.z + (v.co.z + 0.5) * size.z))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, profile=0.5, affect="EDGES")
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    me.materials.append(material)
    if bevel:
        for p in me.polygons:
            p.use_smooth = True
        me.use_auto_smooth = True
        me.auto_smooth_angle = math.radians(35)
    return _link(o)


def cyl(name, base, r, h, material, verts=48, r2=None, axis="Z", bevel=None):
    # цилиндър/конус, стъпил в base (центърът на долния кръг)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, h / 2))
    if bevel:
        edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=3, profile=0.5, affect="EDGES")
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.use_auto_smooth = True
    me.auto_smooth_angle = math.radians(40)
    o = bpy.data.objects.new(name, me)
    me.materials.append(material)
    o.location = base
    if axis == "X":
        o.rotation_euler = (0, math.radians(90), 0)
    elif axis == "Y":
        o.rotation_euler = (math.radians(-90), 0, 0)
    return _link(o)


def sphere(name, center, r, material, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    me.materials.append(material)
    o.location = center
    o.scale = scale
    return _link(o)


def quad(name, pts, material):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in pts], [], [tuple(range(len(pts)))])
    me.materials.append(material)
    return _link(bpy.data.objects.new(name, me))


def grid_plane(name, origin, u, v, us, vs, holes, material):
    # Равнина с правоъгълни отвори: origin + a*u + b*v; us/vs: граници по u и v; holes: [(u0, u1, v0, v1)].
    origin, u, v = Vector(origin), Vector(u), Vector(v)
    us, vs = sorted(set(us)), sorted(set(vs))
    verts, faces, idx = [], [], {}

    def vi(a, b):
        if (a, b) not in idx:
            idx[(a, b)] = len(verts)
            verts.append(tuple(origin + a * u + b * v))
        return idx[(a, b)]

    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            cu, cv = (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2
            if any(h[0] < cu < h[1] and h[2] < cv < h[3] for h in holes):
                continue
            faces.append((vi(us[i], vs[j]), vi(us[i + 1], vs[j]), vi(us[i + 1], vs[j + 1]), vi(us[i], vs[j + 1])))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(material)
    return _link(bpy.data.objects.new(name, me))


def wall_x(name, y, x0, x1, z0, z1, thick, holes, material):
    # Стена по оста x (лицето е на y, дебелината е към y+thick). holes: [(x0,x1,z0,z1)].
    xs = sorted({x0, x1, *[h[0] for h in holes], *[h[1] for h in holes]})
    zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]})
    for i in range(len(xs) - 1):
        for j in range(len(zs) - 1):
            cx, cz = (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
            if any(h[0] < cx < h[1] and h[2] < cz < h[3] for h in holes):
                continue
            ya, yb = sorted((y, y + thick))
            box(f"{name}_{i}_{j}", (xs[i], ya, zs[j]), (xs[i + 1], yb, zs[j + 1]), material)


def wall_y(name, x, y0, y1, z0, z1, thick, holes, material):
    # Стена по оста y (лицето е на x, дебелината е към x+thick). holes: [(y0,y1,z0,z1)].
    ys = sorted({y0, y1, *[h[0] for h in holes], *[h[1] for h in holes]})
    zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]})
    for i in range(len(ys) - 1):
        for j in range(len(zs) - 1):
            cy, cz = (ys[i] + ys[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
            if any(h[0] < cy < h[1] and h[2] < cz < h[3] for h in holes):
                continue
            xa, xb = sorted((x, x + thick))
            box(f"{name}_{i}_{j}", (xa, ys[i], zs[j]), (xb, ys[i + 1], zs[j + 1]), material)


def window_y(name, x, y0, y1, z0, z1, out, frame_mat, sill_mat=None, mullions=1, transom=None):
    # Прозорец в стена по y. x: лицето на стената към стаята, out: -1 (навън е към -x) или +1.
    # Рамката е 12 см навътре в отвора. Без стъкло (не се вижда, а пречи на светлината).
    t, d = 0.06, 0.07
    xa, xb = sorted((x + out * 0.12, x + out * (0.12 + d)))
    box(name + "_fl", (xa, y0, z0), (xb, y0 + t, z1), frame_mat, bevel=0.004)
    box(name + "_fr", (xa, y1 - t, z0), (xb, y1, z1), frame_mat, bevel=0.004)
    box(name + "_fb", (xa, y0, z0), (xb, y1, z0 + t), frame_mat, bevel=0.004)
    box(name + "_ft", (xa, y0, z1 - t), (xb, y1, z1), frame_mat, bevel=0.004)
    for i in range(1, mullions + 1):
        yy = y0 + (y1 - y0) * i / (mullions + 1)
        box(f"{name}_m{i}", (xa, yy - t * 0.6, z0), (xb, yy + t * 0.6, z1), frame_mat, bevel=0.004)
    if transom:
        box(name + "_tr", (xa, y0, transom - t * 0.5), (xb, y1, transom + t * 0.5), frame_mat, bevel=0.004)
    if sill_mat:
        sa, sb = sorted((x - out * 0.04, x + out * 0.12))
        box(name + "_sill", (sa, y0 - 0.04, z0 - 0.035), (sb, y1 + 0.04, z0), sill_mat, bevel=0.006)


def curtain(name, p0, p1, z0, z1, material, folds=9, amp=0.035, seed=1, thickness=0.0):
    # Перде: вълнообразно платно между p0 и p1 (x, y) от z0 до z1. Гънките се задълбочават леко надолу.
    rnd = random.Random(seed)
    p0, p1 = Vector((*p0, 0)), Vector((*p1, 0))
    d = p1 - p0
    length = d.length
    t = d.normalized()
    n = Vector((-t.y, t.x, 0))
    cols, rows = folds * 14, 24
    phase = [rnd.uniform(-0.5, 0.5) for _ in range(folds + 2)]
    ampv = [rnd.uniform(0.7, 1.25) for _ in range(folds + 2)]
    verts, faces = [], []
    for j in range(rows + 1):
        v = j / rows
        z = z1 + (z0 - z1) * v
        for i in range(cols + 1):
            u = i / cols
            f = u * folds
            k = int(min(f, folds - 1e-6))
            a = amp * (0.55 + 0.45 * v) * (ampv[k] * (1 - (f - k)) + ampv[k + 1] * (f - k))
            w = math.sin((f + phase[k] * 0.25 * v) * 2 * math.pi)
            off = a * w + 0.004 * math.sin(u * 37 + v * 5 + seed)
            pos = p0 + t * (u * length) + n * off
            verts.append((pos.x, pos.y, z))
    for j in range(rows):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(material)
    o = _link(bpy.data.objects.new(name, me))
    if thickness:
        s = o.modifiers.new("solid", "SOLIDIFY")
        s.thickness = thickness
    return o


def soft_box(name, lo, hi, material, bevel=0.06, subdiv=2, noise=0.0, noise_scale=0.35):
    # мека възглавница/матрак: заоблена кутия с дребна неравност
    o = box(name, lo, hi, material, bevel=bevel, segs=5)
    if subdiv:
        s = o.modifiers.new("sub", "SUBSURF")
        s.levels = s.render_levels = subdiv
    if noise:
        tex = bpy.data.textures.new(name + "_n", "CLOUDS")
        tex.noise_scale = noise_scale
        tex.noise_depth = 2
        dm = o.modifiers.new("disp", "DISPLACE")
        dm.texture = tex
        dm.strength = noise
        dm.texture_coords = "GLOBAL"
    for p in o.data.polygons:
        p.use_smooth = True
    return o


# ---------- готови модели ----------
_ASSETS = {}


def asset(mid, loc, rot=0.0, scale=1.0, name=None, used="", recolor=None, fit=None, parts=None):
    # Модел от Poly Haven, стъпил на loc (долният център). rot в градуси около z. fit=(ос, метри) оразмерява по ос.
    # recolor: {част от името на материала или "*": dict(color=линеен цвят, gain=2.0, hsv=(h,s,v), flat=цвят, rough=число)}
    # parts: само частите на модела, чието име завършва така (за комплекти от няколко растения/възглавници)
    USED_ASSETS.setdefault(mid, set()).add(used or name or mid)
    key = (mid, repr(recolor), repr(parts))
    if key not in _ASSETS:
        d = os.path.join(MODELS, mid)
        g = [f for f in os.listdir(d) if f.endswith(".gltf")][0]
        before = set(bpy.data.objects)
        mats_before = set(bpy.data.materials)
        bpy.ops.import_scene.gltf(filepath=os.path.join(d, g))
        new = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in new if o.type == "MESH" and (not parts or any(o.name.split(".")[0].endswith(p) for p in parts))]
        others = [o.name for o in new if o not in meshes]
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
        cos = [v.co for v in base.data.vertices]
        mn = Vector((min(v.x for v in cos), min(v.y for v in cos), min(v.z for v in cos)))
        mx = Vector((max(v.x for v in cos), max(v.y for v in cos), max(v.z for v in cos)))
        base.data.transform(Matrix.Translation((-(mn.x + mx.x) / 2, -(mn.y + mx.y) / 2, -mn.z)))
        base.name = base.data.name = mid
        base["dims"] = tuple(mx - mn)
        for m in base.data.materials:
            if m is None or m in mats_before or not m.use_nodes:
                continue
            b = m.node_tree.nodes.get("Principled BSDF")
            if not b:
                continue
            for keyname, rc in (recolor or {}).items():
                if keyname not in m.name and keyname != "*":
                    continue
                nt = m.node_tree
                has = bool(b.inputs["Base Color"].links)
                if rc.get("hsv") and has:
                    link = b.inputs["Base Color"].links[0]
                    h = nt.nodes.new("ShaderNodeHueSaturation")
                    h.inputs["Hue"].default_value, h.inputs["Saturation"].default_value, h.inputs["Value"].default_value = rc["hsv"]
                    src = link.from_socket
                    nt.links.remove(link)
                    nt.links.new(src, h.inputs["Color"])
                    nt.links.new(h.outputs[0], b.inputs["Base Color"])
                if rc.get("color") and has:
                    link = b.inputs["Base Color"].links[0]
                    src = link.from_socket
                    nt.links.remove(link)
                    bw = nt.nodes.new("ShaderNodeRGBToBW")
                    nt.links.new(src, bw.inputs[0])
                    mul = nt.nodes.new("ShaderNodeMath")
                    mul.operation = "MULTIPLY"
                    mul.inputs[1].default_value = rc.get("gain", 2.0)
                    nt.links.new(bw.outputs[0], mul.inputs[0])
                    mx2 = nt.nodes.new("ShaderNodeMixRGB")
                    mx2.blend_type = "MULTIPLY"
                    mx2.inputs["Fac"].default_value = 1.0
                    mx2.inputs["Color1"].default_value = (*rc["color"], 1)
                    nt.links.new(mul.outputs[0], mx2.inputs["Color2"])
                    nt.links.new(mx2.outputs[0], b.inputs["Base Color"])
                if rc.get("flat"):
                    for l in list(b.inputs["Base Color"].links):
                        nt.links.remove(l)
                    b.inputs["Base Color"].default_value = (*rc["flat"], 1)
                if rc.get("rough") is not None:
                    for l in list(b.inputs["Roughness"].links):
                        nt.links.remove(l)
                    b.inputs["Roughness"].default_value = rc["rough"]
        _ASSETS[key] = base
        for c in list(base.users_collection):
            c.objects.unlink(base)
    base = _ASSETS[key]
    o = bpy.data.objects.new(name or mid, base.data)
    _link(o)
    dims = tuple(base["dims"])
    if fit:
        scale = fit[1] / dims["xyz".index(fit[0])]
    o.location = loc
    o.rotation_euler = (0, 0, math.radians(rot))
    o.scale = (scale, scale, scale)
    o["dims"] = tuple(d * scale for d in dims)
    return o


def inflate(name, size, material, pressure=6.0, frames=22, res=14, seed=0, stiff=15.0):
    # Възглавница: плоска кутия, надута с плат-симулация (налягане, без гравитация). Връща обект с център в (0,0,0).
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=res, use_grid_fill=True)
    for v in bm.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz * 0.35))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = _link(bpy.data.objects.new(name, me))
    scene = bpy.context.scene
    c = o.modifiers.new("cloth", "CLOTH")
    st = c.settings
    st.use_pressure = True
    st.uniform_pressure_force = pressure
    st.quality = 6
    st.mass = 0.3
    st.tension_stiffness = st.compression_stiffness = stiff
    st.shear_stiffness = stiff * 0.5
    st.bending_stiffness = 0.8
    st.effector_weights.gravity = 0.0
    c.collision_settings.use_self_collision = False
    c.point_cache.frame_start = 1
    c.point_cache.frame_end = frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = new
    for p in new.polygons:
        p.use_smooth = True
    new.materials.clear()
    new.materials.append(material)
    s = o.modifiers.new("sub", "SUBSURF")
    s.levels = s.render_levels = 1
    scene.frame_set(1)
    return o
