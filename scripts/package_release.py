from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
import json

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
DIST = ROOT / "dist"
ARCHIVE = DIST / f"bambu-mech-advisor-{VERSION}-offline.zip"
FILES = [
    "index.html",
    "three.min.js",
    "occt-js/occt-js.js",
    "occt-js/occt-js.wasm",
    "occt/occt-import-js.js",
    "occt/occt-import-js.wasm",
    "README.md",
    "README_EN.md",
    "CHANGELOG.md",
    "LICENSE",
    "THIRD_PARTY_NOTICES.md",
    "docs/USAGE.md",
    "docs/images/overview.png",
    "licenses/three.js-MIT.txt",
    "licenses/occt-js-NOTICE.txt",
    "licenses/occt-import-js-LGPL-2.1.md",
    "licenses/LGPL-2.1.txt",
]


def main():
    missing = [name for name in FILES if not (ROOT / name).is_file()]
    if missing:
        raise SystemExit("Missing release files: " + ", ".join(missing))
    DIST.mkdir(exist_ok=True)
    with ZipFile(ARCHIVE, "w", ZIP_DEFLATED, compresslevel=9) as bundle:
        for name in FILES:
            bundle.write(ROOT / name, f"bambu-mech-advisor-{VERSION}/{name}")
    digest = sha256(ARCHIVE.read_bytes()).hexdigest()
    (DIST / "SHA256SUMS.txt").write_text(f"{digest}  {ARCHIVE.name}\n", encoding="utf-8")
    print(f"Built {ARCHIVE.relative_to(ROOT)}")
    print(f"SHA256 {digest}")


if __name__ == "__main__":
    main()
