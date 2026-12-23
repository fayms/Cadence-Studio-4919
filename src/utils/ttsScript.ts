import type {
  DeliveryPreset,
  InputTab,
  ScriptSegment,
  SpeakerRole,
  VoiceMode,
  VoiceProfile,
} from '../types/tts';

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: 'Kore',
    name: 'Kore',
    gender: 'woman',
    role: 'Studio Narrator',
    timbre: 'Clear, poised, warm broadcast presence',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    gender: 'woman',
    role: 'Conversational Presenter',
    timbre: 'Bright, articulate, engaging explainer',
  },
  {
    id: 'Charon',
    name: 'Charon',
    gender: 'man',
    role: 'Documentary Voice',
    timbre: 'Deep, measured, executive authority',
  },
  {
    id: 'Puck',
    name: 'Puck',
    gender: 'man',
    role: 'Dynamic Host',
    timbre: 'Energetic, approachable, natural cadence',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    gender: 'man',
    role: 'Technical Analyst',
    timbre: 'Crisp, grounded, precise articulation',
  },
];

export const DELIVERY_PRESETS: DeliveryPreset[] = [
  {
    id: 'executive',
    label: 'Executive Briefing',
    instruction: 'Clear, confident, poised presentation voice with deliberate pauses on key metrics',
  },
  {
    id: 'explainer',
    label: 'Conversational Explainer',
    instruction: 'Warm, approachable, natural pacing like an engaging podcast host breaking down concepts',
  },
  {
    id: 'documentary',
    label: 'Documentary Narrator',
    instruction: 'Rich, unhurried, cinematic storytelling cadence with steady gravitas',
  },
  {
    id: 'lecture',
    label: 'Slide Walkthrough',
    instruction: 'Structured, attentive presenter guiding listeners smoothly through charts and diagrams',
  },
  {
    id: 'newsroom',
    label: 'Newsroom Anchor',
    instruction: 'Crisp, articulate, broadcast-ready news delivery with clean emphasis',
  },
];

export const SUPPORTED_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'id-ID', label: 'Indonesian' },
  { code: 'pt-BR', label: 'Portuguese (BR)' },
] as const;

export const MAX_PDF_BYTES = 18 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_SLIDES_COUNT = 6;

export function getVoicesByGender(gender: 'woman' | 'man'): VoiceProfile[] {
  return VOICE_PROFILES.filter((voice) => voice.gender === gender);
}

export function detectInputCategory(fileName: string, mimeType: string): InputTab | null {
  const lowerName = fileName.toLowerCase();
  const lowerMime = mimeType.toLowerCase();

  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    lowerMime.startsWith('image/') ||
    /\.(png|jpe?g|webp)$/i.test(lowerName)
  ) {
    return 'visual';
  }
  if (
    lowerMime.startsWith('text/') ||
    lowerMime === 'application/markdown' ||
    /\.(txt|md|markdown)$/i.test(lowerName)
  ) {
    return 'text';
  }
  return null;
}

/**
 * Strips Markdown formatting into clean, natural spoken prose while preserving
 * structural pauses between headings, lists, and paragraphs.
 */
