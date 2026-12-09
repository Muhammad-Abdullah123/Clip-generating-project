import React, { useRef, useState } from 'react';
import { AlertCircle, Film, Loader2, Play, UploadCloud } from 'lucide-react';
import type { DemoPreset } from '../types';
import { DEMO_PRESETS } from '../data/demoPresets';
import { validateVideoFile } from '../utils/clips';
import { PWAInstallButton } from './PWAInstallBanner';

const VIBE_GOALS = [
  'High-retention viral hook',
  'Fast-paced action & beats',
  'Warm aesthetic storytelling',
  'Bold punchy captions',
] as const;

interface CreateScreenProps {
  isAnalyzing: boolean;
  analysisStage: string;
  errorMessage: string | null;
  onClearError: () => void;
  onUploadFile: (file: File, vibeGoal: string) => void;
  onSelectDemo: (preset: DemoPreset) => void;
}

export const CreateScreen: React.FC<CreateScreenProps> = ({
  isAnalyzing,
  analysisStage,
  errorMessage,
  onClearError,
  onUploadFile,
  onSelectDemo,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedVibe, setSelectedVibe] = useState<string>(VIBE_GOALS[0]);
  const [isDragging, setIsDragging] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    onClearError();
    setLocalValidationError(null);
    const check = validateVideoFile(file);
    if (!check.valid) {
      setLocalValidationError(check.error || 'Invalid video file.');
      return;
    }
    onUploadFile(file, selectedVibe);
  };

  const activeError = localValidationError || errorMessage;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 lg:px-8 lg:py-10">
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium tracking-wide text-[#FF6B4A]">
                Android Shorts Studio · AI Captions & Auto Beats
              </p>
              <PWAInstallButton />
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance] sm:text-5xl">
              Turn raw phone videos into ready-to-post viral shorts
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              Upload any clip from your gallery. AI detects the strongest hooks, writes synchronized word-highlight captions, pairs trending background music, and exports straight to your device.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-medium text-slate-400">Editing style goal</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Editing style goal">
              {VIBE_GOALS.map((vibe) => {
                const active = selectedVibe === vibe;
                return (
                  <button
                    key={vibe}
                    type="button"
                    onClick={() => setSelectedVibe(vibe)}
                    disabled={isAnalyzing}
                    className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#FF4D3D] text-white'
                        : 'border border-white/10 bg-[#14161D] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {vibe}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`flex h-full min-h-[280px] flex-col items-center justify-center rounded-3xl border p-6 text-center transition-colors ${
              isDragging
                ? 'border-[#FF4D3D] bg-[#FF4D3D]/10'
                : 'border-white/12 bg-[#14161D]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/*"
              className="sr-only"
              id="video-upload-input"
              aria-label="Upload video file from device"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {isAnalyzing ? (
              <div className="space-y-4 py-4" role="status" aria-live="polite">
                <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#FF4D3D]" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-display text-lg font-semibold text-white">Analyzing video with AI</p>
                  <p className="text-sm text-slate-300">{analysisStage}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B1E28] text-[#FF4D3D]">
                  <UploadCloud className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl font-semibold text-white">
                    Upload from Phone Gallery
                  </h2>
                  <p className="text-sm text-slate-400">
                    MP4, MOV, or WebM up to 350 MB · Processed locally & analyzed by AI
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-6 py-3 text-sm font-semibold text-white transition-transform hover:bg-[#ff6254] active:scale-[0.98] whitespace-nowrap"
                >
                  <Film className="h-4 w-4" aria-hidden="true" />
                  Choose Video File
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {activeError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 rounded-2xl border border-rose-500/35 bg-rose-950/40 p-4 text-sm text-rose-100"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-white">Could not process video</p>
              <p className="text-rose-200">{activeError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setLocalValidationError(null);
              onClearError();
            }}
            className="min-h-[44px] rounded-lg px-3 text-xs font-medium text-rose-200 hover:bg-white/10"
          >
            Dismiss
          </button>
        </div>
      )}

      <section className="space-y-5 border-t border-white/10 pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-white">
              Try Instant Studio Reels
            </h2>
            <p className="text-sm text-slate-400">
              Load a sample reel with pre-timed captions, effects, and trending beats to test exporting right away.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isAnalyzing}
              aria-label={`Load sample reel ${preset.title}`}
              onClick={() => onSelectDemo(preset)}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14161D] text-left transition-colors hover:border-white/25 focus-visible:outline-2 focus-visible:outline-[#FF4D3D]"
            >
              <div className="relative aspect-[9/12] w-full overflow-hidden bg-gradient-to-br from-[#1B1E28] to-[#0B0C10]">
                <img
                  src={preset.imageUrl}
                  alt={preset.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/30 to-transparent" />
                <div className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm transition-colors group-hover:bg-[#FF4D3D]">
                  <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <p className="font-display text-lg font-semibold text-white">{preset.title}</p>
                  <p className="mt-1 text-xs text-slate-300">
                    {preset.subtitle} · {preset.clips.length} {preset.clips.length === 1 ? 'AI cut' : 'AI cuts'}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
