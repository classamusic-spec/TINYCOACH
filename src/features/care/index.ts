/**
 * The care batch's lazy chunk: the snack tray (Home, from the care dock) and the Snack book (Garden → Keepsakes),
 * with the snack art, rules, lines and the Snack book store. One chunk for both, fetched by whichever needs it first
 * (CareDock at idle, or features/care/lazy.tsx), so it never changes how the first load is split.
 */
export { SnackTray } from './SnackTray';
export { SnackBook } from './SnackBook';
