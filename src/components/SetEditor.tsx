import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ClipboardPaste,
  Plus,
  Trash2,
} from 'lucide-react';
import { Flashcard, StudySet } from '../types/vocab';
import {
  createId,
  LANGUAGE_OPTIONS,
  parseBulkImport,
} from '../utils/storage';

interface SetEditorProps {
  initialSet: StudySet | null;
  onSave: (set: StudySet) => void;
  onCancel: () => void;
  onDelete?: (setId: string) => void;
}

interface DraftCard {
  id: string;
  term: string;
  definition: string;
  example: string;
  starred?: boolean;
  streak: number;
  status: Flashcard['status'];
}

const EDITOR_PAGE_SIZE = 60;

export const SetEditor: React.FC<SetEditorProps> = ({
  initialSet,
  onSave,
  onCancel,
  onDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState(initialSet?.title ?? '');
  const [description, setDescription] = useState(initialSet?.description ?? '');
  const [termLang, setTermLang] = useState(initialSet?.termLang ?? 'en-US');
  const [defLang, setDefLang] = useState(initialSet?.defLang ?? 'en-US');
  const [cards, setCards] = useState<DraftCard[]>(() => {
    if (initialSet && initialSet.cards.length > 0) {
      return initialSet.cards.map((c) => ({
        id: c.id,
        term: c.term,
        definition: c.definition,
        example: c.example ?? '',
        starred: c.starred,
        streak: c.streak,
        status: c.status,
      }));
    }
    return Array.from({ length: 4 }, () => ({
      id: createId('card'),
      term: '',
      definition: '',
      example: '',
      streak: 0,
      status: 'unseen',
    }));
  });

  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteDelimiter, setPasteDelimiter] = useState<
    'auto' | 'tab' | 'dash' | 'colon' | 'comma'
  >('auto');
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(EDITOR_PAGE_SIZE);

  const parsedPaste = useMemo(
    () => parseBulkImport(pasteText, pasteDelimiter, '\t', 'newline'),
    [pasteText, pasteDelimiter]
  );

  const handleCardChange = (
    id: string,
    field: 'term' | 'definition' | 'example',
    value: string
  ) => {
    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
    );
  };

  const handleAddCard = () => {
    setCards((prev) => [
      ...prev,
      {
        id: createId('card'),
        term: '',
        definition: '',
        example: '',
        streak: 0,
        status: 'unseen',
      },
    ]);
    setVisibleCount((v) => Math.max(v, cards.length + 1));
  };

  const handleDeleteCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSwapAll = () => {
    setCards((prev) =>
      prev.map((c) => ({
        ...c,
        term: c.definition,
        definition: c.term,
      }))
    );
  };

  const handleApplyPaste = () => {
    if (parsedPaste.length === 0) return;
    const newDrafts: DraftCard[] = parsedPaste.map((item) => ({
      id: createId('card'),
      term: item.term,
      definition: item.definition,
      example: '',
      streak: 0,
      status: 'unseen',
    }));

    setCards((prev) => {
      const nonEmpty = prev.filter((c) => c.term.trim() || c.definition.trim());
      return [...nonEmpty, ...newDrafts];
    });
    setPasteText('');
    setShowPasteBox(false);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const validCards: Flashcard[] = cards
      .filter((c) => c.term.trim() && c.definition.trim())
      .map((c) => ({
        id: c.id,
        term: c.term.trim(),
        definition: c.definition.trim(),
        example: c.example.trim() || undefined,
        starred: c.starred,
        streak: c.streak,
        status: c.status,
      }));

    if (!cleanTitle) {
      setError('Please enter a title for your study set.');
      return;
    }
    if (validCards.length === 0) {
      setError('Add at least one card with both a term and a definition.');
      return;
    }

    const now = Date.now();
    onSave({
      id: initialSet?.id ?? createId('set'),
      title: cleanTitle,
      description: description.trim(),
      termLang,
      defLang,
      cards: validCards,
      createdAt: initialSet?.createdAt ?? now,
      updatedAt: now,
      bestMatchSeconds: initialSet?.bestMatchSeconds,
    });
  };

  const visibleCards = cards.slice(0, visibleCount);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <form onSubmit={handleSubmit}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E2E6EC]">
          <div>
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827]">
              {initialSet ? 'Edit study set' : 'Create a new study set'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {initialSet && onDelete && (
              confirmDelete ? (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs">
                  <span className="text-[#991B1B] font-medium">Delete set?</span>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2 py-1 text-[#4B5563] hover:text-[#111827] font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(initialSet.id)}
                    className="px-2.5 py-1 bg-[#DC2626] text-white font-semibold rounded-md hover:bg-[#B91C1C]"
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-4 py-2.5 text-sm font-medium text-[#DC2626] bg-white border border-[#E2E6EC] hover:bg-[#FEF2F2] hover:border-[#FECACA] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Set
                </button>
              )
            )}
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              {initialSet ? 'Save Changes' : 'Create Set'}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 px-4 py-3 text-sm font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl"
          >
            {error}
          </div>
        )}

        {/* Set Metadata */}
        <section className="mt-6 bg-white border border-[#E2E6EC] rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <label htmlFor="set-title" className="block text-xs font-medium text-[#4B5563] mb-1.5">
              Set title
            </label>
            <input
              id="set-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., IELTS Academic Vocabulary, Spanish Verbs"
              className="w-full px-3.5 py-2.5 text-base font-medium bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="set-desc" className="block text-xs font-medium text-[#4B5563] mb-1.5">
              Description (optional)
            </label>
            <input
              id="set-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a short note about what this set covers..."
              className="w-full px-3.5 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label htmlFor="term-lang" className="block text-xs font-medium text-[#4B5563] mb-1.5">
                Term pronunciation language
              </label>
              <select
                id="term-lang"
                value={termLang}
                onChange={(e) => setTermLang(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="def-lang" className="block text-xs font-medium text-[#4B5563] mb-1.5">
                Definition language
              </label>
              <select
                id="def-lang"
                value={defLang}
                onChange={(e) => setDefLang(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Quick Actions Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#4B5563] tabular-nums">
            {cards.length} {cards.length === 1 ? 'card' : 'cards'}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPasteBox((s) => !s)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                showPasteBox
                  ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                  : 'bg-white border-[#E2E6EC] text-[#111827] hover:bg-[#F9FAFB]'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Paste from Notepad
            </button>
            <button
              type="button"
              onClick={handleSwapAll}
              className="px-3.5 py-2 text-xs font-medium bg-white border border-[#E2E6EC] text-[#111827] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Flip Terms &amp; Definitions
            </button>
          </div>
        </div>

        {/* Inline Notepad Paste Drawer */}
        {showPasteBox && (
          <section className="mt-4 bg-white border border-[#1D4ED8]/40 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#111827]">
                  Paste words directly from Notepad
                </h2>
                <p className="text-xs text-[#4B5563] mt-0.5">
                  One word per line, separated by dash, colon, equals, comma, or tab (e.g.{' '}
                  <span className="font-mono">lucid - clear and easy to understand</span>).
                </p>
              </div>
              <select
                aria-label="Separator format"
                value={pasteDelimiter}
                onChange={(e) =>
                  setPasteDelimiter(
                    e.target.value as 'auto' | 'tab' | 'dash' | 'colon' | 'comma'
                  )
                }
                className="px-3 py-1.5 text-xs bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg"
              >
                <option value="auto">Auto-detect separator</option>
                <option value="dash">Dash ( - )</option>
                <option value="colon">Colon ( : )</option>
                <option value="tab">Tab (Excel / Sheets)</option>
                <option value="comma">Comma ( , )</option>
              </select>
            </div>

            <textarea
              rows={6}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`ephemeral - lasting for a very short time\nlaconic: using very few words\npragmatic = practical and realistic`}
              className="w-full p-3.5 text-sm font-mono bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#4B5563] tabular-nums">
                Detected {parsedPaste.length}{' '}
                {parsedPaste.length === 1 ? 'flashcard' : 'flashcards'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasteBox(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#4B5563] hover:text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={parsedPaste.length === 0}
                  onClick={handleApplyPaste}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 rounded-lg transition-colors"
                >
                  Add {parsedPaste.length} Cards
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Card Rows */}
        <section className="mt-4 space-y-3">
          {visibleCards.map((card, idx) => (
            <div
              key={card.id}
              className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-5"
            >
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#F1F3F5]">
                <span className="text-xs font-mono text-[#6B7280] tabular-nums">
                  {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteCard(card.id)}
                  aria-label={`Remove card ${idx + 1}`}
                  className="p-1 text-[#6B7280] hover:text-[#DC2626] rounded transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#6B7280] mb-1">Term</label>
                  <input
                    type="text"
                    value={card.term}
                    onChange={(e) => handleCardChange(card.id, 'term', e.target.value)}
                    placeholder="Enter word or phrase"
                    className="w-full px-3 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#6B7280] mb-1">Definition</label>
                  <input
                    type="text"
                    value={card.definition}
                    onChange={(e) =>
                      handleCardChange(card.id, 'definition', e.target.value)
                    }
                    placeholder="Enter meaning"
                    className="w-full px-3 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="mt-3">
                <input
                  type="text"
                  value={card.example}
                  onChange={(e) => handleCardChange(card.id, 'example', e.target.value)}
                  placeholder="Optional example sentence"
                  className="w-full px-3 py-1.5 text-xs bg-transparent border-b border-[#E2E6EC] text-[#4B5563] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>
          ))}
        </section>

        {cards.length > visibleCount && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((v) => v + EDITOR_PAGE_SIZE)}
              className="px-4 py-2 text-sm font-medium text-[#1D4ED8] bg-white border border-[#E2E6EC] rounded-lg hover:bg-[#F9FAFB]"
            >
              Show {Math.min(EDITOR_PAGE_SIZE, cards.length - visibleCount)} more cards (
              {cards.length - visibleCount} hidden)
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleAddCard}
            className="w-full sm:w-auto px-5 py-3 text-sm font-semibold text-[#111827] bg-white border border-[#E2E6EC] hover:border-[#1D4ED8] rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Card
          </button>

          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors"
          >
            {initialSet ? 'Save Changes' : 'Create Study Set'}
          </button>
        </div>
      </form>
    </main>
  );
};
