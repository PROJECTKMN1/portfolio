#!/usr/bin/env python3
"""Fast, dependency-free checks for this static GitHub Pages portfolio."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
HTML_FILES = [
    Path("index.html"), Path("about.html"),
    Path("skills/index.html"), Path("skills/detail.html"),
    Path("projects/index.html"), Path("projects/detail.html"),
    Path("achievements/index.html"),
]
BUDGETS = {
    "assets/profile.jpg": 400_000,
    "assets/rip.png": 250_000,
    "assets/dhcp.png": 250_000,
    "assets/ospf-enterprise-campus.webp": 100_000,
    "css/site.css": 100_000,
}


def fail(message):
    print("FAIL:", message)
    raise SystemExit(1)


def local_path(page, value):
    value = (value or "").strip()
    if not value or value.startswith(("#", "data:", "blob:")):
        return None
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc:
        return None
    path = (page.parent / parsed.path).resolve()
    try:
        path.relative_to(ROOT)
    except ValueError:
        fail(f"{page}: local path escapes the repository: {value}")
    return path


class PageAudit(HTMLParser):
    def __init__(self, page):
        super().__init__(convert_charrefs=True)
        self.page = page
        self.errors = []
        self.local_refs = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "img":
            for required in ("alt", "width", "height"):
                if required not in attrs or not str(attrs[required]).strip():
                    self.errors.append(f"img missing {required} attribute")
            if "loading" not in attrs and "fetchpriority" not in attrs:
                self.errors.append("img missing loading/fetchpriority attribute")
            for key in ("width", "height"):
                if key in attrs and not str(attrs[key]).isdigit():
                    self.errors.append(f"img has invalid {key}: {attrs[key]}")
        for key in ("src", "href"):
            if key in attrs:
                path = local_path(self.page, attrs[key])
                if path is not None:
                    self.local_refs.append((attrs[key], path))


def audit_pages():
    for relative in HTML_FILES:
        page = ROOT / relative
        if not page.is_file():
            fail(f"missing page: {relative}")
        parser = PageAudit(relative)
        parser.feed(page.read_text(encoding="utf-8"))
        if parser.errors:
            fail(f"{relative}: " + "; ".join(parser.errors))
        for original, target in parser.local_refs:
            if not target.is_file():
                fail(f"{relative}: broken local reference {original}")
    print(f"OK: {len(HTML_FILES)} HTML pages and all local src/href references")


def audit_json():
    site = json.loads((ROOT / "data/site.json").read_text(encoding="utf-8"))
    projects = json.loads((ROOT / "data/projects.json").read_text(encoding="utf-8"))["projects"]
    skills = json.loads((ROOT / "data/skills.json").read_text(encoding="utf-8"))["modules"]
    slugs = [item["slug"] for item in projects]
    if len(projects) != 9 or len(set(slugs)) != 9:
        fail("expected 9 projects with unique slugs")
    if len(skills) != 35:
        fail(f"expected 35 skill modules, found {len(skills)}")
    for project in projects:
        image = project.get("image")
        if image and not (ROOT / "assets" / image).is_file():
            fail(f"project {project['slug']} references missing image {image}")
    if not site.get("config", {}).get("linkedinUrl", "").startswith("https://www.linkedin.com/"):
        fail("LinkedIn URL missing from data/site.json")
    print("OK: JSON data, 9 project slugs, 35 skills and project image paths")


def audit_assets():
    expected = {
        "assets/profile.jpg": (b"\xff\xd8\xff", None),
        "assets/rip.png": (b"\x89PNG\r\n\x1a\n", None),
        "assets/dhcp.png": (b"\x89PNG\r\n\x1a\n", None),
        "assets/ospf-enterprise-campus.webp": (b"RIFF", b"WEBP"),
    }
    for name, (prefix, marker) in expected.items():
        path = ROOT / name
        if not path.is_file():
            fail(f"missing asset: {name}")
        data = path.read_bytes()
        if not data.startswith(prefix):
            fail(f"{name} does not match its file extension")
        if marker and data[8:12] != marker:
            fail(f"{name} is not a valid WebP container")
    for name, limit in BUDGETS.items():
        size = (ROOT / name).stat().st_size
        if size > limit:
            fail(f"{name} is {size} bytes; budget is {limit}")
    print("OK: image signatures and static asset size budgets")


def audit_runtime():
    main = (ROOT / "js/main.js").read_text(encoding="utf-8")
    css = (ROOT / "css/site.css").read_text(encoding="utf-8")
    html = "\n".join((ROOT / path).read_text(encoding="utf-8") for path in HTML_FILES)
    engine = (ROOT / "js/engine/NetworkEngine.js").read_text(encoding="utf-8")
    skills = (ROOT / "js/engine/SkillsUniverse.js").read_text(encoding="utf-8")
    if re.search(r'^import\s+.*from\s+["\'](?:three|gsap|lenis)', main, re.M):
        fail("heavy 3D/animation libraries must remain dynamically imported")
    if "import(\"three\")" not in main or "import(\"./engine/NetworkEngine.js\")" not in main:
        fail("desktop enhancement imports are missing")
    if "@import" in css or "fonts.googleapis.com" in css:
        fail("render-blocking external font import returned")
    if "cursor:none" in css or "cyberCursor" in html or "cyber-cursor" in html:
        fail("custom cursor overlay returned; use the normal arrow cursor")
    if re.search(r"boot-screen|intro-screen|page-wipe|NETWORK BOOT SEQUENCE", html + css, re.I):
        fail("blocking intro/loader markup or styles returned")
    if "PointsMaterial" in engine + skills or "fillRect(" in engine + skills:
        fail("legacy square/canvas particle renderer returned")
    print("OK: lightweight bootstrap, native cursor and shader-only particle paths")


def main():
    audit_pages()
    audit_json()
    audit_assets()
    audit_runtime()
    print("PASS: static portfolio checks")


if __name__ == "__main__":
    main()
