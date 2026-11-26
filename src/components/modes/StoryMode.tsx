import React, { useMemo, useState } from 'react';
import { BookOpenText, Check, Loader2, Trash2, Volume2, VolumeX } from 'lucide-react';
import { Flashcard, SavedStory, StudySet } from '../../types/vocab';
import { createId, formatRelativeDate, shuffleArray, speakText } from '../../utils/storage';

interface StoryModeProps {
  set: StudySet;
  onSaveStory: (story: SavedStory) => void;
  onDeleteStory: (storyId: string) => void;
}

type WordSelectionMode = 'random10' | 'learning' | 'starred' | 'manual';

const TONES = [
  'Everyday Slice of Life',
  'Mystery',
  'Adventure',
  'Humorous',
  'Short Essay',
] as const;

export const StoryMode: React.FC<StoryModeProps> = ({
  set,
  onSaveStory,
  onDeleteStory,
}) => {
  const [selectionMode, setSelectionMode] = useState<WordSelectionMode>('random10');
  const [manualIds, setManualIds] = useState<string[]>(() =>
    set.cards.slice(0, 8).map((c) => c.id)
  );
  const [tone, setTone] = useState<string>(TONES[0]);
  const [length, setLength] = useState<'short' | 'medium'>('short');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(
    set.stories?.[0]?.id ?? null
  );
  const [selectedWord, setSelectedWord] = useState<{
    term: string;
    definition: string;
  } | null>(null);
  const [isReadingAloud, setIsReadingAloud] = useState(false);

  const stories = set.stories ?? [];
  const activeStory =
    stories.find((s) => s.id === activeStoryId) ?? stories[0] ?? null;

  const candidateWords = useMemo((): Flashcard[] => {
    if (selectionMode === 'starred') {
      return set.cards.filter((c) => c.starred).slice(0, 15);
    }
    if (selectionMode === 'learning') {
      return set.cards.filter((c) => c.status !== 'mastered').slice(0, 15);
    }
    if (selectionMode === 'manual') {
      return set.cards.filter((c) => manualIds.includes(c.id)).slice(0, 20);
    }
    return shuffleArray(set.cards).slice(0, Math.min(10, set.cards.length));
  }, [set.cards, selectionMode, manualIds]);

  const handleToggleManual = (cardId: string) => {
    setManualIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 20) return prev;
      return [...prev, cardId];
    });
  };

  const handleGenerate = async () => {
    const wordsToUse =
      selectionMode === 'random10'
        ? shuffleArray(set.cards).slice(0, Math.min(10, set.cards.length))
        : candidateWords;

    if (wordsToUse.length === 0) {
      setError('Select at least 1 word to include in your story.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const payload = {
        words: wordsToUse.map((c) => ({ term: c.term, definition: c.definition })),
        tone,
        length,
        setTitle: set.title,
      };

      const res = await fetch('/api/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text();
      let data: { title?: string; paragraphs?: string[]; error?: string } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(
          res.ok
            ? 'Received an unexpected response from the server.'
            : `Server error (${res.status}). Please try again.`
        );
      }

      if (!res.ok || !data.title || !Array.isArray(data.paragraphs)) {
        throw new Error(data.error || 'Could not create story. Please try again.');
      }

      const newStory: SavedStory = {
        id: createId('story'),
        title: data.title,
        paragraphs: data.paragraphs,
        wordsUsed: payload.words,
        tone,
        createdAt: Date.now(),
      };

      onSaveStory(newStory);
      setActiveStoryId(newStory.id);
      setSelectedWord(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate story.');
    } finally {
      setLoading(false);
    }
  };

  const handleReadAloud = () => {
    if (!activeStory || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isReadingAloud) {
      window.speechSynthesis.cancel();
      setIsReadingAloud(false);
      return;
    }
    window.speechSynthesis.cancel();
    const fullText = `${activeStory.title}. ${activeStory.paragraphs.join(' ')}`;
    const utter = new SpeechSynthesisUtterance(fullText);
    utter.lang = set.termLang || 'en-US';
    utter.rate = 0.95;
    utter.onend = () => setIsReadingAloud(false);
    utter.onerror = () => setIsReadingAloud(false);
    setIsReadingAloud(true);
    window.speechSynthesis.speak(utter);
  };

  /** Highlight vocabulary terms inside each paragraph interactively */
  const renderHighlightedParagraph = (
    paragraph: string,
    wordsUsed: Array<{ term: string; definition: string }>
  ) => {
    if (wordsUsed.length === 0) return paragraph;

    const sortedTerms = [...wordsUsed]
      .sort((a, b) => b.term.length - a.term.length)
      .map((w) => w.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

    const regex = new RegExp(`(${sortedTerms.join('|')})`, 'gi');
    const parts = paragraph.split(regex);

    return parts.map((part, i) => {
      const matched = wordsUsed.find(
        (w) => w.term.toLowerCase() === part.toLowerCase()
      );
      if (!matched) return <React.Fragment key={i}>{part}</React.Fragment>;

      const isSelected =
        selectedWord?.term.toLowerCase() === matched.term.toLowerCase();

      return (
        <button
          key={i}
          type="button"
          onClick={() => {
            setSelectedWord(matched);
            speakText(matched.term, set.termLang);
          }}
          className={`inline font-semibold px-1 rounded-xs border-b transition-colors ${
            isSelected
              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
              : 'bg-[#EFF6FF] text-[#1E3A8A] border-[#1D4ED8]/50 hover:bg-[#DBEAFE]'
          }`}
        >
          {part}
        </button>
      );
    });
  };

  if (set.cards.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center max-w-xl mx-auto">
        <p className="font-display text-lg font-semibold text-[#111827]">
          Add cards to this set to create a story
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Configuration Panel */}
      <aside className="lg:col-span-4 bg-white border border-[#E2E6EC] rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#111827]">
            Vocabulary Story
          </h2>
          <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
            Turn words from this set into a short story so you remember each meaning in context.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#4B5563] mb-1.5">
            Words to include
          </label>
          <select
            value={selectionMode}
            onChange={(e) => setSelectionMode(e.target.value as WordSelectionMode)}
            className="w-full px-3 py-2 text-sm bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="random10">
              {set.cards.length <= 10
                ? `All ${set.cards.length} words`
                : '10 random words'}
            </option>
            <option value="learning">Still learning words (up to 15)</option>
            <option value="starred">Starred words (up to 15)</option>
            <option value="manual">Pick specific words (up to 20)</option>
          </select>
        </div>

        {selectionMode === 'manual' && (
          <div className="border border-[#E2E6EC] rounded-xl max-h-48 overflow-y-auto divide-y divide-[#F1F3F5]">
            {set.cards.slice(0, 80).map((card) => {
              const checked = manualIds.includes(card.id);
              return (
                <label
                  key={card.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-[#F9FAFB]"
                >
                  <span className="font-medium text-[#111827] truncate">{card.term}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleManual(card.id)}
                    className="w-4 h-4 accent-[#1D4ED8] shrink-0"
                  />
                </label>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="story-tone" className="block text-xs font-medium text-[#4B5563] mb-1.5">
              Style
            </label>
            <select
              id="story-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            >
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="story-length" className="block text-xs font-medium text-[#4B5563] mb-1.5">
              Length
            </label>
            <select
              id="story-length"
              value={length}
              onChange={(e) => setLength(e.target.value as 'short' | 'medium')}
              className="w-full px-2.5 py-2 text-xs bg-[#F9FAFB] border border-[#E2E6EC] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="short">Short (~180w)</option>
              <option value="medium">Medium (~300w)</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="p-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handleGenerate}
          className="w-full py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Writing story...
            </>
          ) : (
            <>
              <BookOpenText className="w-4 h-4" />
              {activeStory ? 'Write Another Story' : 'Write Story'}
            </>
          )}
        </button>

        {/* Saved Stories Switcher */}
        {stories.length > 0 && (
          <div className="pt-4 border-t border-[#E2E6EC] space-y-2">
            <p className="text-xs font-medium text-[#6B7280]">
              Saved stories ({stories.length})
            </p>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {stories.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors ${
                    activeStory?.id === s.id
                      ? 'bg-[#EFF6FF] text-[#1E3A8A] font-semibold'
                      : 'hover:bg-[#F9FAFB] text-[#4B5563]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStoryId(s.id);
                      setSelectedWord(null);
                    }}
                    className="text-left truncate flex-1"
                  >
                    {s.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteStory(s.id)}
                    aria-label={`Delete story ${s.title}`}
                    className="p-1 text-[#9CA3AF] hover:text-[#DC2626] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Right Reading Stage */}
      <div className="lg:col-span-8">
        {!activeStory ? (
          <div className="bg-white border border-[#E2E6EC] rounded-2xl p-10 text-center">
            <BookOpenText className="w-8 h-8 text-[#6B7280] mx-auto mb-3" aria-hidden="true" />
            <h3 className="font-display text-xl font-semibold text-[#111827]">
              Read your vocabulary in a real story
            </h3>
            <p className="text-sm text-[#4B5563] mt-2 max-w-md mx-auto leading-relaxed">
              Click <span className="font-semibold text-[#111827]">Write Story</span> on the left to
              generate a short story using your words. Every vocabulary word is highlighted so you can
              tap it for its definition and audio.
            </p>
          </div>
        ) : (
          <article className="bg-white border border-[#E2E6EC] rounded-2xl p-6 sm:p-9 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.06)]">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E2E6EC]">
              <div>
                <p className="text-xs text-[#6B7280]">
                  {activeStory.tone} · {activeStory.wordsUsed.length} vocabulary words ·{' '}
                  {formatRelativeDate(activeStory.createdAt)}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] mt-1">
                  {activeStory.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={handleReadAloud}
                className="px-3.5 py-2 text-xs font-medium text-[#111827] bg-[#F9FAFB] border border-[#E2E6EC] hover:bg-[#F3F4F6] rounded-lg inline-flex items-center gap-1.5 shrink-0"
              >
                {isReadingAloud ? (
                  <>
                    <VolumeX className="w-4 h-4" /> Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" /> Listen to Story
                  </>
                )}
              </button>
            </div>

            {/* Selected Highlighted Word Definition Callout */}
            {selectedWord && (
              <div className="mt-5 p-4 bg-[#F8FAFF] border border-[#1D4ED8]/25 rounded-xl flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-semibold text-[#111827]">
                      {selectedWord.term}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakText(selectedWord.term, set.termLang)}
                      aria-label={`Pronounce ${selectedWord.term}`}
                      className="p-1 text-[#1D4ED8] hover:bg-[#DBEAFE] rounded"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm text-[#374151] mt-0.5">{selectedWord.definition}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedWord(null)}
                  className="text-xs text-[#6B7280] hover:text-[#111827]"
                >
                  Close
                </button>
              </div>
            )}

            {/* Story Body */}
            <div className="mt-6 space-y-4 text-base sm:text-[17px] text-[#1F2937] leading-[1.75]">
              {activeStory.paragraphs.map((para, idx) => (
                <p key={idx}>{renderHighlightedParagraph(para, activeStory.wordsUsed)}</p>
              ))}
            </div>

            {/* Glossary Footer */}
            <div className="mt-8 pt-6 border-t border-[#E2E6EC]">
              <p className="text-xs font-medium text-[#6B7280] mb-3">
                Words woven into this story (click any word to inspect)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeStory.wordsUsed.map((w) => {
                  const usedInText = activeStory.paragraphs
                    .join(' ')
                    .toLowerCase()
                    .includes(w.term.toLowerCase());
                  return (
                    <button
                      key={w.term}
                      type="button"
                      onClick={() => {
                        setSelectedWord(w);
                        speakText(w.term, set.termLang);
                      }}
                      className="text-left p-3 rounded-lg border border-[#E2E6EC] hover:border-[#1D4ED8]/50 hover:bg-[#F9FAFB] transition-colors flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="text-sm font-semibold text-[#111827] block">
                          {w.term}
                        </span>
                        <span className="text-xs text-[#4B5563] line-clamp-1">
                          {w.definition}
                        </span>
                      </div>
                      {usedInText && (
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-1" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </article>
        )}
      </div>
    </div>
  );
};
