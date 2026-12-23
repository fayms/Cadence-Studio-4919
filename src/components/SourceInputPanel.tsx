import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FileImage,
  FileText,
  FileType,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { InputTab, PdfAsset, VisualSlideAsset } from '../types/tts';
import {
  MAX_SLIDES_COUNT,
  cleanMarkdownForSpeech,
  countWords,
  estimateSpeechDurationSec,
  formatDuration,
  formatFileSize,
} from '../utils/ttsScript';

interface SourceInputPanelProps {
  inputTab: InputTab;
  onChangeInputTab: (tab: InputTab) => void;
  textContent: string;
  onChangeTextContent: (value: string) => void;
  pdfAsset: PdfAsset | null;
  onClearPdf: () => void;
  slides: VisualSlideAsset[];
  activeSlideId: string | null;
  onSelectSlide: (id: string) => void;
  onRemoveSlide: (id: string) => void;
  onMoveSlide: (id: string, direction: -1 | 1) => void;
  focusPrompt: string;
  onChangeFocusPrompt: (value: string) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onLoadSampleById: (sampleId: string) => void;
  uploadError: string | null;
}

function renderSafeMarkdownPreview(raw: string) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const elements: Array<{ type: 'h1' | 'h2' | 'h3' | 'li' | 'p' | 'quote'; text: string }> = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || /^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed)) continue;
    if (trimmed.startsWith('### ')) {
      elements.push({ type: 'h3', text: trimmed.slice(4) });
    } else if (trimmed.startsWith('## ')) {
      elements.push({ type: 'h2', text: trimmed.slice(3) });
    } else if (trimmed.startsWith('# ')) {
      elements.push({ type: 'h1', text: trimmed.slice(2) });
    } else if (trimmed.startsWith('> ')) {
      elements.push({ type: 'quote', text: trimmed.slice(2) });
    } else if (/^[-*+]\s+/.test(trimmed)) {
      elements.push({ type: 'li', text: trimmed.replace(/^[-*+]\s+/, '') });
    } else {
      elements.push({ type: 'p', text: trimmed });
    }
  }

  return elements;
}

