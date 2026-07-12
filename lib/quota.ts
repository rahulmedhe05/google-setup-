import { prisma } from "@/lib/prisma";

export const DEFAULT_DAILY_QUOTA = 200; // Google Indexing API default project quota

// Google's Indexing API quota resets at midnight Pacific Time. Compute the
// most recent Pacific midnight as a UTC Date instant, DST-aware.
function startOfTodayPacific(): Date {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));

  // "Pacific wall-clock time, misread as UTC" minus the real UTC instant
  // gives us the current Pacific UTC offset (negative, e.g. -8h).
  const pacificWallAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    parts.hour === "24" ? 0 : Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const offsetMs = pacificWallAsUtc - now.getTime();

  const pacificMidnightAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
  return new Date(pacificMidnightAsUtc - offsetMs);
}

export async function getQuotaUsageForUser(userId: string): Promise<{ used: number; limit: number }> {
  const since = startOfTodayPacific();
  const used = await prisma.urlSubmission.count({
    where: {
      status: "success",
      createdAt: { gte: since },
      property: { userId },
    },
  });
  return { used, limit: DEFAULT_DAILY_QUOTA };
}
