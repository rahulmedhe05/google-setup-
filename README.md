# Index Console

Bulk Google indexing, URL inspection, and Search Analytics reporting across all your Search Console properties.

## Requirements

- Node.js >= 20.9.0 (this repo pins `22` via `.nvmrc` — run `nvm use` before installing/building)
- A Google Cloud project with the Search Console API and Web Search Indexing API enabled

## 1. Google Cloud Console setup

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create/select a project.
2. **APIs & Services > Library** — enable:
   - **Search Console API**
   - **Web Search Indexing API**
3. **APIs & Services > OAuth consent screen** — configure it (External is fine for personal use); add your Google account as a test user if the app is in Testing mode.
4. **APIs & Services > Credentials > Create Credentials > OAuth client ID**:
   - Application type: **Web application**
   - Authorized redirect URI: `http://localhost:3000/api/auth/google/callback` (must exactly match `GOOGLE_REDIRECT_URI` below)
5. Copy the generated **Client ID** and **Client Secret** into `.env`.
6. In [Google Search Console](https://search.google.com/search-console), make sure the Google account you authorize already owns/has access to the properties you want to manage.

## 2. Environment variables

Copy `.env` and fill in the blanks (a starter file with placeholders is already checked in):

```bash
DATABASE_URL="file:./dev.db"

GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_REDIRECT_URI="http://localhost:3000/api/auth/google/callback"

APP_URL="http://localhost:3000"

# 32-byte (64 hex char) keys — generate each with: openssl rand -hex 32
TOKEN_ENCRYPTION_KEY=""
SESSION_SECRET=""
```

## 3. Install & run

```bash
nvm use          # switches to Node 22
npm install
npx prisma migrate dev   # creates dev.db and applies the schema
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with Google.

## Production build

```bash
npm run build
npm start
```

## Project structure

- `app/api/auth/google` — OAuth login/callback/logout
- `app/api/properties` — Search Console property sync
- `app/api/submit` — bulk URL submission + sitemap parsing
- `app/api/inspect` — URL Inspection API + status decoding
- `app/api/analytics` — Search Analytics reports
- `lib/google.ts` — Google OAuth client + Search Console/Indexing API clients
- `prisma/` — SQLite schema (users, properties, tokens)