export function SourceInputPanel({
  inputTab,
  onChangeInputTab,
  textContent,
  onChangeTextContent,
  pdfAsset,
  onClearPdf,
  slides,
  activeSlideId,
  onSelectSlide,
  onRemoveSlide,
  onMoveSlide,
  focusPrompt,
  onChangeFocusPrompt,
  onUploadFiles,
  onLoadSampleById,
  uploadError,
}: SourceInputPanelProps) {
  const [textViewMode, setTextViewMode] = useState<'edit' | 'preview'>('edit');
  const [isDragging, setIsDragging] = useState(false);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cleanedWords = countWords(cleanMarkdownForSpeech(textContent));
  const estDuration = estimateSpeechDurationSec(cleanedWords);
  const activeSlide = slides.find((s) => s.id === activeSlideId) ?? slides[0] ?? null;
  const activeSlideIndex = activeSlide ? slides.findIndex((s) => s.id === activeSlide.id) : -1;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const tabs: Array<{ id: InputTab; label: string; shortLabel: string; icon: typeof FileText }> = [
    { id: 'text', label: 'Text & Markdown', shortLabel: 'Text / MD', icon: FileText },
    { id: 'pdf', label: 'PDF Document', shortLabel: 'PDF', icon: FileType },
    { id: 'visual', label: 'Image & Slides', shortLabel: 'Slides', icon: FileImage },
  ];

  return (
    <section
      aria-label="Source Material"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex min-w-0 flex-col rounded-xl border bg-white transition-colors ${
        isDragging ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.markdown,.pdf,.png,.jpg,.jpeg,.webp,text/plain,text/markdown,application/pdf,image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label="Upload text, Markdown, PDF, or slide images"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Source Material</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Plain text, Markdown, PDF reports, or visual slides
          </p>
        </div>

        <button
          type="button"
          onClick={openFilePicker}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Upload file
        </button>
      </div>

      {/* Segmented Source Tabs */}
      <div className="border-b border-slate-200 px-5 py-3">
        <div
          role="tablist"
          aria-label="Input source format"
          className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = inputTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => onChangeInputTab(tab.id)}
                className={`inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors sm:gap-2 sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline truncate">{tab.label}</span>
                <span className="sm:hidden truncate">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {uploadError}
        </div>
      )}

      {/* Active Input Stage */}
      <div className="flex flex-1 flex-col p-5">
        {inputTab === 'text' && (
          <div className="flex flex-1 flex-col">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span className="font-mono tabular-nums">{cleanedWords} words</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Est. {formatDuration(estDuration)}</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex rounded-md bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setTextViewMode('edit')}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      textViewMode === 'edit'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextViewMode('preview')}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      textViewMode === 'preview'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Preview
                  </button>
                </div>

                {textContent.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeTextContent('')}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {textViewMode === 'edit' ? (
              <div className="flex flex-1 flex-col">
                <label htmlFor="source-script-input" className="sr-only">
                  Plain text or Markdown script
                </label>
                <textarea
                  id="source-script-input"
                  value={textContent}
                  onChange={(e) => onChangeTextContent(e.target.value)}
                  placeholder="Paste plain text, Markdown notes, or a dual-speaker script using Woman: and Man: labels. You can also drag and drop a .txt, .md, .pdf, or slide image here."
                  rows={13}
                  className="min-h-[300px] w-full flex-1 resize-y rounded-lg border border-slate-200 bg-slate-50/60 p-4 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                />
              </div>
            ) : (
              <div className="min-h-[300px] flex-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/50 p-5">
                {textContent.trim() ? (
                  <div className="space-y-3 text-sm leading-relaxed text-slate-700">
                    {renderSafeMarkdownPreview(textContent).map((item, idx) => {
                      if (item.type === 'h1') {
                        return (
                          <h3 key={idx} className="text-lg font-semibold text-slate-900">
                            {item.text}
                          </h3>
                        );
                      }
                      if (item.type === 'h2') {
                        return (
                          <h4 key={idx} className="pt-2 text-base font-semibold text-slate-900">
                            {item.text}
                          </h4>
                        );
                      }
                      if (item.type === 'h3') {
                        return (
                          <h5 key={idx} className="pt-1 text-sm font-semibold text-slate-800">
                            {item.text}
                          </h5>
                        );
                      }
                      if (item.type === 'quote') {
                        return (
                          <p key={idx} className="rounded-md bg-slate-100 px-3 py-2 text-slate-600 italic">
                            {item.text}
                          </p>
                        );
                      }
                      if (item.type === 'li') {
                        return (
                          <p key={idx} className="pl-4 text-slate-700">
                            • {item.text}
                          </p>
                        );
                      }
                      return <p key={idx}>{item.text}</p>;
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">Nothing to preview yet. Switch to Write to enter text or Markdown.</p>
                )}
              </div>
            )}

            {/* Quick text sample links */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3.5 text-xs">
              <span className="font-medium text-slate-500">Load sample:</span>
              <button
                type="button"
                onClick={() => onLoadSampleById('sample-markdown-brief')}
                className="font-medium text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap"
              >
                Markdown Brief
              </button>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => onLoadSampleById('sample-dual-script')}
                className="font-medium text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap"
              >
                Man &amp; Woman Dialogue
              </button>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => onLoadSampleById('sample-man-documentary')}
                className="font-medium text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap"
              >
                Documentary Narration
              </button>
            </div>
          </div>
        )}

        {inputTab === 'pdf' && (
          <div className="flex flex-1 flex-col">
            {!pdfAsset ? (
              <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
                <FileType className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  Drop a PDF report or slide deck here
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
                  Cadence Studio reads both document copy and visual figures—charts, tables, and presentation slides—up to 18 MB.
                </p>
                <button
                  type="button"
                  onClick={openFilePicker}
                  className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Select PDF file
                </button>
              </div>
            ) : (
              <div className="flex flex-1 flex-col space-y-4">
                <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{pdfAsset.name}</p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
                      PDF Document · {formatFileSize(pdfAsset.sizeBytes)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={openFilePicker}
                      className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={onClearPdf}
                      aria-label={`Remove ${pdfAsset.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  <iframe
                    src={pdfAsset.previewUrl}
                    title={`Preview of ${pdfAsset.name}`}
                    className="h-[260px] w-full bg-white"
                  />
                </div>
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="pdf-focus-input" className="block text-xs font-medium text-slate-700">
                Narration focus (optional)
              </label>
              <input
                id="pdf-focus-input"
                type="text"
                value={focusPrompt}
                onChange={(e) => onChangeFocusPrompt(e.target.value)}
                placeholder="e.g., Focus on financial charts on pages 2–4 and summarize key takeaways"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
          </div>
        )}

        {inputTab === 'visual' && (
          <div className="flex flex-1 flex-col">
            {slides.length === 0 ? (
              <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
                <FileImage className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  Upload slides, charts, or visual diagrams
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
                  Add up to {MAX_SLIDES_COUNT} PNG, JPG, or WebP images. Cadence Studio interprets charts, text hierarchy, and visual flow into a cohesive voiceover.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload slides
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadSampleById('sample-slide-deck')}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Load 2-slide sample deck
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col space-y-4">
                {/* Active Slide Stage */}
                {activeSlide && (
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    <div className="relative flex aspect-video max-h-[320px] w-full items-center justify-center bg-white">
                      {!brokenImageIds[activeSlide.id] ? (
                        <img
                          src={activeSlide.dataUrl}
                          alt={activeSlide.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImageIds((prev) => ({ ...prev, [activeSlide.id]: true }))
                          }
                          className="h-full w-full object-contain bg-white"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 p-6 text-center">
                          <FileImage className="h-8 w-8 text-slate-400" aria-hidden="true" />
                          <p className="mt-2 text-sm font-medium text-slate-700">{activeSlide.name}</p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5">
                      <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
                        <span className="font-mono font-medium whitespace-nowrap shrink-0 tabular-nums text-slate-900">
                          Slide {activeSlideIndex + 1} of {slides.length}
                        </span>
                        <span className="text-slate-300 shrink-0" aria-hidden="true">·</span>
                        <span className="truncate">{activeSlide.name}</span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={activeSlideIndex <= 0}
                          onClick={() => onMoveSlide(activeSlide.id, -1)}
                          aria-label={`Move ${activeSlide.name} earlier`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={activeSlideIndex >= slides.length - 1}
                          onClick={() => onMoveSlide(activeSlide.id, 1)}
                          aria-label={`Move ${activeSlide.name} later`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveSlide(activeSlide.id)}
                          aria-label={`Remove ${activeSlide.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-red-200 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Thumbnail Strip */}
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  {slides.map((slide, idx) => {
                    const isCurrent = activeSlide?.id === slide.id;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => onSelectSlide(slide.id)}
                        aria-label={`Select slide ${idx + 1}: ${slide.name}`}
                        className={`relative h-16 w-28 shrink-0 overflow-hidden rounded-md border bg-white transition-colors ${
                          isCurrent
                            ? 'border-blue-600 ring-2 ring-blue-600/20'
                            : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <img
                          src={slide.dataUrl}
                          alt={`Thumbnail ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-white">
                          0{idx + 1}
                        </span>
                      </button>
                    );
                  })}

                  {slides.length < MAX_SLIDES_COUNT && (
                    <button
                      type="button"
                      onClick={openFilePicker}
                      aria-label="Add another slide or image"
                      className="flex h-16 w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs font-medium text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-100"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add slide</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="visual-focus-input" className="block text-xs font-medium text-slate-700">
                Visual interpretation guidance (optional)
              </label>
              <input
                id="visual-focus-input"
                type="text"
                value={focusPrompt}
                onChange={(e) => onChangeFocusPrompt(e.target.value)}
                placeholder="e.g., Walk through the bar chart metrics first, then explain the architecture flow"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
