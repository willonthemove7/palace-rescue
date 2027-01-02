#!/usr/bin/env python3
"""Turn the KayKit downloads into js/generated/models.js, which the game can load from disk.

Needs the two free zips in source-packs/ (they are not committed):
  KayKit_Adventurers_2.0_FREE.zip, KayKit_Character_Animations_1.1.zip
Run: python3 tools/make-models.py
"""
import array
import base64
import json
import pathlib
import struct
import zipfile
import zlib

root = pathlib.Path(__file__).resolve().parent.parent
chars = zipfile.ZipFile(root / "source-packs" / "KayKit_Adventurers_2.0_FREE.zip")
anims = zipfile.ZipFile(root / "source-packs" / "KayKit_Character_Animations_1.1.zip")


def member(z, end):
    return z.read(next(n for n in z.namelist() if n.endswith(end) and "__MACOSX" not in n))


class Glb:
    def __init__(self, data):
        size = struct.unpack_from("<I", data, 12)[0]
        self.j = json.loads(data[20:20 + size])
        self.bin = data[28 + size:]

    def acc(self, index):
        """One accessor as a flat list of floats or ints."""
        a = self.j["accessors"][index]
        view = self.j["bufferViews"][a["bufferView"]]
        count = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        code = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}[a["componentType"]]
        fmt = f"<{count}{code}"
        step = view.get("byteStride") or struct.calcsize(fmt)
        at = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        out = [v for i in range(a["count"]) for v in struct.unpack_from(fmt, self.bin, at + i * step)]
        if a.get("normalized"):
            top = {"B": 255, "H": 65535}[code]
            out = [v / top for v in out]
        return out


def pack(code, values):
    return base64.b64encode(array.array(code, values).tobytes()).decode()


def safe(name):
    return name.replace(".", "_")   # dots break three.js animation paths


