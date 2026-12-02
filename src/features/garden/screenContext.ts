/**
 * What the Island screen shares with the bodies it loads lazily (journal pages, the Wardrobe, Places), kept in its own
 * small module so those chunks never import the screen itself.
 */
import { createContext, useContext } from 'react';

export interface IslandScreenApi {
  /** The form being previewed in 3D (Forms page), or null. */
  preview: number | null;
  setPreview: (stage: number | null) => void;
}

export const IslandScreenContext = createContext<IslandScreenApi>({ preview: null, setPreview: () => {} });

export const useIslandScreen = (): IslandScreenApi => useContext(IslandScreenContext);
