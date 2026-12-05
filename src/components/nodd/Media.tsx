'use client';

import { forwardRef } from 'react';
import { ImageOff, Play } from 'lucide-react';
import type { MediaKind } from '@/lib/nodd/types';

/** Media sources are plain URLs (Supabase Storage or links). Kept as a hook so storage can change later. */
export function useResolved(src: string): string | null | undefined {
  return src || null;
}

/** Small preview used on cards. Videos show their first frame. */
export function Thumb({ src, kind, className = '' }: { src: string; kind: MediaKind; className?: string }) {
  const url = useResolved(src);
  if (url === undefined) return <div className={`animate-pulse bg-ink/10 ${className}`} />;
  if (url === null)
    return (
      <div className={`grid place-items-center bg-ink/5 text-mute ${className}`}>
        <ImageOff className="size-6" />
      </div>
    );
  return (
    <div className={`relative overflow-hidden bg-stage ${className}`}>
      {kind === 'video' ? (
        <>
          <video src={`${url}#t=0.5`} muted playsInline preload="metadata" className="size-full object-cover" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-10 place-items-center rounded-full bg-ink/60 text-white backdrop-blur">
              <Play className="size-4 translate-x-px fill-current" />
            </span>
          </span>
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full object-cover" />
      )}
    </div>
  );
}

/** Full-size media for the review stage. The forwarded ref points at the <video>. */
export const StageMedia = forwardRef<HTMLVideoElement, { src: string; kind: MediaKind; onTime?: (t: number) => void; onDuration?: (d: number) => void }>(
  function StageMedia({ src, kind, onTime, onDuration }, ref) {
    const url = useResolved(src);
    if (url === undefined) return <div className="aspect-video w-[min(70vw,900px)] animate-pulse rounded-lg bg-white/5" />;
    if (url === null)
      return (
        <div className="grid aspect-video w-[min(70vw,900px)] place-items-center rounded-lg bg-white/5 text-sm text-white/50">
          This file is missing.
        </div>
      );
    if (kind === 'video')
      return (
        <video
          ref={ref}
          src={url}
          playsInline
          preload="auto"
          onTimeUpdate={(e) => onTime?.(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => onDuration?.(e.currentTarget.duration)}
          className="block max-h-[calc(100vh-260px)] max-w-full select-none"
        />
      );
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" draggable={false} className="block max-h-[calc(100vh-260px)] max-w-full select-none" />;
  },
);
