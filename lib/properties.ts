import { getSearchConsoleClient } from "@/lib/google";
import { prisma } from "@/lib/prisma";

// Syncs the user's Search Console properties into the local DB (via the
// Search Console API) and returns them annotated with indexed/not-indexed
// counts computed from locally-stored inspection snapshots.
export async function syncAndListProperties(userId: string) {
  const searchconsole = await getSearchConsoleClient(userId);
  const { data } = await searchconsole.sites.list();
  const entries = data.siteEntry ?? [];

  await Promise.all(
    entries.map((entry) =>
      entry.siteUrl
        ? prisma.property.upsert({
            where: { userId_siteUrl: { userId, siteUrl: entry.siteUrl } },
            create: {
              userId,
              siteUrl: entry.siteUrl,
              permissionLevel: entry.permissionLevel ?? "unknown",
            },
            update: {
              permissionLevel: entry.permissionLevel ?? "unknown",
            },
          })
        : Promise.resolve(),
    ),
  );

  const properties = await prisma.property.findMany({
    where: { userId },
    orderBy: { siteUrl: "asc" },
    include: {
      _count: { select: { submissions: true } },
    },
  });

  return Promise.all(
    properties.map(async (property) => {
      const indexedCount = await prisma.urlInspection.count({
        where: { propertyId: property.id, statusLabel: "Indexed" },
      });
      const notIndexedCount = await prisma.urlInspection.count({
        where: { propertyId: property.id, NOT: { statusLabel: "Indexed" } },
      });
      return { ...property, indexedCount, notIndexedCount };
    }),
  );
}
