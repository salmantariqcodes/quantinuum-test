#!/usr/bin/env python3
"""Build Sphinx search bundles into public/search/<subsite>/bundle.json."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from parse_sphinx_searchindex import parse_searchindex_file
from schema_v2 import build_bundle_v2


@dataclass
class Target:
    subsite: str
    repo_url: str
    repo_dirname: str
    path_prefix: str
    source_dir: str | None = None
    branch: str | None = None
    build_command: list[str] | None = None
    searchindex_path: str | None = None


def _run(cmd: list[str], *, cwd: Path | None = None) -> None:
    print(f"$ {' '.join(cmd)}")
    subprocess.run(cmd, check=True, cwd=cwd)


def _git_sync(repo_dir: Path, target: Target) -> None:
    if repo_dir.exists() and (repo_dir / ".git").exists():
        _run(["git", "-C", str(repo_dir), "fetch", "--all", "--prune"])
        if target.branch:
            _run(["git", "-C", str(repo_dir), "checkout", target.branch])
            _run(["git", "-C", str(repo_dir), "pull", "--ff-only", "origin", target.branch])
        else:
            _run(["git", "-C", str(repo_dir), "pull", "--ff-only"])
        _run(["git", "-C", str(repo_dir), "submodule", "update", "--init", "--recursive"])
        return

    clone_cmd = ["git", "clone", "--depth", "1"]
    if target.branch:
        clone_cmd.extend(["--branch", target.branch])
    clone_cmd.extend([target.repo_url, str(repo_dir)])
    _run(clone_cmd)
    _run(["git", "-C", str(repo_dir), "submodule", "update", "--init", "--recursive"])


def _find_conf_source(repo_dir: Path, configured_source: str | None) -> Path:
    if configured_source:
        explicit = (repo_dir / configured_source).resolve()
        if not (explicit / "conf.py").exists():
            raise FileNotFoundError(f"Configured source dir missing conf.py: {explicit}")
        return explicit

    if (repo_dir / "conf.py").exists():
        return repo_dir

    candidates = sorted(
        path.parent
        for path in repo_dir.rglob("conf.py")
        if ".git" not in path.parts and "_build" not in path.parts
    )
    if not candidates:
        raise FileNotFoundError(f"No conf.py found under {repo_dir}")
    return candidates[0]


def _run_sphinx_build(source_dir: Path, out_dir: Path) -> None:
    sphinx_bin = shutil.which("sphinx-build")
    if not sphinx_bin:
        raise RuntimeError(
            "sphinx-build is not installed. Install with `python3 -m pip install sphinx`."
        )
    out_dir.mkdir(parents=True, exist_ok=True)
    _run([sphinx_bin, "-b", "html", str(source_dir), str(out_dir)])


def _find_searchindex(start_dir: Path) -> Path:
    direct = start_dir / "searchindex.js"
    if direct.exists():
        return direct

    candidates = sorted(path for path in start_dir.rglob("searchindex.js"))
    if not candidates:
        raise FileNotFoundError(f"No searchindex.js found under {start_dir}")
    return candidates[0]


def _default_targets() -> list[Target]:
    return [
        Target(
            subsite="tket",
            repo_url="https://github.com/Quantinuum/pytket-docs.git",
            repo_dirname="pytket-docs",
            path_prefix="https://docs.quantinuum.com/tket/user-guide",
            build_command=["./build-docs.sh"],
            searchindex_path="docs/build/searchindex.js",
        ),
        # If you have a dedicated Nexus docs repo, pass --config to override this mapping.
        Target(
            subsite="nexus",
            repo_url="https://github.com/Quantinuum/guppy-docs.git",
            repo_dirname="nexus-docs",
            path_prefix="https://docs.quantinuum.com/guppy",
            source_dir="sphinx",
        ),
    ]


def _load_targets(config_path: Path | None) -> list[Target]:
    if config_path is None:
        return _default_targets()

    payload = json.loads(config_path.read_text(encoding="utf-8"))
    targets_raw = payload.get("targets")
    if not isinstance(targets_raw, list):
        raise ValueError("Config file must contain a `targets` array")

    targets: list[Target] = []
    for row in targets_raw:
        if not isinstance(row, dict):
            raise ValueError("Each target must be an object")
        build_command = row.get("build_command")
        if isinstance(build_command, str):
            build_command = ["bash", "-lc", build_command]
        if build_command is not None and not isinstance(build_command, list):
            raise ValueError("build_command must be a string or string[]")
        targets.append(
            Target(
                subsite=str(row["subsite"]),
                repo_url=str(row["repo_url"]),
                repo_dirname=str(row.get("repo_dirname", row["subsite"])),
                path_prefix=str(row.get("path_prefix", f"/{row['subsite']}")),
                source_dir=row.get("source_dir"),
                branch=row.get("branch"),
                build_command=build_command,
                searchindex_path=row.get("searchindex_path"),
            )
        )
    return targets


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, help="Optional JSON config file")
    parser.add_argument(
        "--workspace",
        type=Path,
        default=Path("sphinx"),
        help="Where repos and build outputs are stored",
    )
    parser.add_argument(
        "--public-search-dir",
        type=Path,
        default=Path("public/search"),
        help="Output base directory for generated bundles",
    )
    parser.add_argument(
        "--subsites",
        type=str,
        help="Comma-separated subset of targets to build",
    )
    parser.add_argument(
        "--skip-git",
        action="store_true",
        help="Skip clone/pull; use existing local repos",
    )
    parser.add_argument(
        "--skip-build",
        action="store_true",
        help="Skip sphinx-build; parse existing searchindex.js from build dir/repo",
    )
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parents[1]
    workspace = (repo_root / args.workspace).resolve()
    public_search_dir = (repo_root / args.public_search_dir).resolve()
    build_dir_root = workspace / "_build"
    workspace.mkdir(parents=True, exist_ok=True)
    build_dir_root.mkdir(parents=True, exist_ok=True)

    targets = _load_targets(args.config)
    if args.subsites:
        requested = {item.strip() for item in args.subsites.split(",") if item.strip()}
        targets = [target for target in targets if target.subsite in requested]

    if not targets:
        raise ValueError("No matching targets to build")

    for target in targets:
        print(f"\n=== Building {target.subsite} ===")
        repo_dir = workspace / target.repo_dirname
        target_build_dir = build_dir_root / target.subsite

        if not args.skip_git:
            _git_sync(repo_dir, target)
        elif not repo_dir.exists():
            raise FileNotFoundError(f"Repo dir does not exist with --skip-git: {repo_dir}")

        if not args.skip_build:
            if target.build_command:
                _run(target.build_command, cwd=repo_dir)
            else:
                source_dir = _find_conf_source(repo_dir, target.source_dir)
                print(f"Using Sphinx source: {source_dir}")
                _run_sphinx_build(source_dir, target_build_dir)

        searchindex_path: Path | None = None
        if target.searchindex_path:
            configured_index = (repo_dir / target.searchindex_path).resolve()
            if configured_index.exists():
                searchindex_path = configured_index
        if searchindex_path is None and target_build_dir.exists():
            try:
                searchindex_path = _find_searchindex(target_build_dir)
            except FileNotFoundError:
                searchindex_path = None
        if searchindex_path is None:
            searchindex_path = _find_searchindex(repo_dir)
        print(f"Parsing index: {searchindex_path}")

        sphinx_index = parse_searchindex_file(searchindex_path)
        bundle = build_bundle_v2(
            subsite=target.subsite,
            sphinx_index=sphinx_index,
            source_repo=target.repo_url,
            path_prefix=target.path_prefix,
        ).to_dict()

        out_file = public_search_dir / target.subsite / "bundle.json"
        out_file.parent.mkdir(parents=True, exist_ok=True)
        out_file.write_text(f"{json.dumps(bundle, indent=2)}\n", encoding="utf-8")
        print(f"Wrote {out_file} ({len(bundle.get('documents', []))} docs)")

    print("\nDone.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
