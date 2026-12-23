import { useState } from 'react';
import { Download, Play, RotateCcw, Trash2 } from 'lucide-react';
import type { AudioTake, VoiceMode } from '../types/tts';
import { formatDuration, serializeScriptToMarkdown } from '../utils/ttsScript';
import { triggerFileDownload } from '../utils/fileHelpers';

interface TakesViewProps {
  takes: AudioTake[];
  activeTakeId: string | null;
  onSelectTake: (take: AudioTake) => void;
  onLoadScriptIntoStudio: (take: AudioTake) => void;
  onDeleteTake: (id: string) => void;
  onGoToStudio: () => void;
}

export function TakesView({
  takes,
  activeTakeId,
  onSelectTake,
  onLoadScriptIntoStudio,
  onDeleteTake,
  onGoToStudio,
}: TakesViewProps) {
  const [filter, setFilter] = useState<'all' | VoiceMode>('all');

  const filtered = takes.filter((t) => (filter === 'all' ? true : t.voiceMode === filter));

  const filterTabs: Array<{ id: 'all' | VoiceMode; label: string }> = [
    { id: 'all', label: 'All Takes' },
    { id: 'woman', label: 'Woman' },
    { id: 'man', label: 'Man' },
    { id: 'dual', label: 'Man & Woman' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recorded Takes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Compare woman, man, and dual-speaker voiceover takes generated in your workspace.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            {takes.length === 0 ? 'No voiceover takes yet' : 'No takes match this voice filter'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            {takes.length === 0
              ? 'Generate your first voiceover from plain text, Markdown, a PDF report, or visual slides to build your take library.'
              : 'Switch the filter above or generate a new take with this voice cast.'}
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-5 inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            Open Studio
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-200">
            {filtered.map((take) => {
              const isSelected = take.id === activeTakeId;
              const createdDate = new Date(take.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <article
                  key={take.id}
                  className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors ${
                    isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="truncate text-sm font-semibold text-slate-900">{take.title}</h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{take.voiceLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDuration(take.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{take.wordCount} words</span>
                      <span aria-hidden="true">·</span>
                      <span>{createdDate}</span>
                      {!take.audioUrl && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700">Script saved (re-synthesize audio)</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {take.audioUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTake(take);
                          onGoToStudio();
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Play in Studio
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onLoadScriptIntoStudio(take)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Load Script
                    </button>

                    {take.audioUrl ? (
                      <button
                        type="button"
                        onClick={() => {
                          const slug = take.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                          triggerFileDownload(take.audioUrl!, `${slug || 'take'}.wav`);
                        }}
                        aria-label={`Download WAV for ${take.title}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        WAV
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const md = serializeScriptToMarkdown(take.title, take.segments);
                          const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
                          const slug = take.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                          triggerFileDownload(blob, `${slug || 'script'}.md`);
                        }}
                        aria-label={`Download Markdown script for ${take.title}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Script .md
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteTake(take.id)}
                      aria-label={`Delete take ${take.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
