"""Build the web app and package Aleph Efes.exe on 64-bit Windows."""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
NAME = "Aleph Efes"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=ROOT,
                        help="Directory for the finished executable (defaults to the project root)")
    output_dir = parser.parse_args().output_dir.resolve()
    npm = shutil.which("npm.cmd")
    if sys.platform != "win32" or not npm:
        raise SystemExit("Run this build on Windows with Node.js and npm installed.")
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="calculator-build-", dir=cache) as temporary:
        work = Path(temporary)
        site = work / "site"
        subprocess.run([npm, "run", "build", "--", "--mode", "desktop", "--outDir", str(site)], cwd=ROOT, check=True)
        # Bundle the same utilities locally, so starting the calculator never waits for the CDN.
        css = site / "assets" / "desktop-utilities.css"
        subprocess.run([
            "node", str(ROOT / "node_modules/tailwindcss/lib/cli.js"),
            "--config", str(Path(__file__).with_name("tailwind.config.cjs")),
            "--input", "-", "--output", str(css), "--minify",
        ], cwd=ROOT, input="@tailwind base; @tailwind components; @tailwind utilities;", text=True, check=True)
        index = site / "index.html"
        html = index.read_text(encoding="utf-8")
        cdn = '<script src="https://cdn.tailwindcss.com"></script>'
        if cdn not in html:
            raise ValueError("The Windows build expects the Tailwind entry in index.html.")
        html = html.replace(cdn, '<link rel="stylesheet" href="/assets/desktop-utilities.css">')
        index.write_text(html.replace('<script src="/tailwind-runtime-config.js"></script>', ''), encoding="utf-8")
        licenses = work / "licenses"
        licenses.mkdir()
        shutil.copyfile(ROOT / "LICENSE", licenses / "AlephEfes.txt")
        shutil.copyfile(Path(sys.base_prefix) / "LICENSE.txt", licenses / "Python.txt")
        for package in ["react", "react-dom", "scheduler", "@noble/hashes", "@vercel/analytics", "tailwindcss"]:
            name = package.replace("/", "-").lstrip("@")
            shutil.copyfile(ROOT / "node_modules" / package / "LICENSE", licenses / f"{name}.txt")
        subprocess.run([
            sys.executable, "-m", "PyInstaller", "--onefile", "--windowed", "--noupx",
            "--name", NAME, "--icon", str(ROOT / "public/icons/icon-192.png"),
            "--add-data", f"{site};site", "--add-data", f"{licenses};site/licenses",
            "--specpath", str(work), "--workpath", str(work / "work"), "--distpath", str(work / "out"),
            str(Path(__file__).with_name("launcher.py").resolve()),
        ], check=True, cwd=ROOT, env={**os.environ, "PYINSTALLER_CONFIG_DIR": str(work / "cache")})
        # A failed build leaves the previous working executable in place.
        output_dir.mkdir(parents=True, exist_ok=True)
        target = output_dir / f"{NAME}.exe"
        os.replace(work / "out" / target.name, target)
        print(f"Built {target}")


if __name__ == "__main__":
    main()
