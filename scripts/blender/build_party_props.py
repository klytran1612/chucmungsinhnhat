import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from common import (
    clear_scene,
    make_material,
    add_mesh_object,
    join_meshes,
    bake_materials_to_vertex_colors,
    make_empty,
    bm_sphere,
    bm_cylinder,
    bm_box,
    bm_torus,
    export_glb,
)


def make_star_bm(outer_r=0.078, inner_r=0.036, thickness=0.022, loc=(0, 0, 0)):
    """Builds a cute puffy 5-point golden star topper mesh (NO '16' age number)."""
    bm = bmesh.new()
    front_c = bm.verts.new((0, -thickness, 0))
    back_c = bm.verts.new((0, thickness, 0))
    rim = []
    for i in range(10):
        ang = math.pi * 0.5 + (i / 10.0) * math.tau
        r = outer_r if i % 2 == 0 else inner_r
        rim.append(bm.verts.new((math.cos(ang) * r, 0.0, math.sin(ang) * r)))
    for i in range(10):
        jn = (i + 1) % 10
        bm.faces.new((front_c, rim[i], rim[jn]))
        bm.faces.new((back_c, rim[jn], rim[i]))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(loc)), verts=bm.verts)
    return bm


def build_gift_box(name, parent, loc, size, rot_z, box_mat, rib_mat):
    sx, sy, sz = size
    g = make_empty(name, location=loc, rotation=(0, 0, rot_z), parent=parent)
    body = bm_box(sx, sy, sz, loc=(0, 0, sz * 0.5), bevel_width=0.015)
    add_mesh_object(f"{name}_Body", body, box_mat, parent=g)
    lid = bm_box(sx + 0.03, sy + 0.03, 0.065, loc=(0, 0, sz - 0.018), bevel_width=0.012)
    add_mesh_object(f"{name}_Lid", lid, box_mat, parent=g)
    # Crossed ribbons
    rw = min(sx, sy) * 0.19
    r1 = bm_box(rw, sy + 0.042, sz + 0.032, loc=(0, 0, sz * 0.5 + 0.005))
    r2 = bm_box(sx + 0.042, rw, sz + 0.032, loc=(0, 0, sz * 0.5 + 0.005))
    add_mesh_object(f"{name}_Rib1", r1, rib_mat, parent=g)
    add_mesh_object(f"{name}_Rib2", r2, rib_mat, parent=g)
    # Puffy top bow
    for side in (-1, 1):
        loop = bm_sphere(
            radius=rw * 0.85,
            segs=10,
            rings=8,
            scale=(1.35, 0.65, 0.82),
            loc=(side * rw * 0.85, 0, sz + 0.055),
            rot=(0, side * 0.25, 0),
        )
        add_mesh_object(f"{name}_Bow_{side}", loop, rib_mat, parent=g)
    knot = bm_sphere(radius=rw * 0.48, segs=10, rings=8, loc=(0, 0, sz + 0.048))
    add_mesh_object(f"{name}_Knot", knot, rib_mat, parent=g)


