# Contributing

Thanks for taking a look. Bug reports and small fixes are welcome. For something bigger, open an issue first so we can agree on the approach.

## Set up

```bash
npm install
npm run dev
```

Demo mode needs no configuration and is enough for most changes. [Architecture](docs/ARCHITECTURE.md) explains where things live.

## Before you open a pull request

```bash
npm run check
npm run test:e2e
```

CI runs the same command. Then check that:

- it works with the keyboard and on a narrow screen
- it looks right in light and dark
- anything that reads or writes data works in **both** `demoApi.ts` and `supabaseApi.ts`
- new logic in `src/lib` has a test
- new shortcuts are in `ShortcutsDialog.tsx` and the [user guide](docs/USER_GUIDE.md)
- people will notice the change in [CHANGELOG.md](CHANGELOG.md)

## Style

- Components talk to data through `hooks/queries.ts`, never directly to a backend.
- Use the color names from `index.css` instead of fixed colors.
- Comments explain why, not what.
