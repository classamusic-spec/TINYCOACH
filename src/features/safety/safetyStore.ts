/**
 * "Keep Mallow safe" record for this browser (`tc.safety.v1`): did we ask for
 * persistent storage and what did the browser say, when was the last backup
 * saved, and has the once-only install moment happened. It describes the
 * device, not the garden, so a restore keeps this device's copy.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SAFETY_STORAGE_KEY } from '@/features/settings/dataTools';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';

export interface SafetyRecord {
  /** navigator.storage.persist() was asked once, after onboarding. */
  persistAsked: boolean;
  /** The browser promised not to clear this site's data. */
  persisted: boolean;
  /** When "Save a backup" last produced a file. */
  lastBackupAt: string | null;
  /** First full Sunbeam or first evolution seen: the install moment is due. */
  installEligibleAt: string | null;
  /** The install moment was shown (it never shows again by itself). */
  installShownAt: string | null;
  /** "Start fresh" on the Home Screen welcome-back card. */
  welcomeOfferDismissedAt: string | null;
}

interface SafetyState extends SafetyRecord {
  patch: (p: Partial<SafetyRecord>) => void;
}

const defaults = (): SafetyRecord => ({
  persistAsked: false,
  persisted: false,
  lastBackupAt: null,
  installEligibleAt: null,
  installShownAt: null,
  welcomeOfferDismissedAt: null,
});

export const useSafety = create<SafetyState>()(
  persist(
    (set) => ({
      ...defaults(),
      patch: (p) => set(p),
    }),
    // Saves through stores/safeStorage.ts like every store: blocked or full storage never breaks the app.
    { name: SAFETY_STORAGE_KEY, version: 1, storage: safeJSONStorage() },
  ),
);

/** Which "Keep Mallow safe" sheet is open (not persisted). */
interface SafetyUiState {
  installOpen: boolean;
  openInstall: () => void;
  closeInstall: () => void;
}

export const useSafetyUi = create<SafetyUiState>((set) => ({
  installOpen: false,
  openInstall: () => set({ installOpen: true }),
  closeInstall: () => set({ installOpen: false }),
}));

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useSafety);
