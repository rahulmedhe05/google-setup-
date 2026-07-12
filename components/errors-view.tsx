"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type ErrorRow = {
  id: string;
  url: string;
  statusLabel: string | null;
  reason: string | null;
  checkedAt: string;
  property: { id: string; siteUrl: string };
};

function formatSiteUrl(siteUrl: string): string {
  return siteUrl.startsWith("sc-domain:") ? siteUrl.replace("sc-domain:", "") : siteUrl;
}

function statusBadgeClass(status: string): string {
  switch (status) {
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

export function ErrorsView() {
  const [inspections, setInspections] = useState<ErrorRow[]>([]);
  const [grouped, setGrouped] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/errors")
      .then((r) => r.json())
      .then((json) => {
        setInspections(json.inspections ?? []);
        setGrouped(json.grouped ?? {});
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(
    () => (filter === "all" ? inspections : inspections.filter((i) => (i.statusLabel ?? "Unknown") === filter)),
    [inspections, filter],
  );

  const reasons = Object.keys(grouped);

  return (
    <main className="max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Indexing errors</h1>
        <p className="text-sm text-neutral-500">
          Every URL, across all properties, that isn&apos;t currently indexed — with the decoded reason.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-400">Loading…</p>
      ) : inspections.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-neutral-300 rounded-lg">
          <p className="text-neutral-600">No indexing issues found yet.</p>
          <p className="text-sm text-neutral-400 mt-1">
            Run &quot;Check status&quot; from a property page to inspect URLs.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <FilterChip label={`All (${inspections.length})`} active={filter === "all"} onClick={() => setFilter("all")} />
            {reasons.map((r) => (
              <FilterChip key={r} label={`${r} (${grouped[r]})`} active={filter === r} onClick={() => setFilter(r)} />
            ))}
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-neutral-500 border-b border-neutral-200">
                <tr>
                  <th className="px-5 py-2 font-medium">URL</th>
                  <th className="px-3 py-2 font-medium">Property</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Reason</th>
                  <th className="px-3 py-2 font-medium">Checked</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((i) => (
                  <tr key={i.id} className="border-b border-neutral-100 last:border-0">
                    <td className="px-5 py-2 max-w-xs truncate" title={i.url}>
                      {i.url}
                    </td>
                    <td className="px-3 py-2">
                      <Link href={`/properties/${i.property.id}`} className="text-neutral-500 hover:text-neutral-900 hover:underline">
                        {formatSiteUrl(i.property.siteUrl)}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded px-1.5 py-0.5 text-xs ${statusBadgeClass(i.statusLabel ?? "Unknown")}`}>
                        {i.statusLabel ?? "Unknown"}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-neutral-600 max-w-sm truncate" title={i.reason ?? undefined}>
                      {i.reason}
                    </td>
                    <td className="px-3 py-2 text-neutral-400 whitespace-nowrap">
                      {new Date(i.checkedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`text-xs rounded-full px-3 py-1 border ${
        active ? "bg-neutral-900 text-white border-neutral-900" : "border-neutral-300 text-neutral-600 hover:bg-neutral-50"
      }`}
    >
      {label}
    </button>
  );
}
