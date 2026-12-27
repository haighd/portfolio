"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Search, X, FileText, Folder, Briefcase, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFocusTrap } from "@/hooks/use-focus-trap";

// Search configuration constants
const DEBOUNCE_DELAY_MS = 200;
const MAX_SEARCH_RESULTS = 10;

interface PagefindSection {
  url: string;
  excerpt: string;
  weighted_locations: { balanced_score: number }[];
}

interface PagefindResult {
  url: string;
  meta: {
    title?: string;
    type?: string;
  };
  excerpt: string;
  // The page's sections that match. One starts at each heading that has an id.
  sub_results: PagefindSection[];
}

interface PagefindSearchResult {
  id: string;
  data: () => Promise<PagefindResult>;
}

interface PagefindResponse {
  results: PagefindSearchResult[];
}

interface Pagefind {
  search: (query: string) => Promise<PagefindResponse>;
  destroy: () => Promise<void>;
}

type FindPages = (query: string) => Promise<PagefindResult[]>;

// Pagefind keeps a failed start, so every later search would fail too.
// After any failure, even in a search that was closed, reset it before the next search.
function createFindPages(pagefind: Pagefind): FindPages {
  let failed = false;
  let ready = Promise.resolve();
  return async (query) => {
    if (failed) {
      failed = false;
      ready = pagefind.destroy();
    }
    try {
      await ready;
      const { results } = await pagefind.search(query);
      return await Promise.all(
        results.slice(0, MAX_SEARCH_RESULTS).map((result) => result.data())
      );
    } catch (error) {
      failed = true;
      throw error;
    }
  };
}

interface SearchResult {
  url: string;
  title: string;
  excerpt: string;
  type: "blog" | "project" | "page";
}

function normalizePagefindUrl(url: string) {
  if (!url.startsWith("/")) return url;

  const [pathWithQuery = "", hash = ""] = url.split("#");
  const [path = "", query = ""] = pathWithQuery.split("?");

  let normalized = path;
  if (normalized.endsWith("/index.html")) {
    normalized = normalized.slice(0, -"/index.html".length) || "/";
  } else if (normalized.endsWith(".html")) {
    normalized = normalized.slice(0, -".html".length) || "/";
  }

  const queryPart = query ? `?${query}` : "";
  const hashPart = hash ? `#${hash}` : "";
  return `${normalized}${queryPart}${hashPart}`;
}

// Pagefind puts the match about 15 words in, past the two lines that a phone shows.
// Start at most four words before it instead.
function startNearMatch(excerpt: string) {
  const match = excerpt.indexOf("<mark>");
  const before = excerpt.slice(0, Math.max(match, 0)).trim().split(/\s+/);
  if (before.length <= 4) return excerpt;
  return `… ${before.slice(-4).join(" ")} ${excerpt.slice(match)}`;
}

// The section that matches best, or the whole page if none does
function bestSection(page: PagefindResult) {
  const score = (section: PagefindSection) =>
    section.weighted_locations.reduce(
      (sum, word) => sum + word.balanced_score,
      0
    );
  return page.sub_results.reduce<PagefindSection | undefined>(
    (best, section) =>
      best && score(best) >= score(section) ? best : section,
    undefined
  ) ?? page;
}

function getResultType(meta?: PagefindResult["meta"]): SearchResult["type"] {
  if (meta?.type === "blog") return "blog";
  if (meta?.type === "project") return "project";
  return "page";
}

function getTypeIcon(type: SearchResult["type"]) {
  switch (type) {
    case "blog":
      return FileText;
    case "project":
      return Folder;
    default:
      return Briefcase;
  }
}

function getTypeLabel(type: SearchResult["type"]) {
  switch (type) {
    case "blog":
      return "Blog";
    case "project":
      return "Project";
    default:
      return "Page";
  }
}

interface SearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SearchDialogContentProps {
  findPages: FindPages | null;
  loadFailed: boolean;
  onOpenChange: (open: boolean) => void;
}

