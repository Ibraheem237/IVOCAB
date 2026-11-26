import React, { useMemo, useState } from 'react';
import { BookOpen, Pencil, Search, Share2, Trash2 } from 'lucide-react';
import { StudyMode, StudySet } from '../types/vocab';
import { formatRelativeDate } from '../utils/storage';

interface LibraryViewProps {
  sets: StudySet[];
  sharedPreview: StudySet | null;
  onAcceptShared: () => void;
  onDismissShared: () => void;
  onOpenDeck: (setId: string, mode?: StudyMode) => void;
  onEditDeck: (setId: string) => void;
  onShareDeck: (set: StudySet) => void;
  onDeleteDeck: (setId: string) => void;
  onCreateNew: () => void;
  onOpenImport: () => void;
}

type LibraryFilter = 'all' | 'in-progress' | 'mastered';

export const LibraryView: React.FC<LibraryViewProps> = ({
  sets,
  sharedPreview,
  onAcceptShared,
  onDismissShared,
  onOpenDeck,
  onEditDeck,
  onShareDeck,
  onDeleteDeck,
  onCreateNew,
  onOpenImport,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredSets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sets.filter((set) => {
      const masteredCount = set.cards.filter((c) => c.status === 'mastered').length;
      const isFullyMastered = set.cards.length > 0 && masteredCount === set.cards.length;
      const hasStarted = set.cards.some((c) => c.status !== 'unseen');

      if (filter === 'mastered' && !isFullyMastered) return false;
      if (filter === 'in-progress' && (!hasStarted || isFullyMastered)) return false;

      if (!q) return true;
      return (
        set.title.toLowerCase().includes(q) ||
        set.description.toLowerCase().includes(q) ||
        set.cards.some(
          (c) => c.term.toLowerCase().includes(q) || c.definition.toLowerCase().includes(q)
        )
      );
    });
  }, [sets, query, filter]);

  const totalTerms = useMemo(
    () => sets.reduce((sum, s) => sum + s.cards.length, 0),
    [sets]
  );
  const totalMastered = useMemo(
    () =>
      sets.reduce(
        (sum, s) => sum + s.cards.filter((c) => c.status === 'mastered').length,
        0
      ),
    [sets]
  );

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Shared Link Banner when arriving via ?deck=... */}
      {sharedPreview && (
        <section
          aria-label="Shared study set"
          className="mb-8 bg-white border border-[#1D4ED8]/30 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="text-xs font-medium text-[#1D4ED8] mb-1">
              Shared study set opened from link
            </p>
            <h2 className="font-display text-xl font-semibold text-[#111827]">
              {sharedPreview.title}
            </h2>
            <p className="text-sm text-[#4B5563] mt-1">
              {sharedPreview.cards.length} terms
              {sharedPreview.description ? ` · ${sharedPreview.description}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onDismissShared}
              className="px-4 py-2 text-sm font-medium text-[#4B5563] hover:text-[#111827] border border-[#E2E6EC] rounded-lg transition-colors whitespace-nowrap"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={onAcceptShared}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              Save &amp; Study Set
            </button>
          </div>
        </section>
      )}

      {/* Hero / Workspace Intro */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E2E6EC]">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#111827]">
            Study your words, without the noise.
          </h1>
          <p className="mt-2.5 text-base text-[#4B5563] leading-relaxed">
            Pick a vocabulary set to flip through flashcards, practice active recall in Learn mode,
            test yourself, or race the clock in Match.
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm text-[#4B5563] tabular-nums shrink-0">
          <div>
            <span className="block text-xs text-[#6B7280]">Study sets</span>
            <span className="font-semibold text-lg text-[#111827]">{sets.length}</span>
          </div>
          <div className="h-8 w-px bg-[#E2E6EC]" aria-hidden="true" />
          <div>
            <span className="block text-xs text-[#6B7280]">Total terms</span>
            <span className="font-semibold text-lg text-[#111827]">{totalTerms}</span>
          </div>
          <div className="h-8 w-px bg-[#E2E6EC]" aria-hidden="true" />
          <div>
            <span className="block text-xs text-[#6B7280]">Mastered</span>
            <span className="font-semibold text-lg text-[#059669]">{totalMastered}</span>
          </div>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sets, terms, or definitions..."
            aria-label="Search study sets"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E2E6EC] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
          />
        </div>

        <div
          role="group"
          aria-label="Filter study sets"
          className="inline-flex items-center gap-1 p-1 bg-[#EAECEF] rounded-lg self-start sm:self-auto"
        >
          {(
            [
              { id: 'all', label: 'All Sets' },
              { id: 'in-progress', label: 'In Progress' },
              { id: 'mastered', label: 'Mastered' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === item.id
                  ? 'bg-white text-[#111827] shadow-xs'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Study Sets Grid */}
      {filteredSets.length === 0 ? (
        <section className="mt-12 bg-white border border-[#E2E6EC] rounded-xl p-10 text-center max-w-lg mx-auto">
          <BookOpen className="w-8 h-8 text-[#6B7280] mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#111827]">
            {sets.length === 0 ? 'No study sets yet' : 'No matching sets'}
          </h2>
          <p className="mt-1.5 text-sm text-[#4B5563]">
            {sets.length === 0
              ? 'Create your first flashcard set or paste a list of words from Quizlet or a spreadsheet.'
              : 'Try clearing your search or switching the filter above.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {sets.length === 0 ? (
              <>
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
                >
                  Create a Set
                </button>
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="px-4 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg transition-colors"
                >
                  Import Words
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
                className="px-4 py-2 text-sm font-medium text-[#111827] bg-white border border-[#E2E6EC] hover:bg-[#F9FAFB] rounded-lg transition-colors"
              >
                Reset Search
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSets.map((set) => {
            const total = set.cards.length;
            const mastered = set.cards.filter((c) => c.status === 'mastered').length;
            const pct = total > 0 ? Math.round((mastered / total) * 100) : 0;
            const isDeleting = confirmDeleteId === set.id;

            return (
              <article
                key={set.id}
                className="bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-[#CBD5E1]"
              >
                <div>
                  {/* Unboxed metadata row */}
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280] tabular-nums">
                    <div className="flex items-center gap-1.5 truncate">
                      <span>{total} terms</span>
                      <span aria-hidden="true">·</span>
                      <span>{mastered} mastered</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(set.updatedAt)}</span>
                    </div>
                  </div>

                  {/* Title & description */}
                  <button
                    type="button"
                    onClick={() => onOpenDeck(set.id, 'flashcards')}
                    className="mt-2.5 text-left block w-full group focus-visible:outline-none"
                  >
                    <h2 className="font-display text-xl font-semibold text-[#111827] group-hover:text-[#1D4ED8] transition-colors line-clamp-2">
                      {set.title}
                    </h2>
                  </button>
                  {set.description && (
                    <p className="mt-1.5 text-sm text-[#4B5563] line-clamp-2 leading-relaxed">
                      {set.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-[#F1F3F5]">
                  {/* Mastery hairline progress */}
                  <div className="flex items-center justify-between text-xs text-[#6B7280] mb-1.5 tabular-nums">
                    <span>Mastery</span>
                    <span className="font-medium text-[#111827]">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EEF0F4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1D4ED8] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Card Actions */}
                  {isDeleting ? (
                    <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#DC2626] font-medium">Delete this set?</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 text-[#4B5563] hover:text-[#111827] font-medium"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDeck(set.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 bg-[#DC2626] text-white font-medium rounded-md hover:bg-[#B91C1C]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDeck(set.id, 'flashcards')}
                        className="px-3.5 py-1.5 text-sm font-semibold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors whitespace-nowrap"
                      >
                        Study
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditDeck(set.id)}
                          aria-label={`Edit ${set.title}`}
                          title="Edit set"
                          className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareDeck(set)}
                          aria-label={`Share ${set.title}`}
                          title="Share live link or export"
                          className="p-2 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg transition-colors"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(set.id)}
                          aria-label={`Delete ${set.title}`}
                          title="Delete set"
                          className="p-2 text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
};
