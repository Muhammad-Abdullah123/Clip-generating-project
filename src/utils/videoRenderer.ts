import type { CaptionSegment, CaptionStyleId, VisualEffectId } from '../types';
import { getActiveCaptionAtTime, splitWordsWithHighlight } from './clips';

export interface RenderFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  media: HTMLVideoElement | HTMLImageElement;
  isDemoMotion: boolean;
  relativeTime: number;
  clipDuration: number;
  effectId: VisualEffectId;
  captionStyle: CaptionStyleId;
  captions: CaptionSegment[];
  titleOverlay?: string;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  media: HTMLVideoElement | HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  panX = 0,
  panY = 0
) {
  const mw = media instanceof HTMLVideoElement ? media.videoWidth || 720 : media.naturalWidth || 720;
  const mh = media instanceof HTMLVideoElement ? media.videoHeight || 1280 : media.naturalHeight || 1280;
  if (mw === 0 || mh === 0) return;

  const scale = Math.max(dw / mw, dh / mh) * zoom;
  const sw = mw * scale;
  const sh = mh * scale;
  const ox = dx + (dw - sw) / 2 + panX;
  const oy = dy + (dh - sh) / 2 + panY;

  ctx.drawImage(media, ox, oy, sw, sh);
}

function drawContainImage(
  ctx: CanvasRenderingContext2D,
  media: HTMLVideoElement | HTMLImageElement,
  dw: number,
  dh: number,
  zoom = 1
) {
  const mw = media instanceof HTMLVideoElement ? media.videoWidth || 720 : media.naturalWidth || 720;
  const mh = media instanceof HTMLVideoElement ? media.videoHeight || 1280 : media.naturalHeight || 1280;
  if (mw === 0 || mh === 0) return;

  const scale = Math.min(dw / mw, dh / mh) * zoom;
  const sw = mw * scale;
  const sh = mh * scale;
  const ox = (dw - sw) / 2;
  const oy = (dh - sh) / 2;
  ctx.drawImage(media, ox, oy, sw, sh);
}

