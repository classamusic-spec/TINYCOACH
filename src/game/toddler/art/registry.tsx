/**
 * Art registry: string id → sticker art. Used for activity icons on the map
 * and for stickers in the sticker book.
 */
import type { WorldId } from '../engine/activities';
import { COLORS } from '../activities/logic';
import { Bun, Cat, Dog, Frog, Bird } from './animals';
import { Island } from './Island';
import { Bubble, Butterfly, Cloud, Drop, Flower, Heart, Ladybug, Leaf, Moon, MusicNote, Rainbow, Star, Sun, Mushroom } from './nature';
import { ShapeArt } from './shapes';
import { Sprout } from './Sprout';
import { Balloon, Basket, Block, CardBack, Duck, Teddy, WateringCan } from './things';

export function ArtIcon({ art, size = 64, className }: { art: string; size?: number; className?: string }) {
  const p = { size, className };
  if (art.startsWith('island-')) return <Island {...p} world={art.slice('island-'.length) as WorldId} />;
  switch (art) {
    case 'wateringCan':
      return <WateringCan {...p} />;
    case 'drop':
      return <Drop {...p} />;
    case 'sun':
      return <Sun {...p} />;
    case 'cloud':
      return <Cloud {...p} face />;
    case 'balloon':
      return <Balloon {...p} color={COLORS[0]!} />;
    case 'rainbow':
      return <Rainbow {...p} />;
    case 'shapeStar':
      return <ShapeArt {...p} kind="star" />;
    case 'block':
      return <Block {...p} />;
    case 'dog':
      return <Dog {...p} />;
    case 'cat':
      return <Cat {...p} />;
    case 'bird':
      return <Bird {...p} />;
    case 'flower':
      return <Flower {...p} face />;
    case 'ladybug':
      return <Ladybug {...p} />;
    case 'teddy':
      return <Teddy {...p} />;
    case 'duck':
      return <Duck {...p} />;
    case 'basket':
      return <Basket {...p} />;
    case 'musicNote':
      return <MusicNote {...p} />;
    case 'frog':
      return <Frog {...p} />;
    case 'bubble':
      return <Bubble {...p} />;
    case 'butterfly':
      return <Butterfly {...p} />;
    case 'heart':
      return <Heart {...p} face />;
    case 'buddyHappy':
      return <Bun {...p} feeling="happy" />;
    case 'mushroom':
      return <Mushroom {...p} />;
    case 'leaf':
      return <Leaf {...p} />;
    case 'moon':
      return <Moon {...p} />;
    case 'star':
      return <Star {...p} face />;
    case 'card':
      return <CardBack {...p} />;
    case 'sprout':
      return <Sprout {...p} bounce={false} />;
    default:
      return <Star {...p} />;
  }
}
