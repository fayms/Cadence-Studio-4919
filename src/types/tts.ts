export type VoiceGender = 'woman' | 'man';
export type VoiceMode = 'woman' | 'man' | 'dual';
export type InputTab = 'text' | 'pdf' | 'visual';
export type ProcessingMode = 'interpret' | 'verbatim';
export type InterpretationDepth = 'concise' | 'balanced' | 'detailed';
export type SpeakerRole = 'Woman' | 'Man';

export interface VoiceProfile {
  id: 'Kore' | 'Zephyr' | 'Charon' | 'Puck' | 'Fenrir';
  name: string;
  gender: VoiceGender;
  role: string;
  timbre: string;
}

export interface ScriptSegment {
  id: string;
  speaker: SpeakerRole;
  text: string;
  style?: string;
  visualCue?: string;
}

export interface VisualSlideAsset {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
  isSample?: boolean;
  sampleUrl?: string;
}

export interface PdfAsset {
  name: string;
  mimeType: 'application/pdf';
  base64Data: string;
  sizeBytes: number;
  previewUrl: string;
}

export interface InterpretResponse {
  title: string;
  summary: string;
  segments: ScriptSegment[];
  sourceHighlights: string[];
}

export interface SynthesizeResponse {
  audioBase64: string;
  mimeType: string;
  modelUsed: string;
  durationEstimateSec: number;
}

export interface AudioTake {
  id: string;
  title: string;
  createdAt: string;
  inputType: InputTab;
  voiceMode: VoiceMode;
  voiceLabel: string;
  deliveryStyle: string;
  language: string;
  durationSec: number;
  wordCount: number;
  segments: ScriptSegment[];
  summary?: string;
  audioUrl?: string;
  mimeType?: string;
  modelUsed?: string;
}

export interface DeliveryPreset {
  id: string;
  label: string;
  instruction: string;
}
