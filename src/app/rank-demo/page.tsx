import { loadBundle } from "@/search/loadBundle";
import { rankDocumentsWithBreakdown } from "@/search/rank";
import { tokenize } from "@/search/tokenize";
import type { SearchSubsite } from "@/search/types";

const allowedSubsites: SearchSubsite[] = ["nexus", "tket"];

function parseSubsite(input: string | undefined): SearchSubsite {
  if (input && allowedSubsites.includes(input as SearchSubsite)) {
    return input as SearchSubsite;
  }
  return "nexus";
}

function parseLimit(input: string | undefined): number {
  const value = Number.parseInt(input ?? "8", 10);
  if (!Number.isFinite(value)) {
    return 8;
  }
  return Math.min(Math.max(value, 1), 20);
}

export default async function RankDemoPage({
  searchParams,
}: {
  searchParams?: {
    q?: string;
    subsite?: string;
    limit?: string;
  };
}) {
  const q = (searchParams?.q ?? "").trim();
  const subsite = parseSubsite(searchParams?.subsite);
  const limit = parseLimit(searchParams?.limit);

  const bundle = await loadBundle(subsite);
  const tokens = tokenize(q);
  const ranked = q ? rankDocumentsWithBreakdown(bundle.documents, tokens, limit) : [];

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Rank Demo</h1>
      <p className="mt-2 text-sm text-slate-600">
        This page shows score breakdowns for field boosts, coverage bonus, and
        phrase bonus.
      </p>

      <form className="mt-6 grid gap-3 rounded-lg border border-slate-200 p-4 md:grid-cols-4">
        <input
          name="q"
          defaultValue={q}
          placeholder="search query"
          className="h-10 rounded border border-slate-300 px-3 text-sm md:col-span-2"
        />
        <select
          name="subsite"
          defaultValue={subsite}
          className="h-10 rounded border border-slate-300 px-2 text-sm"
        >
          <option value="nexus">Nexus</option>
          <option value="tket">TKET</option>
        </select>
        <input
          name="limit"
          type="number"
          min={1}
          max={20}
          defaultValue={limit}
          className="h-10 rounded border border-slate-300 px-3 text-sm"
        />
        <button
          type="submit"
          className="h-10 rounded bg-slate-900 px-4 text-sm font-medium text-white md:col-span-4 md:w-fit"
        >
          Re-rank
        </button>
      </form>

      {q ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-slate-600">
            Query tokens:{" "}
            <code>{tokens.length > 0 ? tokens.join(", ") : "(none)"}</code>
          </p>
          {ranked.length === 0 ? (
            <p className="rounded border border-slate-200 p-3 text-sm text-slate-700">
              No ranked results found.
            </p>
          ) : null}
          {ranked.map(({ result, breakdown }) => (
            <article
              key={result.id}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <h2 className="text-base font-semibold">{result.title}</h2>
              <p className="mt-1 text-xs text-slate-500">{result.path}</p>
              <p className="mt-2 text-sm text-slate-700">{result.snippet}</p>

              <div className="mt-3 grid gap-2 text-xs text-slate-700 md:grid-cols-3">
                <p>
                  field score: <strong>{breakdown.fieldScore}</strong>
                </p>
                <p>
                  coverage bonus: <strong>{breakdown.coverageBonus}</strong>
                </p>
                <p>
                  phrase bonus: <strong>{breakdown.phraseBonus}</strong>
                </p>
                <p>
                  matched tokens:{" "}
                  <strong>
                    {breakdown.matchedTokenCount}/{breakdown.tokenCount}
                  </strong>
                </p>
                <p className="md:col-span-2">
                  total score: <strong>{breakdown.total}</strong>
                </p>
              </div>

              <p className="mt-3 text-xs text-slate-600">
                field boosts (title / breadcrumb / snippet / content):{" "}
                <code>
                  {breakdown.fieldContributions.title} /{" "}
                  {breakdown.fieldContributions.breadcrumb} /{" "}
                  {breakdown.fieldContributions.snippet} /{" "}
                  {breakdown.fieldContributions.content}
                </code>
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-6 rounded border border-slate-200 p-3 text-sm text-slate-700">
          Enter a query to inspect ranking details.
        </p>
      )}
    </main>
  );
}
