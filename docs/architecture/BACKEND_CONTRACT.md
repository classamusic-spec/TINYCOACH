# Backend contract (not wired in this build)

The front end is local-first. When the Node/Express + Supabase backend lands, it must implement the **same rules**
already enforced client-side, becoming the authority.

## Mapping local stores → tables
| Local store (`localStorage`) | Supabase tables |
|---|---|
| `tc.profile.v1` | `profiles`, `consent_records` |
| `tc.settings.v1` | `user_settings`, `notification_preferences` |
| `tc.habits.v1` | `habits`, `habit_schedules`, `habit_completions`, `routines`, `routine_steps` |
| `tc.progress.v1` | `user_xp`, `xp_transactions` (idempotency key UNIQUE), `evolution_history`, `pet_state` |
| `tc.pet.v1` | `pet_state`, `user_inventory` |
| `tc.mood.v1` (adult agent) | `mood_entries` (notes encrypted at rest, never in logs) |
| `tc.focus.v1` | `focus_sessions` |
| `tc.support.v1` | `support_tickets`, `support_messages` (`tc.coach.v1`, the removed demo chat, has no server side: D-192) |
| `tc.littleSprouts.v1` | **none** — child progress stays on device (V6 §13) |

## Rules the server must enforce
1. XP is granted only by server functions from **validated events** (habit completion, focus completion, mood check-in);
   no RPC accepts an arbitrary amount.
2. `xp_transactions.idempotency_key` UNIQUE; keys mirror the client: `habit:<id>:<localDate>`, `routine:<part>:<date>`,
   `focus:<sessionId>`, `mood:<date>`. Undo = delete/void the transaction in the same transaction as the completion.
3. Local date computed from the adult user's IANA timezone + `day_start_hour` at request time (never a generated column).
4. Level and evolution Dewdrops paid once (high-water marks); evolution stage never decreases.
5. RLS on every user-owned table; ownership derived from `auth.uid()` only.

## API surface (V6 §21)
`GET /api/dashboard`, CRUD `/api/habits`, `POST/DELETE /api/habits/:id/completions`, `/api/moods`, `/api/focus/sessions`,
`/api/pet`, `/api/evolutions`, `/api/garden`, `/api/coach/chat`, `/api/sounds/manifest`, `/api/support/*`,
`/api/settings`, `/api/account/{export,delete}`, `/api/billing/webhook`, admin sound generation — all validated (Zod),
authenticated, rate-limited. The client already calls through service modules (`src/game/services/*`), which become
thin API clients.

## Sound pipeline
`elevenLabsBatchManifest()` (`src/sound/soundManifest.ts`) exports a dry-run batch for owner-approved generation via a
server-side ElevenLabs adapter; generated files are written to `public/sounds/<category>/<key>.v1.mp3` and the manifest's
`assetPath`/`provenance`/`approved` fields are updated. Runtime never calls ElevenLabs.

## Push reminders (needs owner approval before anything is deployed)

**Today (no server):** reminders live in the person's own calendar (D-050). Settings → Reminders links to a static
`/reminders/daily-HHMM.ics` (one per 15-minute slot, built by the `reminderFiles` Vite plugin, identical for everyone)
or opens Google Calendar's prefilled event page. Nothing is stored or sent by us.

**Later (real notifications):** Web Push needs a small relay, which means a deployed backend holding personal data
(a push subscription endpoint counts as personal data). Nothing below exists yet; it is the contract to build once the
owner approves the hosting, the cost and the privacy-policy update.

| Piece | Plan |
|---|---|
| Keys | One VAPID key pair. The private key lives only in server env (`VAPID_PRIVATE_KEY`); the public key ships to the client. No `VITE_` secrets. |
| Client | Ask permission only from a tap in Settings → Reminders (never on load, never in Little Sprouts). `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`, then send the subscription and the preferences. Turning reminders off unsubscribes locally **and** deletes the row. |
| iOS | Web Push works only for the Home Screen web app (iOS/iPadOS 16.4+), so the Settings card offers "Add to Home Screen" first (the existing install sheet). Use Declarative Web Push payloads where supported (Safari 18.4+) so a notification shows even if the service worker is evicted, and the classic `push` handler elsewhere. |
| API | `POST /api/push/subscribe` `{ subscription, reminderTime, timeZone, quietStart, quietEnd, maxPerDay }` → 204 · `PATCH /api/push/preferences` · `POST /api/push/unsubscribe` `{ endpoint }` → 204. Zod-validated, rate-limited per IP; until accounts exist the endpoint itself is the capability (no other identifier). |
| Table | `push_subscriptions(endpoint text unique, p256dh, auth, reminder_minute smallint, time_zone text, quiet_start, quiet_end, max_per_day, last_sent_local_date date, last_seen_at timestamptz, created_at)`. No habit names, mood data or pet details. |
| Sender | A cron every 15 minutes picks rows whose local time (their IANA zone) is in the current slot, outside quiet hours, not yet sent today, and sends one generic gentle message ("Ready for one small step today? 🌱"). The payload is encrypted end to end (RFC 8291), so the push service can't read it. 404/410 responses delete the row. |
| Gentleness | At most `max_per_day`, never during quiet hours, never more than one a day by default. The client refreshes `last_seen_at` when the app opens (at most daily); after 14 days without an open the relay sends one "the garden is here whenever you are" note and then pauses itself until the next open. No streak or loss wording, ever. |
| Children | Little Sprouts never subscribes, never shows a prompt, and has no reminder settings. |
| Launch checklist | Privacy policy + data-retention updates (subscription data, deletion on unsubscribe, 30-day purge of paused rows), DPIA note, owner sign-off on hosting cost. |
