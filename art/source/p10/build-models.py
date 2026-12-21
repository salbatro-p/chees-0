"""Build the original Atelier chess set as six binary glTF 2.0 meshes.

Dimensions are in square units; the center of the foot is (0, 0, 0).
Material slots let both sides share each mesh.
"""
import hashlib
import json
import math
import struct
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[3] / "apps/web/public/art/atelier-3d"
SEGMENTS = 32


class Mesh:
    def __init__(self):
        self.vertices = []
        self.normals = []
        self.indices = []

    def add(self, points, faces, normals=None):
        first = len(self.vertices)
        self.vertices.extend(points)
        self.indices.extend(first + i for face in faces for i in face)
        if normals is None:
            a, b, c = (points[i] for i in faces[0])
            normals = [normal(a, b, c)] * len(points)
        self.normals.extend(normals)

    def lathe(self, profile, rings=SEGMENTS, *, offset=0, shift=0, depth=1):
        """Profile entries contain (height, radius, optional center offset)."""
        points = []
        normals = []
        faces = []
        for i, (y, radius, *center) in enumerate(profile):
            prev, next_ = profile[max(0, i - 1)], profile[min(i + 1, len(profile) - 1)]
            slope_y, slope_r = next_[0] - prev[0], next_[1] - prev[1]
            for j in range(rings):
                angle = math.tau * j / rings
                x, z = math.cos(angle), math.sin(angle)
                points.append((offset + x * radius + (center[0] if center else 0), y, z * radius * depth + shift))
                normals.append(unit((x * slope_y, -slope_r, z * slope_y / depth)) if radius else (0, -1 if i == 0 else 1, 0))
                if i:
                    a, b = (i - 1) * rings + j, (i - 1) * rings + (j + 1) % rings
                    c, d = b + rings, a + rings
                    if profile[i - 1][1]:
                        faces.append((a, d, b))
                    if radius:
                        faces.append((b, d, c))
        if any(len(ring) > 2 for ring in profile):
            # Lofted profiles have moving centers. Use their actual surface normals.
            normals = smooth_normals(points, faces, normals)
        self.add(points, faces, normals)

    def box(self, center, size, angle=0):
        x, y, z = center
        dx, dy, dz = (d / 2 for d in size)
        cosine, sine = math.cos(angle), math.sin(angle)
        points = [(x + u * cosine - w * sine, y + v, z + u * sine + w * cosine)
                  for u, v, w in [(-dx, -dy, -dz), (dx, -dy, -dz), (dx, dy, -dz), (-dx, dy, -dz),
                                  (-dx, -dy, dz), (dx, -dy, dz), (dx, dy, dz), (-dx, dy, dz)]]
        for face in [(3, 2, 1, 0), (4, 5, 6, 7), (7, 6, 2, 3), (0, 1, 5, 4), (0, 4, 7, 3), (5, 1, 2, 6)]:
            self.add([points[i] for i in face], [(0, 1, 2), (0, 2, 3)])


def unit(v):
    length = math.hypot(*v)
    return tuple(n / length for n in v)


def normal(a, b, c):
    u = [q - p for p, q in zip(a, b)]
    v = [q - p for p, q in zip(a, c)]
    return unit((u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0]))


def smooth_normals(points, faces, fallback):
    accum = [[0., 0., 0.] for _ in points]
    for face in faces:
        direction = normal(*(points[i] for i in face))
        for i in face:
            for axis, value in enumerate(direction):
                accum[i][axis] += value
    return [unit(value) if math.hypot(*value) > 1e-8 else default
            for value, default in zip(accum, fallback)]


def foot(body, trim, radius):
    body.lathe([(0, 0), (0, radius*.87), (.023, radius*.98), (.054, radius),
                (.089, radius*.98), (.111, radius*.91), (.126, radius*.78), (.14, 0)])
    trim.lathe([(.050, radius*.999), (.055, radius*1.006), (.072, radius*1.004), (.078, radius*.998)])