def build_party_props(output_path: str):
    clear_scene()

    # Materials
    mat_wood = make_material("Mat_WoodMid", "#a97449", roughness=0.76)
    mat_wood_dark = make_material("Mat_WoodDark", "#7d5232", roughness=0.78)
    mat_cloth = make_material("Mat_TableCloth", "#fffbf4", roughness=0.82)
    mat_cake_base = make_material("Mat_CakeCream", "#fff6e8", roughness=0.72)
    mat_cake_drip = make_material("Mat_CakePinkDrip", "#f4a3b8", roughness=0.58)
    mat_gold = make_material("Mat_GoldStar", "#f5c452", roughness=0.35, metallic=0.45)
    mat_berry = make_material("Mat_Strawberry", "#e85468", roughness=0.52)
    mat_ceramic = make_material("Mat_Ceramic", "#ffffff", roughness=0.36)
    mat_cup_mint = make_material("Mat_IcingMint", "#a7e8d0", roughness=0.62)
    mat_cup_yel = make_material("Mat_IcingLemon", "#fde39c", roughness=0.62)
    mat_cup_pink = make_material("Mat_IcingPink", "#f7b2c6", roughness=0.62)
    mat_cup_base = make_material("Mat_CupcakeBase", "#e2b07e", roughness=0.78)
    mat_glass = make_material("Mat_PastelGlass", "#cdeeff", roughness=0.22)
    mat_easel_back = make_material("Mat_EaselBacking", "#f8f0e2", roughness=0.80)

    # Candle colors (9 pastel candles — zero '16' number!)
    candle_mats = [
        make_material("Mat_CandlePink", "#ff9ebb", roughness=0.55),
        make_material("Mat_CandleBlue", "#8fd3fa", roughness=0.55),
        make_material("Mat_CandleYellow", "#ffe388", roughness=0.55),
        make_material("Mat_CandleLav", "#cdb2ff", roughness=0.55),
        make_material("Mat_CandleMint", "#96ebc5", roughness=0.55),
    ]

    # Gift palette
    gift_mats = {
        "pink": make_material("Mat_GiftPink", "#f49cb2", roughness=0.68),
        "blue": make_material("Mat_GiftBlue", "#8fc5ec", roughness=0.68),
        "yellow": make_material("Mat_GiftYellow", "#f7d98a", roughness=0.68),
        "mint": make_material("Mat_GiftMint", "#9de0be", roughness=0.68),
        "coral": make_material("Mat_GiftCoral", "#f29a82", roughness=0.68),
        "cream": make_material("Mat_GiftCream", "#fbead2", roughness=0.68),
        "ribRed": make_material("Mat_GiftRibRed", "#d94b64", roughness=0.55),
        "ribGold": make_material("Mat_GiftRibGold", "#f0b84b", roughness=0.50),
        "ribBlue": make_material("Mat_GiftRibBlue", "#5c9ed6", roughness=0.55),
        "ribPink": make_material("Mat_GiftRibPink", "#eb7998", roughness=0.55),
    }

    # =========================================================================
    # 1. BIRTHDAY TABLE (centered at origin, positioned in R3F at WORLD_LAYOUT.tablePos)
    # =========================================================================
    table_root = make_empty("BirthdayTable", location=(0, 0, 0))
    table_w, table_d, table_h = 2.02, 0.96, 0.72

    # 4 sturdy warm wooden legs
    for sx in (-1, 1):
        for sy in (-1, 1):
            leg = bm_cylinder(0.036, 0.044, table_h - 0.04, segs=12, loc=(sx * 0.86, sy * 0.36, (table_h - 0.04) * 0.5))
            add_mesh_object(f"TableLeg_{sx}_{sy}", leg, mat_wood_dark, parent=table_root)

    # Draped white tablecloth (sculpted smoothly over table top & pleated overhangs)
    cloth_top = bm_box(table_w + 0.06, table_d + 0.06, 0.055, loc=(0, 0, table_h - 0.015), bevel_width=0.022)
    add_mesh_object("TableClothTop", cloth_top, mat_cloth, parent=table_root)

    # Draped cloth skirts with soft subtle waves
    def add_cloth_skirt(name, width, depth, z_top, drop_h, x_off, y_off, along_x=True):
        bm = bmesh.new()
        segs = 18
        rows = 4
        grid = []
        for r in range(rows + 1):
            v = r / rows
            z = z_top - v * drop_h
            row = []
            for s in range(segs + 1):
                u = s / segs - 0.5
                wave = math.sin(u * math.tau * 3.0) * 0.022 * v
                if along_x:
                    x = x_off + u * width
                    y = y_off + (wave if y_off < 0 else -wave)
                else:
                    y = y_off + u * depth
                    x = x_off + (wave if x_off < 0 else -wave)
                row.append(bm.verts.new((x, y, z)))
            grid.append(row)
        for r in range(rows):
            for s in range(segs):
                a, b = grid[r][s], grid[r][s + 1]
                c, d = grid[r + 1][s + 1], grid[r + 1][s]
                bm.faces.new((a, b, c, d))
        bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.014)
        add_mesh_object(name, bm, mat_cloth, parent=table_root)

    add_cloth_skirt("ClothFront", table_w + 0.05, 0, table_h - 0.01, 0.44, 0, -(table_d * 0.5 + 0.025), along_x=True)
    add_cloth_skirt("ClothBack", table_w + 0.05, 0, table_h - 0.01, 0.44, 0, (table_d * 0.5 + 0.025), along_x=True)
    add_cloth_skirt("ClothLeft", 0, table_d + 0.05, table_h - 0.01, 0.44, -(table_w * 0.5 + 0.025), 0, along_x=False)
    add_cloth_skirt("ClothRight", 0, table_d + 0.05, table_h - 0.01, 0.44, (table_w * 0.5 + 0.025), 0, along_x=False)

    # =========================================================================
    # 2. BIRTHDAY CAKE (2-tier pastel cake + star topper + 9 pastel candles & CandleTip_* anchors)
    # =========================================================================
    cake_root = make_empty("BirthdayCake", location=(0, 0, table_h + 0.01))

    # Scalloped ceramic cake stand
    stand_base = bm_cylinder(0.14, 0.075, 0.055, segs=20, loc=(0, 0, 0.028))
    add_mesh_object("CakeStandBase", stand_base, mat_ceramic, parent=cake_root)
    stand_plate = bm_cylinder(0.30, 0.315, 0.024, segs=28, loc=(0, 0, 0.068))
    add_mesh_object("CakeStandPlate", stand_plate, mat_ceramic, parent=cake_root)

    # Tier 1 (bottom)
    t1_z = 0.08
    t1_h = 0.165
    t1_r = 0.255
    add_mesh_object("CakeTier1", bm_cylinder(t1_r, t1_r, t1_h, segs=28, loc=(0, 0, t1_z + t1_h * 0.5)), mat_cake_base, parent=cake_root)
    add_mesh_object("CakeTier1Frosting", bm_cylinder(t1_r + 0.008, t1_r + 0.008, 0.032, segs=28, loc=(0, 0, t1_z + t1_h - 0.006)), mat_cake_drip, parent=cake_root)
    add_mesh_object("CakeTier1Piping", bm_torus(t1_r + 0.004, 0.014, major_segs=28, minor_segs=8, loc=(0, 0, t1_z + 0.012)), mat_cake_drip, parent=cake_root)

    # Cute pink frosting drips around Tier 1
    for i in range(14):
        ang = (i / 14.0) * math.tau
        drip_len = 0.042 + (i % 3) * 0.018
        dx = math.cos(ang) * (t1_r + 0.007)
        dy = math.sin(ang) * (t1_r + 0.007)
        drip = bm_sphere(radius=0.016, segs=8, rings=6, scale=(1.0, 1.0, drip_len / 0.026), loc=(dx, dy, t1_z + t1_h - 0.016 - drip_len * 0.4))
        add_mesh_object(f"CakeDrip1_{i}", drip, mat_cake_drip, parent=cake_root)

    # Tier 2 (top)
    t2_z = t1_z + t1_h + 0.006
    t2_h = 0.145
    t2_r = 0.172
    add_mesh_object("CakeTier2", bm_cylinder(t2_r, t2_r, t2_h, segs=24, loc=(0, 0, t2_z + t2_h * 0.5)), mat_cake_base, parent=cake_root)
    add_mesh_object("CakeTier2Frosting", bm_cylinder(t2_r + 0.008, t2_r + 0.008, 0.028, segs=24, loc=(0, 0, t2_z + t2_h - 0.005)), mat_cake_drip, parent=cake_root)
    add_mesh_object("CakeTier2Piping", bm_torus(t2_r + 0.004, 0.012, major_segs=24, minor_segs=8, loc=(0, 0, t2_z + 0.010)), mat_cake_drip, parent=cake_root)

    # Cute strawberries perched around Tier 1 rim
    for i in range(8):
        ang = (i / 8.0) * math.tau + 0.22
        sx = math.cos(ang) * 0.215
        sy = math.sin(ang) * 0.215
        berry = bm_sphere(radius=0.022, segs=10, rings=8, scale=(1.0, 1.0, 1.2), loc=(sx, sy, t2_z + 0.018))
        add_mesh_object(f"CakeBerry_{i}", berry, mat_berry, parent=cake_root)

    # Cute Golden Star Topper (replaces old '16' completely!)
    top_z = t2_z + t2_h + 0.008
    add_mesh_object("CakeStarStick", bm_cylinder(0.004, 0.004, 0.13, segs=8, loc=(0, 0, top_z + 0.065)), mat_gold, parent=cake_root)
    add_mesh_object("CakeStarTopper", make_star_bm(outer_r=0.072, inner_r=0.034, thickness=0.018, loc=(0, 0, top_z + 0.155)), mat_gold, parent=cake_root)

    # 9 Pastel Birthday Candles + exact Empty anchors CandleTip_0..CandleTip_8
    candle_spots = []
    # 4 candles on upper tier
    for i in range(4):
        ang = (i / 4.0) * math.tau + 0.45
        candle_spots.append((math.cos(ang) * 0.105, math.sin(ang) * 0.105, top_z, 0.115))
    # 5 candles around lower tier outer shelf
    for i in range(5):
        ang = (i / 5.0) * math.tau + 0.15
        candle_spots.append((math.cos(ang) * 0.212, math.sin(ang) * 0.212, t2_z + 0.004, 0.110))

    for idx, (cx, cy, cz, ch) in enumerate(candle_spots):
        cmat = candle_mats[idx % len(candle_mats)]
        c_bm = bm_cylinder(0.011, 0.010, ch, segs=10, loc=(cx, cy, cz + ch * 0.5))
        add_mesh_object(f"CandleBody_{idx}", c_bm, cmat, parent=cake_root)
        # Tiny dark wick tip
        w_bm = bm_cylinder(0.002, 0.002, 0.016, segs=6, loc=(cx, cy, cz + ch + 0.008))
        add_mesh_object(f"CandleWick_{idx}", w_bm, mat_wood_dark, parent=cake_root)
        # Exact empty anchor for R3F animated flame & smoke wisps
        make_empty(f"CandleTip_{idx}", location=(cx, cy, cz + ch + 0.022), parent=cake_root)

    # =========================================================================
    # 3. TABLE TREATS (Cupcake plates, macaron dishes & pastel drinks flanking cake)
    # =========================================================================
    treats_root = make_empty("TableTreats", location=(0, 0, table_h + 0.01))
    icing_cycle = [mat_cup_pink, mat_cup_mint, mat_cup_yel]

    # Left & Right cupcake platters
    for p_idx, (px, py) in enumerate(((-0.62, -0.06), (-0.42, 0.18), (0.45, 0.14))):
        plate = bm_cylinder(0.155, 0.165, 0.016, segs=18, loc=(px, py, 0.008))
        add_mesh_object(f"TreatPlate_{p_idx}", plate, mat_ceramic, parent=treats_root)
        for k in range(3):
            a = (k / 3.0) * math.tau + p_idx * 0.7
            ux = px + math.cos(a) * 0.068
            uy = py + math.sin(a) * 0.068
            cup = bm_cylinder(0.026, 0.036, 0.044, segs=10, loc=(ux, uy, 0.038))
            add_mesh_object(f"CupBase_{p_idx}_{k}", cup, mat_cup_base, parent=treats_root)
            swirl = bm_sphere(radius=0.038, segs=12, rings=8, scale=(1.0, 1.0, 0.85), loc=(ux, uy, 0.072))
            add_mesh_object(f"CupSwirl_{p_idx}_{k}", swirl, icing_cycle[(p_idx + k) % 3], parent=treats_root)
            top_b = bm_sphere(radius=0.011, segs=8, rings=6, loc=(ux, uy, 0.104))
            add_mesh_object(f"CupBerry_{p_idx}_{k}", top_b, mat_berry, parent=treats_root)

    # Right-side pastel festive glasses
    for g_idx, (gx, gy) in enumerate(((0.68, -0.08), (0.79, 0.05), (0.64, 0.12))):
        glass = bm_cylinder(0.028, 0.034, 0.115, segs=12, loc=(gx, gy, 0.058))
        add_mesh_object(f"DrinkGlass_{g_idx}", glass, mat_glass, parent=treats_root)

    # =========================================================================
    # 4. WOODEN ARTIST EASEL (origin at base z=0, facing Blender -Y => glTF +Z)
    # =========================================================================
    easel_root = make_empty("WoodenEasel", location=(0, 0, 0))
    tilt_rad = 0.16  # Tilts back ~9 degrees so frame gazes gently upward toward viewer

    # Front left & right slanted A-frame legs (meet at top apex)
    for side in (-1, 1):
        leg = bm_box(0.062, 0.062, 1.88, loc=(side * 0.30, -0.02, 0.90), rot=(-tilt_rad, side * 0.16, 0), bevel_width=0.008)
        add_mesh_object(f"EaselFrontLeg_{side}", leg, mat_wood, parent=easel_root)

    # Rear support tripod leg
    rear_leg = bm_box(0.058, 0.058, 1.82, loc=(0, 0.44, 0.85), rot=(0.42, 0, 0), bevel_width=0.008)
    add_mesh_object("EaselRearLeg", rear_leg, mat_wood_dark, parent=easel_root)

    # Center vertical spine & horizontal shelf ledge
    spine = bm_box(0.065, 0.055, 1.65, loc=(0, 0.01, 1.06), rot=(-tilt_rad, 0, 0), bevel_width=0.008)
    add_mesh_object("EaselSpine", spine, mat_wood_dark, parent=easel_root)
    ledge = bm_box(1.06, 0.11, 0.058, loc=(0, -0.11, 0.62), rot=(-tilt_rad, 0, 0), bevel_width=0.008)
    add_mesh_object("EaselLedge", ledge, mat_wood, parent=easel_root)

    # Tilted Framed Board Holder (center at z = 1.24)
    board_w, board_h = 0.94, 1.24
    board_pivot = make_empty("EaselBoardPivot", location=(0, -0.075, 1.23), rotation=(-tilt_rad, 0, 0), parent=easel_root)
    backing = bm_box(board_w, 0.036, board_h, loc=(0, 0.02, 0), bevel_width=0.006)
    add_mesh_object("EaselBacking", backing, mat_easel_back, parent=board_pivot)

    # Wooden frame border (top, bottom, left, right)
    ft = 0.062
    add_mesh_object("EaselFrameTop", bm_box(board_w + ft * 2, 0.065, ft, loc=(0, 0.006, board_h * 0.5 + ft * 0.5), bevel_width=0.008), mat_wood_dark, parent=board_pivot)
    add_mesh_object("EaselFrameBot", bm_box(board_w + ft * 2, 0.065, ft, loc=(0, 0.006, -(board_h * 0.5 + ft * 0.5)), bevel_width=0.008), mat_wood_dark, parent=board_pivot)
    add_mesh_object("EaselFrameLeft", bm_box(ft, 0.065, board_h, loc=(-(board_w * 0.5 + ft * 0.5), 0.006, 0), bevel_width=0.008), mat_wood_dark, parent=board_pivot)
    add_mesh_object("EaselFrameRight", bm_box(ft, 0.065, board_h, loc=((board_w * 0.5 + ft * 0.5), 0.006, 0), bevel_width=0.008), mat_wood_dark, parent=board_pivot)

    # Exact empty anchor flush in front of backing (-Y in Blender = +Z in glTF!)
    # Note: In Blender local space of board_pivot, facing -Y corresponds to rotation (pi/2, 0, 0) for a plane whose normal is +Z?
    # Wait: R3F PlaneGeometry lies in local XY facing +Z!
    # In Blender with export_yup=True, Blender's (X, Y, Z) -> glTF (X, Z, -Y).
    # So an Empty with identity rotation (0,0,0) in Blender exports with identity rotation in glTF!
    # Wait: when board_pivot rotates by -tilt_rad around X in Blender, in glTF that tilts backward (+Z normal tilts slightly +Y upward)!
    # And a point at Blender y = -0.012 maps to glTF z = +0.012 (proud of backing)!
    make_empty("EaselPhotoAnchor", location=(0.0, -0.008, 0.0), rotation=(0.0, 0.0, 0.0), parent=board_pivot)

    # =========================================================================
    # 5. WRAPPED PASTEL GIFT CLUSTERS (Left of table, Right of table, Under Easel)
    # =========================================================================
    gifts_l = make_empty("GiftClusterLeft", location=(0, 0, 0))
    build_gift_box("GiftL1", gifts_l, (-1.45, -0.25, 0), (0.42, 0.42, 0.36), 0.25, gift_mats["coral"], gift_mats["ribRed"])
    build_gift_box("GiftL2", gifts_l, (-1.85, -0.08, 0), (0.34, 0.34, 0.30), -0.35, gift_mats["blue"], gift_mats["ribGold"])
    build_gift_box("GiftL3", gifts_l, (-1.48, 0.26, 0), (0.46, 0.40, 0.38), 0.12, gift_mats["yellow"], gift_mats["ribPink"])
    build_gift_box("GiftL4", gifts_l, (-1.46, 0.25, 0.38), (0.30, 0.30, 0.24), -0.28, gift_mats["pink"], gift_mats["ribRed"])
    build_gift_box("GiftL5", gifts_l, (-1.12, -0.42, 0), (0.32, 0.30, 0.24), 0.42, gift_mats["mint"], gift_mats["ribGold"])

    gifts_r = make_empty("GiftClusterRight", location=(0, 0, 0))
    build_gift_box("GiftR1", gifts_r, (1.35, -0.05, 0), (0.40, 0.38, 0.34), -0.22, gift_mats["pink"], gift_mats["ribGold"])
    build_gift_box("GiftR2", gifts_r, (1.36, -0.04, 0.34), (0.28, 0.28, 0.24), 0.32, gift_mats["blue"], gift_mats["ribRed"])
    build_gift_box("GiftR3", gifts_r, (1.68, 0.28, 0), (0.36, 0.34, 0.30), 0.18, gift_mats["cream"], gift_mats["ribPink"])

    gifts_e = make_empty("GiftClusterEasel", location=(0, 0, 0))
    build_gift_box("GiftE1", gifts_e, (0.05, -0.35, 0), (0.36, 0.34, 0.28), 0.24, gift_mats["cream"], gift_mats["ribRed"])
    build_gift_box("GiftE2", gifts_e, (0.46, -0.18, 0), (0.34, 0.34, 0.30), -0.32, gift_mats["coral"], gift_mats["ribGold"])
    build_gift_box("GiftE3", gifts_e, (-0.34, 0.15, 0), (0.30, 0.30, 0.26), 0.40, gift_mats["mint"], gift_mats["ribBlue"])

    # Consolidate static mesh children inside each prop group (preserving Empty anchors!)
    def collect_descendant_meshes(root_obj):
        out = []
        for ch in list(root_obj.children):
            if ch.type == "MESH":
                out.append(ch)
            else:
                out.extend(collect_descendant_meshes(ch))
        return out

    for grp in (table_root, cake_root, treats_root, gifts_l, gifts_r, gifts_e):
        ms = collect_descendant_meshes(grp)
        if ms:
            # Bake local child transforms relative to grp before joining
            bpy.context.view_layer.update()
            inv_grp = grp.matrix_world.inverted()
            for m in ms:
                rel = inv_grp @ m.matrix_world
                m.parent = None
                m.matrix_world = rel
            joined = join_meshes(ms, f"{grp.name}_Mesh", parent=grp)
            if joined is not None:
                bake_materials_to_vertex_colors(joined, "Mat_PropsVertexColor")

    # Consolidate WoodenEasel legs/spine/ledge separately from board_pivot (preserve EaselPhotoAnchor)
    easel_base_meshes = [c for c in list(easel_root.children) if c.type == "MESH"]
    j_stand = join_meshes(easel_base_meshes, "WoodenEasel_StandMesh", parent=easel_root)
    if j_stand is not None:
        bake_materials_to_vertex_colors(j_stand, "Mat_PropsVertexColor")
    board_meshes = [c for c in list(board_pivot.children) if c.type == "MESH"]
    j_board = join_meshes(board_meshes, "WoodenEasel_BoardMesh", parent=board_pivot)
    if j_board is not None:
        bake_materials_to_vertex_colors(j_board, "Mat_PropsVertexColor")

    export_glb(output_path, export_animations=False, apply_modifiers=True)


if __name__ == "__main__":
    out = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "party-props.glb"))
    build_party_props(out)
