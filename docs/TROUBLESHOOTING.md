# Troubleshooting

**"We couldn't load your board" and the server can't be reached**
The Supabase project is probably paused, deleted or mistyped in `VITE_SUPABASE_URL`. Check it in the Supabase dashboard. You can keep working in the demo meanwhile by adding `?demo` to the address.

**"Anonymous sign-ins are disabled"**
Turn them on in Supabase under **Authentication → Sign In / Providers**.

**It says "Demo board" but I set up Supabase**
Both `VITE_` variables must be set when the app is built. Restart `npm run dev`, or redeploy, after editing them. Also check the address doesn't contain `?demo`.

**The board is empty for a new guest**
The sample data failed to load. The browser console will show "Could not seed starter workspace". This usually means `schema.sql` didn't finish running.

**"You don't have permission to do that"**
A security rule refused the change. If the database is older, run the files in `supabase/migrations/`.

**"Too many new guest sessions from this network"**
Supabase limits anonymous sign-ins per hour. Wait, or raise the limit under **Authentication → Rate Limits**.

**Changes don't appear in another tab**
Check that `tasks` is in the `supabase_realtime` publication. The last line of `schema.sql` adds it. Only task changes sync live; people, labels and comments update on the next refresh.

**My demo board disappeared**
It lives in one browser's storage. Clearing site data, a private window or a different address all start a new one. If you saved a backup, use **Board options → Restore a backup**.

**A blank page after deploying to a subfolder**
Build with the folder's path: `npm run build -- --base=/your-folder/`.
