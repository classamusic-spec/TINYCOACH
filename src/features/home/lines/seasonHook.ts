/**
 * The seasons' way into the idle thoughts (ThoughtBubble), kept tiny for the first load: the season moments chunk
 * (SeasonMoment.tsx) registers a provider when it loads; until then — or in Little Sprouts, a realm, or with seasons
 * off — the usual idle line is said.
 */
let provider: (() => string | null) | null = null;

export function setSeasonLineProvider(fn: (() => string | null) | null): void {
  provider = fn;
}

/** Sometimes an in-season thought instead of the usual idle one; null = say the usual one. Never throws. */
export function seasonIdleLine(): string | null {
  try {
    return provider?.() ?? null;
  } catch {
    return null;
  }
}
