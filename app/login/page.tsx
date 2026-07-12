function errorMessage(code: string | undefined): string | null {
  if (!code) return null;
  switch (code) {
    case "invalid_state":
      return "Login attempt expired or was tampered with. Please try again.";
    case "no_email":
      return "Google did not return an email address for this account.";
    default:
      if (code.startsWith("no_refresh_token")) {
        return "Google didn't grant offline access. Go to myaccount.google.com/permissions, remove access for this app, then sign in again.";
      }
      return `Sign-in failed: ${code}`;
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = errorMessage(error);

  return (
    <div className="flex-1 flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Index Console</h1>
          <p className="text-sm text-neutral-500">
            Bulk index, track, and analyze your Search Console properties.
          </p>
        </div>

        {message && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {message}
          </p>
        )}

        <a
          href="/api/auth/google"
          className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-sm hover:bg-neutral-50 transition-colors"
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-4.5z" />
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4c-7.4 0-13.8 4.2-17.7 10.7z" />
            <path fill="#4CAF50" d="M24 44c5.5 0 10.4-2.1 14.2-5.6l-6.5-5.5C29.6 34.7 26.9 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5c3.8 6.5 10.3 10.9 17.8 10.9z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.5 5.5C40.7 36.5 44 30.9 44 24c0-1.3-.1-2.7-.4-3.5z" />
          </svg>
          Sign in with Google
        </a>

        <p className="text-xs text-neutral-400">
          You&apos;ll be asked to grant read/write access to Search Console and
          the Indexing API. Only properties you already own or manage will be
          visible.
        </p>
      </div>
    </div>
  );
}
