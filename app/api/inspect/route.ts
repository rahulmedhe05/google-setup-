import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/require-user";
import { getSearchConsoleClient } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { decodeInspection } from "@/lib/indexStatus";

const DELAY_MS_BETWEEN_CALLS = 150;
const MAX_URLS_PER_REQUEST = 50; // inspection is slower/lower-quota than submission

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Runs the URL Inspection API for one or more URLs under a property and
// stores the latest snapshot (replacing any prior snapshot for that URL).
export async function POST(request: NextRequest) {
  const { user, response } = await requireUser();
  if (!user) return response;

  const body = await request.json();
  const propertyId: string | undefined = body.propertyId;
  const urls: string[] = Array.isArray(body.urls)
    ? body.urls.filter((u: unknown): u is string => typeof u === "string" && u.trim().length > 0)
    : [];

  if (!propertyId || urls.length === 0) {
    return NextResponse.json({ error: "propertyId and a non-empty urls[] are required" }, { status: 400 });
  }

  const property = await prisma.property.findFirst({ where: { id: propertyId, userId: user.id } });
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const limited = urls.slice(0, MAX_URLS_PER_REQUEST);
  const searchconsole = await getSearchConsoleClient(user.id);

  const results = [];

  for (const url of limited) {
    try {
      const { data } = await searchconsole.urlInspection.index.inspect({
        requestBody: { inspectionUrl: url, siteUrl: property.siteUrl },
      });
      const r = data.inspectionResult?.indexStatusResult;
      const decoded = decodeInspection({
        verdict: r?.verdict,
        coverageState: r?.coverageState,
        robotsTxtState: r?.robotsTxtState,
        indexingState: r?.indexingState,
        pageFetchState: r?.pageFetchState,
      });

      await prisma.$transaction([
        prisma.urlInspection.deleteMany({ where: { propertyId, url } }),
        prisma.urlInspection.create({
          data: {
            propertyId,
            url,
            indexingVerdict: r?.verdict ?? null,
            coverageState: r?.coverageState ?? null,
            robotsTxtState: r?.robotsTxtState ?? null,
            pageFetchState: r?.pageFetchState ?? null,
            googleCanonical: r?.googleCanonical ?? null,
            userCanonical: r?.userCanonical ?? null,
            lastCrawlTime: r?.lastCrawlTime ? new Date(r.lastCrawlTime) : null,
            statusLabel: decoded.statusLabel,
            reason: decoded.reason,
          },
        }),
      ]);

      results.push({ url, statusLabel: decoded.statusLabel, reason: decoded.reason });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      await prisma.$transaction([
        prisma.urlInspection.deleteMany({ where: { propertyId, url } }),
        prisma.urlInspection.create({
          data: { propertyId, url, statusLabel: "Error", reason: message },
        }),
      ]);
      results.push({ url, statusLabel: "Error", reason: message });
    }
    await sleep(DELAY_MS_BETWEEN_CALLS);
  }

  return NextResponse.json({ results, skipped: urls.length - limited.length });
}
