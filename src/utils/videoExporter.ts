import type { ExportedShort, VideoSource, ViralClip } from '../types';
import { ASPECT_RATIO_DIMENSIONS, buildFileDownloadName } from './clips';
import { scheduleMusicWindow } from './musicEngine';
import { renderStudioFrame } from './videoRenderer';

function pickSupportedMimeType(): string {
  const candidates = [
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return 'video/webm';
}

export async function exportShortToVideo(params: {
  source: VideoSource;
  clip: ViralClip;
  onProgress: (pct: number) => void;
}): Promise<ExportedShort> {
  const { source, clip, onProgress } = params;
  const dims = ASPECT_RATIO_DIMENSIONS[clip.aspectRatio];
  const clipDuration = Math.max(2, clip.endTime - clip.startTime);

  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable on this device.');

  // Load media element for rendering
  let mediaEl: HTMLVideoElement | HTMLImageElement;
  const isDemo = source.kind === 'demo-motion';

  if (isDemo) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = source.posterUrl || source.url;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not load demo visual asset for export.'));
    });
    mediaEl = img;
  } else {
    const vid = document.createElement('video');
    vid.src = source.url;
    vid.playsInline = true;
    vid.crossOrigin = 'anonymous';
    vid.muted = false;
    await new Promise<void>((resolve, reject) => {
      vid.onloadedmetadata = () => resolve();
      vid.onerror = () => reject(new Error('Could not load uploaded video for export.'));
    });
    vid.currentTime = clip.startTime;
    await new Promise<void>((resolve) => {
      const t = window.setTimeout(() => resolve(), 1000);
      vid.onseeked = () => {
        window.clearTimeout(t);
        resolve();
      };
    });
    mediaEl = vid;
  }

  // Mix audio via Web Audio API
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  const audioDest = audioCtx.createMediaStreamDestination();

  let videoGain: GainNode | null = null;
  if (!isDemo && mediaEl instanceof HTMLVideoElement) {
    try {
      const mediaSrc = audioCtx.createMediaElementSource(mediaEl);
      videoGain = audioCtx.createGain();
      videoGain.gain.value = clip.originalVolume;
      mediaSrc.connect(videoGain);
      videoGain.connect(audioDest);
    } catch {
      // Video may have no audio track; music track still renders cleanly
    }
  }

  scheduleMusicWindow(audioCtx, audioDest, clip.musicId, audioCtx.currentTime + 0.05, clipDuration + 0.5, clip.musicVolume);

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const mimeType = pickSupportedMimeType();
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stoppedPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  // Capture crisp thumbnail from middle frame
  renderStudioFrame({
    ctx,
    width: dims.width,
    height: dims.height,
    media: mediaEl,
    isDemoMotion: isDemo,
    relativeTime: Math.min(clipDuration * 0.35, 1.5),
    clipDuration,
    effectId: clip.effectId,
    captionStyle: clip.captionStyle,
    captions: clip.captions,
  });
  const thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.8);

  recorder.start(250);
  if (!isDemo && mediaEl instanceof HTMLVideoElement) {
    await mediaEl.play().catch(() => undefined);
  }

  const startMs = performance.now();
  const totalMs = clipDuration * 1000;

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsedMs = performance.now() - startMs;
      const relSec = Math.min(clipDuration, elapsedMs / 1000);
      renderStudioFrame({
        ctx,
        width: dims.width,
        height: dims.height,
        media: mediaEl,
        isDemoMotion: isDemo,
        relativeTime: relSec,
        clipDuration,
        effectId: clip.effectId,
        captionStyle: clip.captionStyle,
        captions: clip.captions,
      });
      onProgress(Math.min(99, Math.round((elapsedMs / totalMs) * 100)));

      if (elapsedMs >= totalMs) {
        resolve();
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  });

  if (!isDemo && mediaEl instanceof HTMLVideoElement) {
    mediaEl.pause();
  }
  recorder.stop();
  const blob = await stoppedPromise;
  await audioCtx.close().catch(() => undefined);
  onProgress(100);

  return {
    id: `short-${Date.now()}`,
    title: clip.title,
    createdAt: Date.now(),
    duration: clipDuration,
    aspectRatio: clip.aspectRatio,
    musicId: clip.musicId,
    effectId: clip.effectId,
    captionStyle: clip.captionStyle,
    mimeType: blob.type || mimeType,
    sizeBytes: blob.size,
    blob,
    thumbnailDataUrl,
  };
}

export async function saveShortToDeviceGallery(short: ExportedShort): Promise<'saved-picker' | 'downloaded'> {
  const filename = buildFileDownloadName(short.title, short.mimeType);
  const win = window as unknown as {
    showSaveFilePicker?: (opts: {
      suggestedName: string;
      types: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<{ createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }>;
  };

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: 'Video Short',
            accept: {
              'video/mp4': ['.mp4'],
              'video/webm': ['.webm'],
            },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(short.blob);
      await writable.close();
      return 'saved-picker';
    } catch {
      // User cancelled picker or unsupported in iframe; fall back to standard download
    }
  }

  const url = URL.createObjectURL(short.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

export async function shareShortToApps(short: ExportedShort): Promise<'shared' | 'downloaded'> {
  const filename = buildFileDownloadName(short.title, short.mimeType);
  const file = new File([short.blob], filename, { type: short.mimeType || 'video/webm' });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : true;
      if (canShareFiles) {
        await navigator.share({
          title: short.title,
          text: `${short.title} — created with ClipForge`,
          files: [file],
        });
        return 'shared';
      }
    } catch {
      // Fallback to direct download if user cancels share sheet or Web Share blocked
    }
  }

  await saveShortToDeviceGallery(short);
  return 'downloaded';
}
