import React, { useEffect, useState } from 'react';
import { Download, Film, Play, Share2, Trash2, X } from 'lucide-react';
import type { ExportedShort } from '../types';
import { MUSIC_TRACKS, formatTimecode } from '../utils/clips';
import { saveShortToDeviceGallery, shareShortToApps } from '../utils/videoExporter';

interface GalleryScreenProps {
  shorts: ExportedShort[];
  onDeleteShort: (id: string) => void;
  onGoCreate: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const GalleryScreen: React.FC<GalleryScreenProps> = ({
  shorts,
  onDeleteShort,
  onGoCreate,
}) => {
  const [previewShort, setPreviewShort] = useState<ExportedShort | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!previewShort) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(previewShort.blob);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [previewShort]);

  const handleSaveDevice = async (short: ExportedShort) => {
    const res = await saveShortToDeviceGallery(short);
    setActionFeedback(
      res === 'saved-picker'
        ? `Saved "${short.title}" directly to your chosen folder.`
        : `Downloaded "${short.title}" to your device gallery folder.`
    );
  };

  const handleShare = async (short: ExportedShort) => {
    const res = await shareShortToApps(short);
    setActionFeedback(
      res === 'shared'
        ? `Shared "${short.title}" via your device share sheet.`
        : `Downloaded "${short.title}" — ready to upload to Reels, Shorts, or TikTok.`
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Exported Shorts Gallery
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Save rendered clips directly to your Android Gallery or share straight to social apps.
          </p>
        </div>
        <p className="text-xs text-slate-400 font-mono-tabular">
          {shorts.length} {shorts.length === 1 ? 'clip' : 'clips'} saved locally
        </p>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-100"
        >
          <span>{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="min-h-[36px] rounded-lg px-2 text-xs font-medium text-emerald-200 hover:bg-white/10"
          >
            Dismiss
          </button>
        </div>
      )}

      {shorts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#14161D] px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B1E28] text-slate-400">
            <Film className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-white">
            No exported shorts yet
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Upload a video or open a Demo Reel, customize captions and trending music, then tap Export to Gallery.
          </p>
          <button
            type="button"
            onClick={onGoCreate}
            className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#FF4D3D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#ff6254]"
          >
            Create Your First Short
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shorts.map((short) => {
            const musicName =
              MUSIC_TRACKS.find((m) => m.id === short.musicId)?.name || 'Trending Beat';
            return (
              <article
                key={short.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14161D]"
              >
                <div className="relative aspect-[9/11] w-full overflow-hidden bg-[#0B0C10]">
                  <img
                    src={short.thumbnailDataUrl}
                    alt={short.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewShort(short)}
                    aria-label={`Play exported short ${short.title}`}
                    className="absolute inset-0 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/25"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/75 text-white backdrop-blur-sm">
                      <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
                    </span>
                  </button>
                </div>

                <div className="flex flex-col gap-3 p-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white truncate">
                      {short.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-400 font-mono-tabular truncate">
                      {formatTimecode(short.duration)} · {short.aspectRatio} · {formatBytes(short.sizeBytes)} · {musicName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveDevice(short)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FF4D3D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#ff6254]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Save to Device
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShare(short)}
                      aria-label={`Share ${short.title}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B1E28] px-3.5 py-2 text-xs font-semibold text-white hover:border-white/30"
                    >
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      Share
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteShort(short.id)}
                      aria-label={`Delete ${short.title}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1B1E28] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Playback Modal */}
      {previewShort && previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-player-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-white/15 bg-[#14161D] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="gallery-player-title" className="font-display text-lg font-semibold text-white truncate">
                {previewShort.title}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewShort(null)}
                aria-label="Close video player"
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1B1E28] text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <video
              src={previewUrl}
              controls
              autoPlay
              playsInline
              className="max-h-[62vh] w-full rounded-2xl bg-black"
            />

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleSaveDevice(previewShort)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#ff6254]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Save to Gallery
              </button>
              <button
                type="button"
                onClick={() => handleShare(previewShort)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1B1E28] px-4 py-2.5 text-sm font-semibold text-white hover:border-white/30"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Share Short
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
