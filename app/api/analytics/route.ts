import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/require-user";
import { getSearchConsoleClient } from "@/lib/google";
import { prisma } from "@/lib/prisma";

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

// Search Analytics (clicks/impressions/CTR/position) for a property, grouped
// by date, over a selectable window. Search Console data lags ~2-3 days.
export async function GET(request: NextRequest) {
  const { user, response } = await requireUser();
  if (!user) return response;

  const { searchParams } = new URL(request.url);
  const propertyId = searchParams.get("propertyId");
  const days = Number(searchParams.get("days") ?? "28");

  if (!propertyId) {
    return NextResponse.json({ error: "propertyId is required" }, { status: 400 });
  }

  const property = await prisma.property.findFirst({ where: { id: propertyId, userId: user.id } });
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const searchconsole = await getSearchConsoleClient(user.id);
  const { data } = await searchconsole.searchanalytics.query({
    siteUrl: property.siteUrl,
    requestBody: {
      startDate: isoDaysAgo(days),
      endDate: isoDaysAgo(2),
      dimensions: ["date"],
      rowLimit: 1000,
    },
  });

  const rows = (data.rows ?? []).map((row) => ({
    date: row.keys?.[0] ?? "",
    clicks: row.clicks ?? 0,
    impressions: row.impressions ?? 0,
    ctr: row.ctr ?? 0,
    position: row.position ?? 0,
  }));

  return NextResponse.json({ rows });
}
