# Data Retention Policy & Data Inventory

> **Draft — requires qualified legal review before publication.** Version [VERSION] · Effective [EFFECTIVE DATE]. Bracketed items are placeholders to be completed by the owner; nothing here claims a registration, certification, or compliance status.

## Where data lives in this build
All data is stored in **your browser’s local storage on this device**. Nothing is stored on our servers.

| Data | Storage key | Purpose | Shared with | Kept until | How to delete |
| --- | --- | --- | --- | --- | --- |
| Settings | tc.settings.v1 | App preferences | No one | You delete it | Settings → Delete all data |
| Profile & consents | tc.profile.v1 | Names, goals, consent records | No one | You delete it | Settings → Delete all data |
| Habits & completions | tc.habits.v1 | Your habit list and history | No one | You delete it | Delete a habit, or delete all data |
| Progress | tc.progress.v1 | XP, Dewdrops, stage, postcards | No one | You delete it | Delete all data |
| Companion & garden | tc.pet.v1 | Care, cosmetics, environment | No one | You delete it | Delete all data |
| Mood check-ins | tc.mood.v1 | Personal reflection (sensitive) | No one | You delete it | Delete entries in Mood, or delete all data |
| Focus sessions | tc.focus.v1 | Focus history | No one | You delete it | Delete all data |
| Old demo chat (removed 5 Dec 2026) | tc.coach.v1 | Conversation history from the earlier preview, if any | No one | You delete it | Settings → Your data → Delete all data |
| Support requests | tc.support.v1 | Saved help requests | No one (inbox not connected) | You delete it | Delete all data |
| Little Sprouts (retired 2026-12-01) | tc.littleSprouts.v1 | Anonymous game progress and parent settings saved before the retirement; no longer read, written or restored from backups | No one | You delete it | Settings → Your data → Little Sprouts saved data → Remove from this device, or delete all data |
| Loop health ledger | tc.metrics.v1 | Whether the daily loop works: counts and yes/no per day, no content | No one | Day records 120 days; the rest until you delete it | Design studio → Loop health → Reset ledger, or delete all data |
| Trips & keepsakes | tc.expeditions.v1 | The companion's trips and dreams, stories told, keepsakes found | No one | You delete it (the readable story list keeps the last 1,000) | Delete all data |
| Bond | tc.bond.v1 | Care counts, bond points, milestones and tricks unlocked | No one | You delete it | Delete all data |
| Memory Jar notes | tc.memories.v1 | Optional one-line notes you write at tuck-in (personal), plus which weekly cards were shown | No one (sharing the month page includes notes only if you turn that on) | You delete it | Delete a note in the Memory Jar, or delete all data |
| Garden visitors | tc.visitors.v1 | The day each visitor first came | No one | You delete it | Delete all data |

## Loop health ledger (on-device)
To learn whether the daily loop helps (do people come back, how often the Sunbeam fills, do they return after a
break), the app keeps a small ledger of **facts, never content** under `tc.metrics.v1`:
- **Per local day, kept 120 days then pruned:** opened (yes/no), sessions, steps, low-energy steps, Sunbeam filled,
  mood check-in (yes/no, never the mood), focus sessions, care actions, rest day, postcards, level-ups, and how many
  sessions started between 23:00 and 05:00.
- **Kept until you delete it:** hatch day, installed app or browser, platform family (iOS / Android / desktop / other),
  milestone days (first step and how soon after hatching, first full Sunbeam, the day each form was reached, demo
  used) and day-1/7/30 return (yes/no).
- **Never stored:** habit titles or categories, mood values, notes, names, IDs, or clock times (day keys only).
- **Little Sprouts records nothing:** while a child session is active, or on child screens, nothing is written.
- **Nothing leaves the device:** no network call, no analytics SDK. The design studio's “Copy anonymous summary”
  copies aggregates (no content, no IDs, no dates) to the clipboard only when someone taps it, for example a beta
  tester who chooses to share it.

## Future server retention
When cloud features launch, server-side retention periods ([RETENTION PERIOD]) and automated cleanup jobs will be documented here before any data is collected.
