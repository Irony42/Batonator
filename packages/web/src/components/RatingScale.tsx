import { useState } from 'react';
import { RATING_LABELS, type Rating } from '@batonator/domain';

const VALUES: Rating[] = [1, 2, 3, 4, 5];

/** What each value feels like in the room. UI copy, read with RATING_LABELS. */
export const RATING_HINTS: Record<Rating, string> = {
  1: 'on a failli rire',
  2: 'un sourire poli, sans plus',
  3: 'soupir collectif',
  4: 'quelqu’un a quitté la réunion',
  5: 'si pourrie qu’elle entre dans l’histoire',
};

interface Props {
  value: Rating | null;
  disabled?: boolean;
  onRate: (value: Rating) => void;
}

/** L'Indice de Pourritude: five labelled options, from "almost funny" to "legendary". */
export function RatingScale({ value, disabled = false, onRate }: Props) {
  const [preview, setPreview] = useState<Rating | null>(null);
  const shown = preview ?? value;

  return (
    <fieldset className="rating">
      <legend>À quel point c’est pourri ?</legend>
      <p className="rating-axis muted small">
        <span>1 · {RATING_LABELS[1]}</span>
        <span aria-hidden="true" className="rating-arrow" />
        <span>5 · {RATING_LABELS[5]}</span>
        <span className="sr-only">: plus c’est haut, plus c’est pourri.</span>
      </p>
      <div className="rating-options">
        {VALUES.map((v) => (
          <button
            key={v}
            type="button"
            className={`rating-option${value === v ? ' is-chosen' : ''}`}
            aria-pressed={value === v}
            aria-label={`${v} sur 5 : ${RATING_LABELS[v]}`}
            disabled={disabled}
            onClick={() => onRate(v)}
            // Hover preview for mice only: on touch screens a tap leaves a sticky "hover".
            onPointerEnter={(e) => e.pointerType === 'mouse' && setPreview(v)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setPreview(null)}
            onFocus={() => setPreview(v)}
            onBlur={() => setPreview(null)}
          >
            <span className="rating-num">{v}</span>
            <span className="rating-gauge" aria-hidden="true">
              {VALUES.map((step) => (
                <span key={step} className={step <= v ? 'on' : ''} />
              ))}
            </span>
            <span className="rating-text">{RATING_LABELS[v]}</span>
          </button>
        ))}
      </div>
      <p className="rating-label" role="status">
        {shown === null
          ? 'Choisis une note : plus c’est haut, plus c’est pourri.'
          : preview !== null && preview !== value
            ? `${preview}/5 · ${RATING_LABELS[preview]} : ${RATING_HINTS[preview]}.`
            : `Ta note : ${shown}/5 · ${RATING_LABELS[shown]} (${RATING_HINTS[shown]}). Modifiable pendant 30 jours.`}
      </p>
    </fieldset>
  );
}
