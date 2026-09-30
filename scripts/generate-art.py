#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_GENERATOR_DIR = "~/Projects/shed-dev-sprites"
DEFAULT_OUT_DIR = REPO_ROOT / "src" / "assets" / "art"


def build_manifest_entry(filename: str, sprite) -> dict:
    return {
        "file": filename,
        "seed": sprite.seed,
        "type": sprite.type,
        "size": list(sprite.size),
        "spec": sprite.spec,
        "pixel_hash": sprite.pixel_hash,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate deterministic in-game art from a local Shed Dev Sprites checkout"
    )
    parser.add_argument(
        "--generator-dir",
        default=DEFAULT_GENERATOR_DIR,
        help="Path to a local shed-dev-sprites checkout (default: %(default)s)",
    )
    parser.add_argument(
        "--out-dir",
        default=str(DEFAULT_OUT_DIR),
        help="Output directory for generated PNGs and manifest (default: %(default)s)",
    )
    args = parser.parse_args()

    generator_dir = Path(args.generator_dir).expanduser().resolve()
    out_dir = Path(args.out_dir).expanduser().resolve()

    if not (generator_dir / "generator" / "sprites").is_dir():
        print(
            f"error: {generator_dir} does not look like a shed-dev-sprites checkout "
            "(missing generator/sprites/)",
            file=sys.stderr,
        )
        return 1

    commit = subprocess.run(
        ["git", "-C", str(generator_dir), "rev-parse", "HEAD"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()

    sys.path.insert(0, str(generator_dir))
    try:
        from generator.sprites import DungeonSpriteGenerator, TileSpriteGenerator
    except ImportError as exc:
        print(f"error: failed to import generator package: {exc}", file=sys.stderr)
        return 1

    out_dir.mkdir(parents=True, exist_ok=True)

    jobs = [
        ("soil.png", lambda: TileSpriteGenerator().generate(847, kind="dirt", mask=15)),
        ("moss.png", lambda: TileSpriteGenerator().generate(1204847, kind="moss", mask=15)),
        ("cave.png", lambda: DungeonSpriteGenerator().generate(847)),
    ]

    manifest = {
        "generator": {
            "tool": "shed-dev-sprites",
            "license": "Apache-2.0",
            "commit": commit,
        },
        "assets": [],
    }

    for filename, produce in jobs:
        sprite = produce()
        target = out_dir / filename
        target.write_bytes(sprite.png_bytes())
        entry = build_manifest_entry(filename, sprite)
        manifest["assets"].append(entry)
        print(f"wrote {target} (seed={sprite.seed}, hash={sprite.pixel_hash})")

    manifest_path = out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")
    print(f"wrote {manifest_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
