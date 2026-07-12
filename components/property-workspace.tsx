"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Submission = {
  id: string;
  url: string;
  type: string;
  status: string;
  responseBody: string | null;
  createdAt: string;
};

type Inspection = {
  statusLabel: string | null;
  reason: string | null;
  checkedAt: string;
};

type PropertyData = {
  submissions: Submission[];
  inspectionByUrl: Record<string, Inspection>;
};

function formatSiteUrl(siteUrl: string): string {
  return siteUrl.startsWith("sc-domain:") ? siteUrl.replace("sc-domain:", "") : siteUrl;
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Indexed":
      return "bg-emerald-100 text-emerald-700";
    case "Blocked":
    case "Error":
      return "bg-red-100 text-red-700";
    case "Crawled, not indexed":
    case "Not indexed":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-neutral-100 text-neutral-600";
  }
}

function parseUrlLines(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !seen.has(line) && seen.add(line));
}

export function PropertyWorkspace({ propertyId, siteUrl }: { propertyId: string; siteUrl: string }) {
  const [data, setData] = useState<PropertyData | null>(null);
  const [urlsText, setUrlsText] = useState("");
  const [sitemapUrl, setSitemapUrl] = useState("");
  const [type, setType] = useState<"URL_UPDATED" | "URL_DELETED">("URL_UPDATED");
  const [busy, setBusy] = useState<string | null>(null); // label of in-flight action
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [inspectingUrl, setInspectingUrl] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch(`/api/properties/${propertyId}`);
    if (res.ok) setData(await res.json());
  }, [propertyId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const urlCount = useMemo(() => parseUrlLines(urlsText).length, [urlsText]);

  async function handleFetchSitemap() {
    if (!sitemapUrl.trim()) return;
    setBusy("sitemap");
    setMessage(null);
    try {
      const res = await fetch("/api/sitemap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sitemapUrl: sitemapUrl.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to fetch sitemap");
      const merged = parseUrlLines([urlsText, ...(json.urls as string[])].join("\n"));
      setUrlsText(merged.join("\n"));
      setMessage({ tone: "ok", text: `Loaded ${json.urls.length} URLs from sitemap.` });
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Failed to fetch sitemap" });
    } finally {
      setBusy(null);
    }
  }

  async function handleSubmit(urls: string[]) {
    if (urls.length === 0) return;
    setBusy("submit");
    setMessage(null);
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, urls, type }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Submission failed");
      const succeeded = json.results.filter((r: { status: string }) => r.status === "success").length;
      const failed = json.results.length - succeeded;
      setMessage({
        tone: failed > 0 ? "error" : "ok",
        text: `Submitted: ${succeeded} succeeded, ${failed} failed.${
          json.skipped ? ` ${json.skipped} skipped (over the 200/request limit).` : ""
        }`,
      });
      await loadData();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Submission failed" });
    } finally {
      setBusy(null);
    }
  }

  async function handleInspect(urls: string[]) {
    if (urls.length === 0) return;
    setBusy("inspect");
    setMessage(null);
    try {
      const res = await fetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, urls }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Inspection failed");
      setMessage({ tone: "ok", text: `Checked status for ${json.results.length} URL(s).` });
      await loadData();
    } catch (err) {
      setMessage({ tone: "error", text: err instanceof Error ? err.message : "Inspection failed" });
    } finally {
      setBusy(null);
      setInspectingUrl(null);
    }
  }

  const recentDistinctUrls = useMemo(() => {
    if (!data) return [];
    const seen = new Set<string>();
    const urls: string[] = [];
    for (const s of data.submissions) {
      if (!seen.has(s.url)) {
        seen.add(s.url);
        urls.push(s.url);
      }
    }
    return urls.slice(0, 50);
  }, [data]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold">{formatSiteUrl(siteUrl)}</h1>
        <p className="text-sm text-neutral-500">{siteUrl}</p>
      </div>

      <section className="rounded-lg border border-neutral-200 bg-white p-5 space-y-4">
        <h2 className="font-medium">Bulk submit for indexing</h2>

        <div className="flex flex-wrap gap-2">
          <input
            type="url"
            placeholder="https://example.com/sitemap.xml"
            value={sitemapUrl}
            onChange={(e) => setSitemapUrl(e.target.value)}
            className="flex-1 min-w-64 rounded-md border border-neutral-300 px-3 py-1.5 text-sm"
          />
          <button
            onClick={handleFetchSitemap}
            disabled={busy === "sitemap" || !sitemapUrl.trim()}
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50 disabled:opacity-50"
          >
            {busy === "sitemap" ? "Loading…" : "Load from sitemap"}
          </button>
        </div>

        <textarea
          value={urlsText}
          onChange={(e) => setUrlsText(e.target.value)}
          placeholder={"Paste URLs, one per line\nhttps://example.com/page-1\nhttps://example.com/page-2"}
          rows={8}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm font-mono"
        />

        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "URL_UPDATED" | "URL_DELETED")}
              className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
            >
              <option value="URL_UPDATED">URL_UPDATED (new / updated page)</option>
              <option value="URL_DELETED">URL_DELETED (removed page)</option>
            </select>
            <span className="text-sm text-neutral-500">{urlCount} URL(s)</span>
          </div>
          <button
            onClick={() => handleSubmit(parseUrlLines(urlsText))}
            disabled={busy === "submit" || urlCount === 0}
            className="rounded-md bg-neutral-900 text-white px-4 py-1.5 text-sm hover:bg-neutral-800 disabled:opacity-50"
          >
            {busy === "submit" ? "Submitting…" : `Submit ${urlCount || ""}`}
          </button>
        </div>

        {message && (
          <p className={`text-sm rounded-md px-3 py-2 ${message.tone === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
            {message.text}
          </p>
        )}
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="font-medium">Submission history</h2>
          <button
            onClick={() => handleInspect(recentDistinctUrls)}
            disabled={busy === "inspect" || recentDistinctUrls.length === 0}
            className="text-sm rounded-md border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50 disabled:opacity-50"
          >
            {busy === "inspect" ? "Checking…" : "Check status of recent URLs"}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-neutral-500 border-t border-b border-neutral-200">
              <tr>
                <th className="px-5 py-2 font-medium">URL</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Submission</th>
                <th className="px-3 py-2 font-medium">Index status</th>
                <th className="px-3 py-2 font-medium">Submitted</th>
                <th className="px-3 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {(data?.submissions ?? []).map((s) => {
                const inspection = data?.inspectionByUrl[s.url];
                return (
                  <tr key={s.id} className="border-b border-neutral-100 last:border-0">
                    <td className="px-5 py-2 max-w-xs truncate" title={s.url}>
                      {s.url}
                    </td>
                    <td className="px-3 py-2 text-neutral-500">{s.type}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs ${
                          s.status === "success" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {inspection?.statusLabel ? (
                        <span
                          className={`rounded px-1.5 py-0.5 text-xs ${statusBadgeClass(inspection.statusLabel)}`}
                          title={inspection.reason ?? undefined}
                        >
                          {inspection.statusLabel}
                        </span>
                      ) : (
                        <span className="text-neutral-400 text-xs">Not checked</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-neutral-500 whitespace-nowrap">
                      {new Date(s.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          setInspectingUrl(s.url);
                          handleInspect([s.url]);
                        }}
                        disabled={busy === "inspect"}
                        className="text-xs text-neutral-500 hover:text-neutral-900 disabled:opacity-50"
                      >
                        {inspectingUrl === s.url && busy === "inspect" ? "Checking…" : "Check"}
                      </button>
                      {s.status === "failed" && (
                        <button
                          onClick={() => handleSubmit([s.url])}
                          disabled={busy === "submit"}
                          className="text-xs text-neutral-500 hover:text-neutral-900 ml-3 disabled:opacity-50"
                        >
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {(data?.submissions ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-neutral-400">
                    No submissions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
