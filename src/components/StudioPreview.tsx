import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { VideoSource, ViralClip } from '../types';
import { ASPECT_RATIO_DIMENSIONS, formatTimecode } from '../utils/clips';
import { liveMusicPlayer } from '../utils/musicEngine';
import { renderStudioFrame } from '../utils/videoRenderer';

interface StudioPreviewProps {
  source: VideoSource;
  clip: ViralClip;
  isExporting: boolean;
}

export const StudioPreview: React.FC<StudioPreviewProps> = ({
  source,
  clip,
  isExporting,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [relativeTime, setRelativeTime] = useState(0);
  const [mediaReady, setMediaReady] = useState(false);

  const clipDuration = Math.max(1, clip.endTime - clip.startTime);
  const dims = ASPECT_RATIO_DIMENSIONS[clip.aspectRatio];

  const stateRef = useRef({
    clip,
    isPlaying,
    isMuted,
    relativeTime,
    source,
    mediaReady,
  });
  stateRef.current = { clip, isPlaying, isMuted, relativeTime, source, mediaReady };

  // Load media element whenever source changes
  useEffect(() => {
    setIsPlaying(false);
    setRelativeTime(0);
    setMediaReady(false);
    liveMusicPlayer.stop();

    if (source.kind === 'demo-motion') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imgRef.current = img;
        setMediaReady(true);
      };
      img.src = source.posterUrl || source.url;
      videoRef.current = null;
      return () => {
        imgRef.current = null;
      };
    } else {
      const vid = document.createElement('video');
      vid.src = source.url;
      vid.playsInline = true;
      vid.preload = 'auto';
      vid.muted = isMuted;
      vid.onloadeddata = () => {
        vid.currentTime = clip.startTime;
        videoRef.current = vid;
        setMediaReady(true);
      };
      imgRef.current = null;
      return () => {
        vid.pause();
        vid.src = '';
        videoRef.current = null;
      };
    }
  }, [source.id, source.url, source.kind]);

  // Reset playhead when switching clips
  useEffect(() => {
    setIsPlaying(false);
    setRelativeTime(0);
    liveMusicPlayer.stop();
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = clip.startTime;
    }
  }, [clip.id]);

  // Stop playback during export
  useEffect(() => {
    if (isExporting && isPlaying) {
      setIsPlaying(false);
      liveMusicPlayer.stop();
      if (videoRef.current) videoRef.current.pause();
    }
  }, [isExporting, isPlaying]);

  // Sync audio playback when music track or mute state changes while playing
  useEffect(() => {
    if (isPlaying && !isMuted && !isExporting) {
      liveMusicPlayer.start(clip.musicId, clip.musicVolume);
    } else {
      liveMusicPlayer.stop();
    }
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
      videoRef.current.volume = Math.max(0, Math.min(1, clip.originalVolume));
    }
    return () => {
      liveMusicPlayer.stop();
    };
  }, [isPlaying, isMuted, clip.musicId, isExporting]);

  useEffect(() => {
    if (isPlaying && !isMuted) {
      liveMusicPlayer.setVolume(clip.musicVolume);
    }
    if (videoRef.current) {
      videoRef.current.volume = Math.max(0, Math.min(1, clip.originalVolume));
    }
  }, [clip.musicVolume, clip.originalVolume, isPlaying, isMuted]);

  // Animation & canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const s = stateRef.current;
      const canvas = canvasRef.current;
      const media = s.source.kind === 'demo-motion' ? imgRef.current : videoRef.current;

      if (canvas && media && s.mediaReady) {
        const currentClipDur = Math.max(1, s.clip.endTime - s.clip.startTime);
        let nextRel = s.relativeTime;

        if (s.isPlaying) {
          if (s.source.kind === 'video' && videoRef.current) {
            nextRel = Math.max(0, videoRef.current.currentTime - s.clip.startTime);
            if (nextRel >= currentClipDur || videoRef.current.ended) {
              nextRel = 0;
              videoRef.current.currentTime = s.clip.startTime;
            }
          } else {
            nextRel = s.relativeTime + dt;
            if (nextRel >= currentClipDur) nextRel = 0;
          }
          setRelativeTime(nextRel);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderStudioFrame({
            ctx,
            width: canvas.width,
            height: canvas.height,
            media,
            isDemoMotion: s.source.kind === 'demo-motion',
            relativeTime: nextRel,
            clipDuration: currentClipDur,
            effectId: s.clip.effectId,
            captionStyle: s.clip.captionStyle,
            captions: s.clip.captions,
          });
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const togglePlay = () => {
    if (!mediaReady || isExporting) return;
    const next = !isPlaying;
    if (videoRef.current) {
      if (next) {
        if (
          videoRef.current.currentTime < clip.startTime ||
          videoRef.current.currentTime >= clip.endTime
        ) {
          videoRef.current.currentTime = clip.startTime;
        }
        void videoRef.current.play().catch(() => undefined);
      } else {
        videoRef.current.pause();
      }
    }
    setIsPlaying(next);
  };

  const handleScrub = (val: number) => {
    const clamped = Math.max(0, Math.min(clipDuration, val));
    setRelativeTime(clamped);
    if (videoRef.current) {
      videoRef.current.currentTime = clip.startTime + clamped;
    }
  };

  const previewWidthClass =
    clip.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-w-[300px] sm:max-w-[320px]'
      : clip.aspectRatio === '4:5'
        ? 'aspect-[4/5] max-w-[340px]'
        : 'aspect-square max-w-[360px]';

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className={`relative w-full overflow-hidden rounded-3xl border border-white/15 bg-[#07080B] shadow-2xl ${previewWidthClass}`}
      >
        <canvas
          ref={canvasRef}
          data-testid="studio-preview-canvas"
          width={dims.width}
          height={dims.height}
          className="h-full w-full object-cover"
        />

        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
          className="absolute inset-0 flex items-center justify-center bg-transparent transition-colors focus-visible:outline-2 focus-visible:outline-[#FF4D3D]"
        >
          {!isPlaying && (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm transition-transform hover:scale-105">
              <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsMuted((m) => !m);
          }}
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm transition-colors hover:bg-black/85"
        >
          {isMuted ? (
            <VolumeX className="h-4 w-4 text-slate-300" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-white" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="w-full max-w-[360px] space-y-2 rounded-2xl border border-white/10 bg-[#14161D] px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause clip' : 'Play clip'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B1E28] text-white transition-colors hover:bg-[#252936]"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            )}
          </button>

          <div className="flex flex-1 flex-col gap-1">
            <label htmlFor="preview-scrubber" className="sr-only">
              Preview timeline position
            </label>
            <input
              id="preview-scrubber"
              type="range"
              min={0}
              max={clipDuration}
              step={0.1}
              value={relativeTime}
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#FF4D3D]"
            />
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono-tabular">
              <span>{formatTimecode(relativeTime)}</span>
              <span>{formatTimecode(clipDuration)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
