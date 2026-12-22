# Security

## Reporting a problem

Please don't describe a vulnerability in a public issue. Open an issue that says only that you have a security report, and I'll arrange somewhere private to discuss it.

## How data is protected

- In demo mode, data never leaves the browser.
- In Supabase mode, Row Level Security limits every table to its owner. The details are in [Database](docs/DATABASE.md#who-can-see-what).
- Only the public anon key reaches the browser. `.env` is ignored by Git.
- There's no third-party analytics, and fonts are served with the app.

## Limits to know about

- A guest workspace belongs to a browser session. Anyone using that browser can see it, and signing out loses it for good.
- Stride isn't meant for sensitive or regulated data.
