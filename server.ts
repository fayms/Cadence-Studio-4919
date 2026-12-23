import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_VOICES = new Set(['Kore', 'Zephyr', 'Charon', 'Puck', 'Fenrir']);

// Shared module-scope Gemini client for multimodal document/image interpretation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface IncomingSlide {
  name?: string;
  mimeType: string;
  base64Data: string;
}

interface IncomingSegment {
  id?: string;
  speaker: 'Woman' | 'Man';
  text: string;
  style?: string;
  visualCue?: string;
}

function parseWavDurationSeconds(base64Audio: string): number | null {
  try {
    const buffer = Buffer.from(base64Audio, 'base64');
    if (buffer.length <= 44) return null;
    const riff = buffer.toString('ascii', 0, 4);
    const wave = buffer.toString('ascii', 8, 12);
    if (riff !== 'RIFF' || wave !== 'WAVE') return null;

    const byteRate = buffer.readUInt32LE(28);
    if (!byteRate || byteRate <= 0) return null;

    // Locate the 'data' subchunk to calculate exact duration
    let offset = 12;
    while (offset + 8 <= buffer.length) {
      const chunkId = buffer.toString('ascii', offset, offset + 4);
      const chunkSize = buffer.readUInt32LE(offset + 4);
      if (chunkId === 'data') {
        const usableSize = Math.min(chunkSize, buffer.length - (offset + 8));
        return Math.max(0.5, Number((usableSize / byteRate).toFixed(2)));
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    return Math.max(0.5, Number(((buffer.length - 44) / byteRate).toFixed(2)));
  } catch {
    return null;
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.',
    };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please check your API key in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: `Requested Gemini model was not found (${rawMessage}).`,
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage || 'An unexpected error occurred while calling Gemini.',
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /\b(429|500|502|503|504)\b/.test(msg) || msg.includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '35mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/interpret', async (req: Request, res: Response) => {
  try {
    const {
      inputType,
      textContent = '',
      pdfBase64,
      pdfName,
      slides = [],
      voiceMode = 'woman',
      deliveryStyle = 'Clear, confident presentation voice',
      depth = 'balanced',
      language = 'en-US',
      focusPrompt = '',
    } = req.body as {
      inputType: 'text' | 'pdf' | 'visual';
      textContent?: string;
      pdfBase64?: string;
      pdfName?: string;
      slides?: IncomingSlide[];
      voiceMode?: 'woman' | 'man' | 'dual';
      deliveryStyle?: string;
      depth?: 'concise' | 'balanced' | 'detailed';
      language?: string;
      focusPrompt?: string;
    };

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.',
      });
      return;
    }

    const inputParts: Array<Record<string, unknown>> = [];

    if (inputType === 'pdf') {
      if (!pdfBase64 || typeof pdfBase64 !== 'string') {
        res.status(400).json({ error: 'A PDF document is required for PDF interpretation.' });
        return;
      }
      inputParts.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: pdfBase64,
      });
      inputParts.push({
        type: 'text',
        text: `Document filename: ${pdfName || 'uploaded.pdf'}. Read both text and visual layouts, tables, charts, or slide diagrams inside this PDF.`,
      });
    } else if (inputType === 'visual') {
      if (!Array.isArray(slides) || slides.length === 0) {
        res.status(400).json({ error: 'At least one image or slide is required for visual interpretation.' });
        return;
      }
      for (let i = 0; i < Math.min(slides.length, 6); i++) {
        const slide = slides[i];
        if (!slide?.base64Data || !slide?.mimeType) continue;
        inputParts.push({
          type: 'image',
          mime_type: slide.mimeType,
          data: slide.base64Data,
        });
        inputParts.push({
          type: 'text',
          text: `Visual asset ${i + 1} (${slide.name || `Slide ${i + 1}`})`,
        });
      }
      if (inputParts.length === 0) {
        res.status(400).json({ error: 'Uploaded images could not be decoded.' });
        return;
      }
    } else {
      if (!textContent || !textContent.trim()) {
        res.status(400).json({ error: 'Please provide plain text or Markdown content to interpret.' });
        return;
      }
      inputParts.push({
        type: 'text',
        text: `Source text / Markdown:\n\n${textContent.trim()}`,
      });
    }

    const depthGuide =
      depth === 'concise'
        ? 'Keep the total script crisp and punchy (~70 to 120 words, 2 to 4 segments).'
        : depth === 'detailed'
          ? 'Provide a thorough, well-paced walkthrough covering every key detail, data point, and visual relationship (~220 to 360 words, 5 to 8 segments).'
          : 'Provide a balanced, engaging walkthrough covering the main narrative and notable numbers/visuals (~130 to 210 words, 3 to 6 segments).';

    const castGuide =
      voiceMode === 'dual'
        ? 'Write a natural, dynamic two-host voiceover dialogue alternating between "Woman" and "Man". Let them build on each other’s points, explain charts/diagrams conversationally, and feel like studio co-presenters rather than robotic readers. You may sparingly use natural <breath> cues where helpful.'
        : voiceMode === 'man'
          ? 'Write a cohesive single-narrator script where every segment has speaker "Man".'
          : 'Write a cohesive single-narrator script where every segment has speaker "Woman".';

    const directiveText = [
      `Target spoken language: ${language}.`,
      `Voice casting: ${castGuide}`,
      `Delivery direction: ${deliveryStyle}.`,
      `Length & depth: ${depthGuide}`,
      focusPrompt.trim() ? `Additional presenter guidance: ${focusPrompt.trim()}` : '',
      'Do not read raw markdown syntax, URLs, or decorative bullet symbols aloud. When interpreting slides, charts, infographics, or PDFs, translate visual layout, trends, axis values, callouts, and spatial flow into vivid, natural spoken language.',
      'Return valid JSON matching the requested schema.',
    ]
      .filter(Boolean)
      .join('\n');

    inputParts.push({ type: 'text', text: directiveText });

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        input: inputParts as never,
        system_instruction:
          'You are an executive audio producer and multimodal script director. You transform plain text, Markdown documents, PDF reports, charts, diagrams, and presentation slides into natural, broadcast-ready voiceover scripts.',
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description: 'Short editorial title for this voiceover piece.',
              },
              summary: {
                type: 'string',
                description: '1-2 sentence overview of what was extracted or visually interpreted from the source.',
              },
              sourceHighlights: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 concise factual observations or visual takeaways identified in the source.',
              },
              segments: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    speaker: {
                      type: 'string',
                      description: 'Must be exactly "Woman" or "Man".',
                    },
                    text: {
                      type: 'string',
                      description: 'The exact natural spoken dialogue line for text-to-speech synthesis.',
                    },
                    style: {
                      type: 'string',
                      description: 'Brief vocal delivery direction for this line (e.g. warm opening, analytical emphasis).',
                    },
                    visualCue: {
                      type: 'string',
                      description: 'Optional short reference to the slide element, chart, or section being narrated.',
                    },
                  },
                  required: ['speaker', 'text'],
                },
              },
            },
            required: ['title', 'summary', 'sourceHighlights', 'segments'],
          },
        },
        store: false,
      }),
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty script interpretation.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      title?: string;
      summary?: string;
      sourceHighlights?: string[];
      segments?: Array<{
        speaker?: string;
        text?: string;
        style?: string;
        visualCue?: string;
      }>;
    };

    const normalizedSegments: IncomingSegment[] = (parsed.segments ?? [])
      .filter((seg) => seg && typeof seg.text === 'string' && seg.text.trim().length > 0)
      .map((seg, idx) => {
        let speaker: 'Woman' | 'Man';
        if (voiceMode === 'woman') {
          speaker = 'Woman';
        } else if (voiceMode === 'man') {
          speaker = 'Man';
        } else {
          speaker = String(seg.speaker).toLowerCase().includes('man') && !String(seg.speaker).toLowerCase().includes('woman')
            ? 'Man'
            : 'Woman';
        }
        return {
          id: `seg-${Date.now()}-${idx + 1}`,
          speaker,
          text: seg.text!.trim(),
          style: seg.style?.trim() || deliveryStyle,
          visualCue: seg.visualCue?.trim() || undefined,
        };
      });

    if (normalizedSegments.length === 0) {
      res.status(502).json({ error: 'Could not extract any speakable segments from the source.' });
      return;
    }

    res.json({
      title: parsed.title?.trim() || 'Untitled Voiceover',
      summary: parsed.summary?.trim() || 'Source interpreted into broadcast-ready narration.',
      sourceHighlights: (parsed.sourceHighlights ?? []).slice(0, 5),
      segments: normalizedSegments,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/synthesize', async (req: Request, res: Response) => {
  try {
    const {
      voiceMode = 'woman',
      womanVoice = 'Kore',
      manVoice = 'Charon',
      deliveryStyle = 'Clear, natural studio voiceover',
      language = 'en-US',
      segments = [],
    } = req.body as {
      voiceMode: 'woman' | 'man' | 'dual';
      womanVoice: string;
      manVoice: string;
      deliveryStyle?: string;
      language?: string;
      segments: IncomingSegment[];
    };

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.',
      });
      return;
    }

    const cleanSegments = (Array.isArray(segments) ? segments : [])
      .filter((s) => s && typeof s.text === 'string' && s.text.trim().length > 0)
      .map((s) => ({
        speaker: s.speaker === 'Man' ? ('Man' as const) : ('Woman' as const),
        text: s.text.trim(),
        style: s.style?.trim() || deliveryStyle,
      }));

    if (cleanSegments.length === 0) {
      res.status(400).json({ error: 'Provide at least one non-empty script line to synthesize.' });
      return;
    }

    const safeWomanVoice = VALID_VOICES.has(womanVoice) ? womanVoice : 'Kore';
    const safeManVoice = VALID_VOICES.has(manVoice) ? manVoice : 'Charon';

    let interaction;
    let modelUsed: string;

    if (voiceMode === 'dual') {
      modelUsed = 'gemini-3.8-flash-tts';
      const inputBlocks = cleanSegments.map((seg) => ({
        type: 'text',
        text: `${seg.speaker}: ${seg.text}`,
        annotations: [
          {
            type: 'speech_metadata',
            speaker: seg.speaker,
            style: seg.style || deliveryStyle,
          },
        ],
      }));

      interaction = await withRetry(() =>
        audioAi.interactions.create({
          model: modelUsed,
          input: inputBlocks as never,
          response_format: { type: 'audio' } as never,
          generation_config: {
            speech_config: {
              speakers: [
                { speaker: 'Woman', voice: safeWomanVoice },
                { speaker: 'Man', voice: safeManVoice },
              ],
            },
          } as never,
          store: false,
        }),
      );
    } else {
      modelUsed = 'gemini-3.8-flash-lite-tts';
      const activeVoice = voiceMode === 'man' ? safeManVoice : safeWomanVoice;
      const combinedText = cleanSegments.map((s) => s.text).join('\n\n');

      interaction = await withRetry(() =>
        audioAi.interactions.create({
          model: modelUsed,
          input: [
            {
              type: 'text',
              text: combinedText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: deliveryStyle,
                },
              ],
            },
          ] as never,
          response_format: { type: 'audio' } as never,
          generation_config: {
            speech_config: [
              {
                language,
                voice: activeVoice,
              },
            ],
          } as never,
          store: false,
        }),
      );
    }

    let audioData = interaction.output_audio?.data;
    let audioMimeType = interaction.output_audio?.mime_type || 'audio/wav';

    if (!audioData && Array.isArray(interaction.steps)) {
      for (const step of interaction.steps) {
        if (step.type === 'model_output' && Array.isArray(step.content)) {
          const audioPart = step.content.find(
            (part): part is { type: 'audio'; data?: string; mime_type?: string } =>
              part.type === 'audio' && typeof (part as { data?: string }).data === 'string',
          );
          if (audioPart?.data) {
            audioData = audioPart.data;
            audioMimeType = audioPart.mime_type || 'audio/wav';
          }
        }
      }
    }

    if (!audioData) {
      res.status(502).json({ error: 'Speech synthesis completed without returning audio data.' });
      return;
    }

    const totalWords = cleanSegments.reduce(
      (sum, seg) => sum + seg.text.split(/\s+/).filter(Boolean).length,
      0,
    );
    const wavDuration = parseWavDurationSeconds(audioData);
    const durationEstimateSec = wavDuration ?? Math.max(1, Math.round((totalWords / 148) * 60));

    res.json({
      audioBase64: audioData,
      mimeType: audioMimeType,
      modelUsed,
      durationEstimateSec,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadence Studio server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
