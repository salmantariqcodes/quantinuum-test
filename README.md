# Docs Search MVP

This repository contains a Next.js App Router search MVP with:
- server-side `/api/search`
- in-memory `/api/telemetry`
- Redux-driven search UI with keyboard support
- Sphinx `searchindex.js` to `bundle.json` conversion pipeline

## Run

```bash
npm run dev
```

Generate/update real bundles:

```bash
python3 scripts/build_indexes.py
```

Notes:
- If you already have `searchindex.js` files locally, use `--skip-build` and/or `--skip-git`.
- Default bundle output is `public/search/<subsite>/bundle.json`.

## Ranking Heuristics

Current ranking combines three parts:
- field boosts:
  - title: `6x` per token hit
  - snippet: `4x` per token hit
  - breadcrumb: `3x` per token hit
  - content: `1x` per token hit
- coverage bonus:
  - proportional bonus based on matched token coverage
  - `round((matched_tokens / total_tokens) * 10)`
- phrase bonus:
  - applies for multi-token queries when full phrase appears in fields
  - title `+14`, snippet `+10`, breadcrumb `+7`, content `+4`

## Limitations

- telemetry durability:
  - telemetry is module-memory only and resets on server restart/deploy
- fuzzy matching scope:
  - matching is token-based; no typo correction, stemming, or semantic search
- snippet quality:
  - snippet usefulness depends on text available in the indexed source fields
- build dependencies:
  - full Sphinx build requires target repo dependencies and `sphinx-build`

## Demo Pages

- `/search-demo`
  - focused keyboard behavior demo for dropdown interactions
- `/rank-demo`
  - score breakdown demo showing field score, coverage bonus, phrase bonus, and total
