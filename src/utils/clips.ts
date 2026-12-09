import type {
  AspectRatioId,
  CaptionSegment,
  CaptionStyleId,
  CaptionStyleMeta,
  EffectPresetMeta,
  MusicTrackId,
  MusicTrackMeta,
  ViralClip,
  VisualEffectId,
} from '../types';

export const MUSIC_TRACKS: MusicTrackMeta[] = [
  {
    id: 'tokyo-phonk',
    name: 'Tokyo Drift Phonk',
    genre: 'Phonk / Trap',
    bpm: 130,
    energy: 'High Impact',
  },
  {
    id: 'midnight-lofi',
    name: 'Midnight Lo-Fi',
    genre: 'Chillhop',
    bpm: 85,
    energy: 'Warm & Smooth',
  },
  {
    id: 'hyperpop-upbeat',
    name: 'Hyperpop Rush',
    genre: 'Dance Pop',
    bpm: 142,
    energy: 'Fast Cut',
  },
  {
    id: 'cinematic-rise',
    name: 'Cinematic Rise',
    genre: 'Trailer Pulse',
    bpm: 110,
    energy: 'Dramatic Build',
  },
  {
    id: 'afro-groove',
    name: 'Afro-House Groove',
    genre: 'Afro Beat',
    bpm: 118,
    energy: 'Rhythmic Bounce',
  },
  {
    id: 'retro-synthwave',
    name: 'Retro Synthwave',
    genre: '80s Analog',
    bpm: 105,
    energy: 'Night Drive',
  },
];

export const EFFECT_PRESETS: EffectPresetMeta[] = [
  { id: 'dynamic-zoom', name: 'Dynamic Zoom', description: 'Smooth beat-synced push-in' },
  { id: 'blur-frame', name: '9:16 Blur Frame', description: 'Crisp center with ambient fill' },
  { id: 'cinema-teal', name: 'Cinema Grade', description: 'Filmic contrast & vignette' },
  { id: 'vhs-retro', name: 'VHS Tape', description: 'Warm analog grain & scanlines' },
  { id: 'flash-pulse', name: 'Beat Flash', description: 'Rhythmic exposure punch' },
  { id: 'none', name: 'Clean Raw', description: 'Original untouched picture' },
];

export const CAPTION_STYLES: CaptionStyleMeta[] = [
  { id: 'hormozi-pop', name: 'Creator Bold', description: 'High-contrast active word pop' },
  { id: 'neon-kinetic', name: 'Coral Kinetic', description: 'Crisp highlight accent bar' },
  { id: 'minimal-editorial', name: 'Minimal Card', description: 'Clean frosted subtitle box' },
  { id: 'typewriter-mono', name: 'Studio Mono', description: 'Editorial monospace caption' },
];

export const ASPECT_RATIO_DIMENSIONS: Record<AspectRatioId, { width: number; height: number; label: string }> = {
  '9:16': { width: 720, height: 1280, label: '9:16 Shorts' },
  '4:5': { width: 720, height: 900, label: '4:5 Feed' },
  '1:1': { width: 720, height: 720, label: '1:1 Square' },
};

const VALID_MUSIC_SET = new Set<string>(MUSIC_TRACKS.map((m) => m.id));
const VALID_EFFECT_SET = new Set<string>(EFFECT_PRESETS.map((e) => e.id));
const VALID_CAPTION_SET = new Set<string>(CAPTION_STYLES.map((c) => c.id));

export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `${mm}:${ss}.${tenths}`;
}

export function clampClipRange(
  start: number,
  end: number,
  maxDuration: number,
  minLength = 2
): { startTime: number; endTime: number } {
  const max = Math.max(minLength, Number.isFinite(maxDuration) ? maxDuration : minLength);
  let s = Number.isFinite(start) ? start : 0;
  let e = Number.isFinite(end) ? end : max;

  s = Math.max(0, Math.min(s, max - minLength));
  e = Math.min(max, Math.max(e, s + minLength));

  return {
    startTime: Math.round(s * 10) / 10,
    endTime: Math.round(e * 10) / 10,
  };
}

export function getActiveCaptionAtTime(
  captions: CaptionSegment[],
  relativeTime: number
): CaptionSegment | null {
  if (!Array.isArray(captions) || captions.length === 0) return null;
  for (const cap of captions) {
    if (relativeTime >= cap.start && relativeTime <= cap.end) {
      return cap;
    }
  }
  return null;
}

