export type MusicTrackId =
  | 'tokyo-phonk'
  | 'midnight-lofi'
  | 'hyperpop-upbeat'
  | 'cinematic-rise'
  | 'afro-groove'
  | 'retro-synthwave';

export type VisualEffectId =
  | 'none'
  | 'dynamic-zoom'
  | 'vhs-retro'
  | 'cinema-teal'
  | 'flash-pulse'
  | 'blur-frame';

export type CaptionStyleId =
  | 'hormozi-pop'
  | 'neon-kinetic'
  | 'minimal-editorial'
  | 'typewriter-mono';

export type AspectRatioId = '9:16' | '4:5' | '1:1';

export interface CaptionSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  highlightWord?: string;
}

export interface ViralClip {
  id: string;
  title: string;
  hookReason: string;
  startTime: number;
  endTime: number;
  musicId: MusicTrackId;
  effectId: VisualEffectId;
  captionStyle: CaptionStyleId;
  aspectRatio: AspectRatioId;
  musicVolume: number;
  originalVolume: number;
  captions: CaptionSegment[];
}

export interface VideoSource {
  id: string;
  name: string;
  kind: 'video' | 'demo-motion';
  url: string;
  posterUrl?: string;
  duration: number;
  width: number;
  height: number;
  summary: string;
}

export interface MusicTrackMeta {
  id: MusicTrackId;
  name: string;
  genre: string;
  bpm: number;
  energy: string;
}

export interface EffectPresetMeta {
  id: VisualEffectId;
  name: string;
  description: string;
}

export interface CaptionStyleMeta {
  id: CaptionStyleId;
  name: string;
  description: string;
}

export interface ExportedShort {
  id: string;
  title: string;
  createdAt: number;
  duration: number;
  aspectRatio: AspectRatioId;
  musicId: MusicTrackId;
  effectId: VisualEffectId;
  captionStyle: CaptionStyleId;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  thumbnailDataUrl: string;
}

export interface DemoPreset {
  id: string;
  title: string;
  subtitle: string;
  duration: number;
  imageUrl: string;
  summary: string;
  clips: ViralClip[];
}
