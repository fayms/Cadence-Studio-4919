import { Upload } from 'lucide-react';

export type ActivePage = 'studio' | 'takes' | 'samples';

interface TopBarProps {
  activePage: ActivePage;
  onSelectPage: (page: ActivePage) => void;
  takesCount: number;
  onTriggerUpload: () => void;
}

export function TopBar({
  activePage,
  onSelectPage,
  takesCount,
  onTriggerUpload,
}: TopBarProps) {
  const navItems: Array<{ id: ActivePage; label: string }> = [
    { id: 'studio', label: 'Studio' },
    { id: 'takes', label: takesCount > 0 ? `Takes (${takesCount})` : 'Takes' },
    { id: 'samples', label: 'Samples' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            onSelectPage('studio');
          }}
          className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          Cadence Studio
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="flex items-center gap-3.5 sm:gap-8">
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPage(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single action button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            aria-label="Upload source file"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 sm:h-10 sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Upload className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span className="hidden sm:inline">Upload Source</span>
          </button>
        </div>
      </div>
    </header>
  );
}
