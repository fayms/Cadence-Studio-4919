import { useState } from 'react';
import { Check, Copy, Download, Plus, Trash2 } from 'lucide-react';
import type { ScriptSegment, SpeakerRole, VoiceMode } from '../types/tts';
import {
  countWords,
  estimateSpeechDurationSec,
  formatDuration,
  serializeScriptToMarkdown,
} from '../utils/ttsScript';
import { triggerFileDownload } from '../utils/fileHelpers';

interface ScriptEditorPanelProps {
  title: string;
  onChangeTitle: (value: string) => void;
  summary: string;
  sourceHighlights: string[];
  segments: ScriptSegment[];
  voiceMode: VoiceMode;
  onUpdateSegment: (id: string, patch: Partial<ScriptSegment>) => void;
  onAddSegment: () => void;
  onRemoveSegment: (id: string) => void;
  onClearScript: () => void;
  isInterpreting: boolean;
}

export function ScriptEditorPanel({
  title,
  onChangeTitle,
  summary,
  sourceHighlights,
  segments,
  voiceMode,
  onUpdateSegment,
  onAddSegment,
  onRemoveSegment,
  onClearScript,
  isInterpreting,
}: ScriptEditorPanelProps) {
  const [copied, setCopied] = useState(false);

  const totalWords = segments.reduce((sum, seg) => sum + countWords(seg.text), 0);
  const estDuration = estimateSpeechDurationSec(totalWords);

  const handleCopy = async () => {
    if (segments.length === 0) return;
    const text = segments.map((s) => `${s.speaker}: ${s.text}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleExportMd = () => {
    if (segments.length === 0) return;
    const md = serializeScriptToMarkdown(title, segments);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const slug = (title || 'voiceover-script').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    triggerFileDownload(blob, `${slug || 'voiceover-script'}.md`);
  };

  return (
    <section
      aria-label="Narration Script and Interpretation"
      className="flex flex-col rounded-xl border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Narration Script</h2>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono tabular-nums">{segments.length} lines</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{totalWords} words</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Est. {formatDuration(estDuration)}</span>
          </div>
        </div>

        {segments.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleExportMd}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export .md</span>
            </button>
            <button
              type="button"
              onClick={onClearScript}
              className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="p-5">
        {isInterpreting ? (
          <div className="space-y-4" aria-busy="true" aria-label="Interpreting source into narration script">
            <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
            <div className="space-y-3 pt-2">
              {[1, 2, 3].map((row) => (
                <div key={row} className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                  <div className="h-14 w-full animate-pulse rounded-lg bg-slate-100" />
                </div>
              ))}
            </div>
          </div>
        ) : segments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No narration script drafted yet</p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
              Click <span className="font-medium text-slate-700">Interpret &amp; Draft</span> to inspect and edit the spoken script from your text, PDF, or slides—or click{' '}
              <span className="font-medium text-slate-700">Generate Voiceover</span> to draft and synthesize in one pass.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Title & Visual Interpretation Summary */}
            <div className="space-y-2.5 border-b border-slate-100 pb-4">
              <div>
                <label htmlFor="script-title-input" className="sr-only">
                  Voiceover title
                </label>
                <input
                  id="script-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => onChangeTitle(e.target.value)}
                  className="w-full bg-transparent text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 rounded"
                  placeholder="Untitled Voiceover"
                />
              </div>

              {summary && (
                <p className="text-xs leading-relaxed text-slate-600">{summary}</p>
              )}

              {sourceHighlights.length > 0 && (
                <ul className="space-y-1 pt-1 text-xs text-slate-500">
                  {sourceHighlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        0{idx + 1}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Editable Dialogue Lines */}
            <div className="space-y-4">
              {segments.map((segment, idx) => {
                const isWoman = segment.speaker === 'Woman';
                return (
                  <div
                    key={segment.id}
                    className="space-y-2 border-b border-slate-100 pb-4 last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[11px] tabular-nums text-slate-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        {voiceMode === 'dual' ? (
                          <div className="inline-flex rounded-md bg-slate-100 p-0.5">
                            {(['Woman', 'Man'] as SpeakerRole[]).map((role) => (
                              <button
                                key={role}
                                type="button"
                                onClick={() => onUpdateSegment(segment.id, { speaker: role })}
                                className={`rounded px-2.5 py-0.5 text-xs font-medium transition-colors ${
                                  segment.speaker === role
                                    ? role === 'Woman'
                                      ? 'bg-white text-rose-800 shadow-xs'
                                      : 'bg-white text-blue-800 shadow-xs'
                                    : 'text-slate-500 hover:text-slate-900'
                                }`}
                              >
                                {role}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span
                            className={`text-xs font-semibold ${
                              isWoman ? 'text-rose-800' : 'text-blue-800'
                            }`}
                          >
                            {segment.speaker}
                          </span>
                        )}

                        {segment.visualCue && (
                          <span className="text-xs text-slate-400">
                            · {segment.visualCue}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveSegment(segment.id)}
                        aria-label={`Remove line ${idx + 1}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <label htmlFor={`segment-text-${segment.id}`} className="sr-only">
                      Line {idx + 1} spoken text for {segment.speaker}
                    </label>
                    <textarea
                      id={`segment-text-${segment.id}`}
                      value={segment.text}
                      onChange={(e) => onUpdateSegment(segment.id, { text: e.target.value })}
                      rows={Math.max(2, Math.min(5, Math.ceil(segment.text.length / 85)))}
                      className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                    />
                  </div>
                );
              })}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={onAddSegment}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add line
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
