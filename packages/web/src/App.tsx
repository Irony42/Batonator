import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { JokeView } from '@batonator/domain';
import { api } from './api';
import { useIdentity } from './identity';
import { href, useRoute } from './router';
import { Board } from './components/Board';
import { GiveBaton } from './components/GiveBaton';
import { IdentityPicker } from './components/IdentityPicker';
import { JokeDetail } from './components/JokeDetail';
import { MemberPage } from './components/MemberPage';
import { RewindList } from './components/RewindList';
import { RewindPlayer } from './components/RewindPlayer';
import { StatsPage } from './components/StatsPage';
import { Top10 } from './components/Top10';
import { UndoToast } from './components/UndoToast';

export function App() {
  const { memberId, choose } = useIdentity();
  const route = useRoute();
  const members = useQuery({ queryKey: ['members'], queryFn: api.members });
  const [giving, setGiving] = useState(false);
  const [planted, setPlanted] = useState<JokeView | null>(null);
  const clearPlanted = useCallback(() => setPlanted(null), []);

  const me = members.data?.find((m) => m.id === memberId);
  // A stored id that no longer exists (fresh database) sends you back to the picker.
  const identified = Boolean(me);

  return (
    <div className="app">
      <header className="topbar">
        <a href={href.board} className="logo hand">
          Batonator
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
        {identified && (
          <div className="me">
            <button type="button" className="btn btn-red" onClick={() => setGiving(true)}>
              + Mettre un bâton
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => choose(null)}
              title="Changer d’identité"
            >
              {me?.displayName}
            </button>
          </div>
        )}
      </header>

      <main className="content">
        {members.isPending ? (
          <p className="muted">Chargement…</p>
        ) : !identified || !memberId ? (
          <IdentityPicker onChoose={choose} />
        ) : route.name === 'top' ? (
          <Top10 />
        ) : route.name === 'joke' ? (
          <JokeDetail id={route.id} memberId={memberId} />
        ) : route.name === 'rewinds' ? (
          <RewindList />
        ) : route.name === 'rewind' ? (
          <RewindPlayer periodKey={route.key} memberId={memberId} />
        ) : route.name === 'stats' ? (
          <StatsPage />
        ) : route.name === 'member' ? (
          <MemberPage id={route.id} memberId={memberId} />
        ) : (
          <Board memberId={memberId} />
        )}
      </main>

      {giving && memberId && (
        <GiveBaton
          memberId={memberId}
          onClose={() => setGiving(false)}
          onGiven={(baton) => {
            setGiving(false);
            setPlanted(baton);
          }}
        />
      )}
      {planted && memberId && (
        <UndoToast memberId={memberId} baton={planted} onDone={clearPlanted} />
      )}

      <footer className="footer muted small">
        Version locale · aucune donnée ne quitte cette machine
      </footer>
    </div>
  );
}
