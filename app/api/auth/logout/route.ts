import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

export async function POST() {
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const response = NextResponse.redirect(`${appUrl}/login`);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
