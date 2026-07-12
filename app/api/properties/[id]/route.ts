import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/require-user";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await requireUser();
  if (!user) return response;

  const { id } = await params;
  const property = await prisma.property.findFirst({ where: { id, userId: user.id } });
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const submissions = await prisma.urlSubmission.findMany({
    where: { propertyId: id },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const inspections = await prisma.urlInspection.findMany({
    where: { propertyId: id },
  });
  const inspectionByUrl = Object.fromEntries(inspections.map((i) => [i.url, i]));

  return NextResponse.json({ property, submissions, inspectionByUrl });
}
