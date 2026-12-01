/**
 * Daily finds' screens in one lazy chunk: the find card (Home) and the Curiosity cabinet (Garden → Keepsakes), with
 * the find art, the rules and the award listener. Loaded through features/home/FindMoment.tsx, so neither the first
 * load nor the Garden chunk carries them (one dynamic chunk, like a route's).
 */
export { FindCard } from './FindCard';
export { CuriosityCabinet } from './CuriosityCabinet';
