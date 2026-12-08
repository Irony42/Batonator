import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { rewindCard, type Rewind } from '@batonator/domain';
import type { Theme } from '../colorMode';
import { href } from '../router';
import { CARD_FORMATS, cardFileName, cardSummary, type CardFormat } from '../shareCard';
import { canShareFiles, downloadCard, renderCard, shareCard } from '../shareCardImage';
import { offeredThemes, useTheme } from '../themes';

/** « Copier le lien » for any Rewind; « Partager ma carte » on your own only (it shows your name). */
export function RewindShare({ rewind, own }: { rewind: Rewind; own: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rewind-share" aria-label="Partager le Rewind">
      <div className="rewind-share-actions">
        <CopyLink rewind={rewind} />
        {own ? (
          <button
            type="button"
            className="btn"
            aria-expanded={open}
            aria-controls="rewind-card"
            onClick={() => setOpen((o) => !o)}
          >
            Partager ma carte
          </button>
        ) : (
          <a className="btn btn-ghost" href={href.rewind(rewind.period.key)}>
            Voir mon Rewind
          </a>
        )}
      </div>
      {own && open && <CardPanel rewind={rewind} />}
    </section>
  );
}

function CopyLink({ rewind }: { rewind: Rewind }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const link = `${window.location.origin}${window.location.pathname}${href.rewind(
    rewind.period.key,
    rewind.member.id,
  )}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setStatus('copied');
    } catch {
      // No clipboard (permission refused, old browser): the link is shown to copy by hand.
      setStatus('manual');
    }
  };
  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={copy}>
        Copier le lien
      </button>
      <p className="rewind-share-status" role="status">
        {status === 'copied' && 'Lien copié. Seuls les collègues connectés pourront l’ouvrir.'}
      </p>
      {status === 'manual' && (
        <label className="rewind-share-link">
          Copie ce lien :
          <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </>
  );
}

function CardPanel({ rewind }: { rewind: Rewind }) {
  const activeTheme = useTheme();
  const mode = useColorModeAttribute();
  const card = useMemo(() => rewindCard(rewind), [rewind]);
  const [format, setFormat] = useState<CardFormat>('story');
  const [themeId, setThemeId] = useState(activeTheme.id);
  // The latest drawing, tagged with what it was drawn for: a stale one is never shown.
  const [drawn, setDrawn] = useState<{
    for: string;
    image?: { blob: Blob; url: string };
    error?: string;
  } | null>(null);
  const [sharing, setSharing] = useState(false);
  const shareable = useMemo(() => canShareFiles(), []);
  const fileName = cardFileName(card, format);
  const wanted = `${themeId}|${mode}|${format}`;
  const current = drawn?.for === wanted ? drawn : null;
  const image = current?.image ?? null;
  const error = current?.error ?? null;

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    const key = `${themeId}|${mode}|${format}`;
    renderCard(card, { themeId, mode, format })
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setDrawn({ for: key, image: { blob, url } });
      })
      .catch(() => {
        if (!cancelled) {
          setDrawn({
            for: key,
            error: 'La carte n’a pas pu être dessinée. Réessaie dans un instant.',
          });
        }
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [card, themeId, mode, format]);

  const share = async () => {
    if (!image) return;
    setSharing(true);
    try {
      await shareCard(image.blob, fileName, `Mon Rewind Batonator ${card.period.label}`);
    } catch {
      // The share sheet refused the file: the download always works.
      downloadCard(image.blob, fileName);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div id="rewind-card" className="panel rewind-card">
      <h2>Ma carte</h2>
      <p className="muted">
        Seul ton nom apparaît : aucun collègue n’est cité. On rit des blagues, pas des personnes.
      </p>
      <div className="rewind-card-options">
        <div className="theme-picker" role="group" aria-labelledby="card-format-label">
          <span id="card-format-label">Format</span>
          {(Object.keys(CARD_FORMATS) as CardFormat[]).map((f) => (
            <button
              key={f}
              type="button"
              className="chip chip-small"
              aria-pressed={f === format}
              onClick={() => setFormat(f)}
            >
              {CARD_FORMATS[f].label}
            </button>
          ))}
        </div>
        <div className="theme-picker" role="group" aria-labelledby="card-theme-label">
          <span id="card-theme-label">Thème de la carte</span>
          {offeredThemes().map((t) => (
            <button
              key={t.id}
              type="button"
              className="chip chip-small"
              aria-pressed={t.id === themeId}
              onClick={() => setThemeId(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <figure className={`rewind-card-preview rewind-card-${format}`}>
        {image ? (
          <img
            src={image.url}
            alt={`Aperçu de la carte : ${cardSummary(card)}`}
            width={CARD_FORMATS[format].width}
            height={CARD_FORMATS[format].height}
          />
        ) : (
          <p className={error ? 'error' : 'muted'} role="status">
            {error ?? 'Préparation de la carte…'}
          </p>
        )}
      </figure>
      <div className="rewind-share-actions">
        {shareable && (
          <button type="button" className="btn" disabled={!image || sharing} onClick={share}>
            Partager l’image
          </button>
        )}
        <button
          type="button"
          className={shareable ? 'btn btn-ghost' : 'btn'}
          disabled={!image}
          onClick={() => image && downloadCard(image.blob, fileName)}
        >
          Télécharger l’image
        </button>
      </div>
    </div>
  );
}

// Light or dark as the page shows it right now: useColorMode owns the choice, <html> carries it.
function useColorModeAttribute(): Theme {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange);
      observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
      return () => observer.disconnect();
    },
    () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
  );
}
