import { FilePenLine, Loader2, User, Users, Volume2 } from 'lucide-react';
import type {
  InputTab,
  InterpretationDepth,
  ProcessingMode,
  VoiceMode,
  VoiceProfile,
} from '../types/tts';
import {
  DELIVERY_PRESETS,
  SUPPORTED_LANGUAGES,
  getVoicesByGender,
} from '../utils/ttsScript';

interface VoiceDirectionPanelProps {
  inputTab: InputTab;
  voiceMode: VoiceMode;
  onChangeVoiceMode: (mode: VoiceMode) => void;
  womanVoice: VoiceProfile['id'];
  onChangeWomanVoice: (id: VoiceProfile['id']) => void;
  manVoice: VoiceProfile['id'];
  onChangeManVoice: (id: VoiceProfile['id']) => void;
  processingMode: ProcessingMode;
  onChangeProcessingMode: (mode: ProcessingMode) => void;
  deliveryPresetId: string;
  onSelectDeliveryPreset: (presetId: string) => void;
  customStyle: string;
  onChangeCustomStyle: (value: string) => void;
  depth: InterpretationDepth;
  onChangeDepth: (depth: InterpretationDepth) => void;
  language: string;
  onChangeLanguage: (lang: string) => void;
  isInterpreting: boolean;
  isSynthesizing: boolean;
  onDraftScript: () => void;
  onSynthesize: () => void;
  hasDraftSegments: boolean;
}

export function VoiceDirectionPanel({
  inputTab,
  voiceMode,
  onChangeVoiceMode,
  womanVoice,
  onChangeWomanVoice,
  manVoice,
  onChangeManVoice,
  processingMode,
  onChangeProcessingMode,
  deliveryPresetId,
  onSelectDeliveryPreset,
  customStyle,
  onChangeCustomStyle,
  depth,
  onChangeDepth,
  language,
  onChangeLanguage,
  isInterpreting,
  isSynthesizing,
  onDraftScript,
  onSynthesize,
  hasDraftSegments,
}: VoiceDirectionPanelProps) {
  const womanVoices = getVoicesByGender('woman');
  const manVoices = getVoicesByGender('man');
  const requiresInterpretation = inputTab === 'pdf' || inputTab === 'visual';
  const effectiveProcessingMode: ProcessingMode = requiresInterpretation
    ? 'interpret'
    : processingMode;

  const isBusy = isInterpreting || isSynthesizing;

  const voiceModes: Array<{ id: VoiceMode; label: string; icon: typeof User }> = [
    { id: 'woman', label: 'Woman', icon: User },
    { id: 'man', label: 'Man', icon: User },
    { id: 'dual', label: 'Man & Woman', icon: Users },
  ];

  return (
    <section
      aria-label="Voice Casting and Direction"
      className="rounded-xl border border-slate-200 bg-white"
    >
      <div className="border-b border-slate-200 px-5 py-3.5">
        <h2 className="text-base font-semibold text-slate-900">Voice Casting &amp; Direction</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Cast a single woman or man narrator, or direct a two-voice conversation
        </p>
      </div>

      <div className="space-y-4 p-5">
        {/* Voice Mode Segmented Control */}
        <div>
          <span className="block text-xs font-medium text-slate-700">Voiceover Cast</span>
          <div
            role="radiogroup"
            aria-label="Voiceover Cast"
            className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
          >
            {voiceModes.map((mode) => {
              const Icon = mode.icon;
              const isSelected = voiceMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onChangeVoiceMode(mode.id)}
                  className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Speaker Selectors */}
        <div className={`grid gap-3 ${voiceMode === 'dual' ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
          {(voiceMode === 'woman' || voiceMode === 'dual') && (
            <div>
              <label htmlFor="woman-voice-select" className="block text-xs font-medium text-slate-700">
                Woman Voice
              </label>
              <select
                id="woman-voice-select"
                value={womanVoice}
                onChange={(e) => onChangeWomanVoice(e.target.value as VoiceProfile['id'])}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              >
                {womanVoices.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.name} — {voice.role}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                {womanVoices.find((v) => v.id === womanVoice)?.timbre}
              </p>
            </div>
          )}

          {(voiceMode === 'man' || voiceMode === 'dual') && (
            <div>
              <label htmlFor="man-voice-select" className="block text-xs font-medium text-slate-700">
                Man Voice
              </label>
              <select
                id="man-voice-select"
                value={manVoice}
                onChange={(e) => onChangeManVoice(e.target.value as VoiceProfile['id'])}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              >
                {manVoices.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.name} — {voice.role}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                {manVoices.find((v) => v.id === manVoice)?.timbre}
              </p>
            </div>
          )}
        </div>

        {/* Script Handling + Language */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-medium text-slate-700">Script Preparation</span>
            <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onChangeProcessingMode('interpret')}
                className={`h-8 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  effectiveProcessingMode === 'interpret'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Interpret
              </button>
              <button
                type="button"
                disabled={requiresInterpretation}
                onClick={() => onChangeProcessingMode('verbatim')}
                className={`h-8 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  effectiveProcessingMode === 'verbatim'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Read Verbatim
              </button>
            </div>
            {requiresInterpretation && (
              <p className="mt-1 text-[11px] text-slate-500">
                PDFs and slides are automatically interpreted into natural speech.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="language-select" className="block text-xs font-medium text-slate-700">
              Spoken Language
            </label>
            <select
              id="language-select"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Delivery Style & Depth */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="delivery-preset-select" className="block text-xs font-medium text-slate-700">
              Delivery Style
            </label>
            <select
              id="delivery-preset-select"
              value={deliveryPresetId}
              onChange={(e) => onSelectDeliveryPreset(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            >
              {DELIVERY_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">Custom direction</option>
            </select>
          </div>

          <div>
            <label htmlFor="depth-select" className="block text-xs font-medium text-slate-700">
              Narration Depth
            </label>
            <select
              id="depth-select"
              disabled={effectiveProcessingMode === 'verbatim'}
              value={depth}
              onChange={(e) => onChangeDepth(e.target.value as InterpretationDepth)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            >
              <option value="concise">Concise Summary (~45s)</option>
              <option value="balanced">Balanced Walkthrough (~75s)</option>
              <option value="detailed">Detailed Deep Dive (~2 min)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="vocal-direction-input" className="block text-xs font-medium text-slate-700">
            Vocal direction notes
          </label>
          <textarea
            id="vocal-direction-input"
            rows={2}
            value={customStyle}
            onChange={(e) => onChangeCustomStyle(e.target.value)}
            placeholder="Describe pacing, warmth, or emphasis"
            className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm leading-snug text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          />
        </div>

        {/* Studio Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={onDraftScript}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 whitespace-nowrap transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {isInterpreting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Interpreting source...</span>
              </>
            ) : (
              <>
                <FilePenLine className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>{effectiveProcessingMode === 'interpret' ? 'Interpret & Draft' : 'Prepare Script'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onSynthesize}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {isSynthesizing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Synthesizing audio...</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>{hasDraftSegments ? 'Synthesize Script' : 'Generate Voiceover'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
