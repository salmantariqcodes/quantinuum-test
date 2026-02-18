#!/usr/bin/env python3
"""Transform parsed Sphinx search index into search bundle schema v2."""

from __future__ import annotations

from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from typing import Any


def _iter_doc_indices(value: Any):
    if isinstance(value, int):
        yield value
        return

    if isinstance(value, list):
        for item in value:
            if isinstance(item, int):
                yield item
            elif isinstance(item, list) and item and isinstance(item[0], int):
                yield item[0]


def _normalize_label(value: str) -> str:
    parts = value.replace("_", " ").replace("-", " ").strip().split()
    return " ".join(word.capitalize() for word in parts)


def _join_path(prefix: str, suffix: str) -> str:
    clean_prefix = prefix.rstrip("/")
    clean_suffix = suffix.lstrip("/")
    if not clean_suffix:
        return f"{clean_prefix}/"
    return f"{clean_prefix}/{clean_suffix}"


def _build_path(path_prefix: str, docname: str) -> str:
    clean = docname.strip("/")
    if clean == "index":
        return _join_path(path_prefix, "")
    if clean.endswith("/index"):
        return _join_path(path_prefix, f"{clean[:-6]}/")
    return _join_path(path_prefix, f"{clean}.html")


def _build_breadcrumb(subsite: str, docname: str) -> str:
    clean = docname.strip("/")
    parts = [_normalize_label(subsite)]
    if clean and clean != "index":
        if clean.endswith("/index"):
            clean = clean[:-6]
        for segment in clean.split("/"):
            if segment:
                parts.append(_normalize_label(segment))
    return " > ".join(parts)


@dataclass
class BundleDocument:
    id: str
    title: str
    path: str
    breadcrumb: str
    snippet: str
    content: str


@dataclass
class BundleV2:
    schema_version: str
    subsite: str
    generated_at: str
    source_repo: str
    documents: list[BundleDocument]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def build_bundle_v2(
    *,
    subsite: str,
    sphinx_index: dict[str, Any],
    source_repo: str,
    path_prefix: str,
) -> BundleV2:
    docnames_raw = sphinx_index.get("docnames", [])
    titles_raw = sphinx_index.get("titles", [])
    if not isinstance(docnames_raw, list) or not isinstance(titles_raw, list):
        raise ValueError("Sphinx index missing docnames/titles lists")

    docnames = [str(item) for item in docnames_raw]
    titles = [str(item) for item in titles_raw]
    document_count = len(docnames)
    token_sets = [set() for _ in range(document_count)]

    for token_source in ("terms", "titleterms"):
        raw_map = sphinx_index.get(token_source, {})
        if not isinstance(raw_map, dict):
            continue
        for token, raw_indices in raw_map.items():
            token_text = str(token).strip().lower()
            if len(token_text) < 2:
                continue
            for doc_idx in _iter_doc_indices(raw_indices):
                if 0 <= doc_idx < document_count:
                    token_sets[doc_idx].add(token_text)

    documents: list[BundleDocument] = []
    for idx, docname in enumerate(docnames):
        title = titles[idx] if idx < len(titles) and titles[idx] else _normalize_label(docname)
        tokens = sorted(token_sets[idx])
        keywords = ", ".join(tokens[:18])
        snippet = (
            f"{title}. Keywords: {keywords}."
            if keywords
            else f"{title}. No extracted keywords."
        )
        content = " ".join(tokens[:120])

        documents.append(
            BundleDocument(
                id=f"{subsite}:{docname}",
                title=title,
                path=_build_path(path_prefix, docname),
                breadcrumb=_build_breadcrumb(subsite, docname),
                snippet=snippet,
                content=content,
            )
        )

    return BundleV2(
        schema_version="2.0",
        subsite=subsite,
        generated_at=datetime.now(timezone.utc).isoformat(),
        source_repo=source_repo,
        documents=documents,
    )
