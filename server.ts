import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const VALID_MUSIC_IDS = [
  'tokyo-phonk',
  'midnight-lofi',
  'hyperpop-upbeat',
  'cinematic-rise',
  'afro-groove',
  'retro-synthwave',
] as const;

const VALID_EFFECT_IDS = [
  'none',
  'dynamic-zoom',
  'vhs-retro',
  'cinema-teal',
  'flash-pulse',
  'blur-frame',
] as const;

const VALID_CAPTION_STYLES = [
  'hormozi-pop',
  'neon-kinetic',
  'minimal-editorial',
  'typewriter-mono',
] as const;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AnalyzeVideoBody {
  filename?: string;
  duration?: number;
  width?: number;
  height?: number;
  vibeGoal?: string;
  frames?: Array<{ timestamp: number; dataUrl: string }>;
  audioBase64?: string;
  audioMimeType?: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-video', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(403).json({
          error:
            'Gemini API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets to run AI clip detection and captioning.',
        });
        return;
      }

      const body = (req.body || {}) as AnalyzeVideoBody;
      const duration = typeof body.duration === 'number' && body.duration > 0 ? body.duration : 15;
      const filename = typeof body.filename === 'string' ? body.filename : 'uploaded-video.mp4';
      const vibeGoal = typeof body.vibeGoal === 'string' && body.vibeGoal.trim() ? body.vibeGoal.trim() : 'High-retention viral short';
      const frames = Array.isArray(body.frames) ? body.frames.slice(0, 8) : [];

      if (frames.length === 0 && !body.audioBase64) {
        res.status(400).json({
          error: 'No video frames or audio were received for analysis. Please upload a valid video file.',
        });
        return;
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      for (const frame of frames) {
        if (!frame?.dataUrl || typeof frame.dataUrl !== 'string') continue;
        const commaIdx = frame.dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? frame.dataUrl.slice(commaIdx + 1) : frame.dataUrl;
        if (base64.length > 0) {
          parts.push({
            text: `Keyframe at ${Number(frame.timestamp || 0).toFixed(1)}s:`,
          });
          parts.push({
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64,
            },
          });
        }
      }

      if (body.audioBase64 && body.audioMimeType) {
        const commaIdx = body.audioBase64.indexOf(',');
        const audioData = commaIdx >= 0 ? body.audioBase64.slice(commaIdx + 1) : body.audioBase64;
        if (audioData.length > 0) {
          parts.push({
            inlineData: {
              mimeType: body.audioMimeType,
              data: audioData,
            },
          });
        }
      }

      parts.push({
        text: [
          `Analyze this uploaded video ("${filename}", total duration ${duration.toFixed(1)}s, resolution ${body.width || 1080}x${body.height || 1920}).`,
          `Creator style goal: "${vibeGoal}".`,
          `Generate 3 distinct, high-retention viral short clip cuts within [0, ${duration.toFixed(1)}] seconds.`,
          `If the video is short (< 12s), each clip can span overlapping high-energy windows or the full clip with different hooks, pacing, effects, and music pairings.`,
          `For each clip:`,
          `- Pick exact startTime and endTime (endTime > startTime, at least 3 seconds or full video if shorter).`,
          `- Write a punchy hookTitle (3-6 words) and hookReason (1 concise sentence explaining why viewers stop scrolling).`,
          `- Pick the best musicId from: ${VALID_MUSIC_IDS.join(', ')}.`,
          `- Pick the best effectId from: ${VALID_EFFECT_IDS.join(', ')}.`,
          `- Pick the best captionStyle from: ${VALID_CAPTION_STYLES.join(', ')}.`,
          `- Generate 4 to 8 synchronized caption segments with timestamps RELATIVE TO THE CLIP START (0.0s to clipDuration). If speech is audible in the audio track, transcribe it faithfully into punchy short-form phrases; otherwise write vivid, hook-driven visual storytelling captions matching the exact scenes shown in the keyframes.`,
          `- Include one standout highlightWord (single word from text) for each caption line.`,
        ].join('\n'),
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'You are a senior short-form video editor and viral storytelling director for YouTube Shorts, TikTok, and Instagram Reels. Return clean, accurate JSON strictly matching the schema.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Brief 1-sentence summary of the uploaded video.',
              },
              clips: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    hookReason: { type: Type.STRING },
                    startTime: { type: Type.NUMBER },
                    endTime: { type: Type.NUMBER },
                    musicId: { type: Type.STRING },
                    effectId: { type: Type.STRING },
                    captionStyle: { type: Type.STRING },
                    captions: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          start: { type: Type.NUMBER },
                          end: { type: Type.NUMBER },
                          text: { type: Type.STRING },
                          highlightWord: { type: Type.STRING },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty analysis response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected server error analyzing video';
      const status =
        message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
          ? 403
          : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 500;
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClipForge server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
