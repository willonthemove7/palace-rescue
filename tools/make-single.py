#!/usr/bin/env python3
"""Pack the game into one HTML file that can be copied to another device.

Run: python3 tools/make-single.py
"""
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent
read = lambda name: (root / name).read_text(encoding="utf-8")


def script(match):
    name = match.group(1)
    code = read(name).replace("</script", "<\\/script")
    if name.startswith("vendor/"):
        licence = read("vendor/three-LICENSE.txt").strip()
        code = f"/*\n{licence}\n*/\n{code}"
    return f"<script>\n{code}\n</script>"


page = read("index.html")
page, styles = re.subn(r'<link rel="stylesheet" href="([^"]+)">',
                       lambda m: f"<style>\n{read(m.group(1))}\n</style>", page)
page, scripts = re.subn(r'<script src="([^"]+)"></script>', script, page)
assert styles == 1 and scripts >= 1, "index.html has changed shape"

out = root / "dist" / "The-Great-Palace-Rescue.html"
out.parent.mkdir(exist_ok=True)
out.write_text(page, encoding="utf-8")
print(f"{out} ({out.stat().st_size / 1e6:.1f} MB, {scripts} scripts)")
