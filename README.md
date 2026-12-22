# Vintage Travel Journal

A premium vintage travel scrapbook built with Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, and Lucide React.

## Included

- Responsive desktop and mobile navigation
- Vintage paper, postcard, ticket, stamp, and polaroid components
- Homepage with layered scrapbook storytelling
- Placeholder Journeys, Memories, Journal, and Map routes
- Cormorant Garamond, DM Sans, and Caveat fonts via `next/font`
- Reduced-motion support

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. In the Supabase SQL Editor, run `supabase/migrations/202612220001_initial_travel_journal.sql`.
4. In Authentication settings, enable Email/Password and configure the Site URL and redirect URLs.
5. Add `http://localhost:3001/auth/callback` to Supabase redirect URLs for local development.

The migration creates private profiles, journeys, journal entries, media, locations, and expenses with foreign keys, indexes, and Row Level Security. Never add a Supabase service-role key to this Next.js project or expose it through `NEXT_PUBLIC_*` variables.

## Build

```bash
npm run build
```
# travel-journal
