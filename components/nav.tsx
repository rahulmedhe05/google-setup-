import Link from "next/link";

export function Nav({ user }: { user: { name: string | null; email: string; image: string | null } }) {
  return (
    <header className="border-b border-neutral-200">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold tracking-tight text-neutral-900">
            Index Console
          </Link>
          <nav className="flex items-center gap-4 text-sm text-neutral-600">
            <Link href="/" className="hover:text-neutral-900">
              Dashboard
            </Link>
            <Link href="/reports" className="hover:text-neutral-900">
              Reports
            </Link>
            <Link href="/errors" className="hover:text-neutral-900">
              Errors
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-neutral-500 hidden sm:inline">
            {user.name ?? user.email}
          </span>
          {user.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.image} alt="" className="w-7 h-7 rounded-full" />
          )}
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="text-sm text-neutral-500 hover:text-neutral-900 border border-neutral-200 rounded-md px-2.5 py-1"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
