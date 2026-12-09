'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleCheck, Circle, Link2, UploadCloud } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import { MAX_UPLOAD_MB, uploadFile } from '@/lib/nodd/media';
import { CHANNELS, FORMATS, type Brief, type MediaKind } from '@/lib/nodd/types';
import { Btn, Field, Modal, inputCls } from './ui';

const MAX_MB = MAX_UPLOAD_MB;

function kindFromUrl(url: string): MediaKind {
  return /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(url) ? 'video' : 'image';
}

/**
 * Upload a brand-new piece, a piece for a content request (`brief`), or (with assetId) a new version.
 * `unlock` starts a new round on an approved (locked) piece.
 */
export function UploadDialog({
  open,
  onClose,
  assetId,
  brief,
  unlock = false,
}: {
  open: boolean;
  onClose: () => void;
  assetId?: string;
  brief?: Brief;
  unlock?: boolean;
}) {
  const router = useRouter();
  const { brands: allBrands, assets, comments, workspace, createAsset, addVersion, toggleDone, meId } = useNodd();
  const brands = allBrands.filter((b) => b.status !== 'archived');
  const asset = assets.find((a) => a.id === assetId);
  const lastV = asset?.versions[asset.versions.length - 1];
  const fixes = lastV ? comments.filter((c) => c.versionId === lastV.id && c.isFix && !c.parentId) : [];

  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [useUrl, setUseUrl] = useState(false);
  const [title, setTitle] = useState(brief?.title ?? '');
  const [brandId, setBrandId] = useState(brief?.brandId ?? '');
  const [format, setFormat] = useState<(typeof FORMATS)[number]>(
    (FORMATS as readonly string[]).includes(brief?.format ?? '') ? (brief!.format as (typeof FORMATS)[number]) : 'Reel',
  );
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>(
    (CHANNELS as readonly string[]).includes(brief?.channel ?? '') ? (brief!.channel as (typeof CHANNELS)[number]) : 'Instagram',
  );
  const [due, setDue] = useState(() => brief?.due || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [caption, setCaption] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setUrl('');
    setTitle('');
    setCaption('');
    setNote('');
    setErr('');
    setBusy(false);
  };

  const pick = (f?: File | null) => {
    if (!f) return;
    if (!/^(image|video)\//.test(f.type)) return setErr('Only images and videos for now.');
    if (f.size > MAX_MB * 1024 * 1024) return setErr(`Max ${MAX_MB} MB per file on the free plan. For bigger files, paste a link.`);
    setErr('');
    setFile(f);
    if (!title && !asset) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !url.trim()) return setErr('Add a file or a link.');
    if (!asset && !brands.length) return setErr('Add a client first: Desk → Clients → +.');
    setBusy(true);
    try {
      const v = file
        ? { kind: (file.type.startsWith('video') ? 'video' : 'image') as MediaKind, src: await uploadFile(file, workspace!.id), fileName: file.name }
        : { kind: kindFromUrl(url.trim()), src: url.trim() };
      const autoNote = fixes.length ? `Fixed ${fixes.filter((f) => f.done).length} of ${fixes.length}.` : '';
      if (asset) {
        await addVersion(asset.id, { ...v, note: note.trim() || autoNote || 'New version', unlock });
        reset();
        onClose();
      } else {
        const id = await createAsset({
          title: title.trim() || 'Untitled',
          brandId: brandId || brands[0].id,
          format,
          channel,
          caption,
          due,
          version: { ...v, note: note.trim() || 'First version' },
          briefId: brief?.id,
        });
        reset();
        onClose();
        router.push(`/a/${id}`);
      }
    } catch (x) {
      setErr(`Could not save: ${(x as Error).message}`);
      setBusy(false);
    }
  };

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <Modal open={open} onClose={onClose} title={asset ? `Upload V${asset.versions.length + 1} · ${asset.title}` : 'Send something for review'} width="max-w-2xl">
      <form onSubmit={submit} className="space-y-5">
        {/* drop zone */}
        {!useUrl ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files[0]);
            }}
            onClick={() => input.current?.click()}
            className={`relative flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed p-5 transition ${
              drag ? 'border-violet bg-violet/5' : 'border-line hover:border-ink/30'
            }`}
          >
            <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
            {file && preview ? (
              file.type.startsWith('video') ? (
                <video src={preview} className="size-20 rounded-xl bg-stage object-cover" muted />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="size-20 rounded-xl object-cover" />
              )
            ) : (
              <span className="grid size-20 place-items-center rounded-xl bg-lime/40 text-ink">
                <UploadCloud className="size-8" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold">{file ? file.name : 'Drop a video or image here'}</p>
              <p className="text-xs text-mute">
                {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB · click to change` : `or click to browse · MP4, MOV, JPG, PNG, WEBP · up to ${MAX_MB} MB`}
              </p>
            </div>
          </div>
        ) : (
          <Field label="Link to the file" hint="Direct link to an .mp4 or image works best (Drive/Dropbox ‘direct download’ links).">
            <input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/final-cut.mp4" autoFocus />
          </Field>
        )}
        <button type="button" onClick={() => setUseUrl(!useUrl)} className="-mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-violet hover:underline">
          <Link2 className="size-3.5" /> {useUrl ? 'Upload a file instead' : 'Paste a link instead'}
        </button>

        {asset ? (
          <>
            {fixes.length > 0 && (
              <div className="rounded-2xl border border-line bg-paper/60 p-4">
                <p className="mb-2 text-xs font-semibold text-ink-2">
                  Fix list from V{lastV!.n} · {fixes.filter((f) => f.done).length}/{fixes.length} done · tick what you fixed
                </p>
                <ul className="space-y-1.5">
                  {fixes.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => meId && toggleDone(f.id, meId)}
                        className="flex w-full items-start gap-2 rounded-lg text-left text-sm hover:bg-ink/4"
                      >
                        {f.done ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-go" /> : <Circle className="mt-0.5 size-4 shrink-0 text-mute" />}
                        <span className={f.done ? 'text-mute line-through' : ''}>{f.text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Field label="What changed?">
              <textarea className={inputCls} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Logo bigger, shot held 1s longer, new music…" />
            </Field>
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {brief && (
              <div className="rounded-2xl bg-violet/8 px-4 py-3 text-sm sm:col-span-2">
                <p className="text-xs font-semibold text-violet">For the request</p>
                <p className="font-semibold">{brief.title}</p>
                {brief.details && <p className="mt-1 line-clamp-3 text-xs whitespace-pre-line text-ink-2">{brief.details}</p>}
              </div>
            )}
            <div className="sm:col-span-2">
              <Field label="Title">
                <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Diwali offer reel" required />
              </Field>
            </div>
            <Field label="Client">
              <select className={inputCls} value={brandId || brands[0]?.id} onChange={(e) => setBrandId(e.target.value)} disabled={!!brief}>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Need approval by">
              <input type="date" className={inputCls} value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
            <Field label="Format">
              <select className={inputCls} value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
                {FORMATS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </Field>
            <Field label="Where it goes">
              <select className={inputCls} value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)}>
                {CHANNELS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Caption / copy (optional)" hint="The client reviews the copy together with the visual.">
                <textarea className={inputCls} rows={2} value={caption} onChange={(e) => setCaption(e.target.value)} />
              </Field>
            </div>
          </div>
        )}

        {asset && fixes.some((f) => !f.done) && (
          <p className="rounded-xl bg-amber/15 px-3 py-2 text-xs text-[#8a5a00]">
            {fixes.filter((f) => !f.done).length} requested change{fixes.filter((f) => !f.done).length > 1 ? 's are' : ' is'} not ticked yet. You can still send it.
          </p>
        )}
        {err && <p className="text-sm font-medium text-stop">{err}</p>}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Btn type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" variant="lime" disabled={busy}>
            {busy ? 'Saving…' : asset ? `Send V${asset.versions.length + 1} for review` : 'Send for review'}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
