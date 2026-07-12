import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import { syncAndListProperties } from "@/lib/properties";
import { getQuotaUsageForUser } from "@/lib/quota";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null; // middleware guarantees this won't render

  let properties: Awaited<ReturnType<typeof syncAndListProperties>> = [];
  let loadError: string | null = null;
  try {
    properties = await syncAndListProperties(user.id);
  } catch (err) {
    loadError = err instanceof Error ? err.message : "Failed to load Search Console properties";
  }

  const quota = await getQuotaUsageForUser(user.id).catch(() => ({ used: 0, limit: 200 }));
  const totalSubmissions = properties.reduce((sum, p) => sum + p._count.submissions, 0);
  const totalIndexed = properties.reduce((sum, p) => sum + p.indexedCount, 0);
  const totalNotIndexed = properties.reduce((sum, p) => sum + p.notIndexedCount, 0);

  return (
    <main className="max-w-6xl w-full mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-neutral-500">
            {properties.length} propert{properties.length === 1 ? "y" : "ies"} synced from Search Console
          </p>
        </div>
        <QuotaBadge used={quota.used} limit={quota.limit} />
      </div>

      {loadError && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-4 py-3">
          Couldn&apos;t load properties from Search Console: {loadError}
          <div className="text-red-600/80 mt-1">
            Make sure the Search Console and Indexing APIs are enabled in your Google Cloud project
            and that this account has access to at least one property.
          </div>
        </div>
      )}

      {!loadError && properties.length === 0 && (
        <div className="text-center py-16 border border-dashed border-neutral-300 rounded-lg">
          <p className="text-neutral-600">No Search Console properties found for this Google account.</p>
          <p className="text-sm text-neutral-400 mt-1">
            Add and verify a site at{" "}
            <a
              className="underline"
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noreferrer"
            >
              search.google.com/search-console
            </a>{" "}
            then reload this page.
          </p>
        </div>
      )}

      {properties.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Stat label="Properties" value={properties.length} />
            <Stat label="Total submissions" value={totalSubmissions} />
            <Stat label="Indexed URLs" value={totalIndexed} tone="good" />
            <Stat label="Not indexed" value={totalNotIndexed} tone={totalNotIndexed > 0 ? "warn" : undefined} />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {properties.map((property) => (
              <Link
                key={property.id}
                href={`/properties/${property.id}`}
                className="block rounded-lg border border-neutral-200 bg-white p-4 hover:border-neutral-400 transition-colors"
              >
                <div className="font-medium truncate">{formatSiteUrl(property.siteUrl)}</div>
                <div className="text-xs text-neutral-400 mt-0.5">{property.permissionLevel}</div>
                <div className="flex gap-4 mt-3 text-sm">
                  <span className="text-neutral-600">{property._count.submissions} submitted</span>
                  <span className="text-emerald-600">{property.indexedCount} indexed</span>
                  {property.notIndexedCount > 0 && (
                    <span className="text-amber-600">{property.notIndexedCount} not indexed</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

function formatSiteUrl(siteUrl: string): string {
  return siteUrl.startsWith("sc-domain:") ? siteUrl.replace("sc-domain:", "") : siteUrl;
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "good" | "warn" }) {
  const toneClass = tone === "good" ? "text-emerald-600" : tone === "warn" ? "text-amber-600" : "text-neutral-900";
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className={`text-2xl font-semibold ${toneClass}`}>{value}</div>
    </div>
  );
}

function QuotaBadge({ used, limit }: { used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const tone = pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="text-sm">
      <div className="flex items-center justify-between gap-3 mb-1">
        <span className="text-neutral-500">Today&apos;s Indexing API quota</span>
        <span className="font-medium">
          {used} / {limit}
        </span>
      </div>
      <div className="w-48 h-1.5 rounded-full bg-neutral-200 overflow-hidden">
        <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
