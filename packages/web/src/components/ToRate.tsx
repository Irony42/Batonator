import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RATING_LABELS, type Rating } from '@batonator/domain';
import { api } from '../api';
import { plural, timeAgo } from '../format';
import { href } from '../router';
import { useWords } from '../themes';
import { Avatar } from './Avatar';

const VALUES: Rating[] = [1, 2, 3, 4, 5];

/** « À noter »: the newest jokes waiting for my vote, rated in one tap from the board. */
export function ToRate({ memberId }: { memberId: string }) {
  const words = useWords();
  const queryClient = useQueryClient();
  const jokes = useQuery({
    queryKey: ['to-rate', memberId],
    queryFn: () => api.toRate(memberId),
    refetchInterval: 15_000,
  });
  const rate = useMutation({
    mutationFn: ({ id, value }: { id: string; value: Rating }) => api.rate(memberId, id, value),
    onSuccess: () => void queryClient.invalidateQueries(),
  });

  return (
    <section className="tile tile-rate to-rate" aria-labelledby="to-rate-title">
      <h2 id="to-rate-title" className="tile-title">
        {words.toRateTitle}
      </h2>
      {jokes.data?.length === 0 && <p className="muted">{words.toRateEmpty}</p>}
      {!!jokes.data?.length && (
        <p className="muted small">
          Les dernières blagues qui attendent ton vote, de 1 ({RATING_LABELS[1]}) à 5 (
          {RATING_LABELS[5]}). La moyenne s’affiche après.
        </p>
      )}
      <ul className="to-rate-list">
        {jokes.data?.map((joke) => (
          <li key={joke.id} className="to-rate-item">
            <Avatar member={joke.target} />
            <div className="to-rate-body">
              <a href={href.joke(joke.id)} className="to-rate-quote">
                « {joke.quote} »
              </a>
              <span className="muted small">
                {joke.target.displayName} · {timeAgo(joke.givenAt)} ·{' '}
                {plural(joke.ratingCount, 'vote', 'votes')}
              </span>
              <div className="to-rate-scale" role="group" aria-label={`Noter « ${joke.quote} »`}>
                {VALUES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="to-rate-value hand"
                    aria-label={`${value} sur 5 : ${RATING_LABELS[value]}`}
                    title={RATING_LABELS[value]}
                    disabled={rate.isPending}
                    onClick={() => rate.mutate({ id: joke.id, value })}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {rate.isError && (
        <p className="error" role="alert">
          {rate.error.message}
        </p>
      )}
    </section>
  );
}
