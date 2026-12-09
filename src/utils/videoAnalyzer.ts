import type { ViralClip } from '../types';
import { normalizeAiClipsResponse } from './clips';

function encodeMonoWav(samples: Float32Array, sampleRate: number): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function extractCompactAudioBase64(file: File): Promise<string | undefined> {
  try {
    if (file.size > 45 * 1024 * 1024) return undefined;
    const arrayBuffer = await file.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    await ctx.close();

    const targetRate = 12000;
    const maxSec = Math.min(35, decoded.duration);
    const outLen = Math.floor(maxSec * targetRate);
    if (outLen <= 0) return undefined;

    const ch0 = decoded.getChannelData(0);
    const ratio = decoded.sampleRate / targetRate;
    const downsampled = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const idx = Math.min(ch0.length - 1, Math.floor(i * ratio));
      downsampled[i] = ch0[idx];
    }

    return encodeMonoWav(downsampled, targetRate);
  } catch {
    return undefined;
  }
}

export async function extractVideoMetadataAndFrames(file: File): Promise<{
  url: string;
  duration: number;
  width: number;
  height: number;
  frames: Array<{ timestamp: number; dataUrl: string }>;
  audioBase64?: string;
}> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = url;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('Timed out reading video metadata.')), 12000);
    video.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    video.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error('Could not decode this video format in browser. Try MP4 or WebM.'));
    };
  });

  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
  const width = video.videoWidth || 1080;
  const height = video.videoHeight || 1920;

  const canvas = document.createElement('canvas');
  const maxDim = 480;
  const scale = Math.min(1, maxDim / Math.max(width, height));
  canvas.width = Math.max(160, Math.round(width * scale));
  canvas.height = Math.max(160, Math.round(height * scale));
  const ctx = canvas.getContext('2d');

  const sampleCount = Math.min(6, Math.max(3, Math.floor(duration / 2)));
  const frames: Array<{ timestamp: number; dataUrl: string }> = [];

  for (let i = 0; i < sampleCount; i++) {
    const t = Math.min(duration - 0.1, (duration * (i + 0.5)) / sampleCount);
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 2500);
      video.onseeked = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.currentTime = Math.max(0, t);
    });
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push({
        timestamp: Math.round(t * 10) / 10,
        dataUrl: canvas.toDataURL('image/jpeg', 0.72),
      });
    }
  }

  const audioBase64 = await extractCompactAudioBase64(file);

  return {
    url,
    duration,
    width,
    height,
    frames,
    audioBase64,
  };
}

export async function analyzeVideoWithGemini(params: {
  filename: string;
  duration: number;
  width: number;
  height: number;
  vibeGoal: string;
  frames: Array<{ timestamp: number; dataUrl: string }>;
  audioBase64?: string;
}): Promise<{ summary: string; clips: ViralClip[] }> {
  const response = await fetch('/api/analyze-video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: params.filename,
      duration: params.duration,
      width: params.width,
      height: params.height,
      vibeGoal: params.vibeGoal,
      frames: params.frames,
      audioBase64: params.audioBase64,
      audioMimeType: params.audioBase64 ? 'audio/wav' : undefined,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || `AI analysis failed (${response.status}).`);
  }

  const normalized = normalizeAiClipsResponse(payload, params.duration);
  if (normalized.clips.length === 0) {
    throw new Error('AI did not return any usable clip segments for this video.');
  }
  return normalized;
}
