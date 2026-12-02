/**
 * Where focus goes as the journal changes page (no React, no art: the landing imports it without the page kit).
 * A page opened from a tile takes focus on its title; back on the landing, the tile you came from takes it again.
 */

/** The page last open (the landing gives its tile focus when you come back from it). */
export const journalFocus: { lastPage: string | null } = { lastPage: null };

/** Focus was dropped (the tile or button that was pressed has left the screen): nothing has it now. */
export const focusLost = (): boolean => typeof document !== 'undefined' && (!document.activeElement || document.activeElement === document.body);
