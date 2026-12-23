import { ArrowUpRight, FileImage, FileText } from 'lucide-react';
import { STUDIO_SAMPLES, type StudioSample } from '../data/samples';

interface SamplesViewProps {
  onSelectSample: (sample: StudioSample) => void;
}

export function SamplesView({ onSelectSample }: SamplesViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Multimodal Samples</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Load a curated slide deck, structured Markdown brief, or dual-speaker script directly into the Studio to hear man, woman, and two-voice narration.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {STUDIO_SAMPLES.map((sample) => (
          <article
            key={sample.id}
            className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            {sample.slides && sample.slides.length > 0 ? (
              <div className="grid grid-cols-2 gap-px border-b border-slate-200 bg-slate-200">
                {sample.slides.map((slide) => (
                  <div key={slide.id} className="aspect-video bg-white">
                    <img
                      src={slide.url}
                      alt={slide.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-36 flex-col justify-between border-b border-slate-200 bg-slate-50/70 p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <span>{sample.categoryLabel}</span>
                </div>
                <p className="line-clamp-3 font-mono text-xs leading-relaxed text-slate-600">
                  {sample.textContent}
                </p>
              </div>
            )}

            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="text-xs font-medium text-slate-500">{sample.categoryLabel}</p>
                <h2 className="mt-1 text-base font-semibold text-slate-900">{sample.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {sample.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  {sample.inputTab === 'visual' ? (
                    <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {sample.recommendedProcessingMode === 'interpret'
                    ? 'Multimodal interpretation'
                    : 'Direct verbatim read'}
                </span>

                <button
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-slate-800"
                >
                  <span>Load in Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
