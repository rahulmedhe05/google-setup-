import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { exchangeCodeForTokens, createOAuthClient } from "@/lib/google";
import { encryptToken } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { createSessionToken, SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from "@/lib/session";

const STATE_COOKIE = "oauth_state";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  if (error) {
    return NextResponse.redirect(`${appUrl}/login?error=${encodeURIComponent(error)}`);
  }

  const expectedState = request.cookies.get(STATE_COOKIE)?.value;
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${appUrl}/login?error=invalid_state`);
  }

  const tokens = await exchangeCodeForTokens(code);
  if (!tokens.access_token || !tokens.refresh_token) {
    // No refresh_token usually means the user already granted consent before
    // without `prompt=consent`; we always request prompt=consent so this
    // should be rare, but surface it clearly if it happens.
    return NextResponse.redirect(
      `${appUrl}/login?error=${encodeURIComponent(
        "no_refresh_token: revoke app access in your Google Account and try again",
      )}`,
    );
  }

  const client = createOAuthClient();
  client.setCredentials(tokens);
  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const { data: profile } = await oauth2.userinfo.get();

  if (!profile.email) {
    return NextResponse.redirect(`${appUrl}/login?error=no_email`);
  }

  const user = await prisma.user.upsert({
    where: { email: profile.email },
    create: {
      email: profile.email,
      name: profile.name ?? undefined,
      image: profile.picture ?? undefined,
      accessToken: encryptToken(tokens.access_token),
      refreshToken: encryptToken(tokens.refresh_token),
      accessTokenExpiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
    },
    update: {
      name: profile.name ?? undefined,
      image: profile.picture ?? undefined,
      accessToken: encryptToken(tokens.access_token),
      refreshToken: encryptToken(tokens.refresh_token),
      accessTokenExpiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
    },
  });

  const sessionToken = await createSessionToken(user.id);
  const response = NextResponse.redirect(`${appUrl}/`);
  response.cookies.set(SESSION_COOKIE, sessionToken, SESSION_COOKIE_OPTIONS);
  response.cookies.delete(STATE_COOKIE);
  return response;
}
