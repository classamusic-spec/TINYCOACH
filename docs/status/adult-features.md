# Adult features — build status

Owner: adult-features agent · Updated 2026-11-28 · Everything is local-first (no backend wired).

Statuses: NOT_STARTED · IN_PROGRESS · IMPLEMENTED_UNTESTED · TESTED · MOCK_ONLY · BLOCKED · OWNER_REVIEW_REQUIRED

| Feature | Spec | Status | Key files | Tests | Notes |
| --- | --- | --- | --- | --- | --- |
| Habits — Today (routines by time of day, complete/undo, low-energy version, step breakdown, Sunbeam, rest day, gentle consistency) | §9 | TESTED | `src/features/habits/{HabitsScreen,HabitRow,CheckButton,habitActions,habitInsights}.tsx/ts` | Core completion/undo/routine logic covered by `tests/unit/progression.test.ts` (lead); UI verified by screenshots + scripted clicks | No breakable streaks; "showed up X of last 7 days" only |
| Habits — All / Archived (reorder, restore, delete w/ confirm) | §9 | IMPLEMENTED_UNTESTED | `HabitsScreen.tsx` | Visual only | Deleting keeps earned XP (ledger integrity) |
| Habit details (14-week heat map, stats, steps, low-energy) | §9 | IMPLEMENTED_UNTESTED | `HabitDetailSheet.tsx`, `habitInsights.ts` | Screenshot | Responsive grid, no horizontal scroll |
| Habit editor (templates, emoji picker, size→XP preview, time of day, daily/days/weekly, low-energy, steps add/reorder/remove, reminder pref, archive/restore/delete) | §9 | IMPLEMENTED_UNTESTED | `HabitEditorScreen.tsx`, `EmojiPicker.tsx` | Screenshot + scripted template fill | Reminder is a saved preference only ("notifications coming soon") |
| Focus timer (2/5/10/25 + custom, one task, wall-clock ring, pause/resume, end early, cancel, break timer, ambient toggle, 3D companion behind) | §10 | TESTED | `src/features/focus/FocusScreen.tsx`, `src/game/services/focusService.ts`, `src/stores/focusStore.ts` | `tests/unit/adult/focus.test.ts` (7) | XP via `grant('focus:<id>')` + `focusXp()` caps; wide screens move the panel aside so the companion stays visible |
| Mood check-in (8 original faces, intensity, private note, supportive response + tiny action, helpline note for low moods) | §15 | TESTED | `src/features/mood/{MoodScreen,MoodFace,moods}.tsx/ts`, `src/game/services/moodService.ts`, `src/stores/moodStore.ts` | `tests/unit/adult/mood.test.ts` (3) | XP once/day via `mood:<dateKey>`; note never leaves the mood store (asserted) |
| Mood calendar, history, export, delete (single/all) | §15 | IMPLEMENTED_UNTESTED | `MoodScreen.tsx` | Export covered by unit test; UI screenshot | |
| Coach chat (provider-independent `CoachProvider`, offline `DemoCoachProvider`) | §16 | MOCK_ONLY | `src/game/services/coachService.ts`, `src/features/coach/{CoachScreen,coachActions}.tsx/ts`, `src/stores/coachStore.ts` | `tests/unit/adult/coach.test.ts` (16) | Badged "Demo coach · offline, no AI". Task breakdown, habit preview→confirm, progress (counts only), breaks, crisis resources (988 / findahelpline / local emergency), rate limit 8/min, delete conversation |
| Settings (appearance, 3D quality, sound + per-category + ambient + on-device voice, haptics, Standard/Simplified, reminder prefs, time zone/day start/bedtime, export/demo/replay/delete, "Little Sprouts saved data — Remove from this device" while that retired data is here (D-0xx), help/legal/studio, about) | §6, §7, §26 | TESTED (data tools) / IMPLEMENTED_UNTESTED (UI) | `src/features/settings/{SettingsScreen,dataTools,chrome}.tsx/ts` | `tests/unit/adult/support-settings.test.ts` (export payload, delete-all) | Notifications labeled "not delivered yet" |
| Support (searchable FAQ, local tickets with real IDs, ticket list, crisis note) | §24 | MOCK_ONLY | `src/features/support/{SupportScreen,faq}.tsx/ts`, `src/stores/supportStore.ts` | `tests/unit/adult/support-settings.test.ts` (ticket + FAQ) | Ticket ID shown only after the store write is confirmed; labeled "saved on this device — inbox not connected" |
| Legal pages (14 drafts + index) | §26 | OWNER_REVIEW_REQUIRED | `docs/legal/*.md` (source of truth), `src/features/legal/{LegalScreen,documents,Markdown}.tsx/ts` | Screenshot | Every page has a "Draft — requires qualified legal review" banner; placeholders, no fabricated entity data. Also `docs/legal/LAUNCH_REVIEW_CHECKLIST.md` + data inventory table |

## Verification run (2026-11-28)
- `npx tsc -p tsconfig.json --noEmit` → 0 errors (whole project at time of run).
- `npx vitest run tests/unit/adult tests/unit/rules.test.ts tests/unit/progression.test.ts tests/unit/sound.test.ts` → 7 files, 62 tests passed (34 adult).
- Playwright capture `node artifacts/adult/capture.mjs` (dev server :5175) → 90 screenshots in `artifacts/adult/shots/` across mobile light/dark (390×844), desktop light/dark (1280×800), and narrow (320×640); `artifacts/adult/report.json` records 0 console/page errors in every variant. The script drives real flows: load demo via Settings, complete a habit, open details, fill a template, start/finish focus, mood check-in, coach breakdown + crisis, contact form → ticket.

## Mocks / not live
- Coach: deterministic offline rules, no AI provider.
- Support: tickets stored locally; no inbox/email/escalation delivery.
- Reminders/notifications: preferences only.
- Legal: drafts pending counsel.

## Known gaps
- No component tests for the screens (logic is unit-tested; UI verified by screenshots).
- Habit reorder is up/down buttons (no drag).
- Focus "dew" is only paid when XP > 0; consider a daily Dewdrop cap in `economy.ts`.
- `Sheet`/`Dialog` are portaled from feature code (`Portal` in `src/features/settings/chrome.tsx`) because `<Page>` creates a stacking context under the fixed nav; ideally the design system portals them itself.
