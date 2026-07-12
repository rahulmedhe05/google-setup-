import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/require-user";
import { getIndexingClient } from "@/lib/google";
import { prisma } from "@/lib/prisma";

const DELAY_MS_BETWEEN_CALLS = 100; // stay well under Indexing API burst limits
const MAX_URLS_PER_REQUEST = 200; // matches the default daily quota

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Bulk-submits URLs to the Indexing API for a property, logging each result.
export async function POST(request: NextRequest) {
  const { user, response } = await requireUser();
  if (!user) return response;

  const body = await request.json();
  const propertyId: string | undefined = body.propertyId;
  const type: string = body.type === "URL_DELETED" ? "URL_DELETED" : "URL_UPDATED";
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
  const indexing = await getIndexingClient(user.id);

  const results: { url: string; status: "success" | "failed"; message: string }[] = [];

  for (const url of limited) {
    try {
      const { data } = await indexing.urlNotifications.publish({
        requestBody: { url, type: type as "URL_UPDATED" | "URL_DELETED" },
      });
      await prisma.urlSubmission.create({
        data: {
          propertyId,
          url,
          type,
          status: "success",
          responseBody: JSON.stringify(data),
        },
      });
      results.push({ url, status: "success", message: "Submitted" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      await prisma.urlSubmission.create({
        data: { propertyId, url, type, status: "failed", responseBody: message },
      });
      results.push({ url, status: "failed", message });
    }
    await sleep(DELAY_MS_BETWEEN_CALLS);
  }

  const skipped = urls.length - limited.length;
  return NextResponse.json({ results, skipped });
}
