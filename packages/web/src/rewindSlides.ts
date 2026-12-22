import {
  WEEKDAYS_FR,
  addDays,
  archetypeLine,
  type Rewind,
  type RewindJoke,
  type RewindPeriodInfo,
} from '@batonator/domain';
import { authorNames, formatScore, ofName, plural } from './format';
import { ofPeriod, ordinal } from './themes/words';

export interface Slide {
  id: string;
  kicker: string;
  title: string;
  /** A big number or word shown huge. */
  big?: string;
  lines: string[];
  quote?: { text: string; meta: string; context: string };
}

const MONTHLY = new Set(['intro', 'me', 'signature', 'archetype', 'team', 'team-best', 'outro']);

/**
 * The Rewind story, slide by slide. A month gets the short version. `own` is false for a
 * colleague's Rewind opened from their link: it speaks of them by name, never with « tu ».
 */
export function buildSlides(r: Rewind, own = true): Slide[] {
  const isYear = r.period.kind === 'year';
  const when = `en ${r.period.label}`;
  const name = r.member.displayName;
  const slides: (Slide | null | false)[] = [
    {
      id: 'intro',
      kicker: 'Rewind',
      title: own
        ? isYear
          ? `Ton année ${r.period.label} en blagues pourries`
          : `Ton mois ${ofPeriod(r.period.label)} en blagues pourries`
        : isYear
          ? `L’année ${r.period.label} ${ofName(name)} en blagues pourries`
          : `Le mois ${ofPeriod(r.period.label)} ${ofName(name)} en blagues pourries`,
      lines: [
        !r.period.complete
          ? 'Période en cours : le compte n’est pas fini.'
          : own
            ? 'Accroche-toi.'
            : 'C’est parti.',
      ],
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
      kicker: own ? 'Ton compteur' : 'Son compteur',
      title: !r.me.received ? 'Rien. Le néant.' : own ? 'Tu as fait fort' : `${name} a fait fort`,
      big: String(r.me.received),
      lines: [
        `${r.me.received > 1 ? 'bâtons' : 'bâton'} pour ${own ? 'toi' : name} ${when}`,
        `${plural(r.me.given, 'bâton donné', 'bâtons donnés')} · ${plural(r.me.selfReported, 'auto-dénonciation', 'auto-dénonciations')}`,
        `${ordinal(r.me.rank)} de l’équipe sur ${r.me.memberCount}`,
      ],
    },
    r.worstJoke && {
      id: 'signature',
      kicker: own ? 'Ta blague signature' : 'Sa blague signature',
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
        kicker: own ? 'Ton créneau' : 'Son créneau',
        title: `Le ${WEEKDAYS_FR[r.busiestWeekday]}, vers ${r.busiestHour} h`,
        lines: [own ? 'C’est là que tu frappes le plus.' : `C’est là que ${name} frappe le plus.`],
      },
    r.duo && {
      id: 'duo',
      kicker: own ? 'Ton duo' : 'Son duo',
      title: r.duo.member.displayName,
      lines: [
        `${plural(r.duo.exchanged, 'bâton échangé', 'bâtons échangés')}, dans un sens ou dans l’autre.`,
      ],
    },
    r.longestStreak > 1 && {
      id: 'streak',
      kicker: own ? 'Ta plus longue série' : 'Sa plus longue série',
      title: `${r.longestStreak} jours de suite`,
      big: String(r.longestStreak),
      lines: ['Un bâton par jour, sans relâche.'],
    },
    {
      id: 'archetype',
      kicker: own ? 'Ton archétype' : 'Son archétype',
      title: r.archetype.title,
      lines: [own ? r.archetype.description : archetypeLine(r.archetype.code)],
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
    r.team.bestJoke &&
      r.team.bestJoke.id !== r.team.jokeOfPeriod?.id && {
        id: 'team-best',
        kicker: isYear ? 'La meilleure de l’année' : 'La meilleure du mois',
        title: 'Celle qui a (presque) fait rire',
        lines: [],
        quote: jokeQuote(r.team.bestJoke, true),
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
    context: joke.context,
    meta: withAuthor
      ? `${authorNames({ target: joke.author, coAuthors: joke.coAuthors })} · moyenne ${formatScore(joke.average)}/5 · ${votes}`
      : `Moyenne ${formatScore(joke.average)}/5 · ${votes}`,
  };
}
