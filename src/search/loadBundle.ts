import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SearchBundle, SearchSubsite } from "@/search/types";

const bundleCache = new Map<SearchSubsite, SearchBundle>();

function isSearchBundle(input: unknown): input is SearchBundle {
  if (!input || typeof input !== "object") {
    return false;
  }

  const maybeBundle = input as Partial<SearchBundle>;
  return (
    typeof maybeBundle.subsite === "string" &&
    Array.isArray(maybeBundle.documents)
  );
}

export async function loadBundle(subsite: SearchSubsite): Promise<SearchBundle> {
  const cached = bundleCache.get(subsite);
  if (cached) {
    return cached;
  }

  const bundlePath = path.join(
    process.cwd(),
    "public",
    "search",
    subsite,
    "bundle.json",
  );
  const raw = await readFile(bundlePath, "utf-8");
  const parsed: unknown = JSON.parse(raw);

  if (!isSearchBundle(parsed)) {
    throw new Error(`Invalid bundle format for subsite: ${subsite}`);
  }

  bundleCache.set(subsite, parsed);
  return parsed;
}
