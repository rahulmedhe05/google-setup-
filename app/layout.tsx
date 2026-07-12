import type { Metadata } from "next";
import "./globals.css";
import { getCurrentUser } from "@/lib/session";
import { Nav } from "@/components/nav";

export const metadata: Metadata = {
  title: "Index Console",
  description: "Bulk Google indexing, status tracking, and reporting across all your Search Console properties",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser().catch(() => null);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-neutral-50 text-neutral-900 font-sans">
        {user && <Nav user={user} />}
        <div className="flex-1 flex flex-col">{children}</div>
      </body>
    </html>
  );
}
