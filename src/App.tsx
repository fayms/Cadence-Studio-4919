/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { TopBar, type ActivePage } from './components/TopBar';
import { SourceInputPanel } from './components/SourceInputPanel';
import { VoiceDirectionPanel } from './components/VoiceDirectionPanel';
import { ScriptEditorPanel } from './components/ScriptEditorPanel';
import { AudioMasterPlayer } from './components/AudioMasterPlayer';
import { TakesView } from './components/TakesView';
import { SamplesView } from './components/SamplesView';
import { SAMPLE_SLIDES, STUDIO_SAMPLES, type StudioSample } from './data/samples';
import type {
  AudioTake,
  InputTab,
  InterpretationDepth,
  InterpretResponse,
  PdfAsset,
  ProcessingMode,
  ScriptSegment,
  SynthesizeResponse,
  VisualSlideAsset,
  VoiceMode,
  VoiceProfile,
} from './types/tts';
import {
  DELIVERY_PRESETS,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  MAX_SLIDES_COUNT,
  buildVoiceSummaryLabel,
  countWords,
  detectInputCategory,
  parseDialogueScript,
  validateSourceInput,
} from './utils/ttsScript';
import {
  base64ToBlobUrl,
  fetchUrlAsBase64,
  readFileAsDataUrl,
  readFileAsText,
  stripDataUrlPrefix,
} from './utils/fileHelpers';

const TAKES_STORAGE_KEY = 'cadence_studio_takes_v1';

function loadSavedTakes(): AudioTake[] {
  try {
    const raw = localStorage.getItem(TAKES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AudioTake[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      // Blob URLs do not survive reloads; keep script and metadata intact
      audioUrl: undefined,
    }));
  } catch {
    return [];
  }
}

