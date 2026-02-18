import type { SearchDocument, SearchResult } from "@/search/types";

const FIELD_WEIGHTS = {
  title: 6,
  breadcrumb: 3,
  snippet: 4,
  content: 1,
} as const;

type RankField = keyof typeof FIELD_WEIGHTS;

export interface RankingBreakdown {
  fieldScore: number;
  coverageBonus: number;
  phraseBonus: number;
  total: number;
  matchedTokenCount: number;
  tokenCount: number;
  fieldContributions: Record<RankField, number>;
}

export interface RankedWithBreakdown {
  result: SearchResult;
  breakdown: RankingBreakdown;
}

function tokenHits(text: string, token: string): number {
  const matches = text.toLowerCase().match(new RegExp(token, "g"));
  return matches?.length ?? 0;
}

function phraseBonusForDoc(
  fields: Record<RankField, string>,
  tokens: string[],
): number {
  if (tokens.length < 2) {
    return 0;
  }

  const phrase = tokens.join(" ");
  let bonus = 0;
  if (fields.title.includes(phrase)) {
    bonus += 14;
  }
  if (fields.snippet.includes(phrase)) {
    bonus += 10;
  }
  if (fields.breadcrumb.includes(phrase)) {
    bonus += 7;
  }
  if (fields.content.includes(phrase)) {
    bonus += 4;
  }
  return bonus;
}

function scoreDocument(
  doc: SearchDocument,
  tokens: string[],
): RankedWithBreakdown | null {
  const fields: Record<RankField, string> = {
    title: doc.title.toLowerCase(),
    breadcrumb: doc.breadcrumb.toLowerCase(),
    snippet: doc.snippet.toLowerCase(),
    content: (doc.content ?? "").toLowerCase(),
  };

  const fieldContributions: Record<RankField, number> = {
    title: 0,
    breadcrumb: 0,
    snippet: 0,
    content: 0,
  };
  const matchedTokens = tokens.filter((token) => {
    let matched = false;
    (Object.keys(FIELD_WEIGHTS) as RankField[]).forEach((field) => {
      const hits = tokenHits(fields[field], token);
      if (hits > 0) {
        matched = true;
        fieldContributions[field] += hits * FIELD_WEIGHTS[field];
      }
    });
    return matched;
  });

  const fieldScore = Object.values(fieldContributions).reduce(
    (acc, value) => acc + value,
    0,
  );
  if (fieldScore <= 0) {
    return null;
  }

  const coverageBonus = Math.round((matchedTokens.length / tokens.length) * 10);
  const phraseBonus = phraseBonusForDoc(fields, tokens);
  const total = fieldScore + coverageBonus + phraseBonus;

  return {
    result: {
      id: doc.id,
      title: doc.title,
      path: doc.path,
      breadcrumb: doc.breadcrumb,
      snippet: doc.snippet,
      score: total,
      matchedTokens,
    },
    breakdown: {
      fieldScore,
      coverageBonus,
      phraseBonus,
      total,
      matchedTokenCount: matchedTokens.length,
      tokenCount: tokens.length,
      fieldContributions,
    },
  };
}

export function rankDocumentsWithBreakdown(
  documents: SearchDocument[],
  tokens: string[],
  limit: number,
): RankedWithBreakdown[] {
  if (tokens.length === 0) {
    return [];
  }

  return documents
    .map((doc) => scoreDocument(doc, tokens))
    .filter((entry): entry is RankedWithBreakdown => entry !== null)
    .sort((a, b) => b.result.score - a.result.score)
    .slice(0, limit);
}

export function rankDocuments(
  documents: SearchDocument[],
  tokens: string[],
  limit: number,
): SearchResult[] {
  return rankDocumentsWithBreakdown(documents, tokens, limit).map(
    ({ result }) => result,
  );
}
