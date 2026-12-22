# Deployment

## Demo only

A demo needs no backend, so any static host works.

```bash
npm run build
```

Upload `dist/`. If it will live in a subfolder, such as `example.com/stride/`, build with that path:

```bash
npm run build -- --base=/stride/
```

## With Supabase

### 1. Create the database

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste in [`supabase/schema.sql`](../supabase/schema.sql) and run it once.
3. Under **Authentication → Sign In / Providers**, turn on **Anonymous Sign-ins**.

### 2. Add the keys

```bash
cp .env.example .env
```

Copy the project URL and the **anon / publishable** key from **Project Settings → API** into `.env`.

> [!WARNING]
> Never use the `service_role` or secret key here. Everything in a `VITE_` variable is visible to anyone who opens the site, and that key skips every security rule.

Restart `npm run dev`. The sidebar footer should now say **Guest board**.

### 3. Put it online with Vercel

1. Import the repository in Vercel. It detects Vite by itself.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables.
3. Deploy.

Vite reads these variables when it builds, so redeploy after changing them.

### 4. Check it

- Open the site in a normal and a private window. Each should have its own board.
- Move a task in one tab and watch it move in another.

## Keeping it running

Supabase pauses free projects that aren't used for a while. The site then shows an error with a button to open the demo. Restore the project from the Supabase dashboard to bring it back.

Each new visitor creates an anonymous user. For a public site, consider turning on CAPTCHA protection and deleting old guests from time to time.