def stem(body, trim, base, top, crown, waist=.115):
    body.lathe([(.113, base), (.15, base), (.196, base*.82), (.252, waist*1.25),
                (top-.123, waist), (top-.063, crown*.74), (top-.030, crown), (top, crown*.89),
                (top+.018, 0)])
    trim.lathe([(top-.051, crown*.895), (top-.039, crown*.998), (top-.026, crown*1.005),
                (top-.021, crown*.98)])


def bishop_head(body, trim):
    # The mitre has an open diagonal cut modeled into its two separate surfaces.
    profile = [(.625, 0), (.625, .10), (.66, .156), (.70, .166), (.78, .128),
               (.875, .077), (.936, .043), (.953, 0)]
    cut_y, slope, gap = .802, .46, .020
    for side in (-1, 1):
        for j in range(SEGMENTS):
            faces = []
            for i in range(len(profile) - 1):
                def point(index, ring):
                    h, r = profile[index]
                    a = math.tau * ring / SEGMENTS
                    return (r*math.cos(a), h, r*math.sin(a))
                a, b = point(i, j), point(i, j + 1)
                d, c = point(i + 1, j), point(i + 1, j + 1)
                if profile[i][1]:
                    faces.append((a, d, b))
                if profile[i + 1][1]:
                    faces.append((b, d, c))
            for face in faces:
                polygon = []
                for a, b in zip(face, (*face[1:], face[0])):
                    d = side*(a[1] - slope*a[0] - cut_y) - gap
                    e = side*(b[1] - slope*b[0] - cut_y) - gap
                    if d >= 0:
                        polygon.append(a)
                    if (d >= 0) != (e >= 0):
                        t = d/(d-e)
                        polygon.append(tuple(p+(q-p)*t for p,q in zip(a,b)))
                if len(polygon) >= 3:
                    # Preserve both faces of the open cut. The dark lining sits behind it.
                    body.add(polygon, [(0, i, i+1) for i in range(1, len(polygon)-1)])
    trim.lathe([(.65, 0), (.66, .128), (.72, .144), (.79, .105), (.872, .054), (.93, 0)])


def models():
    for kind, radius in zip("pnbrqk", [.278, .306, .302, .317, .322, .333]):
        body, trim = Mesh(), Mesh()
        foot(body, trim, radius)
        if kind == "p":
            stem(body, trim, .209, .430, .159, .103)
            body.lathe([(.426, .10), (.454, .135), (.484, .153), (.53, .154), (.577, .136),
                        (.614, .095), (.636, .048), (.641, 0)])
        elif kind == "n":
            stem(body, trim, .229, .395, .193, .143)
            # The asymmetric mane, brow and muzzle are carved into one continuous loft.
            body.lathe([(.367, .154, -.032), (.447, .193, -.040), (.522, .218, -.026),
                        (.596, .242, .016), (.650, .272, .044), (.700, .257, .030),
                        (.748, .180, -.026), (.828, .127, -.073), (.887, .072, -.110),
                        (.916, 0, -.123)], 32, depth=.56)
            for z in (-.072, .072):
                body.lathe([(.815, .054, -.099), (.867, .044, -.115), (.949, .025, -.142),
                            (.960, 0, -.144)], 12, shift=z, depth=.76)
                trim.lathe([(.739, 0, .026), (.750, .021, .024), (.769, .022, .020),
                            (.781, 0, .019)], 12, shift=z*1.46, depth=.44)
        elif kind == "b":
            stem(body, trim, .233, .615, .172)
            bishop_head(body, trim)
        elif kind == "r":
            stem(body, trim, .247, .632, .237, .157)
            body.lathe([(.565, .171), (.61, .196), (.635, .223), (.713, .228),
                        (.735, .216), (.735, .145), (.698, .141), (.694, 0)])
            trim.lathe([(.653, .225), (.658, .229), (.670, .230), (.675, .227)])
            for j in range(5):
                a = math.tau*j/5 + math.pi/10
                body.box((.175*math.cos(a), .781, .175*math.sin(a)), (.106, .108, .134), a)
        elif kind == "q":
            stem(body, trim, .239, .686, .192)
            body.lathe([(.657, .135), (.707, .132), (.780, .168), (.862, .224), (.883, .215),
                        (.883, .177), (.815, .124), (.80, 0)])
            for j in range(7):
                a = math.tau*j/7 + math.pi/14
                body.lathe([(.848, .057), (.898, .051), (.957, .030), (.981, 0)],
                           12, offset=.173*math.cos(a), shift=.173*math.sin(a))
            trim.lathe([(.803, .064), (.85, .082), (.913, .072), (.945, .036), (.953, 0)])
        else:
            stem(body, trim, .259, .719, .205, .131)
            body.lathe([(.685, .145), (.72, .15), (.771, .178), (.826, .171), (.866, .101),
                        (.878, .071), (.884, 0)])
            body.box((0, .957, 0), (.089, .213, .085))
            body.box((0, .981, 0), (.262, .075, .085))
            trim.box((0, .984, .044), (.063, .054, .010))
        yield kind, body, trim