export function splitWordsWithHighlight(
  text: string,
  highlightWord?: string
): Array<{ word: string; isHighlight: boolean }> {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const targetTokens = (highlightWord || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9']/g, ''))
    .filter(Boolean);

  return words.map((word, idx) => {
    const clean = word.toLowerCase().replace(/[^a-z0-9']/g, '');
    const isMatch =
      targetTokens.length > 0 ? targetTokens.includes(clean) : idx === words.length - 1;
    return { word, isHighlight: isMatch };
  });
}

export function validateVideoFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const lower = file.name.toLowerCase();
  const hasVideoExt =
    lower.endsWith('.mp4') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.m4v') ||
    lower.endsWith('.3gp');
  const isVideoMime = file.type.startsWith('video/');

  if (!isVideoMime && !hasVideoExt) {
    return {
      valid: false,
      error: 'Please select a valid video file (MP4, MOV, or WebM) from your device.',
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'The selected video file appears empty. Please pick another clip.',
    };
  }
  if (file.size > 350 * 1024 * 1024) {
    return {
      valid: false,
      error: 'Video exceeds the 350 MB mobile studio limit. Trim or select a shorter video.',
    };
  }
  return { valid: true };
}

export function normalizeAiClipsResponse(
  raw: unknown,
  duration: number
): { summary: string; clips: ViralClip[] } {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as {
    summary?: unknown;
    clips?: unknown[];
  };

  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim()
      : 'AI-analyzed video ready for short-form export.';

  const rawClips = Array.isArray(obj.clips) ? obj.clips : [];
  const clips: ViralClip[] = rawClips.slice(0, 5).map((item, idx) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const range = clampClipRange(
      Number(rec.startTime ?? 0),
      Number(rec.endTime ?? Math.min(duration, 15)),
      duration,
      Math.min(2, duration)
    );
    const clipLen = Math.max(1, range.endTime - range.startTime);

    const musicId = (
      typeof rec.musicId === 'string' && VALID_MUSIC_SET.has(rec.musicId)
        ? rec.musicId
        : MUSIC_TRACKS[idx % MUSIC_TRACKS.length].id
    ) as MusicTrackId;

    const effectId = (
      typeof rec.effectId === 'string' && VALID_EFFECT_SET.has(rec.effectId)
        ? rec.effectId
        : 'dynamic-zoom'
    ) as VisualEffectId;

    const captionStyle = (
      typeof rec.captionStyle === 'string' && VALID_CAPTION_SET.has(rec.captionStyle)
        ? rec.captionStyle
        : 'hormozi-pop'
    ) as CaptionStyleId;

    const rawCaptions = Array.isArray(rec.captions) ? rec.captions : [];
    const captions: CaptionSegment[] = rawCaptions
      .map((c, cIdx): CaptionSegment | null => {
        const cap = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
        const start = Math.max(0, Math.min(clipLen - 0.5, Number(cap.start ?? cIdx * 2)));
        const end = Math.max(start + 0.5, Math.min(clipLen, Number(cap.end ?? start + 2)));
        const text = typeof cap.text === 'string' ? cap.text.trim() : '';
        if (!text) return null;
        return {
          id: `cap-${idx}-${cIdx}`,
          start: Math.round(start * 10) / 10,
          end: Math.round(end * 10) / 10,
          text,
          highlightWord: typeof cap.highlightWord === 'string' ? cap.highlightWord.trim() : undefined,
        };
      })
      .filter((x): x is CaptionSegment => x !== null);

    return {
      id: `clip-${Date.now()}-${idx}`,
      title:
        typeof rec.title === 'string' && rec.title.trim()
          ? rec.title.trim()
          : `Viral Cut ${idx + 1}`,
      hookReason:
        typeof rec.hookReason === 'string' && rec.hookReason.trim()
          ? rec.hookReason.trim()
          : 'Strong opening motion and visual contrast.',
      startTime: range.startTime,
      endTime: range.endTime,
      musicId,
      effectId,
      captionStyle,
      aspectRatio: '9:16',
      musicVolume: 0.42,
      originalVolume: 0.85,
      captions,
    };
  });

  return { summary, clips };
}

export function buildFileDownloadName(title: string, mimeType: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'clipforge-short';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
  return `${slug}.${ext}`;
}
