import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookOpenText,
  ClipboardCheck,
  Grid2x2,
  Layers,
  Pencil,
  RotateCcw,
  Share2,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import { SavedStory, StudyMode, StudySet } from '../types/vocab';
import { formatRelativeDate, speakText } from '../utils/storage';
import { FlashcardsMode } from './modes/FlashcardsMode';
import { LearnMode } from './modes/LearnMode';
import { MatchMode } from './modes/MatchMode';
import { StoryMode } from './modes/StoryMode';
import { TestMode } from './modes/TestMode';

interface DeckWorkspaceProps {
  set: StudySet;
  activeMode: StudyMode;
  onChangeMode: (mode: StudyMode) => void;
  onBackToLibrary: () => void;
  onEditSet: () => void;
  onShareSet: () => void;
  onDeleteSet: () => void;
  onToggleStar: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onUpdateCardProgress: (cardId: string, known: boolean) => void;
  onResetSetProgress: () => void;
  onRecordMatchTime: (seconds: number) => void;
  onSaveStory: (story: SavedStory) => void;
  onDeleteStory: (storyId: string) => void;
}

const TERMS_PAGE_SIZE = 50;

export const DeckWorkspace: React.FC<DeckWorkspaceProps> = ({
  set,
  activeMode,
  onChangeMode,
  onBackToLibrary,
  onEditSet,
  onShareSet,
  onDeleteSet,
  onToggleStar,
  onDeleteCard,
  onUpdateCardProgress,
  onResetSetProgress,
  onRecordMatchTime,
  onSaveStory,
  onDeleteStory,
}) => {
  const [termFilter, setTermFilter] = useState<'all' | 'starred' | 'learning'>('all');
  const [termSearch, setTermSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(TERMS_PAGE_SIZE);
  const [confirmDeleteSet, setConfirmDeleteSet] = useState(false);

  const masteredCount = useMemo(
    () => set.cards.filter((c) => c.status === 'mastered').length,
    [set.cards]
  );

  const filteredTerms = useMemo(() => {
    const q = termSearch.trim().toLowerCase();
    return set.cards.filter((c) => {
      if (termFilter === 'starred' && !c.starred) return false;
      if (termFilter === 'learning' && c.status === 'mastered') return false;
      if (!q) return true;
      return (
        c.term.toLowerCase().includes(q) ||
        c.definition.toLowerCase().includes(q) ||
        (c.example?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [set.cards, termFilter, termSearch]);

  const visibleTerms = filteredTerms.slice(0, visibleLimit);

  const modes: Array<{ id: StudyMode; label: string; icon: React.ReactNode }> = [
    { id: 'flashcards', label: 'Flashcards', icon: <Layers className="w-4 h-4" /> },
    { id: 'learn', label: 'Learn', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'test', label: 'Test', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'match', label: 'Match', icon: <Grid2x2 className="w-4 h-4" /> },
    { id: 'story', label: 'Story', icon: <BookOpenText className="w-4 h-4" /> },
  ];

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-9">
      {/* Deck Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
        <div>
          <button
            type="button"
            onClick={onBackToLibrary}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] mb-3 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Study Sets
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827]">
            {set.title}
          </h1>
          {set.description && (
            <p className="text-sm text-[#4B5563] mt-1.5 max-w-2xl">{set.description}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#6B7280] tabular-nums">
            <span>{set.cards.length} terms</span>
            <span aria-hidden="true">·</span>
            <span>{masteredCount} mastered</span>
            <span aria-hidden="true">·</span>
            <span>Updated {formatRelativeDate(set.updatedAt)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {confirmDeleteSet ? (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs">
              <span className="text-[#991B1B] font-medium">Delete this set?</span>
              <button
                type="button"
                onClick={() => setConfirmDeleteSet(false)}
                className="px-2 py-1 text-[#4B5563] hover:text-[#111827] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDeleteSet}
                className="px-2.5 py-1 bg-[#DC2626] text-white font-semibold rounded-md hover:bg-[#B91C1C]"
              >
                Delete
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onEditSet}
                className="px-3.5 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                Edit Set
              </button>
              <button
                type="button"
                onClick={onShareSet}
                className="px-3.5 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteSet(true)}
                className="px-3.5 py-2 text-sm font-medium text-[#DC2626] bg-white border border-[#E2E6EC] hover:bg-[#FEF2F2] hover:border-[#FECACA] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                Delete Set
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Study mode"
        className="mt-6 mb-8 grid grid-cols-2 sm:grid-cols-5 gap-2.5"
      >
        {modes.map((m) => {
          const active = activeMode === m.id;
          return (
            <button
              key={m.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => onChangeMode(m.id)}
              className={`px-4 py-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                  : 'bg-white border-[#E2E6EC] text-[#111827] hover:border-[#94A3B8]'
              }`}
            >
              {m.icon}
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Active Study Stage */}
      <section aria-live="polite" className="min-h-[420px]">
        {activeMode === 'flashcards' && (
          <FlashcardsMode
            set={set}
            onToggleStar={onToggleStar}
            onUpdateCardProgress={onUpdateCardProgress}
          />
        )}
        {activeMode === 'learn' && (
          <LearnMode
            set={set}
            onUpdateCardProgress={onUpdateCardProgress}
            onResetSetProgress={onResetSetProgress}
          />
        )}
        {activeMode === 'test' && <TestMode set={set} />}
        {activeMode === 'match' && (
          <MatchMode set={set} onRecordBestTime={onRecordMatchTime} />
        )}
        {activeMode === 'story' && (
          <StoryMode
            set={set}
            onSaveStory={onSaveStory}
            onDeleteStory={onDeleteStory}
          />
        )}
      </section>

      {/* Terms in this Set (like Quizlet's word list below the player) */}
      <section className="mt-14 pt-8 border-t border-[#E2E6EC]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              Terms in this set ({set.cards.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={termSearch}
              onChange={(e) => {
                setTermSearch(e.target.value);
                setVisibleLimit(TERMS_PAGE_SIZE);
              }}
              placeholder="Filter words..."
              aria-label="Filter words in this set"
              className="px-3 py-1.5 text-sm bg-white border border-[#E2E6EC] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#1D4ED8]"
            />

            <div className="inline-flex p-1 bg-[#EAECEF] rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'starred', label: 'Starred' },
                  { id: 'learning', label: 'Still learning' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setTermFilter(tab.id);
                    setVisibleLimit(TERMS_PAGE_SIZE);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    termFilter === tab.id
                      ? 'bg-white text-[#111827]'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {masteredCount > 0 && (
              <button
                type="button"
                onClick={onResetSetProgress}
                title="Reset mastery progress for all terms in this set"
                className="px-2.5 py-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset progress
              </button>
            )}
          </div>
        </div>

        {filteredTerms.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#6B7280] bg-white border border-[#E2E6EC] rounded-xl">
            No terms match the current filter.
          </p>
        ) : (
          <div className="bg-white border border-[#E2E6EC] rounded-xl divide-y divide-[#E2E6EC]">
            {visibleTerms.map((card) => (
              <div
                key={card.id}
                className="p-4 sm:px-6 sm:py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
              >
                <div className="md:col-span-4">
                  <p className="font-semibold text-[#111827] break-words">{card.term}</p>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    {card.status === 'mastered'
                      ? 'Mastered'
                      : card.status === 'learning'
                        ? 'Still learning'
                        : 'Not studied'}
                  </p>
                </div>

                <div className="md:col-span-6">
                  <p className="text-sm text-[#111827] leading-relaxed break-words">
                    {card.definition}
                  </p>
                  {card.example && (
                    <p className="text-xs text-[#6B7280] italic mt-1 break-words">
                      &ldquo;{card.example}&rdquo;
                    </p>
                  )}
                </div>

                <div className="md:col-span-2 flex items-center md:justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => speakText(card.term, set.termLang)}
                    aria-label={`Pronounce ${card.term}`}
                    title="Listen"
                    className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleStar(card.id)}
                    aria-label={card.starred ? `Unstar ${card.term}` : `Star ${card.term}`}
                    title="Star"
                    className={`p-2 rounded-lg transition-colors ${
                      card.starred
                        ? 'text-[#D97706] bg-[#FEF3C7]/60'
                        : 'text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${card.starred ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCard(card.id)}
                    aria-label={`Delete ${card.term}`}
                    title="Delete card"
                    className="p-2 text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {filteredTerms.length > visibleLimit && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + TERMS_PAGE_SIZE)}
              className="px-4 py-2 text-sm font-medium text-[#1D4ED8] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg tabular-nums"
            >
              Show more ({filteredTerms.length - visibleLimit} remaining)
            </button>
          </div>
        )}
      </section>
    </main>
  );
};
