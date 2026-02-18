export type SearchSubsite = "nexus" | "tket";

export interface SearchDocument {
  id: string;
  title: string;
  path: string;
  breadcrumb: string;
  snippet: string;
  content?: string;
}

export interface SearchBundle {
  subsite: SearchSubsite;
  documents: SearchDocument[];
}

export interface SearchResult {
  id: string;
  title: string;
  path: string;
  breadcrumb: string;
  snippet: string;
  score: number;
  matchedTokens: string[];
}

export interface SearchApiResponse {
  results: SearchResult[];
}

export type TelemetryEvent =
  | {
      type: "search_performed";
      q: string;
      subsite: SearchSubsite;
      result_count: number;
      ts?: string;
    }
  | {
      type: "result_selected";
      q: string;
      subsite: SearchSubsite;
      result_id: string;
      rank: number;
      ts?: string;
    };
