export type StatusLabel =
  | "Indexed"
  | "Not indexed"
  | "Crawled, not indexed"
  | "Blocked"
  | "Error"
  | "Unknown";

export interface DecodedInspection {
  statusLabel: StatusLabel;
  reason: string;
}

const FETCH_FAILURE_REASONS: Record<string, string> = {
  SOFT_404: "Google treats this page as a soft 404",
  NOT_FOUND: "Page returned 404 Not Found",
  ACCESS_DENIED: "Google was denied access (401/403) while crawling",
  SERVER_ERROR: "Server returned an error (5xx) during crawl",
  REDIRECT_ERROR: "Redirect error while crawling",
  ACCESS_FORBIDDEN: "Access forbidden while crawling",
  BLOCKED_4XX: "Blocked with a 4xx response during crawl",
  INTERNAL_CRAWL_ERROR: "Google encountered an internal crawl error",
  INVALID_URL: "URL is invalid",
};

export function decodeInspection(result: {
  verdict?: string | null;
  coverageState?: string | null;
  robotsTxtState?: string | null;
  indexingState?: string | null;
  pageFetchState?: string | null;
}): DecodedInspection {
  const { verdict, coverageState, robotsTxtState, indexingState, pageFetchState } = result;

  if (verdict === "PASS") {
    return { statusLabel: "Indexed", reason: coverageState ?? "Submitted and indexed" };
  }

  if (robotsTxtState === "DISALLOWED" || indexingState === "BLOCKED_BY_ROBOTS_TXT") {
    return { statusLabel: "Blocked", reason: "Blocked by robots.txt" };
  }
  if (indexingState === "BLOCKED_BY_META_TAG") {
    return { statusLabel: "Blocked", reason: "Page has a noindex meta tag or header" };
  }
  if (indexingState === "BLOCKED_BY_HTTP_HEADER") {
    return { statusLabel: "Blocked", reason: "Blocked by an X-Robots-Tag HTTP header" };
  }
  if (pageFetchState && pageFetchState !== "SUCCESSFUL") {
    return {
      statusLabel: "Error",
      reason: FETCH_FAILURE_REASONS[pageFetchState] ?? `Fetch failed: ${pageFetchState}`,
    };
  }
  if (coverageState) {
    const lower = coverageState.toLowerCase();
    if (lower.includes("crawled") && lower.includes("not indexed")) {
      return { statusLabel: "Crawled, not indexed", reason: coverageState };
    }
    return { statusLabel: "Not indexed", reason: coverageState };
  }
  return { statusLabel: "Unknown", reason: "No inspection data returned" };
}
