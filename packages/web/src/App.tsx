import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MemberView } from '@batonator/domain';
import { api, isSessionExpired } from './api';
import { packProgress } from './bento';
import { closeWelcome, pendingWelcome, useTheme } from './themes';
import { today } from './season';
import { useIdentity } from './identity';
import { href, useRoute } from './router';
import { Avatar } from './components/Avatar';
import { Board } from './components/Board';
import { GiveBaton } from './components/GiveBaton';
import { GiveStar } from './components/GiveStar';
import { IdentityPicker } from './components/IdentityPicker';
import { JokeDetail } from './components/JokeDetail';
import { MemberPage } from './components/MemberPage';
import { BadgeToast } from './components/badges/BadgeToast';
import { PackComplete } from './components/PackComplete';
import { RewindList } from './components/RewindList';
import { RewindPlayer } from './components/RewindPlayer';
import { SessionExpired, useSessionExpired } from './components/SessionExpired';
import { StatsPage } from './components/StatsPage';
import { ModeToggle } from './components/ModeToggle';
import { ThemePicker } from './components/ThemePicker';
import { Top10 } from './components/Top10';
import { UndoToast, type Given } from './components/UndoToast';
import { WelcomeScreen } from './components/WelcomeScreen';
import { NewYearSky } from './components/season/NewYearSky';
import { NewYearSurprise } from './components/season/NewYearSurprise';
import { SeasonScene } from './components/season/SeasonScene';
import { NetworkScene } from './components/shortways/NetworkScene';
import { ThemeScenery } from './components/scenery/ThemeScenery';