export function cleanMarkdownForSpeech(raw: string): string {
  if (!raw.trim()) return '';

  let text = raw.replace(/\r\n/g, '\n');

  // Replace fenced code blocks with a brief spoken cue
  text = text.replace(/```[\s\S]*?```/g, '\n[Code example omitted from verbatim reading.]\n');

  // Remove HTML comments
  text = text.replace(/<!--[\s\S]*?-->/g, '');

  // Convert Markdown images ![alt](url) -> spoken alt text if meaningful
  text = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, (_, alt: string) =>
    alt.trim() ? `Image: ${alt.trim()}.` : '',
  );

  // Convert Markdown links [label](url) -> label
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // Convert Markdown headings into clean sentences ending with a period if needed
  text = text.replace(/^#{1,6}\s+(.+)$/gm, (_, heading: string) => {
    const clean = heading.trim();
    return /[.!?]$/.test(clean) ? `\n${clean}\n` : `\n${clean}.\n`;
  });

  // Remove horizontal rules
  text = text.replace(/^[-*_]{3,}\s*$/gm, '\n');

  // Clean blockquotes
  text = text.replace(/^>\s?/gm, '');

  // Convert bullet list markers into natural lines
  text = text.replace(/^\s*[-*+]\s+/gm, '');

  // Strip inline emphasis and code backticks
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/__([^_]+)__/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');
  text = text.replace(/_([^_]+)_/g, '$1');
  text = text.replace(/~~([^~]+)~~/g, '$1');
  text = text.replace(/`([^`]+)`/g, '$1');

  // Convert simple markdown table pipes into readable comma-separated phrases
  text = text
    .split('\n')
    .filter((line) => !/^\s*\|?[\s:-]+\|[\s|:-]*$/.test(line))
    .map((line) => {
      if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
        return line
          .trim()
          .slice(1, -1)
          .split('|')
          .map((cell) => cell.trim())
          .filter(Boolean)
          .join(', ');
      }
      return line;
    })
    .join('\n');

  // Collapse excess whitespace and blank lines
  text = text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
}

const SPEAKER_LINE_REGEX =
  /^\s*(woman|female|host\s*1|speaker\s*a|kore|zephyr|man|male|host\s*2|speaker\s*b|charon|puck|fenrir)\s*:\s*(.+)$/i;

function normalizeSpeakerPrefix(prefix: string): SpeakerRole {
  const normalized = prefix.trim().toLowerCase();
  if (
    normalized.startsWith('man') ||
    normalized.startsWith('male') ||
    normalized.includes('2') ||
    normalized.endsWith('b') ||
    normalized === 'charon' ||
    normalized === 'puck' ||
    normalized === 'fenrir'
  ) {
    return 'Man';
  }
  return 'Woman';
}

/**
 * Parses raw text or Markdown into speakable segments assigned to Woman / Man.
 * In dual mode, respects explicit "Woman:" / "Man:" prefixes or alternates paragraphs naturally.
 */
export function parseDialogueScript(
  rawText: string,
  voiceMode: VoiceMode,
  defaultStyle?: string,
): ScriptSegment[] {
  const cleaned = cleanMarkdownForSpeech(rawText);
  if (!cleaned) return [];

  const blocks = cleaned
    .split(/\n{2,}/)
    .flatMap((paragraph) => {
      const lines = paragraph.split('\n').map((l) => l.trim()).filter(Boolean);
      const hasExplicitSpeakers = lines.some((l) => SPEAKER_LINE_REGEX.test(l));
      return hasExplicitSpeakers ? lines : [lines.join(' ')];
    })
    .filter(Boolean);

  if (voiceMode !== 'dual') {
    const speaker: SpeakerRole = voiceMode === 'man' ? 'Man' : 'Woman';
    return blocks.map((block, index) => {
      const match = block.match(SPEAKER_LINE_REGEX);
      const spokenText = match ? match[2].trim() : block.trim();
      return {
        id: `seg-${index + 1}`,
        speaker,
        text: spokenText,
        style: defaultStyle,
      };
    });
  }

  let nextAlternate: SpeakerRole = 'Woman';
  return blocks.map((block, index) => {
    const match = block.match(SPEAKER_LINE_REGEX);
    if (match) {
      const speaker = normalizeSpeakerPrefix(match[1]);
      nextAlternate = speaker === 'Woman' ? 'Man' : 'Woman';
      return {
        id: `seg-${index + 1}`,
        speaker,
        text: match[2].trim(),
        style: defaultStyle,
      };
    }
    const speaker = nextAlternate;
    nextAlternate = nextAlternate === 'Woman' ? 'Man' : 'Woman';
    return {
      id: `seg-${index + 1}`,
      speaker,
      text: block.trim(),
      style: defaultStyle,
    };
  });
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function estimateSpeechDurationSec(wordCount: number, wordsPerMinute = 148): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.round((wordCount / wordsPerMinute) * 60));
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.round(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildVoiceSummaryLabel(
  voiceMode: VoiceMode,
  womanVoice: string,
  manVoice: string,
): string {
  if (voiceMode === 'woman') return `Woman · ${womanVoice}`;
  if (voiceMode === 'man') return `Man · ${manVoice}`;
  return `Dual · ${womanVoice} & ${manVoice}`;
}

export interface ValidationInput {
  inputTab: InputTab;
  textContent: string;
  hasPdf: boolean;
  slideCount: number;
  draftSegmentsCount: number;
}

export function validateSourceInput(input: ValidationInput): string | null {
  if (input.draftSegmentsCount > 0) return null;

  if (input.inputTab === 'text' && input.textContent.trim().length < 2) {
    return 'Enter plain text or Markdown (or load a sample) before generating a voiceover.';
  }
  if (input.inputTab === 'pdf' && !input.hasPdf) {
    return 'Upload a PDF document first so Cadence Studio can interpret and narrate it.';
  }
  if (input.inputTab === 'visual' && input.slideCount === 0) {
    return 'Upload at least one image or slide (or load the sample slide deck) to interpret.';
  }
  return null;
}

export function serializeScriptToMarkdown(title: string, segments: ScriptSegment[]): string {
  const lines = [`# ${title || 'Voiceover Script'}`, ''];
  for (const seg of segments) {
    if (seg.visualCue) {
      lines.push(`> Visual cue: ${seg.visualCue}`);
    }
    lines.push(`**${seg.speaker}:** ${seg.text}`);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}
