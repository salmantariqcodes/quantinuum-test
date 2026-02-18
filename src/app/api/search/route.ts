import { NextResponse } from "next/server";
import { loadBundle } from "@/search/loadBundle";
import { rankDocuments } from "@/search/rank";
import { tokenize } from "@/search/tokenize";
import type { SearchApiResponse, SearchSubsite } from "@/search/types";

export const runtime = "nodejs";

const allowedSubsites: SearchSubsite[] = ["nexus", "tket"];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim();
    const subsiteParam = searchParams.get("subsite") ?? "nexus";
    const limitParam = Number.parseInt(searchParams.get("limit") ?? "8", 10);
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 20)
      : 8;

    if (!allowedSubsites.includes(subsiteParam as SearchSubsite)) {
      return NextResponse.json(
        { error: `Invalid subsite. Allowed: ${allowedSubsites.join(", ")}` },
        { status: 400 },
      );
    }

    if (!q) {
      const empty: SearchApiResponse = { results: [] };
      return NextResponse.json(empty);
    }

    const subsite = subsiteParam as SearchSubsite;
    const bundle = await loadBundle(subsite);
    const results = rankDocuments(bundle.documents, tokenize(q), limit);

    const response: SearchApiResponse = { results };
    return NextResponse.json(response);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to search bundle",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
