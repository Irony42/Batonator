import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Hero } from './board/Hero';
import { Ranking } from './board/Ranking';
import { Recent } from './board/Recent';
import { RewindTile } from './board/RewindTile';
import { Streak } from './board/Streak';
import { StarsTile } from './Stars';

interface Props {
  memberId: string;
  /** Row that just received a bâton: lit up for a moment. */
  litRow?: string | null;
  onGive: (targetId: string) => void;
  /** Opens the star form (#56). */
  onStar: () => void;
}

/** The home page: a bento of tiles, each theme dresses them its own way. */
export function Board({ memberId, litRow = null, onGive, onStar }: Props) {
  const board = useQuery({ queryKey: ['board'], queryFn: api.board, refetchInterval: 15_000 });
  const badges = useQuery({
    queryKey: ['team-achievements'],
    queryFn: api.teamAchievements,
    refetchInterval: 30_000,
  });
  const leader = board.data?.[0]?.received ? board.data[0] : null;

  return (
    <div className="bento">
      <h1 className="sr-only">Le tableau</h1>
      <Hero leader={leader} loading={board.isPending} />
      <Recent memberId={memberId} />

      <Ranking
        rows={board.data}
        badges={badges.data}
        loading={board.isPending}
        failed={board.isError}
        memberId={memberId}
        litRow={litRow}
        onGive={onGive}
      />

      <Streak />
      <RewindTile />
      <StarsTile onGive={onStar} />
    </div>
  );
}
