#!/usr/bin/env python3
"""
Build a production-ready ``dist/`` folder from the portfolio source.

    python build.py          ->  dist/
    python build.py --fix    ->  same, and also moves misplaced files into the
                                 right folders inside your project

Edit the readable files (index.html, assets/style.css, assets/script.js) as usual, run this,
then deploy the ``dist/`` folder (not the project folder) to Netlify.
For local preview with the branded 404 page, stop Live Server and run ``python serve.py``.

What it does
  * publishes ONLY the files the website needs (a whitelist), so editor
    settings, notes, drafts and scripts can never end up on the internet
  * checks that every file is where the site expects it, and tells you if not
  * minifies CSS/JS if the optional packages are installed (pip install rcssmin rjsmin);
    otherwise it publishes the readable files - the site works the same either way
  * updates the Content-Security-Policy hash in _headers for the built pages
"""
import argparse, base64, gzip, hashlib, importlib, os, re, shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent

# ---- what the site consists of ------------------------------------------------
PAGES  = ["index.html", "404.html"]
EXTRAS = ["favicon.ico", "robots.txt", "sitemap.xml", "_headers", "_redirects"]       # the resume is added from index.html (see resume_name)
ASSETS = ["fonts/inter-latin.woff2",
          "images/og-card.png", "images/apple-touch-icon.png", "images/favicon-16.png", "images/favicon-32.png",
          "images/myphoto.jpeg", "images/photo1.avif", "images/photo2.avif", "images/photo3.png"]
PUBLISH_DIRS = {"assets", "fonts", "images"}         # folders published as they are
SOURCE_ASSETS = {"assets/style.css": "style.css", "assets/script.js": "script.js"}
SKIP_DIRS    = {"dist", "node_modules", "__pycache__", "venv", "_old-drafts"}   # dot-folders (.git .vscode .venv ...) are always skipped


def resume_name(src: Path):
    """The resume's file name is read from the "Download Resume" links in index.html, so it is set in one place only."""
    try:
        html = (src / "index.html").read_text(encoding="utf-8")
    except OSError:
        return None
    m = re.search(r'href="([^"/]+\.docx)"', html)
    return m.group(1) if m else None


def load(name):
    """Optional import that never raises (also keeps editors from underlining a missing package)."""
    try:
        return importlib.import_module(name)
    except ImportError:
        return None


def walk_project(src: Path):
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and not d.startswith(".")]
        for f in files:
            if not f.startswith("."):
                yield Path(root) / f


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def diagnose(src: Path, resume):
    """Find files that exist but are in the wrong place. Returns (relocate, duplicates, ambiguous)."""
    by_name = {}
    for f in walk_project(src):
        by_name.setdefault(f.name.lower(), []).append(f)
    relocate, dupes, ambiguous = {}, [], []
    for rel in EXTRAS + ([resume] if resume else []) + ASSETS:
        target = src / rel
        others = [f for f in by_name.get(Path(rel).name.lower(), []) if f.resolve() != target.resolve()]
        if target.exists():
            dupes += [(rel, o, sha(o) == sha(target)) for o in others]
        elif len(others) == 1:
            relocate[rel] = others[0]
        elif len(others) > 1:
            ambiguous.append(rel)
    if resume and resume not in relocate and resume not in ambiguous and not (src / resume).exists():   # resume under another name?
        docx = sorted(src.glob("*.docx"))
        if len(docx) == 1: relocate[resume] = docx[0]
        elif len(docx) > 1: ambiguous.append(resume)
    return relocate, dupes, ambiguous


def apply_fix(src: Path, relocate, dupes):
    for rel, f in relocate.items():
        dst = src / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(f), str(dst))
        print(f"  FIXED   moved  {f.relative_to(src).as_posix()}  ->  {rel}")
    for rel, o, same in dupes:
        if same and o.exists():
            o.unlink()
            print(f"  FIXED   removed identical extra copy  {o.relative_to(src).as_posix()}")


