"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

type Property = { id: string; siteUrl: string; indexedCount: number; notIndexedCount: number };
type AnalyticsRow = { date: string; clicks: number; impressions: number; ctr: number; position: number };

function formatSiteUrl(siteUrl: string): string {
  return siteUrl.startsWith("sc-domain:") ? siteUrl.replace("sc-domain:", "") : siteUrl;
}

export function ReportsView() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertyId, setPropertyId] = useState<string>("");
  const [days, setDays] = useState(28);
  const [rows, setRows] = useState<AnalyticsRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/properties")
      .then((r) => r.json())
      .then((json) => {
        setProperties(json.properties ?? []);
        if (json.properties?.length) setPropertyId(json.properties[0].id);
      });
  }, []);

  useEffect(() => {
    if (!propertyId) return;
    setLoading(true);
    setError(null);
    fetch(`/api/analytics?propertyId=${propertyId}&days=${days}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error ?? "Failed to load analytics");
        setRows(json.rows ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load analytics"))
      .finally(() => setLoading(false));
  }, [propertyId, days]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        clicks: acc.clicks + r.clicks,
        impressions: acc.impressions + r.impressions,
      }),
      { clicks: 0, impressions: 0 },
    );
  }, [rows]);

  const avgPosition = useMemo(() => {
    if (rows.length === 0) return 0;
    return rows.reduce((sum, r) => sum + r.position, 0) / rows.length;
  }, [rows]);

  const selectedProperty = properties.find((p) => p.id === propertyId);

  return (
    <main className="max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h1 className="text-xl font-semibold">Reports</h1>
        <div className="flex items-center gap-2">
          <select
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm min-w-56"
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {formatSiteUrl(p.siteUrl)}
              </option>
            ))}
          </select>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            <option value={7}>Last 7 days</option>
            <option value={28}>Last 28 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-4 py-3">{error}</div>
      )}

      {!error && properties.length === 0 && (
        <p className="text-sm text-neutral-500">No properties yet — visit the dashboard first.</p>
      )}

      {selectedProperty && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Stat label="Clicks" value={totals.clicks} />
            <Stat label="Impressions" value={totals.impressions} />
            <Stat label="Avg. position" value={Number(avgPosition.toFixed(1))} />
            <Stat label="Indexed URLs" value={selectedProperty.indexedCount} tone="good" />
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white p-5">
            <h2 className="font-medium mb-4">Clicks &amp; impressions over time</h2>
            {loading ? (
              <p className="text-sm text-neutral-400 py-16 text-center">Loading…</p>
            ) : rows.length === 0 ? (
              <p className="text-sm text-neutral-400 py-16 text-center">
                No search traffic data for this range yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={rows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={20} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line yAxisId="left" type="monotone" dataKey="clicks" stroke="#2563eb" strokeWidth={2} dot={false} />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="impressions"
                    stroke="#9333ea"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
            <div className="flex gap-4 mt-3 text-xs text-neutral-500">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" /> Clicks
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-purple-600 inline-block" /> Impressions
              </span>
            </div>
          </div>
        </>
      )}
    </main>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "good" }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className={`text-2xl font-semibold ${tone === "good" ? "text-emerald-600" : "text-neutral-900"}`}>
        {value.toLocaleString()}
      </div>
    </div>
  );
}
