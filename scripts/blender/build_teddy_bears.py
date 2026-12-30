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
    bm_capsule,
    bm_tube_curve,
    export_glb,
)


def build_single_bear(
    root_name: str,
    pos_x: float,
    scale_f: float,
    fur_hex: str,
    ribbon_hex: str,
    mat_cream,
    mat_eye,
    mat_white,
    mat_nose,
):
    root = make_empty(root_name, location=(pos_x, 0.0, 0.0), scale=(scale_f, scale_f, scale_f))
    mat_fur = make_material(f"Mat_{root_name}_Fur", fur_hex, roughness=0.84)
    mat_rib = make_material(f"Mat_{root_name}_Ribbon", ribbon_hex, roughness=0.62)

    # Plump seated pear-shaped torso (bottom sits cleanly at z = 0)
    torso = bm_sphere(radius=0.36, segs=22, rings=16, scale=(1.04, 0.96, 1.12), loc=(0, 0.03, 0.38))
    add_mesh_object(f"{root_name}_Torso", torso, mat_fur, parent=root)

    # Soft cream oval tummy patch
    belly = bm_sphere(radius=0.23, segs=18, rings=14, scale=(0.94, 0.52, 1.08), loc=(0, -0.22, 0.37))
    add_mesh_object(f"{root_name}_Belly", belly, mat_cream, parent=root)

    # Cute round tail in back
    tail = bm_sphere(radius=0.095, segs=12, rings=10, loc=(0, 0.36, 0.16))
    add_mesh_object(f"{root_name}_Tail", tail, mat_fur, parent=root)

    # Big huggable rounded chibi bear head
    head_z = 0.92
    head = bm_sphere(radius=0.335, segs=24, rings=18, scale=(1.08, 0.98, 0.96), loc=(0, -0.02, head_z))
    add_mesh_object(f"{root_name}_Head", head, mat_fur, parent=root)

    # Fluffy round ears + cream inner ear cups
    for side in (-1, 1):
        ear = bm_sphere(radius=0.115, segs=16, rings=12, scale=(1.0, 0.62, 1.0), loc=(side * 0.285, 0.0, head_z + 0.245))
        add_mesh_object(f"{root_name}_Ear_{side}", ear, mat_fur, parent=root)
        inner = bm_sphere(radius=0.068, segs=14, rings=10, scale=(1.0, 0.42, 1.0), loc=(side * 0.285, -0.048, head_z + 0.242))
        add_mesh_object(f"{root_name}_EarIn_{side}", inner, mat_cream, parent=root)

    # Cream rounded muzzle
    muzzle = bm_sphere(radius=0.135, segs=18, rings=14, scale=(1.18, 0.78, 0.92), loc=(0, -0.285, head_z - 0.065))
    add_mesh_object(f"{root_name}_Muzzle", muzzle, mat_cream, parent=root)

    # Cute dark oval button nose
    nose = bm_sphere(radius=0.044, segs=14, rings=10, scale=(1.25, 0.72, 0.88), loc=(0, -0.392, head_z - 0.022))
    add_mesh_object(f"{root_name}_Nose", nose, mat_nose, parent=root)

    # Glossy button eyes + tiny specular white dots
    for side in (-1, 1):
        eye = bm_sphere(radius=0.036, segs=12, rings=10, loc=(side * 0.125, -0.305, head_z + 0.045))
        add_mesh_object(f"{root_name}_Eye_{side}", eye, mat_eye, parent=root)
        glint = bm_sphere(radius=0.011, segs=8, rings=6, loc=(side * 0.114, -0.336, head_z + 0.058))
        add_mesh_object(f"{root_name}_Glint_{side}", glint, mat_white, parent=root)

    # Cute stitched bear smile ("w" curve beneath nose)
    stem = bm_tube_curve([(0, -0.392, head_z - 0.045), (0, -0.396, head_z - 0.095)], radius=0.008, segs=6)
    add_mesh_object(f"{root_name}_SmileStem", stem, mat_nose, parent=root)
    for side in (-1, 1):
        sm_pts = [
            (0.0, -0.395, head_z - 0.095),
            (side * 0.032, -0.392, head_z - 0.115),
            (side * 0.065, -0.376, head_z - 0.092),
        ]
        sm_bm = bm_tube_curve(sm_pts, radius=0.008, segs=6)
        add_mesh_object(f"{root_name}_Smile_{side}", sm_bm, mat_nose, parent=root)

    # Chubby resting arms
    for side in (-1, 1):
        arm = bm_capsule(
            radius=0.115,
            length=0.22,
            segs=14,
            rings=7,
            loc=(side * 0.34, -0.10, 0.44),
            rot=(0.55, side * -0.38, side * 0.25),
        )
        add_mesh_object(f"{root_name}_Arm_{side}", arm, mat_fur, parent=root)

    # Outstretched seated chubby legs with adorable cream paw pads!
    for side in (-1, 1):
        leg = bm_capsule(
            radius=0.132,
            length=0.24,
            segs=16,
            rings=7,
            loc=(side * 0.22, -0.24, 0.135),
            rot=(1.38, 0.0, side * -0.28),
        )
        add_mesh_object(f"{root_name}_Leg_{side}", leg, mat_fur, parent=root)

        foot = bm_sphere(
            radius=0.148,
            segs=16,
            rings=12,
            scale=(0.95, 0.72, 1.15),
            loc=(side * 0.27, -0.43, 0.155),
            rot=(0.15, 0, side * -0.22),
        )
        add_mesh_object(f"{root_name}_Foot_{side}", foot, mat_fur, parent=root)

        pad = bm_sphere(
            radius=0.088,
            segs=14,
            rings=10,
            scale=(0.92, 0.36, 1.02),
            loc=(side * 0.278, -0.525, 0.145),
            rot=(0.15, 0, side * -0.22),
        )
        add_mesh_object(f"{root_name}_PawPad_{side}", pad, mat_cream, parent=root)

    # Cute plump neck bow tie!
    bow_z = 0.635
    bow_y = -0.265
    knot = bm_sphere(radius=0.048, segs=12, rings=10, scale=(1.0, 0.72, 0.85), loc=(0, bow_y, bow_z))
    add_mesh_object(f"{root_name}_BowKnot", knot, mat_rib, parent=root)
    for side in (-1, 1):
        loop = bm_sphere(
            radius=0.086,
            segs=14,
            rings=10,
            scale=(1.28, 0.48, 0.82),
            loc=(side * 0.098, bow_y + 0.012, bow_z + 0.01),
            rot=(0.0, side * 0.18, side * -0.18),
        )
        add_mesh_object(f"{root_name}_BowLoop_{side}", loop, mat_rib, parent=root)
        tail_bm = bm_capsule(
            radius=0.032,
            length=0.12,
            segs=10,
            rings=5,
            loc=(side * 0.052, bow_y - 0.004, bow_z - 0.095),
            rot=(0.15, side * -0.28, 0),
        )
        add_mesh_object(f"{root_name}_BowTail_{side}", tail_bm, mat_rib, parent=root)

    # Consolidate bear parts into one vertex-colored mesh under root (1 draw call per bear!)
    children = [o for o in list(root.children) if o.type == "MESH"]
    joined = join_meshes(children, f"{root_name}_Body", parent=root)
    if joined is not None:
        bake_materials_to_vertex_colors(joined, "Mat_BearVertexColor")


