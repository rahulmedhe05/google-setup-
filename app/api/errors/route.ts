import { NextResponse } from "next/server";
import { requireUser } from "@/lib/require-user";
import { prisma } from "@/lib/prisma";

// All not-indexed URL Inspection snapshots across every property owned by
// the signed-in user, for the cross-property error-analysis view.
export async function GET() {
  const { user, response } = await requireUser();
  if (!user) return response;

  const inspections = await prisma.urlInspection.findMany({
    where: {
      property: { userId: user.id },
      NOT: { statusLabel: "Indexed" },
    },
    orderBy: { checkedAt: "desc" },
    include: { property: { select: { id: true, siteUrl: true } } },
  });

  const grouped = inspections.reduce<Record<string, number>>((acc, i) => {
    const key = i.statusLabel ?? "Unknown";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  return NextResponse.json({ inspections, grouped });
}
