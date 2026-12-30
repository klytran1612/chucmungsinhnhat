import os
import sys
import math
import numpy as np
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from common import (
    clear_scene,
    make_material,
    add_mesh_object,
    join_meshes,
    bm_sphere,
    bm_capsule,
    bm_cylinder,
    bm_torus,
    export_glb,
)


def paint_anime_face_image(name="ChibiFaceTex", size=1024):
    """Generates a crisp, high-resolution 1024x1024 chibi anime face texture using numpy."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    # Normalize coordinates: u in [0, 1] left->right, v in [0, 1] bottom->top (Blender image convention)
    u = xx / (size - 1)
    v = yy / (size - 1)

    img = np.zeros((size, size, 4), dtype=np.float32)
    # Warm chibi porcelain skin base (#ffe3d0)
    img[:, :, 0] = 1.00
    img[:, :, 1] = 0.892
    img[:, :, 2] = 0.816
    img[:, :, 3] = 1.0

    def blend_layer(mask, rgb, opacity=1.0):
        a = np.clip(mask, 0.0, 1.0) * opacity
        for ch in range(3):
            img[:, :, ch] = img[:, :, ch] * (1.0 - a) + rgb[ch] * a

    def soft_ellipse(cx, cy, rx, ry, edge=0.006):
        d = np.sqrt(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2)
        return np.clip((1.0 - d) / (edge / min(rx, ry) + 1e-5), 0.0, 1.0)

    def gaussian_ellipse(cx, cy, rx, ry):
        d2 = ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2
        return np.exp(-d2 * 2.2)

    # Subtle warm forehead & chin shading for soft anime volume
    top_shade = np.clip((v - 0.78) / 0.22, 0.0, 1.0) * 0.12
    blend_layer(top_shade, (0.95, 0.78, 0.72), 1.0)

    # Soft rosy cheek blushes
    for side in (-1.0, 1.0):
        cx = 0.5 + side * 0.255
        cy = 0.385
        blush = gaussian_ellipse(cx, cy, 0.088, 0.044)
        blend_layer(blush, (1.0, 0.52, 0.60), 0.58)
        # Cute subtle anime blush highlight slashes
        for k in (-1, 0, 1):
            sx = cx + k * 0.022
            sy = cy + 0.002
            du = (u - sx) * math.cos(0.45) - (v - sy) * math.sin(0.45)
            dv = (u - sx) * math.sin(0.45) + (v - sy) * math.cos(0.45)
            slash = np.clip(1.0 - np.sqrt((du / 0.0055) ** 2 + (dv / 0.015) ** 2), 0.0, 1.0)
            blend_layer(slash, (1.0, 0.88, 0.90), 0.38)

    # Big glossy sparkling chibi anime eyes (wide-set, expressive & bright like reference image!)
    for side in (-1.0, 1.0):
        ex = 0.5 + side * 0.195
        ey = 0.515

        # Crisp white sclera oval
        sclera = soft_ellipse(ex, ey, 0.116, 0.132, edge=0.005)
        blend_layer(sclera, (0.996, 0.994, 0.998), 1.0)

        # Subtle cool top sclera shadow beneath upper lash
        sclera_shadow = sclera * np.clip((v - (ey + 0.032)) / 0.06, 0.0, 1.0)
        blend_layer(sclera_shadow, (0.85, 0.83, 0.91), 0.44)

        # Large glossy dark chestnut-amber anime iris
        ix = ex - side * 0.008
        iy = ey - 0.005
        iris = soft_ellipse(ix, iy, 0.092, 0.114, edge=0.004) * sclera
        grad_t = np.clip((v - (iy - 0.11)) / 0.22, 0.0, 1.0)
        iris_r = 0.68 * (1.0 - grad_t) + 0.19 * grad_t
        iris_g = 0.38 * (1.0 - grad_t) + 0.10 * grad_t
        iris_b = 0.22 * (1.0 - grad_t) + 0.08 * grad_t
        for ch, col in enumerate((iris_r, iris_g, iris_b)):
            img[:, :, ch] = img[:, :, ch] * (1.0 - iris) + col * iris

        # Warm glowing golden-honey lower crescent inside iris
        crescent = soft_ellipse(ix, iy - 0.048, 0.060, 0.038, edge=0.01) * iris
        blend_layer(crescent, (0.98, 0.68, 0.40), 0.84)

        # Deep glossy pupil
        pupil = soft_ellipse(ix, iy + 0.005, 0.038, 0.048, edge=0.005) * iris
        blend_layer(pupil, (0.10, 0.05, 0.06), 0.95)

        # Upper iris dark ring rim
        iris_outer = soft_ellipse(ix, iy, 0.096, 0.118, edge=0.004) - soft_ellipse(ix, iy, 0.086, 0.108, edge=0.004)
        blend_layer(np.clip(iris_outer, 0.0, 1.0) * sclera, (0.16, 0.08, 0.08), 0.88)

        # Big sparkling dual anime catchlights!
        cl1 = soft_ellipse(ix - 0.032, iy + 0.046, 0.030, 0.035, edge=0.003)
        blend_layer(cl1, (1.0, 1.0, 1.0), 0.99)
        cl2 = soft_ellipse(ix + 0.032, iy - 0.038, 0.016, 0.017, edge=0.0025)
        blend_layer(cl2, (1.0, 0.99, 0.96), 0.95)
        cl3 = soft_ellipse(ix + 0.022, iy + 0.056, 0.010, 0.010, edge=0.002)
        blend_layer(cl3, (1.0, 1.0, 1.0), 0.86)

        # Thick lush curved upper anime eyelash arch
        dx_e = (u - ex) / 0.132
        arch_y = ey + 0.128 - 0.088 * (dx_e ** 2)
        in_x = np.clip(1.0 - np.abs(dx_e), 0.0, 1.0)
        lash_thick = 0.022 * (0.45 + 0.55 * in_x)
        lash = np.clip(1.0 - np.abs(v - arch_y) / (lash_thick + 1e-5), 0.0, 1.0) * np.clip(in_x * 6.0, 0.0, 1.0)
        blend_layer(lash, (0.15, 0.08, 0.08), 0.98)

        # Subtle delicate lower lash accent
        low_y = ey - 0.130 + 0.040 * (dx_e ** 2)
        low_lash = np.clip(1.0 - np.abs(v - low_y) / 0.0055, 0.0, 1.0) * np.clip((0.78 - np.abs(dx_e)) * 5.0, 0.0, 1.0)
        blend_layer(low_lash, (0.35, 0.21, 0.19), 0.55)

        # Soft expressive curved eyebrows cleanly above eyes
        bx = ex + side * 0.004
        by = ey + 0.185
        dx_b = (u - bx) / 0.086
        brow_y = by + 0.018 - 0.024 * (dx_b ** 2)
        brow_in = np.clip((1.0 - np.abs(dx_b)) * 5.0, 0.0, 1.0)
        brow = np.clip(1.0 - np.abs(v - brow_y) / 0.0085, 0.0, 1.0) * brow_in
        blend_layer(brow, (0.24, 0.14, 0.13), 0.92)

    # Tiny cute chibi nose dot
    nose = soft_ellipse(0.5, 0.405, 0.009, 0.007, edge=0.004)
    blend_layer(nose, (0.86, 0.64, 0.56), 0.60)

    # Joyful open anime chibi smile ("D" mouth shape)
    mx, my = 0.5, 0.312
    mw, mh = 0.086, 0.066
    dx_m = (u - mx) / mw
    top_lip_y = my + 0.014 - 0.016 * (dx_m ** 2)
    bot_lip_y = my - mh * np.sqrt(np.clip(1.0 - dx_m ** 2, 0.0, 1.0)) + 0.006
    in_mouth_x = (np.abs(dx_m) < 0.98).astype(np.float32)
    mouth_interior = in_mouth_x * np.clip((top_lip_y - v) / 0.005, 0.0, 1.0) * np.clip((v - bot_lip_y) / 0.005, 0.0, 1.0)
    blend_layer(mouth_interior, (0.86, 0.34, 0.44), 0.96)

    # Cute pink tongue highlight inside lower mouth
    tongue = soft_ellipse(mx, my - 0.044, 0.056, 0.030, edge=0.005) * mouth_interior
    blend_layer(tongue, (0.99, 0.62, 0.68), 0.94)

    # Crisp smile outline
    top_outline = np.clip(1.0 - np.abs(v - top_lip_y) / 0.0065, 0.0, 1.0) * np.clip((1.03 - np.abs(dx_m)) * 6.0, 0.0, 1.0)
    bot_outline = np.clip(1.0 - np.abs(v - bot_lip_y) / 0.0055, 0.0, 1.0) * np.clip((0.98 - np.abs(dx_m)) * 6.0, 0.0, 1.0)
    blend_layer(np.maximum(top_outline, bot_outline), (0.36, 0.16, 0.16), 0.95)

    bl_img = bpy.data.images.new(name=name, width=size, height=size, alpha=True)
    bl_img.pixels.foreach_set(img.ravel())
    bl_img.pack()
    return bl_img


def make_face_material(face_img):
    mat = bpy.data.materials.new(name="Mat_ChibiFace")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex_node = nt.nodes.new(type="ShaderNodeTexImage")
    tex_node.image = face_img
    tex_node.extension = "EXTEND"
    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.72
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.12
    return mat


def create_hair_strand_bm(length, width, thickness, bend_y=0.04, bend_x=0.0, flare_y=0.04, segs_l=10, segs_r=8):
    """Creates a smooth, plump, tapered anime hair lock growing downward along -Z with gentle curl."""
    bm = bmesh.new()
    rings = []
    for i in range(segs_l + 1):
        t = i / segs_l
        cz = -t * length
        cx = math.sin(t * math.pi * 0.85) * bend_x
        cy = math.sin(t * math.pi) * bend_y + (t ** 1.7) * flare_y
        # Plump in upper-mid section, sleek anime pointed tip
        taper = (1.0 - t) ** 0.55 * (0.75 + 0.40 * math.sin(t * math.pi))
        rx = max(0.004, width * 0.5 * taper)
        ry = max(0.003, thickness * 0.5 * taper)
        ring = []
        for j in range(segs_r):
            ang = (j / segs_r) * math.tau
            ring.append(bm.verts.new((cx + math.cos(ang) * rx, cy + math.sin(ang) * ry, cz)))
        rings.append(ring)
    for i in range(segs_l):
        ra, rb = rings[i], rings[i + 1]
        for j in range(segs_r):
            jn = (j + 1) % segs_r
            bm.faces.new((ra[j], rb[j], rb[jn], ra[jn]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    return bm


def bind_object_to_bone(obj, armature, bone_name: str):
    """Attaches a mesh object cleanly to an armature with 100% weight to a specific bone."""
    vg = obj.vertex_groups.new(name=bone_name)
    all_idx = [v.index for v in obj.data.vertices]
    if all_idx:
        vg.add(all_idx, 1.0, "REPLACE")
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = armature
    obj.parent = armature


def build_chibi_head(mat_face, mat_skin, head_center_z=0.89):
    """Builds a sculpted chibi head with distortion-free front UV mapping for the anime face."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=24, radius=0.232)

    # Sculpt soft adorable chibi cheeks and gentle chin taper (front = -Y in Blender)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Slightly fuller cheeks around lower sides
        cheek_factor = math.exp(-((z + 0.045) / 0.11) ** 2)
        x *= 1.04 + 0.05 * cheek_factor
        # Soft slightly flattened anime face front & gently tapered chin
        if y < 0:
            y *= 0.94
        if z < -0.10:
            chin_t = min(1.0, (-z - 0.10) / 0.14)
            x *= 1.0 - 0.16 * chin_t
            y *= 1.0 - 0.10 * chin_t
        v.co = Vector((x, y, z + head_center_z))

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for face in bm.faces:
        # Check if face is on front hemisphere (-Y)
        center = face.calc_center_median()
        for loop in face.loops:
            vx = loop.vert.co.x
            vy = loop.vert.co.y
            vz = loop.vert.co.z - head_center_z
            if center.y < -0.02:
                # Smooth planar-spherical projection onto front anime face texture
                u = 0.5 + (vx / 0.345)
                v = 0.50 + (vz / 0.355)
                loop[uv_layer].uv = (max(0.02, min(0.98, u)), max(0.02, min(0.98, v)))
            else:
                # Sample clean skin tone near corner for back/sides of head
                loop[uv_layer].uv = (0.04, 0.96)

    head_obj = add_mesh_object("ChibiHead", bm, material=mat_face)

    # Cute tiny ears peeking at sides
    for side in (-1, 1):
        ebm = bm_sphere(radius=0.036, segs=12, rings=10, scale=(0.62, 0.85, 1.05), loc=(side * 0.235, 0.01, head_center_z - 0.02))
        add_mesh_object(f"ChibiEar_{'L' if side < 0 else 'R'}", ebm, material=mat_skin)
    return head_obj


