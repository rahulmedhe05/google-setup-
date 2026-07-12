import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { encryptToken, decryptToken } from "@/lib/crypto";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/webmasters",
  "https://www.googleapis.com/auth/indexing",
];

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See .env for setup instructions.`);
  return value;
}

export function createOAuthClient() {
  return new google.auth.OAuth2(
    requiredEnv("GOOGLE_CLIENT_ID"),
    requiredEnv("GOOGLE_CLIENT_SECRET"),
    requiredEnv("GOOGLE_REDIRECT_URI"),
  );
}

export function getGoogleAuthUrl(state: string): string {
  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_SCOPES,
    state,
  });
}

export async function exchangeCodeForTokens(code: string) {
  const client = createOAuthClient();
  const { tokens } = await client.getToken(code);
  return tokens;
}

// Returns an OAuth2Client pre-loaded with the user's stored credentials,
// which googleapis will transparently refresh as needed. Refreshed tokens
// are persisted back to the DB via the client's "tokens" event.
export async function getAuthorizedClientForUser(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const client = createOAuthClient();

  const refreshToken = user.refreshToken ? decryptToken(user.refreshToken) : undefined;
  if (!refreshToken) {
    throw new Error("No Google refresh token on file for this user — reconnect the Google account.");
  }
  const accessToken = user.accessToken ? decryptToken(user.accessToken) : undefined;

  client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: user.accessTokenExpiresAt?.getTime(),
  });

  client.on("tokens", (tokens) => {
    const data: {
      accessToken?: string;
      accessTokenExpiresAt?: Date;
      refreshToken?: string;
    } = {};
    if (tokens.access_token) data.accessToken = encryptToken(tokens.access_token);
    if (tokens.expiry_date) data.accessTokenExpiresAt = new Date(tokens.expiry_date);
    if (tokens.refresh_token) data.refreshToken = encryptToken(tokens.refresh_token);
    if (Object.keys(data).length > 0) {
      prisma.user.update({ where: { id: userId }, data }).catch(() => {
        // best-effort; next request will just re-refresh
      });
    }
  });

  return client;
}

export async function getSearchConsoleClient(userId: string) {
  const auth = await getAuthorizedClientForUser(userId);
  return google.searchconsole({ version: "v1", auth });
}

export async function getIndexingClient(userId: string) {
  const auth = await getAuthorizedClientForUser(userId);
  return google.indexing({ version: "v3", auth });
}