def read_png(data):
    at, idat = 8, b""
    while at < len(data):
        n, kind = struct.unpack_from(">I4s", data, at)
        body = data[at + 8:at + 8 + n]
        if kind == b"IHDR":
            w, h, depth, colour, _, _, interlace = struct.unpack(">IIBBBBB", body)
        elif kind == b"IDAT":
            idat += body
        at += n + 12
    assert depth == 8 and colour in (2, 6) and not interlace
    bpp = 3 if colour == 2 else 4
    raw, stride, rows, prev = zlib.decompress(idat), w * bpp, [], bytearray(w * bpp)
    for y in range(h):
        f = raw[y * (stride + 1)]
        line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b, c = prev[i], prev[i - bpp] if i >= bpp else 0
            if f == 1:
                line[i] = (line[i] + a) & 255
            elif f == 2:
                line[i] = (line[i] + b) & 255
            elif f == 3:
                line[i] = (line[i] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    return w, h, bpp, rows


SHADO = {(0, 0): "#8f604a", (0, 1): "#1e2038", (1, 0): "#262a48", (1, 1): "#3b4168", (0, 3): "#2ee6d6",
         (0, 5): "#262a48", (0, 6): "#ff4fd8", (1, 7): "#ff4fd8", (2, 3): "#20d6c8", (2, 7): "#1e2038"}
SHIMMER = {(0, 1): "#7a34b4", (0, 3): "#e4e0ff", (0, 7): "#cfc8fb", (0, 4): "#7a5bd0", (0, 6): "#7a5bd0",
           (1, 0): "#7a34b4", (1, 1): "#ff4fc8", (1, 2): "#bab2f0", (1, 7): "#7a5bd0"}
STRIKER = {(0, 1): "#8a3f1c", (0, 3): "#ffd23f", (0, 6): "#c06a2c", (0, 7): "#f0924a", (1, 2): "#c06a2c",
           (1, 3): "#6b3614", (1, 5): "#c06a2c", (1, 6): "#6b3614", (1, 7): "#6b3614", (2, 3): "#6b3614",
           (2, 7): "#c06a2c", (3, 1): "#ffc07a"}

# The texture is a sheet of colour patches, 8 across and 4 down. (row, column): new colour.
SKIN, YELLOW, JEANS, RED, PINK, HAIR = "#b97a4c", "#ffc727", "#3f7fb5", "#e8475f", "#ff5d8f", "#4a2617"
LULU = {(0, 0): SKIN, (2, 7): SKIN, (3, 6): SKIN, (3, 7): SKIN, (0, 1): HAIR,
        (1, 0): YELLOW, (1, 1): YELLOW, (1, 7): JEANS, (2, 3): RED,
        (0, 3): PINK, (0, 4): PINK, (1, 3): PINK}


def texture(png, colours, size=128):
    w, h, bpp, rows = read_png(png)
    step = w // size
    px = [[rows[y * step][x * step * bpp:x * step * bpp + 3] for x in range(size)] for y in range(size)]
    bw, bh = size // 8, size // 4
    for (row, col), colour in colours.items():
        cells = [(y, x) for y in range(row * bh, (row + 1) * bh) for x in range(col * bw, (col + 1) * bw)]
        lum = {c: sum(px[c[0]][c[1]]) for c in cells}
        mean = sum(lum.values()) / len(cells) or 1
        target = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
        for y, x in cells:
            k = 0.35 + 0.65 * lum[(y, x)] / mean   # keep the soft shading, less strongly
            px[y][x] = bytes(min(255, int(v * k)) for v in target)
    out = bytearray()
    for line in px:
        for p in line:
            out += bytes(p) + b"\xff"
    return {"size": size, "rgba": base64.b64encode(bytes(out)).decode()}


def without_brows(g, position, index):
    """Drop the model's stern eyebrows (the triangles above the eyes, at the front)."""
    xyz = [position[i:i + 3] for i in range(0, len(position), 3)]
    keep = []
    for t in range(0, len(index), 3):
        tri = index[t:t + 3]
        brow = all(1.675 < xyz[i][1] < 1.805 and 0.29 < xyz[i][2] and 0.09 < abs(xyz[i][0]) < 0.32 for i in tri)
        if not brow:
            keep += tri
    assert len(index) - len(keep) == 216 * 3, "eyebrows not where expected"
    return keep


def armour_chest(uv):
    """Move the guard's bare chest from the skin patch to the pale armour patch."""
    for i in range(0, len(uv), 2):
        if uv[i] < 0.125 and uv[i + 1] < 0.25:
            uv[i] += 0.125
            uv[i + 1] += 0.75
    return uv


def character(file, hide, colours):
    g = Glb(member(chars, f"Characters/gltf/{file}.glb"))
    j = g.j
    parent = {c: i for i, n in enumerate(j["nodes"]) for c in n.get("children", [])}
    nodes = [{"name": safe(n["name"]), "parent": parent.get(i, -1), "t": n.get("translation", [0, 0, 0]),
              "r": n.get("rotation", [0, 0, 0, 1]), "s": n.get("scale", [1, 1, 1])} for i, n in enumerate(j["nodes"])]
    meshes = []
    for i, n in enumerate(j["nodes"]):
        if "mesh" not in n or n["name"].split("_")[-1] in hide:
            continue
        for p in j["meshes"][n["mesh"]]["primitives"]:
            a = p["attributes"]
            mesh = {"name": n["name"], "node": i, "position": pack("f", g.acc(a["POSITION"])),
                    "normal": pack("f", g.acc(a["NORMAL"])), "uv": pack("f", g.acc(a["TEXCOORD_0"])),
                    "index": pack("H", g.acc(p["indices"]))}
            if n["name"] == "Mage_Head":
                mesh["index"] = pack("H", without_brows(g, g.acc(a["POSITION"]), g.acc(p["indices"])))
            if "skin" in n:
                mesh["joints"] = pack("H", g.acc(a["JOINTS_0"]))
                mesh["weights"] = pack("f", g.acc(a["WEIGHTS_0"]))
            if n["name"] == "Barbarian_Body":
                mesh["uv"] = pack("f", armour_chest(g.acc(a["TEXCOORD_0"])))
            meshes.append(mesh)
    skin = j["skins"][0]
    image = j["bufferViews"][j["images"][0]["bufferView"]]
    png = g.bin[image.get("byteOffset", 0):image.get("byteOffset", 0) + image["byteLength"]]
    return {"nodes": nodes, "meshes": meshes, "joints": skin["joints"],
            "inverse": pack("f", g.acc(skin["inverseBindMatrices"])), "texture": texture(png, colours)}


def clips(wanted):
    out = {}
    for file, names in wanted.items():
        g = Glb(member(anims, f"Rig_Medium/Rig_Medium_{file}.glb"))
        for anim in g.j["animations"]:
            if anim["name"] not in names:
                continue
            tracks = []
            for ch in anim["channels"]:
                bone, path = safe(g.j["nodes"][ch["target"]["node"]]["name"]), ch["target"]["path"]
                if path != "rotation" and not (path == "translation" and bone == "hips"):
                    continue
                s = anim["samplers"][ch["sampler"]]
                assert s.get("interpolation", "LINEAR") != "CUBICSPLINE"
                tracks.append([bone, path, pack("f", g.acc(s["input"])), pack("f", g.acc(s["output"]))])
            out[anim["name"]] = tracks
    missing = {n for names in wanted.values() for n in names} - set(out)
    assert not missing, f"animations not found: {missing}"
    return out


models = {
    "characters": {"lulu": character("Mage", {"Hat", "Cape"}, LULU),
                   "shado": character("Rogue_Hooded", set(), SHADO),
                   "shimmer": character("Knight", {"HelmetVisor"}, SHIMMER),
                   "striker": character("Barbarian", {"BearHat"}, STRIKER)},
    "clips": clips({"General": {"Idle_A"}, "MovementBasic": {"Running_A", "Jump_Idle"},
                    "Simulation": {"Cheering"}}),
}
out = root / "js" / "generated" / "models.js"
out.write_text("/* Made by tools/make-models.py from KayKit packs (CC0, kaylousberg.com). */\n"
               f"window.MODELS = {json.dumps(models, separators=(',', ':'))};\n")
print(f"{out} ({out.stat().st_size / 1e6:.1f} MB)")
