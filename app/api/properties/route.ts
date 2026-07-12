import { NextResponse } from "next/server";
import { requireUser } from "@/lib/require-user";
import { syncAndListProperties } from "@/lib/properties";

// Syncs the signed-in user's Search Console properties into the local DB
// and returns them, each annotated with indexed/not-indexed counts.
export async function GET() {
  const { user, response } = await requireUser();
  if (!user) return response;

  const properties = await syncAndListProperties(user.id);
  return NextResponse.json({ properties });
}
