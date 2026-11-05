// The context sets the joke up, so it always reads before the joke.

/** The setup above the post-it: joke page and Rewind. Nothing when there is none. */
export function ContextBox({ context }: { context: string | null | undefined }) {
  if (!context) return null;
  return (
    <div className="joke-setup">
      <span className="joke-setup-label">Le contexte</span>
      <p className="joke-setup-text">{context}</p>
    </div>
  );
}

/** One line above the joke in a list: cut with an ellipsis, the joke page shows it all. */
export function ContextLine({ context }: { context: string | null | undefined }) {
  if (!context) return null;
  return (
    <span className="feed-context" title={context}>
      {context}
    </span>
  );
}
