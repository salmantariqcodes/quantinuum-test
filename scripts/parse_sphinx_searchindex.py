#!/usr/bin/env python3
"""Parse Sphinx searchindex.js into a Python dict."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path
from typing import Any


def _extract_object_literal(js_source: str) -> str:
    marker_positions = [js_source.find("Search.setIndex("), js_source.find("setIndex(")]
    marker_positions = [pos for pos in marker_positions if pos != -1]
    start_search = min(marker_positions) if marker_positions else 0

    brace_start = js_source.find("{", start_search)
    if brace_start == -1:
        raise ValueError("Could not find object literal in searchindex.js")

    depth = 0
    in_string = False
    quote_char = ""
    escaped = False

    for idx in range(brace_start, len(js_source)):
        char = js_source[idx]
        if in_string:
            if escaped:
                escaped = False
                continue
            if char == "\\":
                escaped = True
                continue
            if char == quote_char:
                in_string = False
            continue

        if char in {"'", '"'}:
            in_string = True
            quote_char = char
            continue

        if char == "{":
            depth += 1
            continue
        if char == "}":
            depth -= 1
            if depth == 0:
                return js_source[brace_start : idx + 1]

    raise ValueError("Unbalanced braces while extracting search index payload")


def _parse_with_node(searchindex_path: Path) -> dict[str, Any]:
    node_script = r"""
const fs = require("node:fs");
const vm = require("node:vm");

const filename = process.argv[1];
const source = fs.readFileSync(filename, "utf8");
let parsed = null;

const context = {
  Search: {
    setIndex: (obj) => {
      parsed = obj;
    },
  },
  setIndex: (obj) => {
    parsed = obj;
  },
};

vm.createContext(context);
vm.runInContext(source, context, { timeout: 5000, filename });

if (parsed === null) {
  throw new Error("searchindex.js did not call Search.setIndex(...)");
}

process.stdout.write(JSON.stringify(parsed));
"""
    completed = subprocess.run(
        ["node", "-e", node_script, str(searchindex_path)],
        check=True,
        capture_output=True,
        text=True,
    )
    parsed = json.loads(completed.stdout)
    if not isinstance(parsed, dict):
        raise ValueError("Parsed Sphinx index is not an object")
    return parsed


def _parse_with_python_fallback(js_source: str) -> dict[str, Any]:
    payload = _extract_object_literal(js_source)
    payload = re.sub(r"([{\[,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)", r'\1"\2"\3', payload)
    payload = re.sub(r",(\s*[}\]])", r"\1", payload)
    payload = payload.replace("'", '"')

    parsed = json.loads(payload)
    if not isinstance(parsed, dict):
        raise ValueError("Parsed Sphinx index is not an object")
    return parsed


def parse_searchindex_file(searchindex_path: Path) -> dict[str, Any]:
    js_source = searchindex_path.read_text(encoding="utf-8")
    try:
        return _parse_with_node(searchindex_path)
    except Exception:
        return _parse_with_python_fallback(js_source)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("searchindex", type=Path, help="Path to searchindex.js")
    parser.add_argument(
        "--out",
        type=Path,
        help="Output JSON path (defaults to stdout)",
    )
    args = parser.parse_args()

    parsed = parse_searchindex_file(args.searchindex)
    rendered = json.dumps(parsed, indent=2, sort_keys=True)
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(f"{rendered}\n", encoding="utf-8")
    else:
        print(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