def collect(src: Path, relocate, root_publish):
    items = {}
    moved_from = {f.resolve() for f in relocate.values()}      # misplaced files are published at their correct path only
    for name in root_publish:
        if (src / name).is_file(): items[name] = src / name
    for d in PUBLISH_DIRS:
        base = src / d
        if base.is_dir():
            for f in base.rglob("*"):
                if f.is_file() and not f.name.startswith(".") and f.resolve() not in moved_from:
                    items[f.relative_to(src).as_posix()] = f
    for rel, f in relocate.items():
        items.setdefault(rel, f)                 # publish a misplaced file from where it is
    return items


def minify_html(text: str) -> str:
    """Conservative: drop comments and indentation; never touch <script>/<style>/<pre> bodies.
    Newlines are kept, so rendered whitespace is identical to the source."""
    parts = re.split(r"(<script\b.*?</script>|<style\b.*?</style>|<pre\b.*?</pre>)", text, flags=re.S | re.I)
    out = []
    for i, part in enumerate(parts):
        if i % 2:
            out.append(part); continue
        part = re.sub(r"<!--(?![\[!]).*?-->", "", part, flags=re.S)       # keeps <!--! license notices
        lines = (ln.strip() for ln in part.splitlines())
        out.append("\n".join(ln for ln in lines if ln))
    return "\n".join(p for p in out if p.strip()) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(HERE)); ap.add_argument("--out", default=str(HERE / "dist"))
    ap.add_argument("--fix", action="store_true", help="move misplaced files into the right folders in your project")
    a = ap.parse_args(); src, out = Path(a.src).resolve(), Path(a.out).resolve()
    if not (src / "index.html").is_file():
        sys.exit(f"index.html not found in {src}\nRun this script from inside your portfolio folder.")

    resume = resume_name(src)
    root_publish = set(PAGES + EXTRAS + ([resume] if resume else []))
    expected = PAGES + EXTRAS + ([resume] if resume else []) + ASSETS

    # ---- 1. layout check ------------------------------------------------------
    relocate, dupes, ambiguous = diagnose(src, resume)
    print(f"\nProject folder: {src}\n\nLayout check")
    if not (relocate or dupes or ambiguous):
        print("  OK      every file is where the site expects it")
    if a.fix:
        apply_fix(src, relocate, dupes); relocate = {}
    else:
        for rel, f in relocate.items():
            print(f"  FOUND   {f.relative_to(src).as_posix()}  should be  {rel}   (published from there for now)")
    for rel, o, same in dupes:
        if not (a.fix and same):
            print(f"  NOTE    extra copy {o.relative_to(src).as_posix()}  ({'identical to' if same else 'differs from'} {rel}) - safe to delete" if same
                  else f"  NOTE    {o.relative_to(src).as_posix()} has the same name as {rel} but different content - check which one is right")
    for rel in ambiguous:
        print(f"  WARN    several candidates for {rel}; put the right one at exactly that path")
    if relocate and not a.fix:
        print("  TIP     run  python build.py --fix  to move them into place in your project too")

    # ---- 2. build ---------------------------------------------------------------
    rcssmin, rjsmin = load("rcssmin"), load("rjsmin")
    if out.exists(): shutil.rmtree(out)
    out.mkdir(parents=True)
    items = collect(src, relocate, root_publish)
    rows = []
    built_assets = {}
    for rel, f in sorted(items.items()):
        dst = out / rel; dst.parent.mkdir(parents=True, exist_ok=True)
        raw = f.read_bytes()
        if rel.endswith(".css") and rcssmin:  data = rcssmin.cssmin(raw.decode("utf-8"), keep_bang_comments=True).encode("utf-8")
        elif rel.endswith(".js") and rjsmin:  data = rjsmin.jsmin(raw.decode("utf-8"), keep_bang_comments=True).encode("utf-8")
        elif rel.endswith(".html"):           data = minify_html(raw.decode("utf-8")).encode("utf-8")
        else:                                 data = raw
        if rel.endswith((".css", ".js", ".html")):
            rows.append((rel, len(raw), len(data), len(gzip.compress(data, 9))))
        if rel in SOURCE_ASSETS:
            digest = hashlib.sha256(data).hexdigest()[:12]
            source_name = SOURCE_ASSETS[rel]
            stem, extension = source_name.rsplit(".", 1)
            asset_name = f"assets/{stem}.{digest}.{extension}"
            asset_dst = out / asset_name
            asset_dst.parent.mkdir(parents=True, exist_ok=True)
            asset_dst.write_bytes(data)
            built_assets[source_name] = asset_name
        elif rel.endswith(".html"):
            dst.write_bytes(data)
        else:
            dst.write_bytes(data)

    # Publish pages with immutable, hashed CSS/JS URLs. The old public source
    # URLs are deliberately absent from the build and blocked in _redirects.
    if built_assets:
        for page in ("index.html", "404.html"):
            dst = out / page
            if not dst.is_file():
                continue
            text = dst.read_text(encoding="utf-8")
            if "style.css" in built_assets:
                text = re.sub(r'href=["\'][^"\']*style\.css["\']', f'href="/{built_assets["style.css"]}"', text)
            if "script.js" in built_assets:
                text = re.sub(r'src=["\'][^"\']*script\.js["\']', f'src="/{built_assets["script.js"]}"', text)
            dst.write_text(minify_html(text), encoding="utf-8")

    # Content-Security-Policy: allow exactly the inline theme script found in the built pages
    hashes = []
    for page in ("index.html", "404.html"):
        if (out / page).exists():
            for body in re.findall(r"<script>(.*?)</script>", (out / page).read_text(encoding="utf-8"), re.S):
                h = "'sha256-" + base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode() + "'"
                if h not in hashes: hashes.append(h)
    hdr = out / "_headers"
    if hdr.exists() and hashes:
        txt = hdr.read_text(encoding="utf-8")
        txt = re.sub(r"script-src 'self'[^;]*;", "script-src 'self' " + " ".join(hashes) + ";", txt)
        hdr.write_text(txt, encoding="utf-8")

    # sanity checks on the built output
    if "style.css" in built_assets:
        css = (out / built_assets["style.css"]).read_text(encoding="utf-8")
        if css.count("{") != css.count("}"): sys.exit("Built style.css has unbalanced braces - please report this.")
    node = shutil.which("node")
    if node and "script.js" in built_assets:
        r = subprocess.run([node, "--check", str(out / built_assets["script.js"])], capture_output=True, text=True)
        if r.returncode: sys.exit("Built script.js failed a syntax check:\n" + r.stderr)

    # ---- 3. report ----------------------------------------------------------------
    print(f"\nBuilt  ->  {out}\n")
    print(f"{'file':<14}{'source':>10}{'built':>11}{'gzipped':>10}{'saved':>8}")
    for n, s, m, g in rows:
        print(f"{n:<14}{s/1024:>8.1f}KB{m/1024:>9.1f}KB{g/1024:>8.1f}KB{100 - m*100//max(s, 1):>7}%")
    if not (rcssmin and rjsmin):
        print("\nNote: CSS/JS were published readable (minifier packages not installed). The site works the same.\n"
              "      Optional:  pip install rcssmin rjsmin   then run this again for smaller files.")
    missing = [p for p in expected if not (out / p).exists()]
    total_files = sum(1 for p in out.rglob("*") if p.is_file())
    print(f"\nTotal site size: {sum(p.stat().st_size for p in out.rglob('*') if p.is_file())/1024:.0f} KB in {total_files} files")
    if missing:
        print("\nWARNING - the site expects these files but they are missing:")
        for p in missing: print("   -", p)
    used = {Path(f).resolve() for f in items.values()}
    left_out = [e.name + ("/" if e.is_dir() else "") for e in sorted(src.iterdir())
                if e.name not in root_publish and e.name not in PUBLISH_DIRS and e.name not in SKIP_DIRS
                and e.resolve() != out and e.resolve() not in used]
    if left_out:
        print("\nNot published (not part of the website): " + ", ".join(left_out))
    print("\nNext: drag the dist/ folder onto Netlify (app.netlify.com/drop).\n")


if __name__ == "__main__":
    main()
