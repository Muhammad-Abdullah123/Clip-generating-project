import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Music,
  Plus,
  Scissors,
  Sliders,
  Trash2,
  Type,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  AspectRatioId,
  CaptionSegment,
  ExportedShort,
  MusicTrackId,
  VideoSource,
  ViralClip,
} from '../types';
import {
  ASPECT_RATIO_DIMENSIONS,
  CAPTION_STYLES,
  EFFECT_PRESETS,
  MUSIC_TRACKS,
  clampClipRange,
  formatTimecode,
} from '../utils/clips';
import { liveMusicPlayer } from '../utils/musicEngine';
import { StudioPreview } from './StudioPreview';

type ToolTab = 'trim' | 'captions' | 'music' | 'effects';

interface EditorScreenProps {
  source: VideoSource;
  clips: ViralClip[];
  activeClipId: string;
  onSelectClip: (id: string) => void;
  onUpdateClip: (clip: ViralClip) => void;
  onExportClip: (clip: ViralClip) => Promise<ExportedShort>;
  onOpenGallery: () => void;
}

export const EditorScreen: React.FC<EditorScreenProps> = ({
  source,
  clips,
  activeClipId,
  onSelectClip,
  onUpdateClip,
  onExportClip,
  onOpenGallery,
}) => {
  const activeClip = clips.find((c) => c.id === activeClipId) || clips[0];
  const [toolTab, setToolTab] = useState<ToolTab>('captions');
  const [auditionTrackId, setAuditionTrackId] = useState<MusicTrackId | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExported, setLastExported] = useState<ExportedShort | null>(null);

  useEffect(() => {
    return () => {
      liveMusicPlayer.stop();
    };
  }, []);

  if (!activeClip) return null;

  const toggleAudition = (trackId: MusicTrackId) => {
    if (auditionTrackId === trackId) {
      liveMusicPlayer.stop();
      setAuditionTrackId(null);
    } else {
      liveMusicPlayer.start(trackId, activeClip.musicVolume);
      setAuditionTrackId(trackId);
    }
  };

  const handleRangeChange = (nextStart: number, nextEnd: number) => {
    const clamped = clampClipRange(nextStart, nextEnd, source.duration, Math.min(2, source.duration));
    onUpdateClip({
      ...activeClip,
      startTime: clamped.startTime,
      endTime: clamped.endTime,
    });
  };

  const handleCaptionUpdate = (capId: string, patch: Partial<CaptionSegment>) => {
    onUpdateClip({
      ...activeClip,
      captions: activeClip.captions.map((c) => (c.id === capId ? { ...c, ...patch } : c)),
    });
  };

  const handleAddCaption = () => {
    const clipDur = Math.max(2, activeClip.endTime - activeClip.startTime);
    const lastEnd = activeClip.captions.length
      ? activeClip.captions[activeClip.captions.length - 1].end
      : 0;
    const start = Math.min(clipDur - 1, Math.round(lastEnd * 10) / 10);
    const end = Math.min(clipDur, Math.round((start + 2) * 10) / 10);
    const nextCap: CaptionSegment = {
      id: `cap-${Date.now()}`,
      start,
      end,
      text: 'New viral caption hook',
      highlightWord: 'viral',
    };
    onUpdateClip({
      ...activeClip,
      captions: [...activeClip.captions, nextCap],
    });
  };

  const handleDeleteCaption = (capId: string) => {
    onUpdateClip({
      ...activeClip,
      captions: activeClip.captions.filter((c) => c.id !== capId),
    });
  };

  const handleExportClick = async () => {
    if (isExporting) return;
    liveMusicPlayer.stop();
    setAuditionTrackId(null);
    setExportError(null);
    setLastExported(null);
    setIsExporting(true);
    setExportProgress(2);

    try {
      const interval = window.setInterval(() => {
        setExportProgress((p) => (p < 92 ? p + 3 : p));
      }, 220);

      const exported = await onExportClip(activeClip);
      window.clearInterval(interval);
      setExportProgress(100);
      setLastExported(exported);
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Failed to export video short.');
    } finally {
      setIsExporting(false);
    }
  };

  const currentMusic = MUSIC_TRACKS.find((m) => m.id === activeClip.musicId);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 lg:px-8 lg:py-8">
      {/* Viral Cuts Selector */}
      <section aria-label="AI Generated Cuts" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{source.name}</h1>
            <p className="text-sm text-slate-400">{source.summary}</p>
          </div>
          <p className="text-xs text-slate-400 font-mono-tabular">
            {clips.length} AI clips · {formatTimecode(source.duration)} source
          </p>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {clips.map((clip, idx) => {
            const active = clip.id === activeClip.id;
            const dur = Math.max(1, clip.endTime - clip.startTime);
            return (
              <button
                key={clip.id}
                type="button"
                onClick={() => onSelectClip(clip.id)}
                className={`flex min-h-[44px] shrink-0 flex-col items-start rounded-2xl border px-4 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#FF4D3D] bg-[#FF4D3D]/12 text-white'
                    : 'border-white/10 bg-[#14161D] text-slate-300 hover:border-white/25'
                }`}
              >
                <span className="text-sm font-semibold whitespace-nowrap">
                  {idx + 1}. {clip.title}
                </span>
                <span className="mt-0.5 text-xs text-slate-400 font-mono-tabular whitespace-nowrap">
                  {formatTimecode(dur)} · {clip.aspectRatio}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Studio Workspace */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left / Top: Live Canvas Preview */}
        <div className="space-y-4 lg:col-span-5">
          <StudioPreview source={source} clip={activeClip} isExporting={isExporting} />

          <div className="rounded-2xl border border-white/10 bg-[#14161D] p-4 space-y-2">
            <p className="text-xs font-medium text-[#FF6B4A]">Why this cut works</p>
            <p className="text-sm text-slate-200 leading-relaxed">{activeClip.hookReason}</p>
            <p className="text-xs text-slate-400 pt-1">
              Audio: {currentMusic?.name} ({currentMusic?.bpm} BPM) · Style: {CAPTION_STYLES.find((s) => s.id === activeClip.captionStyle)?.name}
            </p>
          </div>
        </div>

        {/* Right / Bottom: Editing Controls + Export */}
        <div className="space-y-5 lg:col-span-7">
          {/* Tool Tabs */}
          <div
            role="tablist"
            aria-label="Studio editing tools"
            className="grid grid-cols-4 gap-1.5 rounded-2xl border border-white/10 bg-[#14161D] p-1.5"
          >
            {(
              [
                { id: 'captions', label: 'Captions', icon: Type },
                { id: 'music', label: 'Music', icon: Music },
                { id: 'effects', label: 'Effects', icon: Wand2 },
                { id: 'trim', label: 'Trim', icon: Scissors },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = toolTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={selected}
                  type="button"
                  onClick={() => setToolTab(tab.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-[#FF4D3D] text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tool Panel Body */}
          <div className="rounded-2xl border border-white/10 bg-[#14161D] p-5">
            {toolTab === 'captions' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-slate-400">Caption animation preset</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CAPTION_STYLES.map((style) => {
                      const active = activeClip.captionStyle === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          aria-label={`Caption style ${style.name}`}
                          onClick={() => onUpdateClip({ ...activeClip, captionStyle: style.id })}
                          className={`min-h-[44px] rounded-xl border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#FF4D3D] bg-[#FF4D3D]/12 text-white'
                              : 'border-white/10 bg-[#1B1E28] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <p className="text-sm font-semibold">{style.name}</p>
                          <p className="mt-0.5 text-xs text-slate-400">{style.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-white/10 pt-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-400">
                      Timed caption lines ({activeClip.captions.length})
                    </p>
                    <button
                      type="button"
                      onClick={handleAddCaption}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#1B1E28] px-3 py-1.5 text-xs font-medium text-white hover:border-white/30"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Line
                    </button>
                  </div>

                  <div className="max-h-[196px] space-y-2 overflow-y-auto pr-1">
                    {activeClip.captions.map((cap, index) => (
                      <div
                        key={cap.id}
                        className="rounded-xl border border-white/10 bg-[#1B1E28] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-400 font-mono-tabular">
                            #{index + 1} · {formatTimecode(cap.start)} – {formatTimecode(cap.end)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteCaption(cap.id)}
                            aria-label={`Delete caption line ${index + 1}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <div className="sm:col-span-2">
                            <label htmlFor={`cap-text-${cap.id}`} className="sr-only">
                              Caption text {index + 1}
                            </label>
                            <input
                              id={`cap-text-${cap.id}`}
                              type="text"
                              value={cap.text}
                              onChange={(e) => handleCaptionUpdate(cap.id, { text: e.target.value })}
                              className="w-full rounded-lg border border-white/10 bg-[#0B0C10] px-3 py-2 text-sm text-white focus:border-[#FF4D3D] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label htmlFor={`cap-hl-${cap.id}`} className="sr-only">
                              Highlight word {index + 1}
                            </label>
                            <input
                              id={`cap-hl-${cap.id}`}
                              type="text"
                              placeholder="Highlight word"
                              value={cap.highlightWord || ''}
                              onChange={(e) =>
                                handleCaptionUpdate(cap.id, { highlightWord: e.target.value })
                              }
                              className="w-full rounded-lg border border-white/10 bg-[#0B0C10] px-3 py-2 text-sm text-[#FF6B4A] placeholder:text-slate-500 focus:border-[#FF4D3D] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {toolTab === 'music' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-slate-400">
                    Trending auto-synced background beats
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {MUSIC_TRACKS.map((track) => {
                      const selected = activeClip.musicId === track.id;
                      const auditioning = auditionTrackId === track.id;
                      return (
                        <div
                          key={track.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                            selected
                              ? 'border-[#FF4D3D] bg-[#FF4D3D]/12'
                              : 'border-white/10 bg-[#1B1E28]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onUpdateClip({ ...activeClip, musicId: track.id })}
                            className="flex-1 text-left min-h-[44px]"
                          >
                            <p className="text-sm font-semibold text-white">{track.name}</p>
                            <p className="text-xs text-slate-400 font-mono-tabular">
                              {track.genre} · {track.bpm} BPM · {track.energy}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleAudition(track.id)}
                            aria-label={auditioning ? `Stop ${track.name}` : `Audition ${track.name}`}
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                              auditioning
                                ? 'bg-[#FF4D3D] text-white'
                                : 'bg-[#0B0C10] text-slate-200 hover:bg-white/15'
                            }`}
                          >
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <label htmlFor="music-vol" className="text-slate-300">
                        Background Music Mix
                      </label>
                      <span className="text-slate-400 font-mono-tabular">
                        {Math.round(activeClip.musicVolume * 100)}%
                      </span>
                    </div>
                    <input
                      id="music-vol"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeClip.musicVolume}
                      onChange={(e) =>
                        onUpdateClip({ ...activeClip, musicVolume: Number(e.target.value) })
                      }
                      className="h-2 w-full cursor-pointer accent-[#FF4D3D]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <label htmlFor="orig-vol" className="text-slate-300">
                        Original Video Audio
                      </label>
                      <span className="text-slate-400 font-mono-tabular">
                        {Math.round(activeClip.originalVolume * 100)}%
                      </span>
                    </div>
                    <input
                      id="orig-vol"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeClip.originalVolume}
                      onChange={(e) =>
                        onUpdateClip({ ...activeClip, originalVolume: Number(e.target.value) })
                      }
                      className="h-2 w-full cursor-pointer accent-[#FF4D3D]"
                    />
                  </div>
                </div>
              </div>
            )}

            {toolTab === 'effects' && (
              <div className="space-y-4">
                <p className="text-xs font-medium text-slate-400">
                  Visual filter & dynamic camera motion
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {EFFECT_PRESETS.map((effect) => {
                    const active = activeClip.effectId === effect.id;
                    return (
                      <button
                        key={effect.id}
                        type="button"
                        onClick={() => onUpdateClip({ ...activeClip, effectId: effect.id })}
                        className={`min-h-[44px] rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? 'border-[#FF4D3D] bg-[#FF4D3D]/12 text-white'
                            : 'border-white/10 bg-[#1B1E28] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <p className="text-sm font-semibold">{effect.name}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{effect.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {toolTab === 'trim' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="clip-title-input" className="text-xs font-medium text-slate-400">
                    Short title (used for export filename)
                  </label>
                  <input
                    id="clip-title-input"
                    type="text"
                    value={activeClip.title}
                    onChange={(e) => onUpdateClip({ ...activeClip, title: e.target.value })}
                    className="w-full rounded-xl border border-white/10 bg-[#0B0C10] px-3.5 py-2.5 text-sm text-white focus:border-[#FF4D3D] focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-400">Export aspect ratio</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(ASPECT_RATIO_DIMENSIONS) as AspectRatioId[]).map((ratio) => {
                      const active = activeClip.aspectRatio === ratio;
                      return (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => onUpdateClip({ ...activeClip, aspectRatio: ratio })}
                          className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? 'border-[#FF4D3D] bg-[#FF4D3D]/12 text-white'
                              : 'border-white/10 bg-[#1B1E28] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {ASPECT_RATIO_DIMENSIONS[ratio].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <label htmlFor="trim-start" className="text-slate-300">
                        Start Cut
                      </label>
                      <span className="text-slate-400 font-mono-tabular">
                        {formatTimecode(activeClip.startTime)}
                      </span>
                    </div>
                    <input
                      id="trim-start"
                      type="range"
                      min={0}
                      max={Math.max(0, source.duration - 2)}
                      step={0.1}
                      value={activeClip.startTime}
                      onChange={(e) =>
                        handleRangeChange(Number(e.target.value), activeClip.endTime)
                      }
                      className="h-2 w-full cursor-pointer accent-[#FF4D3D]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <label htmlFor="trim-end" className="text-slate-300">
                        End Cut
                      </label>
                      <span className="text-slate-400 font-mono-tabular">
                        {formatTimecode(activeClip.endTime)}
                      </span>
                    </div>
                    <input
                      id="trim-end"
                      type="range"
                      min={Math.min(source.duration, 2)}
                      max={source.duration}
                      step={0.1}
                      value={activeClip.endTime}
                      onChange={(e) =>
                        handleRangeChange(activeClip.startTime, Number(e.target.value))
                      }
                      className="h-2 w-full cursor-pointer accent-[#FF4D3D]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Primary Export Bar */}
          <div className="rounded-2xl border border-white/10 bg-[#14161D] p-4 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-white">Ready to render & save</p>
                <p className="text-xs text-slate-400 font-mono-tabular">
                  {ASPECT_RATIO_DIMENSIONS[activeClip.aspectRatio].width}×
                  {ASPECT_RATIO_DIMENSIONS[activeClip.aspectRatio].height} ·{' '}
                  {formatTimecode(Math.max(1, activeClip.endTime - activeClip.startTime))} · Burned-in captions & music
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportClick}
                disabled={isExporting}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-6 py-3 text-sm font-semibold text-white transition-transform hover:bg-[#ff6254] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Rendering {exportProgress}%
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Export to Gallery
                  </>
                )}
              </button>
            </div>

            {isExporting && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B0C10]">
                <div
                  className="h-full bg-[#FF4D3D] transition-all duration-200"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            )}

            {exportError && (
              <p role="alert" className="text-xs text-rose-300">
                {exportError}
              </p>
            )}

            {lastExported && !isExporting && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Saved &ldquo;{lastExported.title}&rdquo; to your Gallery vault.</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="min-h-[40px] rounded-lg bg-emerald-500/20 px-4 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
                >
                  Open Gallery & Share
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
