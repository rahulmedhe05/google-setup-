import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PropertyWorkspace } from "@/components/property-workspace";

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return null;

  const { id } = await params;
  const property = await prisma.property.findFirst({ where: { id, userId: user.id } });
  if (!property) notFound();

  return (
    <main className="max-w-6xl w-full mx-auto px-4 py-8">
      <PropertyWorkspace propertyId={property.id} siteUrl={property.siteUrl} />
    </main>
  );
}
