"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/store/store";
import {
  searchFailed,
  searchStarted,
  searchSucceeded,
  setActiveIndex,
  setOpen,
  setQuery,
  setSubsite,
} from "@/store/searchSlice";
import { SearchResultsDropdown } from "@/app/components/SearchResultsDropdown";
import type { SearchApiResponse, SearchResult, SearchSubsite } from "@/search/types";

async function sendTelemetry(payload: Record<string, unknown>) {
  await fetch("/api/telemetry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function SearchBox() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { q, subsite, results, activeIndex, open, loading } = useSelector(
    (state: RootState) => state.search,
  );

  useEffect(() => {
    const query = q.trim();
    if (!query) {
      dispatch(searchSucceeded([]));
      dispatch(setOpen(false));
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      dispatch(searchStarted());
      try {
        const params = new URLSearchParams({
          q: query,
          subsite,
          limit: "8",
        });
        const response = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Search request failed with status ${response.status}`);
        }
        const data = (await response.json()) as SearchApiResponse;
        dispatch(searchSucceeded(data.results));

        void sendTelemetry({
          type: "search_performed",
          q: query,
          subsite,
          result_count: data.results.length,
        });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        dispatch(searchFailed(error instanceof Error ? error.message : "Search failed"));
      }
    }, 180);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [q, subsite, dispatch]);

  function selectResult(result: SearchResult, index: number) {
    dispatch(setOpen(false));
    void sendTelemetry({
      type: "result_selected",
      q,
      subsite,
      result_id: result.id,
      rank: index + 1,
    });
    if (/^https?:\/\//i.test(result.path)) {
      window.location.assign(result.path);
      return;
    }
    router.push(result.path);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || results.length === 0) {
      if (event.key === "Escape") {
        dispatch(setOpen(false));
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      dispatch(setActiveIndex(activeIndex + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      dispatch(setActiveIndex(activeIndex - 1));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const selected = results[activeIndex];
      if (selected) {
        selectResult(selected, activeIndex);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      dispatch(setOpen(false));
    }
  }

  return (
    <div className="relative w-full max-w-2xl">
      <div className="flex items-center gap-2">
        <select
          value={subsite}
          aria-label="Search subsite"
          className="h-10 rounded-md border border-border bg-white px-2 text-sm text-slate-800"
          onChange={(event) => {
            dispatch(setSubsite(event.target.value as SearchSubsite));
          }}
        >
          <option value="nexus">Nexus</option>
          <option value="tket">TKET</option>
        </select>
        <input
          value={q}
          type="search"
          placeholder="Search docs..."
          onChange={(event) => dispatch(setQuery(event.target.value))}
          onFocus={() => dispatch(setOpen(results.length > 0))}
          onKeyDown={onKeyDown}
          className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-slate-400 focus:outline-none"
        />
      </div>
      {loading && (
        <p className="mt-1 text-xs text-slate-500" role="status">
          Searching...
        </p>
      )}
      <SearchResultsDropdown
        open={open}
        results={results}
        activeIndex={activeIndex}
        onHover={(index) => dispatch(setActiveIndex(index))}
        onSelect={selectResult}
      />
    </div>
  );
}
