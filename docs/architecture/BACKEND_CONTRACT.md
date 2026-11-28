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
| `tc.coach.v1`, `tc.support.v1` | `coach_conversations` (opt-in), `support_tickets`, `support_messages` |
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
