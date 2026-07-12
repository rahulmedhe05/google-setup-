import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";
import { requireUser } from "@/lib/require-user";

const parser = new XMLParser({ ignoreAttributes: false });

function toArray<T>(value: T | T[] | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

async function fetchAndParse(url: string): Promise<{ urls: string[]; sitemaps: string[] }> {
  const res = await fetch(url, { headers: { "User-Agent": "Index-Console/1.0" } });
  if (!res.ok) throw new Error(`Failed to fetch sitemap (${res.status})`);
  const xml = await res.text();
  const doc = parser.parse(xml);

  if (doc.urlset) {
    const urls = toArray(doc.urlset.url)
      .map((entry) => entry.loc)
      .filter((loc): loc is string => typeof loc === "string");
    return { urls, sitemaps: [] };
  }

  if (doc.sitemapindex) {
    const sitemaps = toArray(doc.sitemapindex.sitemap)
      .map((entry) => entry.loc)
      .filter((loc): loc is string => typeof loc === "string");
    return { urls: [], sitemaps };
  }

  return { urls: [], sitemaps: [] };
}

// Fetches a sitemap.xml (or sitemap index, one level deep) and returns the
// flat list of page URLs it contains.
export async function POST(request: NextRequest) {
  const { user, response } = await requireUser();
  if (!user) return response;

  const { sitemapUrl } = await request.json();
  if (!sitemapUrl || typeof sitemapUrl !== "string") {
    return NextResponse.json({ error: "sitemapUrl is required" }, { status: 400 });
  }

  try {
    const first = await fetchAndParse(sitemapUrl);
    if (first.urls.length > 0) {
      return NextResponse.json({ urls: first.urls });
    }

    // sitemap index: fetch each child sitemap (capped to keep this snappy)
    const children = first.sitemaps.slice(0, 25);
    const results = await Promise.all(
      children.map((child) => fetchAndParse(child).catch(() => ({ urls: [], sitemaps: [] }))),
    );
    const urls = results.flatMap((r) => r.urls);
    return NextResponse.json({ urls });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse sitemap" },
      { status: 400 },
    );
  }
}
