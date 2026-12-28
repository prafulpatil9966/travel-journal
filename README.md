# Vintage Travel Journal

A vintage travel scrapbook built with Next.js, TypeScript, Tailwind CSS, Supabase Auth, Supabase PostgreSQL, and Supabase Storage.

## Local development

```bash
npm install
npm run dev -- -p 3001
```

## Environment variables

Copy `.env.example` to `.env.local` and set:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Never expose a Supabase service-role/secret key in Next.js or GitHub Actions.

## Automated Supabase health check

The workflow at `.github/workflows/supabase-health.yml` pings Supabase once daily at 12:00 UTC and supports manual runs.

Add these GitHub repository secrets:

- `SUPABASE_URL`: the project URL, such as `https://your-project.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY`: the project publishable/anon key

Configure them in GitHub under **Settings > Secrets and variables > Actions**.

GitHub scheduled workflows may run several minutes late. The health check helps monitor availability but does not guarantee that a free Supabase project will never pause or suspend; upgrade the project for guaranteed availability requirements.