export function App() {
  const { memberId: pickedId, choose } = useIdentity();
  const route = useRoute();
  const brand = useTheme();
  // Who am I: the member picked in local mode, or the signed-in account (Cloudflare Access).
  const session = useQuery({ queryKey: ['me', pickedId], queryFn: () => api.me(pickedId) });
  // The give form, open with an author already chosen when it starts from a teammate.
  const [giving, setGiving] = useState<{ targetId?: string } | null>(null);
  const [litRow, setLitRow] = useState<string | null>(null);
  // The star form (#56), same idea.
  const [starring, setStarring] = useState<{ targetId?: string } | null>(null);
  const [given, setGiven] = useState<Given | null>(null);
  const [moment, setMoment] = useState<{ member: MemberView; count: number } | null>(null);
  // A seasonal theme's welcome not seen yet this year (the New Year's surprise, in January).
  const [welcome, setWelcome] = useState(pendingWelcome);
  const queryClient = useQueryClient();
  // Access let the session go (#82): nothing works until signing in again, say only that.
  const expired = useSessionExpired() || isSessionExpired(session.error);
  const clearGiven = useCallback(() => setGiven(null), []);
  useEffect(() => {
    if (!litRow) return;
    const timer = setTimeout(() => setLitRow(null), 4000);
    return () => clearTimeout(timer);
  }, [litRow]);

  const signedIn = session.data?.mode === 'account';
  // A stored id that no longer exists (fresh database) sends you back to the picker.
  const me = session.data?.member ?? null;
  const memberId = me?.id ?? null;
  const identified = Boolean(me) && !expired;

  return (
    <div className="app">
      <header className="topbar">
        <a href={href.board} className="brand">
          {brand.logo && (
            <span className="brand-badge">
              <img src={brand.logo.src} alt={brand.logo.alt} width="136" height="48" />
            </span>
          )}
          <span className="logo hand">Batonator</span>
          {brand.season && <span className="logo-year">{today().getFullYear()}</span>}
          {brand.tag && <span className="logo-tag">{brand.tag}</span>}
        </a>
        {identified && (
          <nav className="nav" aria-label="Navigation">
            <a href={href.board} aria-current={route.name === 'board' ? 'page' : undefined}>
              Tableau
            </a>
            <a href={href.top} aria-current={route.name === 'top' ? 'page' : undefined}>
              Top 10
            </a>
            <a href={href.stats} aria-current={route.name === 'stats' ? 'page' : undefined}>
              Stats
            </a>
            <a
              href={href.rewinds}
              aria-current={
                route.name === 'rewinds' || route.name === 'rewind' ? 'page' : undefined
              }
            >
              Rewind
            </a>
          </nav>
        )}
        <div className="me">
          {identified && (
            <>
              <button type="button" className="btn btn-red give-fab" onClick={() => setGiving({})}>
                + Mettre un bâton
              </button>
              {signedIn ? (
                <>
                  {/* My name opens my page: my bâtons, « Changer ma photo » (#72). */}
                  <a
                    href={me ? href.member(me.id) : href.board}
                    className="chip chip-me"
                    title="Voir ma page"
                  >
                    {me && <Avatar member={me} size="s" />}
                    <span className="chip-name">{me?.displayName}</span>
                  </a>
                  <a
                    href="/cdn-cgi/access/logout"
                    className="theme-toggle signout"
                    aria-label="Se déconnecter"
                    title="Se déconnecter"
                    onClick={(event) => {
                      // Already expired, Access's logout only says « No Access cookie found »:
                      // sign in again instead (#82).
                      event.preventDefault();
                      const logout = event.currentTarget.href;
                      void api.sessionAlive().then(
                        (alive) =>
                          alive ? window.location.assign(logout) : window.location.reload(),
                        () => window.location.assign(logout),
                      );
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path
                        d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </a>
                </>
              ) : (
                <button
                  type="button"
                  className="chip chip-me"
                  onClick={() => choose(null)}
                  title="Changer d’identité"
                >
                  {me && <Avatar member={me} size="s" />}
                  <span className="chip-name">{me?.displayName}</span>
                  <span aria-hidden="true">▾</span>
                </button>
              )}
            </>
          )}
          <ModeToggle />
        </div>
      </header>

      <main className="content">
        {expired ? (
          <SessionExpired />
        ) : session.isPending ? (
          <p className="muted">Chargement…</p>
        ) : session.isError ? (
          <section className="panel">
            <p className="error">{session.error.message}</p>
          </section>
        ) : !identified || !memberId ? (
          session.data.mode === 'account' ? (
            <WelcomeScreen me={session.data} />
          ) : (
            <IdentityPicker onChoose={choose} />
          )
        ) : route.name === 'top' ? (
          <Top10 kind={route.kind} />
        ) : route.name === 'joke' ? (
          <JokeDetail id={route.id} memberId={memberId} />
        ) : route.name === 'rewinds' ? (
          <RewindList />
        ) : route.name === 'rewind' ? (
          <RewindPlayer periodKey={route.key} memberId={memberId} ownerId={route.memberId} />
        ) : route.name === 'stats' ? (
          <StatsPage />
        ) : route.name === 'member' ? (
          <MemberPage
            id={route.id}
            memberId={memberId}
            onGive={(targetId) => setGiving({ targetId })}
            onStar={(targetId) => setStarring({ targetId })}
          />
        ) : (
          <Board
            memberId={memberId}
            litRow={litRow}
            onGive={(targetId) => setGiving({ targetId })}
            onStar={() => setStarring({})}
          />
        )}
      </main>

      {giving && memberId && (
        <GiveBaton
          memberId={memberId}
          initialTargetId={giving.targetId}
          onClose={() => setGiving(null)}
          onGiven={(baton) => {
            setGiving(null);
            setGiven({ kind: 'baton', item: baton });
            // Back to the board, where the new bâton shows, its row lit up for a moment.
            setLitRow(baton.target.id);
            window.location.hash = href.board;
            // A fifth bâton (tenth…) completes a pack: celebrate it, for any of the authors (#96).
            const authorIds = [baton.target, ...baton.coAuthors].map((a) => a.id);
            void queryClient
              .fetchQuery({ queryKey: ['board'], queryFn: api.board })
              .then((rows) => {
                const row = rows.find(
                  (r) => authorIds.includes(r.member.id) && packProgress(r.received).complete,
                );
                if (row) setMoment({ member: row.member, count: row.received });
              });
          }}
        />
      )}
      {moment && (
        <PackComplete member={moment.member} count={moment.count} onClose={() => setMoment(null)} />
      )}
      {starring && memberId && (
        <GiveStar
          memberId={memberId}
          initialTargetId={starring.targetId}
          onClose={() => setStarring(null)}
          onGiven={(star) => {
            setStarring(null);
            setGiven({ kind: 'star', item: star });
          }}
        />
      )}
      {identified && memberId && <BadgeToast key={memberId} memberId={memberId} />}
      {given && memberId && (
        <UndoToast key={given.item.id} memberId={memberId} given={given} onDone={clearGiven} />
      )}

      {brand.id === 'nouvelan' && <NewYearSky />}
      {brand.id === 'saison' && <SeasonScene />}
      {brand.id === 'shortways' && <NetworkScene />}
      {brand.scenery && <ThemeScenery key={brand.id} id={brand.id} scenery={brand.scenery} />}
      {identified && welcome && (
        <NewYearSurprise
          year={welcome.year}
          onClose={(keep) => {
            closeWelcome(welcome.theme, welcome.year, keep);
            setWelcome(null);
          }}
        />
      )}

      <footer className="footer muted small">
        {/* Say "local" only when the server says so: online, a failed session is not local. */}
        <span>
          {session.data?.mode === 'dev'
            ? 'Version locale · aucune donnée ne quitte cette machine'
            : 'Accès réservé à l’équipe'}
        </span>
        <ThemePicker />
      </footer>
    </div>
  );
}
