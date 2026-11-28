import type { ActivityId } from '../engine/activities';
import type { ActivityComponent } from './types';
import { WaterSprout } from './WaterSprout';
import { SunshineMaker } from './SunshineMaker';
import { ColorMatch } from './ColorMatch';
import { ShapeSorter } from './ShapeSorter';
import { AnimalSounds } from './AnimalSounds';
import { CountingGarden } from './CountingGarden';
import { CleanUp } from './CleanUp';
import { MusicMaker } from './MusicMaker';
import { BubblePop } from './BubblePop';
import { MatchFeeling } from './MatchFeeling';
import { GardenMemory } from './GardenMemory';
import { BedtimeSprout } from './BedtimeSprout';

export const ACTIVITY_COMPONENTS: Record<ActivityId, ActivityComponent> = {
  water: WaterSprout,
  sunshine: SunshineMaker,
  color: ColorMatch,
  shapes: ShapeSorter,
  animals: AnimalSounds,
  counting: CountingGarden,
  cleanup: CleanUp,
  music: MusicMaker,
  bubbles: BubblePop,
  feelings: MatchFeeling,
  memory: GardenMemory,
  bedtime: BedtimeSprout,
};
