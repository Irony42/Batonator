import {
  WEEKDAYS_FR,
  addDays,
  type Rewind,
  type RewindJoke,
  type RewindPeriodInfo,
} from '@batonator/domain';
import { formatScore, plural } from './format';

export interface Slide {
  id: string;
  kicker: string;
  title: string;
  /** A big number or word shown huge. */
  big?: string;
  lines: string[];
  quote?: { text: string; meta: string };
}

const MONTHLY = new Set(['intro', 'me', 'signature', 'archetype', 'team', 'outro']);

/** The Rewind story, slide by slide. A month gets the short version. */
export function buildSlides(r: Rewind): Slide[] {
  const isYear = r.period.kind === 'year';
  const when = `en ${r.period.label}`;
  const slides: (Slide | null | false)[] = [
    {
      id: 'intro',
      kicker: 'Rewind',
      title: isYear
        ? `Ton année ${r.period.label} en blagues pourries`
        : `Ton mois de ${r.period.label} en blagues pourries`,
      lines: [r.period.complete ? 'Accroche-toi.' : 'Période en cours : le compte n’est pas fini.'],
    },
    {
      id: 'team-total',
      kicker: 'L’équipe',
      title: 'Ensemble, vous avez récolté',
      big: String(r.team.total),
      lines: [`${r.team.total > 1 ? 'bâtons' : 'bâton'} ${when}`],
    },
    {
      id: 'me',
      kicker: 'Ton compteur',
      title: r.me.received ? 'Tu as fait fort' : 'Rien. Le néant.',
      big: String(r.me.received),
      lines: [
        `${r.me.received > 1 ? 'bâtons' : 'bâton'} pour toi ${when}`,
        `${plural(r.me.given, 'bâton donné', 'bâtons donnés')} · ${plural(r.me.selfReported, 'auto-dénonciation', 'auto-dénonciations')}`,
        `${ordinal(r.me.rank)} de l’équipe sur ${r.me.memberCount}`,
      ],
    },
    r.worstJoke && {
      id: 'signature',
      kicker: 'Ta blague signature',
      title: 'Celle qu’on n’oubliera pas',
      lines: [],
      quote: jokeQuote(r.worstJoke),
    },
    r.divisiveJoke &&
      r.divisiveJoke.id !== r.worstJoke?.id && {
        id: 'divisive',
        kicker: 'La plus clivante',
        title: 'Celle qui a divisé l’équipe',
        lines: [],
        quote: jokeQuote(r.divisiveJoke),
      },
    r.busiestWeekday !== null &&
      r.busiestHour !== null && {
        id: 'when',
        kicker: 'Ton créneau',
        title: `Le ${WEEKDAYS_FR[r.busiestWeekday]}, vers ${r.busiestHour} h`,
        lines: ['C’est là que tu frappes le plus.'],
      },
    r.duo && {
      id: 'duo',
      kicker: 'Ton duo',
      title: r.duo.member.displayName,
      lines: [
        `${plural(r.duo.exchanged, 'bâton échangé', 'bâtons échangés')}, dans un sens ou dans l’autre.`,
      ],
    },
    r.longestStreak > 1 && {
      id: 'streak',
      kicker: 'Ta plus longue série',
      title: `${r.longestStreak} jours de suite`,
      big: String(r.longestStreak),
      lines: ['Un bâton par jour, sans relâche.'],
    },
    {
      id: 'archetype',
      kicker: 'Ton archétype',
      title: r.archetype.title,
      lines: [r.archetype.description],
    },
    {
      id: 'team',
      kicker: isYear ? 'Le podium de l’année' : 'Le podium du mois',
      title: r.team.podium.length ? 'Les champions de la blague pourrie' : 'Personne sur le podium',
      lines: r.team.podium.map(
        (p, i) => `${i + 1}. ${p.member.displayName} · ${plural(p.received, 'bâton', 'bâtons')}`,
      ),
      quote: r.team.jokeOfPeriod ? jokeQuote(r.team.jokeOfPeriod, true) : undefined,
    },
    {
      id: 'outro',
      kicker: 'Fin',
      title: isYear ? 'Rendez-vous l’année prochaine' : 'Rendez-vous le mois prochain',
      lines: ['D’ici là, on rit des blagues, pas des personnes.'],
    },
  ];
  return slides.filter((s): s is Slide => Boolean(s) && (isYear || MONTHLY.has((s as Slide).id)));
}

/** Last month's Rewind, during the first 7 days of the new month. */
export function featuredRewind(months: RewindPeriodInfo[], today: string): RewindPeriodInfo | null {
  const lastMonth = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const found = months.find((m) => m.key === lastMonth && m.complete);
  return found && Number(today.slice(8, 10)) <= 7 ? found : null;
}

function jokeQuote(joke: RewindJoke, withAuthor = false) {
  const votes = plural(joke.votes, 'vote', 'votes');
  return {
    text: joke.quote,
    meta: withAuthor
      ? `${joke.author.displayName} · moyenne ${formatScore(joke.average)}/5 · ${votes}`
      : `Moyenne ${formatScore(joke.average)}/5 · ${votes}`,
  };
}

function ordinal(rank: number): string {
  return rank === 1 ? '1er' : `${rank}e`;
}