def build_teddy_bears(output_path: str):
    clear_scene()
    mat_cream = make_material("Mat_BearCreamPad", "#fff3e2", roughness=0.82)
    mat_eye = make_material("Mat_BearEye", "#241614", roughness=0.20)
    mat_white = make_material("Mat_BearGlint", "#ffffff", roughness=0.15)
    mat_nose = make_material("Mat_BearNose", "#4a2b24", roughness=0.35)

    # Positioned along X matching WORLD_LAYOUT.bearPositions (-1.35, 0, +1.35)
    # Base height ~1.25m for pink/blue (scale 1.0), ~1.50m for cream center (scale 1.20)
    build_single_bear("BearPink", -1.35, 1.0, "#f4a8bc", "#e27292", mat_cream, mat_eye, mat_white, mat_nose)
    build_single_bear("BearCream", 0.0, 1.20, "#f2d7b4", "#dfb27c", mat_cream, mat_eye, mat_white, mat_nose)
    build_single_bear("BearBlue", 1.35, 1.0, "#9ecdf0", "#65a4d8", mat_cream, mat_eye, mat_white, mat_nose)

    export_glb(output_path, export_animations=False, apply_modifiers=True)


if __name__ == "__main__":
    out = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "teddy-bears.glb"))
    build_teddy_bears(out)
