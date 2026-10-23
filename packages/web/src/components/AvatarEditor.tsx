import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RULES, type MemberView } from '@batonator/domain';
import { api } from '../api';
import { cropSquare, initialCrop, MAX_ZOOM, pan, type Crop } from '../avatarCrop';
import { FormFooter, useModal } from './GiveForm';

// Decoding a huge file would freeze a phone: phone photos stay well below.
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const PREVIEW_SIDE = 220;
const KEY_STEP = 10;

/** « Changer ma photo » and « Retirer ma photo », on my own page only (#72). */
export function AvatarControls({ member }: { member: MemberView }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: () => api.removeAvatar(member.id),
    onSuccess: () => void queryClient.invalidateQueries(),
  });

  const choose = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    setError(null);
    if (!file) return;
    if (file.size > MAX_SOURCE_BYTES) {
      setError('Cette image est trop lourde : choisis-en une de moins de 20 Mo.');
      return;
    }
    try {
      setSource(await loadImage(file));
    } catch {
      setError('Image illisible : essaie un JPEG ou un PNG.');
    }
  };

  return (
    <div className="avatar-controls">
      <button type="button" className="btn btn-ghost" onClick={() => input.current?.click()}>
        Changer ma photo
      </button>
      {member.avatar && (
        <button
          type="button"
          className="btn btn-ghost"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          Retirer ma photo
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-testid="avatar-file"
        onChange={(event) => void choose(event.target.files?.[0])}
      />
      {(error ?? remove.error) && (
        <p className="error" role="alert">
          {error ?? remove.error?.message}
        </p>
      )}
      {source && (
        <AvatarCropDialog member={member} source={source} onClose={() => setSource(null)} />
      )}
    </div>
  );
}

function AvatarCropDialog({
  member,
  source,
  onClose,
}: {
  member: MemberView;
  source: HTMLImageElement;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const dialog = useModal();
  const preview = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  // One key per chosen photo: a double click or a retry records one change only.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const { naturalWidth: width, naturalHeight: height } = source;
  const [crop, setCrop] = useState<Crop>(() => initialCrop(width, height));

  useEffect(() => {
    const canvas = preview.current;
    if (canvas) draw(canvas, source, crop);
  }, [source, crop]);

  const save = useMutation({
    mutationFn: async () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = RULES.avatarSide;
      draw(canvas, source, crop);
      return api.uploadAvatar(member.id, await toJpeg(canvas), idempotencyKey);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries();
      onClose();
    },
  });

  const move = (dx: number, dy: number) =>
    setCrop((c) => pan(width, height, c, dx, dy, PREVIEW_SIDE));

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const scale = PREVIEW_SIDE / event.currentTarget.getBoundingClientRect().width;
    move((event.clientX - drag.current.x) * scale, (event.clientY - drag.current.y) * scale);
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const onKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const step = {
      ArrowLeft: [KEY_STEP, 0],
      ArrowRight: [-KEY_STEP, 0],
      ArrowUp: [0, KEY_STEP],
      ArrowDown: [0, -KEY_STEP],
    }[event.key];
    if (!step) return;
    event.preventDefault();
    move(step[0]!, step[1]!);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="avatar-title" onClose={onClose}>
      <form className="give avatar-editor" onSubmit={submit}>
        <h2 id="avatar-title" className="hand">
          Ma photo
        </h2>
        <p className="muted small" id="avatar-help">
          Fais glisser l’image (ou utilise les flèches) pour la cadrer.
        </p>
        <canvas
          ref={preview}
          className="avatar-preview"
          width={PREVIEW_SIDE}
          height={PREVIEW_SIDE}
          tabIndex={0}
          role="img"
          aria-label="Aperçu de ta photo"
          aria-describedby="avatar-help"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKeyDown}
        />
        <label htmlFor="avatar-zoom">Zoom</label>
        <input
          id="avatar-zoom"
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.05}
          value={crop.zoom}
          onChange={(event) => setCrop((c) => ({ ...c, zoom: Number(event.target.value) }))}
        />
        <FormFooter
          error={save.error}
          pending={save.isPending}
          submitLabel="Enregistrer ma photo"
          onClose={() => dialog.current?.close()}
        />
      </form>
    </dialog>
  );
}

/** The chosen square, on a white background (a transparent PNG stays readable in JPEG). */
function draw(canvas: HTMLCanvasElement, source: HTMLImageElement, crop: Crop) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { x, y, side } = cropSquare(source.naturalWidth, source.naturalHeight, crop);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, x, y, side, side, 0, 0, canvas.width, canvas.height);
}

/** JPEG: every browser encodes it (Safari does not always encode WebP). A few tens of KB. */
function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Photo impossible à préparer.'))),
      'image/jpeg',
      0.85,
    ),
  );
}

function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  return new Promise<HTMLImageElement>((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}
