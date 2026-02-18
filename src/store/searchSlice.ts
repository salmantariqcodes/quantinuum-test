import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { SearchResult, SearchSubsite } from "@/search/types";

export interface SearchState {
  q: string;
  subsite: SearchSubsite;
  open: boolean;
  loading: boolean;
  results: SearchResult[];
  activeIndex: number;
  error: string | null;
}

const initialState: SearchState = {
  q: "",
  subsite: "nexus",
  open: false,
  loading: false,
  results: [],
  activeIndex: 0,
  error: null,
};

const searchSlice = createSlice({
  name: "search",
  initialState,
  reducers: {
    setQuery(state, action: PayloadAction<string>) {
      state.q = action.payload;
      if (!action.payload.trim()) {
        state.results = [];
        state.open = false;
        state.activeIndex = 0;
      }
    },
    setSubsite(state, action: PayloadAction<SearchSubsite>) {
      state.subsite = action.payload;
    },
    setOpen(state, action: PayloadAction<boolean>) {
      state.open = action.payload;
    },
    setActiveIndex(state, action: PayloadAction<number>) {
      const maxIndex = Math.max(state.results.length - 1, 0);
      state.activeIndex = Math.min(Math.max(action.payload, 0), maxIndex);
    },
    searchStarted(state) {
      state.loading = true;
      state.error = null;
    },
    searchSucceeded(state, action: PayloadAction<SearchResult[]>) {
      state.loading = false;
      state.results = action.payload;
      state.activeIndex = 0;
      state.open = action.payload.length > 0;
    },
    searchFailed(state, action: PayloadAction<string>) {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  setQuery,
  setSubsite,
  setOpen,
  setActiveIndex,
  searchStarted,
  searchSucceeded,
  searchFailed,
} = searchSlice.actions;

export default searchSlice.reducer;