// Mounted only while the dialog is open, so each opening starts with fresh state
function SearchDialogContent({
  findPages,
  loadFailed,
  onOpenChange,
}: SearchDialogContentProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [searchFailed, setSearchFailed] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const resultsContainerRef = React.useRef<HTMLDivElement>(null);
  const dialogRef = React.useRef<HTMLDivElement>(null);

  // Trap focus within dialog and restore on close
  useFocusTrap(dialogRef, true);

  // Focus input when dialog opens
  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Search when query changes
  React.useEffect(() => {
    // Set when the query changes, so a slow earlier search can't replace newer results
    let cancelled = false;
    const search = async () => {
      if (!findPages || !query.trim()) {
        setResults([]);
        setSearchFailed(false);
        // Still loading if there's a query and the search index is on its way
        setIsLoading(!!query.trim() && !loadFailed);
        return;
      }

      setIsLoading(true);
      setSearchFailed(false);
      try {
        const searchResults = (await findPages(query)).map((page) => {
          const section = bestSection(page);
          return {
            url: normalizePagefindUrl(section.url),
            title: page.meta?.title || "Untitled",
            excerpt: startNearMatch(section.excerpt),
            type: getResultType(page.meta),
          };
        });
        if (cancelled) return;
        setResults(searchResults);
        setSelectedIndex(0);
      } catch (error) {
        if (cancelled) return;
        console.error("Search error:", error);
        setResults([]);
        setSearchFailed(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    const debounce = setTimeout(search, DEBOUNCE_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(debounce);
    };
  }, [query, findPages, loadFailed]);

  // Scroll selected result into view
  React.useEffect(() => {
    if (resultsContainerRef.current?.children[selectedIndex]) {
      resultsContainerRef.current.children[selectedIndex].scrollIntoView({
        block: "nearest",
      });
    }
  }, [selectedIndex]);

  // Handle keyboard navigation within dialog
  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Guard: don't navigate if no results
    if (
      results.length === 0 &&
      (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter")
    ) {
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
        e.preventDefault();
        // Until the search is done, the list still shows results for the old words
        if (!isLoading && query.trim() && results[selectedIndex]) {
          navigateToResult(results[selectedIndex]);
        }
        break;
    }
  };

  const navigateToResult = (result: SearchResult) => {
    // Close now, not after the click. Closing returns focus to the earlier element,
    // which would scroll the page away from a section that's already open.
    flushSync(() => onOpenChange(false));
    // Only the browser's own navigation opens a closed list, such as all skills,
    // to show a section inside it
    if (result.url.includes("#")) window.location.assign(result.url);
    else router.push(result.url);
  };

  let status = "";
  if (query.trim() && !isLoading) {
    if (results.length > 0) {
      status = `${results.length} result${results.length === 1 ? "" : "s"}`;
    } else if (loadFailed || searchFailed) {
      status = "Search isn't working right now. Close search and open it again, or reload the page.";
    } else {
      status = `No results found for "${query}"`;
    }
  }

  return (
    <div
      // In front of the header, which is z-50 and comes later in the page
      className="fixed inset-0 z-60"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
    >
      {/* Backdrop */}
      <div
        className="bg-background/80 fixed inset-0 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div className="fixed top-[20%] left-1/2 w-full max-w-lg -translate-x-1/2 px-4 [@media(max-height:20rem)]:top-0">
        <div
          ref={dialogRef}
          // Keeps focus in the dialog when you click its text
          tabIndex={-1}
          // Stays on the screen: the message or the results shrink and scroll
          className="border-border bg-background flex max-h-[78dvh] flex-col overflow-hidden rounded-lg border shadow-lg [@media(max-height:20rem)]:max-h-dvh"
        >
          {/* Search input */}
          <div className="border-border flex shrink-0 items-center border-b px-4">
            <Search
              className="text-muted-foreground h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            {/* iPhones zoom in on text boxes with text smaller than 16px */}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                // Now, not after the debounce, so "No results found" doesn't flash
                setIsLoading(!!e.target.value.trim() && !loadFailed);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search..."
              className="placeholder:text-muted-foreground h-12 min-w-0 flex-1 bg-transparent px-3 text-sm -outline-offset-2! pointer-coarse:text-base"
              aria-label="Search"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="search-results"
              aria-expanded={results.length > 0}
              aria-activedescendant={
                results.length > 0
                  ? `search-result-${selectedIndex}`
                  : undefined
              }
            />
            {isLoading && (
              <Loader2
                className="text-muted-foreground h-5 w-5 animate-spin"
                aria-hidden="true"
              />
            )}
            <button
              onClick={() => onOpenChange(false)}
              className="text-muted-foreground hover:bg-muted hover:text-foreground -mr-2 rounded p-3"
              aria-label="Close search"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Always mounted, so screen readers announce each change */}
          <p
            role="status"
            // So a keyboard can scroll it
            tabIndex={status && results.length === 0 ? 0 : undefined}
            className={
              status && results.length === 0
                ? "text-muted-foreground max-h-[300px] overflow-y-auto px-4 py-8 text-center text-sm -outline-offset-2! wrap-anywhere [@media(max-height:20rem)]:py-0"
                : "sr-only"
            }
          >
            {status}
          </p>

          {/* Results, with the same height limit */}
          <div
            ref={resultsContainerRef}
            id="search-results"
            className="max-h-[300px] overflow-y-auto"
            role="listbox"
            aria-label="Search results"
          >
            {results.map((result, index) => {
              const Icon = getTypeIcon(result.type);
              return (
                <button
                  key={result.url}
                  id={`search-result-${index}`}
                  onClick={() => navigateToResult(result)}
                  // Not onMouseEnter: arrow keys scroll the list under a resting mouse
                  onMouseMove={() => setSelectedIndex(index)}
                  role="option"
                  aria-selected={index === selectedIndex}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors",
                    index === selectedIndex && "bg-muted"
                  )}
                >
                  <Icon
                    className="text-muted-foreground mt-0.5 h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">
                        {result.title}
                      </span>
                      <span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 py-0.5 text-xs">
                        {getTypeLabel(result.type)}
                      </span>
                    </div>
                    <p
                      className="text-muted-foreground mt-0.5 line-clamp-2 text-sm"
                      dangerouslySetInnerHTML={{ __html: result.excerpt }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer hint. A short screen needs the room. */}
          <div className="border-border text-muted-foreground flex shrink-0 items-center justify-between border-t px-4 py-2 text-xs [@media(max-height:20rem)]:hidden">
            <span>
              <kbd className="border-border rounded border px-1.5 py-0.5 font-mono">
                ↑↓
              </kbd>{" "}
              to navigate
            </span>
            <span>
              <kbd className="border-border rounded border px-1.5 py-0.5 font-mono">
                ↵
              </kbd>{" "}
              to select
            </span>
            <span>
              <kbd className="border-border rounded border px-1.5 py-0.5 font-mono">
                esc
              </kbd>{" "}
              to close
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SearchDialog({ open, onOpenChange }: SearchDialogProps) {
  const [findPages, setFindPages] = React.useState<FindPages | null>(null);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const failedLoads = React.useRef(0);

  // Load Pagefind on mount. If that failed, try again when search opens or closes.
  React.useEffect(() => {
    if (findPages) return;
    // Set when a newer try starts, so this one's failure no longer counts
    let replaced = false;
    async function loadPagefind() {
      if (typeof window === "undefined") return;

      setLoadFailed(false);
      try {
        // Use dynamic import to bypass Next.js bundler
        // Older Chrome and Firefox remember a failed address, so a retry needs a new one
        const retry = failedLoads.current;
        const pagefindPath = `/pagefind/pagefind.js${retry ? `?retry=${retry}` : ""}`;
        const pf = await (Function(
          `return import("${pagefindPath}")`
        )() as Promise<Pagefind>);
        // A function in a function, because React would call a plain one
        setFindPages(() => createFindPages(pf));
      } catch {
        failedLoads.current++;
        if (replaced) return;
        console.warn("Pagefind not available - search will not work");
        setLoadFailed(true);
      }
    }
    loadPagefind();
    return () => {
      replaced = true;
    };
  }, [open, findPages]);

  // Global keyboard shortcuts
  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (open && e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
      // Caps Lock makes this "K" on Windows. Ctrl+Shift+K belongs to the browser.
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <SearchDialogContent
      findPages={findPages}
      loadFailed={loadFailed && !findPages}
      onOpenChange={onOpenChange}
    />
  );
}