function createInitialSampleSlides(): VisualSlideAsset[] {
  return [
    {
      id: 'sample-slide-1',
      name: 'Q4 Renewable Grid Storage Growth.jpg',
      mimeType: 'image/jpeg',
      dataUrl: SAMPLE_SLIDES.quarterlyGrowth,
      sizeBytes: 245000,
      isSample: true,
      sampleUrl: SAMPLE_SLIDES.quarterlyGrowth,
    },
    {
      id: 'sample-slide-2',
      name: 'Multimodal Audio Pipeline.jpg',
      mimeType: 'image/jpeg',
      dataUrl: SAMPLE_SLIDES.architectureFlow,
      sizeBytes: 198000,
      isSample: true,
      sampleUrl: SAMPLE_SLIDES.architectureFlow,
    },
  ];
}

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('studio');
  const globalUploadRef = useRef<HTMLInputElement>(null);

  // Source input states
  const [inputTab, setInputTab] = useState<InputTab>('text');
  const [textContent, setTextContent] = useState<string>(
    STUDIO_SAMPLES[1].textContent ?? '',
  );
  const [pdfAsset, setPdfAsset] = useState<PdfAsset | null>(null);
  const [slides, setSlides] = useState<VisualSlideAsset[]>(() => createInitialSampleSlides());
  const [activeSlideId, setActiveSlideId] = useState<string | null>('sample-slide-1');
  const [focusPrompt, setFocusPrompt] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Voice & direction states
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('dual');
  const [womanVoice, setWomanVoice] = useState<VoiceProfile['id']>('Kore');
  const [manVoice, setManVoice] = useState<VoiceProfile['id']>('Charon');
  const [processingMode, setProcessingMode] = useState<ProcessingMode>('interpret');
  const [deliveryPresetId, setDeliveryPresetId] = useState<string>('executive');
  const [customStyle, setCustomStyle] = useState<string>(DELIVERY_PRESETS[0].instruction);
  const [depth, setDepth] = useState<InterpretationDepth>('balanced');
  const [language, setLanguage] = useState<string>('en-US');

  // Draft script state
  const [scriptTitle, setScriptTitle] = useState<string>('');
  const [scriptSummary, setScriptSummary] = useState<string>('');
  const [sourceHighlights, setSourceHighlights] = useState<string[]>([]);
  const [draftSegments, setDraftSegments] = useState<ScriptSegment[]>([]);

  // Generation & playback states
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [takes, setTakes] = useState<AudioTake[]>(() => loadSavedTakes());
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const activeTake = takes.find((t) => t.id === activeTakeId) ?? null;

  // Persist take history metadata (without transient blob URLs) to localStorage
  useEffect(() => {
    try {
      const serializable = takes.slice(0, 20).map(({ audioUrl: _omit, ...rest }) => rest);
      localStorage.setItem(TAKES_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore quota errors
    }
  }, [takes]);

  // Synchronize speaker labels when switching between single-voice modes
  const handleVoiceModeChange = (nextMode: VoiceMode) => {
    setVoiceMode(nextMode);
    if (draftSegments.length > 0 && nextMode !== 'dual') {
      const forcedSpeaker = nextMode === 'man' ? 'Man' : 'Woman';
      setDraftSegments((prev) =>
        prev.map((seg) => ({
          ...seg,
          speaker: forcedSpeaker,
        })),
      );
    }
  };

  const handleSelectDeliveryPreset = (presetId: string) => {
    setDeliveryPresetId(presetId);
    const preset = DELIVERY_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setCustomStyle(preset.instruction);
    }
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    setUploadError(null);
    setActionError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const firstCategory = detectInputCategory(files[0].name, files[0].type);
    if (!firstCategory) {
      setUploadError(
        `Unsupported file format "${files[0].name}". Upload .txt, .md, .pdf, .png, .jpg, or .webp files.`,
      );
      return;
    }

    try {
      if (firstCategory === 'text') {
        const text = await readFileAsText(files[0]);
        setInputTab('text');
        setTextContent(text);
        setDraftSegments([]);
        setScriptTitle(files[0].name.replace(/\.(txt|md|markdown)$/i, ''));
        setScriptSummary('');
        setSourceHighlights([]);
        return;
      }

      if (firstCategory === 'pdf') {
        const pdfFile = files[0];
        if (pdfFile.size > MAX_PDF_BYTES) {
          setUploadError('PDF exceeds the 18 MB studio limit. Please upload a smaller PDF.');
          return;
        }
        const dataUrl = await readFileAsDataUrl(pdfFile);
        if (pdfAsset?.previewUrl) {
          URL.revokeObjectURL(pdfAsset.previewUrl);
        }
        const previewUrl = URL.createObjectURL(pdfFile);
        setPdfAsset({
          name: pdfFile.name,
          mimeType: 'application/pdf',
          base64Data: stripDataUrlPrefix(dataUrl),
          sizeBytes: pdfFile.size,
          previewUrl,
        });
        setInputTab('pdf');
        setDraftSegments([]);
        setScriptTitle(pdfFile.name.replace(/\.pdf$/i, ''));
        setScriptSummary('');
        setSourceHighlights([]);
        return;
      }

      if (firstCategory === 'visual') {
        const imageFiles = files.filter((f) => detectInputCategory(f.name, f.type) === 'visual');
        const nextSlides: VisualSlideAsset[] = [];

        for (const imgFile of imageFiles) {
          if (imgFile.size > MAX_IMAGE_BYTES) {
            setUploadError(`"${imgFile.name}" exceeds the 8 MB per-slide limit.`);
            continue;
          }
          const dataUrl = await readFileAsDataUrl(imgFile);
          nextSlides.push({
            id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: imgFile.name,
            mimeType: imgFile.type || 'image/png',
            dataUrl,
            sizeBytes: imgFile.size,
          });
        }

        if (nextSlides.length > 0) {
          setSlides((prev) => {
            // If only sample slides are present, replace them cleanly when user uploads their own
            const base = prev.every((s) => s.isSample) ? [] : prev;
            const merged = [...base, ...nextSlides].slice(0, MAX_SLIDES_COUNT);
            return merged;
          });
          setActiveSlideId(nextSlides[0].id);
          setInputTab('visual');
          setDraftSegments([]);
          setScriptSummary('');
          setSourceHighlights([]);
        }
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load uploaded file.');
    }
  };

  const handleLoadSample = (sample: StudioSample) => {
    setActionError(null);
    setUploadError(null);
    setInputTab(sample.inputTab);
    setVoiceMode(sample.recommendedVoiceMode);
    setProcessingMode(sample.recommendedProcessingMode);
    handleSelectDeliveryPreset(sample.deliveryPresetId);
    setFocusPrompt(sample.focusPrompt ?? '');
    setScriptTitle(sample.title);
    setScriptSummary('');
    setSourceHighlights([]);
    setDraftSegments([]);

    if (sample.inputTab === 'text' && sample.textContent) {
      setTextContent(sample.textContent);
    }
    if (sample.inputTab === 'visual' && sample.slides) {
      const loadedSlides: VisualSlideAsset[] = sample.slides.map((s) => ({
        id: s.id,
        name: s.name,
        mimeType: s.mimeType,
        dataUrl: s.url,
        sizeBytes: 220000,
        isSample: true,
        sampleUrl: s.url,
      }));
      setSlides(loadedSlides);
      setActiveSlideId(loadedSlides[0]?.id ?? null);
    }

    setActivePage('studio');
  };

  const handleLoadSampleById = (sampleId: string) => {
    const sample = STUDIO_SAMPLES.find((s) => s.id === sampleId);
    if (sample) handleLoadSample(sample);
  };

  const handleMoveSlide = (id: string, direction: -1 | 1) => {
    setSlides((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleRemoveSlide = (id: string) => {
    setSlides((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeSlideId === id) {
        setActiveSlideId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const runInterpretation = async (): Promise<{
    title: string;
    summary: string;
    segments: ScriptSegment[];
  } | null> => {
    const validationErr = validateSourceInput({
      inputTab,
      textContent,
      hasPdf: Boolean(pdfAsset),
      slideCount: slides.length,
      draftSegmentsCount: 0,
    });
    if (validationErr) {
      setActionError(validationErr);
      return null;
    }

    const requiresInterpretation = inputTab === 'pdf' || inputTab === 'visual';
    const effectiveMode: ProcessingMode = requiresInterpretation ? 'interpret' : processingMode;

    // Fast client-side verbatim parsing for plain text / Markdown when Read Verbatim is active
    if (effectiveMode === 'verbatim' && inputTab === 'text') {
      const parsedSegments = parseDialogueScript(textContent, voiceMode, customStyle);
      if (parsedSegments.length === 0) {
        setActionError('No speakable text found. Enter plain text or Markdown to prepare a script.');
        return null;
      }
      const inferredTitle =
        scriptTitle.trim() ||
        textContent
          .split('\n')
          .map((l) => l.replace(/^#+\s*/, '').trim())
          .find(Boolean)
          ?.slice(0, 64) ||
        'Direct Voiceover Script';

      setScriptTitle(inferredTitle);
      setScriptSummary('Prepared directly from source text with Markdown syntax cleaned for speech.');
      setSourceHighlights([]);
      setDraftSegments(parsedSegments);
      return {
        title: inferredTitle,
        summary: 'Prepared directly from source text.',
        segments: parsedSegments,
      };
    }

    setIsInterpreting(true);
    setActionError(null);

    try {
      let encodedSlides: Array<{ name: string; mimeType: string; base64Data: string }> = [];
      if (inputTab === 'visual') {
        encodedSlides = await Promise.all(
          slides.map(async (slide) => {
            if (slide.sampleUrl && !slide.dataUrl.startsWith('data:')) {
              const fetched = await fetchUrlAsBase64(slide.sampleUrl);
              return {
                name: slide.name,
                mimeType: fetched.mimeType,
                base64Data: fetched.base64,
              };
            }
            return {
              name: slide.name,
              mimeType: slide.mimeType,
              base64Data: stripDataUrlPrefix(slide.dataUrl),
            };
          }),
        );
      }

      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: inputTab,
          textContent: inputTab === 'text' ? textContent : undefined,
          pdfBase64: inputTab === 'pdf' ? pdfAsset?.base64Data : undefined,
          pdfName: inputTab === 'pdf' ? pdfAsset?.name : undefined,
          slides: inputTab === 'visual' ? encodedSlides : undefined,
          voiceMode,
          deliveryStyle: customStyle,
          depth,
          language,
          focusPrompt,
        }),
      });

      const payload = (await response.json()) as InterpretResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `Interpretation failed (${response.status}).`);
      }

      setScriptTitle(payload.title);
      setScriptSummary(payload.summary);
      setSourceHighlights(payload.sourceHighlights ?? []);
      setDraftSegments(payload.segments);

      return {
        title: payload.title,
        summary: payload.summary,
        segments: payload.segments,
      };
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not interpret source.');
      return null;
    } finally {
      setIsInterpreting(false);
    }
  };

  const handleSynthesize = async () => {
    setActionError(null);
    if (activePage !== 'studio') {
      setActivePage('studio');
    }

    let segmentsToSpeak = draftSegments.filter((s) => s.text.trim().length > 0);
    let currentTitle = scriptTitle;
    let currentSummary = scriptSummary;

    if (segmentsToSpeak.length === 0) {
      const drafted = await runInterpretation();
      if (!drafted) return;
      segmentsToSpeak = drafted.segments;
      currentTitle = drafted.title;
      currentSummary = drafted.summary;
    }

    setIsSynthesizing(true);
    try {
      const response = await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceMode,
          womanVoice,
          manVoice,
          deliveryStyle: customStyle,
          language,
          segments: segmentsToSpeak,
        }),
      });

      const payload = (await response.json()) as SynthesizeResponse & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `Speech synthesis failed (${response.status}).`);
      }

      const audioUrl = base64ToBlobUrl(payload.audioBase64, payload.mimeType || 'audio/wav');
      const totalWords = segmentsToSpeak.reduce((sum, seg) => sum + countWords(seg.text), 0);

      const newTake: AudioTake = {
        id: `take-${Date.now()}`,
        title: currentTitle.trim() || 'Voiceover Master',
        createdAt: new Date().toISOString(),
        inputType: inputTab,
        voiceMode,
        voiceLabel: buildVoiceSummaryLabel(voiceMode, womanVoice, manVoice),
        deliveryStyle: customStyle,
        language,
        durationSec: payload.durationEstimateSec,
        wordCount: totalWords,
        segments: segmentsToSpeak,
        summary: currentSummary,
        audioUrl,
        mimeType: payload.mimeType || 'audio/wav',
        modelUsed: payload.modelUsed,
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Speech synthesis failed.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleUpdateSegment = (id: string, patch: Partial<ScriptSegment>) => {
    setDraftSegments((prev) =>
      prev.map((seg) => (seg.id === id ? { ...seg, ...patch } : seg)),
    );
  };

  const handleAddSegment = () => {
    const lastSpeaker = draftSegments[draftSegments.length - 1]?.speaker;
    const nextSpeaker =
      voiceMode === 'man'
        ? 'Man'
        : voiceMode === 'woman'
          ? 'Woman'
          : lastSpeaker === 'Woman'
            ? 'Man'
            : 'Woman';
    setDraftSegments((prev) => [
      ...prev,
      {
        id: `seg-${Date.now()}`,
        speaker: nextSpeaker,
        text: '',
        style: customStyle,
      },
    ]);
  };

  const handleRemoveSegment = (id: string) => {
    setDraftSegments((prev) => prev.filter((seg) => seg.id !== id));
  };

  const handleClearScript = () => {
    setDraftSegments([]);
    setScriptSummary('');
    setSourceHighlights([]);
  };

  const handleLoadTakeIntoStudio = (take: AudioTake) => {
    setVoiceMode(take.voiceMode);
    setScriptTitle(take.title);
    setScriptSummary(take.summary ?? '');
    setSourceHighlights([]);
    setDraftSegments(take.segments);
    setLanguage(take.language);
    setCustomStyle(take.deliveryStyle);
    setActiveTakeId(take.id);
    setActivePage('studio');
  };

  const handleDeleteTake = (id: string) => {
    setTakes((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target?.audioUrl) {
        URL.revokeObjectURL(target.audioUrl);
      }
      return prev.filter((t) => t.id !== id);
    });
    if (activeTakeId === id) {
      setActiveTakeId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
      <input
        ref={globalUploadRef}
        type="file"
        multiple
        accept=".txt,.md,.markdown,.pdf,.png,.jpg,.jpeg,.webp,text/plain,text/markdown,application/pdf,image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label="Global source file upload"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleUploadFiles(e.target.files);
            setActivePage('studio');
            e.target.value = '';
          }
        }}
      />

      <TopBar
        activePage={activePage}
        onSelectPage={setActivePage}
        takesCount={takes.length}
        onTriggerUpload={() => globalUploadRef.current?.click()}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {actionError && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Dismiss error"
              className="rounded p-1 text-red-600 hover:bg-red-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activePage === 'studio' && (
          <div className="space-y-6">
            {/* Editorial Studio Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
                  Multimodal Voiceover Studio
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Turn plain text, Markdown, PDFs, and visual slides into natural woman, man, or dual-host narration.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>Plain Text</span>
                <span aria-hidden="true">·</span>
                <span>Markdown</span>
                <span aria-hidden="true">·</span>
                <span>PDF</span>
                <span aria-hidden="true">·</span>
                <span>Images &amp; Slides</span>
              </div>
            </div>

            {/* Balanced Two-Column Studio Grid */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
              <div className="min-w-0 space-y-6 lg:col-span-7">
                <SourceInputPanel
                  inputTab={inputTab}
                  onChangeInputTab={(tab) => {
                    setInputTab(tab);
                    setActionError(null);
                  }}
                  textContent={textContent}
                  onChangeTextContent={setTextContent}
                  pdfAsset={pdfAsset}
                  onClearPdf={() => {
                    if (pdfAsset?.previewUrl) URL.revokeObjectURL(pdfAsset.previewUrl);
                    setPdfAsset(null);
                  }}
                  slides={slides}
                  activeSlideId={activeSlideId}
                  onSelectSlide={setActiveSlideId}
                  onRemoveSlide={handleRemoveSlide}
                  onMoveSlide={handleMoveSlide}
                  focusPrompt={focusPrompt}
                  onChangeFocusPrompt={setFocusPrompt}
                  onUploadFiles={(files) => void handleUploadFiles(files)}
                  onLoadSampleById={handleLoadSampleById}
                  uploadError={uploadError}
                />

                <ScriptEditorPanel
                  title={scriptTitle}
                  onChangeTitle={setScriptTitle}
                  summary={scriptSummary}
                  sourceHighlights={sourceHighlights}
                  segments={draftSegments}
                  voiceMode={voiceMode}
                  onUpdateSegment={handleUpdateSegment}
                  onAddSegment={handleAddSegment}
                  onRemoveSegment={handleRemoveSegment}
                  onClearScript={handleClearScript}
                  isInterpreting={isInterpreting}
                />
              </div>

              <div className="min-w-0 space-y-6 lg:col-span-5 lg:sticky lg:top-24">
                <VoiceDirectionPanel
                  inputTab={inputTab}
                  voiceMode={voiceMode}
                  onChangeVoiceMode={handleVoiceModeChange}
                  womanVoice={womanVoice}
                  onChangeWomanVoice={setWomanVoice}
                  manVoice={manVoice}
                  onChangeManVoice={setManVoice}
                  processingMode={processingMode}
                  onChangeProcessingMode={setProcessingMode}
                  deliveryPresetId={deliveryPresetId}
                  onSelectDeliveryPreset={handleSelectDeliveryPreset}
                  customStyle={customStyle}
                  onChangeCustomStyle={setCustomStyle}
                  depth={depth}
                  onChangeDepth={setDepth}
                  language={language}
                  onChangeLanguage={setLanguage}
                  isInterpreting={isInterpreting}
                  isSynthesizing={isSynthesizing}
                  onDraftScript={() => void runInterpretation()}
                  onSynthesize={() => void handleSynthesize()}
                  hasDraftSegments={draftSegments.length > 0}
                />

                <AudioMasterPlayer
                  take={activeTake}
                  isSynthesizing={isSynthesizing}
                />
              </div>
            </div>
          </div>
        )}

        {activePage === 'takes' && (
          <TakesView
            takes={takes}
            activeTakeId={activeTakeId}
            onSelectTake={(take) => setActiveTakeId(take.id)}
            onLoadScriptIntoStudio={handleLoadTakeIntoStudio}
            onDeleteTake={handleDeleteTake}
            onGoToStudio={() => setActivePage('studio')}
          />
        )}

        {activePage === 'samples' && (
          <SamplesView onSelectSample={handleLoadSample} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>Cadence Studio</span>
          <span>24 kHz Studio WAV Export · Single &amp; Dual-Speaker Narration</span>
        </div>
      </footer>
    </div>
  );
}