def build_chibi_character(output_path: str):
    clear_scene()

    # Materials
    face_img = paint_anime_face_image()
    mat_face = make_face_material(face_img)
    mat_skin = make_material("Mat_ChibiSkin", "#ffe3d0", roughness=0.72)
    mat_hair = make_material("Mat_ChibiHair", "#3a2522", roughness=0.58)
    mat_ribbon = make_material("Mat_ChibiRibbon", "#c92b42", roughness=0.55)
    mat_dress = make_material("Mat_ChibiDress", "#a8283a", roughness=0.68)
    mat_white = make_material("Mat_ChibiWhite", "#fffaf5", roughness=0.75)
    mat_shoe = make_material("Mat_ChibiShoe", "#2b2124", roughness=0.42)
    mat_button = make_material("Mat_ChibiButton", "#fff7e8", roughness=0.45)

    # --- Build Armature (16 clean bones) ---
    arm_data = bpy.data.armatures.new("ChibiRigData")
    arm_obj = bpy.data.objects.new("ChibiRig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    def add_bone(name, head, tail, parent=None):
        b = arm_data.edit_bones.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent is not None:
            b.parent = parent
        return b

    b_root = add_bone("Root", (0, 0, 0.0), (0, 0, 0.14))
    b_hips = add_bone("Hips", (0, 0, 0.36), (0, 0, 0.46), b_root)
    b_spine = add_bone("Spine", (0, 0, 0.46), (0, 0, 0.64), b_hips)
    b_head = add_bone("Head", (0, 0, 0.65), (0, 0, 1.08), b_spine)
    b_hair_back = add_bone("HairBack", (0, 0.14, 0.90), (0, 0.22, 0.56), b_head)
    b_hair_ribbon = add_bone("HairRibbon", (0.14, 0.14, 1.03), (0.24, 0.22, 0.90), b_head)

    b_arm_l = add_bone("ArmL", (-0.135, 0.0, 0.60), (-0.21, -0.02, 0.42), b_spine)
    b_arm_r = add_bone("ArmR", (0.135, 0.0, 0.60), (0.21, -0.02, 0.42), b_spine)

    b_leg_l = add_bone("LegL", (-0.068, 0.0, 0.34), (-0.068, 0.0, 0.08), b_hips)
    b_leg_r = add_bone("LegR", (0.068, 0.0, 0.34), (0.068, 0.0, 0.08), b_hips)

    bpy.ops.object.mode_set(mode="OBJECT")

    # --- Build Geometry Parts & Bind to Bones ---
    # 1. Head & Ears
    head_z = 0.895
    head_obj = build_chibi_head(mat_face, mat_skin, head_center_z=head_z)
    bind_object_to_bone(head_obj, arm_obj, "Head")
    for ename in ("ChibiEar_L", "ChibiEar_R"):
        bind_object_to_bone(bpy.data.objects[ename], arm_obj, "Head")

    # 2. Neck
    neck_bm = bm_cylinder(0.044, 0.048, 0.09, segs=14, loc=(0, 0.005, 0.655))
    bind_object_to_bone(add_mesh_object("ChibiNeck", neck_bm, mat_skin), arm_obj, "Spine")

    # 3. Torso & Collared Crimson A-Line Dress
    # Flared skirt with gentle pleated scallop wave
    skirt_bm = bmesh.new()
    segs_s, rings_s = 28, 8
    skirt_rings = []
    for r in range(rings_s + 1):
        t = r / rings_s
        z = 0.255 + t * 0.255
        rad = 0.235 * (1.0 - t) + 0.112 * t
        ring = []
        for s in range(segs_s):
            ang = (s / segs_s) * math.tau
            pleat = math.sin(ang * 10.0) * 0.011 * (1.0 - t)
            rr = rad + pleat
            ring.append(skirt_bm.verts.new((math.cos(ang) * rr, math.sin(ang) * rr, z)))
        skirt_rings.append(ring)
    for r in range(rings_s):
        ra, rb = skirt_rings[r], skirt_rings[r + 1]
        for s in range(segs_s):
            sn = (s + 1) % segs_s
            skirt_bm.faces.new((ra[s], ra[sn], rb[sn], rb[s]))
    # Close top and bottom hem cleanly
    skirt_bm.faces.new(list(reversed(skirt_rings[0])))
    skirt_bm.faces.new(skirt_rings[-1])
    bind_object_to_bone(add_mesh_object("ChibiSkirt", skirt_bm, mat_dress), arm_obj, "Hips")

    # Crisp white petticoat hem trim peeking subtly below crimson dress
    hem_bm = bm_torus(0.228, 0.010, major_segs=28, minor_segs=8, loc=(0, 0, 0.254))
    bind_object_to_bone(add_mesh_object("ChibiSkirtHem", hem_bm, mat_white), arm_obj, "Hips")

    # Fitted dress bodice
    bodice_bm = bm_cylinder(0.116, 0.104, 0.165, segs=20, loc=(0, 0, 0.57))
    bind_object_to_bone(add_mesh_object("ChibiBodice", bodice_bm, mat_dress), arm_obj, "Spine")

    # White Peter-Pan collar petals (left & right rounded flaps on front/sides)
    for side in (-1, 1):
        col_bm = bm_sphere(
            radius=0.064,
            segs=14,
            rings=10,
            scale=(1.05, 0.92, 0.26),
            loc=(side * 0.048, -0.056, 0.642),
            rot=(0.25, side * -0.18, side * 0.35),
        )
        bind_object_to_bone(add_mesh_object(f"ChibiCollar_{'L' if side < 0 else 'R'}", col_bm, mat_white), arm_obj, "Spine")
    col_back_bm = bm_torus(0.072, 0.014, major_segs=18, minor_segs=8, loc=(0, 0.01, 0.646))
    bind_object_to_bone(add_mesh_object("ChibiCollarBack", col_back_bm, mat_white), arm_obj, "Spine")

    # Tiny pearly white front buttons
    for idx, bz in enumerate((0.592, 0.542)):
        btn_bm = bm_sphere(radius=0.012, segs=10, rings=8, scale=(1.0, 0.55, 1.0), loc=(0, -0.112, bz))
        bind_object_to_bone(add_mesh_object(f"ChibiButton_{idx}", btn_bm, mat_button), arm_obj, "Spine")

    # 4. Arms (puffed crimson sleeve + cute chibi forearm + rounded chibi hand)
    for side, bname in ((-1, "ArmL"), (1, "ArmR")):
        # Puffed short sleeve
        slv = bm_sphere(radius=0.058, segs=14, rings=10, scale=(1.05, 1.0, 1.12), loc=(side * 0.138, 0.0, 0.592))
        bind_object_to_bone(add_mesh_object(f"Sleeve_{bname}", slv, mat_dress), arm_obj, bname)
        cuff = bm_torus(0.044, 0.008, major_segs=14, minor_segs=6, loc=(side * 0.154, -0.004, 0.538), rot=(0, side * 0.32, 0))
        bind_object_to_bone(add_mesh_object(f"SleeveCuff_{bname}", cuff, mat_white), arm_obj, bname)
        # Forearm
        arm_bm = bm_capsule(radius=0.032, length=0.14, segs=12, rings=6, loc=(side * 0.175, -0.012, 0.462), rot=(0.08, side * 0.28, 0))
        bind_object_to_bone(add_mesh_object(f"Forearm_{bname}", arm_bm, mat_skin), arm_obj, bname)
        # Cute rounded chibi palm
        hand_bm = bm_sphere(radius=0.036, segs=12, rings=10, scale=(0.95, 0.85, 1.05), loc=(side * 0.198, -0.022, 0.378))
        bind_object_to_bone(add_mesh_object(f"Hand_{bname}", hand_bm, mat_skin), arm_obj, bname)

    # 5. Legs, White Socks & Glossy Mary Jane Shoes (resting cleanly at Z = 0.0)
    for side, bname in ((-1, "LegL"), (1, "LegR")):
        lx = side * 0.068
        thigh = bm_cylinder(0.042, 0.048, 0.14, segs=14, loc=(lx, 0.0, 0.26))
        bind_object_to_bone(add_mesh_object(f"Thigh_{bname}", thigh, mat_skin), arm_obj, bname)
        sock = bm_cylinder(0.038, 0.042, 0.135, segs=14, loc=(lx, 0.0, 0.125))
        bind_object_to_bone(add_mesh_object(f"Sock_{bname}", sock, mat_white), arm_obj, bname)
        sock_rim = bm_torus(0.042, 0.007, major_segs=14, minor_segs=6, loc=(lx, 0.0, 0.192))
        bind_object_to_bone(add_mesh_object(f"SockRim_{bname}", sock_rim, mat_white), arm_obj, bname)
        # Rounded Mary Jane shoe resting at z = 0.0
        shoe = bm_sphere(radius=0.056, segs=14, rings=10, scale=(0.86, 1.38, 0.62), loc=(lx, -0.024, 0.035))
        bind_object_to_bone(add_mesh_object(f"Shoe_{bname}", shoe, mat_shoe), arm_obj, bname)
        strap = bm_torus(0.043, 0.006, major_segs=14, minor_segs=6, loc=(lx, -0.015, 0.058), rot=(0.25, 0, 0))
        bind_object_to_bone(add_mesh_object(f"ShoeStrap_{bname}", strap, mat_shoe), arm_obj, bname)

    # 6. Hair Crown, Wispy Forehead Bangs, Side Locks (bound to Head)
    crown_bm = bm_sphere(
        radius=0.252,
        segs=26,
        rings=18,
        scale=(1.04, 1.03, 0.98),
        loc=(0, 0.022, head_z + 0.032),
    )
    # Trim lower-front region of crown so face stays completely clear
    for v in crown_bm.verts:
        if v.co.y < -0.06 and v.co.z < head_z + 0.09:
            v.co.y = -0.06 + (v.co.y + 0.06) * 0.15
            v.co.z = max(v.co.z, head_z + 0.04)
    bind_object_to_bone(add_mesh_object("HairCrown", crown_bm, mat_hair), arm_obj, "Head")

    # Wispy anime forehead bangs (lifted higher so big sparkling eyes & brows shine clearly!)
    bang_specs = [
        (-0.160, -0.178, 0.135, 0.088, 0.042, -0.18),
        (-0.100, -0.214, 0.120, 0.082, 0.042, -0.08),
        (-0.042, -0.230, 0.112, 0.072, 0.038, -0.03),
        (0.020, -0.232, 0.108, 0.070, 0.038, 0.03),
        (0.082, -0.218, 0.120, 0.082, 0.042, 0.09),
        (0.150, -0.184, 0.135, 0.088, 0.042, 0.18),
    ]
    for idx, (bx, by, blen, bwid, bthk, brot) in enumerate(bang_specs):
        b_bm = create_hair_strand_bm(blen, bwid, bthk, bend_y=-0.038, bend_x=brot * 0.06, flare_y=-0.015, segs_l=8, segs_r=6)
        bmesh.ops.transform(
            b_bm,
            matrix=Matrix.Translation(Vector((bx, by, head_z + 0.232))) @ Euler((0.20, 0.0, brot), "XYZ").to_matrix().to_4x4(),
            verts=b_bm.verts,
        )
        bind_object_to_bone(add_mesh_object(f"HairBang_{idx}", b_bm, mat_hair), arm_obj, "Head")

    # Face-framing shoulder-length side locks
    for side in (-1, 1):
        sl_bm = create_hair_strand_bm(0.42, 0.115, 0.068, bend_y=-0.015, bend_x=side * 0.045, flare_y=0.025, segs_l=10, segs_r=8)
        bmesh.ops.transform(
            sl_bm,
            matrix=Matrix.Translation(Vector((side * 0.215, -0.065, head_z + 0.085)))
            @ Euler((0.0, 0.0, side * -0.12), "XYZ").to_matrix().to_4x4(),
            verts=sl_bm.verts,
        )
        bind_object_to_bone(add_mesh_object(f"HairSideFront_{'L' if side < 0 else 'R'}", sl_bm, mat_hair), arm_obj, "Head")

        sl2_bm = create_hair_strand_bm(0.44, 0.135, 0.075, bend_y=0.02, bend_x=side * 0.05, flare_y=0.055, segs_l=10, segs_r=8)
        bmesh.ops.transform(
            sl2_bm,
            matrix=Matrix.Translation(Vector((side * 0.215, 0.055, head_z + 0.085))),
            verts=sl2_bm.verts,
        )
        bind_object_to_bone(add_mesh_object(f"HairSideMid_{'L' if side < 0 else 'R'}", sl2_bm, mat_hair), arm_obj, "HairBack")

    # 7. Layered Shoulder-Length Back Hair Curtain (bound to HairBack for lively bounce)
    back_angles = [-0.95, -0.58, -0.20, 0.20, 0.58, 0.95]
    for idx, ang in enumerate(back_angles):
        rad = 0.205
        bx = math.sin(ang) * rad
        by = math.cos(ang) * rad + 0.02
        length = 0.46 - abs(ang) * 0.035
        bh_bm = create_hair_strand_bm(length, 0.155, 0.082, bend_y=0.032, bend_x=math.sin(ang) * 0.04, flare_y=0.075, segs_l=10, segs_r=8)
        bmesh.ops.transform(
            bh_bm,
            matrix=Matrix.Translation(Vector((bx, by, head_z + 0.085)))
            @ Euler((0.0, 0.0, -ang * 0.55), "XYZ").to_matrix().to_4x4(),
            verts=bh_bm.verts,
        )
        bind_object_to_bone(add_mesh_object(f"HairBackLock_{idx}", bh_bm, mat_hair), arm_obj, "HairBack")

    # 8. Cute Crimson-Red Hair Ribbon Bow (personal homage to khanhly.png, bound to HairRibbon)
    rib_center = Vector((0.155, 0.145, head_z + 0.135))
    rib_rot = Euler((0.25, 0.28, -0.68), "XYZ").to_matrix().to_4x4()

    knot_bm = bm_sphere(radius=0.028, segs=12, rings=10, scale=(1.0, 0.85, 0.9))
    bmesh.ops.transform(knot_bm, matrix=Matrix.Translation(rib_center) @ rib_rot, verts=knot_bm.verts)
    bind_object_to_bone(add_mesh_object("HairRibbonKnot", knot_bm, mat_ribbon), arm_obj, "HairRibbon")

    for side in (-1, 1):
        loop_bm = bm_sphere(radius=0.056, segs=14, rings=10, scale=(1.32, 0.42, 0.78), loc=(side * 0.062, 0.0, 0.012), rot=(0, side * 0.22, 0))
        bmesh.ops.transform(loop_bm, matrix=Matrix.Translation(rib_center) @ rib_rot, verts=loop_bm.verts)
        bind_object_to_bone(add_mesh_object(f"HairRibbonLoop_{'L' if side < 0 else 'R'}", loop_bm, mat_ribbon), arm_obj, "HairRibbon")

        tail_bm = create_hair_strand_bm(0.18, 0.044, 0.014, bend_y=0.018, bend_x=side * 0.032, flare_y=0.02, segs_l=8, segs_r=6)
        bmesh.ops.transform(
            tail_bm,
            matrix=Matrix.Translation(rib_center) @ rib_rot @ Matrix.Translation(Vector((side * 0.022, 0.0, -0.012))),
            verts=tail_bm.verts,
        )
        bind_object_to_bone(add_mesh_object(f"HairRibbonTail_{'L' if side < 0 else 'R'}", tail_bm, mat_ribbon), arm_obj, "HairRibbon")

    # Join all chibi body/hair/outfit meshes into ONE multi-material SkinnedMesh for ultra-low draw calls!
    all_parts = [o for o in list(bpy.context.scene.collection.objects) if o.type == "MESH"]
    # Ensure every mesh has a matching UVMap layer before joining so ChibiHead UVs stay intact
    for o in all_parts:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
    # Remove duplicate armature modifiers before joining, then re-attach one clean modifier
    for o in all_parts:
        o.modifiers.clear()
        o.parent = None
    chibi_mesh = join_meshes(all_parts, "ChibiCharacterMesh")
    arm_mod = chibi_mesh.modifiers.new(name="Armature", type="ARMATURE")
    arm_mod.object = arm_obj
    chibi_mesh.parent = arm_obj

    # --- Author 4 Smooth Keyframed NLA Actions: Idle, Walk, Jump, Celebrate ---
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    arm_obj.animation_data_create()
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

    def key_all(frame: int):
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="location", frame=frame)
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)

    def finish_action(action_name: str, frame_end: int):
        action = arm_obj.animation_data.action
        action.name = action_name
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = action_name
        strip = track.strips.new(action_name, 1, action)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end
        arm_obj.animation_data.action = None

    pb = arm_obj.pose.bones

    # 1) IDLE (48 frames @ 24fps = 2.0s smooth loop)
    reset_pose()
    act_idle = bpy.data.actions.new(name="Idle")
    arm_obj.animation_data.action = act_idle
    for f, t in ((1, 0.0), (13, 0.25), (25, 0.5), (37, 0.75), (49, 1.0)):
        ang = t * math.tau
        pb["Hips"].location = (0, 0, math.sin(ang) * 0.014)
        pb["Spine"].rotation_euler = (math.sin(ang) * 0.025, math.cos(ang) * 0.02, 0)
        pb["Head"].rotation_euler = (math.sin(ang - 0.5) * 0.03, math.sin(ang) * 0.035, 0)
        pb["ArmL"].rotation_euler = (math.sin(ang) * 0.04, 0.06, 0)
        pb["ArmR"].rotation_euler = (-math.sin(ang) * 0.04, -0.06, 0)
        pb["HairBack"].rotation_euler = (0.04 + math.sin(ang - 0.8) * 0.045, 0, 0)
        pb["HairRibbon"].rotation_euler = (math.sin(ang - 0.4) * 0.08, 0, math.cos(ang) * 0.05)
        key_all(f)
    finish_action("Idle", 49)

    # 2) WALK (24 frames @ 24fps = 1.0s bouncy chibi stride)
    reset_pose()
    act_walk = bpy.data.actions.new(name="Walk")
    arm_obj.animation_data.action = act_walk
    for f, t in ((1, 0.0), (7, 0.25), (13, 0.5), (19, 0.75), (25, 1.0)):
        ang = t * math.tau
        swing = math.sin(ang)
        bounce = abs(math.cos(ang))
        pb["Hips"].location = (0, 0, bounce * 0.042)
        pb["Hips"].rotation_euler = (0.05, 0, swing * 0.08)
        pb["Spine"].rotation_euler = (0.06, -swing * 0.05, -swing * 0.06)
        pb["Head"].rotation_euler = (-0.04, swing * 0.04, 0)
        pb["LegL"].rotation_euler = (swing * 0.62, 0, 0)
        pb["LegR"].rotation_euler = (-swing * 0.62, 0, 0)
        pb["ArmL"].rotation_euler = (-swing * 0.52, 0.10, 0)
        pb["ArmR"].rotation_euler = (swing * 0.52, -0.10, 0)
        pb["HairBack"].rotation_euler = (0.14 + bounce * 0.09, 0, swing * 0.06)
        pb["HairRibbon"].rotation_euler = (0.10 + bounce * 0.12, 0, -swing * 0.09)
        key_all(f)
    finish_action("Walk", 25)

    # 3) JUMP (24 frames playful mid-air pose)
    reset_pose()
    act_jump = bpy.data.actions.new(name="Jump")
    arm_obj.animation_data.action = act_jump
    for f, lift in ((1, 0.0), (8, 1.0), (16, 0.85), (25, 0.0)):
        pb["Hips"].location = (0, 0, 0.025 * lift)
        pb["Spine"].rotation_euler = (-0.08 * lift, 0, 0)
        pb["Head"].rotation_euler = (-0.08 * lift, 0.04 * lift, 0)
        pb["LegL"].rotation_euler = (-0.42 * lift, 0, 0.08 * lift)
        pb["LegR"].rotation_euler = (0.34 * lift, 0, -0.08 * lift)
        pb["ArmL"].rotation_euler = (-0.82 * lift, -0.42 * lift, 0)
        pb["ArmR"].rotation_euler = (-0.82 * lift, 0.42 * lift, 0)
        pb["HairBack"].rotation_euler = (0.28 * lift, 0, 0)
        pb["HairRibbon"].rotation_euler = (0.32 * lift, 0, 0.12 * lift)
        key_all(f)
    finish_action("Jump", 25)

    # 4) CELEBRATE (32 frames joyful hands-clasped bounce matching reference image #2!)
    reset_pose()
    act_cel = bpy.data.actions.new(name="Celebrate")
    arm_obj.animation_data.action = act_cel
    for f, t in ((1, 0.0), (9, 0.25), (17, 0.5), (25, 0.75), (33, 1.0)):
        ang = t * math.tau
        hop = abs(math.sin(ang))
        sway = math.sin(ang)
        pb["Hips"].location = (0, 0, hop * 0.055)
        pb["Spine"].rotation_euler = (-0.05 + hop * 0.04, sway * 0.06, 0)
        pb["Head"].rotation_euler = (-0.08, -sway * 0.10, sway * 0.04)
        # Hands clasped cheerfully at chest!
        pb["ArmL"].rotation_euler = (-0.98 - hop * 0.12, 0.42, 0.55)
        pb["ArmR"].rotation_euler = (-0.98 - hop * 0.12, -0.42, -0.55)
        pb["LegL"].rotation_euler = (-hop * 0.12, 0, 0)
        pb["LegR"].rotation_euler = (-hop * 0.12, 0, 0)
        pb["HairBack"].rotation_euler = (0.12 + hop * 0.14, 0, -sway * 0.06)
        pb["HairRibbon"].rotation_euler = (0.16 + hop * 0.18, 0, sway * 0.12)
        key_all(f)
    finish_action("Celebrate", 33)

    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.context.scene.render.fps = 24
    export_glb(output_path, export_animations=True, apply_modifiers=False)


if __name__ == "__main__":
    out = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "chibi-khanhly.glb"))
    build_chibi_character(out)
