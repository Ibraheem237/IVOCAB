import React from 'react';
import { AppView } from '../types/vocab';

interface HeaderProps {
  currentView: AppView;
  hasActiveDeck: boolean;
  onNavigate: (view: AppView) => void;
  onCreateNew: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  hasActiveDeck,
  onNavigate,
  onCreateNew,
}) => {
  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      active
        ? 'text-[#111827] border-[#1D4ED8]'
        : 'text-[#4B5563] border-transparent hover:text-[#111827] hover:border-[#CBD5E1]'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E6EC]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('library')}
          className="font-display text-xl font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
        >
          IVOCAB
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Primary" className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className={navLinkClass(currentView === 'library')}
          >
            Library
          </button>
          {hasActiveDeck && (
            <button
              type="button"
              onClick={() => onNavigate('deck')}
              className={navLinkClass(currentView === 'deck')}
            >
              Study
            </button>
          )}
          <button
            type="button"
            onClick={onCreateNew}
            className={navLinkClass(currentView === 'editor')}
          >
            Create Set
          </button>
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className={navLinkClass(currentView === 'import')}
          >
            Import
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onCreateNew}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1D4ED8]"
          >
            New Set
          </button>
        </div>
      </div>
    </header>
  );
};