function wrapCaptionLines(
  ctx: CanvasRenderingContext2D,
  words: Array<{ word: string; isHighlight: boolean }>,
  maxWidth: number
) {
  const lines: Array<Array<{ word: string; isHighlight: boolean }>> = [];
  let current: Array<{ word: string; isHighlight: boolean }> = [];
  let lineWidth = 0;
  const spaceW = ctx.measureText(' ').width;

  for (const token of words) {
    const w = ctx.measureText(token.word).width;
    if (current.length > 0 && lineWidth + spaceW + w > maxWidth) {
      lines.push(current);
      current = [token];
      lineWidth = w;
    } else {
      lineWidth += (current.length > 0 ? spaceW : 0) + w;
      current.push(token);
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  caption: CaptionSegment,
  style: CaptionStyleId,
  relativeTime: number
) {
  const tokens = splitWordsWithHighlight(caption.text, caption.highlightWord);
  if (tokens.length === 0) return;

  const progress = Math.max(0, Math.min(1, (relativeTime - caption.start) / Math.max(0.25, caption.end - caption.start)));
  const popScale = progress < 0.14 ? 0.92 + (progress / 0.14) * 0.08 : 1;

  ctx.save();
  const baseFontSize = Math.round(width * 0.062);
  const centerX = width / 2;
  const baseY = height * 0.77;

  ctx.translate(centerX, baseY);
  ctx.scale(popScale, popScale);
  ctx.translate(-centerX, -baseY);

  if (style === 'typewriter-mono') {
    ctx.font = `600 ${Math.round(baseFontSize * 0.78)}px "JetBrains Mono", monospace`;
  } else if (style === 'minimal-editorial') {
    ctx.font = `600 ${Math.round(baseFontSize * 0.84)}px "Plus Jakarta Sans", sans-serif`;
  } else {
    ctx.font = `700 ${baseFontSize}px "Outfit", sans-serif`;
  }

  ctx.textBaseline = 'middle';
  const maxTextW = width * 0.84;
  const lines = wrapCaptionLines(ctx, tokens, maxTextW);
  const lineHeight = baseFontSize * 1.24;
  const blockH = lines.length * lineHeight;
  const startY = baseY - blockH / 2 + lineHeight / 2;
  const spaceW = ctx.measureText(' ').width;

  if (style === 'minimal-editorial') {
    const padX = 24;
    const padY = 14;
    const maxLineW = Math.max(
      ...lines.map((line) => line.reduce((acc, t, idx) => acc + ctx.measureText(t.word).width + (idx > 0 ? spaceW : 0), 0))
    );
    ctx.fillStyle = 'rgba(11, 12, 16, 0.78)';
    ctx.beginPath();
    ctx.roundRect(centerX - maxLineW / 2 - padX, startY - lineHeight / 2 - padY + 4, maxLineW + padX * 2, blockH + padY * 2 - 8, 16);
    ctx.fill();
  }

  lines.forEach((line, lineIdx) => {
    const y = startY + lineIdx * lineHeight;
    const totalW = line.reduce((acc, t, idx) => acc + ctx.measureText(t.word).width + (idx > 0 ? spaceW : 0), 0);
    let cursorX = centerX - totalW / 2;

    line.forEach((token, idx) => {
      const wordW = ctx.measureText(token.word).width;
      if (style === 'neon-kinetic' && token.isHighlight) {
        ctx.fillStyle = '#FF4D3D';
        ctx.beginPath();
        ctx.roundRect(cursorX - 8, y - baseFontSize * 0.56, wordW + 16, baseFontSize * 1.12, 10);
        ctx.fill();
      }

      if (style === 'hormozi-pop') {
        ctx.lineWidth = Math.max(6, Math.round(baseFontSize * 0.16));
        ctx.strokeStyle = '#07080B';
        ctx.lineJoin = 'round';
        ctx.strokeText(token.word, cursorX, y);
        ctx.fillStyle = token.isHighlight ? '#FACC15' : '#FFFFFF';
      } else if (style === 'neon-kinetic') {
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineJoin = 'round';
        if (!token.isHighlight) ctx.strokeText(token.word, cursorX, y);
        ctx.fillStyle = '#FFFFFF';
      } else if (style === 'typewriter-mono') {
        ctx.fillStyle = 'rgba(11,12,16,0.84)';
        ctx.fillRect(cursorX - 6, y - baseFontSize * 0.48, wordW + 12, baseFontSize * 0.96);
        ctx.fillStyle = token.isHighlight ? '#FF6B4A' : '#F8FAFC';
      } else {
        ctx.fillStyle = token.isHighlight ? '#FF6B4A' : '#F8FAFC';
      }

      ctx.fillText(token.word, cursorX, y);
      cursorX += wordW + (idx < line.length - 1 ? spaceW : 0);
    });
  });

  ctx.restore();
}

export function renderStudioFrame(opts: RenderFrameOptions): void {
  const { ctx, width, height, media, isDemoMotion, relativeTime, clipDuration, effectId, captionStyle, captions } = opts;

  ctx.save();
  ctx.fillStyle = '#0B0C10';
  ctx.fillRect(0, 0, width, height);

  const normT = clipDuration > 0 ? Math.max(0, Math.min(1, relativeTime / clipDuration)) : 0;

  // Motion & camera filters
  const baseMotionZoom = isDemoMotion ? 1.04 + Math.sin(normT * Math.PI) * 0.08 : 1;
  const basePanX = isDemoMotion ? Math.sin(relativeTime * 0.7) * 14 : 0;
  const basePanY = isDemoMotion ? Math.cos(relativeTime * 0.5) * 10 : 0;

  const dynamicZoomExtra = effectId === 'dynamic-zoom' ? 1 + normT * 0.14 : 1;
  const totalZoom = baseMotionZoom * dynamicZoomExtra;

  // Apply color filter per effect
  if (effectId === 'cinema-teal') {
    ctx.filter = 'contrast(1.14) saturate(1.12) brightness(0.96)';
  } else if (effectId === 'vhs-retro') {
    ctx.filter = 'sepia(0.22) contrast(1.08) saturate(1.18)';
  } else if (effectId === 'flash-pulse') {
    const beatPulse = Math.max(0, Math.sin(relativeTime * Math.PI * 3.8));
    const bright = 1 + (beatPulse > 0.86 ? 0.16 : 0);
    ctx.filter = `brightness(${bright.toFixed(2)}) contrast(1.06)`;
  } else {
    ctx.filter = 'none';
  }

  if (effectId === 'blur-frame') {
    ctx.save();
    ctx.filter = 'blur(26px) brightness(0.55)';
    drawCoverImage(ctx, media, -20, -20, width + 40, height + 40, 1.12);
    ctx.restore();
    drawContainImage(ctx, media, width, height, isDemoMotion ? 0.94 : 0.96);
  } else {
    drawCoverImage(ctx, media, 0, 0, width, height, totalZoom, basePanX, basePanY);
  }

  ctx.filter = 'none';

  // Subtle demo atmospheric light motes
  if (isDemoMotion) {
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const px = ((Math.sin(relativeTime * 0.4 + i * 1.7) * 0.5 + 0.5) * width);
      const py = ((Math.cos(relativeTime * 0.35 + i * 2.1) * 0.5 + 0.5) * height);
      ctx.fillStyle = 'rgba(255, 214, 153, 0.12)';
      ctx.beginPath();
      ctx.arc(px, py, 2.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // VHS scanlines
  if (effectId === 'vhs-retro') {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < height; y += 6) {
      ctx.fillRect(0, y, width, 2);
    }
    ctx.restore();
  }

  // Contrast scrim at bottom for readable captions
  const grad = ctx.createLinearGradient(0, height * 0.55, 0, height);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, effectId === 'cinema-teal' ? 'rgba(6,10,16,0.78)' : 'rgba(0,0,0,0.68)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, height * 0.55, width, height * 0.45);

  const activeCaption = getActiveCaptionAtTime(captions, relativeTime);
  if (activeCaption) {
    drawCaptionOverlay(ctx, width, height, activeCaption, captionStyle, relativeTime);
  }

  ctx.restore();
}
