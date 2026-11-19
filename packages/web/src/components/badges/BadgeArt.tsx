import type { AchievementFamily } from '@batonator/domain';
import {
  Axe,
  Baby,
  Beer,
  Briefcase,
  Candy,
  Cat,
  Church,
  Coffee,
  Cpu,
  Crown,
  DoorClosed,
  Drama,
  Eye,
  Feather,
  Fish,
  Flame,
  Gavel,
  Gem,
  Ghost,
  Hand,
  Heart,
  Image as ImageIcon,
  Infinity as InfinityIcon,
  Landmark,
  Laugh,
  Lightbulb,
  Lock,
  Martini,
  Medal,
  Moon,
  PenLine,
  Repeat,
  Rocket,
  Scale,
  Shovel,
  Skull,
  Sparkles,
  Star,
  Sunrise,
  Timer,
  Trophy,
  Undo2,
  Users,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';

/** One drawing per badge. A badge missing here falls back to the trophy. */
const ICONS: Record<string, LucideIcon> = {
  bucheron: Axe,
  hattrick: Zap,
  feu: Flame,
  retour: Ghost,
  maire: Crown,
  encadre: ImageIcon,
  pantheon: Landmark,
  palme: Trophy,
  genie: Lightbulb,
  unanime: Users,
  drole: Laugh,
  clivant: Scale,
  jure: Gavel,
  implacable: Skull,
  artichaut: Heart,
  girouette: Wind,
  degaine: Timer,
  archeo: Shovel,
  greffier: PenLine,
  tournee: Beer,
  temoin: Eye,
  comble: Drama,
  tremble: Undo2,
  boomerang: Repeat,
  honnete: Hand,
  confession: Church,
  preventif: Sunrise,
  filante: Star,
  constellation: Sparkles,
  prodvendredi: Rocket,
  chelem: Medal,
  poisson: Fish,
  papillote: Candy,
  vendredi13: Cat,
  lundi: Coffee,
  metro: Moon,
  heuresup: Briefcase,
  haiku: Feather,
  fullstack: Cpu,
  bar: Martini,
  toctoc: DoorClosed,
  monsieur: Baby,
  collection: Gem,
  complet: InfinityIcon,
};

interface Props {
  badge: { id: string; family: AchievementFamily; tier: number; secret: boolean };
  size?: 'xs' | 's' | 'm' | 'l';
}

/**
 * The drawing of a badge. Decorative: its name is always written next to it. Each theme dresses it
 * its own way (styles/badges.css): marker, enamel pin, pixels, rubber stamp, sticker.
 */
export function BadgeArt({ badge, size = 'm' }: Props) {
  const locked = badge.tier === 0;
  const Icon = locked && badge.secret ? Lock : (ICONS[badge.id] ?? Trophy);
  return (
    <span
      className={`ach ach-${size} fam-${badge.family} tier-${badge.tier}${locked ? ' is-locked' : ''}`}
      aria-hidden="true"
    >
      <span className="ach-face">
        <Icon className="ach-icon" strokeWidth={2.25} focusable="false" />
      </span>
    </span>
  );
}
