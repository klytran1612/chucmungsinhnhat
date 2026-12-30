import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_to_linear_rgba(hex_str: str, alpha: float = 1.0):
    s = hex_str.lstrip("#")
    r = int(s[0:2], 16) / 255.0
    g = int(s[2:4], 16) / 255.0
    b = int(s[4:6], 16) / 255.0

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


def make_material(name: str, hex_color: str, roughness: float = 0.72, metallic: float = 0.0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = mat.node_tree.nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.18
    return mat


def set_smooth(obj):
    if obj.type != "MESH":
        return
    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


def add_mesh_object(name: str, bm: bmesh.types.BMesh, material=None, parent=None, smooth: bool = True):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if material is not None:
        obj.data.materials.append(material)
    if parent is not None:
        obj.parent = parent
    if smooth:
        set_smooth(obj)
    return obj


def make_empty(name: str, location=(0.0, 0.0, 0.0), rotation=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.12
    obj.location = location
    obj.rotation_euler = rotation
    obj.scale = scale
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def bm_sphere(radius=1.0, segs=20, rings=14, scale=(1.0, 1.0, 1.0), loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    mat = (
        Matrix.Translation(Vector(loc))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    )
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    return bm


def bm_capsule(radius=0.1, length=0.3, segs=16, rings=8, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0)):
    """Creates a smooth capsule aligned along Z centered at loc."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings * 2, radius=radius)
    half = length * 0.5
    for v in bm.verts:
        if v.co.z > 0:
            v.co.z += half
        elif v.co.z < 0:
            v.co.z -= half
    mat = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    return bm


def bm_cylinder(r1=0.1, r2=0.1, depth=0.3, segs=18, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    mat = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    return bm


def bm_box(sx=1.0, sy=1.0, sz=1.0, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0), bevel_width=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((sx, sy, sz)), verts=bm.verts)
    if bevel_width > 0.0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel_width,
            segments=2,
            profile=0.5,
            affect="EDGES",
        )
    mat = Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    return bm


def bm_torus(major_r=0.2, minor_r=0.04, major_segs=20, minor_segs=10, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
    bm = bmesh.new()
    rings = []
    for i in range(major_segs):
        theta = (i / major_segs) * math.tau
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_segs):
            phi = (j / minor_segs) * math.tau
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            x = r * ct
            y = r * st
            z = minor_r * sp
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(major_segs):
        r_a = rings[i]
        r_b = rings[(i + 1) % major_segs]
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            bm.faces.new((r_a[j], r_b[j], r_b[jn], r_a[jn]))
    mat = (
        Matrix.Translation(Vector(loc))
        @ Euler(rot, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    )
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    return bm


def bm_tube_curve(points, radius=0.012, segs=8):
    """Builds a smooth tubular mesh along a list of 3D tuples."""
    bm = bmesh.new()
    vecs = [Vector(p) for p in points]
    rings = []
    for idx, p in enumerate(vecs):
        if idx == 0:
            tangent = (vecs[1] - vecs[0]).normalized()
        elif idx == len(vecs) - 1:
            tangent = (vecs[-1] - vecs[-2]).normalized()
        else:
            tangent = (vecs[idx + 1] - vecs[idx - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        side = tangent.cross(up).normalized()
        binorm = side.cross(tangent).normalized()
        r = radius * (0.65 if idx in (0, len(vecs) - 1) else 1.0)
        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            offset = (side * math.cos(ang) + binorm * math.sin(ang)) * r
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)
    for i in range(len(rings) - 1):
        ra, rb = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((ra[s], ra[sn], rb[sn], rb[s]))
    # Cap ends
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return bm


def join_meshes(objs, name: str, parent=None):
    """Joins a list of mesh objects into one multi-material mesh, preserving UVs & vertex groups."""
    mesh_objs = [o for o in objs if o is not None and o.type == "MESH"]
    if not mesh_objs:
        return None
    bpy.ops.object.select_all(action="DESELECT")
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    if len(mesh_objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    joined.data.name = f"{name}_Mesh"
    if parent is not None and joined.parent != parent:
        joined.parent = parent
    set_smooth(joined)
    return joined


def bake_materials_to_vertex_colors(mesh_obj, shared_mat_name="Mat_PastelVertexColor"):
    """Bakes each polygon's Principled BSDF base color into COLOR_0 and collapses to 1 material (1 draw call)."""
    mesh = mesh_obj.data
    if not mesh.materials:
        return
    # Collect linear RGB per material slot
    slot_colors = []
    for mat in mesh.materials:
        col = (0.8, 0.8, 0.8, 1.0)
        if mat and mat.use_nodes:
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if bsdf:
                col = tuple(bsdf.inputs["Base Color"].default_value)
        slot_colors.append(col)

    color_attr = mesh.color_attributes.get("Color")
    if color_attr is None:
        color_attr = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")

    for poly in mesh.polygons:
        col = slot_colors[poly.material_index] if poly.material_index < len(slot_colors) else (0.8, 0.8, 0.8, 1.0)
        for loop_idx in poly.loop_indices:
            color_attr.data[loop_idx].color = col

    shared = bpy.data.materials.get(shared_mat_name)
    if shared is None:
        shared = bpy.data.materials.new(name=shared_mat_name)
        shared.use_nodes = True
        nt = shared.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        vc_node = nt.nodes.new(type="ShaderNodeVertexColor")
        vc_node.layer_name = "Color"
        nt.links.new(vc_node.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.72
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.16

    mesh.materials.clear()
    mesh.materials.append(shared)
    for poly in mesh.polygons:
        poly.material_index = 0
    mesh.update()


def export_glb(filepath: str, export_animations: bool = True, apply_modifiers: bool = True):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    kwargs = dict(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=apply_modifiers,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=export_animations,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    if export_animations:
        kwargs["export_animation_mode"] = "NLA_TRACKS"
        kwargs["export_nla_strips"] = True
        kwargs["export_optimize_animation_size"] = True
    bpy.ops.export_scene.gltf(**kwargs)
    print(f"[Blender Export] Wrote {filepath} ({os.path.getsize(filepath) / 1024:.1f} KB)")