def glb(body, trim):
    data = bytearray()
    accessors, views = [], []

    def accessor(values, code, dimensions, target, bounds=False):
        scalars = [v for row in values for v in row]
        data.extend(bytes(-len(data) % 4))
        raw = struct.pack(f"<{len(scalars)}{code}", *scalars)
        views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(raw), target=target))
        data.extend(raw)
        entry = dict(bufferView=len(views)-1, componentType=5126 if code == "f" else 5123,
                     count=len(values), type=dimensions)
        if bounds:
            entry.update(min=[min(v) for v in zip(*values)], max=[max(v) for v in zip(*values)])
        accessors.append(entry)
        return len(accessors)-1

    primitives = []
    for slot, mesh in enumerate((body, trim)):
        assert len(mesh.vertices) < 65536 and max(mesh.indices) < len(mesh.vertices)
        assert all(abs(math.hypot(*n)-1) < 1e-5 for n in mesh.normals)
        assert all(math.isfinite(v) for point in mesh.vertices for v in point)
        # Project the silhouette using the exact display tilt/offset. Each piece stays in its cell.
        for x, y, z in mesh.vertices:
            assert y >= 0 and max(abs(x), abs(.20 - y*math.sin(.56) + z*math.cos(.56))) < .5
        pos = accessor(mesh.vertices, "f", "VEC3", 34962, bounds=True)
        normals = accessor(mesh.normals, "f", "VEC3", 34962)
        uv = accessor([(x+.5, y/1.1) for x, y, _ in mesh.vertices], "f", "VEC2", 34962)
        indices = accessor([(i,) for i in mesh.indices], "H", "SCALAR", 34963)
        primitives.append(dict(attributes=dict(POSITION=pos, NORMAL=normals, TEXCOORD_0=uv),
                               indices=indices, material=slot))

    metadata = dict(asset=dict(version="2.0", generator="Checkmate Atelier P10"), scene=0,
                    scenes=[dict(nodes=[0])], nodes=[dict(mesh=0)], meshes=[dict(primitives=primitives)],
                    materials=[dict(name="Porcelain", pbrMetallicRoughness=dict(
                        baseColorFactor=[.84, .7, .52, 1], metallicFactor=.12, roughnessFactor=.32)),
                        dict(name="Inlay", pbrMetallicRoughness=dict(
                        baseColorFactor=[.60, .33, .13, 1], metallicFactor=.4, roughnessFactor=.31))],
                    buffers=[dict(byteLength=len(data))], bufferViews=views, accessors=accessors)
    info = json.dumps(metadata, separators=(",", ":")).encode()
    info += b" " * (-len(info) % 4)
    data.extend(bytes(-len(data) % 4))
    return (struct.pack("<4sIII4s", b"glTF", 2, 28 + len(info) + len(data), len(info), b"JSON")
            + info + struct.pack("<I4s", len(data), b"BIN\0") + data)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for kind, body, trim in models():
        asset = glb(body, trim)
        (OUTPUT / f"{kind}.glb").write_bytes(asset)
        total += len(asset)
        print(f"{kind}.glb  {len(asset):6} B  {len(body.indices + trim.indices)//3:4} triangles  {hashlib.sha256(asset).hexdigest()}")
    assert total <= 400_000, f"3D assets exceed the 400 kB budget: {total}"
