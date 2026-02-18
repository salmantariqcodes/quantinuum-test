"use client";

import type { SearchResult } from "@/search/types";

interface SearchResultsDropdownProps {
  open: boolean;
  results: SearchResult[];
  activeIndex: number;
  onHover: (index: number) => void;
  onSelect: (result: SearchResult, index: number) => void;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightText(text: string, tokens: string[]) {
  if (tokens.length === 0) {
    return text;
  }

  const pattern = tokens.map(escapeRegex).join("|");
  const regex = new RegExp(`(${pattern})`, "gi");
  const parts = text.split(regex);

  return parts.map((part, index) => {
    const isMatch = tokens.some(
      (token) => token.toLowerCase() === part.toLowerCase(),
    );
    if (isMatch) {
      return (
        <mark key={`${part}-${index}`} className="rounded bg-amber-200 px-0.5">
          {part}
        </mark>
      );
    }

    return <span key={`${part}-${index}`}>{part}</span>;
  });
}

export function SearchResultsDropdown({
  open,
  results,
  activeIndex,
  onHover,
  onSelect,
}: SearchResultsDropdownProps) {
  if (!open || results.length === 0) {
    return null;
  }

  return (
    <ul className="absolute z-20 mt-2 max-h-96 w-full overflow-y-auto rounded-md border border-border bg-white p-1 shadow-lg">
      {results.map((result, index) => {
        const isActive = activeIndex === index;
        return (
          <li key={result.id}>
            <button
              type="button"
              onMouseEnter={() => onHover(index)}
              onClick={() => onSelect(result, index)}
              className={`w-full rounded-md px-3 py-2 text-left ${
                isActive ? "bg-slate-100" : "hover:bg-slate-50"
              }`}
            >
              <p className="text-sm font-semibold leading-tight text-slate-900">
                {highlightText(result.title, result.matchedTokens)}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">{result.breadcrumb}</p>
              <p className="mt-1 text-xs leading-snug text-slate-700">
                {highlightText(result.snippet, result.matchedTokens)}
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-500">
                score {result.score}
              </p>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
